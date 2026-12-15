# BUG-02: the fallback model went down together with the main model

Date: 2026-12-15
Status: fixed and tested; approved by the owner on 2026-12-15.

## Problem
During the audit both `gemini-3.5-flash` (MODEL) and `gemini-3.5-flash-lite` (FALLBACK_MODEL) returned 503
"high demand" at the same time: 5 of 6 AI requests failed. Google errors 500/502/504 did not trigger the
fallback at all, and the fallback was still called when the page had already given up (cost with no benefit).

## Root cause
1. FALLBACK_MODEL default was the same generation (3.5) as MODEL, so one demand spike hit both.
2. Only 429/503 counted as temporary; 500/502/504 went straight to an error.
3. No pause before the second call and no check whether the page was still waiting.
4. The full Google error text was logged; it can quote the learner's message.

## Model choice
Checked with the account's own model list and tiny test calls (2026-12-15):
- gemini-2.5-flash: listed, but 404 "no longer available to new users" → not usable.
- gemini-3.6-flash / 3.7-flash: 503 high demand; gemini-3.8-flash: no answer in 25 s → same spike as 3.5.
- gemini-3.1-flash-lite: stable (not preview), pinned name (not "-latest"), works with the existing
  `thinkingLevel: "low"` + JSON settings, answered in 1.7 s (15 s on the first try). → chosen.
Limit: it is still Gemini; a second provider would need another key and more code (out of scope).

## Behaviour after the fix
- At most 2 Gemini calls per user request: MODEL, then — only for 429/500/502/503/504, a timeout or a broken
  connection — a 1 s pause (RETRY_DELAY_MS, 0–3000) and one call to FALLBACK_MODEL (or MODEL if unset).
- 400/401/403/404 and other errors: no retry.
- If the page's connection is gone after the pause, the retry is skipped.
- Worst case 20 s + 1 s + 20 s = 41 s, under the page's 45 s limit from BUG-01.
- Trial and daily counters: +1 per user request (not per Gemini call); a failed request refunds the trial message
  (unchanged behaviour). No client-side retry, so no duplicate messages or answers.
- Logs: model name, HTTP status and Google's one-word status (e.g. UNAVAILABLE) only. No key, no error text.
- Changed on purpose: if FALLBACK_MODEL is empty or equal to MODEL, the one retry now goes to MODEL
  (before: no retry).

## Modified files
- server.js: FALLBACK_MODEL default, RETRY_DELAY_MS, TRANSIENT_STATUSES, askGemini() (pause, stillWanted check,
  single retry), askModelOnce() error branch (status set, short log), POST /api/ask passes
  `() => !req.socket.destroyed`. Diff: server.js.diff
- .env.example: FALLBACK_MODEL=gemini-3.1-flash-lite, commented RETRY_DELAY_MS. Diff: env.example.diff
- index.html: not changed. .env: not changed (it doesn't set FALLBACK_MODEL, so the new default applies).

## Backups (read-only)
orig/server.js, orig/index.html — taken before any BUG-02 change (state after BUG-01).
orig/.env.example — NOTE: I edited .env.example before backing it up. The backup was rebuilt by reversing the one
exact replacement; its size (789 bytes) matches the original size recorded during the audit.

## Tests
1. node --check server.js: OK
2. test-bug02.js (sandbox: fake fetch, no network, no file writes): 24/24 passed, 5 runs in a row
   - success: main OK (1 call); main 429/500/502/503/504 → fallback answers (2 calls, after the pause);
     main timeout → fallback; connection failure → fallback; pause measured between the calls
   - failure: both 503 → busy (2 calls); 503 then timeout → timeout (2 calls); both time out within budget;
     503 then 400 → error, no 3rd call; 400/401/403/404 → no retry (1 call); page gone → retry skipped (1 call)
   - logs: no API key, no prompt text; key only in the request header, never in the URL
   - whole POST /api/ask: fallback answer → one answer, trial +1, daily +1; both fail → trial refunded;
     page closes during the failure → retry skipped and trial refunded; lesson request → trial not counted
   - First run: S2 failed once because a 50 ms timer measured 49 ms; the test now allows ≥45 ms (test-only fix).
3. BUG-01 regression (docs/bugfixes/BUG-01/test-bug01.js, unchanged, run with RETRY_DELAY_MS=0): 9/9, 3 runs.
   - First run after the change: 7/9. Cause: I had switched the error-body read from text() to json(); the BUG-01
     fake responses only have text(). Reverted to text() + JSON.parse (original approach) → 9/9.
4. test-bug02-live.js (ONE real call to the fallback; main call faked as 503): PASS. 3.6 s, valid JSON; it
   corrected "adim/yasiyorum" and "iki yıl" → "iki yıldır".
5. Browser, real server: "Kendini tanıt" opener. Server log: main 503 UNAVAILABLE → "retrying once with
   gemini-3.1-flash-lite" → answer shown in about 20 s; input unlocked; trial counter stayed 30/30.
6. Server restarted twice (to load the change, then after removing an unused parameter).

## Not covered / follow-ups
- Speech (TTS) has no fallback model (unchanged); it fails fast to "listening is busy" since BUG-01.
- Repeated demand spikes: consider a status message on the page (BUG-09/10).

## Backup check (2026-12-15, after approval)
- orig/server.js + server.js.diff = current server.js (byte-for-byte, checked with patch + cmp).
- orig/.env.example (rebuilt, see "Backups") + env.example.diff = current .env.example (byte-for-byte).
- orig/index.html = current index.html (BUG-02 did not change it).
- Temporary copies kept in /tmp/claude-1000/s/792558069110/scratchpad/ as asked; see ../README.md.
