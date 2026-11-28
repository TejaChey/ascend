// The System briefing: the validator drops bad cards and cuts long strings; the rule-based generator returns
// valid JSON for an empty, a perfect and a struggling profile. Run from the repo root: node --test prototype/test/
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SYSTEM = path.join(__dirname, "..", "system-window");

// Load ai.js into a sandbox with an in-memory localStorage (ai.js reads its config when it loads).
function loadAI() {
  const store = new Map();
  const ctx = {
    console, Date, Math, JSON, Object, Array, Number, String, Set, Map, Error, Promise, RegExp,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
    },
    window: {},
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SYSTEM, "ai.js"), "utf8"), ctx);
  return vm.runInContext("AI", ctx);
}

const AI = loadAI();
const { validate, rules } = AI.briefing;
// Plain copies, so deepEqual compares data and not objects from the sandbox's realm.
const plain = v => JSON.parse(JSON.stringify(v));

const good = (over = {}) => ({ kind: "insight", title: "A title", body: "A body.", metric: "clear", action: "none", ...over });

test("the validator keeps a good card as it is", () => {
  const out = validate({ cards: [good()] });
  assert.deepEqual(plain(out), { cards: [{ kind: "insight", title: "A title", body: "A body.", metric: "clear", action: "none" }] });
});

test("unknown kind, metric or action drops the card", () => {
  const out = plain(validate({ cards: [good({ kind: "alarm" }), good({ metric: "sleep" }), good({ action: "open_lantern" }), good({ title: "Kept" })] }));
  assert.deepEqual(out.cards.map(c => c.title), ["Kept"]);
});

test("a missing action drops the card; a null metric is allowed", () => {
  const noAction = { kind: "goal", title: "T", body: "B", metric: "gates" };
  const nullMetric = good({ metric: null });
  const out = validate({ cards: [noAction, nullMetric] });
  assert.equal(out.cards.length, 1);
  assert.equal(out.cards[0].metric, null);
});

test("at most three cards", () => {
  const out = plain(validate({ cards: [good({ title: "1" }), good({ title: "2" }), good({ title: "3" }), good({ title: "4" })] }));
  assert.deepEqual(out.cards.map(c => c.title), ["1", "2", "3"]);
});

test("long strings are cut on a word boundary to the limits (40 title, 140 body)", () => {
  const longTitle = "word ".repeat(20).trim();          // 99 characters
  const longBody = "lorem ipsum dolor ".repeat(20).trim();
  const c = validate({ cards: [good({ title: longTitle, body: longBody })] }).cards[0];
  assert.ok(c.title.length <= 40, `title ${c.title.length}`);
  assert.ok(c.body.length <= 140, `body ${c.body.length}`);
  // Cut at a word boundary: the cut text is a prefix of the original, and the next character is a space.
  assert.ok(longTitle.startsWith(c.title) && longTitle[c.title.length] === " ", "title cut at a space, no half word");
  assert.ok(longBody.startsWith(c.body) && longBody[c.body.length] === " ", "body cut at a space, no half word");
});

test("a string with no usable text drops the card, and markup stays text", () => {
  assert.equal(validate({ cards: [good({ title: "   " })] }).cards.length, 0);
  const c = validate({ cards: [good({ title: "<b>hi</b>" })] }).cards[0];
  assert.equal(c.title, "<b>hi</b>", "validation keeps text; the UI escapes it when drawing");
});

test("junk input gives no cards, never a throw", () => {
  for (const raw of [null, undefined, "x", 5, {}, { cards: "nope" }, { cards: [null, 3, "x"] }])
    assert.deepEqual(plain(validate(raw)), { cards: [] });
});

const shape = raw => {
  const out = plain(raw);
  assert.ok(Array.isArray(out.cards), "cards is an array");
  assert.ok(out.cards.length >= 1 && out.cards.length <= 3, `1 to 3 cards, got ${out.cards.length}`);
  for (const c of out.cards) {
    assert.ok(["insight", "goal", "warning"].includes(c.kind));
    assert.ok(c.title.length > 0 && c.title.length <= 40);
    assert.ok(c.body.length > 0 && c.body.length <= 140);
    assert.ok(["clear", "streak", "stat", "drain", "gates", null].includes(c.metric));
    assert.ok(["open_forge", "open_gates", "open_drain", "none"].includes(c.action));
  }
  // The rule output must pass the same validator unchanged.
  assert.deepEqual(plain(validate(out)), out);
};

test("rules: an empty profile gives valid cards", () => {
  shape(rules({}));
  shape(rules({ clearRate30: 0, streak: 0, xpStatThis: { STR: 0, VIT: 0, AGI: 0, INT: 0, SEN: 0 }, drainAvgThisMin: 0, drainAvgLastMin: 0, gateMinThisWeek: 0 }));
});

test("rules: a perfect profile gives valid cards, with no warnings", () => {
  const out = plain(rules({ clearRate30: 100, streak: 21, xpStatThis: { STR: 80, VIT: 40, AGI: 10, INT: 5, SEN: 0 },
    drainAvgThisMin: 20, drainAvgLastMin: 40, gateMinThisWeek: 90 }));
  shape(out);
  assert.ok(!out.cards.some(c => c.kind === "warning"), "drain went down, so no warning");
  assert.ok(out.cards.some(c => c.metric === "streak"));
});

test("rules: a struggling profile gives valid cards, with the warning and the goal", () => {
  const out = plain(rules({ clearRate30: 20, streak: 0, xpStatThis: { STR: 0, VIT: 0, AGI: 0, INT: 0, SEN: 0 },
    drainAvgThisMin: 90, drainAvgLastMin: 50, gateMinThisWeek: 0 }));
  shape(out);
  assert.equal(out.cards[0].kind, "warning", "the drain warning leads");
  assert.ok(out.cards.some(c => c.metric === "clear" && c.kind === "goal"));
});

test("rules: the output has the same shape as the model's (kind, title, body, metric, action)", () => {
  const [card] = plain(rules({ clearRate30: 10 })).cards;
  assert.deepEqual(Object.keys(card).sort(), ["action", "body", "kind", "metric", "title"]);
});
