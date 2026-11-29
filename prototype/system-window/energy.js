/* Energy: what you burn, what you eat, and the balance between them. Offline, no AI.
 *
 * Burn for a day = rest (BMR, Mifflin–St Jeor, from food.js) + daily living + the exercise your quests logged.
 *   - Daily living is BMR × 0.2 (the sedentary factor 1.2), when your quests track exercise. If none of your quests is
 *     exercise, the activity level you chose on the Body screen stands in for it (TDEE), as before.
 *   - Exercise is (MET − 1) × kg × hours for each exercise quest's logged value, from the Compendium of Physical
 *     Activities. The "− 1" leaves out the resting energy already counted in BMR, so nothing is counted twice.
 *     Quests that are not exercise (reading, water, a bed made) add nothing.
 * Intake comes from the food log (food.js); the AI is only used there, to read food the table does not know.
 *
 * The Burn Gate: when a day's added sugar or junk goes past its limit, a short brisk walk sized to the excess opens for that
 * day. It is a Penalty Quest in the PRD's sense: it ends with the day, it never blocks the Daily Quest, never costs XP or
 * Mana, and clearing it pays a small bonus. It is not opened when BMI is under 18.5 or the Lantern is lit, never asks for
 * more than 40 minutes, and the player can switch it off.
 */
