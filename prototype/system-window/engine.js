/* Cheyme quest engine (prototype).
 *
 * Everything the user tracks is a *trackable* described by data, never by code:
 * what it is, how it's measured, when it's due, which stats it feeds. The engine
 * turns logged values into credit, XP, stat gains, daily clears and level-ups using
 * the rules in docs/05-customization-engine.md. RULES is the only place numbers live.
 */
const Engine = (() => {
  const RULES = {
    pot: { full: 100, reduced: 75, minimum: 50 },  // daily objective XP pot by Condition
    clearBonus: 50,                                 // Daily Quest clear bonus
    maxDaily: 5,                                    // objective cap per Daily Quest
    trialDays: 7, trialFactor: 0.5,                 // new trackables: half weight, no penalty
    overBonusMax: 0.2,                              // overachievement adds at most +20%
    level: { k: 40, exp: 1.5 },                     // XP to next level = round(k * L^exp); was 1.3 (see curveFrom)
    pointsPerLevel: 3,                              // allocatable stat points per level
    momentumHalfLifeDays: 13,                       // Loop Habit Tracker style EMA
  };
  const STATS = ["STR", "VIT", "AGI", "INT", "SEN"];
  const STAT_NAMES = { STR: "STRENGTH", VIT: "VITALITY", AGI: "AGILITY", INT: "INTELLIGENCE", SEN: "SENSE" };
  const KEY = "cheyme.engine.v1";

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // The day runs 04:00 to 04:00 local time, same as the phone's Mana ledger (ManaLedger.kt).
  const RESET_HOUR = 4;
  const dayKey = (d = new Date()) => { const x = new Date(d.getTime() - RESET_HOUR * 36e5);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const uid = () => Math.random().toString(36).slice(2, 9);

  const OLD_EXP = 1.3;   // the curve before it was steepened; see xpForNext
  let S = load();

  function blank() {
    return {
      v: 1,
      player: { xpTotal: 0, curveFrom: 1, statPoints: Object.fromEntries(STATS.map(s => [s, 0])), freePoints: 0, condition: "full" },
      trackables: [],
      days: {},          // dayKey -> { values: {id: value}, awarded: {id: xp}, cleared: bool }
      events: [],        // append-only log (trimmed in the prototype)
    };
  }
  function load() {
    let s; try { s = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { s = blank(); }
    if (s.player.curveFrom == null) {
      // Saved before the steeper curve: finish the current level at the old cost, steeper after that.
      let L = 1, left = s.player.xpTotal;
      const old = l => Math.round(RULES.level.k * Math.pow(l, OLD_EXP));
      while (left >= old(L)) { left -= old(L); L++; }
      s.player.curveFrom = s.player.xpTotal > 0 ? L + 1 : 1;
    }
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
  function record(type, data) { S.events.push({ at: Date.now(), type, ...data }); if (S.events.length > 500) S.events.shift(); }

  /* ---------- levels ---------- */
  /* The curve was steepened (1.3 → 1.5). Levels you'd already reached keep the old cost, so nobody's
     level or progress bar goes backwards (INV-01): the steeper curve starts at player.curveFrom. */
  const xpForNext = L => Math.round(RULES.level.k * Math.pow(L, L < (S.player.curveFrom || 1) ? OLD_EXP : RULES.level.exp));
  function levelInfo(total = S.player.xpTotal) {
    let L = 1, left = total;
    while (left >= xpForNext(L)) { left -= xpForNext(L); L++; }
    return { level: L, into: left, need: xpForNext(L) };
  }
  const displayStat = s => Math.floor(Math.sqrt(S.player.statPoints[s] || 0)) + 10;  // starts at 10, like the manhwa

  /* ---------- measurement → credit ---------- */
  function credit(t, value) {
    const m = t.measurement;
    if (value == null) return 0;
    switch (m.type) {
      case "boolean": return value ? 1 : 0;
      case "count": case "duration": case "quantity": {
        const r = value / m.target;
        return r <= 1 ? Math.max(0, r) : 1 + RULES.overBonusMax * (1 - Math.exp(-(r - 1)));
      }
      case "atMost": return value <= m.target ? 1 : Math.max(0, 1 - (value - m.target) / m.target);
      case "checklist": {  // value = array of counts per item
        const items = m.items;
        const done = items.reduce((a, it, i) => a + clamp((value[i] || 0) / it.target, 0, 1), 0);
        return done / items.length;
      }
    }
    return 0;
  }
  function progressText(t, value) {
    const m = t.measurement;
    switch (m.type) {
      case "boolean": return `[${value ? 1 : 0}/1]`;
      case "checklist": { const v = value || []; const d = m.items.filter((it, i) => (v[i] || 0) >= it.target).length; return `[${d}/${m.items.length}]`; }
      case "atMost": return `[${value || 0}/${m.target}${m.unit ? " " + m.unit : ""}]`;
      default: return `[${value || 0}/${m.target}${m.unit && m.unit !== "x" ? " " + m.unit : ""}]`;
    }
  }

  /* ---------- weights and the fixed daily pot ---------- */
  const effort = t => clamp(Math.sqrt(t.effortMinutes || 10) / Math.sqrt(30), 0.5, 2);
  const difficulty = t => ({ easy: 0.75, normal: 1, hard: 1.4 })[t.difficulty || "normal"];
  const isTrial = (t, today = dayKey()) => (Date.parse(today) - Date.parse(t.createdDay)) / 864e5 < RULES.trialDays;
  const weight = (t, today) => difficulty(t) * effort(t) * (isTrial(t, today) ? RULES.trialFactor : 1);

  /* Calendar days as numbers and back, weekdays too, all in UTC so the phone's time zone can't shift a day.
     A day key already names the calendar day (dayKey applies the 04:00 reset). */
  const dayNo = key => Date.parse(key + "T00:00:00Z") / 864e5;
  const keyOf = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const weekdayOf = key => new Date(Date.parse(key + "T00:00:00Z")).getUTCDay();
  /** Was the trackable done on this day (its logged value meets its measurement)? */
  function doneOn(t, key) { const v = S.days[key]?.values?.[t.id]; return v != null && credit(t, v) >= 1; }
  /** How many days of this Monday-to-Sunday week were done before `key`. */
  function doneEarlierThisWeek(t, key) {
    const n = dayNo(key), monday = n - ((weekdayOf(key) + 6) % 7);
    let c = 0; for (let j = monday; j < n; j++) if (doneOn(t, keyOf(j))) c++;
    return c;
  }
  /* Whether a quest is due on a day (a day key, or a Date for the day it falls on). Calendar rules only;
     a window's start time is the page's lock, not a rule here.
     weekdays (0 = Sunday) · interval (every N days, counted from the day it was forged) ·
     perWeek (N times Monday to Sunday; ticked today, it stays listed) · daily and window: every day. */
  function isDue(t, d = new Date()) {
    if (t.lifecycle !== "active") return false;
    const s = t.schedule || { type: "daily" }, key = typeof d === "string" ? d : dayKey(d);
    switch (s.type) {
      case "weekdays": return s.days.includes(weekdayOf(key));
      case "interval": {
        const every = Math.max(1, Math.floor(s.every) || 1), gap = dayNo(key) - dayNo(t.createdDay || key);
        return gap >= 0 && gap % every === 0;
      }
      case "perWeek": {
        const times = Math.max(1, Math.floor(s.times) || 1);
        return doneOn(t, key) || doneEarlierThisWeek(t, key) < times;
      }
      default: return true;
    }
  }
  // A quest retired from some day leaves the daily list from that day on; the day it was retired keeps it.
  const isLive = (t, today = dayKey()) => t.lifecycle === "active" && !(t.retiredFrom && t.retiredFrom <= today);
  const nextDay = d => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);
  function todaysObjectives(today = dayKey()) {
    applyPending(today);
    return S.trackables.filter(t => isLive(t, today) && isDue(t, today)).slice(0, RULES.maxDaily);
  }
  /** The day's XP pot. A day keeps the Condition it was played at (docs/15 T08: the Elixir of Life sets a reduced day). */
  function pot(today = dayKey()) { return RULES.pot[S.days[today]?.condition || S.player.condition] || RULES.pot.full; }

  /** XP split for a list of trackables, optionally including a candidate not yet saved. */
  function split(list, today = dayKey()) {
    const W = list.reduce((a, t) => a + weight(t, today), 0) || 1;
    return list.map(t => ({ id: t.id, name: t.name, trial: isTrial(t, today), xp: Math.round(pot(today) * weight(t, today) / W) }));
  }
  /** Before/after preview for the Forge screen. `replaceId`: the quest being edited, which the candidate replaces rather
   *  than joins. A new quest goes to the end of the list and the Daily Quest takes the first RULES.maxDaily that are due, so
   *  when a day is full (quests retiring tomorrow still count today) the new one waits: the preview finds the first day in
   *  the next week where it fits and splits that day's pot. `startsOn` is that day (null: no room all week); `today` says
   *  whether it is today. A new quest never pushes another out of a list, so `dropped` is always null. */
  function impactPreview(candidate, replaceId) {
    const today = dayKey();
    const cur = todaysObjectives(today);
    const original = replaceId ? S.trackables.find(x => x.id === replaceId) : null;
    if (original) {
      const c = { ...candidate, id: original.id, createdDay: original.createdDay, lifecycle: "active" };
      const rest = cur.filter(t => t.id !== original.id);
      return { before: split(cur, today), after: split([...rest.slice(0, RULES.maxDaily - 1), c], today), dropped: null, cap: RULES.maxDaily, startsOn: today, today: true };
    }
    const c = { ...candidate, id: "new", createdDay: today, lifecycle: "active" };
    for (let n = 0, key = today; n < 8; n++, key = nextDay(key)) {
      const list = S.trackables.concat([c]).filter(t => isLive(t, key) && isDue(t, key)).slice(0, RULES.maxDaily);
      if (list.some(t => t.id === "new"))
        return { before: split(list.filter(t => t.id !== "new"), key), after: split(list, key), dropped: null, cap: RULES.maxDaily, startsOn: key, today: n === 0 };
    }
    return { before: split(cur, today), after: [], dropped: null, cap: RULES.maxDaily, startsOn: null, today: false };
  }
  /** Quests made today that are not in today's Daily Quest (it was full, or they are not due today), with the first day in
   *  the next week they join it (`from`; null when every day is full). For the System page's "Starting soon" list. */
  function waiting(today = dayKey()) {
    const now = new Set(todaysObjectives(today).map(t => t.id));
    const listOn = key => S.trackables.filter(x => isLive(x, key) && isDue(x, key)).slice(0, RULES.maxDaily);
    return S.trackables.filter(t => t.lifecycle === "active" && !t.retiredFrom && t.createdDay === today && !now.has(t.id)).map(t => {
      let from = null;
      for (let n = 1, key = nextDay(today); n < 8 && !from; n++, key = nextDay(key)) if (listOn(key).some(x => x.id === t.id)) from = key;
      return { id: t.id, name: t.name, from };
    });
  }

  /* ---------- logging ---------- */
  /* A day remembers the Condition it was played at (the weekly review skips reduced and minimum days). */
  function day(today = dayKey()) { return S.days[today] ||= { values: {}, awarded: {}, cleared: false, condition: S.player.condition || "full" }; }

  /** Log a new value for a trackable. Returns the events the UI should play. */
  function log(id, value, today = dayKey()) {
    S = load();   // another window (the pop-up or the full System) may have saved since this one loaded
    const t = S.trackables.find(x => x.id === id); if (!t) return [];
    const D = day(today), out = [];
    const objs = todaysObjectives(today), W = objs.reduce((a, o) => a + weight(o, today), 0) || 1;
    const before = levelInfo();
    D.values[id] = value;
    const c = credit(t, value);
    const target = Math.round(pot(today) * weight(t, today) / W * c);
    const delta = target - (D.awarded[id] || 0);   // the open day's XP follows its progress (INV-01)
    if (delta) {
      D.awarded[id] = (D.awarded[id] || 0) + delta;
      award(delta, t.statMap);
      record(delta > 0 ? "credited" : "uncredited", { id, value, c, xp: delta });
    }
    if (c >= 1) out.push({ type: "objective-complete", name: t.name, xp: delta });
    else out.push({ type: "progress", name: t.name, xp: delta });

    const cleared = objs.length > 0 && objs.every(o => credit(o, D.values[o.id]) >= 1);
    if (!D.cleared && cleared) {
      D.cleared = true; award(RULES.clearBonus, null); record("daily-cleared", {});
      out.push({ type: "daily-clear", xp: RULES.clearBonus });
    } else if (D.cleared && !cleared) {
      D.cleared = false; award(-RULES.clearBonus, null); record("daily-uncleared", {});
    }
    const after = levelInfo();
    if (after.level > before.level) {
      const gained = after.level - before.level;
      S.player.freePoints += gained * RULES.pointsPerLevel;
      out.push({ type: "level-up", from: before.level, to: after.level, points: gained * RULES.pointsPerLevel, gains: lastGains });
      lastGains = {};
    } else if (after.level < before.level) {
      S.player.freePoints = Math.max(0, S.player.freePoints - (before.level - after.level) * RULES.pointsPerLevel);
      out.push({ type: "level-down", from: before.level, to: after.level });
      record("level-down", { from: before.level, to: after.level });
    }
    save();
    return out;
  }
  /** XP from outside the Daily Quests (a cleared Gate, docs/15 T06). It goes into the total like the clear bonus does,
   *  with no stat points. Returns the level-up event if the level rose. */
  function awardBonus(xp, source) {
    S = load();
    if (!(xp > 0)) return [];
    const before = levelInfo();
    award(xp, null); record("bonus", { source, xp });
    const after = levelInfo(), out = [];
    if (after.level > before.level) {
      const points = (after.level - before.level) * RULES.pointsPerLevel;
      S.player.freePoints += points;
      out.push({ type: "level-up", from: before.level, to: after.level, points, gains: {} });
    }
    save();
    return out;
  }
  let lastGains = {};
  function award(xp, statMap) {
    S.player.xpTotal += xp;
    if (!statMap) return;
    for (const [s, w] of Object.entries(statMap)) {
      const beforeShown = displayStat(s);
      S.player.statPoints[s] = (S.player.statPoints[s] || 0) + xp * w;
      const diff = displayStat(s) - beforeShown;
      if (diff > 0) lastGains[s] = (lastGains[s] || 0) + diff;
    }
  }

  /* ---------- the weekly review: Daily Quests grow with the player (docs/15 T06b) ----------
     Only what is measured in a number grows; checklists grow item by item. Boolean and repeat quests never change.
     A raise is a proposal the player Accepts. An ease back is automatic. Both apply from the next day (pending). */
  const GROWABLE = ["count", "duration", "quantity", "atMost", "checklist"];
  const growable = t => GROWABLE.includes(t.measurement?.type) && t.schedule?.type !== "repeat";
  const totals = m => (m.type === "checklist" ? m.items.map(i => i.target) : [m.target]);
  const sumOf = m => totals(m).reduce((a, b) => a + (b || 0), 0);
  const newTotal = next => (Array.isArray(next) ? next.reduce((a, b) => a + b, 0) : next);
  /** Sets the base (the target as first measured, and the level then) on a growable measurement. */
  function withBase(m, level) {
    if (GROWABLE.includes(m.type)) { m.base = m.type === "checklist" ? m.items.map(i => i.target) : m.target; m.levelAtBase = level; }
    return m;
  }
  const growOn = () => S.settings?.questsGrow !== false;
  function setGrowOn(on) { S = load(); S.settings = { ...(S.settings || {}), questsGrow: !!on }; save(); }
  function scaleLog(t, entry) { t.scaleLog = [...(t.scaleLog || []), entry].slice(-20); }
  /** Applies the raises and eases whose day has come (they take effect the day after the review or Accept). */
  function applyPending(today = dayKey()) {
    const P = S.pending; if (!P) return;
    let did = false;
    for (const [id, p] of Object.entries(P)) {
      const t = S.trackables.find(x => x.id === id);
      if (!t || !growable(t)) { delete P[id]; did = true; continue; }
      if (p.day > today) continue;
      const m = t.measurement, from = sumOf(m);
      if (Array.isArray(p.to)) p.to.forEach((v, i) => { m.items[i].target = v; }); else m.target = p.to;
      scaleLog(t, { day: p.day, from, to: sumOf(m), why: p.why });
      delete P[id]; did = true;
    }
    if (did) save();
  }
  /** Monday's day key of the game week that holds `key` (the week starts Monday 04:00, via dayKey). */
  const weekOf = key => keyOf(dayNo(key) - ((weekdayOf(key) + 6) % 7));
  /** The days in the 7 before `today` that count: due, after the quest was forged, not a Lantern day and not a day
   *  played at a reduced or minimum Condition. Each is true when the day was done. A due day with nothing logged is a miss. */
  function reviewDays(t, today) {
    const out = [], n = dayNo(today);
    for (let j = n - 7; j < n; j++) {
      const key = keyOf(j);
      if (key < t.createdDay || !isDue(t, key)) continue;
      const D = S.days[key] || {};
      if (D.lantern || (D.condition && D.condition !== "full")) continue;
      out.push(credit(t, D.values?.[t.id]) >= 1);
    }
    return out;
  }
  /** The next targets for one step: "grow" (a count rises, a limit falls) or "ease" (back toward base). Null if no move. */
  function stepTargets(t, why, level) {
    const m = t.measurement, atMost = m.type === "atMost";
    const up = atMost === (why === "grow") ? -1 : 1;   // the direction the target moves
    const mult = Math.min(3, 1 + 0.05 * Math.max(0, level - (m.levelAtBase ?? level)));
    const one = (cur, base, step) => {
      let to;
      if (why === "ease") to = atMost ? Math.min(base, cur + step) : Math.max(base, cur - step);
      else if (atMost) to = Math.max(Math.ceil(base * 0.5), cur - step);            // a limit: never below half its base
      else to = Math.min(Math.floor(base * mult + 1e-9), cur + step);               // a count: capped by level
      return (to - cur) * up > 0 ? to : cur;
    };
    if (m.type === "checklist") {
      const next = m.items.map((it, i) => one(it.target, m.base?.[i] ?? it.target, it.step || Math.max(1, Math.round(it.target * 0.1))));
      return next.some((v, i) => v !== m.items[i].target) ? next : null;
    }
    const next = one(m.target, m.base ?? m.target, m.step || Math.max(1, Math.round(m.target * 0.1)));
    return next !== m.target ? next : null;
  }
  /** The weekly review, run at the first open of each game week. Eases apply from tomorrow and are listed; raises come
   *  back as proposals for the player to Accept. Returns null when it already ran this week or "Quests grow with me" is off. */
  function weeklyReview(today = dayKey(), level = levelInfo().level) {
    S = load();
    applyPending(today);
    const week = weekOf(today);
    if (!growOn() || S.lastReview === week) return null;
    S.lastReview = week;
    S.pending ||= {};
    const out = { week, proposals: [], eased: [] };
    for (const t of S.trackables) {
      if (!growable(t)) continue;
      if (t.measurement.base == null) withBase(t.measurement, level);   // old quests: the first review sets the base
      if (!isLive(t, today) || t.measurement.locked || isTrial(t, today)) continue;
      const days = reviewDays(t, today);
      if (days.length < 4) continue;
      const hits = days.filter(Boolean).length;
      const why = hits >= 6 ? "grow" : hits <= 3 ? "ease" : null;
      if (!why) continue;
      const next = stepTargets(t, why, level);
      if (!next) continue;
      const from = sumOf(t.measurement), to = newTotal(next), unit = t.measurement.unit;
      if (why === "grow") out.proposals.push({ id: t.id, name: t.name, type: t.measurement.type, unit, from, to, next });
      else { S.pending[t.id] = { day: nextDay(today), why, to: next }; out.eased.push({ id: t.id, name: t.name, unit, from, to }); }
    }
    save();
    return out;
  }
  /** The player's Accept: each raise they kept applies from tomorrow. A proposal whose target has moved since is skipped. */
  function acceptRaises(proposals, today = dayKey()) {
    S = load(); S.pending ||= {};
    let n = 0;
    for (const p of proposals || []) {
      const t = S.trackables.find(x => x.id === p.id);
      if (!t || !growable(t) || sumOf(t.measurement) !== p.from) continue;
      S.pending[p.id] = { day: nextDay(today), why: "grow", to: p.next }; n++;
    }
    save(); return n;
  }
  /** The Today chip for a quest that changed in the last 7 days: { up, from, to } or null. */
  function recentScale(t, today = dayKey()) {
    const e = (t.scaleLog || []).slice().reverse().find(x => (x.why === "grow" || x.why === "ease") && x.day <= today);
    if (!e || dayNo(today) - dayNo(e.day) >= 7) return null;
    return { up: e.to > e.from, from: e.from, to: e.to };
  }
  /** Forge numbers for a growable quest: where it started, where it is now, and how far it can reach at this level. */
  function growthOf(t, level = levelInfo().level) {
    const m = t.measurement;
    if (!growable(t) || m.base == null) return null;
    const base = Array.isArray(m.base) ? m.base.reduce((a, b) => a + b, 0) : m.base;
    const mult = Math.min(3, 1 + 0.05 * Math.max(0, level - (m.levelAtBase ?? level)));
    const reach = m.type === "atMost" ? Math.ceil(base * 0.5) : Math.floor(base * mult + 1e-9);
    return { base, now: sumOf(m), reach, atMost: m.type === "atMost" };
  }
  /** Elixir of Life (docs/15 T08): a sick day is played at the reduced Condition pot. Only before anything is logged that
   *  day, so no XP already earned is taken back. Returns false when it can't apply. */
  function setCondition(cond, today = dayKey()) {
    S = load();
    if (!RULES.pot[cond]) return false;
    const D = day(today);
    if (Object.keys(D.values).length) return false;
    D.condition = cond; save(); return true;
  }
  /** Healing Potion (docs/15 T08): a missed day counts as kept for the streak only. No XP, no quest is credited, and
   *  the day stays a miss for the weekly review. Returns false if the day was cleared or already shielded. */
  function shieldStreak(today) {
    S = load();
    const D = day(today);
    if (D.cleared || D.shield) return false;
    D.shield = true; save(); return true;
  }
  /** The Lantern was lit on this day: the day is left out of the review. */
  function markLantern(today = dayKey()) { S = load(); day(today).lantern = true; save(); }

  /* ---------- creating trackables (data in, nothing hardcoded) ---------- */
  function create(spec) {
    const t = {
      id: uid(), createdDay: dayKey(), lifecycle: "active", difficulty: "normal", effortMinutes: 15,
      schedule: { type: "daily" }, statMap: { INT: 1 }, ...spec,
    };
    // normalize stat map to sum to 1
    const sum = Object.values(t.statMap).reduce((a, b) => a + b, 0) || 1;
    t.statMap = Object.fromEntries(Object.entries(t.statMap).map(([k, v]) => [k, v / sum]));
    if (GROWABLE.includes(t.measurement?.type)) t.measurement = withBase({ ...t.measurement }, levelInfo().level);
    S.trackables.push(t); record("trackable-created", { id: t.id, name: t.name }); save();
    return t;
  }
  /** Edit a quest in place: same id, history, trial and lifecycle; the new attributes apply from now on.
   *  If it is now measured differently (another type, or a checklist with other items), today's progress
   *  starts over, and its XP goes back the usual way. */
  function update(id, spec, today = dayKey()) {
    S = load();
    const t = S.trackables.find(x => x.id === id); if (!t) return null;
    const kind = type => (type === "quantity" ? "count" : type);
    const was = t.measurement, now = spec.measurement;
    const startToday = kind(was.type) !== kind(now.type)
      || (now.type === "checklist" && (was.items || []).length !== (now.items || []).length);
    const { id: _id, lifecycle, createdDay, retiredFrom, ...attrs } = spec;   // these stay as they were
    Object.assign(t, attrs);
    const sum = Object.values(t.statMap).reduce((a, b) => a + b, 0) || 1;
    t.statMap = Object.fromEntries(Object.entries(t.statMap).map(([k, v]) => [k, v / sum]));
    // Growth (T06b): a changed target starts the base over; an unchanged one keeps its base. The lock comes from the form.
    const moved = JSON.stringify(totals(was)) !== JSON.stringify(totals(now));
    const keepBase = !moved && was.base != null && Array.isArray(was.base) === (now.type === "checklist");
    t.measurement = withBase({ ...now, locked: !!now.locked }, levelInfo().level);
    if (keepBase) Object.assign(t.measurement, { base: was.base, levelAtBase: was.levelAtBase });
    if (moved && growable(t)) { if (S.pending) delete S.pending[id]; scaleLog(t, { day: today, from: sumOf(was), to: sumOf(t.measurement), why: "edit" }); }
    record("edited", { id, name: t.name }); save();
    if (startToday && S.days[today]?.values?.[id] != null) log(id, null, today);
    return t;
  }
  function archive(id) { const t = S.trackables.find(x => x.id === id); if (t) { t.lifecycle = "archived"; record("archived", { id }); save(); } }
  /** Retire a quest from tomorrow: today's Daily Quest stays as it is, and its XP, stats and history are kept. */
  function retire(id, today = dayKey()) {
    S = load();
    const t = S.trackables.find(x => x.id === id); if (!t || t.lifecycle !== "active") return;
    t.retiredFrom = nextDay(today); record("retiring", { id, from: t.retiredFrom }); save();
  }
  function restore(id) {
    S = load();
    const t = S.trackables.find(x => x.id === id); if (!t) return;
    delete t.retiredFrom; if (t.lifecycle === "archived") t.lifecycle = "active";
    record("restored", { id }); save();
  }
  /** Onboarding only: nudge a trackable's target by one step, bounded so it can't go to zero or absurd. */
  function setTarget(id, dir) {
    const t = S.trackables.find(x => x.id === id); if (!t) return;
    const m = t.measurement; if (m.type === "boolean" || m.type === "checklist") return;
    const step = m.step || 1;
    m.target = Math.max(step, Math.min(step * 20, m.target + dir * step)); save();
  }
  function allocate(stat) {  // spend a free point (manhwa-style + button)
    if (S.player.freePoints <= 0) return false;
    S.player.freePoints--; const need = Math.pow(displayStat(stat) - 9, 2) - (S.player.statPoints[stat] || 0);
    S.player.statPoints[stat] = (S.player.statPoints[stat] || 0) + Math.max(1, need); save(); return true;
  }
  /** Undo the last point spent on a stat (a respec, not a penalty): refunds one free point and drops
   * the stat to the minimal raw total for its previous displayed level, the same threshold allocate()
   * itself targets — so +/- stay exact inverses. Never goes below the base of 10. */
  function deallocate(stat) {
    const cur = displayStat(stat);
    if (cur <= 10) return false;
    S.player.statPoints[stat] = Math.pow(cur - 11, 2);
    S.player.freePoints++; save(); return true;
  }
  function reset() { S = blank(); save(); }
  /* Which ability a quest trains, read from its name, so nothing has to be tapped. The ability with the most keyword
     hits wins; ties go to the order below; no hits means Intelligence, the engine's default. */
  const STAT_HINTS = {
    STR: ["push", "pull", "squat", "lunge", "dip", "lift", "gym", "workout", "strength", "press", "deadlift", "burpee", "plank", "climb", "weights", "reps"],
    VIT: ["water", "hydrat", "meds", "medic", "vitamin", "b12", "sleep", "in bed", "walk", "stretch", "yoga", "physio", "doctor", "meal", "protein", "diet", "breakfast", "food", "steps"],
    AGI: ["run", "jog", "cycl", "sprint", "swim", "skip", "jump", "dance", "badminton", "football", "cricket", "tennis", "footwork", "agility", "hike"],
    INT: ["read", "book", "study", "learn", "course", "code", "coding", "dsa", "problem", "math", "language", "japanese", "write", "notes", "homework", "chess", "puzzle", "research", "focus"],
    SEN: ["meditat", "journal", "gratitude", "reflect", "mindful", "breath", "message", "call ", "reach", "friend", "talk", "social", "make your bed", "reels", "screen", "phone", "digital"],
  };
  /** The one ability a quest trains, from its name. */
  function suggestStat(name = "") {
    const n = ` ${String(name).toLowerCase()} `;
    let best = "INT", hits = 0;
    for (const [stat, words] of Object.entries(STAT_HINTS)) {
      const h = words.filter(w => n.includes(w)).length;
      if (h > hits) { best = stat; hits = h; }
    }
    return best;
  }


  return {
    RULES, STATS, STAT_NAMES,
    get state() { return S; },
    /** Re-read saved state: two windows can be open on the same quests (pop-up and full System). */
    reload() { S = load(); },
    /** Has today's Daily Quest been cleared? */
    clearedToday: () => !!day().cleared,
    levelInfo, displayStat, credit, progressText, todaysObjectives, split, impactPreview, waiting,
    setCondition, shieldStreak,
    isDue: (spec, d = new Date()) => isDue({ lifecycle: "active", createdDay: dayKey(), ...spec }, d),
    log, awardBonus, create, update, archive, retire, restore, isLive, setTarget, allocate, deallocate, reset, dayKey, isTrial, suggestStat, value: id => day().values[id],
    weeklyReview, acceptRaises, recentScale, growthOf, setGrowOn, growOn, markLantern, GROWABLE,
  };
})();
