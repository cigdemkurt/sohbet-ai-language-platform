# BUG-03: AI prompts and trial counting moved from the browser to the server

Date: 2026-12-15
Status: implemented and tested; waiting for the owner's review. BUG-04 not started.
Proposal (approved 2026-12-15, with extra requirements): PROPOSAL.md

## Problem (short)
The page wrote the whole AI prompt and told the server whether a request counted toward the trial (`kind`).
Anyone could send `kind:"other"` to make the 30-message trial unlimited (up to 300/day), or send any prompt
(≤ 20,000 chars) and use the Gemini key as a general-purpose AI. The 300/day counter was not saved, so a restart reset it.
Speech read any text up to 800 chars.

## What changed

### server.js
- **The server writes every prompt.** New `PROMPTS` block (chat, keywords, lesson, assess), the same wording the page used
  before (checked word for word by the test). `/api/ask` no longer accepts prompt text.
- **New request format, checked field by field** (`checkAsk`). Exactly these fields, nothing more, nothing less:
  - chat: task, level, lang, topic, focus (null or text), history
  - keywords: task, level, lang, topic
  - lesson: task, level, lang, title
  - assess: task, lang, text
  - level ∈ A1–C1; lang ∈ the page's 10 languages; topic ≤ 120, title/focus ≤ 80 chars, one line, no control characters;
    assess text 10–600 chars; history ≤ 40 turns, ≤ 12,000 chars in total, each turn exactly {role, text},
    role "me" (≤ 800 chars) or "ai" (≤ 2,000 chars), and it must be empty or end with the learner's message.
  - Anything else → 400 `bad_request` before any counting and without calling Google. That includes the old
    `{prompt, kind}` format, any extra field (e.g. `kind`, `prompt`), unknown tasks (also `__proto__`, `constructor`).
  - Body limit for `/api/ask` lowered from 64 KB to 48 KB (12,000 chars of non-Latin text can need ~36 KB).
- **Counting decided only by the server** (`useAllowance`):
  - one AI request = 1 of 300 daily (all tasks and uncached speech), for everyone;
  - trial users: a chat request that answers a learner message = 1 of 30 trial messages;
  - trial users with 0 messages left also cannot open a new conversation (otherwise a custom topic could be used to chat);
  - keywords, lessons, level-test check and speech stay outside the 30 (product rule), but inside the 300;
  - subscribers: no trial counting (unchanged).
- **Race-free and saved**: check and increment happen in one step with no `await` in between (Node runs one step at a time,
  so parallel requests cannot both take the last slot), and the counts are written to users.json at once.
  Refused requests are not counted. A failed AI answer still gives the trial message back (only the same day's counter,
  never below zero). The daily count is not given back (unchanged).
- Each task has its own output cap (`maxOutputTokens`): chat 4,096, keywords 4,096, lesson 8,192, assess 2,048 (was 8,192 for all).
- **Speech** (`/api/tts`): `MAX_TTS_CHARS` 800 → 400 on the server; body must be exactly {text, voice}; voice must be
  "female" or "male" (before: anything else silently became female); body limit 8 KB; uses the same saved daily counter.
- `overDailyLimit()` replaced by `useAllowance()`; `MAX_PROMPT_CHARS` removed (no prompt text any more).
- `askGemini / askModel / askModelOnce` take an optional `maxTokens` (default 8,192, so BUG-01/02 code paths are unchanged).

### index.html
- The four prompt texts moved into one `PROMPTS` block (identical to server.js; the test fails if they differ). In
  claude.ai the page still builds the prompt itself; on the server version it sends only `{task, …}`.
- `ask(q)` takes the request object; the call sites (conversation, key words, grammar lesson, level test) pass it.
- `recent(history)`: sends the newest turns that fit 40 turns / 12,000 chars (long conversations used to fail with
  "Something went wrong" at 20,000 chars; now the oldest turns are left out). Empty turns are skipped and control
  characters replaced, so a strange AI reply cannot make the server refuse the rest of the conversation.
- Speech: text over 400 chars uses the browser's own voice instead of calling the server (same fallback as before).
- `lang()` falls back to English if the saved language is not in the list; `topic()` replaces control characters.
- No visible change: same screens, texts, buttons and error messages.

### Not changed
.env, .env.example, users.json format, accounts, login cookies, Paddle / subscription code, saved words, levels and
grammar progress (localStorage).

## Backups and diffs
- orig/server.js, orig/index.html, orig/.env.example: taken before any BUG-03 change (= state after BUG-02), read-only.
- server.js.diff, index.html.diff: orig + diff gives exactly today's files (checked with patch + cmp).
- The BUG-01 and BUG-02 folders, tests and backups were not changed.

## Tests

1. `node --check server.js`: OK. Both inline scripts of index.html parse: OK.
   All 40 built-in grammar titles (longest 48 chars) and 46 topics (longest 42) fit the server limits.

