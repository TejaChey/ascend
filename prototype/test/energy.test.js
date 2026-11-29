// Energy engine: burn from quests, the day's balance, sugar and junk, and the Burn Gate.
// Run from the repo root: node --test prototype/test/energy.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SYSTEM = path.join(__dirname, "..", "system-window");

/* food.js and energy.js in a fresh sandbox. `quests` are trackables, `values` today's logged values by id. */
function load({ profile, quests = [], values = {}, saved = {} } = {}) {
  const store = new Map(Object.entries(saved).map(([k, v]) => [k, JSON.stringify(v)]));
  const awards = [];
  const ctx = { console: { log() {} }, Date, Math, JSON, Object, Array, Number, String, Set, Map, Error, RegExp,
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SYSTEM, "food.js"), "utf8"), ctx);
  const Food = vm.runInContext("Food", ctx);
  if (profile) Food.setProfile(profile);
  const today = Food.dayKey();
  ctx.Engine = { state: { trackables: quests.map(q => ({ lifecycle: "active", effortMinutes: 15, ...q })), days: { [today]: { values } } },
                 awardBonus: (xp, src) => { awards.push({ xp, src }); return []; } };
  vm.runInContext(fs.readFileSync(path.join(SYSTEM, "energy.js"), "utf8"), ctx);
  return { Food, Energy: vm.runInContext("Energy", ctx), today, awards, store };
}
const plain = x => JSON.parse(JSON.stringify(x));   // objects made inside the sandbox have its own prototypes
const P = { sex: "male", age: 25, heightCm: 175, weightKg: 70, activity: "moderate", goal: "maintain" };

test("exercise quests burn by MET above rest; other quests burn nothing", () => {
  const { Energy } = load({ profile: P });
  // 30 minutes of running at 70 kg: (9.8 − 1) × 70 × 0.5 h = 308 kcal
  assert.equal(Math.round(Energy.burnOf("Morning run", { type: "duration", unit: "min" }, 30, 70)), 308);
  // 40 push-ups at 2.5 s each = 100 s of MET 8: (8 − 1) × 70 / 60 × 100 / 60 ≈ 13.6 kcal
  assert.equal(Math.round(Energy.burnOf("Push-ups", { type: "count", unit: "reps" }, 40, 70)), 14);
  assert.equal(Energy.burnOf("Read", { type: "duration", unit: "min" }, 30, 70), 0);
  assert.equal(Energy.burnOf("Drink water", { type: "count", unit: "glasses" }, 8, 70), 0);
  // 10,000 steps ≈ 315 kcal net at 70 kg
  assert.equal(Math.round(Energy.burnOf("Walk", { type: "quantity", unit: "steps" }, 10000, 70)), 315);
});

test("a checklist reads each exercise item on its own, plank in seconds", () => {
  const quests = [{ id: "w", name: "Home workout", measurement: { type: "checklist", items: [
    { name: "Push-ups", target: 45 }, { name: "Plank (sec)", target: 90 }, { name: "Read a page", target: 1 }] } }];
  const { Energy, today } = load({ profile: P, quests, values: { w: [40, 90, 1] } });
  const items = Energy.questBurn(today, 70);
  assert.deepEqual(plain(items.map(x => x.name)), ["Home workout: Push-ups", "Home workout: Plank (sec)"]);
  assert.ok(items.every(x => x.kcal > 0));
});

test("with exercise quests, burn is rest × 1.2 plus the quests; without, the chosen activity level", () => {
  const run = [{ id: "r", name: "Run", measurement: { type: "duration", unit: "min", target: 30 } }];
  const a = load({ profile: P, quests: run, values: { r: 30 } });
  const L = a.Energy.day(a.today), T = a.Food.targets();
  assert.equal(L.byQuests, true);
  assert.equal(L.burn, Math.round(T.bmr * 1.2 + 308.0));
  const b = load({ profile: P });
  const L2 = b.Energy.day(b.today), T2 = b.Food.targets();
  assert.equal(L2.byQuests, false);
  assert.equal(L2.burn, Math.round(T2.tdee));
});

test("the balance is intake minus burn; macros, sugar and junk come from the food table", () => {
  const { Food, Energy, today } = load({ profile: P });
  Food.add(Food.parse("2 roti, 1 cup dal, 1 cola, 2 gulab jamun").items);
  const L = Energy.day(today);
  assert.equal(L.intake, 110 * 2 + 180 + 140 + 150 * 2);
  assert.equal(L.balance, L.intake - L.burn);
  assert.equal(L.sugar, 35 + 18 * 2);
  assert.equal(L.junkKcal, 140 + 300);
  assert.ok(L.p > 0 && L.c > 0 && L.f > 0);
});

