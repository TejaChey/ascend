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
    ...(engine ? { Engine: { levelInfo: () => ({ level: engine.level }), awardBonus: (xp, src) => { engine.awards.push({ xp, src }); return []; }, state: { days: engine.days || Object.fromEntries(Array.from({ length: 160 }, (_, i) => [`d${i}`, { cleared: true }])) } } } : {}),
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

/* ---------- T04: Gate trials (your Daily Quests, tripled). The fixtures use short efforts so a full 3x fits every time box;
   the time-box rule itself is tested at the end of this file. ---------- */

const MIN = 60000;
// Move the clock: a Gate that started `minutes` ago (the sandbox reads Date.now() at each call).
const startedAgo = (Gates, minutes) => { Gates.state.active.start = Date.now() - minutes * MIN; };
const pushups = { id: "pu", name: "Push-ups", type: "count", target: 30, unit: "reps", effortMinutes: 3 };
const reading = { id: "rd", name: "Reading", type: "duration", target: 20, unit: "min", effortMinutes: 4 };
const stretch = { id: "st", name: "Stretch", type: "quantity", target: 5, unit: "x", effortMinutes: 1 };
const meds = { id: "md", name: "Medication", type: "boolean", target: 1, effortMinutes: 5 };
const chores = { id: "ch", name: "Chores", type: "checklist", effortMinutes: 2,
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

test("the timer running out first ends the Gate unfinished: no gold, a retreat, damage for the minutes held", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [pushups]);
  Gates.logTrial(0, 45);                        // half of the 90 reps: the trials don't change the damage
  startedAgo(Gates, 20.5); assert.equal(Gates.checkIn(), true);   // the 20-minute Still here? is answered
  startedAgo(Gates, 25.01);                     // the 25-minute box is over
  const loot = Gates.tick();
  assert.equal(loot.cleared, false);
  assert.equal(loot.timedOut, true);
  assert.equal(loot.gold, 0);
  assert.equal(Gates.state.retreats, 1);
  assert.equal(loot.held, 25, "all 25 minutes were held");
  assert.equal(loot.damage, 18, "cut to Raikan's daily share (a quarter of 75)");
});

test("a retreat keeps the damage for the minutes held so far", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [pushups]);
  Gates.logTrial(0, 45);
  startedAgo(Gates, 13.2);
  const loot = Gates.retreat();
  assert.equal(loot.cleared, false);
  assert.equal(loot.damage, 13, "13 whole minutes");
  assert.equal(Gates.state.damage.raikan, 13);
});

test("a focus-only Gate that runs its full time clears at full strength, like any other", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [meds]);
  startedAgo(Gates, 20.5);                       // the 20-minute "Still here?" (T05) is answered in time
  assert.equal(Gates.checkIn(), true);
  startedAgo(Gates, 25.01);
  const loot = Gates.tick();
  assert.equal(loot.cleared, true, "the focus trial fills with the clock");
  assert.equal(loot.held, 25, "the whole 25 minutes: no half strength any more");
  assert.equal(loot.damage, 18, "then Raikan's daily share");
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
  assert.equal(loot.damage, 5, "five minutes held");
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
  const Gates = load(withGold(599));
  const before = plain(Gates.state);
  assert.deepEqual(plain(Gates.buy("key", 1, noon2)), { ok: false, reason: "gold" });
  assert.equal(Gates.state.gold, 599);
  assert.deepEqual(plain(Gates.state), before, "nothing else moved");
});

test("gold never goes below 0: a purchase of exactly your gold empties the purse", () => {
  const Gates = load(withGold(600));
  assert.equal(Gates.buy("key", 1, noon2).ok, true);
  assert.equal(Gates.state.gold, 0);
  assert.equal(Gates.state.inv.key, 1);
});

test("one Dungeon Key per game day: a second on the same day is refused, the next day is fine", () => {
  const Gates = load(withGold(5000));
  assert.equal(Gates.buy("key", 1, noon2).ok, true, "the first");
  assert.deepEqual(plain(Gates.buy("key", 1, at(15))), { ok: false, reason: "limit" }, "the second, same day");
  assert.equal(Gates.state.gold, 4400, "the refused one cost nothing");
  assert.equal(Gates.buy("key", 1, at(12, 0, 29)).ok, true, "the next game day");
  assert.equal(Gates.state.inv.key, 2);
});

