// Gate guardians: every Drain app gets a stable monster, named matches first.
// Run from the repo root: node --test prototype/test/gates.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SYSTEM = path.join(__dirname, "..", "system-window");

// Load gates.js into a fresh sandbox with an in-memory localStorage, so each test starts clean.
// `saved` (optional) is a save that is already on the device, for testing old saves.
// `engine` (optional) is a stand-in for the Engine: { level, awards } gives the player's level and records awardBonus calls.
function load(saved, engine) {
  const store = new Map();
  if (saved) store.set("cheyme.gates.v1", JSON.stringify(saved));
  const ctx = {
    ...(engine ? { Engine: { levelInfo: () => ({ level: engine.level }), awardBonus: (xp, src) => { engine.awards.push({ xp, src }); return []; } } } : {}),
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

/* ---------- T04: Gate trials (your Daily Quests, tripled) ---------- */

const MIN = 60000;
// Move the clock: a Gate that started `minutes` ago (the sandbox reads Date.now() at each call).
const startedAgo = (Gates, minutes) => { Gates.state.active.start = Date.now() - minutes * MIN; };
const pushups = { id: "pu", name: "Push-ups", type: "count", target: 30, unit: "reps", effortMinutes: 10 };
const reading = { id: "rd", name: "Reading", type: "duration", target: 20, unit: "min", effortMinutes: 30 };
const stretch = { id: "st", name: "Stretch", type: "quantity", target: 5, unit: "x", effortMinutes: 5 };
const meds = { id: "md", name: "Medication", type: "boolean", target: 1, effortMinutes: 5 };
const chores = { id: "ch", name: "Chores", type: "checklist", effortMinutes: 20,
  items: [{ name: "Dishes", target: 10 }, { name: "Bins", target: 20 }] };

test("a count quest becomes a trial at three times its target", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [pushups]);
  const [t] = plain(Gates.state.active.trials);
  assert.equal(t.name, "Push-ups");
  assert.equal(t.target, 90);
  assert.equal(t.value, 0);
});

test("a checklist trial triples each item's target", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [chores]);
  const [t] = plain(Gates.state.active.trials);
  assert.deepEqual(t.items.map(it => [it.name, it.target]), [["Dishes", 30], ["Bins", 60]]);
  assert.equal(t.target, 90);
});

test("a boolean-only day gives one focus trial, the Gate's full time box", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [meds]);
  const trials = plain(Gates.state.active.trials);
  assert.equal(trials.length, 1);
  assert.equal(trials[0].kind, "focus");
  assert.equal(trials[0].name, "Hold the Gate");
  assert.equal(trials[0].target, 25);
});

test("no sources at all also gives the focus trial", () => {
  const Gates = load();
  Gates.enter("instant", "E", 1);
  assert.equal(plain(Gates.state.active.trials)[0].kind, "focus");
});

test("repeat reminders are skipped, like booleans", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [{ ...pushups, id: "rep", repeat: true }, meds]);
  assert.equal(plain(Gates.state.active.trials)[0].kind, "focus");
});

test("the rank decides how many trials, highest effort first", () => {
  const Gates = load();
  assert.equal(Gates.TRIAL_COUNT.E, 1);
  assert.equal(Gates.TRIAL_COUNT.C, 2);
  assert.equal(Gates.TRIAL_COUNT.S, 3);
  const three = [pushups, reading, stretch];
  const c = plain(Gates.buildTrials("C", three)).map(t => t.name);
  assert.deepEqual(c, ["Reading", "Push-ups"], "the two with the most effort, reading first");
  const s = plain(Gates.buildTrials("S", three)).map(t => t.name);
  assert.deepEqual(s, ["Reading", "Push-ups", "Stretch"]);
});

test("when fewer quests qualify than the rank wants, use what there is", () => {
  const Gates = load();
  const t = plain(Gates.buildTrials("A", [pushups]));
  assert.equal(t.length, 1);
  assert.equal(t[0].name, "Push-ups");
});

