// Gate guardians: every Drain app gets a stable monster, named matches first.
// Run from the repo root: node --test prototype/test/gates.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SYSTEM = path.join(__dirname, "..", "system-window");

// Load gates.js into a fresh sandbox with an in-memory localStorage, so each test starts clean.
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
  vm.runInContext(fs.readFileSync(path.join(SYSTEM, "gates.js"), "utf8"), ctx);
  return vm.runInContext("Gates", ctx);
}

// Copies a value out of the sandbox's realm, so deepEqual compares plain data.
const plain = v => JSON.parse(JSON.stringify(v));

test("named Drain apps keep their named guardians", () => {
  const Gates = load();
  assert.deepEqual(plain(Gates.guardFor("Instagram")), { app: "Instagram", feeds: "vulcan", minion: "Vulcan's Hound" });
  assert.deepEqual(plain(Gates.guardFor("YouTube")), { app: "YouTube", feeds: "vulcan", minion: "Vulcan's Hound" });
  assert.deepEqual(plain(Gates.guardFor("X")), { app: "X", feeds: "vulcan", minion: "Demon of the Castle" });
});

test("a browser suffix and letter case still match the named guardian", () => {
  const Gates = load();
  const insta = Gates.guardFor("Instagram");
  assert.equal(Gates.guardFor("instagram (web)").minion, insta.minion);
  assert.equal(Gates.guardFor("instagram (web)").feeds, insta.feeds);
  assert.equal(Gates.guardFor("  INSTAGRAM ").feeds, "vulcan");
});

test("any other app gets a guardian from the pool, the same one every time", () => {
  const Gates = load();
  const first = plain(Gates.guardFor("Reddit"));
  const second = plain(Gates.guardFor("Reddit"));
  assert.deepEqual(first, second);
  assert.equal(first.app, "Reddit");
  assert.ok(Gates.cast(first.feeds).kind === "boss", "the guardian feeds a real boss");
  assert.ok(first.minion.length > 0);
});

test("the pool spreads different apps over more than one guardian", () => {
  const Gates = load();
  const apps = ["Reddit", "TikTok", "Netflix", "Snapchat", "Pinterest", "Threads", "Twitch", "Discord"];
  const minions = new Set(apps.map(a => Gates.guardFor(a).minion));
  assert.ok(minions.size > 1, `expected more than one minion, got ${[...minions]}`);
});