test("a Dungeon Key is used past the daily cap, once a day, and only from the bag", () => {
  const Gates = load(withGold(600));
  assert.deepEqual(plain(Gates.useKey(noon2)), { ok: false, reason: "none" }, "no key in the bag");
  Gates.buy("key", 1, noon2);
  assert.deepEqual(plain(Gates.useKey(noon2)), { ok: false, reason: "not-needed" }, "the cap is not reached yet: keep the key");
  for (let i = 0; i < 3; i++) assert.equal(Gates.tryEnter("instant", "E", 1, [], noon2).ok, true);
  assert.deepEqual(plain(Gates.useKey(noon2)), { ok: true }, "the cap is reached: the key opens one more");
  assert.equal(Gates.state.inv.key, 0, "the key is spent");
  assert.equal(Gates.tryEnter("instant", "E", 1, [], noon2).ok, true, "the fourth Gate");
  assert.deepEqual(plain(Gates.useKey(noon2)), { ok: false, reason: "none" }, "no second key");
});

test("a sigil can only be forged once your best streak reaches it, and is bought once", () => {
  const Gates = load(withGold(10000));
  let streak = { current: 9, best: 12 };
  Gates.setStreak(() => streak);
  assert.equal(Gates.buy("frame-iron", 1, noon2).ok, true, "Iron at a 7-day best");
  assert.deepEqual(plain(Gates.buy("frame-gold", 1, noon2)), { ok: false, reason: "locked" }, "Gold needs a 30-day best");
  streak = { current: 2, best: 31 };
  assert.equal(Gates.buy("frame-gold", 1, noon2).ok, true, "Gold once the best streak reached 30, even after a break");
  assert.deepEqual(plain(Gates.buy("frame-monarch", 99, noon2)), { ok: false, reason: "locked" }, "Monarch needs a 100-day best, whatever the level");
  assert.equal(Gates.buy("frame-iron", 1, noon2).reason, "limit", "a sigil is bought once");
  assert.deepEqual(plain(Gates.state.owned), ["frame-iron", "frame-gold"]);
});

test("a sigil is whole only while the current streak is at its length, and cracks below it", () => {
  const Gates = load();
  let streak = { current: 7, best: 40 };
  Gates.setStreak(() => streak);
  assert.equal(Gates.sigilLive("frame-iron"), true);
  assert.equal(Gates.sigilLive("frame-gold"), false, "a 7-day streak doesn't hold the Gold sigil");
  streak = { current: 3, best: 40 };
  assert.equal(Gates.sigilLive("frame-iron"), false, "the streak broke: cracked");
  assert.equal(Gates.sigilLive(null), false);
});

test("Gate colours bought before are refunded in full and taken off", () => {
  const Gates = load({ gold: 10, owned: ["frame-iron", "portal-rose", "portal-cyan"], equipped: { frame: "frame-iron", title: null, portal: "portal-rose", weapon: null } });
  assert.equal(Gates.state.gold, 210, "two colours at 100 each come back");
  assert.deepEqual(plain(Gates.state.owned), ["frame-iron"]);
  assert.equal(Gates.state.equipped.portal, null);
  assert.equal(Gates.catalog("portal-rose"), null, "no longer sold");
});

/* The weekly pledge (a Monday 04:00 week). 2026-11-23 is a Monday; noon dates are local. */
const wk = (d, h = 12) => new Date(`${d}T${String(h).padStart(2, "0")}:00:00`);
function loadWithDays(saved, days){ return load(saved, { level: 5, awards: [], days }); }

test("a pledge stakes gold on every day left this week, or all but one", () => {
  const Gates = load(withGold(1000));
  assert.deepEqual(plain(Gates.pledgeOptions(wk("2026-11-23"))), [{ target: 7, days: 7, stake: 210 }, { target: 6, days: 7, stake: 180 }]);
  assert.deepEqual(plain(Gates.pledgeOptions(wk("2026-11-28"))), [{ target: 2, days: 2, stake: 60 }], "Saturday: only every day left");
  assert.deepEqual(plain(Gates.pledgeOptions(wk("2026-11-29"))), [], "Sunday: too late");
  assert.deepEqual(plain(Gates.makePledge(6, wk("2026-11-23"))), { ok: true, stake: 180 });
  assert.equal(Gates.state.gold, 820);
  assert.deepEqual(plain(Gates.makePledge(7, wk("2026-11-24"))), { ok: false, reason: "limit" }, "one pledge a week");
});


test("a title plate needs a title you have earned from a boss drop, and is bought once", () => {
  const Gates = load(withGold(5000));
  assert.deepEqual(plain(Gates.buy("title:Wolf Slayer", 1, noon2)), { ok: false, reason: "locked" }, "not earned yet");
  Gates.claim("raikan");
  assert.deepEqual(plain(Gates.titlesEarned()), ["Wolf Slayer"]);
  assert.equal(Gates.buy("title:Wolf Slayer", 1, noon2).price, 2000);
  assert.equal(Gates.buy("title:Wolf Slayer", 1, noon2).reason, "limit");
});

