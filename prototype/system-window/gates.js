/* Gates and the cast: data plus a small session model.
 *
 * A Gate is a commitment with a boundary: a rank chosen up front, a timer, sealed Drain
 * apps inside, a boss that takes damage per minute, and loot on clear. Retreat is always
 * allowed except in a Red Gate, and it keeps what was earned (docs/11 §1.3).
 * Characters are records, not code: windows look them up by id (docs/11 §3.7).
 */
const Gates = (() => {
  const RANKS = {
    E: { min: 15, rgb: [150, 200, 255] },
    D: { min: 25, rgb: [70, 160, 255] },
    C: { min: 45, rgb: [60, 220, 240] },
    B: { min: 60, rgb: [160, 120, 255] },
    A: { min: 90, rgb: [255, 196, 80] },
    S: { min: 120, rgb: [255, 236, 190] },
  };
  const RED = [255, 60, 80];

  const TYPES = {
    instant: { name: "Instant Dungeon", canon: "Dungeon Key · ch 12", retreat: true, lootX: 1,
               what: "A focus session, any time. Drain apps sealed. Retreat keeps what you earned." },
    red:     { name: "Red Gate", canon: "Red Gate · ch 47", retreat: false, lootX: 2, unlock: "Job Change",
               what: "Opt-in hard lock. No retreat until the timer ends. Calls, maps, banking and the Lantern stay open." },
    sched:   { name: "Scheduled Gate", canon: "“A Gate has appeared”", retreat: true, lootX: 1, unlock: "Level 5",
               what: "Sessions you plan once: work block, study block, the Sleep Seal (23:00–06:00)." },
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

    { id: "raikan", kind: "boss", name: "Raikan", glyph: "R", represents: "Starting at all", hp: 75, order: 1, fight: "dungeon",
      metric: "Your first 3 Instant Dungeons", drop: "Title: Wolf Slayer",
      minion: "Raikan's Wolf", lines: { encounter: "The wolf circles the exit.", defeated: "The pack scatters." } },
    { id: "rasaka", kind: "boss", name: "Kasaka", glyph: "S", represents: "Impulse spending", hp: 120, order: 5, fight: "metric",
      metric: "Remaining EMI and debt", drop: "Kasaka's Venom (cures one debuff)",
      minion: "Blue Venom Fang", lines: { encounter: "Something coils around the door.", defeated: "The venom is yours now." } },
    { id: "cerberus", kind: "boss", name: "Cerberus", glyph: "Ψ", represents: "The first week", hp: 150, order: 2, fight: "dungeon",
      metric: "7 cleared Daily Quests", drop: "Demon Castle opens",
      minion: "Hellhound", lines: { encounter: "Three heads turn toward you.", defeated: "The castle gate opens." } },
    { id: "igris", kind: "boss", name: "Igris, the Red Knight", glyph: "I", represents: "Your biggest milestone", hp: 240, order: 3, fight: "dungeon",
      metric: "Your Job Change milestone", drop: "ARISE: Igris",
      minion: "Knight", lines: { encounter: "A knight bars the way.", defeated: "The knight kneels." } },
    { id: "baruka", kind: "boss", name: "Baruka", glyph: "B", represents: "Deep-focus endurance", hp: 300, order: 4, fight: "dungeon",
      metric: "Red Gate hours", drop: "Baruka's Dagger · ARISE: Tank",
      minion: "Ice Elf", lines: { encounter: "Frost spreads across the screen.", defeated: "The cold lifts." } },
    { id: "kargalgan", kind: "boss", name: "Kargalgan", glyph: "K", represents: "Procrastination", hp: 360, order: 6, fight: "metric",
      metric: "Overdue tasks × days overdue", drop: "ARISE: Tusk",
      minion: "High Orc", lines: { encounter: "The shaman chants: later, later.", defeated: "The chanting stops." } },
    { id: "vulcan", kind: "boss", name: "Vulcan", glyph: "V", represents: "The endless feed", hp: 480, order: 7, fight: "metric",
      metric: "Weekly Drain minutes over budget", drop: "Floor 50 · Orb of Avarice",
      minion: "Vulcan's Hound", lines: { encounter: "The feed is hungry.", defeated: "The hounds go quiet." } },
    { id: "baran", kind: "boss", name: "Baran, the Demon King", glyph: "Ω", represents: "The inner critic", hp: 600, order: 8, fight: "metric",
      metric: "Reality Ledger entries (story fight, never mood)", drop: "Season 1 ends · Title: Demon Hunter",
      minion: "Demon", lines: { encounter: "Lightning answers every doubt.", defeated: "The throne is empty." } },
    { id: "antking", kind: "boss", name: "The Ant King", glyph: "A", represents: "Too many commitments", hp: 0, order: 0, fight: "raid",
      metric: "Open, untouched commitments (Raid)", drop: "ARISE: Beru",
      minion: "Soldier Ant", lines: { encounter: "The colony swarms.", defeated: "The queen falls silent." } },

    { id: "s-igris", kind: "shadow", tier: "boss", name: "Igris", glyph: "I", represents: "Your Job Change, beaten", unlock: "Defeat Igris", from: "igris",
      passive: "Captain: appears on low-Mana days with your army" },
    { id: "s-iron", kind: "shadow", tier: "boss", name: "Iron", glyph: "Fe", represents: "A comeback after failing once", unlock: "Clear a Gate after retreating from one", earned: s => s.retreats >= 1 && s.clears >= 1,
      passive: "Absorbs one Penalty a month" },
    { id: "s-tusk", kind: "shadow", tier: "boss", name: "Tusk", glyph: "T", represents: "Procrastination, beaten", unlock: "Defeat Kargalgan", from: "kargalgan",
      passive: "Protection: Minimum days never break your combo" },
    { id: "s-beru", kind: "shadow", tier: "boss", name: "Beru", glyph: "β", represents: "Too many commitments, beaten", unlock: "Defeat the Ant King in a Guild Raid", from: "antking",
      passive: "+1 stat point per level" },
    { id: "s-tank", kind: "shadow", tier: "boss", name: "Tank", glyph: "T", represents: "Your first Red Gate, beaten", unlock: "Defeat Baruka", from: "baruka",
      passive: "+10% Gate loot" },
    { id: "s-kaisel", kind: "shadow", tier: "boss", name: "Kaisel", glyph: "K", represents: "A flying mount, tamed", unlock: "Clear 100 Gates",
      earned: s => s.clears >= 100, passive: "The floating quick-action bubble" },
    { id: "m-knight", kind: "shadow", tier: "mid", name: "Knight", glyph: "Kn", represents: "A soldier of the army", unlock: "Defeat any boss",
      earned: s => s.defeated.length >= 1, passive: "Counts toward army size" },
    { id: "m-orc", kind: "shadow", tier: "mid", name: "High Orc", glyph: "O", represents: "A soldier of the army", unlock: "Clear five Gates",
      earned: s => s.clears >= 5, passive: "Counts toward army size" },
    { id: "l-soldier", kind: "shadow", tier: "low", name: "Soldier", glyph: "S", represents: "A rank-and-file soldier", unlock: "Clear a Gate",
      earned: s => s.clears >= 1, passive: "Counts toward army size" },
    { id: "l-ant", kind: "shadow", tier: "low", name: "Soldier Ant", glyph: "A", represents: "A rank-and-file soldier", unlock: "Clear three Gates",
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

  const KEY = "cheyme.gates.v1";
  const blank = () => ({ active: null, damage: {}, defeated: [], clears: 0, retreats: 0, mana: 32, gold: 0, passes: {}, pass: null, log: [] });
  let st = load();
  function load(){ try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return blank(); } }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} }
  // The game day: local time, 04:00 to 04:00, the same day the Daily Quest and the Guild use (doc 12 §3.1).
  const today = () => { const d = new Date(Date.now() - 4 * 3_600_000), p = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

  /* Instant Dungeons follow the manhwa's order: Raikan → Cerberus → Igris → Baruka.
     Bosses tied to a real metric (Kasaka, Kargalgan, Vulcan, Baran) come after. Focus minutes
     can wound them to half HP; only the metric itself can finish them (docs/11 §3.4). */
  const woundCap = b => b.fight === "metric" ? Math.floor(b.hp / 2) : b.hp;
  function nextBoss(){
    const line = CAST.filter(c => c.kind === "boss" && c.order).sort((a, b) => a.order - b.order);
    return line.find(b => !st.defeated.includes(b.id) && (st.damage[b.id] || 0) < woundCap(b)) || line[line.length - 1];
  }
  const bossHp = b => Math.max(0, b.hp - (st.damage[b.id] || 0));

  /* ---------- sessions ---------- */
  // speed: demo multiplier for the prototype (60 = one real second per minute)
  function enter(type, rank, speed = 1){
    const boss = nextBoss();
    st.active = { type, rank, boss: boss.id, start: Date.now(), min: RANKS[rank].min, speed, encounters: 0, credited: 0, dmg0: st.damage[boss.id] || 0 };
    save(); return st.active;
  }
  function elapsedMin(a = st.active){ return a ? Math.min(a.min, (Date.now() - a.start) / 60000 * a.speed) : 0; }
  function remainingMs(a = st.active){ return a ? Math.max(0, (a.min - elapsedMin(a)) * 60000 / a.speed) : 0; }

  /** Credit whole minutes as boss damage. Called every tick; damage is kept even on retreat. */
  function tick(){
    const a = st.active; if (!a) return null;
    const whole = Math.floor(elapsedMin(a)), add = whole - a.credited;
    if (add > 0){ a.credited = whole; const b = cast(a.boss);
      st.damage[a.boss] = Math.min(woundCap(b), (st.damage[a.boss] || 0) + add * (TYPES[a.type].lootX || 1)); save(); }
    return remainingMs(a) <= 0 ? finish(true) : null;
  }
  function finish(cleared){
    const a = st.active; if (!a) return null;
    const x = TYPES[a.type].lootX || 1, mins = Math.floor(elapsedMin(a));
    const blocks = Math.floor(mins / 30);          // +5 Mana per whole 30 minutes, cleared or not
    const loot = { cleared, mins, mana: blocks * 5 * x, gold: cleared ? Math.round(a.min * 0.6 * x) : 0, damage: (st.damage[a.boss] || 0) - a.dmg0, boss: a.boss, rank: a.rank, drop: null };
    const b = cast(a.boss);
    if (cleared && b.hp && bossHp(b) <= 0 && !st.defeated.includes(b.id)){ st.defeated.push(b.id); loot.drop = b.drop; loot.defeated = true; }
    st.mana += loot.mana; st.gold += loot.gold;
    cleared ? st.clears++ : st.retreats++;
    st.log.unshift({ day: today(), type: a.type, rank: a.rank, mins, cleared }); st.log.length = Math.min(st.log.length, 100);
    st.active = null; save(); return loot;
  }
  const retreat = () => TYPES[st.active?.type]?.retreat ? finish(false) : null;
  function encounter(){ if (st.active){ st.active.encounters++; save(); } }

  /* ---------- Gate Pass: an intention is the price of entry (docs/11 §5.1) ---------- */
  const passesToday = () => st.passes[today()] || 0;
  const holdMs = () => passesToday() >= 2 ? 6000 : 3000;
  function issuePass(app, intention, minutes){
    st.passes = { [today()]: passesToday() + 1 };
    st.pass = { app, intention: String(intention).slice(0, 120), minutes, start: Date.now() }; save(); return st.pass;
  }
  function endPass(early){ const p = st.pass; st.pass = null; if (early) st.mana += 2; save(); return p; }

  /** A boss defeated elsewhere (a Guild Raid): marks it defeated so its shadow becomes known. True if it was new. */
  function claim(id){ if (st.defeated.includes(id)) return false; st.defeated.push(id); save(); return true; }
  function reset(){ st = blank(); save(); }
  return { RANKS, RED, TYPES, CAST, DRAIN, guardFor, cast, get state(){ return st; }, claim, reload(){ st = load(); }, nextBoss, bossHp, woundCap,
           enter, tick, finish, retreat, encounter, elapsedMin, remainingMs,
           passesToday, holdMs, issuePass, endPass, reset, KEY };
})();
