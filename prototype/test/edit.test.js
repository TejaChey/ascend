// Editing a quest: the engine's update() and the impact preview for an edit.
// Run from the repo root: node --test prototype/test/edit.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SYSTEM = path.join(__dirname, "..", "system-window");
// Copies a value out of the sandbox's realm, so deepEqual compares plain data.
const plain = v => JSON.parse(JSON.stringify(v));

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
  return vm.runInContext("Engine", ctx);
}

const pushups = () => ({ name: "Push-ups", kind: "habit", measurement: { type: "count", target: 20, unit: "reps", step: 5 },
  statMap: { STR: 1 }, schedule: { type: "daily" }, difficulty: "normal", effortMinutes: 5 });

test("an edit keeps the quest's id, its creation day and its history", () => {
  const Engine = load();
  const t = Engine.create({ ...pushups(), createdDay: "2026-11-20" });
  Engine.log(t.id, 12, "2026-11-24");                                   // progress on an earlier day
  const edited = Engine.update(t.id, { ...pushups(), name: "Push-ups (30)", measurement: { type: "count", target: 30, unit: "reps", step: 5 },
    statMap: { STR: 0.7, VIT: 0.3 }, difficulty: "hard", effortMinutes: 8 }, "2026-11-25");
  assert.equal(edited.id, t.id);
  assert.equal(edited.createdDay, "2026-11-20");
  assert.equal(edited.name, "Push-ups (30)");
  assert.equal(edited.measurement.target, 30);
  assert.equal(edited.difficulty, "hard");
  assert.equal(Engine.state.days["2026-11-24"].values[t.id], 12);      // history is untouched
  assert.equal(Engine.state.trackables.length, 1);
});

test("a changed target keeps today's progress", () => {
  const Engine = load();
  const t = Engine.create({ ...pushups(), createdDay: "2026-11-20" });
  Engine.log(t.id, 12, "2026-11-25");
  Engine.update(t.id, { ...pushups(), measurement: { type: "count", target: 30, unit: "reps", step: 5 } }, "2026-11-25");
  assert.equal(Engine.state.days["2026-11-25"].values[t.id], 12);
});

test("a quest measured differently starts today over, and its XP goes back", () => {
  const Engine = load();
  const t = Engine.create({ name: "Meds", kind: "habit", measurement: { type: "boolean" }, statMap: { VIT: 1 },
    schedule: { type: "daily" }, difficulty: "normal", effortMinutes: 2, createdDay: "2026-11-20" });
  const xpBefore = Engine.state.player.xpTotal;
  Engine.log(t.id, true, "2026-11-25");                                 // done today
  assert.ok(Engine.state.days["2026-11-25"].awarded[t.id] > 0);
  Engine.update(t.id, { name: "Meds", kind: "habit", measurement: { type: "count", target: 2, unit: "pills", step: 1 },
    statMap: { VIT: 1 }, schedule: { type: "daily" }, difficulty: "normal", effortMinutes: 2 }, "2026-11-25");
  assert.equal(Engine.state.days["2026-11-25"].values[t.id], null);
  assert.equal(Engine.state.days["2026-11-25"].awarded[t.id], 0);
  assert.equal(Engine.state.player.xpTotal, xpBefore);
});

test("the impact preview replaces the quest being edited instead of adding a copy", () => {
  const Engine = load();
  const read = Engine.create({ name: "Read", kind: "habit", measurement: { type: "count", target: 10, unit: "pages", step: 5 },
    statMap: { INT: 1 }, schedule: { type: "daily" }, difficulty: "normal", effortMinutes: 20 });
  Engine.create({ name: "Walk", kind: "habit", measurement: { type: "boolean" }, statMap: { AGI: 1 },
    schedule: { type: "daily" }, difficulty: "normal", effortMinutes: 20 });
  const p = plain(Engine.impactPreview({ name: "Read more", kind: "habit", measurement: { type: "count", target: 20, unit: "pages", step: 5 },
    statMap: { INT: 1 }, schedule: { type: "daily" }, difficulty: "normal", effortMinutes: 20 }, read.id));
  assert.equal(p.after.length, 2);
  assert.equal(p.after.filter(x => x.id === read.id).length, 1);
  assert.equal(p.after.find(x => x.id === read.id).name, "Read more");
});

test("a new quest on a full day waits for the first day it fits; nothing is pushed out", () => {
  const Engine = load();
  const today = Engine.dayKey();
  const tomorrow = new Date(Date.parse(today) + 864e5).toISOString().slice(0, 10);
  const daily = n => Engine.create({ name: n, kind: "habit", measurement: { type: "boolean" }, statMap: { VIT: 1 }, schedule: { type: "daily" } });
  const old = ["Water", "Push-ups", "Read", "Bed", "Walk"].map(daily);
  old.forEach(t => Engine.retire(t.id, today));                       // retiring from tomorrow: still today's five
  const spec = { name: "DSA", kind: "habit", measurement: { type: "boolean" }, statMap: { INT: 1 }, schedule: { type: "daily" } };
  const p = plain(Engine.impactPreview(spec));
  assert.equal(p.today, false);
  assert.equal(p.startsOn, tomorrow);
  assert.equal(p.dropped, null);
  assert.deepEqual(p.after.map(x => x.id), ["new"], "tomorrow the retired five are gone: it has the day to itself");
  const dsa = Engine.create(spec);
  assert.ok(!Engine.todaysObjectives(today).some(t => t.id === dsa.id), "not in today's list");
  assert.deepEqual(plain(Engine.waiting(today)), [{ id: dsa.id, name: "DSA", from: tomorrow }]);
  // with room today it joins today
  const E2 = load(); ["A", "B"].forEach(n => E2.create({ name: n, kind: "habit", measurement: { type: "boolean" }, statMap: { VIT: 1 }, schedule: { type: "daily" } }));
  const p2 = plain(E2.impactPreview(spec));
  assert.equal(p2.today, true);
  assert.equal(p2.after.length, 3);
});