test("too much sugar opens a Burn Gate sized to the excess, capped at 40 minutes, once per size", () => {
  const { Food, Energy, today } = load({ profile: P });
  assert.equal(Energy.check(today), null, "nothing eaten, no Gate");
  Food.add(Food.parse("2 cola, 2 gulab jamun").items);        // sugar 106 g, junk 580 kcal
  const g = Energy.check(today);
  assert.ok(g && g.minutes >= 10 && g.minutes <= 40, "a Gate between 10 and 40 minutes");
  assert.equal(g.reason, "sugar and junk");
  assert.equal(Energy.check(today), null, "the same excess does not reopen it");
  Food.add(Food.parse("3 cake, 2 chocolate").items);
  const g2 = Energy.check(today);
  assert.ok(!g2 || g2.minutes <= 40, "never more than 40 minutes");
});

test("no Gate when underweight, when the Lantern is lit, or when penalties are off", () => {
  const thin = load({ profile: { ...P, weightKg: 50 } });               // BMI 16.3
  thin.Food.add(thin.Food.parse("3 cola").items);
  assert.equal(thin.Energy.check(thin.today), null);
  const lit = load({ profile: P });
  lit.Food.add(lit.Food.parse("3 cola").items);
  assert.equal(lit.Energy.check(lit.today, { lanternLit: true }), null);
  const off = load({ profile: P });
  off.Energy.setPenalties(false);
  off.Food.add(off.Food.parse("3 cola").items);
  assert.equal(off.Energy.check(off.today), null);
});

test("walking clears the Gate and pays a small bonus once; the walk counts as exercise", () => {
  const { Food, Energy, today, awards } = load({ profile: P });
  Food.add(Food.parse("3 cola").items);
  const g = Energy.check(today);
  const before = Energy.day(today).exercise;
  assert.deepEqual(plain(Energy.walk(5, today)), { cleared: false });
  const r = Energy.walk(g.minutes, today);
  assert.equal(r.cleared, true);
  assert.deepEqual(plain(awards), [{ xp: 15, src: "burn-gate" }]);
  assert.equal(Energy.walk(10, today), null, "a cleared Gate takes no more");
  assert.ok(Energy.day(today).exercise > before);
});

test("entries saved before sugar existed take the table's value", () => {
  const { Food, Energy, today } = load({ profile: P });
  // a saved cola entry with no sugar field, as an older build wrote it
  Food.add([{ foodId: "cola", name: "Soft drink (can)", servings: 1, serving: "can", kcal: 140, p: 0, c: 35, f: 0, src: "table" }]);
  assert.equal(Energy.day(today).sugar, 35);
});

test("the week averages the balance of the days with food logged", () => {
  const { Food, Energy } = load({ profile: P });
  assert.deepEqual(plain(Energy.week()), { days: 0, avgBalance: 0, kgPerWeek: 0 });
  Food.add(Food.parse("2 roti").items);
  const w = Energy.week();
  assert.equal(w.days, 1);
  assert.equal(w.kgPerWeek, Math.round(w.avgBalance * 7 / 7700 * 100) / 100);
});

test("a water quest is Fuel's water count, in glasses whatever its unit", () => {
  const glasses = load({ profile: P, quests: [{ id: "w", name: "Drink water", measurement: { type: "count", unit: "glasses", target: 8 } }], values: { w: 5 } });
  assert.equal(glasses.Energy.day(glasses.today).water, 5);
  assert.equal(glasses.Energy.day(glasses.today).waterQuest, "Drink water");
  const ml = load({ profile: P, quests: [{ id: "w", name: "Water", measurement: { type: "quantity", unit: "ml", target: 2500 } }], values: { w: 1500 } });
  assert.equal(ml.Energy.day(ml.today).water, 6);
  assert.equal(ml.Energy.waterQuest().perGlass, 250);
  const none = load({ profile: P });
  none.Energy.addWater(3, none.today);
  assert.equal(none.Energy.day(none.today).water, 3);
  assert.equal(none.Energy.day(none.today).waterQuest, null);
});

test("history adds up every logged day, with the streak and the net change in kg", () => {
  const { Food, Energy, today } = load({ profile: P });
  assert.deepEqual(plain({ days: Energy.history().days, streak: Energy.history().streak }), { days: 0, streak: 0 });
  Food.add(Food.parse("2 roti, 1 cola").items);
  const h = Energy.history(today);
  assert.equal(h.days, 1);
  assert.equal(h.streak, 1);
  assert.equal(h.first, today);
  assert.equal(h.netKcal, Energy.day(today).balance);
  assert.equal(h.kgChange, Math.round(h.netKcal / 7700 * 100) / 100);
  assert.equal(h.recent.length, 14);
  assert.equal(h.recent[13].day, today);
  assert.equal(h.recent[13].balance, h.netKcal);
  assert.equal(h.recent[0].balance, null);
});