test("logging a trial stores its value on the trial, and only that", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [pushups]);
  const res = Gates.logTrial(0, 40);
  assert.equal(res.loot, null, "not done yet, so no loot");
  assert.equal(res.trial.value, 40);
  assert.equal(Gates.state.active.trials[0].value, 40);
  assert.equal(Gates.state.damage.raikan, undefined, "the boss takes no damage until the Gate ends");
});

test("every trial done before the time runs out clears the Gate, with gold", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [pushups]);
  const { loot } = Gates.logTrial(0, 90);
  assert.equal(loot.cleared, true);
  assert.ok(loot.gold > 0, `gold ${loot.gold}`);
  assert.equal(loot.damage, 18, "the rank's minutes, capped at a quarter of Raikan's 75 HP for the day (docs/15 T06)");
  assert.equal(Gates.state.active, null);
  assert.equal(Gates.state.clears, 1);
});

test("a checklist clears when every item reaches its trial target", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [chores]);
  assert.equal(Gates.logTrial(0, [30, 59]).loot, null, "the second item is one short");
  assert.equal(Gates.logTrial(0, [30, 60]).loot.cleared, true);
});

test("the timer running out first ends the Gate unfinished: no gold, a retreat, half the damage", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [pushups]);
  Gates.logTrial(0, 45);                        // half of the 90 reps
  startedAgo(Gates, 25.01);                     // the 25-minute box is over
  const loot = Gates.tick();
  assert.equal(loot.cleared, false);
  assert.equal(loot.timedOut, true);
  assert.equal(loot.gold, 0);
  assert.equal(Gates.state.retreats, 1);
  assert.equal(loot.damage, 13, "half of 25 minutes, rounded");
});

test("a retreat keeps the damage the trials earned", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [pushups]);
  Gates.logTrial(0, 45);
  const loot = Gates.retreat();
  assert.equal(loot.cleared, false);
  assert.equal(loot.damage, 13);
  assert.equal(Gates.state.damage.raikan, 13);
});

test("a focus-only Gate that runs its full time clears at half strength", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [meds]);
  startedAgo(Gates, 20.5);                       // the 20-minute "Still here?" (T05) is answered in time
  assert.equal(Gates.checkIn(), true);
  startedAgo(Gates, 25.01);
  const loot = Gates.tick();
  assert.equal(loot.cleared, true, "the focus trial fills with the clock");
  assert.equal(loot.damage, 13, "half of the 25-minute rank");
  assert.ok(loot.gold > 0);
});

/* ---------- T05: Gate hours, the daily cap, Dungeon Keys, check-ins ---------- */

// A local time on game day 2026-11-28 (or on `day`). Times before 04:00 belong to the day before, as in the game.
const at = (h, m = 0, day = 28) => new Date(2026, 10, day, h, m);

test("Gate hours: no Gate can be entered at 02:30, and the window is 06:00 to 23:00 by default", () => {
  const Gates = load();
  assert.deepEqual(plain(Gates.state.hours), { from: "06:00", to: "23:00" });
  assert.deepEqual(plain(Gates.canEnter(at(2, 30))), { ok: false, reason: "hours", opens: "06:00", closes: "23:00" });
  assert.equal(Gates.canEnter(at(6, 0)).ok, true, "opens at 06:00");
  assert.equal(Gates.canEnter(at(23, 0)).ok, false, "closes at 23:00");
  assert.equal(Gates.tryEnter("instant", "E", 1, [], at(2, 30)).reason, "hours", "tryEnter refuses it too");
  assert.equal(Gates.state.active, null);
});

test("Gate hours changes take effect tomorrow, not on the spot", () => {
  const Gates = load();
  Gates.setHours("07:00", "22:00", at(12));
  assert.deepEqual(plain(Gates.state.hours), { from: "06:00", to: "23:00" }, "unchanged today");
  assert.equal(Gates.canEnter(at(6, 30)).ok, true, "still open at 06:30 today");
  assert.equal(Gates.canEnter(at(6, 30, 29)).ok, false, "tomorrow it opens at 07:00");
  assert.equal(Gates.canEnter(at(7, 0, 29)).ok, true);
});

