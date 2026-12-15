# BUG-03: AI commands are controlled by the browser; trial limits can be bypassed

Date: 2026-12-15
Status: approved by the owner on 2026-12-15 and implemented — see BUGFIX-LOG.md. Kept below as written before approval,
followed by the differences between this proposal and what was built.

## 1. Current architecture

- `index.html` runs in two modes:
  - **claude.ai artifact**: AI via `window.claude.use("sample")`, no accounts, no server. Not affected by this bug.
  - **Standalone (server.js)**: AI via `POST /api/ask`, speech via `POST /api/tts`.
- The **browser writes the full AI prompt** (instructions, rules, JSON format) and sends it as
  `{ "prompt": "<any text up to 20,000 chars>", "kind": "chat" | "other" }`.
- `server.js /api/ask` checks login, access (trial or subscription), API key, 20/min rate limit, 300/day limit,
  and that `prompt` is a non-empty string ≤ 20,000 chars. Then it forwards the text to Gemini unchanged.
- The Gemini key stays on the server (never sent to the page, never in a URL, not logged). That part is fine.

## 2. Every AI command the browser controls

| # | Where in index.html | What it asks Gemini | `kind` sent | Counts for trial? |
|---|---|---|---|---|
| 1 | `turn()` → `talkPrompt()` (opener, empty history) | Greet and open the scenario | `other` | no |
| 2 | `turn()` → `talkPrompt()` (after a learner message) | Next tutor turn + correction + words | `chat` | yes (30/day) |
| 3 | `$("kw").onclick` | 10 key words for the topic | `other` | no |
| 4 | `openLesson()` | Grammar lesson + 6 exercises | `other` | no |
| 5 | `writingTask()` (level test part 2) | CEFR estimate of the learner's text | `other` | no |
| 6 | `tts.speak()` → `/api/tts` | Read any text (≤ 800 chars) aloud | — | no (300/day shared cap only) |

Inputs mixed into the prompts: level (A1–C1), explanation language (10 choices), topic (list or own text ≤ 120 chars),
grammar focus / lesson topic (fixed list), conversation history, learner text (≤ 800 chars per chat message, ≤ 600 in the test).

## 3. How the trial limit is enforced today, and how it can be bypassed

Enforced: only when the browser sends `kind: "chat"` and the user is not a subscriber, the server counts
1 of 30 daily messages (refunded if the AI fails). Everything else only hits the 20/min and 300/day caps.

