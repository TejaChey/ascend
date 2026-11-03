# 09 — What's fixed, what's configurable

Cheyme is built for many people, each with different habits, workouts and goals. So the line between **code** (the same for everyone) and **data** (different per person, per group, per release) has to be drawn once and kept.

**Rule:** if two users could reasonably want it different, it's data. If changing it per user would break fairness, safety or the story's meaning, it's code.

---

## 1. Fixed (code, same for everyone)

| Layer | What's fixed | Why |
|---|---|---|
| **The Laws** | Earned progress never decreases, penalties always end, the Lantern always works, no fabrication, no paid relief (PRD §3, §12) | Fairness and safety. These are the product's promise |
| **The engine's mechanics** | Measurement → credit, the fixed daily XP pot, weight = difficulty × effort × trial factor, monotonic stats, level curve shape, Momentum EMA, lifecycle (Trial → Active → Passive → Archived), capacity cap, append-only history | If these changed per user, levels and stats would mean nothing between friends |
| **Loss Ladder shape** | Which rungs exist and that none touch earned progress | Same as the Laws |
| **System window components** | Frame, glass panel, header, motion timeline, sound and haptic *events* (docs/08) | The UI's identity |
| **Safety exits** | Hard-coded exemption list, overlay never over calls/maps/banking, Lantern override | Can't be configured away |

## 2. Configurable (data)

| What | Who sets it | Format | Example |
|---|---|---|---|
| **Trackables** (habits, routines, skills, limits, to-dos) | Each user, via *Forge a Quest* | Trackable JSON (below) | "Pull day: Pull-ups 30, Rows 40, Curls 30 · Tue/Thu/Sat · STR 70% VIT 30%" |
| **Templates / content packs** | Us, coaches, friends who share packs | Array of trackable specs (`templates.js`) | "Gym beginner pack", "Placement prep pack", "Skincare pack" |
| **Schedules** | User | `daily`, `weekdays [0–6]`, `perWeek n` | Push day on M/W/F |
| **Stat mapping** | User (suggested by template) | `{ STR: .7, VIT: .3 }` | Guitar → AGI + SEN |
| **Difficulty and effort** | User, then auto-calibrated | `easy/normal/hard`, minutes | |
| **Verifiers** | User picks per trackable | Verifier IDs | Push-ups counted by camera, gym by NFC tag |
| **Drain apps and Mana** | User's Contract | Package list, costs, allowance | Instagram Reels ×2 |
| **Strictness** | User (Ratchet rules apply) | E–S | |
| **Numbers in RULES** | Us, per release, versioned | `Engine.RULES` | Pot size, clear bonus, trial length |
| **Skins** (names, art, sounds, strings) | Us | Content pack | `canon` (personal) / `cheyme` (Play) |
| **Story** (Seasons, storylets) | Us, per Season | Storylet files | New arc every ~8 weeks |

## 3. How a new habit or workout plugs in

Nothing is coded per habit. The user fills one form, and the engine handles the rest:

```
Forge a Quest (UI)
   │  name, measured as, target, schedule, stats, difficulty, effort
   ▼
Trackable spec (data) ───────────────▶ Engine.create()
   │                                        │
   │  impact preview: how today's           ├─ joins Daily Quest on its days (max 5)
   │  fixed XP pot re-splits                ├─ 7-day Trial: half weight, no penalties
   ▼                                        ├─ each log → credit 0–1.2 → XP share
Daily Quest row / Routine window            ├─ XP × stat map → stat gains
   │  tap to log a set / minutes / done     ├─ all objectives done → clear bonus
   ▼                                        └─ XP crosses threshold → level-up window
Engine.log() → events → windows + sound + vibration
```

### Trackable spec (the whole contract between UI and engine)

```json
{
  "name": "Pull day",
  "kind": "routine",
  "measurement": {
    "type": "checklist",
    "items": [
      { "name": "Pull-ups", "target": 30, "step": 10 },
      { "name": "Rows",     "target": 40, "step": 10 },
      { "name": "Curls",    "target": 30, "step": 10 }
    ]
  },
  "schedule": { "type": "weekdays", "days": [2, 4, 6] },
  "statMap": { "STR": 0.7, "VIT": 0.3 },
  "difficulty": "hard",
  "effortMinutes": 45
}
```

Measurement types: `boolean` (done / not done), `count`, `duration` (minutes), `quantity`, `atMost` (limits like reels), `checklist` (routines: workouts, skincare, physio). Feelings (`scale`) only feed Condition and are never scored.

## 4. What's built now

| Piece | Where | State |
|---|---|---|
| Engine (rules, credit, pot split, stats, levels, lifecycle, impact preview) | `prototype/system-window/engine.js` | Working, data saved in the browser |
| Templates (11 starter quests incl. Push day and Physio routines) | `prototype/system-window/templates.js` | Working |
| Windows: Status, Daily Quest, Routine, Forge a Quest, Acquired, Clear, Level up | `prototype/system-window/index.html` | Working |
| Over-any-app pop-ups (Watcher, overlay, bridge, device setup) | `android/` | Written, **not yet built** (no Android SDK on this Mac) |

## 5. Not yet built (next)

- Elo difficulty calibration and Momentum (logic specified in docs/05, needs day rollover)
- Penalty Quest and Loss Ladder driven by real missed days
- Verifiers beyond manual taps (Health Connect, screen time, NFC)
- Sharing content packs between friends (export/import a pack file)
- Port the engine to Kotlin when the native app replaces the WebView shell