test("Gate hours may run past midnight, and bad times are refused", () => {
  const Gates = load();
  assert.equal(Gates.setHours("25:00", "04:00", at(12)), null);
  assert.equal(Gates.setHours("06:00", "06:00", at(12)), null);
  Gates.setHours("22:00", "04:00", at(12));
  assert.equal(Gates.canEnter(at(23, 30, 29)).ok, true, "tomorrow, 23:30 is inside 22:00 to 04:00");
  assert.equal(Gates.canEnter(at(12, 0, 29)).ok, false, "tomorrow, noon is not");
});

test("at most 3 Gates are entered per game day, retreating doesn't reset it, and a Dungeon Key adds one", () => {
  const Gates = load(), noon = at(12);
  assert.equal(Gates.tryEnter("instant", "E", 1, [], noon).ok, true, "entry 1");
  Gates.retreat();                                              // a retreat keeps its entry
  assert.equal(Gates.tryEnter("instant", "E", 1, [], noon).ok, true, "entry 2");
  assert.equal(Gates.tryEnter("instant", "E", 1, [], noon).ok, true, "entry 3");
  assert.deepEqual(plain(Gates.tryEnter("instant", "E", 1, [], noon)), { ok: false, reason: "cap" }, "the fourth is refused");
  assert.equal(Gates.entriesLeft(noon), 0);
  assert.equal(Gates.useDungeonKey(noon), true, "a key opens one more");
  assert.equal(Gates.tryEnter("instant", "E", 1, [], noon).ok, true, "the fourth, with the key");
  assert.deepEqual(plain(Gates.tryEnter("instant", "E", 1, [], noon)), { ok: false, reason: "cap" }, "no fifth");
  assert.equal(Gates.useDungeonKey(noon), false, "one key per game day");
  assert.equal(Gates.tryEnter("instant", "E", 1, [], at(12, 0, 29)).ok, true, "the next game day starts fresh");
});

test("a focus Gate asks Still here? every 20 minutes, and an answer in time counts its block", () => {
  const Gates = load();
  Gates.enter("instant", "C", 1, []);                           // 45 minutes: check-ins at 20 and 40
  assert.deepEqual(plain(Gates.state.active.checkins), [{ due: 20, done: false }, { due: 40, done: false }]);
  startedAgo(Gates, 22);
  assert.equal(Gates.checkinState().status, "open");
  assert.equal(Gates.checkIn(), true);
  assert.equal(Gates.trialState(0).value, 22, "answered: the first 20 minutes count");
});

test("a Still here? not answered within 5 minutes voids its 20-minute block", () => {
  const Gates = load();
  Gates.enter("instant", "C", 1, []);
  startedAgo(Gates, 22);
  assert.equal(Gates.trialState(0).value, 2, "unanswered: the first block doesn't count");
  startedAgo(Gates, 26);                                        // 5 minutes after the check-in fell due
  assert.equal(Gates.checkIn(), false, "too late to answer");
  assert.equal(Gates.trialState(0).value, 6);
  assert.equal(Gates.checkinState().missed, 1);
});

test("a Gate entered at 22:50 still finishes after Gate hours end", () => {
  const Gates = load();
  assert.equal(Gates.tryEnter("instant", "D", 1, [pushups], at(22, 50)).ok, true);
  assert.equal(Gates.canEnter(at(23, 15)).reason, "hours", "no new Gate after 23:00");
  startedAgo(Gates, 15);                                        // now 23:05: the Gate keeps running
  assert.ok(Gates.remainingMs() > 0);
  assert.equal(Gates.tick(), null, "not cut off");
  startedAgo(Gates, 24);                                        // 23:14
  const res = Gates.logTrial(0, 90);                            // the push-ups are done
  assert.equal(res.loot.cleared, true, "finishes normally at 23:15");
  assert.equal(Gates.state.active, null);
});

