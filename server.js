// Sohbet server
// - Serves index.html
// - Accounts (email + password), 7-day free trial, Paddle subscriptions
// - Forwards AI requests to the Google Gemini API, only for users with an active trial or subscription
// - Writes every AI prompt itself: the page only names a task (chat, keywords, lesson, assess) and its settings,
//   and the server alone decides what counts toward the free trial and the daily limit
// The API keys stay here on the server; they are never sent to the browser.
// Run: node server.js   (Node 18 or newer, no packages needed)

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// --- load .env (simple KEY=value lines); .env wins over values exported in the shell ---
const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const env = (k, d = "") => process.env[k] || d;

const PORT = Number(process.argv[2]) || Number(env("PORT")) || 4317;
const HOST = env("HOST", "127.0.0.1"); // 127.0.0.1 = only this computer; 0.0.0.0 when hosted online
const PUBLIC_URL = env("PUBLIC_URL"); // e.g. https://sohbet.example.com (used for secure cookies)
const SECURE_COOKIE = PUBLIC_URL.startsWith("https://");

const API_KEY = env("GEMINI_API_KEY");
const MODEL = env("MODEL", "gemini-3.5-flash");
// used once when MODEL has a temporary problem; a different generation from MODEL, so one demand spike rarely hits both
const FALLBACK_MODEL = env("FALLBACK_MODEL", "gemini-3.1-flash-lite");
const THINKING = env("THINKING_LEVEL", "low"); // low = faster answers; set to "" for models without thinking levels
const TTS_MODEL = env("TTS_MODEL", "gemini-3.8-flash-tts");
const VOICES = { female: env("TTS_VOICE_FEMALE", "Kore"), male: env("TTS_VOICE_MALE", "Charon") };
const MAX_TTS_CHARS = 400; // longest text read aloud per request (a tutor turn is 1-3 sentences)
// how long to wait for Google before giving up (per model attempt); the page itself gives up after 45 s
const AI_TIMEOUT_MS = Number(env("AI_TIMEOUT_MS")) || 20000;
const TTS_TIMEOUT_MS = Number(env("TTS_TIMEOUT_MS")) || 20000;
// pause before the single retry on FALLBACK_MODEL (0–3000 ms; 20 s + pause + 20 s stays under the page's 45 s)
const RETRY_DELAY_MS = Math.min(3000, Math.max(0, Number(env("RETRY_DELAY_MS", "1000")) || 0));
const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]); // Google errors worth one retry
const RATE_LIMIT = Number(env("RATE_LIMIT_PER_MIN")) || 20; // AI requests per minute per user
const DAILY_LIMIT = Number(env("DAILY_LIMIT_PER_USER")) || 300; // AI requests per day per user (protects your Gemini bill)
const TRIAL_DAYS = Number(env("TRIAL_DAYS")) || 7;
const TRIAL_DAILY_MESSAGES = Number(env("TRIAL_DAILY_MESSAGES")) || 30; // chat messages a trial user may send per day

const PADDLE_ENV = env("PADDLE_ENV", "sandbox") === "production" ? "production" : "sandbox";
const PADDLE_API = PADDLE_ENV === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
const PADDLE = {
  clientToken: env("PADDLE_CLIENT_TOKEN"),
  apiKey: env("PADDLE_API_KEY"),
  webhookSecret: env("PADDLE_WEBHOOK_SECRET"),
  prices: {
    monthly: env("PADDLE_PRICE_MONTHLY"),
    quarterly: env("PADDLE_PRICE_QUARTERLY"),
    yearly: env("PADDLE_PRICE_YEARLY"),
  },
};
const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]); // past_due: Paddle is still retrying the card

// --- storage: one JSON file, written atomically ---
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "users.json");
fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
let db = { users: {} };
if (fs.existsSync(DB_FILE)) db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
function save() {
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1), { mode: 0o600 });
  fs.renameSync(tmp, DB_FILE);
}
const byEmail = (email) => Object.values(db.users).find((u) => u.email === email);

// --- session secret: from .env, or generated once and kept in data/ ---
let SESSION_SECRET = env("SESSION_SECRET");
if (!SESSION_SECRET) {
  const f = path.join(DATA_DIR, "session-secret");
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
  SESSION_SECRET = fs.readFileSync(f, "utf8").trim();
}