test("the Undo snackbar refunds a purchase exactly: gold and inventory are as they were", () => {
  const Gates = load(withGold(5000));
  Gates.buy("frame-iron", 1, noon2);
  const before = plain(Gates.state);
  assert.equal(Gates.buy("key", 1, noon2).ok, true);
  assert.deepEqual(plain(Gates.unbuy("key", noon2)), { ok: true, price: 600 });
  assert.deepEqual(plain(Gates.state), before, "the key, its day and the 600 gold are all back");
  assert.equal(Gates.buy("key", 1, noon2).ok, true, "and the day's key can be bought again");
});

test("a purchase that has been used can't be undone", () => {
  const Gates = load(withGold(800));
  Gates.buy("key", 1, noon2);
  for (let i = 0; i < 3; i++) Gates.tryEnter("instant", "E", 1, [], noon2);
  Gates.useKey(noon2);
  assert.deepEqual(plain(Gates.unbuy("key", noon2)), { ok: false, reason: "used" }, "the key was used, so it stays spent");
  assert.equal(Gates.state.gold, 200);
});

test("a Rune Stone swaps one trial for another Daily Quest, once per Gate, and is spent when the Gate starts", () => {
  const Gates = load(withGold(300));
  Gates.buy("rune", 1, noon2);
  const sources = [pushups, reading, stretch];          // C rank: 2 trials, the two best by effort are reading (4) and push-ups (3)
  const plan = Gates.buildTrials("C", sources);
  assert.deepEqual(plain(plan.map(t => t.name)), ["Reading", "Push-ups"]);
  assert.deepEqual(plain(Gates.useRune(0, "st", sources, "C")), { ok: true }, "swap trial 1 for Stretch");
  assert.equal(Gates.state.inv.rune, 0);
  assert.deepEqual(plain(Gates.useRune(1, "st", sources, "C")), { ok: false, reason: "limit" }, "one swap per Gate");
  const swapped = Gates.buildTrials("C", sources, Gates.pendingSwap("C"));
  assert.deepEqual(plain(swapped.map(t => t.name)), ["Stretch", "Push-ups"], "the first trial is now Stretch");
  Gates.enter("instant", "C", 1, sources);
  assert.equal(Gates.state.swap, null, "the swap is spent once the Gate starts");
  assert.deepEqual(plain(Gates.state.active.trials.map(t => t.name)), ["Stretch", "Push-ups"]);
});

test("a Rune Stone swap that is cancelled gives the stone back; a swap needs a quest that isn't already a trial", () => {
  const Gates = load(withGold(300));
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
  const Gates = load(withGold(2000));
  Gates.buy("frame-iron", 1, noon2);
  assert.equal(Gates.equip("frame", "frame-gold"), false, "not owned");
  assert.equal(Gates.equip("frame", "frame-iron"), true);
  assert.deepEqual(plain(Gates.state.equipped), { frame: "frame-iron", title: null, portal: null, weapon: null, background: null });
  assert.equal(Gates.equip("frame", null), true);
  assert.equal(Gates.state.equipped.frame, null);
});

test("an old save with no shop fields loads with an empty bag, no cosmetics and nothing worn", () => {
  const Gates = load({ clears: 2, gold: 75, defeated: [] });
  assert.equal(Gates.state.gold, 75, "the gold stays");
  assert.deepEqual(plain(Gates.state.inv), Object.fromEntries(Gates.ITEMS.map(i => [i.id, 0])), "every item starts at zero");
  assert.deepEqual(plain(Gates.state.owned), []);
  assert.deepEqual(plain(Gates.state.equipped), { frame: null, title: null, portal: null, weapon: null, background: null });
  assert.deepEqual(plain(Gates.buy("key", 1, noon2)), { ok: false, reason: "gold" }, "and the shop works from it: 75 is not enough for a 600-gold key");
});

test("the Shop never sells progress: no XP, level, shadow, boss or penalty item exists", () => {
  const Gates = load(withGold(10000));
  const ids = ["key", "rune", "frame-iron", "frame-gold", "frame-monarch", "title:Wolf Slayer"];
  for (const id of ids) assert.ok(Gates.catalog(id), `${id} is a shop item`);
  assert.equal(Gates.catalog("xp"), null);
  assert.equal(Gates.catalog("shadow:igris"), null);
  assert.equal(Gates.catalog("boss:raikan"), null);
  assert.equal(Gates.catalog("penalty"), null);
  assert.deepEqual(plain(Gates.buy("xp")), { ok: false, reason: "unknown" });
});

/* ---------- items (docs/15 T08) ---------- */

// engine.js alone in a sandbox, for the streak shield, the sick day and the pot by day.
function loadEngine() {
  const store = new Map();
  const ctx = {
    console, Date, Math, JSON, Object, Array, Number, String, Set, Map, Error, Promise,
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    window: {},
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SYSTEM, "engine.js"), "utf8"), ctx);
  return vm.runInContext("Engine", ctx);
}

