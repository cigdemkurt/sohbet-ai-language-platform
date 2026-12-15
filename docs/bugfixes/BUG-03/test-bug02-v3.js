// BUG-02 tests, updated for BUG-03 (copy of docs/bugfixes/BUG-02/test-bug02.js; the original is kept unchanged).
// Only change: whole-request tests send the new request format {task, …} instead of {prompt, kind}.
// BUG-02 tests: fallback model + single retry.
// Runs server.js in a sandbox: no port is opened, data/users.json is never written, Google is never called
// (fetch is a fake). The API key is read only to check it never reaches the logs; it is never printed.
// Usage: node docs/bugfixes/BUG-03/test-bug02-v3.js <project folder>
const fs = require("fs"), vm = require("vm"), path = require("path"), { Readable } = require("stream");
const DIR = path.resolve(process.argv[2] || ".");
process.env.AI_TIMEOUT_MS = "300";
process.env.RETRY_DELAY_MS = "50";

const safeFs = { ...fs, writeFileSync() { throw new Error("write blocked in test"); }, renameSync() { throw new Error("write blocked in test"); } };
const logs = [];
const capture = (...a) => logs.push(a.map(String).join(" "));
let calls = [], scenario = () => { throw new Error("no scenario"); };
const fakeFetch = (url, opts) => {
  const model = (url.match(/models\/([^:]+):/) || [])[1];
  calls.push({ model, url, key: opts.headers && opts.headers["x-goog-api-key"], at: Date.now() });
  return scenario(model, opts, calls.length);
};
const ctx = {
  require: (m) => (m === "http" ? { createServer: () => ({ on() {}, listen() {} }) } : m === "fs" ? safeFs : require(m)),
  process, console: { log: capture, error: capture }, Buffer, URL, setTimeout, clearTimeout, AbortSignal,
  fetch: fakeFetch, __dirname: DIR, module: {}, exports: {},
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, "server.js"), "utf8"), ctx, { filename: "server.js" });
const MODEL = vm.runInContext("MODEL", ctx), FALLBACK = vm.runInContext("FALLBACK_MODEL", ctx);
const API_KEY = vm.runInContext("API_KEY", ctx); // compared in memory only

// fake Google answers
const SECRET_PROMPT = "PROMPT-MARKER-learner-wrote-this";
const hang = (o) => new Promise((_, rej) => o.signal.addEventListener("abort", () => rej(o.signal.reason)));
const ok = (text) => Promise.resolve({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });
// Google's error text sometimes quotes the request: put the prompt marker in it to prove it is not logged
const status = (s) => Promise.resolve({ ok: false, status: s, json: async () => ({ error: { code: s, status: "STATUS_" + s, message: "echo: " + SECRET_PROMPT } }), text: async () => "echo: " + SECRET_PROMPT });
const netFail = () => Promise.reject(new TypeError("fetch failed"));
const byModel = (main, fb) => (m, o) => (m === MODEL ? main(o) : fb(o));

