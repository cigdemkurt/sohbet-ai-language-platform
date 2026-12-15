# Sohbet bug-fix log

Original files backed up before any change: /tmp/claude-1000/s/792558069110/scratchpad/orig/ (server.js, index.html)

## BUG-01: AI requests could hang forever (2026-12-15)

Status: fixed, waiting for the owner's approval before BUG-02.

Modified files
- server.js: AI_TIMEOUT_MS / TTS_TIMEOUT_MS (default 20000, settable in .env); askModel() split into askModel() + askModelOnce();
  fetch to Gemini has AbortSignal.timeout; timeout or broken connection -> fallback model once, then 504 {error:"timeout"};
  speakGemini(): same timeout, maps to the existing 503 "busy".
- index.html: giveUpAfter() helper (AbortSignal.timeout with fallback); /api/ask gives up after 45 s, /api/tts after 25 s;
  new error code "timeout" with the message "Your tutor took too long to answer. Please try again."

Tests
- node --check server.js: OK; both inline scripts of index.html parse: OK
- Sandbox tests (test-bug01.js; fake fetch, no network, no file writes): 9/9 passed
  1 normal answer | 2 Google never answers -> 504 timeout after both models | 3 main hangs, fallback answers |
  4 connection fails, fallback answers | 5 both 503 -> busy (unchanged) | 6 400 -> 502, no fallback (unchanged) |
  7 speech hangs -> busy | 8 speech normal -> wav (unchanged) | 9 speech 429 -> busy (unchanged)
- Browser, real request: "Kendini tanıt" opener answered (server log: main model 503, fallback answered); input unlocked.
- Browser, simulated hang (fetch for /api/ask held open in the test tab only, server not contacted):
  after 45 s "Your tutor took too long to answer. Please try again." shown, input and Send unlocked.
- Server restarted once to load the change.

## Location note (added 2026-12-15, during BUG-02)
These files were first written to the session's temporary folder and copied here unchanged:
BUGFIX-LOG.md, test-bug01.js, orig/ (byte-for-byte checked with cmp). The orig/ backups are now read-only.
The "Original files backed up" path above is the old temporary location; the backups are in ./orig/.
Run the test from the project folder: node docs/bugfixes/BUG-01/test-bug01.js .
(after BUG-02, run it with RETRY_DELAY_MS=0 so its timing limits still apply)