test("an old save with an active Gate and no trials loads and finishes without throwing", () => {
  const old = { active: { type: "instant", rank: "D", start: Date.now() - 26 * MIN, min: 25, speed: 1, encounters: 0, credited: 25, dmg0: 0 } };
  const Gates = load(old);
  assert.ok(Gates.state.active, "the Gate is still active");
  assert.equal(plain(Gates.state.active.trials)[0].kind, "focus");
  const loot = Gates.tick();                    // the old timer is up: it finishes
  assert.equal(loot.cleared, true);
  assert.equal(Gates.state.active, null);
});

test("an old save can be retreated from, and gets a boss if it had none", () => {
  const old = { active: { type: "instant", rank: "D", start: Date.now() - 5 * MIN, min: 25 } };
  const Gates = load(old);
  const loot = Gates.retreat();
  assert.equal(loot.cleared, false);
  assert.equal(loot.boss, "raikan");
  assert.equal(loot.damage, 3, "five of 25 minutes is a fifth: 2.5 at half strength, rounded");
});

/* ---------- T04b: Gate rewards always arrive, and say what they are ---------- */

test("every rank's clear pays its Mana from the table: E 3, D 5, C 8, B 10, A 15, S 20", () => {
  const Gates = load();
  const table = { E: 3, D: 5, C: 8, B: 10, A: 15, S: 20 };
  assert.deepEqual(plain(Gates.RANK_MANA), table);
  for (const rank of Object.keys(table)) {
    Gates.enter("instant", rank, 1, [pushups]);
    const { loot } = Gates.logTrial(0, 90);
    assert.equal(loot.cleared, true, `${rank} clears`);
    assert.equal(loot.mana, table[rank], `${rank} pays ${table[rank]}`);
  }
  assert.equal(Gates.state.mana, 32 + 3 + 5 + 8 + 10 + 15 + 20, "each clear is banked");
});

test("an E-rank clear pays 3 Mana, the short Gate that used to pay nothing", () => {
  const Gates = load();
  Gates.enter("instant", "E", 1, [pushups]);
  const { loot } = Gates.logTrial(0, 90);
  assert.equal(loot.mana, 3);
});

test("a retreat at half completion pays half the rank's Mana", () => {
  const Gates = load();
  Gates.enter("instant", "C", 1, [pushups]);       // one trial, 45 of 90 done
  Gates.logTrial(0, 45);
  const loot = Gates.retreat();
  assert.equal(loot.cleared, false);
  assert.equal(loot.mana, 4, "half of C's 8");
  assert.equal(Gates.state.mana, 32 + 4);
});

test("a Gate whose time ran out while the app was closed pays once, on the next load", () => {
  const Gates = load();
  Gates.enter("instant", "E", 1, [pushups]);
  Gates.logTrial(0, 45);                           // half done
  startedAgo(Gates, 16);                           // the 15-minute box ended while the app was closed
  // The app comes back: the save is read from the device, as settleGate does on start-up.
  const back = load(JSON.parse(JSON.stringify(Gates.state)));
  assert.ok(back.remainingMs() <= 0, "the time box is over");
  const loot = back.tick();
  assert.equal(loot.timedOut, true);
  assert.equal(loot.mana, 2, "half of E's 3, rounded");
  assert.equal(back.tick(), null, "a second settle finds no Gate");
  assert.equal(back.state.mana, 32 + 2);
  // Another start, or another page open, reads the same save: still nothing to pay.
  const again = load(JSON.parse(JSON.stringify(back.state)));
  assert.equal(again.tick(), null);
  assert.equal(again.state.mana, 34, "never paid twice");
});

/* ---------- T06: progression. Ranks, bosses and shadows come with the level; a boss loses a share per day; Gates give XP ---------- */

