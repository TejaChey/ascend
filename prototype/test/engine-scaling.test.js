// Weekly review tests (docs/15 T06b): Daily Quests grow with the player, on the real engine.js.
// Run from the repo root: node --test prototype/test/engine-scaling.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SYSTEM = path.join(__dirname, "..", "system-window");
const KEY = "cheyme.engine.v1";
const plain = v => JSON.parse(JSON.stringify(v));
const addDays = (key, n) => new Date(Date.parse(key + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const MON = "2026-11-23";          // a Monday; a review on the following Monday counts the week before it
const LEVEL = 6;                    // reviews run at Level 6 unless a test says otherwise (quests set at Level 2 reach +20%)

// engine.js alone in a sandbox with an in-memory localStorage, so each test starts clean.
function load() {
  const store = new Map();
  const ctx = {
    console, Date, Math, JSON, Object, Array, Number, String, Set, Map, Error, Promise,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
    },
    window: {},
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SYSTEM, "engine.js"), "utf8"), ctx);
  const Engine = vm.runInContext("Engine", ctx);
  // The saved state, read and written the way an older save or another window would leave it.
  const stored = () => JSON.parse(store.get(KEY));
  const writeStored = s => { store.set(KEY, JSON.stringify(s)); Engine.reload(); };
  return { Engine, stored, writeStored };
}

// Logs one day for a quest: a hit is a full credit, a miss is nothing done. Reads today's target first, so a
// raise that has come into force is the one played against.
function play(Engine, id, day, hit) {
  const t = Engine.todaysObjectives(day).find(x => x.id === id);
  const m = t.measurement;
  let v;
  if (m.type === "checklist") v = hit ? m.items.map(i => i.target) : m.items.map(() => 0);
  else if (m.type === "atMost") v = hit ? m.target : m.target + 1;
  else v = hit ? m.target : 0;
  Engine.log(id, v, day);
}

// Plays the seven days from `monday` (hits: seven booleans), then runs the review on the next Monday.
function week(Engine, id, monday, hits, level = LEVEL) {
  hits.forEach((hit, i) => play(Engine, id, addDays(monday, i), hit));
  return Engine.weeklyReview(addDays(monday, 7), level);
}
// Accepts every raise a review proposed; they come into force the day after.
const accept = (Engine, r, monday) => Engine.acceptRaises(r.proposals, addDays(monday, 7));
const target = (Engine, id) => Engine.state.trackables.find(x => x.id === id).measurement.target;
const PERFECT = [1, 1, 1, 1, 1, 1, 1], HALF = [1, 1, 1, 1, 1, 0, 0], TWO = [1, 1, 0, 0, 0, 0, 0], NONE = [0, 0, 0, 0, 0, 0, 0];

// Set at Level 2: the base is 30 and levelAtBase is 2.
function pushUps(Engine, extra = {}) {
  Engine.awardBonus(40, "test");   // XP for Level 2 (the first level costs 40)
  return Engine.create({ name: "Push-ups", createdDay: "2026-10-01", statMap: { STR: 1 },
    measurement: { type: "count", target: 30, unit: "reps", step: 3, ...extra } });
}

test("a perfect week raises a count by its step, and the raise comes into force the next day", () => {
  const { Engine } = load();
  const t = pushUps(Engine);
  const r = week(Engine, t.id, MON, PERFECT);
  assert.equal(r.proposals.length, 1);
  assert.equal(r.proposals[0].from, 30);
  assert.equal(r.proposals[0].to, 33);
  assert.equal(accept(Engine, r, MON), 1);
  assert.equal(target(Engine, t.id), 30, "not yet on the day of the review");
  play(Engine, t.id, "2026-11-30", true);
  assert.equal(target(Engine, t.id), 30, "still 30 on the day it was accepted");
  play(Engine, t.id, "2026-12-01", true);
  assert.equal(target(Engine, t.id), 33, "from the next day");
  assert.equal(Engine.recentScale(Engine.state.trackables[0], "2026-12-01").up, true);
});

test("5 of 7 days is no change; no proposal and no ease", () => {
  const { Engine } = load();
  const t = pushUps(Engine);
  const r = week(Engine, t.id, MON, HALF);
  assert.deepEqual(plain(r), { week: "2026-11-30", proposals: [], eased: [] });
});