2. **test-bug03.js** (sandbox; fake Gemini; real users.json and .env never touched; accounts in a throw-away folder
   that is deleted at the end; fake API key): **94/94 passed, 3 runs in a row.**
   - 5 AI features + speech: opener, chat, keywords, lesson, level-test check, speech, speech from cache
   - prompts: server = page = original pre-BUG-03 wording, word for word, 10 samples; the prompt actually sent to Gemini
     is the original wording; PROMPTS code identical in both files
   - 42 manipulated/malformed requests → 400/401/413/415, no Gemini call, no counter change
     (old format, extra `kind`/`prompt`/`countsForTrial`/`history` fields, missing field, invalid tasks, level, lang,
     injected lang, oversized topic/title/focus/text/history/turns, role "system", history ending with the tutor,
     control characters, array/null/string bodies, broken JSON, wrong content type, 60 KB body, no login, forged cookie)
   - speech: 401 chars, extra field, bad voice, missing voice, non-string, empty → 400, not counted; exactly 400 → 200
   - trial: 30 messages answered, 31st refused; opener refused at 0; keywords/lesson/assess/speech still work;
     three tricks after the limit refused; failed answer refunded; refunded message usable; subscriber 35 messages,
     trial count unchanged; ended subscription → 402
   - daily: 300 mixed requests (all 5 kinds + speech) answered; 301st refused for every kind and for speech;
     refused requests not counted
   - restart: counts identical, same cookie still logged in, both limits still apply, counts present in users.json on disk
   - concurrency: 10 chat messages at once with 1 left → exactly 1 answered; 12 mixed requests at once with 2 daily left
     → exactly 2; 5 at once where the one let through fails → refunded once
   - an account saved before BUG-03 works; API key never in logs, never in a URL, not in /api/config
   - **Failed on the first run: 1 test** — "subscriber … trial never counted". Cause: a mistake in the test, not the server:
     that account had used 3 trial messages in section 2, before the test made it a subscriber, so "trial count = 0"
     was the wrong check. Changed to "trial count unchanged while subscribed" (3 → 3). Two earlier runs crashed on
     test-helper bugs (reading `PROMPTS` from the sandbox; extracting the original prompt text); fixed in the test only.

3. **Regression**
   - Original tests, unchanged: BUG-01 test-bug01.js (RETRY_DELAY_MS=0) 9/9. BUG-02 test-bug02.js 20/24 — the 4 failures
     (R1–R4) are expected: they send the old `{prompt, kind}` format, which is now refused on purpose.
   - Updated copies (originals kept): **test-bug01-v3.js 12/12** (9 original + 3 whole-request tests in the new format:
     timeout refunds the trial message, fallback answer counts once, old format refused); **test-bug02-v3.js 25/25**
     (R1–R4 in the new format + R5: no learner text or key in the logs). 3 runs each.
   - test-bug02-live.js was not rerun (it calls `askGemini` directly; not affected; it costs a real call).

4. **Browser, real Gemini, separate test copy of the server** (port 4318, its own empty data folder, so the real
   users.json was never touched; throw-away test account; folder and its .env copy deleted afterwards):
   - Conversation opener: answered (main model timed out, fallback answered — BUG-02 path); 3 words saved.
   - Learner message: first attempt — both models timed out (Google slow) → "Your tutor took too long", trial message
     given back (counter 0 used, daily 2 saved on disk). Second message: answered with correction and explanation; 3 more words.
   - Key words, grammar lesson (Past tense), level test (writing check with feedback): all answered; trial stayed 29/30.
   - Speech (Listen) played; counted in the daily count only.
   - From the browser console: old `{prompt,kind}`, extra `kind`, task "free", injected lang, role "system" → 400;
     speech 401 chars → 400 bad_text; speech extra field → 400.
   - Before restart users.json had daily 7, trial 1 (= exactly the requests above). After setting trial to 30 and
     restarting: still logged in, 0/30 shown, chat and opener → 429 trial_limit; clicking a quick start shows the
     existing "Choose your plan — You've used today's 30 free trial messages" screen.
   - Server log: only model names, timeouts and the retry line; no key, no learner text.
   - Note: in the console the page's internal `ask()` could not be called directly (scripts are not global); those three
     features were then tested through the buttons instead.

## Remaining limitations
- **New e-mail = new trial** (no e-mail verification). Not part of BUG-03 → recorded as a separate future bug (see ../README.md).
- Requests that are free for trial users (key words, lessons, level-test check, opener while messages remain) are still
  bounded only by 20/min and 300/day. Their prompts are fixed and their inputs are short (topic ≤ 120, text ≤ 600), so
  they cannot be used as a general chat, but a trial user can make up to 300 of them a day.
- The learner's own text still goes into the prompt (that is the product). An AI can never be made 100 % immune to
  "ignore the rules" messages; the fixed instructions, JSON-only output, per-task output caps and length limits keep the
  value of doing so low.
- The page still sends the conversation history; a user could invent earlier tutor turns. This gives no extra answers
  (each answer costs one counted message) — a server-side conversation store would remove it, but is larger work.
- Speech text is still free text (needed to read the learner's own saved words), now ≤ 400 chars and counted daily.
- If the AI answer is not valid JSON, the page asks once more (behaviour from before BUG-03); for a chat message that
  second request is counted again.
- Prompts exist twice (server + page for claude.ai). test-bug03.js fails if they differ.
- Pages opened before the restart send the old format and show "Something went wrong" until reloaded.
- The 300/day and trial days use the server's UTC date (unchanged).

## To make it live
- The real server on port 4317 (started in an earlier session) still runs the old code. While it runs, the new
  index.html it serves sends the new format and the old server refuses it — **restart it** (Ctrl+C, `node server.js`).
- The claude.ai artifact copy of index.html has not been republished yet.