test("ranks open by level: E at 1, D at 3, C at 6, B at 10, A at 15, S at 20", () => {
  const Gates = load();
  assert.deepEqual(["E", "D", "C", "B", "A", "S"].map(r => Gates.RANKS[r].level), [1, 3, 6, 10, 15, 20]);
  assert.equal(Gates.rankOpen("D", 2), false, "Level 2 can't open D");
  assert.equal(Gates.rankOpen("D", 3), true);
  assert.equal(Gates.rankOpen("S", 19), false);
  assert.equal(Gates.topRankOpen(1), "E");
  assert.equal(Gates.topRankOpen(6), "C");
  assert.equal(Gates.topRankOpen(25), "S");
});

test("a rank above the level can't be entered, and says which level it needs", () => {
  const Gates = load(undefined, { level: 2, awards: [] });
  const r = Gates.tryEnter("instant", "D", 1, [], new Date(2026, 10, 28, 12, 0));
  assert.equal(r.ok, false);
  assert.equal(r.reason, "level");
  assert.equal(r.need, 3);
  assert.equal(Gates.state.active, null);
});

test("bosses open by level: at level 1 only Raikan, and a locked boss is named as next", () => {
  const Gates = load(undefined, { level: 1, awards: [] });
  assert.equal(Gates.nextBoss().id, "raikan");
  assert.equal(Gates.bossAhead().id, "cerberus");
  assert.equal(Gates.bossAhead().level, 4);
  assert.equal(Gates.cast("igris").level, 8);
  assert.equal(Gates.cast("baran").level, 22);
});

test("nextBoss skips bosses above the level: at 6, Kasaka is next once Raikan and Cerberus fall", () => {
  const Gates = load(undefined, { level: 6, awards: [] });
  Gates.state.defeated.push("raikan", "cerberus");
  assert.equal(Gates.nextBoss().id, "rasaka", "Igris (8) and Baruka (11) are above level 6");
  assert.equal(Gates.bossOpen(), true);
});

test("with no boss open, a Gate deals no damage but still pays Mana, gold and XP", () => {
  const awards = [];
  const Gates = load(undefined, { level: 1, awards });
  Gates.state.defeated.push("raikan");                // Raikan is down; Cerberus needs Level 4
  assert.equal(Gates.bossOpen(), false);
  assert.equal(Gates.nextBoss().id, "cerberus", "the locked boss is shown as next");
  Gates.enter("instant", "E", 1, [pushups]);
  const { loot } = Gates.logTrial(0, 90);
  assert.equal(loot.cleared, true);
  assert.equal(loot.damage, 0);
  assert.equal(Gates.state.damage.cerberus || 0, 0);
  assert.ok(loot.mana > 0 && loot.gold > 0);
  assert.deepEqual(awards, [{ xp: 10, src: "gate" }], "an E-rank clear still gives its 10 XP");
});

test("a boss loses at most a quarter of its HP per game day, across every Gate that day", () => {
  const Gates = load(undefined, { level: 20, awards: [] });
  const day1 = new Date(2026, 10, 28, 10, 0), day2 = new Date(2026, 10, 29, 10, 0);
  const clearAt = (rank, when) => {
    const r = Gates.tryEnter("instant", rank, 1, [pushups], when); assert.equal(r.ok, true);
    Gates.state.active.start = when.getTime();          // the Gate was entered at that time
    return Gates.logTrial(0, 90).loot;
  };
  // Raikan has 75 HP: 25% is 18 a day, however many Gates are cleared.
  assert.equal(clearAt("S", day1).damage, 18, "the first S Gate hits the day's cap");
  assert.equal(clearAt("S", day1).damage, 0, "the second gets nothing more that day");
  assert.equal(Gates.state.damage.raikan, 18);
  assert.equal(clearAt("S", day2).damage, 18, "the next game day opens a new 18");
  assert.equal(Gates.state.damage.raikan, 36);
});