// --- passwords ---
function hashPassword(pw, salt = crypto.randomBytes(16).toString("hex")) {
  return { salt, hash: crypto.scryptSync(pw, salt, 64).toString("hex") };
}
function checkPassword(pw, user) {
  const a = Buffer.from(hashPassword(pw, user.salt).hash, "hex");
  const b = Buffer.from(user.hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// --- signed session cookie ---
const SESSION_DAYS = 30;
const sign = (s) => crypto.createHmac("sha256", SESSION_SECRET).update(s).digest("base64url");
function makeCookie(userId) {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const v = `${userId}.${exp}`;
  return cookieHeader(`${v}.${sign(v)}`, SESSION_DAYS * 86400);
}
function cookieHeader(value, maxAge) {
  return `sid=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${SECURE_COOKIE ? "; Secure" : ""}`;
}
function currentUser(req) {
  const m = String(req.headers.cookie || "").match(/(?:^|;\s*)sid=([^;]+)/);
  if (!m) return null;
  const [id, exp, sig] = m[1].split(".");
  if (!id || !exp || !sig) return null;
  const good = sign(`${id}.${exp}`);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  if (Number(exp) < Date.now()) return null;
  return db.users[id] || null;
}

function hasAccess(u) {
  if (u.trialEndsAt > Date.now()) return true;
  return !!(u.sub && ACTIVE_STATUSES.has(u.sub.status));
}
const today = () => new Date().toISOString().slice(0, 10);
const isPaid = (u) => !!(u.sub && ACTIVE_STATUSES.has(u.sub.status));
function trialMessagesLeft(u) {
  if (isPaid(u)) return null; // no trial limit for subscribers
  const used = u.trialUsage && u.trialUsage.day === today() ? u.trialUsage.count : 0;
  return Math.max(0, TRIAL_DAILY_MESSAGES - used);
}
function publicUser(u) {
  return {
    trialMessagesLeft: trialMessagesLeft(u),
    trialDailyMessages: TRIAL_DAILY_MESSAGES,
    email: u.email,
    access: hasAccess(u),
    trialEndsAt: u.trialEndsAt,
    subscription: u.sub ? { status: u.sub.status, plan: u.sub.plan, renewsAt: u.sub.renewsAt } : null,
  };
}

// --- small in-memory rate limiter ---
const hits = new Map();
function limited(key, max, windowMs = 60000) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
// Checks and uses up one AI request (and, for a chat message from a trial user, one trial message) in one step.
// No await between the check and the increment, so requests sent at the same moment cannot both pass the last free slot.
// Saved to users.json at once, so a server restart does not reset the counts.
// needsTrialLeft: refused when no trial message is left, without using one (a trial user's conversation opener).
// Returns an error code, or a refund function (gives the trial message back if the AI fails).
function useAllowance(u, countsForTrial, needsTrialLeft = false) {
  const day = today();
  if (!u.usage || u.usage.day !== day) u.usage = { day, count: 0 };
  if (u.usage.count >= DAILY_LIMIT) return { error: "daily_limit" };
  if ((countsForTrial || needsTrialLeft) && trialMessagesLeft(u) <= 0) return { error: "trial_limit" };
  u.usage.count++;
  let slot = null;
  if (countsForTrial) {
    if (!u.trialUsage || u.trialUsage.day !== day) u.trialUsage = { day, count: 0 };
    slot = u.trialUsage;
    slot.count++;
  }
  save();
  return {
    refund() {
      // only the same day's counter, and never below zero
      if (slot && u.trialUsage === slot && slot.count > 0) { slot.count--; save(); }
    },
  };
}

// --- http helpers ---
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=(self)",
};
function send(res, status, body, type = "application/json; charset=utf-8", extra = {}) {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", ...SECURITY_HEADERS, ...extra });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error("too_large"), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
async function readJson(req, limit = 16 * 1024) {
  if (!String(req.headers["content-type"] || "").includes("application/json")) {
    throw Object.assign(new Error("json_only"), { status: 415 });
  }
  try { return JSON.parse(await readBody(req, limit)); }
  catch (e) { if (e.status) throw e; throw Object.assign(new Error("bad_json"), { status: 400 }); }
}
const ipOf = (req) => req.socket.remoteAddress || "local";

// --- AI requests from the page: checked field by field; anything unexpected is refused ---
const LEVELS = ["A1", "A2", "B1", "B2", "C1"];
const LANGS = ["English", "Arabic", "Russian", "German", "Spanish", "Persian", "Korean", "French", "Japanese", "Chinese"];
const HISTORY_MAX_TURNS = 40;
const HISTORY_MAX_CHARS = 12000; // all turns together
const TURN_MAX = { me: 800, ai: 2000 }; // the page cuts learner messages at 800 characters
const LINE_BAD = /[\u0000-\u001f\u007f]/; // one-line fields: no control characters at all
const TEXT_BAD = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/; // free text: line breaks and tabs allowed
// each task: exactly these fields, and the most output tokens its answer may use (thinking tokens included)
const TASKS = {
  chat: { fields: ["task", "level", "lang", "topic", "focus", "history"], maxTokens: 4096 },
  keywords: { fields: ["task", "level", "lang", "topic"], maxTokens: 4096 },
  lesson: { fields: ["task", "level", "lang", "title"], maxTokens: 8192 },
  assess: { fields: ["task", "lang", "text"], maxTokens: 2048 },
};
const isLine = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max && !LINE_BAD.test(v);
const isText = (v, min, max) => typeof v === "string" && v.trim().length >= min && v.length <= max && !TEXT_BAD.test(v);
// returns a clean copy of the request, or null if anything is wrong
function checkAsk(b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return null;
  const spec = Object.prototype.hasOwnProperty.call(TASKS, b.task) ? TASKS[b.task] : null;
  if (!spec) return null;
  const keys = Object.keys(b);
  if (keys.length !== spec.fields.length || !spec.fields.every((f) => keys.includes(f))) return null;
  const q = { task: b.task };
  if ("level" in b) { if (!LEVELS.includes(b.level)) return null; q.level = b.level; }
  if (!LANGS.includes(b.lang)) return null;
  q.lang = b.lang;
  if ("topic" in b) { if (!isLine(b.topic, 120)) return null; q.topic = b.topic; }
  if ("title" in b) { if (!isLine(b.title, 80)) return null; q.title = b.title; }
  if ("text" in b) { if (!isText(b.text, 10, 600)) return null; q.text = b.text; }
  if ("focus" in b) {
    if (b.focus !== null && !isLine(b.focus, 80)) return null;
    q.focus = b.focus;
  }
  if ("history" in b) {
    const h = b.history;
    if (!Array.isArray(h) || h.length > HISTORY_MAX_TURNS) return null;
    let total = 0;
    q.history = [];
    for (const x of h) {
      if (!x || typeof x !== "object" || Array.isArray(x)) return null;
      const k = Object.keys(x);
      if (k.length !== 2 || !k.includes("role") || !k.includes("text")) return null;
      if (x.role !== "me" && x.role !== "ai") return null;
      if (!isText(x.text, 1, TURN_MAX[x.role])) return null;
      total += x.text.length;
      q.history.push({ role: x.role, text: x.text });
    }
    if (total > HISTORY_MAX_CHARS) return null;
    // the page asks only to open a conversation (empty) or to answer the learner's message
    if (q.history.length && q.history[q.history.length - 1].role !== "me") return null;
  }
  return q;
}

/* PROMPTS:start — every AI prompt. The server writes all prompts; the browser never sends prompt text.
   index.html has an identical copy, used only inside claude.ai. Change both together (docs/bugfixes/BUG-03/test-bug03.js checks they match). */
const PROMPTS={
chat:q=>{
  const t=q.history.map(h=>(h.role==="me"?"LEARNER: ":"TUTOR: ")+h.text).join("\n");
  return `You are a warm, patient Turkish conversation tutor inside a language-learning app.
Learner level: ${q.level} (CEFR). Learner's own language: ${q.lang}. Topic / scenario: ${q.topic}.
${q.focus?`GRAMMAR FOCUS: "${q.focus}". Create situations where the learner naturally needs this structure, model it in your own turns, and check it carefully in corrections.`:""}
Rules:
- Play your role and keep the conversation moving with ONE short turn (1-3 sentences) in natural, correct Turkish suited to ${q.level}. End with a question or prompt so the learner answers.
- For A1/A2 use very simple words and short sentences.
- If the learner's last message has Turkish mistakes (grammar, suffixes, vowel harmony, word choice, spelling incl. ç ş ğ ı ö ü), give the corrected sentence and a one- or two-sentence explanation in ${q.lang}. If no mistakes, leave correction empty.
- If the learner writes in another language, answer in Turkish and give them the Turkish way to say it as the correction.
- Stay friendly; steer away from inappropriate topics.
- Pick up to 3 useful words from YOUR reply, in dictionary form, with meanings in ${q.lang}.
Reply ONLY with JSON: {"reply":"Turkish","translation":"reply in ${q.lang}","correction":"","explanation":"","words":[{"tr":"","meaning":""}]}
${t?"Conversation so far:\n"+t:"The conversation has not started. Greet the learner and open the scenario."}`;
},
keywords:q=>`List the 10 most useful Turkish words or short phrases for a ${q.level} learner to handle this situation: "${q.topic}". Use correct dictionary forms. Give meanings in ${q.lang} and one very short example sentence in Turkish suited to ${q.level}.
Reply ONLY with JSON: {"words":[{"tr":"","meaning":"","example":""}]}`,
lesson:q=>`You are an expert teacher of Turkish as a foreign language. Write a short, clear lesson on "${q.title}" for a ${q.level} learner whose language is ${q.lang}.
- explanation: 2-4 short paragraphs in ${q.lang}, plain and friendly, explaining what the structure means, when to use it and how it is formed (mention vowel harmony / consonant changes where relevant).
- table: 4-8 rows showing forms, each with a correct Turkish example and its meaning in ${q.lang}.
- exercises: 6 multiple-choice questions in Turkish (a sentence with ___ for the gap, or a question). Exactly ONE option must be correct in standard Turkish; make sure no distractor is also acceptable. Give a one-sentence reason in ${q.lang}.
- tip: one memory tip in ${q.lang}.
Write suffixes in normal lowercase Turkish letters and list their real variants (e.g. "-dı / -di / -du / -dü"). NEVER use linguistic capital-letter notation such as -DI, -lAr or -(y)Im. Double-check every Turkish sentence for correctness.
Reply ONLY with JSON: {"explanation":["para"],"table":[{"form":"","example":"","meaning":""}],"exercises":[{"q":"","options":["","","",""],"answer":0,"why":""}],"tip":""}`,
assess:q=>`You are an experienced examiner of Turkish as a foreign language. Estimate the CEFR level (A1, A2, B1, B2 or C1) of this short learner text, judging grammar range, accuracy, vocabulary and sentence complexity. Be fair but not generous. Feedback in ${q.lang}: two short sentences, one strength and one thing to work on.
Learner text: """${q.text}"""
Reply ONLY with JSON: {"level":"A2","feedback":""}`
};
/* PROMPTS:end */

// a chat request that answers the learner's message is one trial message; everything else is not (product rule).
// A trial user with no messages left cannot open new conversations either (otherwise the topic field could be used to chat).
const isLearnerMessage = (q) => q.task === "chat" && q.history.length > 0;

// --- Gemini ---
// At most two Gemini calls per request: MODEL, then (only for a temporary problem) one retry on FALLBACK_MODEL.
// stillWanted() says whether the page is still waiting; if it has gone, the retry is skipped (nobody would see the answer).
async function askGemini(prompt, stillWanted = () => true, maxTokens = 8192) {
  try {
    return await askModel(MODEL, prompt, maxTokens);
  } catch (e) {
    // retryable = overloaded, rate-limited, temporary Google error, no answer in time, connection failed (see askModelOnce)
    // a bad request (400 etc.) is not retried: it would fail the same way and cost money
    if (!e.retryable) throw e.public || e;
    const retryModel = FALLBACK_MODEL || MODEL;
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    if (!stillWanted()) throw e.public || e;
    console.log(`${MODEL} unavailable, retrying once with ${retryModel}`);
    try { return await askModel(retryModel, prompt, maxTokens); } catch (e2) { throw e2.public || e2; }
  }
}
async function askModel(model, prompt, maxTokens) {
  try {
    return await askModelOnce(model, prompt, maxTokens);
  } catch (e) {
    if (e.public) throw e; // an answer from Google that was an error: already sorted out
    // no answer within AI_TIMEOUT_MS, or the connection to Google failed
    console.error("Gemini request failed", model, e.name === "TimeoutError" || e.name === "AbortError" ? `no answer in ${AI_TIMEOUT_MS} ms` : e.message);
    const pub = Object.assign(new Error("timeout"), { status: 504, code: "timeout" });
    throw Object.assign(new Error("gemini"), { retryable: true, public: pub });
  }
}
async function askModelOnce(model, prompt, maxTokens = 8192) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const r = await fetch(url, {
    signal: AbortSignal.timeout(AI_TIMEOUT_MS), // also covers reading the answer
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      // the page always expects JSON; thinking tokens count toward maxOutputTokens, so leave room
      generationConfig: {
        maxOutputTokens: maxTokens,
        responseMimeType: "application/json",
        ...(THINKING ? { thinkingConfig: { thinkingLevel: THINKING } } : {}),
      },
    }),
  });
  if (!r.ok) {
    // log only Google's short status word (e.g. UNAVAILABLE), not the error text, which could quote the learner's message
    const raw = await r.text().catch(() => "");
    let word = "";
    try { word = String(JSON.parse(raw)?.error?.status || ""); } catch (_) {}
    console.error("Gemini API error", model, r.status, word.slice(0, 40));
    // 429 (quota/rate limit), 500/502/503/504 (Google-side, usually temporary): tell the page "busy", and allow one retry
    const busy = TRANSIENT_STATUSES.has(r.status);
    const pub = busy ? Object.assign(new Error("busy"), { status: 503, code: "busy" }) : Object.assign(new Error("api"), { status: 502 });
    throw Object.assign(new Error("gemini"), { retryable: busy, public: pub });
  }
  const data = await r.json();
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || "").join("");
}