// A Gate that clears on its one trial: a count of 1, tripled to 3 and logged in full. Returns the loot of the clear.
const QUEST = { id: "q-push", name: "Push-ups", type: "count", target: 1, unit: "reps", effortMinutes: 3 };
function clearOne(Gates, rank = "E") {
  Gates.enter("instant", rank, 1, [QUEST]);
  const res = Gates.logTrial(0, 3);
  return res && res.loot;
}
// A stand-in for the Engine's hooks, recording each call. `awards` is the XP a Gate hands over.
const engineStub = (level = 5) => ({ level, awards: [] });
// A rng that plays back the numbers given, in order.
const seq = (...nums) => { let i = 0; return () => nums[i++]; };

test("the Healing Potion: ten clears in a row give one (after 100 cleared days); a retreat starts the count again", () => {
  const eng = engineStub();
  const Gates = load(undefined, eng);
  for (let i = 0; i < 9; i++) assert.equal(clearOne(Gates).items.length, 0, `clear ${i + 1} gives nothing yet`);
  const tenth = clearOne(Gates);
  assert.equal(tenth.items.length, 1);
  assert.equal(tenth.items[0].id, "potion-heal");
  assert.equal(Gates.state.inv["potion-heal"], 1);
  for (let i = 0; i < 9; i++) clearOne(Gates);
  Gates.enter("instant", "E", 1, [QUEST]); Gates.retreat();
  assert.equal(Gates.state.run, 0, "a retreat starts the count again");
  for (let i = 0; i < 9; i++) assert.equal(clearOne(Gates).items.length, 0, "nine clears after a retreat are not ten");
  assert.equal(Gates.state.inv["potion-heal"], 1, "still one potion: no drop after the retreat");
});

test("items never give XP: five clears pay the Gate XP each, and the potion adds none", () => {
  const eng = engineStub();
  const Gates = load(undefined, eng);
  for (let i = 0; i < 5; i++) clearOne(Gates);
  assert.equal(eng.awards.length, 5, "one XP award per cleared Gate, as before");
  assert.ok(eng.awards.every(a => a.xp === 10 && a.src === "gate"), "each is the E-rank Gate XP and nothing else");
});

test("a boss defeat drops a Rune Stone; Cerberus gives two Dungeon Keys", () => {
  const Gates = load(undefined, engineStub());
  Gates.state.damage.raikan = 75;                          // Raikan is wounded to his cap: Cerberus is the next boss
  Gates.state.damage.cerberus = 149;                       // one point to defeat him
  const loot = clearOne(Gates);
  assert.equal(loot.defeated, true);
  assert.equal(Gates.state.inv.rune, 1, "a Rune Stone for the boss");
  assert.equal(Gates.state.inv.key, 2, "two Dungeon Keys for Cerberus");
  assert.deepEqual(plain(loot.items.map(i => i.id)).sort(), ["key", "rune"]);
});

test("defeating Igris gives the Knight Killer; a second one is paid in gold, not kept", () => {
  const Gates = load(undefined, engineStub());
  assert.equal(Gates.claim("igris"), true);
  assert.equal(Gates.state.inv["knight-killer"], 1);
  assert.equal(Gates.state.inv.rune, 1, "and the Rune Stone for the boss");
  const gold = Gates.state.gold;
  const g = Gates.grant("knight-killer");
  assert.deepEqual(plain(g), { id: "knight-killer", name: "Knight Killer", n: 0, gold: 40 }, "one weapon at a time: the spare is gold");
  assert.equal(Gates.state.gold, gold + 40);
  assert.equal(Gates.state.inv["knight-killer"], 1);
});

test("Kasaka's Venom Fang comes from Kasaka, and the Orb of Avarice from Vulcan", () => {
  const Gates = load(undefined, engineStub());
  Gates.claim("rasaka");
  Gates.claim("vulcan");
  assert.equal(Gates.state.inv["venom-fang"], 1);
  assert.equal(Gates.state.inv["orb-avarice"], 1);
});

test("the worn Knight Killer adds 10% Gate damage; the Venom Fang adds 25% Mana", () => {
  const Gates = load(undefined, engineStub());
  Gates.state.damage.raikan = 75;                          // Cerberus is the boss: 15 minutes of E-rank damage
  assert.equal(clearOne(Gates).damage, 15, "without a weapon: 15 damage");
  Gates.claim("igris");
  assert.equal(Gates.equipWeapon("knight-killer"), true);
  assert.equal(clearOne(Gates).damage, 17, "10% more: 16.5, rounded to 17");
  Gates.equipWeapon(null);
  Gates.claim("rasaka");
  Gates.equipWeapon("venom-fang");
  assert.equal(clearOne(Gates).mana, 4, "E-rank Mana 3 with 25% more: 3.75, rounded to 4");
});

