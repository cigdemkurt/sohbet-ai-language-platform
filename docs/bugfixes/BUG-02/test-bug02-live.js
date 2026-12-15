// BUG-02 live check (makes ONE real, small Gemini call to FALLBACK_MODEL; costs a fraction of a cent).
// The main model's call is faked as "503 overloaded" (no network), so the real retry path runs and the
// real fallback model answers a short tutor-style prompt. No port is opened, no user data is written,
// and the API key is never printed.
// Usage: node docs/bugfixes/BUG-02/test-bug02-live.js <project folder>
const fs = require("fs"), vm = require("vm"), path = require("path");
const DIR = path.resolve(process.argv[2] || ".");
const safeFs = { ...fs, writeFileSync() { throw new Error("write blocked in test"); }, renameSync() { throw new Error("write blocked in test"); } };
const logs = [], calls = [];
const ctx = {
  require: (m) => (m === "http" ? { createServer: () => ({ on() {}, listen() {} }) } : m === "fs" ? safeFs : require(m)),
  process, console: { log: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push(a.join(" ")) },
  Buffer, URL, setTimeout, clearTimeout, AbortSignal, __dirname: DIR, module: {}, exports: {},
  fetch: (url, opts) => {
    const model = (url.match(/models\/([^:]+):/) || [])[1];
    calls.push(model);
    if (calls.length === 1) return Promise.resolve({ ok: false, status: 503, text: async () => '{"error":{"status":"UNAVAILABLE"}}' });
    return fetch(url, opts); // the real call
  },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, "server.js"), "utf8"), ctx, { filename: "server.js" });
const API_KEY = vm.runInContext("API_KEY", ctx);
const prompt = `You are a Turkish tutor. Learner level A2. The learner wrote: "Benim adim Anna. Istanbul'da iki yil yasiyorum."
Reply ONLY with JSON: {"reply":"one short Turkish turn ending with a question","correction":"corrected sentence or empty","explanation":"one sentence in English"}`;
(async () => {
  const t = Date.now();
  let out, err;
  try { out = await ctx.askGemini(prompt); } catch (e) { err = e; }
  const ms = Date.now() - t;
  let json = null; try { json = JSON.parse(String(out).match(/\{[\s\S]*\}/)[0]); } catch (_) {}
  const logText = logs.join(" | ");
  const checks = {
    "2 calls: main (faked 503) then real fallback": calls.length === 2 && calls[1] === vm.runInContext("FALLBACK_MODEL", ctx),
    "fallback answered": !err,
    "answer is valid JSON with reply/correction/explanation": !!(json && json.reply && "correction" in json && "explanation" in json),
    "logs contain no API key": !!API_KEY && !logText.includes(API_KEY),
  };
  console.log(`models: ${calls.join(" -> ")} | ${ms} ms${err ? " | error " + (err.code || err.status || err.message) : ""}`);
  if (json) console.log("answer:", JSON.stringify(json));
  console.log("logs:", logText);
  for (const [k, v] of Object.entries(checks)) console.log(`${v ? "PASS" : "FAIL"}  ${k}`);
  process.exitCode = Object.values(checks).every(Boolean) ? 0 : 1;
})();
