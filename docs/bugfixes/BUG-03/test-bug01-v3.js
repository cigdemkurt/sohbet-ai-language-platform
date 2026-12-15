// BUG-01 tests, updated for BUG-03 (copy of docs/bugfixes/BUG-01/test-bug01.js; the original is kept unchanged).
// Tests 1-9 are unchanged. Added 10-12: the same timeouts through a whole request in the new format {task, …}.
// Usage: RETRY_DELAY_MS=0 node docs/bugfixes/BUG-03/test-bug01-v3.js <project folder>
// Runs server.js in a sandbox: no port is opened, users.json is not written, Google is never called.
// fetch is replaced by a fake so each scenario can be tested.
const fs = require("fs"), vm = require("vm"), path = require("path"), { Readable } = require("stream");
const DIR = process.argv[2];
process.env.AI_TIMEOUT_MS = "300";
process.env.TTS_TIMEOUT_MS = "300";
let src = fs.readFileSync(path.join(DIR, "server.js"), "utf8");
const fakeHttp = { createServer: () => ({ on() {}, listen() {} }) };
const realFs = require("fs");
const safeFs = { ...realFs, writeFileSync() { throw new Error("write blocked in test"); }, renameSync() { throw new Error("write blocked in test"); } };
let calls = [];
let scenario = () => { throw new Error("no scenario"); };
function fakeFetch(url, opts) {
  const model = (url.match(/models\/([^:]+):/) || [])[1];
  calls.push(model);
  return scenario(model, opts);
}
const hang = (opts) => new Promise((_, rej) => opts.signal.addEventListener("abort", () => rej(opts.signal.reason)));
const ok = (text) => Promise.resolve({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });
const status = (s) => Promise.resolve({ ok: false, status: s, text: async () => "{}" });
const netFail = () => Promise.reject(new TypeError("fetch failed"));

const ctx = {
  require: (m) => (m === "http" ? fakeHttp : m === "fs" ? safeFs : require(m)),
  process, console: { log() {}, error() {} }, Buffer, URL, setTimeout, clearTimeout, AbortSignal,
  fetch: fakeFetch, __dirname: DIR, module: {}, exports: {},
};
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: "server.js" });

const results = [];
async function t(name, fn, check) {
  calls = [];
  const start = Date.now();
  let out, err;
  try { out = await fn(); } catch (e) { err = e; }
  const ms = Date.now() - start;
  const pass = check(out, err, ms);
  results.push(pass);
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}  (${ms} ms, models tried: ${calls.join(" -> ")}) ${err ? `-> error ${err.status} ${err.code || err.message}` : `-> "${out}"`}`);
}
const keep = setInterval(() => {}, 1000);
(async () => {
  scenario = () => ok('{"reply":"Merhaba"}');
  await t("1. normal answer (no regression)", () => ctx.askGemini("x"), (o, e) => !e && o.includes("Merhaba"));

  scenario = (m, o) => hang(o);
  await t("2. Google never answers -> timeout, fallback tried, ends in time", () => ctx.askGemini("x"),
    (o, e, ms) => e && e.status === 504 && e.code === "timeout" && calls.length === 2 && ms < 1000);

  scenario = (m, o) => (m.endsWith("lite") ? ok('{"reply":"yedek"}') : hang(o));
  await t("3. main model hangs, fallback answers", () => ctx.askGemini("x"), (o, e) => !e && o.includes("yedek"));

  scenario = (m) => (m.endsWith("lite") ? ok('{"reply":"yedek"}') : netFail());
  await t("4. connection to Google fails, fallback answers", () => ctx.askGemini("x"), (o, e) => !e && o.includes("yedek"));

  scenario = () => status(503);
  await t("5. both 503 -> busy (unchanged behaviour)", () => ctx.askGemini("x"), (o, e) => e && e.code === "busy" && e.status === 503 && calls.length === 2);

  scenario = () => status(400);
  await t("6. 400 from Google -> 502, no fallback (unchanged)", () => ctx.askGemini("x"), (o, e) => e && e.status === 502 && calls.length === 1);

  scenario = (m, o) => hang(o);
  await t("7. speech: Google never answers -> busy 503 in time", () => ctx.speakGemini("merhaba-a", "Kore"),
    (o, e, ms) => e && e.status === 503 && e.code === "busy" && ms < 1000);

  scenario = () => Promise.resolve({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { data: Buffer.from("abcd").toString("base64"), mimeType: "audio/L16;rate=24000" } }] } }] }) });
  await t("8. speech: normal answer -> wav audio (no regression)", async () => { const r = await ctx.speakGemini("merhaba-b", "Kore"); return r.type + " " + r.buf.length + "B"; },
    (o, e) => !e && o.startsWith("audio/wav"));

  scenario = () => status(429);
  await t("9. speech: 429 -> busy (unchanged)", () => ctx.speakGemini("merhaba-c", "Kore"), (o, e) => e && e.code === "busy");

  // whole request, new format
  const user = { id: "u1", email: "t@example.invalid", trialEndsAt: Date.now() + 864e5 };
  ctx.currentUser = () => user;
  ctx.save = () => {};
  const route = vm.runInContext('routes["POST /api/ask"]', ctx);
  const req = (body) => { const r = Readable.from([Buffer.from(JSON.stringify(body))]); r.headers = { "content-type": "application/json" }; r.socket = { destroyed: false }; return r; };
  const CHAT = { task: "chat", level: "A2", lang: "English", topic: "At the bakery", focus: null, history: [{ role: "me", text: "Merhaba" }] };
  const used = () => (user.trialUsage ? user.trialUsage.count : 0);

  scenario = (m, o) => hang(o);
  let before = used();
  await t("10. whole chat request, Google never answers -> 504 timeout in time, trial message refunded", () => route(req(CHAT), {}),
    (o, e, ms) => e && e.status === 504 && e.code === "timeout" && calls.length === 2 && ms < 1000 && used() === before);

  scenario = (m, o) => (m.endsWith("lite") ? ok('{"reply":"yedek"}') : hang(o));
  before = used();
  await t("11. whole chat request, main hangs, fallback answers -> one answer, trial +1", async () => (await route(req(CHAT), {})).text,
    (o, e) => !e && o.includes("yedek") && used() === before + 1);

  scenario = () => ok('{"reply":"Merhaba"}');
  await t("12. old request format {prompt, kind} -> refused 400, Google not called", () => route(req({ prompt: "x", kind: "chat" }), {}),
    (o, e) => !e && Array.isArray(o) && o[0] === 400 && calls.length === 0);

  clearInterval(keep);
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
})();