test("a weapon can be worn only if it is in the bag, and one at a time", () => {
  const Gates = load(undefined, engineStub());
  assert.equal(Gates.equipWeapon("knight-killer"), false, "not owned");
  assert.equal(Gates.equipWeapon("key"), false, "not a weapon");
  Gates.claim("igris"); Gates.claim("rasaka");
  assert.equal(Gates.equipWeapon("knight-killer"), true);
  assert.equal(Gates.equipWeapon("venom-fang"), true, "the second replaces the first");
  assert.equal(Gates.state.equipped.weapon, "venom-fang");
  assert.equal(Gates.equipWeapon(null), true);
  assert.equal(Gates.state.equipped.weapon, null);
});

test("a 30-day streak gives an Elixir, once a day; every 7th cleared day gives a Random Box", () => {
  const Gates = load(undefined, engineStub());
  assert.deepEqual(plain(Gates.onDailyClear("2026-11-01", 29, 6)), [], "nothing before 100 cleared days");
  assert.deepEqual(plain(Gates.onDailyClear("2026-11-02", 30, 100)).map(x => x.id), ["box", "elixir"], "both on a day that is both (day 100)");
  assert.deepEqual(plain(Gates.onDailyClear("2026-11-02", 30, 100)), [], "once per game day, even if called again");
  assert.deepEqual(plain(Gates.onDailyClear("2026-11-03", 31, 101)), [], "no reward on other days");
  assert.deepEqual(plain(Gates.onDailyClear("2026-11-04", 32, 114)).map(x => x.id), ["box"], "then a box every 14th cleared day");
  assert.equal(Gates.state.inv.box, 2);
  assert.equal(Gates.state.inv.elixir, 1);
});

test("a Random Box: gold 40 to 120, a Rune Stone, or a Healing Potion, by the roll", () => {
  const Gates = load(undefined, engineStub());
  Gates.grant("box"); Gates.grant("box"); Gates.grant("box");
  const g0 = Gates.state.gold;
  const gold = Gates.useItem("box", { rng: seq(0.1, 0.5) });
  assert.deepEqual(plain(gold), { ok: true, box: { got: "gold", gold: 80 } }, "40 + half of 81, rounded down");
  assert.equal(Gates.state.gold, g0 + 80);
  assert.equal(Gates.useItem("box", { rng: seq(0.8) }).box.got, "rune");
  assert.equal(Gates.state.inv.rune, 1);
  assert.equal(Gates.useItem("box", { rng: seq(0.95) }).box.got, "potion-heal");
  assert.equal(Gates.state.inv["potion-heal"], 1);
  assert.equal(Gates.state.inv.box, 0, "all three opened");
  assert.deepEqual(plain(Gates.useItem("box", {})), { ok: false, reason: "none" });
});

test("a Random Box rolls gold at the lowest and highest: 40 and 120", () => {
  const Gates = load(undefined, engineStub());
  Gates.grant("box"); Gates.grant("box");
  const g0 = Gates.state.gold;
  Gates.useItem("box", { rng: seq(0, 0) });
  assert.equal(Gates.state.gold, g0 + 40);
  Gates.useItem("box", { rng: seq(0.59, 0.999999) });
  assert.equal(Gates.state.gold, g0 + 40 + 120);
});

test("hold limits: a potion holds two, a rune five; a drop past the limit pays 40 gold", () => {
  const Gates = load(undefined, engineStub());
  Gates.grant("potion-heal"); Gates.grant("potion-heal");
  const spill = Gates.grant("potion-heal");
  assert.deepEqual(plain(spill), { id: "potion-heal", name: "Healing Potion", n: 0, gold: 40 });
  assert.equal(Gates.state.inv["potion-heal"], 2);
  Gates.state.inv.rune = 5;
  assert.deepEqual(plain(Gates.buy("rune")), { ok: false, reason: "limit" }, "the Shop respects the rune hold too");
  assert.equal(Gates.grant("rune").gold, 40);
  assert.equal(Gates.state.inv.rune, 5);
});

test("the Healing Potion covers a missed day: the streak keeps it, nothing else changes, and the limits hold", () => {
  const eng = engineStub();
  const Gates = load(undefined, eng);
  Gates.grant("potion-heal"); Gates.grant("potion-heal");
  const shielded = [];
  const engine = { shield: d => { shielded.push(d); return true; }, sick: () => true };
  assert.deepEqual(plain(Gates.useItem("potion-heal", { today: "2026-11-28", missedDay: null, engine })), { ok: false, reason: "no-miss" }, "nothing to cover");
  assert.deepEqual(plain(Gates.useItem("potion-heal", { today: "2026-11-28", missedDay: "2026-11-27", engine })), { ok: true, shield: "2026-11-27" });
  assert.deepEqual(shielded, ["2026-11-27"], "the Engine shields the missed day");
  assert.equal(Gates.state.inv["potion-heal"], 1, "one used");
  assert.deepEqual(eng.awards, [], "no XP");
  assert.deepEqual(plain(Gates.useItem("potion-heal", { today: "2026-11-28", missedDay: "2026-11-26", engine })), { ok: false, reason: "limit" }, "one use per 14 days");
  assert.equal(Gates.state.inv["potion-heal"], 1, "a refused use spends nothing");
});