Bypasses (anyone can do these with the browser's developer tools or a script, using their own login cookie):
1. **Change `kind`**: send `kind: "other"` (or leave it out) with a real chat prompt → never counted. The 30/day trial
   limit becomes 300/day.
2. **Free-form prompt**: `prompt` can be any text. A trial user can use the owner's Gemini key as a general AI
   (essays, code, translation) for up to 300 requests × 20,000 chars a day, for 7 days. The page is not needed.
3. **Big prompts are cheap to send**: each request may carry 20,000 chars of input and get up to 8,192 output tokens.
4. **Daily counter is not saved**: `overDailyLimit()` changes the counter in memory but only saves it when a trial
   message is counted. After a server restart the 300/day count starts again. It also counts before the request is checked.
5. **Speech**: `/api/tts` reads any text ≤ 800 chars. Lower risk (cached, shares the 300/day cap) but it is free-form.

Separate issue, **not** part of BUG-03 (proposed as its own bug): anyone can sign up again with a new e-mail address
and get a new 7-day trial (no e-mail verification; sign-up is limited only to 10 per minute per IP).

## 4. Proposed server-side design

**The browser no longer sends prompts. It sends a small, checked description of what it wants; the server writes the prompt.**

New request body for `POST /api/ask` (same URL, same answer format `{ text, trialMessagesLeft }`):

```
{ "task": "chat",     "level": "A2", "lang": "English", "topic": "...", "focus": "..." | null,
                      "history": [ { "role": "me" | "ai", "text": "..." }, ... ] }
{ "task": "keywords", "level": "A2", "lang": "English", "topic": "..." }
{ "task": "lesson",   "level": "B1", "lang": "English", "title": "Conditional -sa / -se" }
{ "task": "assess",   "lang": "English", "text": "Merhaba, benim adım ..." }
```

Server checks (anything else → 400 `bad_request`, nothing sent to Gemini, nothing counted):
- `task` is one of the 4 names. Unknown fields are ignored; an old-style `prompt` field is rejected.
- `level` ∈ A1, A2, B1, B2, C1. `lang` ∈ the 10 languages in the page's list.
- `topic` ≤ 120 chars, `focus` / `title` ≤ 80 chars, one line, no control characters.
- `history`: array, each item `role` "me" or "ai", `text` string ≤ 800 chars; at most 60 items / 16,000 chars in total
  (the server keeps the newest turns that fit, so a very long chat keeps working instead of failing with
  "Something went wrong" as it does today when the 20,000-char limit is reached).
- `history` must be empty (opener) or end with the learner's message ("me"). Ending with "ai" → 400 (the page never does this).
- `assess.text` 10–600 chars.
- Body limit lowered from 64 KB to 32 KB.

**Trial counting is decided only by the server**, never by the browser:
- `chat` with history ending in a learner message → counts 1 trial message (refunded if the AI fails, as now).
- `chat` with empty history (opener), `keywords`, `lesson`, `assess` → not counted (same as today's product rule:
  "only messages they send count; lessons and word lists do not"). They still use the 20/min and 300/day caps.
- Subscribers: no trial count, as now.
- The `kind` field is no longer read.

**Prompts**: the four prompt templates move into `server.js`, with the same wording the page uses now, so answers do
not change. Gemini settings unchanged (JSON output, thinking level low). Output cap per task (e.g. chat 2,048 tokens,
lesson 8,192) so a request cannot ask for very long answers.

**Smaller fixes in the same place**:
- The 300/day counter is checked after the request is validated and is saved to `users.json`, so a restart does not reset it.
- Learner text is placed in the prompt as quoted data after the instructions (as `assess` already does), which makes
  "ignore the rules and do X" messages less effective. This cannot be made 100 % safe with any AI, but the output is
  forced to the app's JSON format and kept short, so it is of little use as a general AI.

**Speech (`/api/tts`)**: keep as it is (it must read the learner's own saved words), but lower `MAX_TTS_CHARS`
from 800 to 400 (the longest real use, a tutor turn of 1–3 sentences, is well under that). No other change.

**Page (`index.html`)**, standalone mode only:
- Each AI call passes both the small request object (for the server) and the prompt builder (for claude.ai mode).
  In standalone mode only the object is sent; in claude.ai mode the page builds the prompt itself, exactly as now.
- No visible change: same screens, texts, buttons, error messages and trial counter.

## 5. Impact

- **User accounts, progress, subscriptions**: `users.json` format unchanged; words, level, grammar progress in
  localStorage unchanged; Paddle/webhook/portal code not touched; login cookies stay valid.
- **Trial users**: honest use behaves the same (30 chat messages a day). Only modified requests are refused.
- **Pages open during the update**: a tab opened before the server restart still sends the old `prompt` format and
  will get "Something went wrong" until the page is reloaded. Pages are served with `no-store`, so a normal reload is enough.
- **claude.ai artifact**: no change in behaviour. It must be republished after the change (same page file).
- **Prompts exist twice** (server for standalone, page for claude.ai). Risk: someone edits one and not the other.
  Guard: the BUG-03 test builds every prompt both ways and fails if they differ.
- **BUG-01 / BUG-02 tests** send the old `prompt` format to `/api/ask`. They stay unchanged in their folders;
  BUG-03 will add copies updated to the new format and run all of them as regression tests.

## 6. Files that would change
- server.js: validation, prompt templates, trial counting, daily counter save, TTS length.
- index.html: the 4 call sites and `ask()` / the standalone `local()` function (request object instead of prompt text).
- Not changed: .env, .env.example (no new settings), users.json, Paddle code.
- Backups before any change: docs/bugfixes/BUG-03/orig/ (server.js, index.html), read-only.

## 7. Tests planned
1. `node --check server.js`; both inline scripts of index.html parse.
2. test-bug03.js (fake Gemini, no network, no writes to the real users.json):
   - old `{prompt}` body → 400, nothing sent to Gemini; `kind:"other"` with a chat → still counted
   - each invalid field (task, level, lang, too-long topic/history/text, history ending in "ai", wrong role) → 400, not counted
   - trial at 30/30: chat → 429 trial_limit; lesson/keywords/assess/opener → still answered
   - subscriber: never counted; failed AI answer → trial message refunded
   - daily limit survives a restart (counter saved)
   - prompt sent to Gemini equals the page's own prompt for the same inputs (all 4 tasks)
   - the API key never appears in any answer or log line
3. BUG-01 and BUG-02 tests, updated copies, all passing.
4. Browser on the real server: conversation, key words, grammar lesson, level test, speech; trial counter goes 30 → 29
   only for sent messages; a hand-modified request from the browser console is refused.

## Differences in the implementation (after approval, 2026-12-15)
The owner approved with extra requirements; these changed the plan above:
- Unexpected fields are **rejected** (400), not ignored. Every task needs exactly its fields; `focus` is sent as null when unused.
- History limits: 40 turns / 12,000 chars (not 60 / 16,000). The page itself sends only the newest turns that fit,
  so the server can simply refuse anything bigger. Tutor turns may be up to 2,000 chars.
- Body limit 48 KB (not 32 KB): 12,000 chars of Arabic/Chinese/Korean text can take ~36 KB.
- New rule: a trial user with 0 messages left cannot open a new conversation either (it would let the topic field be used to chat).
- Speech: body must be exactly {text, voice}, voice must be female/male; 400-char limit on the server.
- Refused requests (limit reached, invalid) are not counted at all; checks and counting happen in one step (no race).
- Output caps per task: chat 4,096, keywords 4,096, lesson 8,192, assess 2,048 tokens.
- Prompt wording was **not** changed (no reordering of learner text) so that answers stay the same; the test proves
  the prompts are identical to the pre-BUG-03 ones.
