/* Demo mode: open index.html?demo=1 in a desktop browser (never in the app).
 *   - a clock you can move forward (the whole app reads Date, so days, weeks and Gate hours follow it),
 *   - a lived-in profile: about 24 days of quests, Level 9, gold, items, some bosses and shadows,
 *   - a DEMO button with a test panel: time, quests, gold and items, any window, reset.
 * index.html loads this before engine.js only when ?demo=1 and there is no phone bridge. It writes saved
 * state the same way the app does (localStorage "cheyme.*"), so everything the panel shows is real. */
(() => {
  const OFFSET = "cheyme.demo.offsetMs", SEEDED = "cheyme.demo.seeded.v1";
  const RealDate = Date, realNow = RealDate.now.bind(RealDate);
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  let off = +get(OFFSET) || 0;
  window.CHEYME_DEMO = true;
  window.DEMO_DRAIN_APPS = ["Instagram", "YouTube", "X", "Reddit", "Snapchat", "Facebook", "Netflix"];   // what the phone's Drain list would hold
  window.DEMO_DRAIN = [38, 55, 41, 20, 62, 47, 33, 29, 44, 51, 36, 25, 31, 22].map((minutes, i) => ({ day: i, minutes }));

  /* ---------- the clock ---------- */
  class DemoDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(realNow() + off); else super(...a); }
    static now() { return realNow() + off; }
  }
  window.Date = DemoDate;
  const shift = ms => { off += ms; set(OFFSET, String(off)); location.reload(); };
  const goTo = (h, m) => { const d = new DemoDate(); const t = new RealDate(d); t.setHours(h, m, 0, 0);
    if (t.getTime() < d.getTime() - 3e5) t.setDate(t.getDate() + 1); shift(t.getTime() - d.getTime()); };

  /* ---------- saved state, edited the way the app saves it ---------- */
  const edit = (key, fn) => { let s = {}; try { s = JSON.parse(get(key)) || {}; } catch {} fn(s); set(key, JSON.stringify(s)); };
  // Gates and Engine are top-level consts of other scripts: visible by name, not as window properties.
  const gates = fn => { edit("cheyme.gates.v1", fn); if (typeof Gates !== "undefined") Gates.reload(); };
  const engine = fn => { edit("cheyme.engine.v1", fn); if (typeof Engine !== "undefined") Engine.reload(); };

  /* Called by index.html right after seed(): the first run builds the profile; later runs leave it alone. */
  window.demoSeed = () => {
    if (get(SEEDED) === "1") return;
    set("cheyme.setup", "1");
    const created = dayKeyAgo(30);
    const quest = spec => Engine.create({ kind: "habit", createdDay: created, ...spec });
    // The app's starter quests (Push-ups, Read, Drink water...) are already planted by seed(); these are extra kinds to try.
    const meds = quest({ name: "Morning stretch", measurement: { type: "boolean" }, statMap: { VIT: 1 }, effortMinutes: 5 });
    const circuit = quest({ name: "Home workout", measurement: { type: "checklist", items: [
      { name: "Push-ups", target: 45, step: 15 }, { name: "Squats", target: 40, step: 10 }, { name: "Plank (sec)", target: 90, step: 30 }] },
      statMap: { STR: 0.6, VIT: 0.4 }, effortMinutes: 25 });
    const study = quest({ name: "Deep study block", measurement: { type: "duration", target: 45, unit: "min", step: 15 }, statMap: { INT: 1 },
      schedule: { type: "window", start: "18:00", end: "20:00" }, effortMinutes: 45 });
    const all = Engine.state.trackables.filter(t => t.lifecycle === "active");   // the starters and the extras above
    // 24 days of history: most days perfect, a few missed, so the streak, the heat map and the level look lived in.
    const missed = new Set([6, 13, 17]);
    for (let n = 24; n >= 1; n--) {
      if (missed.has(n)) continue;
      const day = dayKeyAgo(n);
      for (const t of all) Engine.log(t.id, fullTaskValue(t), day);
    }
    gates(g => {
      g.gold = 520; g.mana = 60; g.clears = 12; g.retreats = 2;
      g.defeated = ["raikan", "cerberus"];
      g.cards = Array.isArray(g.cards) ? g.cards : [];
      ["l-soldier", "l-ant", "m-knight"].forEach(id => { if (!g.cards.includes(id) && !g.defeated.includes(id)) g.defeated.push(id); });
      g.inv = { ...(g.inv || {}), key: 1, rune: 2 };
      g.damage = { ...(g.damage || {}), igris: 60 };
      g.log = [{ day: dayKeyAgo(1), type: "instant", rank: "D", mins: 25, cleared: true }, { day: dayKeyAgo(2), type: "instant", rank: "C", mins: 45, cleared: true },
        { day: dayKeyAgo(4), type: "instant", rank: "D", mins: 25, cleared: false }];
    });
    set(SEEDED, "1");
  };

  /* ---------- the DEMO panel ---------- */
  const css = `#demoBtn{position:fixed;z-index:99998;left:8px;top:calc(env(safe-area-inset-top,0px) + 8px);height:32px;padding:0 12px;border-radius:16px;border:1px solid rgba(155,231,255,.6);
    background:rgba(4,16,31,.88);color:#dff6ff;font:600 12px/1 system-ui,sans-serif;letter-spacing:.08em}
    #demoSheet{position:fixed;z-index:99999;left:0;right:0;bottom:0;max-height:62vh;overflow:auto;padding:12px 14px calc(env(safe-area-inset-bottom,0px) + 14px);
    background:rgba(6,12,24,.97);border-top:1px solid rgba(155,231,255,.5);color:#e6f2ff;font:13px/1.35 system-ui,sans-serif;display:none}
    #demoSheet.on{display:block}#demoSheet h4{margin:12px 0 6px;font:600 11px/1 system-ui,sans-serif;letter-spacing:.1em;color:#7cc8ff;text-transform:uppercase}
    #demoSheet h4:first-child{margin-top:0}#demoSheet .row{display:flex;flex-wrap:wrap;gap:6px}
    #demoSheet button,#demoSheet select{min-height:36px;padding:0 10px;border-radius:8px;border:1px solid rgba(155,231,255,.4);background:rgba(20,40,70,.7);color:#e6f2ff;font:13px system-ui,sans-serif}
    #demoSheet .note{opacity:.7;margin:6px 0 0}`;
  const WINDOWS = ["arrived", "quest", "clear", "levelup", "windowopen", "encounter", "drain", "passend", "pzone", "mana", "lantern", "arise", "guildnote"];
  const clockText = () => new DemoDate().toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) +
    (off ? ` (${off > 0 ? "+" : ""}${(off / 864e5).toFixed(1)} days)` : "");
  const redraw = () => { try { typeof rerender === "function" && rerender(); } catch {} };
  const actions = {
    next: () => shift(864e5), week: () => shift(7 * 864e5), night: () => goTo(2, 0), morning: () => goTo(7, 0), evening: () => goTo(18, 30), back: () => { off = 0; set(OFFSET, "0"); location.reload(); },
    doAll: () => { for (const t of Engine.todaysObjectives()) Engine.log(t.id, fullTaskValue(t)); location.reload(); },
    undo: () => { for (const t of Engine.todaysObjectives()) Engine.log(t.id, emptyTaskValue(t)); location.reload(); },
    level: () => { engine(s => { const need = Engine.levelInfo().need - Engine.levelInfo().into; s.player.xpTotal += need; }); location.reload(); },
    gold: () => { gates(g => { g.gold = (g.gold || 0) + 500; }); redraw(); },
    items: () => { gates(g => { for (const k of Object.keys(g.inv || {})) g.inv[k] = Math.max(g.inv[k] || 0, 2); }); redraw(); },
    finishGate: () => { gates(g => { if (g.active) g.active.start -= 36e5 * 3; }); try { typeof settleGate === "function" && settleGate(); } catch {} location.reload(); },
    capReset: () => { gates(g => { g.entered = {}; }); redraw(); },
    reset: () => { try { Object.keys(localStorage).filter(k => k.startsWith("cheyme.")).forEach(k => localStorage.removeItem(k)); } catch {} location.href = location.pathname + "?demo=1"; },
  };
  function mountPanel() {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const btn = document.createElement("button"); btn.id = "demoBtn"; btn.textContent = "DEMO"; btn.type = "button";
    const sheet = document.createElement("div"); sheet.id = "demoSheet";
    const b = (label, fn) => `<button type="button" data-d="${fn}">${label}</button>`;
    sheet.innerHTML = `<h4>Clock</h4><div class="note" id="demoClock"></div><div class="row">${b("+1 day", "next")}${b("+7 days (weekly review)", "week")}${b("02:00 (Gate hours closed)", "night")}${b("07:00", "morning")}${b("18:30 (study window)", "evening")}${b("Back to now", "back")}</div>
      <h4>Quests and level</h4><div class="row">${b("Finish today's quests", "doAll")}${b("Undo today", "undo")}${b("+1 level", "level")}</div>
      <h4>Gates, gold, items</h4><div class="row">${b("+500 gold", "gold")}${b("Fill items to 2", "items")}${b("Finish active Gate (it ends while away)", "finishGate")}${b("Reset today's Gate cap", "capReset")}</div>
      <h4>Windows</h4><div class="row"><select id="demoWin">${WINDOWS.map(w => `<option>${w}</option>`).join("")}</select>${b("Show here", "showWin")}${b("Show over another app", "showOver")}</div>
      <h4>Data</h4><div class="row">${b("Reset the demo profile", "reset")}</div>
      <p class="note">Phone only, not testable here: the floating pill, the real pop-ups over other apps, Drain walls, the overnight watcher, gyroscope tilt, haptics, real Drain minutes.</p>`;
    sheet.addEventListener("click", e => {
      const k = e.target?.dataset?.d; if (!k) return;
      if (k === "showWin") { const w = document.getElementById("demoWin").value; sheet.classList.remove("on"); try { show(w); } catch (err) { console.log(err); } return; }
      if (k === "showOver") { location.href = `${location.pathname}?overlay=1&v=${document.getElementById("demoWin").value}&demo=1`; return; }
      actions[k]?.();
    });
    btn.onclick = () => { sheet.classList.toggle("on"); const c = document.getElementById("demoClock"); if (c) c.textContent = clockText(); };
    document.body.append(btn, sheet);
    if (/[?&]overlay=1/.test(location.search)) document.documentElement.style.background = "linear-gradient(160deg,#1b1f2b,#0b0d14)";
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountPanel); else mountPanel();
})();