test("a shadow needs its level as well as its condition, and once earned it stays", () => {
  const awards = [];
  const Gates = load(undefined, { level: 1, awards });
  const soldier = Gates.cast("l-soldier");
  assert.equal(soldier.level, 2);
  Gates.state.clears = 1;                                     // the condition is met, but the level isn't
  assert.equal(Gates.shadowEarned(soldier), false);
  Gates.state.clears = 1;
  const Gates2 = load({ clears: 1, cards: [] }, { level: 2, awards });
  assert.equal(Gates2.shadowEarned(Gates2.cast("l-soldier")), true, "at Level 2 with a clear, the Soldier is earned");
  const Gates3 = load({ clears: 1, cards: ["l-soldier"] }, { level: 1, awards });
  assert.equal(Gates3.shadowEarned(Gates3.cast("l-soldier")), true, "a card already earned is not taken back below its level");
});

test("a save from before levels keeps every shadow whose condition it already met", () => {
  const Gates = load({ clears: 5, defeated: ["raikan"] }, { level: 1, awards: [] });
  assert.equal(Gates.shadowEarned(Gates.cast("m-orc")), true, "five clears earned the High Orc before the level rule");
  assert.equal(Gates.shadowEarned(Gates.cast("m-knight")), true, "a defeated boss earned the Knight");
  assert.equal(Gates.shadowEarned(Gates.cast("s-igris")), false, "Igris is not defeated");
});

test("a cleared Gate gives XP by rank: E 10 up to S 60; a retreat gives none", () => {
  const awards = [];
  const Gates = load(undefined, { level: 20, awards });
  for (const r of ["E", "D", "C", "B", "A", "S"]) {
    Gates.enter("instant", r, 1, [pushups]);
    Gates.logTrial(0, 90);
  }
  assert.deepEqual(awards.map(a => a.xp), [10, 20, 30, 40, 50, 60]);
  assert.ok(awards.every(a => a.src === "gate"));
  Gates.enter("instant", "S", 1, [pushups]);
  Gates.logTrial(0, 30);
  Gates.retreat();
  assert.equal(awards.length, 6, "the retreat gave no XP");
});

/* ---------- the Shop (docs/15 T07): gold buys convenience and looks, never progress ---------- */
const withGold = (gold, extra = {}) => ({ gold, ...extra });
const noon2 = at(12);

test("buying with too little gold says so, and changes neither the gold nor the inventory", () => {
  const Gates = load(withGold(59));
  const before = plain(Gates.state);
  assert.deepEqual(plain(Gates.buy("key", 1, noon2)), { ok: false, reason: "gold" });
  assert.equal(Gates.state.gold, 59);
  assert.deepEqual(plain(Gates.state), before, "nothing else moved");
});

test("gold never goes below 0: a purchase of exactly your gold empties the purse", () => {
  const Gates = load(withGold(60));
  assert.equal(Gates.buy("key", 1, noon2).ok, true);
  assert.equal(Gates.state.gold, 0);
  assert.equal(Gates.state.inv.key, 1);
});

test("one Dungeon Key per game day: a second on the same day is refused, the next day is fine", () => {
  const Gates = load(withGold(500));
  assert.equal(Gates.buy("key", 1, noon2).ok, true, "the first");
  assert.deepEqual(plain(Gates.buy("key", 1, at(15))), { ok: false, reason: "limit" }, "the second, same day");
  assert.equal(Gates.state.gold, 440, "the refused one cost nothing");
  assert.equal(Gates.buy("key", 1, at(12, 0, 29)).ok, true, "the next game day");
  assert.equal(Gates.state.inv.key, 2);
});