// --- Gemini text-to-speech (real Turkish pronunciation) ---
const ttsCache = new Map(); // voice|text -> { type, buf }; the same sentences are often replayed
function wav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
async function speakGemini(text, voiceName) {
  const key = voiceName + "|" + text;
  if (ttsCache.has(key)) return ttsCache.get(key);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent`;
  let r, data;
  try {
    r = await fetch(url, {
      signal: AbortSignal.timeout(TTS_TIMEOUT_MS), // also covers reading the answer
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
        },
      }),
    });
    if (r.ok) data = await r.json();
  } catch (e) {
    // no answer within TTS_TIMEOUT_MS, or the connection to Google failed: the page shows "listening is busy"
    console.error("Gemini TTS request failed", e.name === "TimeoutError" || e.name === "AbortError" ? `no answer in ${TTS_TIMEOUT_MS} ms` : e.message);
    throw Object.assign(new Error("busy"), { status: 503, code: "busy" });
  }
  if (!r.ok) {
    console.error("Gemini TTS error", r.status, (await r.text().catch(() => "")).slice(0, 300));
    throw r.status === 429 ? Object.assign(new Error("busy"), { status: 503, code: "busy" }) : Object.assign(new Error("tts"), { status: 502 });
  }
  const audio = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!audio) throw Object.assign(new Error("tts_empty"), { status: 502 });
  let buf = Buffer.from(audio.data, "base64");
  let type = String(audio.mimeType || "").toLowerCase();
  if (!type.startsWith("audio/wav") && !type.startsWith("audio/mpeg") && !type.startsWith("audio/ogg")) {
    const rate = Number((type.match(/rate=(\d+)/) || [])[1]) || 24000; // raw 16-bit PCM
    buf = wav(buf, rate);
    type = "audio/wav";
  }
  const out = { type, buf };
  ttsCache.set(key, out);
  if (ttsCache.size > 500) ttsCache.delete(ttsCache.keys().next().value);
  return out;
}

// --- Paddle ---
function planOf(priceId) {
  return Object.keys(PADDLE.prices).find((k) => PADDLE.prices[k] === priceId) || null;
}
function verifyPaddle(raw, header) {
  if (!PADDLE.webhookSecret || !header) return false;
  const parts = Object.fromEntries(String(header).split(";").map((p) => p.split("=")));
  const ts = Number(parts.ts);
  if (!ts || !parts.h1 || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const good = crypto.createHmac("sha256", PADDLE.webhookSecret).update(`${ts}:${raw}`).digest("hex");
  return parts.h1.length === good.length && crypto.timingSafeEqual(Buffer.from(parts.h1), Buffer.from(good));
}
function applySubscriptionEvent(evt) {
  const s = evt.data || {};
  let u = db.users[s.custom_data?.userId];
  if (!u) u = Object.values(db.users).find((x) => x.sub && (x.sub.id === s.id || x.sub.customerId === s.customer_id));
  if (!u) { console.warn("Paddle event for unknown user", evt.event_type, s.id); return; }
  // ignore events older than the one we already applied
  if (u.sub && u.sub.id === s.id && u.sub.occurredAt && evt.occurred_at < u.sub.occurredAt) return;
  const priceId = s.items?.[0]?.price?.id;
  u.sub = {
    id: s.id,
    customerId: s.customer_id,
    status: s.status,
    plan: planOf(priceId),
    renewsAt: s.current_billing_period?.ends_at || null,
    occurredAt: evt.occurred_at,
  };
  save();
  console.log(`Subscription ${s.status} for ${u.email} (${u.sub.plan || priceId})`);
}
async function portalUrl(u) {
  const r = await fetch(`${PADDLE_API}/customers/${encodeURIComponent(u.sub.customerId)}/portal-sessions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${PADDLE.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ subscription_ids: [u.sub.id] }),
  });
  if (!r.ok) {
    console.error("Paddle portal error", r.status, (await r.text().catch(() => "")).slice(0, 300));
    throw Object.assign(new Error("portal"), { status: 502 });
  }
  const j = await r.json();
  return j.data?.urls?.general?.overview;
}