const Energy = (() => {
  const KEY = "cheyme.energy.v1";
  const RULES = {
    livingFactor: 0.2,           // daily living above rest, with exercise tracked by quests (sedentary 1.2)
    sugarShare: 0.10,            // added sugar limit: 10% of the day's energy target (WHO), in grams
    sugarMinG: 30, sugarMaxG: 60,
    junkKcal: 400,               // junk calories a day before they count as excess
    gateMinKcal: 60,             // a smaller excess opens no Gate
    gateMinMin: 10, gateMaxMin: 40,
    walkMET: 4.3,                // brisk walk, 5.6 km/h
    gateXP: 15,
    kcalPerKg: 7700,             // energy in a kilogram of body weight, for the weekly trend
  };
  /* Exercise by quest name: [pattern, MET, how to read a count (seconds per rep)]. First match wins. */
  const ACTS = [
    [/push.?ups?/i, 8, 2.5], [/pull.?ups?|chin.?ups?/i, 8, 3], [/burpees?/i, 10, 4], [/jumping.?jacks?/i, 8, 1],
    [/squats?/i, 5.5, 3], [/lunges?/i, 5, 3], [/sit.?ups?|crunch/i, 3.8, 3], [/plank/i, 3.8],
    [/\brun|jog|sprint/i, 9.8], [/walk|steps?\b|hike|trek/i, 3.5], [/cycl|bike|bicycle/i, 7.5], [/swim/i, 7],
    [/skip|jump.?rope/i, 11], [/yoga/i, 2.5], [/stretch|mobility/i, 2.3], [/danc|zumba/i, 5],
    [/football|soccer|basketball|badminton|tennis|cricket|volleyball|sport/i, 6.5],
    [/gym|work.?out|exercise|training|lift|weights|strength|hiit|cardio|calisthenics/i, 5],
  ];
  const actFor = name => ACTS.find(([re]) => re.test(name || "")) || null;

  let S = load();
  function load(){ try { return { penalties: true, gates: {}, water: {}, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch { return { penalties: true, gates: {}, water: {} }; } }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }

  /** Net exercise energy (kcal) of one logged value, by the quest's measurement. 0 when it is not exercise. */
  function burnOf(name, m, value, kg, effortMinutes = 15){
    const a = actFor(name);
    if (!a || value == null) return 0;
    const [, met, secPerRep] = a, perMin = (met - 1) * kg / 60;
    const unit = String(m?.unit || "").toLowerCase(), type = m?.type;
    if (type === "boolean") return value ? perMin * effortMinutes : 0;
    const v = Number(value) || 0;
    if (type === "duration" || /^(min|mins|minutes?)$/.test(unit)) return perMin * v;
    if (/^(s|sec|secs|seconds?)$/.test(unit) || /\(sec\)/i.test(name)) return perMin * v / 60;
    if (/^(h|hr|hrs|hours?)$/.test(unit)) return perMin * v * 60;
    if (/steps?/.test(unit) || /steps?\b/i.test(name)) return v * 0.00045 * kg;          // net, about 0.03 kcal a step at 70 kg
    if (/^km$|kilomet/.test(unit)) return v * kg * (/\brun|jog/i.test(name) ? 0.95 : 0.6);
    if (secPerRep) return perMin * v * secPerRep / 60;                                  // reps
    return perMin * v;                                                                   // otherwise read as minutes
  }
  /** Exercise from a day's logged quests: [{ name, kcal }] (a checklist reads each item on its own). */
  function questBurn(dayKey, kg){
    const E = typeof Engine !== "undefined" ? Engine : null;
    if (!E) return [];
    const D = E.state.days[dayKey] || {}, out = [];
    for (const t of E.state.trackables) {
      const v = D.values?.[t.id];
      if (v == null) continue;
      const m = t.measurement || {};
      if (m.type === "checklist") {
        (m.items || []).forEach((it, i) => { const k = burnOf(it.name, { type: "count", unit: /\(sec\)/i.test(it.name) ? "sec" : it.unit }, (v || [])[i], kg, 0);
          if (k > 0) out.push({ name: `${t.name}: ${it.name}`, kcal: k }); });
      } else {
        const k = burnOf(t.name, m, v, kg, t.effortMinutes);
        if (k > 0) out.push({ name: t.name, kcal: k });
      }
    }
    const g = S.gates[dayKey];
    if (g && g.done > 0) out.push({ name: "Burn Gate walk", kcal: (RULES.walkMET - 1) * kg / 60 * g.done });
    return out;
  }
  /** Do the player's quests track exercise at all? Then daily living is the sedentary factor and the quests add the rest. */
  const tracksExercise = () => typeof Engine !== "undefined" && Engine.state.trackables.some(t => t.lifecycle === "active" &&
    (actFor(t.name) || (t.measurement?.items || []).some(it => actFor(it.name))));

  /** A water quest, if the player has one: its glasses are Fuel's water count, and Fuel's + and − log to it.
   *  perGlass converts its unit (ml, litres, or glasses / cups / a plain count) to glasses of 250 ml. */
  function waterQuest(){
    if (typeof Engine === "undefined") return null;
    const t = Engine.state.trackables.find(x => x.lifecycle === "active" && /\bwater\b|hydrat/i.test(x.name || "") && ["count", "quantity"].includes(x.measurement?.type));
    if (!t) return null;
    const u = String(t.measurement.unit || "").toLowerCase();
    return { t, perGlass: /\bml\b|millil/.test(u) ? 250 : /^(l|ltr|litres?|liters?)$/.test(u) ? 0.25 : 1 };
  }
  function waterOn(dayKey){
    const w = waterQuest();
    if (!w) return { glasses: S.water[dayKey] || 0, quest: null };
    const v = (typeof Engine !== "undefined" && Engine.state.days[dayKey]?.values?.[w.t.id]) || 0;
    return { glasses: Math.round(v / w.perGlass * 10) / 10, quest: w.t.name };
  }
  /** The day's ledger: what went in, what went out, and the balance. */
  function day(dayKey = Food.dayKey()){
    const p = Food.profile, T = Food.targets(), kg = p.weightKg, tot = Food.totalsOn(dayKey);
    const ex = questBurn(dayKey, kg), exKcal = ex.reduce((a, x) => a + x.kcal, 0);
    const byQuests = tracksExercise();
    const base = byQuests ? T.bmr * (1 + RULES.livingFactor) : T.tdee;
    const burn = Math.round(base + exKcal);
    const goal = Food.GOAL_KCAL[p.goal] || 0;
    const sugarLimit = Math.round(Math.min(RULES.sugarMaxG, Math.max(RULES.sugarMinG, T.kcal * RULES.sugarShare / 4)));
    const balance = Math.round(tot.kcal - burn);
    return { day: dayKey, intake: Math.round(tot.kcal), burn, rest: Math.round(T.bmr), living: Math.round(base - T.bmr), exercise: Math.round(exKcal),
             exerciseItems: ex.map(x => ({ name: x.name, kcal: Math.round(x.kcal) })), byQuests, balance, goal,
             onTrack: Math.abs(balance - goal) <= 200, p: tot.p, c: tot.c, f: tot.f, sugar: tot.sugar, sugarLimit, junkKcal: tot.junkKcal,
             protein: T.protein, carbs: T.carbs, fat: T.fat, target: T.kcal, water: waterOn(dayKey).glasses, waterQuest: waterOn(dayKey).quest, waterGlasses: Math.round(T.waterL * 4),
             goalIntake: Math.round(burn + goal),
             meals: tot.meals, entries: tot.entries };
  }
  /** The last 7 days that have food logged: average balance and the weight change it points to. */
  function week(today = Food.dayKey()){
    const days = Food.daysLogged().filter(k => k <= today).slice(-7);
    if (!days.length) return { days: 0, avgBalance: 0, kgPerWeek: 0 };
    const bal = days.map(k => day(k).balance), avg = bal.reduce((a, b) => a + b, 0) / bal.length;
    return { days: days.length, avgBalance: Math.round(avg), kgPerWeek: Math.round(avg * 7 / RULES.kcalPerKg * 100) / 100 };
  }

  /** Every day with food logged, added up: for the System page's Fuel record.
   *  Days are read with today's profile (weight, goal), so older days are estimates on the same footing. */
  function history(today = Food.dayKey(), span = 14){
    const keys = Food.daysLogged().filter(k => k <= today);
    const back = n => Food.dayKey(new Date(Date.now() - n * 864e5));
    const recent = [];
    for (let i = span - 1; i >= 0; i--) { const k = back(i); recent.push({ day: k, balance: keys.includes(k) ? day(k).balance : null }); }
    if (!keys.length) return { days: 0, first: null, streak: 0, recent };
    const L = keys.map(k => day(k)), sum = f => L.reduce((a, x) => a + f(x), 0), n = L.length;
    const set = new Set(keys); let streak = 0, i = set.has(today) ? 0 : 1;   // today not logged yet does not break it
    while (set.has(back(i))) { streak++; i++; }
    const net = sum(x => x.balance), gates = Object.values(S.gates);
    return { days: n, first: keys[0], streak, recent,
      netKcal: Math.round(net), kgChange: Math.round(net / RULES.kcalPerKg * 100) / 100,
      avgIntake: Math.round(sum(x => x.intake) / n), avgBurn: Math.round(sum(x => x.burn) / n), avgBalance: Math.round(net / n),
      onTrackDays: L.filter(x => x.onTrack).length, proteinDays: L.filter(x => x.p >= x.protein * 0.9).length,
      sugarOverDays: L.filter(x => x.sugar > x.sugarLimit).length, avgProtein: Math.round(sum(x => x.p) / n),
      gatesOpened: gates.length, gatesCleared: gates.filter(g => g.cleared).length };
  }

  /* ---------- the Burn Gate ---------- */
  /** Check the day after food is logged. Opens (or enlarges) the day's Gate when sugar or junk is past its limit and it is safe
   *  to ask for a walk. Returns the Gate when it just opened or grew, else null. */
  function check(dayKey = Food.dayKey(), safety = {}){
    if (!S.penalties) return null;
    const L = day(dayKey), T = Food.targets();
    if (T.bmi < 18.5 || safety.lanternLit) return null;
    const sugarOver = Math.max(0, L.sugar - L.sugarLimit), junkOver = Math.max(0, L.junkKcal - RULES.junkKcal);
    const excess = Math.round(sugarOver * 4 + junkOver);
    if (excess < RULES.gateMinKcal) return null;
    const perMin = (RULES.walkMET - 1) * Food.profile.weightKg / 60;
    const minutes = Math.max(RULES.gateMinMin, Math.min(RULES.gateMaxMin, Math.ceil(excess / perMin / 5) * 5));
    const g = S.gates[dayKey], reason = sugarOver && junkOver ? "sugar and junk" : sugarOver ? "sugar" : "junk";
    if (g && (g.cleared || g.minutes >= minutes)) return null;
    S.gates[dayKey] = { minutes, excess, reason, sugar: L.sugar, junkKcal: L.junkKcal, done: g?.done || 0, cleared: false, opened: g?.opened || Date.now() };
    save();
    try { console.log(`energy gate ${dayKey}: ${minutes} min for ${excess} kcal of ${reason}`); } catch {}
    return S.gates[dayKey];
  }
  const gate = (dayKey = Food.dayKey()) => S.gates[dayKey] || null;
  /** Walk minutes toward the day's Gate. Returns { cleared, xp } when this cleared it. */
  function walk(minutes, dayKey = Food.dayKey()){
    const g = S.gates[dayKey];
    if (!g || g.cleared) return null;
    g.done = Math.max(0, g.done + minutes);
    let out = null;
    if (g.done >= g.minutes) { g.cleared = true; out = { cleared: true, xp: RULES.gateXP, events: [] };
      try { if (typeof Engine !== "undefined") out.events = Engine.awardBonus?.(RULES.gateXP, "burn-gate") || []; } catch {}
      try { console.log(`energy gate ${dayKey}: cleared`); } catch {} }
    save();
    return out || { cleared: false };
  }
  function setPenalties(on){ S.penalties = !!on; save(); }
  function addWater(n, dayKey = Food.dayKey()){ S.water[dayKey] = Math.max(0, (S.water[dayKey] || 0) + n); save(); return S.water[dayKey]; }

  return { RULES, ACTS, burnOf, questBurn, day, week, history, check, gate, walk, addWater, waterQuest, setPenalties, get penalties(){ return S.penalties; }, reload(){ S = load(); } };
})();