test("2 of 7 days eases back one step, never below base", () => {
  const { Engine } = load();
  const t = pushUps(Engine);
  accept(Engine, week(Engine, t.id, MON, PERFECT), MON);          // 30 → 33 from 12-01
  play(Engine, t.id, "2026-12-01", true);
  assert.equal(target(Engine, t.id), 33);
  const back = week(Engine, t.id, "2026-11-30", TWO);             // review 12-07: 33 → 30 from 12-08
  assert.equal(back.eased.length, 1);
  assert.equal(back.eased[0].to, 30);
  assert.equal(back.proposals.length, 0);
  play(Engine, t.id, "2026-12-08", false);
  assert.equal(target(Engine, t.id), 30);
  const again = week(Engine, t.id, "2026-12-07", TWO);            // already at base: nothing to ease
  assert.equal(again.eased.length, 0);
  play(Engine, t.id, "2026-12-15", false);
  assert.equal(target(Engine, t.id), 30, "never below base");
});

test("a quest in its trial week does not change", () => {
  const { Engine } = load();
  const t = Engine.create({ name: "Reading", createdDay: "2026-11-25", statMap: { INT: 1 },
    measurement: { type: "duration", target: 20, unit: "min", step: 2 } });
  const r = week(Engine, t.id, "2026-11-24", PERFECT);
  assert.deepEqual(plain(r.proposals), []);
  assert.equal(target(Engine, t.id), 20);
});

test("Lantern days and days at a reduced Condition are left out of the count", () => {
  const { Engine, stored, writeStored } = load();
  const t = pushUps(Engine);
  // 23 and 24 are Lantern days, 25 and 26 are reduced days, nothing logged on the Lantern days.
  Engine.markLantern("2026-11-23");
  Engine.markLantern("2026-11-24");
  const s = stored(); s.player.condition = "reduced"; writeStored(s);
  play(Engine, t.id, "2026-11-25", false);
  play(Engine, t.id, "2026-11-26", false);
  const f = stored(); f.player.condition = "full"; writeStored(f);
  // Only 27, 28 and 29 count: 3 days is too few for a review, even though 7 days would show 3 hits (an ease).
  for (const d of ["2026-11-27", "2026-11-28", "2026-11-29"]) play(Engine, t.id, d, true);
  const r = Engine.weeklyReview("2026-11-30", LEVEL);
  assert.deepEqual(plain(r), { week: "2026-11-30", proposals: [], eased: [] });
});

test("the ceiling: at Level 2 perfect weeks keep 30; at Level 6 it reaches 36; at Level 12, 45; never past 90", () => {
  const { Engine } = load();
  const t = pushUps(Engine);
  let monday = MON;
  // Level 2: three perfect weeks, nothing moves.
  for (let i = 0; i < 3; i++) {
    const r = week(Engine, t.id, monday, PERFECT, 2);
    assert.equal(r.proposals.length, 0, `level 2 week ${i}`);
    monday = addDays(monday, 7);
  }
  assert.equal(target(Engine, t.id), 30);
  // Level 6 (×1.2 → 36): 30 → 33 → 36, then no further.
  for (let i = 0; i < 3; i++) { accept(Engine, week(Engine, t.id, monday, PERFECT, 6), monday); monday = addDays(monday, 7); play(Engine, t.id, monday, true); }
  assert.equal(target(Engine, t.id), 36);
  // Level 12 (×1.5 → 45): 36 → 39 → 42 → 45.
  for (let i = 0; i < 4; i++) { accept(Engine, week(Engine, t.id, monday, PERFECT, 12), monday); monday = addDays(monday, 7); play(Engine, t.id, monday, true); }
  assert.equal(target(Engine, t.id), 45);
});

test("the ceiling never passes 90 (three times base)", () => {
  const { Engine } = load();
  const t = pushUps(Engine, { step: 30 });
  let monday = MON;
  for (let i = 0; i < 3; i++) { accept(Engine, week(Engine, t.id, monday, PERFECT, 100), monday); monday = addDays(monday, 7); play(Engine, t.id, monday, true); }
  assert.equal(target(Engine, t.id), 90);
});

