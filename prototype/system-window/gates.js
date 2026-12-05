/* Gates and the cast: data plus a small session model.
 *
 * A Gate is a commitment with a boundary: a rank chosen up front, a timer, sealed Drain
 * apps inside, a boss that takes damage for every minute you hold the Gate, and loot on clear. Retreat is always
 * allowed except in a Red Gate, and it keeps what was earned (docs/11 §1.3).
 * Characters are records, not code: windows look them up by id (docs/11 §3.7).
 */
const Gates = (() => {
  /* level: the player's level that opens the rank (docs/15 T06). */
  const RANKS = {
    E: { min: 15, level: 1, rgb: [150, 200, 255] },
    D: { min: 25, level: 3, rgb: [70, 160, 255] },
    C: { min: 45, level: 6, rgb: [60, 220, 240] },
    B: { min: 60, level: 10, rgb: [160, 120, 255] },
    A: { min: 90, level: 15, rgb: [255, 196, 80] },
    S: { min: 120, level: 20, rgb: [255, 236, 190] },
  };
  /* Progression (docs/15 T06): a boss loses at most this share of its HP per game day; a cleared Gate gives
     GATE_XP × its rank's place in RANKS (E 10 … S 60) as XP. Retreats give none. */
  const DAY_CAP = 0.25, GATE_XP = 10;
  const RED = [255, 60, 80];
  /* Mana for a clear, by rank (docs/15 T04b): every rank pays, short ones too. Times the type's lootX.
     A retreat pays the share of this table that its trials finished. */
  const RANK_MANA = { E: 3, D: 5, C: 8, B: 10, A: 15, S: 20 };

  /* Items (docs/15 T08): hard to earn, and each does something real for your habits. An item never gives XP, levels,
     shadows or boss kills, and never cancels a Penalty Quest. hold: how many you can keep; uses: { days, max } per window. */
  const ITEMS = [
    { id: "potion-heal", name: "Healing Potion", kind: "potion", glyph: "flask", hold: 2, uses: { days: 14, max: 1 },
      earn: "After 100 cleared days: clear 10 Gates in a row with every trial done. A retreat starts the count again.",
      does: "Shields your streak for one missed day. Use it the morning after a miss: that day counts as kept for the streak only. No XP, and the Penalty Quest is still due.",
      limits: "Hold 2 · one use per 14 days" },
    { id: "elixir", name: "Elixir of Life", kind: "potion", glyph: "elixir", hold: 1, uses: { days: 30, max: 1 },
      earn: "After 100 cleared days: a 30-day streak. Every 30 days of streak after that gives another.",
      does: "A sick day: today's Daily Quest is played at the reduced Condition pot, with no penalty. Use it before you log anything today.",
      limits: "Hold 1 · one use per 30 days" },
    { id: "box", name: "Random Box", kind: "box", glyph: "box", hold: 5, uses: null,
      earn: "After 100 cleared days: every 14th cleared Daily Quest day after that.",
      does: "Opens into 40–120 gold (60%), a Rune Stone (30%) or a Healing Potion (10%). A full hold pays gold instead.",
      limits: "Hold 5 · open any time" },
    { id: "rune", name: "Rune Stone", kind: "tool", glyph: "rune", hold: 5, uses: null,
      earn: "After 100 cleared days: any boss defeat drops one. The Shop sells them too.",
      does: "Swap one Gate trial for another Daily Quest before you enter the Gate.",
      limits: "Hold 5 · one swap per Gate" },
    { id: "key", name: "Dungeon Key", kind: "tool", glyph: "key", hold: Infinity, uses: null,
      earn: "After 100 cleared days: defeating Cerberus gives two. The Shop sells them too.",
      does: "One extra Gate today, past the daily cap. One a day.",
      limits: "One a day" },
    { id: "knight-killer", name: "Knight Killer", kind: "weapon", glyph: "dagger", hold: 1, uses: null,
      earn: "After 150 cleared days: defeat Igris.",
      does: "Equipped: +10% Gate damage.",
      limits: "One weapon worn at a time" },
    { id: "venom-fang", name: "Kasaka's Venom Fang", kind: "weapon", glyph: "fang", hold: 1, uses: null,
      earn: "After 150 cleared days: defeat Kasaka, the impulse-spending boss.",
      does: "Equipped: +25% Mana from Gates.",
      limits: "One weapon worn at a time" },
    { id: "fang-rakan", name: "Fang of Rakan", kind: "weapon", glyph: "dagger", hold: 1, uses: null,
      earn: "Bought in the Shop.", does: "Equipped: +15% Gate damage.", limits: "One weapon worn at a time" },
    { id: "horn-vulcan", name: "Vulcan's Horn", kind: "weapon", glyph: "fang", hold: 1, uses: null,
      earn: "Bought in the Shop.", does: "Equipped: +20% Gate damage.", limits: "One weapon worn at a time" },
    { id: "baruka-dagger", name: "Baruka's Dagger", kind: "weapon", glyph: "dagger", hold: 1, uses: null,
      earn: "Bought in the Shop.", does: "Equipped: +30% Gate damage.", limits: "One weapon worn at a time" },
    { id: "demon-daggers", name: "Demon King's Daggers", kind: "weapon", glyph: "dagger", hold: 1, uses: null,
      earn: "Bought in the Shop.", does: "Equipped: +40% Gate damage.", limits: "One weapon worn at a time" },
    { id: "demon-longsword", name: "Demon King's Longsword", kind: "weapon", glyph: "sword", hold: 1, uses: null,
      earn: "Bought in the Shop.", does: "Equipped: +50% Gate damage.", limits: "One weapon worn at a time" },
    { id: "kamish-wrath", name: "Kamish's Wrath", kind: "weapon", glyph: "dagger", hold: 1, uses: null,
      earn: "Bought in the Shop.", does: "Equipped: +75% Gate damage.", limits: "One weapon worn at a time" },
    { id: "nidhogg", name: "The Sword that Gnaws the World Tree Nidhogg", kind: "weapon", glyph: "sword", hold: 1, uses: null,
      earn: "Bought in the Shop.", does: "Equipped: +100% Gate damage.", limits: "One weapon worn at a time" },
    { id: "orb-avarice", name: "Orb of Avarice", kind: "relic", glyph: "orb", hold: 1, uses: { days: 30, max: 1 },
      earn: "After 150 cleared days: defeat Vulcan, the endless-feed boss.",
      does: "Used: the next 3 cleared Gates give double gold.",
      limits: "Hold 1 · one use per 30 days" },
  ];
  const TYPES = {
    instant: { name: "Instant Dungeon", canon: "Dungeon Key · ch 12", retreat: true, lootX: 1,
               what: "A focus session, any time. Drain apps sealed. Retreat keeps what you earned." },
    red:     { name: "Red Gate", canon: "Red Gate · ch 47", retreat: false, lootX: 2, unlock: "Job Change",
               what: "Opt-in hard lock. No retreat until the timer ends. Calls, maps, banking and the Lantern stay open." },
    sched:   { name: "Scheduled Gate", canon: "“A Gate has appeared”", retreat: true, lootX: 1, unlock: "Level 5",
               what: "Sessions you plan once: work block, study block, the Sleep Seal (23:00–06:00). Rest. No loot, no damage." },
    penalty: { name: "Penalty Zone", canon: "ch 11", retreat: false, lootX: 0, unlock: "A missed Daily",
               what: "A harder task the morning after a miss. Always ends. Never takes earned progress." },
    life:    { name: "Gate", canon: "Regular gates", retreat: true, lootX: 1, unlock: "Level 3",
               what: "A multi-week life area (Body, Craft, Coin…). Max 3 open. The boss is a real milestone." },
    castle:  { name: "Demon Castle", canon: "ch 26", retreat: true, lootX: 1, unlock: "7 cleared days",
               what: "The Season: 100 floors, one per cleared Daily. Floors never go down." },
    raid:    { name: "Raid", canon: "Jeju Island · ch 83", retreat: true, lootX: 1, unlock: "Season event",
               what: "A multi-week event with your Guild. Your contribution always stays." },
  };

  /* kind: player · host · boss · shadow · guild. glyph: a short mark drawn when there's no art. */
  const CAST = [
    { id: "woo", kind: "host", name: "Woo Jin-chul", glyph: "W", represents: "Being watched, honestly", hosts: "Drain zones, Gate Pass, the Watcher",
      lines: { pass: "I'm only here to observe.", passEnd: "You said you'd be quick. Were you?", wall: "The rules were yours. I just keep them." } },
    { id: "choi", kind: "host", name: "Choi Jong-in", glyph: "C", represents: "Planning", hosts: "Gate briefings",
      lines: { brief: "We go in, we clear it, we come out.", clear: "Clean work." } },
    { id: "juhee", kind: "host", name: "Lee Ju-hee", glyph: "J", represents: "Care", hosts: "Body, Fuel, Healer's Guild",
      lines: { fuel: "Eat first. Then fight." } },
    { id: "gunhee", kind: "host", name: "Go Gun-hee", glyph: "G", represents: "Being believed in", hosts: "The Contract, Sunday Reckoning",
      lines: { reckoning: "I've seen people change. Show me." } },
    { id: "jinho", kind: "guild", name: "Yoo Jin-ho", glyph: "Y", represents: "Loyalty", hosts: "Your Guild, the Lantern's trusted contact",
      lines: { guild: "I'm with you, hyung-nim." } },

    { id: "raikan", kind: "boss", name: "Raikan", glyph: "R", represents: "Starting at all", level: 1, hp: 75, order: 1, fight: "dungeon",
      metric: "Your first 3 Instant Dungeons", drop: "Title: Wolf Slayer",
      minion: "Raikan's Wolf", lines: { encounter: "The wolf circles the exit.", defeated: "The pack scatters." } },
    { id: "rasaka", kind: "boss", name: "Kasaka", glyph: "S", represents: "Impulse spending", level: 6, hp: 120, order: 5, fight: "metric",
      metric: "Remaining EMI and debt", drop: "Kasaka's Venom (cures one debuff) · Title: Frugal Hunter",
      minion: "Blue Venom Fang", lines: { encounter: "Something coils around the door.", defeated: "The venom is yours now." } },
    { id: "cerberus", kind: "boss", name: "Cerberus", glyph: "Ψ", represents: "The first week", level: 4, hp: 150, order: 2, fight: "dungeon",
      metric: "7 cleared Daily Quests", drop: "Demon Castle opens · Title: Dawn Walker",
      minion: "Hellhound", lines: { encounter: "Three heads turn toward you.", defeated: "The castle gate opens." } },
    { id: "igris", kind: "boss", name: "Igris, the Red Knight", glyph: "I", represents: "Your biggest milestone", level: 8, hp: 240, order: 3, fight: "dungeon",
      metric: "Your Job Change milestone", drop: "ARISE: Igris · Title: Iron Will",
      minion: "Knight", lines: { encounter: "A knight bars the way.", defeated: "The knight kneels." } },
    { id: "baruka", kind: "boss", name: "Baruka", glyph: "B", represents: "Deep-focus endurance", level: 13, hp: 300, order: 4, fight: "dungeon",
      metric: "Red Gate hours", drop: "Baruka's Dagger · ARISE: Tank · Title: Endurance Runner",
      minion: "Ice Elf", lines: { encounter: "Frost spreads across the screen.", defeated: "The cold lifts." } },
    { id: "kargalgan", kind: "boss", name: "Kargalgan", glyph: "K", represents: "Procrastination", level: 14, hp: 360, order: 6, fight: "metric",
      metric: "Overdue tasks × days overdue", drop: "ARISE: Tusk · Title: Procrastination Breaker",
      minion: "High Orc", lines: { encounter: "The shaman chants: later, later.", defeated: "The chanting stops." } },
    { id: "vulcan", kind: "boss", name: "Vulcan", glyph: "V", represents: "The endless feed", level: 17, hp: 480, order: 7, fight: "metric",
      metric: "Weekly Drain minutes over budget", drop: "Floor 50 · Orb of Avarice · Title: Feed Breaker",
      minion: "Vulcan's Hound", lines: { encounter: "The feed is hungry.", defeated: "The hounds go quiet." } },
    { id: "baran", kind: "boss", name: "Baran, the Demon King", glyph: "Ω", represents: "The inner critic", level: 22, hp: 600, order: 8, fight: "metric",
      metric: "Reality Ledger entries (story fight, never mood)", drop: "Season 1 ends · Title: Demon Hunter",
      minion: "Demon", lines: { encounter: "Lightning answers every doubt.", defeated: "The throne is empty." } },
    { id: "antking", kind: "boss", name: "The Ant King", glyph: "A", represents: "Too many commitments", hp: 0, order: 0, fight: "raid",
      metric: "Open, untouched commitments (Raid)", drop: "ARISE: Beru · Title: Commander of Ants",
      minion: "Soldier Ant", lines: { encounter: "The colony swarms.", defeated: "The queen falls silent." } },

    { id: "s-igris", kind: "shadow", tier: "boss", name: "Igris", glyph: "I", represents: "Your Job Change, beaten", level: 8, unlock: "Defeat Igris", from: "igris",
      passive: "Captain: appears on low-Mana days with your army" },
    { id: "s-iron", kind: "shadow", tier: "boss", name: "Iron", glyph: "Fe", represents: "A comeback after failing once", level: 10, unlock: "Clear a Gate after retreating from one", earned: s => s.retreats >= 1 && s.clears >= 1,
      passive: "Absorbs one Penalty a month" },
    { id: "s-tusk", kind: "shadow", tier: "boss", name: "Tusk", glyph: "T", represents: "Procrastination, beaten", level: 14, unlock: "Defeat Kargalgan", from: "kargalgan",
      passive: "Protection: Minimum days never break your combo" },
    { id: "s-beru", kind: "shadow", tier: "boss", name: "Beru", glyph: "β", represents: "Too many commitments, beaten", unlock: "Defeat the Ant King in a Guild Raid", from: "antking",
      passive: "+1 stat point per level" },
    { id: "s-tank", kind: "shadow", tier: "boss", name: "Tank", glyph: "T", represents: "Your first Red Gate, beaten", level: 11, unlock: "Defeat Baruka", from: "baruka",
      passive: "+10% Gate loot" },
    { id: "s-kaisel", kind: "shadow", tier: "boss", name: "Kaisel", glyph: "K", represents: "A flying mount, tamed", level: 25, unlock: "Clear 100 Gates",
      earned: s => s.clears >= 100, passive: "The floating quick-action bubble" },
    { id: "m-knight", kind: "shadow", tier: "mid", name: "Knight", glyph: "Kn", represents: "A soldier of the army", level: 5, unlock: "Defeat any boss",
      earned: s => s.defeated.length >= 1, passive: "Counts toward army size" },
    { id: "m-orc", kind: "shadow", tier: "mid", name: "High Orc", glyph: "O", represents: "A soldier of the army", level: 8, unlock: "Clear five Gates",
      earned: s => s.clears >= 5, passive: "Counts toward army size" },
    { id: "l-soldier", kind: "shadow", tier: "low", name: "Soldier", glyph: "S", represents: "A rank-and-file soldier", level: 2, unlock: "Clear a Gate",
      earned: s => s.clears >= 1, passive: "Counts toward army size" },
    { id: "l-ant", kind: "shadow", tier: "low", name: "Soldier Ant", glyph: "A", represents: "A rank-and-file soldier", level: 4, unlock: "Clear three Gates",
      earned: s => s.clears >= 3, passive: "Counts toward army size" },
  ];
  const cast = id => CAST.find(c => c.id === id);

  /* Named guardians for the starting Drain apps: Drain apps → the minion of the boss they feed (docs/11 §2). */
  const DRAIN = [
    { app: "Instagram", feeds: "vulcan", minion: "Vulcan's Hound" },
    { app: "YouTube", feeds: "vulcan", minion: "Vulcan's Hound" },
    { app: "X", feeds: "vulcan", minion: "Demon of the Castle" },
  ];
  /* The pool every other app draws from: each boss's minion, feeding that boss. */
  const POOL = CAST.filter(c => c.kind === "boss" && c.minion).map(c => ({ feeds: c.id, minion: c.minion }));
  /** The guardian for an app. Named matches first ("Instagram (web)" is Instagram); any other label gets a
   *  pool monster picked by a hash of its normalised name, so the same app meets the same monster every time. */
  function guardFor(label){
    const app = String(label ?? "").trim(), key = app.toLowerCase().replace(/\s*\(.*\)$/, "").trim();
    const named = DRAIN.find(d => d.app.toLowerCase() === key);
    if (named) return { app, feeds: named.feeds, minion: named.minion };
    let h = 2166136261;                                  // FNV-1a
    for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return { app, ...POOL[h % POOL.length] };
  }

  /* ---------- trials: the Gate's work, built from today's Daily Quests at three times their target (docs/15 T04) ---------- */
  const TRIAL_COUNT = { E: 1, D: 1, C: 2, B: 2, A: 3, S: 3 };
  const COUNTED = ["count", "duration", "quantity", "checklist"];   // boolean quests can't be tripled
  const tripled = n => Math.ceil(n * 3);
  /** The fallback trial when no quest qualifies: the old timer rule. Its progress is the minutes on the clock. */
  const focusTrial = min => ({ id: null, kind: "focus", name: "Hold the Gate", type: "focus", unit: "min", target: min, value: 0 });
  /** A trial's current value: a focus trial reads the clock, the others keep what was logged. */
  const trialValue = (t, a) => t.kind === "focus" ? Math.min(t.target, Math.max(0, Math.floor(elapsedMin(a) - voidedMin(a)))) : t.value;
  /** How far a trial is, 0 to 1. A checklist counts each item up to its own target. */
  function trialFrac(t, a){
    if (t.kind === "focus") return Math.min(1, trialValue(t, a) / t.target);
    if (t.type === "checklist"){
      const got = t.items.reduce((s, it, k) => s + Math.min(it.target, (t.value || [])[k] || 0), 0);
      return Math.min(1, got / (t.target || 1));
    }
    return Math.min(1, (t.value || 0) / t.target);
  }
  const trialsDone = a => a.trials.every(t => trialFrac(t, a) >= 1);
  /** The Daily Quests a Gate can use, best first: highest effort, ties by name. Booleans and repeat reminders are left out. */
  /* Trials always come from your own Daily Quests, and they have to fit the Gate's time box (a 15 minute Gate can't ask
     for 30 minutes of reading). A quest's effort is the minutes its daily target takes. A trial multiplies the target
     by up to 3, but only as far as the time left allows (90% of the box, shared by the trials). Quests that reach 1.5x
     come first (a real step up); then ones that fit at 1x (simply your habit); and when even one daily round is too
     long for the box, a part of the shortest habit. No effort set means no limit. */
  const FIT_SLACK = 0.9, FIT_HARD = 1.5, FIT_SAME = 1;
  const effortOf = s => Number.isFinite(s && s.effortMinutes) && s.effortMinutes > 0 ? s.effortMinutes : 0;
  const fitMult = (s, budget) => { const e = effortOf(s); return e ? Math.min(3, budget / e) : 3; };
  const scaled = (n, m) => m < 1 ? Math.max(1, Math.round(n * m)) : Math.max(n + (m > 1 ? 1 : 0), Math.ceil(n * m));
  const eligibleSources = sources => (Array.isArray(sources) ? sources : [])
    .filter(s => s && !s.repeat && COUNTED.includes(s.type) && (s.type !== "checklist" || (Array.isArray(s.items) && s.items.length)))
    .sort((a, b) => ((b.effortMinutes || 10) - (a.effortMinutes || 10)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  /** The trials a Gate of this rank asks for. Sources are today's Daily Quests: the highest effort first, ties by name.
   *  Booleans and repeat reminders are left out. With nothing left, one focus trial. A Rune Stone swap (docs/15 T07)
   *  puts another eligible quest in one trial's place. */
  function pickFit(all, rank){
    const want = TRIAL_COUNT[rank] || 1, box = (RANKS[rank]?.min || 25) * FIT_SLACK; let left = box; const out = [];
    for (const floor of [FIT_HARD, FIT_SAME]){
      for (const s of all){
        if (out.length >= want) break;
        if (out.some(o => o.s === s)) continue;
        const m = fitMult(s, left / (want - out.length));
        if (m >= floor){ out.push({ s, m }); left -= effortOf(s) * m; }
      }
    }
    if (!out.length && all.length){   // even one daily round is longer than the box: a part of the shortest habit
      const s = all.slice().sort((x, y) => effortOf(x) - effortOf(y))[0];
      out.push({ s, m: Math.max(0.25, Math.min(1, box / effortOf(s))) });
    }
    return out;
  }
  /** The quests that can be a trial in a Gate of this rank: one daily round of them fits its time box. */
  const fitting = (rank, sources) => eligibleSources(sources).filter(s => fitMult(s, (RANKS[rank]?.min || 25) * FIT_SLACK / (TRIAL_COUNT[rank] || 1)) >= FIT_SAME);
  function buildTrials(rank, sources = [], swap = null){
    const all = eligibleSources(sources), picked = pickFit(all, rank), chosen = picked.map(p => p.s), mults = picked.map(p => p.m);
    const alt = swap && all.find(s => s.id === swap.id);
    if (alt && swap.index >= 0 && swap.index < chosen.length && !chosen.includes(alt)){
      const m = fitMult(alt, (RANKS[rank]?.min || 25) * FIT_SLACK / chosen.length);
      if (m >= FIT_SAME){ chosen[swap.index] = alt; mults[swap.index] = m; }
    }
    if (!chosen.length) return [focusTrial(RANKS[rank]?.min || 25)];
    return chosen.map((s, i) => {
      const m = mults[i];
      if (s.type === "checklist"){
        const items = s.items.map(it => ({ name: it.name, target: scaled(it.target, m) }));
        return { id: s.id, kind: "quest", name: s.name, type: "checklist", unit: "", step: s.step, items, mult: m,
                 target: items.reduce((a, it) => a + it.target, 0), value: items.map(() => 0) };
      }
      return { id: s.id, kind: "quest", name: s.name, type: s.type, unit: s.unit || "", step: s.step, target: scaled(s.target, m), mult: m, value: 0 };
    });
  }

  /* ---------- Gate hours, the daily cap and check-ins (docs/15 T05) ---------- */
  const DEFAULT_HOURS = { from: "06:00", to: "23:00" };   // the Sleep Seal's opposite: Instant and Red Gates open here
  const CAP = 3;                                           // Gates entered per game day; a Dungeon Key adds one
  const CHECKIN_EVERY = 20, CHECKIN_GRACE = 5;             // minutes: "Still here?" every 20, answered within 5

  const KEY = "cheyme.gates.v1";
  const blank = () => ({ active: null, damage: {}, dayDamage: {}, defeated: [], cards: [], clears: 0, retreats: 0, mana: 32, gold: 0,
                         passes: {}, pass: null, log: [], hours: { ...DEFAULT_HOURS }, hoursNext: null, entered: {}, keys: {},
                         inv: Object.fromEntries(ITEMS.map(i => [i.id, 0])), owned: [], equipped: { frame: null, title: null, portal: null, weapon: null, background: null },
                         keyBuys: {}, swap: null, run: 0, itemLog: [], boost: null, dayDrops: {},
                         pledge: null, pledgesKept: 0, pledgeBroken: null, pledgeLog: [] });
  /* ---------- levels: ranks, bosses and shadows come with the player's level (docs/15 T06) ---------- */
  /** The player's level, from the Engine when one is loaded. With no Engine (the node tests) every level is open. */
  const playerLevel = () => (typeof Engine !== "undefined" && Engine.levelInfo ? Engine.levelInfo().level : Infinity);
  const rankOpen = (rank, level = playerLevel()) => level >= (RANKS[rank]?.level ?? Infinity);
  /** The highest rank the level allows: the one a perfect player fights at. */
  const topRankOpen = (level = playerLevel()) => Object.keys(RANKS).filter(r => rankOpen(r, level)).pop() || "E";
  /** A shadow's condition, ignoring its level. */
  const cardMet = (c, s) => c.earned ? c.earned(s) : !!c.from && s.defeated.includes(c.from);
  let st = load();
  /* A save from before trials (or before speed and boss were kept) becomes a focus Gate, which is how the old timer ran. */
  function revive(a, s){
    const rank = RANKS[a.rank] ? a.rank : "D", min = Number.isFinite(a.min) ? a.min : RANKS[rank].min;
    const line = CAST.filter(c => c.kind === "boss" && c.order).sort((x, y) => x.order - y.order);
    const boss = a.boss || (line.find(b => !s.defeated?.includes(b.id)) || line[line.length - 1]).id;
    const trials = Array.isArray(a.trials) && a.trials.length ? a.trials : [focusTrial(min)];
    return { speed: 1, encounters: 0, start: Date.now(), ...a, rank, min, boss,
      dmg0: a.dmg0 ?? (s.damage?.[boss] || 0), trials,
      // A save from before check-ins: the ones already past count as answered, so no block is voided after the fact.
      checkins: Array.isArray(a.checkins) ? a.checkins
        : checkinsFor(min).map(c => ({ ...c, done: (Date.now() - (a.start ?? Date.now())) / 60000 * (a.speed || 1) >= c.due })) };
  }
  function load(){
    try { const saved = JSON.parse(localStorage.getItem(KEY)), s = { ...blank(), ...saved };
      // A save from before levels: every shadow whose condition is already met stays earned (nothing is taken back).
      if (!Array.isArray(saved?.cards)) s.cards = CAST.filter(c => c.kind === "shadow" && cardMet(c, s)).map(c => c.id);
      // A save from before the Shop (docs/15 T07) has no stock, no cosmetics and no look: they start empty.
      // Items (docs/15 T08) have counts in the same bag; a save from before them gets zero of each.
      s.inv = Object.fromEntries(ITEMS.map(i => [i.id, Math.max(0, +saved?.inv?.[i.id] || 0)]));
      s.owned = Array.isArray(saved?.owned) ? saved.owned : [];
      s.equipped = { frame: null, title: null, portal: null, weapon: null, background: null, ...(s.equipped || {}) };
      s.keyBuys = s.keyBuys || {};
      s.swap = s.swap || null;
      s.run = Math.max(0, +s.run || 0);
      s.itemLog = Array.isArray(saved?.itemLog) ? saved.itemLog : [];
      s.boost = s.boost && s.boost.left > 0 ? s.boost : null;
      s.dayDrops = s.dayDrops || {};
      // Gate colours are gone from the Shop (nobody else could see them): any you bought are refunded in full.
      const portals = (s.owned || []).filter(id => /^portal-/.test(id));
      // 100 is the old colour price: PORTAL_PRICE is declared further down, and reading it here would throw and lose the save.
      if (portals.length){ s.gold = (s.gold || 0) + portals.length * 100; s.owned = s.owned.filter(id => !/^portal-/.test(id)); }
      if (s.equipped && s.equipped.portal) s.equipped = { ...s.equipped, portal: null };
      if (s.active) s.active = revive(s.active, s);
      return s; } catch { return blank(); }
  }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} }
  // The game day: local time, 04:00 to 04:00, the same day the Daily Quest and the Guild use (doc 12 §3.1).
  const dayOf = date => { const d = new Date(date.getTime() - 4 * 3_600_000), p = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const today = () => dayOf(new Date());
  const addDays = (day, n) => { const [y, m, d] = day.split("-").map(Number); return dayOf(new Date(y, m - 1, d + n, 12)); };

  /* Instant Dungeons follow the manhwa's order: Raikan → Cerberus → Igris → Baruka.
     Bosses tied to a real metric (Kasaka, Kargalgan, Vulcan, Baran) come after. Focus minutes
     can wound them to half HP; only the metric itself can finish them (docs/11 §3.4). */
  const woundCap = b => b.fight === "metric" ? Math.floor(b.hp / 2) : b.hp;
  const bossLine = () => CAST.filter(c => c.kind === "boss" && c.order).sort((a, b) => a.order - b.order);
  /** Open for a Gate at this level: your level has reached it, it isn't defeated, and it isn't at its wound cap. */
  const bossOpenAt = (b, level) => (b.level || 0) <= level && !st.defeated.includes(b.id) && (st.damage[b.id] || 0) < woundCap(b);
  /** The first boss on the line your level hasn't reached yet, or null. */
  const bossAhead = (level = playerLevel()) => bossLine().find(b => !st.defeated.includes(b.id) && (b.level || 0) > level) || null;
  /** The boss a Gate fights: the first open one on the line. If none is open, the next locked one, and a Gate deals no damage. */
  function nextBoss(level = playerLevel()){
    const line = bossLine();
    return line.find(b => bossOpenAt(b, level)) || bossAhead(level) || line[line.length - 1];
  }
  /** Is some boss open for a Gate right now? */
  const bossOpen = (level = playerLevel()) => bossLine().some(b => bossOpenAt(b, level));
  /** Most one boss can lose per game day: a share of its HP. */
  const dayCap = b => Math.floor(b.hp * DAY_CAP);
  /** How much a boss can still lose today. */
  const dayLeft = b => Math.max(0, dayCap(b) - (((st.dayDamage[today()] || {})[b.id]) || 0));
  const bossHp = b => Math.max(0, b.hp - (st.damage[b.id] || 0));

  /* ---------- sessions ---------- */
  // speed: demo multiplier for the prototype (60 = one real second per minute)
  // sources: today's Daily Quests as trial sources (see buildTrials).
  function enter(type, rank, speed = 1, sources = []){
    const boss = nextBoss(), swap = pendingSwap(rank), trials = buildTrials(rank, sources, swap), min = RANKS[rank].min;
    if (swap) st.swap = null;                               // the Rune Stone is spent once the Gate starts
    st.active = { type, rank, boss: boss.id, start: Date.now(), min, speed, encounters: 0, dmg0: st.damage[boss.id] || 0,
                  bossOpen: bossOpen(), trials, checkins: checkinsFor(min) };
    save(); return st.active;
  }
  function elapsedMin(a = st.active){ return a ? Math.min(a.min, (Date.now() - a.start) / 60000 * a.speed) : 0; }
  function remainingMs(a = st.active){ return a ? Math.max(0, (a.min - elapsedMin(a)) * 60000 / a.speed) : 0; }

  /** Called every tick. The Gate clears the moment every trial is done; if the time box runs out first it ends unfinished. */
  function tick(){
    const a = st.active; if (!a) return null;
    if (trialsDone(a)) return finish(true);
    if (remainingMs(a) > 0) return null;
    const loot = finish(false); if (loot) loot.timedOut = true; return loot;
  }
  /** Set one trial's progress: a number, or for a checklist the count per item. Logs nothing else.
   *  Returns { trial, loot }: the trial as it now stands, and the loot if this log cleared the Gate (else null). */
  function logTrial(i, value){
    const a = st.active; if (!a) return null;
    const t = a.trials[i]; if (!t || t.kind === "focus") return null;
    if (t.type === "checklist") t.value = t.items.map((it, k) => Math.max(0, Math.round(+(Array.isArray(value) ? value[k] : 0) || 0)));
    else t.value = Math.max(0, Math.round(+value || 0));
    const trial = { ...t, done: trialFrac(t, a) >= 1 };
    save();
    return { trial, loot: trialsDone(a) ? finish(true) : null };
  }
  /** A trial as it stands now, for the Gate window: its value, how far it is, and whether it is done. */
  function trialState(i){
    const a = st.active, t = a?.trials[i]; if (!t) return null;
    return { value: trialValue(t, a), frac: trialFrac(t, a), done: trialFrac(t, a) >= 1 };
  }
  /* Boss damage (2026-12): the minutes you hold the Gate with your Drain apps sealed, 1 a minute, times the Gate type's
     loot multiplier and a worn weapon. The trials don't change it; they win the clear and its loot. A minute counts once its
     "Still here?" is answered. Clearing early (every trial done) counts the whole time box as held, so speed is never
     punished; a retreat or a timed-out Gate counts the minutes actually held. Then the limits: nothing while no boss is open
     at your level, at most a quarter of the boss's HP per game day, and focus alone takes a metric boss only to half.
     `why` names the limit that cut it ("closed", "day", "metric" or "hp"), so the screens can say so. */
  function heldMin(a, cleared){ return Math.max(0, (cleared ? a.min : Math.floor(elapsedMin(a))) - voidedMin(a)); }
  function damageFor(a, cleared){
    const b = cast(a.boss), x = TYPES[a.type]?.lootX || 1, wb = WEAPON_BONUS[st.equipped.weapon] || { dmg: 1, mana: 1 };
    const held = heldMin(a, cleared), want = Math.round(held * x * wb.dmg);
    const day = dayOf(new Date(a.start)), used = ((st.dayDamage[day] || {})[a.boss]) || 0;
    const dayRoom = Math.max(0, dayCap(b) - used), woundRoom = Math.max(0, woundCap(b) - (st.damage[a.boss] || 0));
    if (a.bossOpen === false) return { held, want, dealt: 0, why: "closed", dayRoom, woundRoom };
    const dealt = Math.max(0, Math.min(want, woundRoom, dayRoom));
    const why = dealt >= want ? null : dayRoom <= woundRoom ? "day" : b.fight === "metric" ? "metric" : "hp";
    return { held, want, dealt, why, dayRoom, woundRoom };
  }
  /** What the active Gate has earned against its boss so far (and what a clear would deal), for the screens. */
  const damageNow = (a = st.active) => a ? { sofar: damageFor(a, false), ifCleared: damageFor(a, true) } : null;
  /** Before entering: what a Gate of this type and rank would deal if held to the end, and the limit that would cut it. */
  function damagePreview(type, rank){
    const boss = nextBoss();
    return damageFor({ type, rank, boss: boss.id, start: Date.now(), min: RANKS[rank].min, speed: 1, checkins: [], bossOpen: bossOpen() }, true);
  }
  function finish(cleared){
    const a = st.active; if (!a) return null;
    const x = TYPES[a.type].lootX || 1, mins = Math.floor(elapsedMin(a));
    const completion = a.trials.reduce((s, t) => s + trialFrac(t, a), 0) / a.trials.length;
    const b = cast(a.boss), wb = WEAPON_BONUS[st.equipped.weapon] || { dmg: 1, mana: 1 };   // a worn weapon (docs/15 T08)
    const today_ = dayOf(new Date(a.start)), dd = (st.dayDamage[today_] ||= {}), usedToday = dd[a.boss] || 0;   // the day it was entered
    const D = damageFor(a, cleared), dealt = D.dealt;
    st.damage[a.boss] = (st.damage[a.boss] || 0) + dealt; dd[a.boss] = usedToday + dealt;
    for (const k of Object.keys(st.dayDamage)) if (k < addDays(today_, -7)) delete st.dayDamage[k];
    const trials = a.trials.map(t => ({ ...t, value: trialValue(t, a), done: trialFrac(t, a) >= 1 }));
    // Mana: the rank's table for a clear; a retreat keeps the share its trials finished.
    const mana = Math.round(RANK_MANA[a.rank] * x * (cleared ? 1 : completion) * wb.mana);
    // XP: a cleared Gate only, by rank (docs/15 T06). Goes into the level like the Daily clear bonus does.
    const xp = cleared ? GATE_XP * (Object.keys(RANKS).indexOf(a.rank) + 1) : 0;
    let gold = cleared ? Math.round(a.min * 0.6 * x) : 0;
    if (cleared && st.boost){ gold *= 2; if (--st.boost.left <= 0) st.boost = null; }   // the Orb of Avarice: the next 3 clears
    const loot = { cleared, mins, mana, xp, gold, damage: (st.damage[a.boss] || 0) - a.dmg0, boss: a.boss, rank: a.rank, drop: null, trials, items: [],
                   held: D.held, damageWant: D.want, damageWhy: D.why, nextBossLevel: D.why === "closed" ? (bossAhead()?.level || null) : null,
                   weapon: WEAPON_NAME[st.equipped.weapon] || null };
    if (cleared && b.hp && bossHp(b) <= 0 && !st.defeated.includes(b.id)){ st.defeated.push(b.id); loot.drop = b.drop; loot.defeated = true; loot.items.push(...bossItems(b.id)); }
    if (cleared){   // the Healing Potion: ten clears in a row, every trial done, once you have 100 cleared days
      st.run = (st.run || 0) + 1;
      if (st.run >= 10){ st.run = 0; if (clearedDays() >= DROP_DAYS) loot.items.push(grant("potion-heal")); }
    } else st.run = 0;
    loot.items = loot.items.filter(Boolean);
    st.mana += loot.mana; st.gold += loot.gold;   // gold from a drop was already added by grant()
    cleared ? st.clears++ : st.retreats++;
    st.log.unshift({ day: today_, type: a.type, rank: a.rank, mins, cleared }); st.log.length = Math.min(st.log.length, 100);
    st.active = null; save();
    if (xp && typeof Engine !== "undefined" && Engine.awardBonus) Engine.awardBonus(xp, "gate");
    return loot;
  }
  const retreat = () => TYPES[st.active?.type]?.retreat ? finish(false) : null;
  function encounter(){ if (st.active){ st.active.encounters++; save(); } }

  /* ---------- Gate hours, the daily cap, Dungeon Keys (docs/15 T05) ---------- */
  const clockMin = s => { const [h, m] = String(s).split(":").map(Number); return h * 60 + m; };
  const validClock = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s));
  /** The Gate hours on a game day. A change applies from the day after it was made, never on the spot. */
  function hoursFor(day){
    const n = st.hoursNext;
    if (n && n.day <= day){ st.hours = { from: n.from, to: n.to }; st.hoursNext = null; save(); }
    return st.hours;
  }
  /** Inside the Gate hours at this moment? A window may run past midnight (22:00 to 04:00). */
  function inHours(date, hours = hoursFor(dayOf(date))){
    const m = date.getHours() * 60 + date.getMinutes(), f = clockMin(hours.from), t = clockMin(hours.to);
    return f < t ? m >= f && m < t : m >= f || m < t;
  }
  /** Gates still open to enter on this game day: the cap, plus a Dungeon Key, less the entries made. */
  const capToday = (when = new Date()) => CAP + (st.keys[dayOf(when)] ? 1 : 0);
  const entriesLeft = (when = new Date()) => capToday(when) - (st.entered[dayOf(when)] || 0);
  /** Can a Gate start at this time? { ok:true, left } or { ok:false, reason: "hours" | "cap" }. */
  function canEnter(when = new Date()){
    const day = dayOf(when), hours = hoursFor(day);
    if (!inHours(when, hours)) return { ok: false, reason: "hours", opens: hours.from, closes: hours.to };
    const left = entriesLeft(when);
    if (left <= 0) return { ok: false, reason: "cap" };
    return { ok: true, left };
  }
  /** Start a Gate if the game allows it now. Every entry counts toward the day's cap, whether it is cleared or retreated from. */
  function tryEnter(type, rank, speed = 1, sources = [], when = new Date()){
    const c = canEnter(when); if (!c.ok) return c;
    if (!rankOpen(rank)) return { ok: false, reason: "level", need: RANKS[rank]?.level };
    const day = dayOf(when), old = addDays(day, -7);
    for (const k of Object.keys(st.entered)) if (k < old) delete st.entered[k];
    st.entered[day] = (st.entered[day] || 0) + 1;
    return { ok: true, gate: enter(type, rank, speed, sources) };
  }
  /** A Dungeon Key: one more Gate today. At most one key per game day. */
  function useDungeonKey(when = new Date()){
    const day = dayOf(when); if (st.keys[day]) return false;
    st.keys[day] = true; save(); return true;
  }
  /** Set the Gate hours. They take effect from the next game day. Returns the pending change, or null if it isn't valid. */
  function setHours(from, to, when = new Date()){
    if (!validClock(from) || !validClock(to) || from === to) return null;
    st.hoursNext = { from, to, day: addDays(dayOf(when), 1) }; save(); return st.hoursNext;
  }
  const hoursNow = () => hoursFor(today());

  /* Check-ins: every Gate asks "Still here?" every 20 minutes (a 15-minute Gate never does). The 20 minutes before a
     check-in count only once it is answered. An unanswered check-in (open, or missed after its 5 minutes) voids that block:
     it adds no boss damage, and a focus trial doesn't fill for it. This is what keeps a Gate left in a drawer from hurting
     the boss. */
  function checkinsFor(min){
    const out = []; for (let due = CHECKIN_EVERY; due < min; due += CHECKIN_EVERY) out.push({ due, done: false });
    return out;
  }
  /** Minutes that don't count: every check-in that has come due and is still unanswered. */
  function voidedMin(a){
    if (!a?.checkins?.length) return 0;
    const e = elapsedMin(a);
    return CHECKIN_EVERY * a.checkins.filter(c => !c.done && e >= c.due).length;
  }
  /** Where the check-ins stand: status "wait" (the next is not due yet), "open" (answer it now) or "none"; `at` is when it
   *  falls due (epoch ms); `missed` counts the blocks already voided. Null for a Gate with no check-ins. */
  function checkinState(a = st.active){
    if (!a?.checkins?.length) return null;
    const e = elapsedMin(a), missed = a.checkins.filter(c => !c.done && e >= c.due + CHECKIN_GRACE).length;
    const c = a.checkins.find(x => !x.done && e < x.due + CHECKIN_GRACE);
    if (!c) return { status: "none", missed };
    return { status: e < c.due ? "wait" : "open", due: c.due, at: a.start + c.due * 60000 / a.speed, missed };
  }
  /** Answer "Still here?". It counts only while it is open, within 5 minutes of falling due. */
  function checkIn(){
    const s = checkinState(); if (!s || s.status !== "open") return false;
    const c = st.active.checkins.find(x => !x.done && x.due === s.due); if (!c) return false;
    c.done = true; save(); return true;
  }

  /* ---------- the Shop: gold buys convenience and looks, never progress (docs/15 T07) ---------- */
  const KEY_PRICE = 600, RUNE_PRICE = 250, TITLE_PRICE = 2000, PORTAL_PRICE = 1000;   // expensive on purpose: gold is slow
  /* Sigils: the mark by your name in every Guild. You can only forge one once your best streak has reached it, and it
     shows cracked to everyone while your current streak is below it, until you build the streak back. */
  /* Hunter card backgrounds: looks only, shown on your own card. Expensive on purpose. */
  const BACKGROUNDS = {
    ember: { name: "Ember", price: 800, rgb: "255,120,60" },
    tide: { name: "Tide", price: 1500, rgb: "60,170,255" },
    gilded: { name: "Gilded Night", price: 3000, rgb: "255,196,70" },
  };
  const FRAMES = { iron: { name: "Iron Sigil", price: 1500, streak: 7 }, gold: { name: "Gold Sigil", price: 4000, streak: 30 },
                   monarch: { name: "Monarch Sigil", price: 12000, streak: 100 } };
  let streakOf = () => ({ current: Infinity, best: Infinity });   // the page passes the real streak (setStreak); tests see all open
  const setStreak = fn => { if (typeof fn === "function") streakOf = fn; };
  /** Is a worn sigil whole? Only while your current streak is at its length. */
  const sigilLive = id => { const f = FRAMES[String(id || "").replace(/^frame-/, "")]; return !!f && (streakOf().current || 0) >= f.streak; };
  /* Gate arch colours. Red stays the Red Gate's and the Penalty Zone's own. */
  const PORTALS = { cyan: { name: "Cyan", rgb: [100, 210, 255] }, gold: { name: "Gold", rgb: [255, 196, 70] },
                    green: { name: "Green", rgb: [48, 209, 88] }, rose: { name: "Rose", rgb: [255, 120, 170] },
                    ivory: { name: "Ivory", rgb: [235, 235, 245] } };
  /** The titles you have earned: the ones your boss drops gave (the same reading the Hunter card uses). */
  /** Every title a boss can give, with the boss and what earns it: the Shop shows them all, earned or not. */
  const allTitles = () => CAST.filter(c => /Title:/.test(c.drop || ""))
    .map(c => ({ name: c.drop.replace(/.*Title:\s*/, "").split("·")[0].trim(), boss: c.name, metric: c.metric }));
  const titlesEarned = () => (st.defeated || []).map(id => cast(id)?.drop || "").filter(d => /Title:/.test(d))
    .map(d => d.replace(/.*Title:\s*/, "").split("·")[0].trim());
  /** What a shop id is: { id, kind, slot, name, price, ... }, or null for an unknown id. */
  function catalog(id){
    if (id === "key") return { id, kind: "key", slot: null, name: "Dungeon Key", price: KEY_PRICE };
    if (id === "rune") return { id, kind: "rune", slot: null, name: "Rune Stone", price: RUNE_PRICE };
    const f = /^frame-(\w+)$/.exec(id); if (f && FRAMES[f[1]]) return { id, kind: "frame", slot: "frame", ...FRAMES[f[1]] };
    const t = /^title:(.+)$/.exec(id); if (t) return { id, kind: "title", slot: "title", name: t[1], price: TITLE_PRICE };
    const b = /^bg-(\w+)$/.exec(id); if (b && BACKGROUNDS[b[1]]) return { id, kind: "background", slot: "background", ...BACKGROUNDS[b[1]] };
    if (SHOP_WEAPONS[id]) return { id, kind: "weapon", slot: "weapon", name: ITEM(id).name, price: SHOP_WEAPONS[id] };
    return null;
  }
  /** Why a shop item can't be bought right now: "unknown", "limit", "locked" or "gold", or null if it can.
   *  One Dungeon Key per game day; a card item or portal colour once; a frame's step or Level; a title not yet earned. */
  function refusal(id, level = playerLevel(), when = new Date()){
    const it = catalog(id); if (!it) return "unknown";
    if (it.kind === "weapon" && st.inv[id] > 0) return "limit";
    if (it.kind === "key" ? st.keyBuys[dayOf(when)] : (it.kind !== "rune" && it.kind !== "weapon" && st.owned.includes(id))) return "limit";
    if (it.kind === "rune" && st.inv.rune >= holdOf("rune")) return "limit";
    if (it.streak && (streakOf().best || 0) < it.streak) return "locked";
    if (it.kind === "title" && !titlesEarned().includes(it.name)) return "locked";
    if (st.gold < it.price) return "gold";
    return null;
  }
  /** Buy one thing with gold; gold never goes below 0. Returns { ok:true, price } or { ok:false, reason } (see refusal). */
  function buy(id, level = playerLevel(), when = new Date()){
    const why = refusal(id, level, when); if (why) return { ok: false, reason: why };
    const it = catalog(id);
    st.gold -= it.price;
    if (it.kind === "key"){ st.inv.key++; st.keyBuys[dayOf(when)] = true; }
    else if (it.kind === "rune") st.inv.rune++;
    else if (it.kind === "weapon") st.inv[id]++;   // a weapon goes in the bag, to be worn from there
    else st.owned.push(id);
    save(); return { ok: true, price: it.price };
  }
  /** Take back a purchase (the Undo snackbar): a full refund, if the thing is still unused. */
  function unbuy(id, when = new Date()){
    const it = catalog(id); if (!it) return { ok: false, reason: "unknown" };
    if (it.kind === "key"){
      if (!st.keyBuys[dayOf(when)] || st.inv.key < 1) return { ok: false, reason: "used" };
      st.inv.key--; delete st.keyBuys[dayOf(when)];
    } else if (it.kind === "rune"){
      if (st.inv.rune < 1) return { ok: false, reason: "used" };
      st.inv.rune--;
    } else if (it.kind === "weapon"){
      if (st.inv[id] < 1 || st.equipped.weapon === id) return { ok: false, reason: "used" };   // worn: take it off first
      st.inv[id]--;
    } else {
      if (!st.owned.includes(id)) return { ok: false, reason: "unknown" };
      st.owned = st.owned.filter(x => x !== id);
      if (st.equipped[it.slot] === id) st.equipped[it.slot] = null;
    }
    st.gold += it.price; save(); return { ok: true, price: it.price };
  }
  /** Wear an owned item on its slot (frame, title or portal). Id null takes the slot off. */
  function equip(slot, id){
    if (!(slot in st.equipped)) return false;
    if (id === null){ st.equipped[slot] = null; save(); return true; }
    const it = catalog(id); if (!it || it.slot !== slot || !st.owned.includes(id)) return false;
    st.equipped[slot] = id; save(); return true;
  }
  /** Use a Dungeon Key: one Gate past the day's cap. Needs a key in the bag, the cap reached, and no key used yet today. */
  function useKey(when = new Date()){
    if (st.inv.key < 1) return { ok: false, reason: "none" };
    if (entriesLeft(when) > 0) return { ok: false, reason: "not-needed" };
    if (!useDungeonKey(when)) return { ok: false, reason: "limit" };
    st.inv.key--; save(); return { ok: true };
  }
  /** The Rune Stone swap for the Gate being planned, if one is pending for this rank. */
  const pendingSwap = rank => st.swap && st.swap.rank === rank ? st.swap : null;
  /** Swap one trial of the Gate being planned for another eligible Daily Quest. One swap per Gate; spends a Rune Stone.
   *  It holds until that Gate starts (enter) or is cancelled (cancelSwap). */
  function useRune(trialIndex, newSourceId, sources = [], rank){
    if (st.swap) return { ok: false, reason: "limit" };
    if (st.inv.rune < 1) return { ok: false, reason: "none" };
    const all = eligibleSources(sources), chosen = pickFit(all, rank).map(p => p.s), alt = all.find(s => s.id === newSourceId);
    if (!alt || !(trialIndex >= 0 && trialIndex < chosen.length) || chosen.includes(alt)) return { ok: false, reason: "invalid" };
    if (fitMult(alt, (RANKS[rank]?.min || 25) * FIT_SLACK / chosen.length) < FIT_SAME) return { ok: false, reason: "invalid" };   // it must fit the time box
    st.swap = { rank, index: trialIndex, id: newSourceId }; st.inv.rune--; save(); return { ok: true };
  }
  /** Give the Rune Stone back for a swap that was never started (the player backed out of the brief). */
  function cancelSwap(){ if (!st.swap) return false; st.inv.rune++; st.swap = null; save(); return true; }

  /* ---------- the weekly pledge: a public promise to your Guild ----------
     Stake gold on clearing your Daily Quest on every day left this week (or all but one). Your Guild sees the pledge
     and how far you are. Keep it and the stake comes back doubled; break it and the stake is gone and your Guild
     card says so for a week. Only days from the pledge on count. Weeks run Monday 04:00 to Monday 04:00. */
  const PLEDGE_PER_DAY = 30;
  const addD = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const weekStart = d => { const t = Date.parse(d + "T00:00:00Z"); return addD(d, -((new Date(t).getUTCDay() + 6) % 7)); };
  const clearedOn = d => !!(typeof Engine !== "undefined" && Engine.state && Engine.state.days && Engine.state.days[d] && Engine.state.days[d].cleared);
  function pledgeOptions(when = new Date()){
    const d = dayOf(when), left = Math.round((Date.parse(addD(weekStart(d), 7)) - Date.parse(d)) / 864e5);
    return [left, left - 1].filter(n => n >= 2).map(n => ({ target: n, days: left, stake: n * PLEDGE_PER_DAY }));
  }
  function pledgeDone(p){ let n = 0; for (let d = p.from; d < addD(p.week, 7); d = addD(d, 1)) if (clearedOn(d)) n++; return n; }
  /** This week's pledge with its progress, or null. `lost` is true once it can no longer be kept. */
  function pledgeState(when = new Date()){
    const p = st.pledge; if (!p) return null;
    const done = pledgeDone(p), left = Math.max(0, Math.round((Date.parse(addD(p.week, 7)) - Date.parse(dayOf(when))) / 864e5) - (clearedOn(dayOf(when)) ? 1 : 0));
    return { ...p, done, kept: done >= p.target, lost: done + left < p.target };
  }
  /** Settle a pledge whose week has ended: doubled stake back, or lost. Returns the result, or null when nothing to settle. */
  function settlePledge(when = new Date()){
    const p = st.pledge; if (!p || dayOf(when) < addD(p.week, 7)) return null;
    const done = pledgeDone(p), kept = done >= p.target;
    if (kept){ st.gold += p.stake * 2; st.pledgesKept = (st.pledgesKept || 0) + 1; st.pledgeBroken = null; }
    else st.pledgeBroken = p.week;
    st.pledgeLog = [{ week: p.week, target: p.target, done, kept }, ...(st.pledgeLog || [])].slice(0, 12);
    st.pledge = null; save(); return { kept, done, target: p.target, stake: p.stake };
  }
  function makePledge(target, when = new Date()){
    settlePledge(when);
    if (st.pledge) return { ok: false, reason: "limit" };
    const opt = pledgeOptions(when).find(o => o.target === target); if (!opt) return { ok: false, reason: "invalid" };
    if (st.gold < opt.stake) return { ok: false, reason: "gold" };
    const d = dayOf(when);
    st.gold -= opt.stake; st.pledge = { week: weekStart(d), from: d, target, stake: opt.stake }; save();
    return { ok: true, stake: opt.stake };
  }
  /** Your pledge as your Guild sees it (on your card). */
  function pledgeCard(when = new Date()){
    const p = pledgeState(when), lastWeek = addD(weekStart(dayOf(when)), -7);
    return { pledge: p ? { week: p.week, target: p.target, done: p.done } : null, pledgesKept: st.pledgesKept || 0, pledgeBroken: st.pledgeBroken === lastWeek };
  }

  /* ---------- items: earned, held, used (docs/15 T08). Gold pays only for a drop past its hold limit. ---------- */
  const ITEM = id => ITEMS.find(i => i.id === id) || null;
  const holdOf = id => ITEM(id)?.hold ?? 0;
  const OVERFLOW_GOLD = 40;                                       // a drop past the hold limit, or a box's full-hold roll
  /* Weapons sold in the Shop: gold buys Gate damage, at prices that take a long time to save for. */
  const SHOP_WEAPONS = { "fang-rakan": 4000, "horn-vulcan": 6000, "baruka-dagger": 9000, "demon-daggers": 15000,
                         "demon-longsword": 20000, "kamish-wrath": 40000, nidhogg: 60000 };
  const WEAPON_BONUS = { "knight-killer": { dmg: 1.1, mana: 1 }, "venom-fang": { dmg: 1, mana: 1.25 },
    "fang-rakan": { dmg: 1.15, mana: 1 }, "horn-vulcan": { dmg: 1.2, mana: 1 }, "baruka-dagger": { dmg: 1.3, mana: 1 },
    "demon-daggers": { dmg: 1.4, mana: 1 }, "demon-longsword": { dmg: 1.5, mana: 1 }, "kamish-wrath": { dmg: 1.75, mana: 1 },
    nidhogg: { dmg: 2, mana: 1 } };
  const WEAPON_NAME = { "knight-killer": "Knight Killer +10% damage", "venom-fang": "Venom Fang +25% Mana",
    "fang-rakan": "Fang of Rakan +15% damage", "horn-vulcan": "Vulcan's Horn +20% damage", "baruka-dagger": "Baruka's Dagger +30% damage",
    "demon-daggers": "Demon King's Daggers +40% damage", "demon-longsword": "Demon King's Longsword +50% damage",
    "kamish-wrath": "Kamish's Wrath +75% damage", nidhogg: "Nidhogg +100% damage" };
  /* Consistency gates the loot (docs/15, the "100-150 days" rule): nothing drops until you have 100 cleared days in all,
     and the weapons and the relic wait for 150. Before that a boss still counts as beaten; it just drops nothing. */
  const DROP_DAYS = 100, RARE_DAYS = 150;
  const clearedDays = () => (typeof Engine !== "undefined" && Engine.state && Engine.state.days)
    ? Object.values(Engine.state.days).filter(d => d && d.cleared).length : Infinity;   // no Engine (node tests): no gate
  const BOSS_ITEMS = { cerberus: [["key", 2]], igris: [["knight-killer", 1]], rasaka: [["venom-fang", 1]], vulcan: [["orb-avarice", 1]] };
  /** Put n of an item in the bag. Past its hold limit the spare pays OVERFLOW_GOLD each. Returns what happened. */
  function grant(id, n = 1){
    if (!ITEM(id)) return null;
    const room = Math.max(0, holdOf(id) - (st.inv[id] || 0)), kept = Math.min(n, room), spill = (n - kept) * OVERFLOW_GOLD;
    st.inv[id] = (st.inv[id] || 0) + kept; st.gold += spill;
    return { id, name: ITEM(id).name, n: kept, gold: spill };
  }
  /** The drops a boss defeat gives: a Rune Stone for any boss, and the boss's own item. */
  function bossItems(id){
    const days = clearedDays(); if (days < DROP_DAYS) return [];
    const out = [grant("rune")];
    for (const [item, n] of (BOSS_ITEMS[id] || [])){
      const need = ITEM(item)?.kind === "tool" ? DROP_DAYS : RARE_DAYS;
      if (days >= need) out.push(grant(item, n));
    }
    return out.filter(Boolean);
  }
  /** The earn rules on a cleared Daily Quest day, once per day: every 7th cleared day a Random Box, and every 30-day
   *  streak an Elixir. streak: the current streak (shields count as kept); total: the cleared days in all. */
  function onDailyClear(day, streak = 0, total = 0){
    if (st.dayDrops[day]) return [];
    st.dayDrops[day] = true;
    for (const k of Object.keys(st.dayDrops)) if (k < addDays(day, -60)) delete st.dayDrops[k];
    const out = [];
    if (total >= DROP_DAYS && (total - DROP_DAYS) % 14 === 0) out.push(grant("box"));
    if (total >= DROP_DAYS && streak > 0 && streak % 30 === 0) out.push(grant("elixir"));
    save(); return out.filter(Boolean);
  }
  /** Uses of an item inside its window, counting back from `day`. */
  function usesIn(id, day){
    const u = ITEM(id)?.uses; if (!u) return 0;
    const from = addDays(day, -(u.days - 1));
    return st.itemLog.filter(x => x.id === id && x.day >= from).length;
  }
  /** A Random Box's roll: gold 40–120 (60%), a Rune Stone (30%), a Healing Potion (10%). rng returns [0, 1). */
  function openBox(rng){
    const r = rng();
    if (r < 0.6){ const g = 40 + Math.floor(rng() * 81); st.gold += g; return { got: "gold", gold: g }; }
    if (r < 0.9) return { got: "rune", item: grant("rune") };
    return { got: "potion-heal", item: grant("potion-heal") };
  }
  /** Use an item from the bag. ctx: today (a day key), missedDay (the day a potion would cover), engine: { shield(day),
   *  sick(day) } for the Engine's hooks, rng. Returns { ok, reason, ... }. Reasons: "unknown", "none" (not in the bag),
   *  "limit" (its use limit), "kind" (not used like this: wear a weapon, spend a key or stone where they're used),
   *  "active" (the Orb already works), "no-miss", "refused" (the Engine said no). Nothing is spent unless ok. */
  function useItem(id, ctx = {}, when = new Date()){
    const item = ITEM(id); if (!item) return { ok: false, reason: "unknown" };
    if (!(st.inv[id] > 0)) return { ok: false, reason: "none" };
    const day = ctx.today || dayOf(when);
    if (item.uses && usesIn(id, day) >= item.uses.max) return { ok: false, reason: "limit" };
    let out;
    switch (id){
      case "potion-heal":
        if (!ctx.missedDay) return { ok: false, reason: "no-miss" };
        if (!ctx.engine?.shield?.(ctx.missedDay)) return { ok: false, reason: "refused" };
        out = { shield: ctx.missedDay }; break;
      case "elixir":
        if (!ctx.engine?.sick?.(day)) return { ok: false, reason: "refused" };
        out = { reduced: day }; break;
      case "box":
        st.inv[id]--; out = { box: openBox(ctx.rng || Math.random) }; break;
      case "orb-avarice":
        if (st.boost) return { ok: false, reason: "active" };
        st.boost = { id, left: 3 }; out = { boost: 3 }; break;
      default: return { ok: false, reason: "kind" };
    }
    if (id !== "box") st.inv[id]--;
    if (item.uses){ st.itemLog.push({ id, day }); st.itemLog = st.itemLog.slice(-200); }
    save(); return { ok: true, ...out };
  }
  /** Wear a weapon from the bag, or take it off (id null). One at a time. */
  function equipWeapon(id){
    if (id === null){ st.equipped.weapon = null; save(); return true; }
    if (!WEAPON_BONUS[id] || !(st.inv[id] > 0)) return false;
    st.equipped.weapon = id; save(); return true;
  }

/* ---------- Gate Pass: an intention is the price of entry (docs/11 §5.1) ---------- */
  const passesToday = () => st.passes[today()] || 0;
  const holdMs = () => passesToday() >= 2 ? 6000 : 3000;
  function issuePass(app, intention, minutes){
    st.passes = { [today()]: passesToday() + 1 };
    st.pass = { app, intention: String(intention).slice(0, 120), minutes, start: Date.now() }; save(); return st.pass;
  }
  function endPass(early){ const p = st.pass; st.pass = null; if (early) st.mana += 2; save(); return p; }

  /** A shadow is yours once its condition and its level are both met, and it stays yours after that (docs/15 T06). */
  function shadowEarned(c, level = playerLevel()){
    if (st.cards.includes(c.id)) return true;
    if ((c.level || 0) > level || !cardMet(c, st)) return false;
    st.cards.push(c.id); save(); return true;
  }
  /** A boss defeated elsewhere (a Guild Raid): marks it defeated so its shadow becomes known. True if it was new. */
  function claim(id){ if (st.defeated.includes(id)) return false; st.defeated.push(id); bossItems(id); save(); return true; }
  function reset(){ st = blank(); save(); }
  return { RANKS, RANK_MANA, RED, TYPES, CAST, DRAIN, guardFor, cast, get state(){ return st; }, claim, reload(){ st = load(); }, nextBoss, bossHp, woundCap,
           playerLevel, rankOpen, topRankOpen, bossOpen, bossAhead, shadowEarned, dayCap, dayLeft, DAY_CAP, GATE_XP,
           enter, tick, finish, retreat, encounter, elapsedMin, remainingMs, damageNow, damagePreview,
           buildTrials, logTrial, trialState, TRIAL_COUNT,
           canEnter, tryEnter, entriesLeft, capToday, useDungeonKey, setHours, hoursNow, inHours, DEFAULT_HOURS, CAP,
           checkinState, checkIn, voidedMin, CHECKIN_EVERY, CHECKIN_GRACE,
           setStreak, sigilLive, pledgeOptions, pledgeState, settlePledge, makePledge, pledgeCard, PLEDGE_PER_DAY,
           buy, refusal, unbuy, equip, useKey, useRune, cancelSwap, pendingSwap, eligibleSources, fitting, FIT_HARD, FIT_SAME, FIT_SLACK, catalog, titlesEarned, allTitles,
           SHOP: { FRAMES, PORTALS, BACKGROUNDS, WEAPONS: SHOP_WEAPONS, KEY_PRICE, RUNE_PRICE, TITLE_PRICE, PORTAL_PRICE },
           passesToday, holdMs, issuePass, endPass, reset, KEY,
           ITEMS, ITEM, holdOf, grant, bossItems, onDailyClear, useItem, usesIn, equipWeapon, WEAPON_BONUS, WEAPON_NAME, OVERFLOW_GOLD, bossItems };
})();