const results = [];
async function t(name, fn, check) {
  calls = []; logs.length = 0;
  const start = Date.now();
  let out, err;
  try { out = await fn(); } catch (e) { err = e; }
  const ms = Date.now() - start;
  let pass = false;
  try { pass = !!check(out, err, ms); } catch (_) {}
  results.push(pass);
  const models = calls.map((c) => c.model).join(" -> ");
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}\n      ${ms} ms | Gemini calls: ${calls.length} (${models}) | ${err ? `error ${err.status} ${err.code || err.message}` : `answer ${JSON.stringify(out).slice(0, 60)}`}`);
}
const n = (k) => calls.length === k;
const usedModels = (...m) => calls.map((c) => c.model).join() === m.join();

// a fake POST /api/ask request
function fakeReq(body, socket = { destroyed: false, remoteAddress: "127.0.0.1" }) {
  const r = Readable.from([Buffer.from(JSON.stringify(body))]);
  r.headers = { "content-type": "application/json", cookie: "" };
  r.socket = socket;
  return r;
}

const keep = setInterval(() => {}, 1000);
(async () => {
  console.log(`Main model: ${MODEL} | fallback: ${FALLBACK} | retry delay: 50 ms (test) | per-call timeout: 300 ms (test)\n`);
  const ask = (wanted) => ctx.askGemini(SECRET_PROMPT, wanted);

  console.log("— successful paths");
  scenario = () => ok('{"reply":"Merhaba"}');
  await t("S1 main model answers: one call, no retry", () => ask(), (o, e) => !e && o.includes("Merhaba") && n(1) && usedModels(MODEL));
  for (const s of [429, 500, 502, 503, 504]) {
    scenario = byModel(() => status(s), () => ok('{"reply":"yedek"}'));
    await t(`S2 main ${s} -> one retry on fallback, which answers`, () => ask(), (o, e, ms) => !e && o.includes("yedek") && n(2) && usedModels(MODEL, FALLBACK) && ms >= 45); // timers may fire ~1 ms early
  }
  scenario = byModel(hang, () => ok('{"reply":"yedek"}'));
  await t("S3 main never answers (timeout) -> fallback answers", () => ask(), (o, e) => !e && o.includes("yedek") && n(2));
  scenario = byModel(netFail, () => ok('{"reply":"yedek"}'));
  await t("S4 connection to Google fails -> fallback answers", () => ask(), (o, e) => !e && o.includes("yedek") && n(2));
  scenario = byModel(() => status(503), () => ok('{"reply":"yedek"}'));
  await t("S5 retry waits RETRY_DELAY_MS before the fallback call", () => ask(), (o, e) => !e && calls[1].at - calls[0].at >= 45);

  console.log("\n— failed paths (never more than 2 calls)");
  scenario = () => status(503);
  await t("F1 main 503, fallback 503 -> busy, exactly 2 calls", () => ask(), (o, e) => e && e.status === 503 && e.code === "busy" && n(2));
  scenario = byModel(() => status(503), hang);
  await t("F2 main 503, fallback times out -> timeout, exactly 2 calls", () => ask(), (o, e) => e && e.status === 504 && e.code === "timeout" && n(2));
  scenario = (m, o) => hang(o);
  await t("F3 both time out -> timeout, total time within budget", () => ask(), (o, e, ms) => e && e.code === "timeout" && n(2) && ms < 300 + 50 + 300 + 200);
  scenario = byModel(() => status(503), () => status(400));
  await t("F4 main 503, fallback 400 -> error, no third call", () => ask(), (o, e) => e && e.status === 502 && n(2));
  for (const s of [400, 401, 403, 404]) {
    scenario = () => status(s);
    await t(`F5 main ${s} (permanent) -> no retry, 1 call`, () => ask(), (o, e) => e && e.status === 502 && n(1));
  }
  scenario = () => status(503);
  await t("F6 page already gone -> retry skipped, 1 call", () => ask(() => false), (o, e) => e && e.code === "busy" && n(1));

  console.log("\n— logs and keys");
  scenario = byModel(() => status(503), () => status(500));
  await t("L1 logs: no API key, no prompt text, key only in header", async () => { await ask().catch(() => {}); return logs.join(" | "); },
    (o) => API_KEY && !o.includes(API_KEY) && !o.includes(SECRET_PROMPT) && calls.every((c) => c.key === API_KEY && !c.url.includes(API_KEY)));
  scenario = byModel(netFail, () => ok("{}"));
  await t("L2 logs after a connection failure: no API key", async () => { await ask(); return logs.join(" | "); }, (o) => API_KEY && !o.includes(API_KEY));

  console.log("\n— whole request (POST /api/ask): no duplicate answers or double counting");
  const user = { id: "test-user", email: "t@example.invalid", trialEndsAt: Date.now() + 864e5 };
  ctx.currentUser = () => user;
  ctx.save = () => {};
  const route = vm.runInContext('routes["POST /api/ask"]', ctx);
  const day = new Date().toISOString().slice(0, 10);
  const CHAT = { task: "chat", level: "A2", lang: "English", topic: "At the bakery", focus: null, history: [{ role: "me", text: "Bir çay lütfen. " + SECRET_PROMPT }] };
  const LESSON = { task: "lesson", level: "A1", lang: "English", title: "Plural -lar / -ler" };
  const counts = () => ({ trial: user.trialUsage && user.trialUsage.day === day ? user.trialUsage.count : 0, daily: user.usage ? user.usage.count : 0 });

  scenario = byModel(() => status(503), () => ok('{"reply":"yedek"}'));
  let before = counts();
  await t("R1 chat message, main 503 -> fallback answers: one answer, trial +1, daily +1", async () => route(fakeReq(CHAT), {}),
    (o, e) => { const a = counts(); return !e && o.text.includes("yedek") && n(2) && a.trial === before.trial + 1 && a.daily === before.daily + 1 && o.trialMessagesLeft === 30 - a.trial; });
  before = counts();
  scenario = () => status(503);
  await t("R2 chat message, both fail: error, trial message refunded, daily +1", async () => route(fakeReq(CHAT), {}),
    (o, e) => { const a = counts(); return e && e.code === "busy" && n(2) && a.trial === before.trial && a.daily === before.daily + 1; });
  before = counts();
  const sock = { destroyed: false, remoteAddress: "127.0.0.1" };
  scenario = (m, o, i) => { if (i === 1) setTimeout(() => { sock.destroyed = true; }, 10); return status(503); };
  await t("R3 page closes while main model fails: retry skipped, 1 call, trial refunded", async () => route(fakeReq(CHAT, sock), {}),
    (o, e) => { const a = counts(); return e && n(1) && a.trial === before.trial; });
  scenario = () => ok('{"reply":"Merhaba"}');
  before = counts();
  await t("R4 normal lesson request: one call, trial not counted", async () => route(fakeReq(LESSON), {}),
    (o, e) => { const a = counts(); return !e && n(1) && a.trial === before.trial && a.daily === before.daily + 1; });

  scenario = () => status(503);
  await t("R5 logs of a failed whole request: no learner text, no API key", async () => { await route(fakeReq(CHAT), {}).catch(() => {}); return logs.join(" | "); },
    (o) => API_KEY && !o.includes(API_KEY) && !o.includes(SECRET_PROMPT));

  clearInterval(keep);
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  process.exitCode = results.every(Boolean) ? 0 : 1;
})();
