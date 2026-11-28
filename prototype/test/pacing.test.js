// Pacing acceptance test (docs/15 T06): a perfect player, day by day, on the real engine.js and gates.js.
// Perfect: every Daily objective done every day, 3 Gates a day at the highest rank the level allows, every trial done.
// Run from the repo root: node --test prototype/test/pacing.test.js
// Set PACING_TABLE=1 to print the day-by-day table while tuning.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SYSTEM = path.join(__dirname, "..", "system-window");
const START = new Date(2026, 10, 1, 10, 0);          // day 1: 1 Nov 2026, 10:00 local (inside Gate hours)
const GATES_PER_DAY = 3;
const DAYS = 70;

// Both files in one sandbox with a fake clock: `new Date()` and Date.now() read `now`.
function sandbox(){
  const store = new Map();
  let now = START.getTime();
  class FakeDate extends Date {
    constructor(...a){ if (a.length === 0) super(now); else super(...a); }
    static now(){ return now; }
  }
  const ctx = {
    console, Math, JSON, Object, Array, Number, String, Set, Map, Error, Promise, Date: FakeDate,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
    },
    window: {},
  };
  vm.createContext(ctx);
  for (const f of ["engine.js", "gates.js"]) vm.runInContext(fs.readFileSync(path.join(SYSTEM, f), "utf8"), ctx);
  return { Engine: vm.runInContext("Engine", ctx), Gates: vm.runInContext("Gates", ctx), setNow: ms => { now = ms; } };
}

// Five Daily objectives, the most the engine lists: three counted, a checklist, and a yes/no one (no trial).
function plantQuests(Engine){
  Engine.create({ name: "Push-ups", measurement: { type: "count", target: 30, unit: "reps" }, effortMinutes: 10 });
  Engine.create({ name: "Reading", measurement: { type: "duration", target: 20, unit: "min" }, effortMinutes: 30 });
  Engine.create({ name: "Stretch", measurement: { type: "quantity", target: 5, unit: "x" }, effortMinutes: 5 });
  Engine.create({ name: "Water", effortMinutes: 20, measurement: { type: "checklist", items: [{ name: "Glasses", target: 8 }, { name: "Walk", target: 10 }] } });
  Engine.create({ name: "Meditate", measurement: { type: "boolean", target: 1 }, effortMinutes: 10 });
}
// The Gate sources the app builds from today's Daily Quests (index.html gateSources).
const sourcesOf = Engine => Engine.todaysObjectives().map(t => ({ id: t.id, name: t.name, type: t.measurement.type,
  target: t.measurement.target, unit: t.measurement.unit, step: t.measurement.step, items: t.measurement.items,
  effortMinutes: t.effortMinutes, repeat: false }));

// Runs the perfect player and returns a snapshot per day (level, boss kills, shadows, damage, failed entries).
function simulate(){
  const { Engine, Gates, setNow } = sandbox();
  plantQuests(Engine);
  const shadows = Gates.CAST.filter(c => c.kind === "shadow");
  const days = [], failures = [];
  for (let day = 1; day <= DAYS; day++){
    const morning = new Date(START.getTime() + (day - 1) * 864e5);
    setNow(morning.getTime());
    for (const t of Engine.todaysObjectives()){
      const m = t.measurement;
      Engine.log(t.id, m.type === "checklist" ? m.items.map(it => it.target) : m.type === "boolean" ? 1 : m.target);
    }
    for (let g = 0; g < GATES_PER_DAY; g++){
      const at = new Date(morning.getTime() + g * 3 * 36e5);       // 10:00, 13:00, 16:00
      setNow(at.getTime());
      const rank = Gates.topRankOpen();
      const r = Gates.tryEnter("instant", rank, 1, sourcesOf(Engine), at);
      if (!r.ok){ failures.push({ day, g, reason: r.reason }); continue; }
      let loot = null;
      Gates.state.active.trials.forEach((t, i) => {
        const value = t.type === "checklist" ? t.items.map(it => it.target) : t.target;
        loot = Gates.logTrial(i, value).loot || loot;
      });
      assert.ok(loot?.cleared, `day ${day}: a perfect Gate clears`);
      setNow(at.getTime() + Gates.RANKS[rank].min * 60000);       // the time box it took
    }
    const defeated = new Set(Gates.state.defeated);
    days.push({
      day, level: Engine.levelInfo().level, rank: Gates.topRankOpen(), xp: Engine.state.player.xpTotal,
      defeated: [...defeated], damage: { ...Gates.state.damage },
      shadows: shadows.filter(c => Gates.shadowEarned(c)).map(c => c.id),
    });
  }
  return { days, failures, shadowTotal: shadows.length };
}

const { days, failures, shadowTotal } = simulate();
const at = n => days[n - 1];
if (process.env.PACING_TABLE){
  for (const d of days) console.log(`day ${String(d.day).padStart(2)}  Lv ${String(d.level).padStart(2)}  ${d.rank}  XP ${String(d.xp).padStart(6)}  shadows ${d.shadows.length}  defeated ${d.defeated.join(",") || "-"}`);
}

test("every Gate the perfect player tries is allowed", () => {
  assert.deepEqual(failures, []);
});

test("day 2: level 4 or lower, at most 2 shadows, Cerberus not defeated", () => {
  const d = at(2);
  assert.ok(d.level <= 4, `level ${d.level}`);
  assert.ok(d.shadows.length <= 2, `shadows ${d.shadows}`);
  assert.ok(!d.defeated.includes("cerberus"), `defeated ${d.defeated}`);
});

test("day 7: Raikan defeated, Igris not defeated", () => {
  const d = at(7);
  assert.ok(d.defeated.includes("raikan"), `defeated ${d.defeated}`);
  assert.ok(!d.defeated.includes("igris"), `defeated ${d.defeated}`);
});

test("day 30: not every shadow yet, Baruka not defeated", () => {
  const d = at(30);
  assert.ok(d.shadows.length < shadowTotal, `shadows ${d.shadows.length} of ${shadowTotal}`);
  assert.ok(!d.defeated.includes("baruka"), `defeated ${d.defeated}`);
});

test("day 70: Igris and Baruka defeated, Tank and Knight earned", () => {
  const d = at(70);
  assert.ok(d.defeated.includes("igris"), `defeated ${d.defeated}`);
  assert.ok(d.defeated.includes("baruka"), `defeated ${d.defeated}`);
  assert.ok(d.shadows.includes("s-tank"), `shadows ${d.shadows}`);
  assert.ok(d.shadows.includes("m-knight"), `shadows ${d.shadows}`);
});