test("the Healing Potion is refused when the Engine says no, and nothing is spent", () => {
  const Gates = load(undefined, engineStub());
  Gates.grant("potion-heal");
  const engine = { shield: () => false, sick: () => false };
  assert.deepEqual(plain(Gates.useItem("potion-heal", { today: "2026-11-28", missedDay: "2026-11-27", engine })), { ok: false, reason: "refused" });
  assert.equal(Gates.state.inv["potion-heal"], 1);
});

test("the Elixir is a sick day: refused once today has progress, once per 30 days", () => {
  const Gates = load(undefined, engineStub());
  Gates.grant("elixir");
  assert.deepEqual(plain(Gates.useItem("elixir", { today: "2026-11-28", engine: { sick: () => false } })), { ok: false, reason: "refused" });
  assert.equal(Gates.state.inv.elixir, 1, "refused: nothing spent");
  const engine = { sick: () => true, shield: () => true };
  assert.deepEqual(plain(Gates.useItem("elixir", { today: "2026-11-28", engine })), { ok: true, reduced: "2026-11-28" });
  Gates.grant("elixir");
  assert.deepEqual(plain(Gates.useItem("elixir", { today: "2026-12-10", engine })), { ok: false, reason: "limit" }, "still inside 30 days");
  assert.equal(Gates.state.inv.elixir, 1, "refused: the Elixir stays in the bag");
  assert.equal(Gates.useItem("elixir", { today: "2026-12-28", engine }).ok, true, "after 30 days");
});

test("the Orb of Avarice: the next three cleared Gates give double gold, and no more", () => {
  const Gates = load(undefined, engineStub());
  Gates.claim("vulcan");
  assert.equal(Gates.useItem("orb-avarice", { today: "2026-11-28" }).ok, true);
  assert.equal(Gates.state.inv["orb-avarice"], 0);
  const golds = [1, 2, 3, 4].map(() => clearOne(Gates).gold);
  assert.deepEqual(golds, [18, 18, 18, 9], "E-rank gold 9, doubled for three clears, then 9");
  assert.equal(Gates.state.boost, null);
});

test("the Orb is one use per 30 days; while its double gold is still owed, a later use is refused", () => {
  const Gates = load(undefined, engineStub());
  Gates.grant("orb-avarice");
  Gates.useItem("orb-avarice", { today: "2026-11-28" });
  Gates.grant("orb-avarice");
  assert.deepEqual(plain(Gates.useItem("orb-avarice", { today: "2026-11-29" })), { ok: false, reason: "limit" }, "used this month");
  assert.equal(Gates.state.inv["orb-avarice"], 1, "the second orb is still in the bag");
  assert.deepEqual(plain(Gates.useItem("orb-avarice", { today: "2026-12-28" })), { ok: false, reason: "active" }, "after 30 days, but no Gate has cleared yet");
});

test("the Engine's hooks: a shield keeps the day a miss and gives no XP; a sick day plays at the reduced pot", () => {
  const E = loadEngine();
  E.create({ name: "Read", createdDay: "2026-11-01", statMap: { INT: 1 }, measurement: { type: "boolean" } });
  const id = E.state.trackables[0].id;
  E.log(id, true, "2026-11-26");
  assert.equal(E.state.days["2026-11-26"].cleared, true);
  assert.equal(E.shieldStreak("2026-11-26"), false, "a cleared day can't be shielded");
  const xp0 = E.state.player.xpTotal;
  assert.equal(E.shieldStreak("2026-11-27"), true);
  assert.equal(E.state.player.xpTotal, xp0, "the shield gives no XP");
  assert.equal(E.state.days["2026-11-27"].cleared, false, "still a miss");
  assert.equal(E.shieldStreak("2026-11-27"), false, "once");
  // The sick day: a single boolean quest is 100 of pot, plus the 50 clear bonus when it is the day's last quest.
  assert.equal(E.setCondition("reduced", "2026-11-28"), true);
  const xp1 = E.state.player.xpTotal;
  E.log(id, true, "2026-11-28");
  assert.equal(E.state.player.xpTotal - xp1, 75 + 50, "the reduced pot, and the clear bonus");
  assert.equal(E.setCondition("full", "2026-11-28"), false, "after logging, the sick day can't change");
});

