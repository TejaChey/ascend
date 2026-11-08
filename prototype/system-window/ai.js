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
    gemini:     { label: "Gemini", base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.8-flash",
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
  let cfg = load();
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

  const enabled = () => cfg.provider !== "off" && !!cfg.key;
  function configure(c) { cfg = { ...cfg, ...c }; if (!c.model && c.provider) cfg.model = PRESETS[c.provider]?.model || ""; save(); }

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
"items":[{"name":string,"target":number}]?},"schedule":{"type":"daily"}|{"type":"weekdays","days":[0-6]},
"statMap":{"STR"|"VIT"|"AGI"|"INT"|"SEN":number},"difficulty":"easy"|"normal"|"hard","effortMinutes":number}
Rules: workouts are "checklist" with 3–8 exercises. Each exercise "target" is the TOTAL for one session in reps
(3 sets of 10 = 30, never the number of sets) or seconds for holds like planks (name them "Plank (sec)").
If no numbers are given, pick beginner totals (e.g. push-ups 30, pull-ups 15, squats 40, plank 60 sec).
Limits (screen time, junk food) are "atMost";
statMap uses at most 2 stats summing to 1; days use 0=Sunday. Never give medical or injury advice.`;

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
    let statMap = Object.fromEntries(Object.entries(s.statMap || {}).filter(([k]) => stats.includes(k)).slice(0, 2));
    if (!Object.keys(statMap).length) statMap = { INT: 1 };
    const sched = s.schedule?.type === "weekdays" && Array.isArray(s.schedule.days)
      ? { type: "weekdays", days: [...new Set(s.schedule.days.map(Number).filter(d => d >= 0 && d <= 6))] } : { type: "daily" };
    if (sched.type === "weekdays" && !sched.days.length) sched.type = "daily";
    return { name: String(s.name || "New quest").slice(0, 40), measurement, schedule: sched, statMap,
             difficulty: ["easy", "normal", "hard"].includes(s.difficulty) ? s.difficulty : "normal",
             effortMinutes: num(s.effortMinutes, 1, 240, 15) };
  }

  return { PRESETS, get config() { return { ...cfg, key: cfg.key ? "••••" + cfg.key.slice(-4) : "" }; },
           enabled, configure, forget() { cfg.key = ""; save(); }, parseMeal, forgeFromText, validateSpec, usedToday: () => cfg.used[today()] || 0, DAILY_CAP,
           async test() { return chat([{ role: "user", content: 'Reply with {"ok":true}' }]); } };
})();
