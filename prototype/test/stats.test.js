// One ability per quest: the engine reads it from the quest's name, and the AI forge returns exactly one.
// Run from the repo root: node --test prototype/test/stats.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SYSTEM = path.join(__dirname, "..", "system-window");
// Copies a value out of the sandbox's realm, so deepEqual compares plain data.
const plain = v => JSON.parse(JSON.stringify(v));

function load(files) {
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
  for (const file of files) vm.runInContext(fs.readFileSync(path.join(SYSTEM, file), "utf8"), ctx);
  return ctx;
}

test("the name decides the ability", () => {
  const { Engine } = vm.runInContext("({ Engine })", load(["engine.js"]));
  const cases = [
    ["Push-ups", "STR"], ["Push day", "STR"], ["Pull-ups", "STR"], ["Plank", "STR"],
    ["Morning run", "AGI"], ["Cycling", "AGI"],
    ["Read 20 pages", "INT"], ["Japanese practice", "INT"], ["DSA problems", "INT"],
    ["B12 + Vitamin D", "VIT"], ["Drink water", "VIT"], ["In bed by 00:30", "VIT"],
    ["Make your bed", "SEN"], ["Meditate 10 min", "SEN"], ["Message one person", "SEN"], ["Reels under budget", "SEN"],
    ["Random thing", "INT"], ["", "INT"],
  ];
  for (const [name, want] of cases) assert.equal(Engine.suggestStat(name), want, name);
});

test("the AI forge returns exactly one ability, with weight 1", () => {
  const ctx = load(["engine.js", "ai.js"]);
  const AI = vm.runInContext("AI", ctx);
  const base = { name: "Draft", measurement: { type: "boolean" }, schedule: { type: "daily" }, difficulty: "normal", effortMinutes: 10 };
  assert.deepEqual(plain(AI.validateSpec({ ...base, statMap: { STR: 0.7, VIT: 0.3 } }).statMap), { STR: 1 });
  assert.deepEqual(plain(AI.validateSpec({ ...base, statMap: {} }).statMap), { INT: 1 });
});