test("a Dungeon Key is used past the daily cap, once a day, and only from the bag", () => {
  const Gates = load(withGold(200));
  assert.deepEqual(plain(Gates.useKey(noon2)), { ok: false, reason: "none" }, "no key in the bag");
  Gates.buy("key", 1, noon2);
  assert.deepEqual(plain(Gates.useKey(noon2)), { ok: false, reason: "not-needed" }, "the cap is not reached yet: keep the key");
  for (let i = 0; i < 3; i++) assert.equal(Gates.tryEnter("instant", "E", 1, [], noon2).ok, true);
  assert.deepEqual(plain(Gates.useKey(noon2)), { ok: true }, "the cap is reached: the key opens one more");
  assert.equal(Gates.state.inv.key, 0, "the key is spent");
  assert.equal(Gates.tryEnter("instant", "E", 1, [], noon2).ok, true, "the fourth Gate");
  assert.deepEqual(plain(Gates.useKey(noon2)), { ok: false, reason: "none" }, "no second key");
});

test("the card frames come in order, and Monarch needs Gold and Level 20", () => {
  const Gates = load(withGold(5000));
  assert.deepEqual(plain(Gates.buy("frame-gold", 20, noon2)), { ok: false, reason: "locked" }, "Gold needs Iron first");
  assert.equal(Gates.buy("frame-iron", 1, noon2).ok, true);
  assert.equal(Gates.buy("frame-gold", 1, noon2).ok, true, "Gold after Iron");
  assert.deepEqual(plain(Gates.buy("frame-monarch", 12, noon2)), { ok: false, reason: "locked" }, "Monarch at Level 12 is locked");
  assert.equal(Gates.buy("frame-monarch", 20, noon2).ok, true, "Monarch at Level 20");
  assert.equal(Gates.buy("frame-iron", 20, noon2).reason, "limit", "a frame is bought once");
  assert.deepEqual(plain(Gates.state.owned), ["frame-iron", "frame-gold", "frame-monarch"]);
});

test("a title plate needs a title you have earned from a boss drop, and is bought once", () => {
  const Gates = load(withGold(1000));
  assert.deepEqual(plain(Gates.buy("title:Wolf Slayer", 1, noon2)), { ok: false, reason: "locked" }, "not earned yet");
  Gates.claim("raikan");
  assert.deepEqual(plain(Gates.titlesEarned()), ["Wolf Slayer"]);
  assert.equal(Gates.buy("title:Wolf Slayer", 1, noon2).price, 200);
  assert.equal(Gates.buy("title:Wolf Slayer", 1, noon2).reason, "limit");
});

test("the Undo snackbar refunds a purchase exactly: gold and inventory are as they were", () => {
  const Gates = load(withGold(500));
  Gates.buy("frame-iron", 1, noon2);
  const before = plain(Gates.state);
  assert.equal(Gates.buy("key", 1, noon2).ok, true);
  assert.deepEqual(plain(Gates.unbuy("key", noon2)), { ok: true, price: 60 });
  assert.deepEqual(plain(Gates.state), before, "the key, its day and the 60 gold are all back");
  assert.equal(Gates.buy("key", 1, noon2).ok, true, "and the day's key can be bought again");
});

test("a purchase that has been used can't be undone", () => {
  const Gates = load(withGold(200));
  Gates.buy("key", 1, noon2);
  for (let i = 0; i < 3; i++) Gates.tryEnter("instant", "E", 1, [], noon2);
  Gates.useKey(noon2);
  assert.deepEqual(plain(Gates.unbuy("key", noon2)), { ok: false, reason: "used" }, "the key was used, so it stays spent");
  assert.equal(Gates.state.gold, 140);
});