test("a locked quest is skipped, and the Settings switch turns the whole review off", () => {
  const { Engine } = load();
  const locked = pushUps(Engine, { locked: true });
  assert.deepEqual(plain(week(Engine, locked.id, MON, PERFECT).proposals), []);
  assert.equal(target(Engine, locked.id), 30);
  Engine.setGrowOn(false);
  assert.equal(Engine.weeklyReview("2026-11-30", LEVEL), null);
  Engine.setGrowOn(true);
  const other = Engine.create({ name: "Stretch", createdDay: "2026-10-01", statMap: { VIT: 1 },
    measurement: { type: "quantity", target: 5, unit: "x", step: 1 } });
  // The next game week. The base was set at Level 5 (the locked quest's days already raised the level), so Level 12 gives room.
  assert.equal(week(Engine, other.id, "2026-11-30", PERFECT, 12).proposals.length, 1);
});

test("the review runs once per game week", () => {
  const { Engine } = load();
  pushUps(Engine);
  assert.notEqual(Engine.weeklyReview("2026-11-30", LEVEL), null);
  assert.equal(Engine.weeklyReview("2026-11-30", LEVEL), null, "same week, second open");
  assert.notEqual(Engine.weeklyReview("2026-12-07", LEVEL), null, "next week");
});

test("an at-most limit goes down a step, never below half its base, and eases back up to base", () => {
  const { Engine } = load();
  const t = Engine.create({ name: "Instagram", createdDay: "2026-10-01", statMap: { SEN: 1 },
    measurement: { type: "atMost", target: 30, unit: "min", step: 5 } });
  let monday = MON;
  for (let i = 0; i < 2; i++) { accept(Engine, week(Engine, t.id, monday, PERFECT), monday); monday = addDays(monday, 7); }
  Engine.todaysObjectives("2026-12-31");                          // applies the last raise
  assert.equal(target(Engine, t.id), 20);
  for (let i = 0; i < 3; i++) { accept(Engine, week(Engine, t.id, monday, PERFECT), monday); monday = addDays(monday, 7); }
  Engine.todaysObjectives("2027-01-31");
  assert.equal(target(Engine, t.id), 15, "never below 15 (half of 30)");
  const back = week(Engine, t.id, monday, TWO);                   // eases up by one step, to 20
  assert.equal(back.eased[0].to, 20);
  Engine.todaysObjectives("2027-02-28");
  assert.equal(target(Engine, t.id), 20);
});

test("a checklist grows item by item, each by its own step", () => {
  const { Engine } = load();
  const t = Engine.create({ name: "Water", createdDay: "2026-10-01", statMap: { VIT: 1 },
    measurement: { type: "checklist", items: [{ name: "Glasses", target: 8, step: 1 }, { name: "Walk", target: 10, step: 1 }] } });
  const r = week(Engine, t.id, MON, PERFECT, 6);   // ×1.25 at Level 6 from Level 1: 8 → 10 and 10 → 12 are the ceilings
  assert.deepEqual(plain(r.proposals[0].next), [9, 11]);
  assert.equal(r.proposals[0].from, 18);
  assert.equal(r.proposals[0].to, 20);
});

test("editing the target resets the base and its level; saving the same target keeps them", () => {
  const { Engine } = load();
  const t = Engine.create({ name: "Push-ups", createdDay: "2026-10-01", statMap: { STR: 1 },
    measurement: { type: "count", target: 30, unit: "reps", step: 3 } });
  assert.equal(t.measurement.base, 30);
  assert.equal(t.measurement.levelAtBase, 1);
  Engine.awardBonus(40, "test");
  Engine.update(t.id, { name: "Push-ups", statMap: { STR: 1 }, measurement: { type: "count", target: 30, unit: "reps", step: 3 } });
  const same = Engine.state.trackables[0].measurement;
  assert.equal(same.base, 30);
  assert.equal(same.levelAtBase, 1, "the same target keeps its base");
  Engine.update(t.id, { name: "Push-ups", statMap: { STR: 1 }, measurement: { type: "count", target: 35, unit: "reps", step: 3 } });
  const moved = Engine.state.trackables[0].measurement;
  assert.equal(moved.base, 35);
  assert.equal(moved.levelAtBase, 2);
  assert.equal(Engine.state.trackables[0].scaleLog.at(-1).why, "edit");
});

test("an old quest without a base migrates on the first review and does not throw", () => {
  const { Engine, stored, writeStored } = load();
  pushUps(Engine);
  const s = stored(); delete s.trackables[0].measurement.base; delete s.trackables[0].measurement.levelAtBase; writeStored(s);
  assert.doesNotThrow(() => Engine.weeklyReview("2026-11-30", LEVEL));
  assert.equal(Engine.state.trackables[0].measurement.base, 30);
});
