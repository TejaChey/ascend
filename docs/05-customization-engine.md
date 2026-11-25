# 05 — The Customization Engine

**How any new habit, skill, to-do or checker plugs into progress, and how it's shown.**

**Branch:** `feat/flywheels` · **Implements:** PRD §5.2, §5.3, §5.14, §12, §13

---

## 0. The problem this solves

You'll keep adding things: a new habit (skincare), a new skill (guitar, Japanese), one-off to-dos (submit form), a new way to check progress (a gym NFC tag). Every gamified tracker breaks the same way when you do:

1. **XP inflation.** Ten tiny habits earn more than one hard one, so leveling becomes meaningless.
2. **Overload.** Adding things is free, so the daily list grows until it collapses.
3. **Retroactive damage.** Changing a rule or weight silently rewrites your history.
4. **Unfair difficulty.** "Drink water" and "2 DSA problems" pay the same.
5. **No place to show it.** New things just become another checkbox row.

The engine below fixes all five with **one generic model, one fixed daily budget, adaptive difficulty, an append-only history, and a pluggable verifier system.**

---

## 1. One model for everything: the Trackable

```kotlin
data class Trackable(
    val id: TrackableId,
    val kind: Kind,                 // HABIT, SKILL, TODO, LIMIT, PROJECT
    val name: String,
    val measurement: Measurement,   // how "done" is measured
    val schedule: Schedule,         // when it is due
    val verifiers: List<VerifierRef>, // how it is checked (ordered by preference)
    val gateId: GateId?,            // which life area
    val statMap: Map<Stat, Double>, // the Forge gives one ability at 1.0, read from the name; splits like {INT: 0.8, AGI: 0.2} stay valid data
    val effortMinutes: Int,         // user's estimate, calibrated later
    val intention: String?,         // "When ___, I will ___ at ___"
    val lifecycle: Lifecycle,       // DRAFT, TRIAL, ACTIVE, PASSIVE, ARCHIVED
    val ruleVersion: Int,
)
```

| Kind | What it is | Example | Where it lives |
|---|---|---|---|
| **HABIT** | Recurring action | Take B12, physio routine, 2 DSA problems | Daily Quest objectives |
| **SKILL** | Open-ended mastery with its own level | Guitar, Japanese, system design | Skills tab + feeds Daily Quest when practiced |
| **TODO** | One-off task | Book dentist, pay EMI, submit form | Side Quests (or Emergency Quest if a real deadline) |
| **LIMIT** | "At most" (bad habit) | Reels ≤ 30 min/day, ≤ ₹500 impulse/week | Boss HP for a Hollow Lord + Daily objective |
| **PROJECT** | Multi-step goal with milestones | 100 DSA problems, clear placements | A Gate (with a boss = completion) |

### 1.1 Measurement types

| Type | Credit `c` (0–1, up to ~1.2 with the overachievement bonus) | Example |
|---|---|---|
| `BOOLEAN` | 0 or 1 | Took meds |
| `COUNT(target)` | `min(v/target, 1)` + overachievement bonus (below) | 2 DSA problems |
| `DURATION(target)` | same as COUNT, in minutes | 45 min focus |
| `QUANTITY(target, unit)` | same, any unit | 2,500 kcal, 8 glasses |
| `AT_MOST(limit)` | `1` if `v ≤ limit`, else `max(0, 1 − (v − limit)/limit)` | Reels ≤ 30 min |
| `CHECKLIST(steps)` | fraction of steps done | Skincare: cleanse, ketoconazole, moisturize |
| `SCALE(1–5)` | **no credit, never scored** | Mood, energy, which only feed Condition (PRD Law 4: feelings are never points) |

**Overachievement bonus** (rewards going beyond, with diminishing returns so nobody grinds one habit):
```
r = v / target
c = min(r, 1) + 0.2 · (1 − e^(−(r − 1)))   for r > 1, so c tops out near 1.2
```

### 1.2 Schedules

`DAILY` · `WEEKDAYS(set)` · `TIMES_PER_PERIOD(n, days)` (e.g. 3× per 7 days) · `EVERY_N_DAYS(n)` · `WINDOW(start, end)` (e.g. meds 08:00–10:00) · `DEADLINE(date)` (to-dos, re-tests, EMI).