test("a Rune Stone swaps one trial for another Daily Quest, once per Gate, and is spent when the Gate starts", () => {
  const Gates = load(withGold(100));
  Gates.buy("rune", 1, noon2);
  const sources = [pushups, reading, stretch];          // C rank: 2 trials, the two best by effort are reading (30) and pushups (10)
  const plan = Gates.buildTrials("C", sources);
  assert.deepEqual(plan.map(t => t.name), ["Reading", "Push-ups"]);
  assert.deepEqual(plain(Gates.useRune(0, "st", sources, "C")), { ok: true }, "swap trial 1 for Stretch");
  assert.equal(Gates.state.inv.rune, 0);
  assert.deepEqual(plain(Gates.useRune(1, "st", sources, "C")), { ok: false, reason: "limit" }, "one swap per Gate");
  const swapped = Gates.buildTrials("C", sources, Gates.pendingSwap("C"));
  assert.deepEqual(swapped.map(t => t.name), ["Stretch", "Push-ups"], "the first trial is now Stretch");
  Gates.enter("instant", "C", 1, sources);
  assert.equal(Gates.state.swap, null, "the swap is spent once the Gate starts");
  assert.deepEqual(Gates.state.active.trials.map(t => t.name), ["Stretch", "Push-ups"]);
});

test("a Rune Stone swap that is cancelled gives the stone back; a swap needs a quest that isn't already a trial", () => {
  const Gates = load(withGold(100));
  Gates.buy("rune", 1, noon2);
  const sources = [pushups, reading, stretch];
  assert.deepEqual(plain(Gates.useRune(0, "pu", sources, "C")), { ok: false, reason: "invalid" }, "already a trial");
  assert.deepEqual(plain(Gates.useRune(0, "st", sources, "C")), { ok: true });
  assert.equal(Gates.cancelSwap(), true);
  assert.equal(Gates.state.inv.rune, 1, "the stone is back");
  assert.equal(Gates.state.swap, null);
  assert.equal(Gates.cancelSwap(), false, "nothing to cancel the second time");
  assert.deepEqual(plain(Gates.useRune(0, "pu", sources, "C")), { ok: false, reason: "invalid" }, "with the stone back, the rule still holds");
  assert.deepEqual(plain(Gates.useRune(0, "st", sources, "C")), { ok: true }, "and the stone can be used again");
  assert.equal(Gates.state.inv.rune, 0);
});

test("equipping: only what you own goes on its slot, and taking it off leaves the rest", () => {
  const Gates = load(withGold(1000));
  Gates.buy("frame-iron", 1, noon2);
  Gates.buy("portal-rose", 1, noon2);
  assert.equal(Gates.equip("frame", "frame-gold"), false, "not owned");
  assert.equal(Gates.equip("frame", "portal-rose"), false, "wrong slot");
  assert.equal(Gates.equip("frame", "frame-iron"), true);
  assert.equal(Gates.equip("portal", "portal-rose"), true);
  assert.deepEqual(plain(Gates.state.equipped), { frame: "frame-iron", title: null, portal: "portal-rose" });
  assert.equal(Gates.equip("frame", null), true);
  assert.equal(Gates.state.equipped.frame, null);
});

test("an old save with no shop fields loads with an empty bag, no cosmetics and nothing worn", () => {
  const Gates = load({ clears: 2, gold: 75, defeated: [] });
  assert.equal(Gates.state.gold, 75, "the gold stays");
  assert.deepEqual(plain(Gates.state.inv), { key: 0, rune: 0 });
  assert.deepEqual(plain(Gates.state.owned), []);
  assert.deepEqual(plain(Gates.state.equipped), { frame: null, title: null, portal: null });
  assert.equal(Gates.buy("key", 1, noon2).ok, true, "and the shop works from it");
});

test("the Shop never sells progress: no XP, level, shadow, boss or penalty item exists", () => {
  const Gates = load(withGold(10000));
  const ids = ["key", "rune", "frame-iron", "frame-gold", "frame-monarch", "portal-cyan", "portal-gold", "portal-green", "portal-rose", "portal-ivory", "title:Wolf Slayer"];
  for (const id of ids) assert.ok(Gates.catalog(id), `${id} is a shop item`);
  assert.equal(Gates.catalog("xp"), null);
  assert.equal(Gates.catalog("shadow:igris"), null);
  assert.equal(Gates.catalog("boss:raikan"), null);
  assert.equal(Gates.catalog("penalty"), null);
  assert.deepEqual(plain(Gates.buy("xp")), { ok: false, reason: "unknown" });
});
