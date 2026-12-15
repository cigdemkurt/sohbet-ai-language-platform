# Bug fixes

One folder per bug. Each folder has:
- BUGFIX-LOG.md: problem, root cause, change, modified files, test results
- orig/: read-only copies of the files as they were before that fix (never overwritten)
- test-*.js: the tests used (run from the project folder, e.g. `node docs/bugfixes/BUG-02/test-bug02.js .`)
- *.diff: the exact changes

| Bug | Summary | Files changed | Status |
|---|---|---|---|
| BUG-01 | AI requests could hang forever → timeouts (server 20 s per call, page 45 s) | server.js, index.html | fixed; owner approved moving on (implementation not yet independently reviewed) |
| BUG-02 | Fallback model fell over with the main model → different-generation fallback (gemini-3.1-flash-lite), one retry for temporary errors only (429/500/502/503/504, timeout, broken connection) | server.js, .env.example | fixed; owner approved 2026-12-15 |
| BUG-03 | AI prompts were written by the browser and the browser said which requests counted toward the trial → the server writes every prompt, checks every field, and alone counts trial (30/day) and daily (300/day) use, saved to users.json; speech max 400 chars | server.js, index.html | fixed and tested; waiting for the owner's review |
| (future) | New e-mail = new 7-day trial: no e-mail verification, sign-up limited only to 10/min per IP | — | open, not started (found during BUG-03; deliberately not part of it) |

The test files never call Google, except `test-bug02-live.js` (one small real call).
BUG-03 changed the request format of /api/ask: the original BUG-01/BUG-02 tests are kept unchanged; the updated copies
are docs/bugfixes/BUG-03/test-bug01-v3.js and test-bug02-v3.js (R1–R4 of the original BUG-02 test now fail on purpose).
Run all: `RETRY_DELAY_MS=0 node docs/bugfixes/BUG-03/test-bug01-v3.js . && node docs/bugfixes/BUG-03/test-bug02-v3.js . && node docs/bugfixes/BUG-03/test-bug03.js .`
No test writes data/users.json or prints the API key. test-bug03.js uses a fake key and a throw-away data folder.

## Backups: where they are and how they were checked (2026-12-15)
- BUG-01/orig/ = the files before BUG-01. BUG-02/orig/ = the files before BUG-02 (= after BUG-01).
- Checked by re-applying the diffs: BUG-01/orig/server.js + BUG-01/server.js.diff gives exactly BUG-02/orig/server.js;
  BUG-02/orig/server.js + BUG-02/server.js.diff gives exactly today's server.js;
  BUG-02/orig/.env.example + BUG-02/env.example.diff gives exactly today's .env.example. index.html is unchanged since BUG-02/orig.
- BUG-02/orig/.env.example was rebuilt, not copied: .env.example was edited before it was backed up, so the backup was
  made by reversing that one exact replacement. Its size (789 bytes) matches the size recorded during the audit, and the
  diff check above confirms it matches the change.
- The first temporary copies are kept, not deleted (owner's request):
  /tmp/claude-1000/s/792558069110/scratchpad/ (orig/, BUGFIX-LOG.md, test-bug01.js, bug02-*.diff, list-models.js, probe-model.js).
  They are byte-identical to BUG-01/orig/ and the BUG-02 diffs (the server diff differs only in its header line).
  Note: /tmp is emptied when the computer restarts; the permanent copies are the ones in this folder.