**Status (prototype):** built are `DAILY`, `WEEKDAYS` (chosen days, 0 = Sunday), `EVERY_N_DAYS` (counted from the day the quest was forged), `TIMES_PER_PERIOD` (N times in a Monday-to-Sunday week; a quest ticked today stays listed) and `WINDOW` (due every day, locked until its start time on the phone's clock). Calendar days are counted in UTC, so the phone's time zone can't shift them. Not yet: `DEADLINE`; the window's end isn't enforced, a missed window has no penalty, and the System-window alert at the start time needs the Android side.

`frequency f = n / days` is computed for every schedule. It drives the habit-strength math in §4.

---

## 2. XP: a fixed daily budget, split fairly

**The core rule: the day's XP is a fixed pot, and objectives split it.** Adding a 6th tiny habit doesn't print more XP. It takes a share of the same pot. This kills inflation and makes "add more stuff" a trade-off instead of a free win.

### 2.1 The daily pot

| Component | XP |
|---|---|
| Objective pot, **Full** Condition | 100 |
| Objective pot, **Reduced** | 75 |
| Objective pot, **Minimum** | 50 |
| Daily Quest clear bonus (any size) | 50 |
| Rift (focus) time | 1 XP per minute, capped at 180/day |
| Side Quests (to-dos) | capped at 50/day |
| Gate boss / milestone clears | one-off, 200–1,000 |

A consistent user earns roughly **250–350 XP/day**.

A Minimum clear **counts as a full clear** for the Weekly Pool, penalties, titles and records (PRD §5.5, INV-04), but its XP follows the smaller pot: a Minimum day earns 100 XP against 150 for a Full day. Showing up is never penalized, and the XP stays honest about the size of the day.

### 2.2 Splitting the pot

For each objective `i` in today's Daily Quest:

```
weight_i   = difficulty_i × effort_i × lifecycleFactor_i
effort_i   = clamp( sqrt(effortMinutes_i) / sqrt(30), 0.5, 2.0 )
lifecycleFactor = 0.5 if TRIAL else 1.0
XP_i       = pot × (weight_i / Σ weight) × c_i × evidenceMult_i
evidenceMult = 1.0 (Verified ◆), 1.0 (Attested ◇), 0.7 (Claimed ○)
```

`difficulty_i` comes from adaptive calibration (§3), so "drink water" and "2 DSA problems" automatically get very different shares.

### 2.3 Levels (infinite)

```
XP needed to go from level L to L+1 = round(40 × L^1.5)
```

Daily XP is capped (100 objective pot + 50 clear bonus = 150 on a perfect day), so a steeper curve means
levels genuinely slow down instead of being out-ground with more quests.

| Level | XP for the next level | XP to reach it | ≈ perfect days to reach it |
|---|---|---|---|
| 5 | 447 | 681 | ~5 |
| 10 | 1,265 | 4,442 | ~30 |
| 20 | 3,578 | 26,855 | ~179 |
| 30 | 6,573 | 75,613 | ~504 |
| 50 | 14,142 | 275,808 | ~1,839 |
| 100 | 40,000 | 1,580,055 | ~10,534 |

No cap. Steepened from L^1.3 on 2026-11-08 at the user's request. Players who already had XP keep the
old cost up to the end of their current level (`player.curveFrom`), so no level or bar goes backwards
(INV-01). Between levels, faster progress (Demon Castle floors, boss HP, Gates, shadows) keeps the
long levels from feeling stalled. All constants live in a versioned `RuleSet` (§5) so they can be tuned without touching history.

### 2.4 Stats

```
statPoints[s] += XP_i × statMap_i[s]          (append-only)
displayedStat[s] = floor( sqrt(statPoints[s]) ) (readable numbers that keep rising)
```

Stats are **monotonic once the day closes** (PRD INV-01). Within the open day they follow today's progress. A new habit tagged `{VIT: 1.0}` starts feeding VIT the day it's added, and old VIT stays where it was.

**Auto-tagging:** the template library (§7) pre-fills `statMap`. Custom trackables get a suggestion from keywords ("gym" → STR 0.8 / VIT 0.2) and the user confirms with a slider.

---

## 3. Adaptive difficulty: Elo for habits

Each objective is treated like an opponent in a match. Each day is one match.

```
R_player[domain]  starts at 1000 (domain = the Gate)
R_task            starts at 1000 + (user difficulty pick: easy −200, normal 0, hard +200)

E = 1 / (1 + 10^((R_task − R_player) / 400))   # expected clear probability
S = c                                          # actual credit today, 0..1
R_task   ← R_task   − K × (S − E)              # K = 16
R_player ← R_player + K × (S − E)

difficulty = clamp( 2^((R_task − R_player) / 400), 0.5, 2.0 )
```

**What this produces:**
- A habit you *always* clear drifts **easier**, so its share of XP shrinks. Meanwhile your domain rating rises.
- A habit you *rarely* clear drifts **harder**, so clearing it pays more.
- When an objective's difficulty drops below 0.7 for 14 days, the System offers a **Quest Upgrade**: `[Quest upgrade available: DSA problems 2 → 3. Accept?]`. That's progressive overload, suggested, never forced.
- When it rises above 1.6, the System offers a **Quest Split**: `[This objective may be too large. Split into two?]`

This is the same family of model chess uses for players and adaptive-learning products use for question difficulty. It keeps the user in the "flow channel": challenge tracks skill.

---

## 4. Habit strength ("Momentum") and graduation

Separate from XP and stats (which only rise), each habit has an **honest current-strength** number, like Condition in the PRD. It uses the exact formula from **Loop Habit Tracker** (`uhabits`, ~10k★), verified from its source:

```kotlin
// iSoron/uhabits — Score.compute()
val multiplier = 0.5.pow(sqrt(frequency) / 13.0)
var score = previousScore * multiplier
score += checkmarkValue * (1 - multiplier)
```

- For a daily habit, `multiplier ≈ 0.948`: a 13-day half-life. One missed day barely moves it. A missed month shows honestly.
- **It never resets to zero** and has no streak cliff. That matches the evidence that a single missed day doesn't materially disrupt habit formation (Lally et al., 2010).
- Shown as a **Momentum flame** on each habit: bright, steady, flickering, embers. The flame is the *habit's* state, never the user's worth, and never lowers stats.

**Graduation to Passive Skill** (PRD §5.14):
```
lifecycle == ACTIVE  &&  age ≥ 60 days  &&  momentum ≥ 0.85 for 14 consecutive days
```
From zero, perfect daily practice reaches 0.85 in ~36 days. The 60-day age rule lines up with the habit-automaticity literature (median ~66 days).

---

## 5. History: append-only events, versioned rules

**Everything is derived from an append-only event log.** Nothing is ever updated in place.

```kotlin
sealed interface Event { val at: Instant; val ruleVersion: Int }
data class TrackableCreated(...)      : Event
data class TrackableEdited(...)       : Event   // stores the diff
data class QuestIssued(...)           : Event
data class EvidenceRecorded(...)      : Event   // raw value + source + tier
data class ObjectiveCredited(...)     : Event   // c, XP, stat deltas (computed once, stored)
data class QuestCleared(...)          : Event
data class PenaltyIssued(...)         : Event
data class PenaltyExpunged(...)       : Event
data class RuleSetActivated(...)      : Event
// … one per state change
```

**Why this matters for customization:**
- **Edits and new trackables only affect the future.** `ObjectiveCredited` stores the XP computed *at the time*, under the rule version active then. Changing a weight tomorrow can't rewrite yesterday (PRD INV-17).
- **Rule tuning is safe.** A new `RuleSet` (say, a changed level curve) applies forward. If a recompute would ever *lower* a monotonic value, the projection keeps the higher one ("grandfathering"), which enforces INV-01 mechanically.
- **Export is trivial.** The event log *is* the export. Any other tool can replay it.
- **The Chronicle** (story Layer 4) is generated by reading events, so it can never claim something that didn't happen (INV-14).

**Projections** (read models rebuilt from events, cached in SQLite): `PlayerState`, `StatTotals`, `MomentumByTrackable`, `EloRatings`, `GateProgress`, `BossHp`, `EchoArmy`, `ChronicleWeek`.

---

## 6. Checkers: the Verifier plugin system

A **Verifier** is anything that can produce evidence that a trackable happened.

```kotlin
interface Verifier {
    val id: String
    val tier: EvidenceTier                       // VERIFIED, ATTESTED, CLAIMED
    val supports: Set<MeasurementType>
    fun requiredPermissions(): List<PermissionSpec> // each with its own disclosure screen
    suspend fun collect(t: Trackable, window: TimeWindow): List<Evidence>
}

data class Evidence(
    val value: Double, val unit: Unit?,
    val observedFrom: Instant, val observedTo: Instant,
    val source: String, val tier: EvidenceTier,
    val ref: String?                              // URL, photo id, session id
)
```

### 6.1 Built-in verifiers

| Verifier | Tier | Measures | Notes |
|---|---|---|---|
| **Manual tap** | ○ Claimed | Boolean, count | Always available fallback |
| **Manual + detail** | ◇ Attested | Any | User adds a URL, note or number |
| **Rift timer** | ◆ Verified | Duration | Cheyme's own focus session |
| **Screen time** (`UsageStatsManager`) | ◆ Verified | AT_MOST, duration | Reels/games limits → Scroll Wraith HP |
| **Health Connect** | ◆ Verified | Steps, exercise sessions, sleep, weight | Android. HealthKit on iOS |
| **Codeforces API** | ◆ Verified | Problems solved | Official public API |
| **GitHub API** | ◆ Verified | Commits, PRs | Projects, portfolio |
| **LeetCode** | ◇ Attested | Problem URL | No official public API, so no scraping |
| **Photo proof** | ◇ Attested | Boolean | Stored on-device only, never analyzed for looks |
| **NFC / QR tag** | ◆ Verified | Boolean, presence | Tap a ₹20 NFC sticker on the gym door or desk. Cheap, very hard to fake |
| **Geofence** | ◆ Verified | Presence + duration | "Was at gym ≥ 40 min". Opt-in, coarse, on-device |
| **Calendar** | ◇ Attested | Event attended | Doctor visits, physio, classes |
| **Local intent API** | configurable | Any | Other apps (Tasker, Automate, your own scripts) send `cheyme.intent.LOG` with a per-integration token. Power-user extensibility without a server |

### 6.2 Combining evidence

- **Same trackable, same day, multiple verifiers:** the highest tier wins for the credit multiplier. Additive values (minutes, steps) are merged across **non-overlapping time ranges** only, so the same workout from Health Connect and a manual log isn't double-counted.
- **Verifier fails or permission revoked:** the trackable silently falls back to Attested/Claimed. Nothing breaks, nothing is penalized.
- **Late evidence** (e.g. sleep syncs at 10:00 for last night) is credited to the correct day, up to 36 hours back.

### 6.3 Adding a new verifier

One Kotlin class implementing `Verifier`, registered in `VerifierRegistry`, plus a disclosure screen if it needs a permission. No changes to scoring, quests or display. They consume `Evidence` generically.

---

## 7. What happens when you add something new — the lifecycle

```
DRAFT ──create──▶ TRIAL (7 days) ──auto──▶ ACTIVE ──graduate──▶ PASSIVE
                     │                       │                     │
                     └──────── archive ──────┴──────── archive ────┘──▶ ARCHIVED
```

| Stage | Behavior |
|---|---|
| **TRIAL** (first 7 days) | Half weight in the XP split. **Never triggers a Penalty.** Shown with a "Trial" tag. Lets the System calibrate effort and difficulty before it counts |
| **ACTIVE** | Full weight. Part of Daily Quest. Penalties per Strictness |
| **PASSIVE** | Leaves the Daily list, checked weekly. Keeps contributing to stats at 50% weight. Becomes a Passive Skill on the Status Window |
| **ARCHIVED** | Hidden. **All history, XP and stats kept forever.** Can be restored |

**Removing a quest is retiring it.** It leaves the Daily Quest from 04:00 the next day, so today stays as it is; its XP, stats and history are kept; and it can be restored from the Forge page. There is no permanent delete.

### 7.1 Capacity check (the anti-overload gate)

When the user adds a HABIT and today's Daily Quest already has **5 objectives** (PRD §5.3):

```
[Quest capacity reached: 5/5.]
Choose one:
  · Replace an objective          (it moves to Side Quests)
  · Make "Morning Meds" passive  (Momentum 0.91, eligible)
  · Add as a weekly objective instead
```

Opening a new **PROJECT** hits the 3-Gate cap the same way (seal one or clear one).

### 7.2 Impact preview (answers "how will this affect my progress?")

Before saving, the "Forge a Quest" flow shows the effect:

```
[New objective: Guitar practice · 20 min]
Daily pot split (Full Condition):
   DSA problems     38 → 31 XP
   Physio routine   27 → 22 XP
   Meds             14 → 12 XP
   Rift (focus)     21 → 17 XP
 + Guitar           —  → 18 XP   (Trial: 9 XP for 7 days)
Stats fed: AGI 0.3 · PER 0.2 · new Skill "Guitar"
Penalty: none during Trial
```

Nothing hidden. That's the Codex principle (PRD Law 6) applied to customization.

---

## 8. Skills — learning something new

Skills get their **own level track** on top of feeding stats, because "I'm Level 23 at guitar" means something different from overall level.

### 8.1 Skill XP and mastery curve

```
skillXP += practiceMinutes × qualityFactor   (qualityFactor 0.75–1.25 from a 1-tap "how focused?" rating)
```

Mastery levels use the classic MMO curve (RuneScape-style), where XP per level roughly doubles every 7 levels. It's famous for feeling generous early and legendary late:

```
mmoXp(L)      = floor( (1/4) × Σ_{l=1}^{L−1} floor(l + 300 × 2^(l/7)) )   # classic curve
xpForLevel(L) = mmoXp(L) / 4                                             # Cheyme scaling so minutes map sensibly
# e.g. Lv 10 ≈ 290 min (~5h), Lv 50 ≈ 25,300 min (~420h)
```

| Mastery tier | Levels | Roughly |
|---|---|---|
| Novice | 1–9 | first weeks |
| Apprentice | 10–29 | months |
| Adept | 30–49 | serious hobbyist |
| Expert | 50–69 | hundreds of hours |
| Master | 70–89 | years |
| Grandmaster | 90–99 | lifetime |
| Beyond | 100+ (prestige stars) | no cap |

### 8.2 Skill trees

Each skill can have a **tree of milestones** (a DAG). Nodes unlock when prerequisites clear:

```
DSA
 ├─ Arrays & Hashing ─┬─ Two Pointers ── Sliding Window
 │                    └─ Stack ── Monotonic Stack
 ├─ Binary Search
 ├─ Linked Lists ── Trees ─┬─ Tries
 │                         └─ Heaps ── Graphs ── Advanced Graphs ── DP
```

- Templates for common skills ship pre-built (DSA topic tree modeled on the public study-plan structure in *tech-interview-handbook*, gym progressions, language CEFR levels A1→C2).
- Custom skills: user adds nodes, and the System suggests a split when a node is too big.
- Clearing a node: skill XP bonus + a storylet hook + possibly an Echo ("Sliding Window — inscribed").

### 8.3 Display

A new skill gets an **acquisition ceremony**: `[Skill acquired: Guitar · Lv. 1]` with the ink-in animation. It then appears in:
1. **Skills tab:** card with mastery level, XP bar, Momentum flame, tree.
2. **Status Window:** top 3 skills shown under stats.
3. **Daily Quest:** as an objective when scheduled.
4. **Stat chips:** which stats it feeds.
5. **Chronicle:** first practice, tier-ups, node clears.

---

## 9. To-dos (Side Quests and Emergency Quests)

```
sideQuestXP = clamp(effortMinutes, 5, 240)^0.7 × difficulty   (daily Side Quest XP capped at 50)
```

- **Real deadlines** (EMI, re-test, OA, form) become **Emergency Quests**, shown with their true deadline. Never invented urgency.
- **Overdue to-dos don't grow in value or color** (unlike Habitica, where tasks turn redder the longer you miss them). After 7 days overdue, the System asks once: `[Side Quest stale: "Book dentist". Do today · Reschedule · Drop]`. Dropping is a legitimate choice (and progresses the *Gatekeeper* title).
- **Big to-dos** can be split into a CHECKLIST for partial credit.
- Overdue to-do count feeds **the Tomorrow Titan's HP**, so the backlog is visible as an enemy, not as shame.

---

## 10. Limits (bad habits) → Boss battles

A LIMIT trackable can be bound to a **Hollow Lord**, whose HP is computed from the limit's data:

| Lord | HP formula (weekly) |
|---|---|
| Scroll Wraith | `Σ max(0, entertainmentMinutes_day − budget_day)` |
| Rinasarpa | `remainingScheduledDebt − Σ cooldownSurvivedItems × bonus` (EMI schedule is the only source that can raise it) |
| Tomorrow Titan | `Σ overdueTodos × daysOverdue` (capped) |
| Thousand-Handed | `count(open commitments untouched ≥ 14 days)` |
| Gravewarden | `weeklyBaseHp − Σ manaDrainLogs × damagePerLog` (restored each Sunday) |

**Honest-logging rule:** only Verified sources (◆ screen time, the EMI schedule, the app's own to-do records) may *increase* boss HP. Self-reported evidence (◇/○) may only *decrease* it. If logging a rumination or an impulse buy made the boss stronger, users would stop logging, and the data would vanish where it's most needed.

Boss HP **can go back up** from verified data. That's the honest state of the enemy. The player's own stats, level and Echoes never go down. Every logged improvement plays a damage animation with the real number (`−45 · Rift cleared`).

---

## 11. Template library (so adding things takes 10 seconds)

Each template = name + measurement + schedule + default verifier + stat map + effort + Gate + intention prompt.

| Template | Measurement | Verifier | Stats |
|---|---|---|---|
| DSA problems | COUNT 2/day | Codeforces API / LeetCode URL | INT 0.9, AGI 0.1 |
| Meds (B12, D, isotretinoin) | BOOLEAN, WINDOW | Manual (+ photo option) | VIT 1.0 |
| Physio routine | CHECKLIST | Manual | STR 0.7, VIT 0.3 |
| Gym session | DURATION 40 | Health Connect / NFC / geofence | STR 0.8, VIT 0.2 |
| Sleep by 00:30 | BOOLEAN | Health Connect sleep | VIT 1.0 |
| 3 meals | COUNT 3 | Manual | VIT 1.0 |
| Reels limit | AT_MOST 30 min | Screen time | PER 0.5, AGI 0.5 |
| Skincare | CHECKLIST | Manual | VIT 0.6, PER 0.4 |
| Reach out to someone | BOOLEAN weekly | Manual (sent, not replied) | BND 1.0 |
| Taste Log | COUNT 1/week | Manual + photo | PER 1.0 |
| Learn a language | DURATION 15 | Manual / timer | INT 0.7, PER 0.3 (+ Skill) |
| Job applications | COUNT 3/week | Manual + URL | INT 0.6, BND 0.4 |

---

## 12. Research basis

| Mechanic | Borrowed from | What we changed |
|---|---|---|
| Habit strength EMA | **Loop Habit Tracker** (`uhabits`), formula verified in source | Shown as Momentum flame. Drives graduation |
| Habit/Daily/To-do/Reward split | **Habitica** data model | Removed HP damage and the growing-redness pressure on missed tasks |
| Exponential level thresholds | **Google Maps Local Guides** (levels at 0 / 15 / 75 / 250 / 500 / 1.5k / 5k / 15k / 50k / 100k points) | Infinite polynomial curve, since Local Guides caps at level 10 |
| Mastery curve | MMO skill curves (RuneScape-style doubling every ~7 levels) | Scaled to practice minutes, uncapped prestige |
| Adaptive difficulty | **Elo** rating system | Applied per objective vs. per-domain player rating |
| Partial credit | **mhabit** smart scoring (grounding research) | Generalized to all measurement types |
| Event log + projections | Event sourcing pattern | Enforces monotonic invariants and non-retroactive rule changes |
| Single-missed-day tolerance | Lally et al. (2010) | No streak resets anywhere |

## Sources
- [uhabits `Score.kt`](https://github.com/iSoron/uhabits/blob/master/uhabits-core/src/jvmMain/java/org/isoron/uhabits/core/models/Score.kt)
- [Google Local Guides — points, levels & badging](https://support.google.com/maps/answer/6225851?hl=en)
- [Habitica scoring commit (0.9747^value)](https://github.com/HabitRPG/habitica/commit/f2185a91bde554c7eb22cd6bdfc1ef9227f1e765), [Habitica FAQ on red tasks](https://translate.habitica.com/api/components/habitica/faq/monolingual_base/?format=api)
- Lally, van Jaarsveld, Potts & Wardle (2010), *European Journal of Social Psychology*.