// --- routes ---
const PAGE = path.join(__dirname, "index.html");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const routes = {
  "GET /api/config": async () => ({
    paddle: PADDLE.clientToken ? { token: PADDLE.clientToken, env: PADDLE_ENV, prices: PADDLE.prices } : null,
    trialDays: TRIAL_DAYS,
  }),

  "GET /api/me": async (req) => {
    const u = currentUser(req);
    if (!u) return [401, { error: "login" }];
    return { id: u.id, ...publicUser(u) };
  },

  "POST /api/signup": async (req, res) => {
    if (limited("auth:" + ipOf(req), 10)) return [429, { error: "rate_limited" }];
    const { email, password } = await readJson(req);
    const e = String(email || "").trim().toLowerCase();
    if (!EMAIL_RE.test(e) || e.length > 200) return [400, { error: "bad_email" }];
    if (typeof password !== "string" || password.length < 8 || password.length > 200) return [400, { error: "weak_password" }];
    if (byEmail(e)) return [409, { error: "exists" }];
    const id = crypto.randomUUID();
    const now = Date.now();
    db.users[id] = { id, email: e, ...hashPassword(password), createdAt: now, trialEndsAt: now + TRIAL_DAYS * 864e5, sub: null };
    save();
    res.setHeader("Set-Cookie", makeCookie(id));
    return { id, ...publicUser(db.users[id]) };
  },

  "POST /api/login": async (req, res) => {
    if (limited("auth:" + ipOf(req), 10)) return [429, { error: "rate_limited" }];
    const { email, password } = await readJson(req);
    const u = byEmail(String(email || "").trim().toLowerCase());
    if (!u || typeof password !== "string" || !checkPassword(password, u)) return [401, { error: "wrong_login" }];
    res.setHeader("Set-Cookie", makeCookie(u.id));
    return { id: u.id, ...publicUser(u) };
  },

  "POST /api/logout": async (req, res) => {
    res.setHeader("Set-Cookie", cookieHeader("", 0));
    return { ok: true };
  },

  "POST /api/portal": async (req) => {
    const u = currentUser(req);
    if (!u) return [401, { error: "login" }];
    if (!u.sub || !PADDLE.apiKey) return [400, { error: "no_subscription" }];
    return { url: await portalUrl(u) };
  },

  "POST /api/paddle/webhook": async (req) => {
    const raw = await readBody(req, 256 * 1024);
    if (!verifyPaddle(raw, req.headers["paddle-signature"])) return [401, { error: "bad_signature" }];
    const evt = JSON.parse(raw);
    if (String(evt.event_type).startsWith("subscription.")) applySubscriptionEvent(evt);
    return { ok: true };
  },

  "POST /api/ask": async (req) => {
    const u = currentUser(req);
    if (!u) return [401, { error: "login" }];
    if (!hasAccess(u)) return [402, { error: "subscribe" }];
    if (!API_KEY) return [503, { error: "no_key" }];
    if (limited("ask:" + u.id, RATE_LIMIT)) return [429, { error: "rate_limited" }];
    // the page sends a task and its settings, never prompt text; old-style {prompt, kind} requests are refused here
    const q = checkAsk(await readJson(req, 48 * 1024));
    if (!q) return [400, { error: "bad_request" }];
    // the trial decision comes only from the checked request, never from a field the page chooses
    const trialUser = !isPaid(u);
    const use = useAllowance(u, trialUser && isLearnerMessage(q), trialUser && q.task === "chat");
    if (use.error) return [429, { error: use.error }];
    try {
      // the page closed or gave up (its socket is gone): askGemini then skips its retry
      const text = await askGemini(PROMPTS[q.task](q), () => !req.socket.destroyed, TASKS[q.task].maxTokens);
      return { text, trialMessagesLeft: trialMessagesLeft(u) };
    } catch (e) {
      use.refund(); // a failed answer doesn't use up a trial message
      throw e;
    }
  },
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "POST" && url.pathname === "/api/tts") {
    try {
      const u = currentUser(req);
      if (!u) return send(res, 401, { error: "login" });
      if (!hasAccess(u)) return send(res, 402, { error: "subscribe" });
      if (!API_KEY) return send(res, 503, { error: "no_key" });
      const b = await readJson(req, 8 * 1024);
      // exactly {text, voice}; voice is "female" or "male"; at most MAX_TTS_CHARS characters
      const keys = b && typeof b === "object" && !Array.isArray(b) ? Object.keys(b) : null;
      if (!keys || keys.length !== 2 || !keys.includes("text") || !keys.includes("voice")) return send(res, 400, { error: "bad_request" });
      if (b.voice !== "female" && b.voice !== "male") return send(res, 400, { error: "bad_request" });
      const t = typeof b.text === "string" ? b.text.trim() : "";
      if (!t || t.length > MAX_TTS_CHARS || TEXT_BAD.test(t)) return send(res, 400, { error: "bad_text" });
      const voiceName = VOICES[b.voice];
      if (!ttsCache.has(voiceName + "|" + t)) {
        if (limited("tts:" + u.id, RATE_LIMIT)) return send(res, 429, { error: "rate_limited" });
        const use = useAllowance(u, false);
        if (use.error) return send(res, 429, { error: use.error });
      }
      const { type, buf } = await speakGemini(t, voiceName);
      return send(res, 200, buf, type);
    } catch (e) {
      if (!e.status) console.error(e);
      return send(res, e.status || 500, { error: e.code || "failed" });
    }
  }

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    fs.readFile(PAGE, (err, html) => {
      if (err) return send(res, 500, { error: "page_missing" });
      send(res, 200, html, "text/html; charset=utf-8");
    });
    return;
  }

  const handler = routes[`${req.method} ${url.pathname}`];
  if (!handler) return send(res, 404, { error: "not_found" });
  try {
    const out = await handler(req, res);
    const [status, body] = Array.isArray(out) ? out : [200, out];
    send(res, status, body);
  } catch (e) {
    if (!e.status) console.error(e);
    // never leak internal details or keys to the browser
    send(res, e.status || 500, { error: e.code || "failed" });
  }
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") console.error(`Port ${PORT} is already used by another program. Try another one, e.g.: node server.js ${PORT + 1}`);
  else console.error(e.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  console.log(`Sohbet is running: http://${HOST === "0.0.0.0" ? "127.0.0.1" : HOST}:${PORT}  (keep this window open)`);
  if (!API_KEY) console.log("Note: no GEMINI_API_KEY found. The AI tutor won't answer until you add it to .env");
  if (!PADDLE.clientToken) console.log("Note: Paddle is not set up yet. Sign-up and the free trial work; paid plans appear once the PADDLE_* lines in .env are filled in.");
});
