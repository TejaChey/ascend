/* AI link: one small, provider-agnostic client.
 *
 * Every provider here speaks the OpenAI-compatible /chat/completions format (Gemini,
 * Groq, OpenRouter, OpenAI and xAI all offer it), so switching is a preset, not code.
 * The key is the user's own (BYOK) and stays on the device. AI only ever *proposes*:
 * results are validated, bounded, and shown for confirmation. It never changes XP,
 * penalties or rules, and it never sees mood, Sanctuary or medication data.
 */
const AI = (() => {
  const PRESETS = {
    off:        { label: "Off", base: "", model: "" },
    gemini:     { label: "Gemini", base: "https://generativelanguage.googleapis.com/v1beta/openai",
                  // The friends build (flavor.js sets CHEYME_FLAVOR = "friends") gets the Lite model; personal keeps 3.8 Flash.
                  // A getter, so it reads the flag when it is used, not when this file loads.
                  get model() { return typeof window !== "undefined" && window.CHEYME_FLAVOR === "friends" ? "gemini-3.5-flash-lite" : "gemini-3.8-flash"; },
                  note: "Free tier: prompts may be used by Google to improve its products." },
    groq:       { label: "Groq", base: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile",
                  note: "Free tier with small daily limits. Text only for this model." },
    openrouter: { label: "OpenRouter", base: "https://openrouter.ai/api/v1", model: "meta-llama/llama-3.3-70b-instruct:free",
                  note: "Free models: about 50 requests/day, rotate often, provider data policies vary." },
    openai:     { label: "OpenAI", base: "https://api.openai.com/v1", model: "gpt-4o-mini", note: "Paid, no free tier." },
    xai:        { label: "xAI Grok", base: "https://api.x.ai/v1", model: "grok-3-mini", note: "Paid. Free credits reportedly ended in 2026." },
  };
  const KEY = "cheyme.ai.v1";
  const DAILY_CAP = 40;   // protects free-tier quotas and the user's wallet
  // In the Android app the key goes to window.Vault (Keystore-encrypted); everything else stays in local storage.
  const vault = () => window.Vault && typeof Vault.get === "function";
  // Which provider a key belongs to, from its shape. Only used when no real provider is set.
  function guessProvider(key) {
    return key.startsWith("gsk_") ? "groq" : key.startsWith("sk-or-") ? "openrouter" : key.startsWith("xai-") ? "xai" : key.startsWith("sk-") ? "openai" : "gemini";
  }
  let cfg = load();
  if (cfg.key && !PRESETS[cfg.provider]?.base) { cfg.provider = guessProvider(cfg.key); save(); }
  function load() {
    let c; try { c = { provider: "off", model: "", key: "", used: {}, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { c = { provider: "off", model: "", key: "", used: {} }; }
    if (vault()) c.key = Vault.get("ai.key") || c.key;
    return c;
  }
  function save() {
    const { key, ...rest } = cfg;
    if (vault()) Vault.set("ai.key", key || "");
    try { localStorage.setItem(KEY, JSON.stringify(vault() ? rest : cfg)); } catch {}
  }
  const today = () => new Date().toISOString().slice(0, 10);

  // A saved key is the switch: the add mode is on whenever a key is saved. load() and configure() keep a key's provider real.
  const enabled = () => !!cfg.key;
  function configure(c) { cfg = { ...cfg, ...c }; if (!c.model && c.provider) cfg.model = PRESETS[c.provider]?.model || ""; if (cfg.key && !PRESETS[cfg.provider]?.base) cfg.provider = guessProvider(cfg.key); save(); }

  /** Model names get retired (a 404). Ask the provider what this key can use and take its newest Flash/text model. */
  async function pickModel(p, lite = false){
    try {
      const r = await fetch(p.base + "/models", { headers: { Authorization: "Bearer " + cfg.key } });
      if (!r.ok) return false;
      const ids = ((await r.json()).data || []).map(m => String(m.id).replace(/^models\//, ""))
        .filter(id => !/tts|image|audio|live|embed|vision|guard|whisper/i.test(id));
      const pick = (lite ? ids.filter(id => /lite/i.test(id) && id !== cfg.model).sort().pop() : null)
                || ids.filter(id => /flash/i.test(id) && !/lite/i.test(id)).sort().pop()
                || ids.filter(id => /flash|mini|instant|8b|versatile/i.test(id)).sort().pop() || ids[0];
      if (!pick || pick === cfg.model) return false;
      cfg.model = pick; save(); return true;
    } catch { return false; }
  }

  async function chat(messages, { json = true, timeoutMs = 20000, retried = false } = {}) {
    if (!enabled()) throw new Error("AI link is off");
    const n = cfg.used[today()] || 0;
    if (n >= DAILY_CAP) throw new Error("Daily AI limit reached");
    cfg.used = { [today()]: n + 1 }; save();
    const p = PRESETS[cfg.provider];
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(p.base + "/chat/completions", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + cfg.key },
        body: JSON.stringify({ model: cfg.model || p.model, messages, temperature: 0.2,
                               ...(json ? { response_format: { type: "json_object" } } : {}) }),
      });
      if (res.status === 404 && !retried && await pickModel(p)) return chat(messages, { json, timeoutMs, retried: true });
      if (!res.ok){
        // Say why, in the provider's words (quota, bad key, model), not just a number.
        let why = ""; try { const e = await res.json(); why = (Array.isArray(e) ? e[0] : e)?.error?.message || ""; } catch {}
        // Free tier with no quota for this model ("limit: 0"): fall back to a lighter model once.
        if (res.status === 429 && !retried && /limit:\s*0|free.?tier/i.test(why) && await pickModel(p, true))
          return chat(messages, { json, timeoutMs, retried: true });
        throw new Error(`${p.label} ${res.status}${why ? ": " + why.split(/[.\n]/)[0].slice(0, 140) : ""}`);
      }
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || "";
      return json ? JSON.parse(text.replace(/^```(json)?|```$/g, "").trim()) : text;
    } finally { clearTimeout(timer); }
  }

  /* ---------- tasks (fixed list; each has a schema, bounds and a fallback) ---------- */

  const MEAL_SYSTEM = `You convert a meal description (and optional photo) into JSON for a nutrition log in India.
Return {"items":[{"name":string,"quantity":number,"unit":string,"grams":number,"kcal":number,"protein_g":number,"carbs_g":number,"fat_g":number,"confidence":"high"|"medium"|"low"}]}.
Use common Indian home portions when none is given (1 roti ≈ 40 g, 1 katori dal ≈ 150–200 g, 1 plate biryani ≈ 300–350 g).
Include cooking oil you can reasonably infer. Only list foods. No advice, no commentary.`;

  /** Text and/or photo → item list. Known foods get table values (Food.fromAi). */
  async function parseMeal(text, imageDataUrl) {
    const content = imageDataUrl
      ? [{ type: "text", text: text || "Identify the foods and portions in this photo." }, { type: "image_url", image_url: { url: imageDataUrl } }]
      : text;
    const out = await chat([{ role: "system", content: MEAL_SYSTEM }, { role: "user", content }]);
    if (!Array.isArray(out.items)) throw new Error("Unexpected AI reply");
    return Food.fromAi(out.items);
  }

  const FORGE_SYSTEM = `You turn a person's goal into ONE trackable for a habit app. Reply with JSON only:
{"name":string(max 40),"measurement":{"type":"boolean"|"count"|"duration"|"atMost"|"checklist","target":number?,"unit":string?,
"items":[{"name":string,"target":number}]?},"schedule":{"type":"daily"}|{"type":"weekdays","days":[0-6]}|{"type":"interval","every":2-60}|{"type":"perWeek","times":1-6}|{"type":"repeat","times":1-30,"every":5-240,"start":"HH:MM"}|{"type":"window","start":"HH:MM","end":"HH:MM"},
"statMap":{"STR"|"VIT"|"AGI"|"INT"|"SEN":number},"difficulty":"easy"|"normal"|"hard","effortMinutes":number}
Rules:
- One exercise or activity named ("just pushups", "read 20 pages", "plank") is ONE "count" quest. Its target is the amount for one session, and its unit names what is counted (reps, pages, sec, min). "Just" means nothing else gets added.
- Use "checklist" only for a routine (e.g. "push pull legs") or when the person names two or more exercises. Checklist items are the exercises they named; for a routine, add exercises to make 3–8 in all. Each item "target" is the TOTAL for one session in reps (3 sets of 10 = 30, never the number of sets) or seconds for holds (name them "Plank (sec)").
- If no numbers are given, pick beginner totals: push-ups 30 reps, pull-ups 15, squats 40, plank 60 sec, reading 20 pages.
- effortMinutes is how long one session takes: 30 push-ups is about 5, a 45-minute workout is 45.
- Schedule: "every N days" or "every other day" is interval (every N). "N times a week" with no named days is perWeek (times N). Named days like "Mon, Wed, Fri" are weekdays (0 = Sunday), and "weekdays" means Monday to Friday, [1,2,3,4,5]. A time such as "at 7am" is window with start 07:00 and end one hour later; "8 to 10" is 08:00 to 10:00. Several reminders a day, such as "10 times every 40 minutes from 8am", are repeat (times 10, every 40, start "08:00"). Otherwise daily.
- Example: "just pushups" → {"name":"Push-ups","measurement":{"type":"count","target":30,"unit":"reps"},"schedule":{"type":"daily"},"statMap":{"STR":1},"difficulty":"normal","effortMinutes":5}
Limits (screen time, junk food) are "atMost";
statMap names exactly one stat with weight 1: the ability the goal trains (STR, VIT, AGI, INT or SEN). Days use 0=Sunday. Never give medical or injury advice.`;

  /** "Push pull legs 3 days a week" → a validated trackable spec, ready for the Forge preview. */
  async function forgeFromText(text) {
    return validateSpec(await chat([{ role: "system", content: FORGE_SYSTEM }, { role: "user", content: text }]));
  }

  function validateSpec(s) {
    const types = ["boolean", "count", "duration", "atMost", "checklist"], stats = ["STR", "VIT", "AGI", "INT", "SEN"];
    const num = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Number(v) || d));
    const m = s.measurement || {};
    const type = types.includes(m.type) ? m.type : "boolean";
    const measurement = type === "checklist"
      ? { type, items: (m.items || []).slice(0, 10).map(i => ({ name: String(i.name || "Exercise").slice(0, 30), target: num(i.target, 1, 1000, 10) })) }
      : type === "boolean" ? { type } : { type, target: num(m.target, 1, 10000, 10), unit: String(m.unit || "").slice(0, 10) };
    if (type === "checklist" && !measurement.items.length) measurement.items = [{ name: "Exercise", target: 10 }];
    let statMap = Object.fromEntries(Object.entries(s.statMap || {}).filter(([k]) => stats.includes(k)).sort((a, b) => b[1] - a[1]).slice(0, 1).map(([k]) => [k, 1]));
    if (!Object.keys(statMap).length) statMap = { INT: 1 };
    const sc = s.schedule || {}, clock = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || "") ? v : null;
    let sched = { type: "daily" };
    if (sc.type === "weekdays" && Array.isArray(sc.days)) {
      const days = [...new Set(sc.days.map(Number).filter(d => d >= 0 && d <= 6))];
      if (days.length) sched = { type: "weekdays", days };
    } else if (sc.type === "interval") sched = { type: "interval", every: num(sc.every, 2, 60, 2) };
    else if (sc.type === "perWeek") sched = { type: "perWeek", times: num(sc.times, 1, 6, 3) };
    else if (sc.type === "window" && clock(sc.start) && clock(sc.end) && sc.end > sc.start) sched = { type: "window", start: sc.start, end: sc.end };
    else if (sc.type === "repeat" && clock(sc.start)) sched = { type: "repeat", times: num(sc.times, 1, 30, 10), every: num(sc.every, 5, 240, 40), start: sc.start };
    return { name: String(s.name || "New quest").slice(0, 40), measurement, schedule: sched, statMap,
             difficulty: ["easy", "normal", "hard"].includes(s.difficulty) ? s.difficulty : "normal",
             effortMinutes: num(s.effortMinutes, 1, 240, 15) };
  }

  return { PRESETS, get config() { return { ...cfg, key: cfg.key ? "••••" + cfg.key.slice(-4) : "" }; },
           enabled, configure, forget() { cfg.key = ""; save(); }, parseMeal, forgeFromText, validateSpec, usedToday: () => cfg.used[today()] || 0, DAILY_CAP,
           async test() { return chat([{ role: "user", content: 'Reply with {"ok":true}' }]); } };
})();
