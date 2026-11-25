// Schedule tests: the quest engine's due rules and the AI forge's validator.
// Run from the repo root: node --test prototype/test/schedules.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SYSTEM = path.join(__dirname, "..", "system-window");
const bool = () => ({ type: "boolean" });
// Copies a value out of the sandbox's realm, so deepEqual compares plain data.
const plain = v => JSON.parse(JSON.stringify(v));

// Load engine.js and ai.js into a fresh sandbox with an in-memory localStorage, so each test starts clean.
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
  for (const file of ["engine.js", "ai.js"]) {
    vm.runInContext(fs.readFileSync(path.join(SYSTEM, file), "utf8"), ctx);
  }
  return { Engine: vm.runInContext("Engine", ctx), AI: vm.runInContext("AI", ctx) };
}

test("daily and window quests are due every day", () => {
  const { Engine } = load();
  const daily = Engine.create({ name: "Daily", measurement: bool(), createdDay: "2026-11-20", schedule: { type: "daily" } });
  const meds = Engine.create({ name: "Meds", measurement: bool(), createdDay: "2026-11-20", schedule: { type: "window", start: "08:00", end: "10:00" } });
  for (const day of ["2026-11-21", "2026-11-22", "2026-11-25"]) {
    assert.equal(Engine.isDue(daily, day), true, day);
    assert.equal(Engine.isDue(meds, day), true, day);
  }
});

test("weekdays are the chosen days (0 = Sunday); 2026-11-25 is a Wednesday", () => {
  const { Engine } = load();
  const t = Engine.create({ name: "Push day", measurement: bool(), createdDay: "2026-11-20", schedule: { type: "weekdays", days: [1, 3, 5] } });
  assert.equal(Engine.isDue(t, "2026-11-23"), true);   // Monday
  assert.equal(Engine.isDue(t, "2026-11-24"), false);  // Tuesday
  assert.equal(Engine.isDue(t, "2026-11-25"), true);   // Wednesday
  assert.equal(Engine.isDue(t, "2026-11-27"), true);   // Friday
});

test("interval: every N days, counted from the day it was forged", () => {
  const { Engine } = load();
  const t = Engine.create({ name: "Every 3", measurement: bool(), createdDay: "2026-11-20", schedule: { type: "interval", every: 3 } });
  const due = day => Engine.isDue(t, day);
  assert.equal(due("2026-11-19"), false);   // before it existed
  assert.equal(due("2026-11-20"), true);
  assert.equal(due("2026-11-21"), false);
  assert.equal(due("2026-11-22"), false);
  assert.equal(due("2026-11-23"), true);
  assert.equal(due("2026-11-26"), true);
});

test("perWeek: N times Monday to Sunday, and a day ticked stays listed", () => {
  const { Engine } = load();
  const t = Engine.create({ name: "Gym", measurement: bool(), createdDay: "2026-11-16", schedule: { type: "perWeek", times: 2 } });
  assert.equal(Engine.isDue(t, "2026-11-25"), true);    // nothing done this week yet
  Engine.log(t.id, true, "2026-11-23");                  // Monday
  assert.equal(Engine.isDue(t, "2026-11-25"), true);    // one of two
  Engine.log(t.id, true, "2026-11-24");                  // Tuesday
  assert.equal(Engine.isDue(t, "2026-11-25"), false);   // two done: off the list
  Engine.log(t.id, true, "2026-11-25");                  // ticked today: still listed
  assert.equal(Engine.isDue(t, "2026-11-25"), true);
  assert.equal(Engine.isDue(t, "2026-11-26"), false);   // three this week
  assert.equal(Engine.isDue(t, "2026-11-30"), true);    // Monday starts a new week
});

test("todaysObjectives lists what is due on that day", () => {
  const { Engine } = load();
  Engine.create({ name: "Daily", measurement: bool(), createdDay: "2026-11-20", schedule: { type: "daily" } });
  Engine.create({ name: "Every 3", measurement: bool(), createdDay: "2026-11-20", schedule: { type: "interval", every: 3 } });
  const names = day => plain(Engine.todaysObjectives(day).map(t => t.name).sort());
  assert.deepEqual(names("2026-11-21"), ["Daily"]);
  assert.deepEqual(names("2026-11-23"), ["Daily", "Every 3"]);
});

test("the Forge preview treats an unsaved draft as forged today", () => {
  const { Engine } = load();
  assert.equal(Engine.isDue({ schedule: { type: "interval", every: 2 } }), true);
});

test("validateSpec keeps the new schedule shapes and bounds them", () => {
  const { AI } = load();
  const base = { name: "Draft", measurement: bool(), statMap: { INT: 1 }, difficulty: "normal", effortMinutes: 10 };
  const sched = schedule => plain(AI.validateSpec({ ...base, schedule }).schedule);
  assert.deepEqual(sched({ type: "interval", every: "3" }), { type: "interval", every: 3 });
  assert.deepEqual(sched({ type: "interval", every: 99 }), { type: "interval", every: 60 });
  assert.deepEqual(sched({ type: "perWeek", times: 3 }), { type: "perWeek", times: 3 });
  assert.deepEqual(sched({ type: "window", start: "07:00", end: "08:00" }), { type: "window", start: "07:00", end: "08:00" });
  assert.deepEqual(sched({ type: "window", start: "09:00", end: "08:00" }), { type: "daily" });
  assert.deepEqual(sched({ type: "window", start: "7am", end: "8am" }), { type: "daily" });
  assert.deepEqual(sched({ type: "weekdays", days: [] }), { type: "daily" });
  assert.deepEqual(sched({ type: "weekdays", days: [1, 3, 5, 9] }), { type: "weekdays", days: [1, 3, 5] });
  assert.deepEqual(sched(undefined), { type: "daily" });
});

test("a repeating quest is due every day, and each reminder counts one", () => {
  const { Engine } = load();
  const water = Engine.create({ name: "Drink water", measurement: { type: "count", target: 10, unit: "times", step: 1 },
    createdDay: "2026-11-20", schedule: { type: "repeat", times: 10, every: 40, start: "08:00" } });
  for (const day of ["2026-11-21", "2026-11-25"]) assert.equal(Engine.isDue(water, day), true, day);
});