test("the Elixir's sick day can't take back XP already earned", () => {
  const E = loadEngine();
  E.create({ name: "Read", createdDay: "2026-11-01", statMap: { INT: 1 }, measurement: { type: "boolean" } });
  E.log(E.state.trackables[0].id, true, "2026-11-20");
  assert.equal(E.setCondition("reduced", "2026-11-20"), false, "a day with progress keeps its pot");
  assert.equal(E.state.days["2026-11-20"].condition, "full");
});

/* Trials have to fit the Gate's time box (a 15 minute Gate can't ask for 30 minutes of reading). */
const src = (id, name, type, target, effortMinutes, extra = {}) => ({ id, name, type, target, unit: type === "duration" ? "min" : "reps", step: 5, effortMinutes, repeat: false, ...extra });

test("a quest that fits is scaled up to 3x, but no further than the time box allows", () => {
  const Gates = load();
  const pushups = src("p", "Push-ups", "count", 30, 5);            // 5 minutes a day
  const e = plain(Gates.buildTrials("E", [pushups]));              // 15 minute box: 13.5 usable, 13.5 / 5 = 2.7x
  assert.equal(e.length, 1);
  assert.equal(e[0].target, 81);
  assert.equal(plain(Gates.buildTrials("D", [pushups]))[0].target, 90);   // 25 minute box: the full 3x
});

test("a quest longer than the box is still the trial, as a part of your habit, never a made-up focus timer", () => {
  const Gates = load();
  const read = src("r", "Read", "duration", 10, 30);               // 30 minutes of effort a day
  const t = plain(Gates.buildTrials("E", [read]));                 // 15 minute box: 13.5 usable, 13.5 / 30 = 0.45 of the habit
  assert.equal(t.length, 1);
  assert.equal(t[0].kind, "quest");
  assert.equal(t[0].name, "Read");
  assert.equal(t[0].target, 5);                                    // 10 minutes x 0.45, rounded
  assert.equal(Gates.fitting("E", [read]).length, 0);              // it is not offered as a full-size swap
});

test("a habit that fits once but not 1.5 times is the trial at its daily amount, and the harder one comes first", () => {
  const Gates = load();
  const run = src("u", "Run", "duration", 10, 12), push = src("p", "Push-ups", "count", 30, 5);   // E: 13.5 usable
  assert.deepEqual(plain(Gates.buildTrials("E", [run, push])).map(t => t.name), ["Push-ups"]);     // 2.7x beats 1.1x
  const t = plain(Gates.buildTrials("E", [run]));
  assert.equal(t[0].target, 12);                                   // 10 x 1.125, rounded up: still a step up, still the habit
});

test("the fitting trials share the box: two trials must fit together", () => {
  const Gates = load();
  const a = src("a", "Push-ups", "count", 30, 10), b = src("b", "Squats", "count", 40, 10), c = src("c", "Plank", "duration", 2, 10);
  const t = plain(Gates.buildTrials("C", [a, b, c]));              // C: 45 minutes, two trials, 40.5 usable
  const total = t.reduce((s, x) => s + 10 * x.mult, 0);
  assert.equal(t.length, 2);
  assert.ok(total <= 40.5 + 1e-9, `trials add up to ${total} minutes`);
});

test("a Rune Stone swap only accepts a quest that fits the time box", () => {
  const Gates = load();
  Gates.state.inv.rune = 1;
  const pushups = src("p", "Push-ups", "count", 30, 5), read = src("r", "Read", "duration", 10, 30);
  assert.deepEqual(plain(Gates.useRune(0, "r", [pushups, read], "E")), { ok: false, reason: "invalid" });
  assert.equal(Gates.state.inv.rune, 1);                           // not spent
});

test("a quest with no effort set has no time limit (3x as before)", () => {
  const Gates = load();
  const t = plain(Gates.buildTrials("E", [src("x", "Anything", "count", 10, undefined)]));
  assert.equal(t[0].target, 30);
});

test("a kept pledge pays the stake back doubled on Monday and counts on the card; a broken one is lost and shows for a week", () => {
  const days = {};
  const Gates = loadWithDays(withGold(500), days);
  Gates.makePledge(6, wk("2026-11-23"));                           // 180 staked, Monday to Sunday
  for (const d of ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-29"]) days[d] = { cleared: true };
  assert.deepEqual(plain(Gates.pledgeCard(wk("2026-11-29"))).pledge, { week: "2026-11-23", target: 6, done: 6 });
  assert.equal(Gates.settlePledge(wk("2026-11-29")), null, "nothing to settle before the week ends");
  assert.deepEqual(plain(Gates.settlePledge(wk("2026-11-30"))), { kept: true, done: 6, target: 6, stake: 180 });
  assert.equal(Gates.state.gold, 500 - 180 + 360);
  assert.equal(Gates.state.pledgesKept, 1);

  Gates.makePledge(7, wk("2026-11-30"));                           // the next week: every day, 210 staked
  days["2026-11-30"] = { cleared: true };
  assert.equal(Gates.pledgeState(wk("2026-12-02")).lost, true, "two missed days: it can't be kept any more");
  assert.equal(Gates.settlePledge(wk("2026-12-07")).kept, false);
  assert.equal(Gates.state.gold, 680 - 210, "the stake is gone");
  assert.equal(plain(Gates.pledgeCard(wk("2026-12-08"))).pledgeBroken, true, "the Guild sees it broke, that week");
  assert.equal(plain(Gates.pledgeCard(wk("2026-12-15"))).pledgeBroken, false, "and not the week after");
});

test("a pledge needs the gold, and only days from the pledge on count", () => {
  const days = { "2026-11-23": { cleared: true } };
  const Gates = loadWithDays(withGold(100), days);
  assert.deepEqual(plain(Gates.makePledge(7, wk("2026-11-24"))), { ok: false, reason: "invalid" }, "Tuesday: 6 days left, so 6 or 5, not 7");
  assert.deepEqual(plain(Gates.makePledge(5, wk("2026-11-24"))), { ok: false, reason: "gold" });
});

test("loot waits for consistency: nothing under 100 cleared days, a Rune Stone at 100, the weapons at 150", () => {
  const days = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [`x${i}`, { cleared: true }]));
  const low = load(undefined, { ...engineStub(), days: days(50) });
  assert.deepEqual(plain(low.bossItems("igris")), [], "50 days: a boss beaten, nothing dropped");
  const mid = load(undefined, { ...engineStub(), days: days(120) });
  assert.deepEqual(plain(mid.bossItems("igris")).map(x => x.id), ["rune"], "120 days: the Rune Stone, not yet the Knight Killer");
  const high = load(undefined, { ...engineStub(), days: days(160) });
  assert.deepEqual(plain(high.bossItems("igris")).map(x => x.id), ["rune", "knight-killer"], "160 days: the weapon too");
});

/* ---------- boss damage is the minutes the Gate is held (2026-12) ---------- */

test("clearing early counts the whole time box as held: being quick is never punished", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [pushups]);
  startedAgo(Gates, 3);
  const { loot } = Gates.logTrial(0, 90);                       // done in 3 minutes
  assert.equal(loot.cleared, true);
  assert.equal(loot.held, 25);
  assert.equal(loot.damage, 18, "25 earned, Raikan's daily share is 18");
});

test("every Gate asks Still here?, and an unanswered one takes its 20 minutes off the damage", () => {
  const Gates = load();
  Gates.enter("instant", "C", 1, [pushups]);                    // a counted Gate, 45 minutes: check-ins at 20 and 40
  assert.deepEqual(plain(Gates.state.active.checkins), [{ due: 20, done: false }, { due: 40, done: false }]);
  startedAgo(Gates, 30);                                        // the 20-minute one was never answered
  const loot = Gates.retreat();
  assert.equal(loot.held, 10, "30 minutes minus the unanswered 20");
  assert.equal(loot.damage, 10);
  const E = load(); E.enter("instant", "E", 1, [pushups]);
  assert.deepEqual(plain(E.state.active.checkins), [], "a 15-minute Gate never asks");
});

test("the screens are told why damage was cut: the day's share, a closed boss, a metric boss", () => {
  const day = load(undefined, { level: 20, awards: [] });
  day.state.dayDamage = { [new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10)]: {} };
  day.enter("instant", "S", 1, [pushups]);
  const first = day.logTrial(0, 90).loot;
  assert.equal(first.damage, 18); assert.equal(first.damageWant, 120); assert.equal(first.damageWhy, "day");
  assert.equal(day.damagePreview("instant", "E").why, "day", "before entering, the next Gate already says so");
  const closed = load(undefined, { level: 1, awards: [] });
  closed.state.defeated.push("raikan");
  closed.enter("instant", "E", 1, [pushups]);
  const c = closed.logTrial(0, 90).loot;
  assert.equal(c.damage, 0); assert.equal(c.damageWhy, "closed"); assert.equal(c.nextBossLevel, 4);
  const fresh = load(undefined, { level: 1, awards: [] });
  assert.equal(fresh.damagePreview("instant", "E").why, null, "Raikan, fresh: the whole 15 lands");
  assert.equal(fresh.damagePreview("instant", "E").dealt, 15);
});

test("damageNow shows what the active Gate has earned so far and what a clear would deal", () => {
  const Gates = load();
  Gates.enter("instant", "D", 1, [pushups]);
  startedAgo(Gates, 7.5);
  const d = Gates.damageNow();
  assert.equal(d.sofar.dealt, 7);
  assert.equal(d.ifCleared.dealt, 18, "a clear would be 25, cut to Raikan's 18 for the day");
  assert.equal(d.ifCleared.why, "day");
});
