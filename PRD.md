# Cheyme — Product Requirements Document

**A "System" for people the world has stopped giving second chances to.**

| | |
|---|---|
| **Status** | Draft v1.0 — for build |
| **Date** | 2026-11-02 |
| **Codename** | Cheyme (product name TBD — see §9.3, the name cannot contain "Solo Leveling", "Arise", or any character name) |
| **Inspiration** | The *System* trope from *Solo Leveling* (and the wider LitRPG / "gamelit" genre) |
| **Builds on** | `grounding-tools-repo-research.md`, `gamified-repo-addendum.md`, `dark-retention-mechanics-addendum.md` |
| **Primary platform** | Android first (India), iOS second |

---

## 0. Read this first — the verdict in one page

You asked three questions. Short answers:

**1. Would a real company accept this?**
*As first described* (punishment that takes progress away, lock-in, dark patterns, network blocking, Solo Leveling branding): **no.** It would be rejected by app review, by legal, and by any trust-and-safety team before an investor ever saw it. The reasons are concrete: Google Play's accessibility and device-admin rules, India's CCPA dark-pattern guidelines, India's DPDP Act (now in force through phased rules), the EU AI Act's ban on AI that exploits people's economic or social vulnerability, US FTC enforcement (Amazon paid $2.5B in Sept 2025 over Prime dark patterns), and plain copyright/trademark on *Solo Leveling*. Details in §9.

*As redesigned in this PRD:* **yes, it's shippable and fundable**, because every mechanic that made it unacceptable has been replaced by one that does the same psychological job without the harm, and in most cases the replacement is *closer to the actual anime* than the original idea.

**2. Will it actually help?**
**It will help with the behavioral half of the list** (DSA, meds, workouts, phone, money, inconsistency) if the person keeps coming back. **It will not fix the emotional half** (depression, grief, attachment, the father relationship). No app does. For those, its job is to route to humans and keep evidence. The evidence base is in §10, including the uncomfortable part: the median mental-health app keeps **3.3% of users at day 30** (Baumel et al., 2019). The biggest risk to this product is not that it's too soft. It's that the first bad week makes the user quit.

**3. What did I change, and why isn't it a "simple fix"?**
Twelve structural changes, listed in §2. The central one:

> **In *Solo Leveling*, the System never takes a single level away from Jinwoo.** When he skips the Daily Quest, it doesn't delete his progress. It throws him into the Penalty Zone and makes him *survive a harder task*. The punishment is **more work, with a clear end**, not loss. His stats only ever go up.
>
> The original idea copied Habitica and Duolingo (lose HP, lose streak). That isn't the System from the anime. This PRD copies the anime instead.

That one re-reading resolves most of the conflict between "punishing" and "doesn't destroy a depressed person on a bad week."

---

## 1. Problem and persona

### 1.1 The problem

Middle-class people in high-status environments absorb a specific injury: the world visibly forgives the rich and powerful for serious wrongs while punishing ordinary people for small ones. Over time many convert *"the world is unfair"* into *"therefore I am defective."* The result is a stack of health, mental, social, career and money problems that reinforce each other, plus an inner critic that turns every lapse into proof.

Existing tools fail this person in two opposite ways:
- **Gentle wellness apps** (journals, mood trackers) don't create the pressure needed to break years of procrastination. They're abandoned within two weeks.
- **Punishing gamified apps** (Habitica HP, Duolingo streaks) create pressure, then turn the first bad week into another piece of evidence that he's a failure. He quits, and now the app is one more thing he failed at.

**Cheyme's bet:** a System that is **strict, relentless, and fair**: it always assigns the next task, it never lets you off the hook, and it never lies, never humiliates, and never takes away what you've earned.

### 1.2 Primary persona — "the Player"

A composite drawn from real accounts. Names of real people have been removed. The persona isn't a stereotype. Every feature in §6 maps to one of these lines.

**Male, ~21–24, final year of engineering, India, middle-class family, high-status peer group.**

| Area | State |
|---|---|
| **Physical** | Vitamin B12 deficiency (150) and Vitamin D deficiency (14.8), both on treatment. Low WBC/neutrophils awaiting doctor review. Slightly high bilirubin to monitor. Underweight (~62–64 kg at 6 ft). Low energy, crashes after meals. |
| **Skin & hair** | Acne and scars, on isotretinoin. Seborrheic dermatitis. Crown tenderness, shedding, early temple recession, frizzy hair. |
| **Body & posture** | Anterior pelvic tilt, rounded shoulders, forward head, duck feet. Jaw asymmetry, possible bite issue. |
| **Mental & emotional** | Low mood, possibly depression (isotretinoin may be contributing). Harsh self-criticism ("boring," "failure," "repulsive"). Zoning out, word-finding trouble. Rumination and replaying painful memories. Emotional numbness, flat expression. Intrusive sexual thoughts in conversations with women. Grief over two specific people and a lost friend group. |
| **Relationships** | No close friends right now. Needs women's validation to feel okay (anxious attachment). Overshares early for sympathy. Ex keeps trying to make contact. Tension and anger with father. |
| **Career** | ~20 DSA problems done, placements underway, years of procrastination. |
| **Money** | ₹0 balance, washing-machine EMI starting next month, impulse spending. |
| **Habits** | Inconsistent at everything, starts too many things at once, too much phone, reels and games. |
| **Self-image** | Feels plain in photos, doesn't know his own taste or style. |

**What he explicitly wants:** something that *"keeps him locked in all the time"* and *"controls his impulsive distractions"*, the way the System controls Jinwoo.

**What he can't afford:** money (₹0), another failure, or an app that agrees with his inner critic.

### 1.3 Secondary personas

- **The Comeback Player.** Any 18–30 user who loves the System fantasy (anime/manhwa/LitRPG audience, a large and proven market) and wants structure for gym, study or career. Not in crisis. Most of the paying market.
- **The Lapsed Player.** Someone who used the app, fell off for 3+ weeks, and is deciding whether to come back. **This is the most important persona for retention, and almost no product designs for them** (see §2, change #2).

---

## 2. The different perspective — twelve structural changes

These are design shifts that change what the product *is*. A coding agent can't safely improvise any of them later.

| # | Original idea | Re-designed | Why (one line) |
|---|---|---|---|
| 1 | Punishment = losing progress (HP, streak reset, level loss) | **Punishment = a harder task with a clear end** (Penalty Quest) | Canon-accurate. Restitution is motivating, loss after a lapse triggers quitting (abstinence-violation effect). |
| 2 | Design for the streak | **Design for the return.** A dedicated Re-entry Protocol, a title for coming back, and re-entry rate as a core metric | 97% of users lapse. The product that wins is the one people return to, not the one with the longest streaks. |
| 3 | Same difficulty every day | **Capacity-calibrated quests.** A *Condition* meter (sleep, energy, mood, meds) scales the day's quest size | A fixed quest is too easy on good days and impossible on bad ones. Both kill retention. |
| 4 | System is cruel | **The System is the one fair thing in an unfair world.** Rules are public, deterministic, apply equally, and never fabricate | Speaks directly to the core wound: "the world bends rules for the rich." The System bends rules for no one. |
| 5 | System controls you forever | **Graduation via Passive Skills.** Habits that become automatic leave the daily list and become permanent passive skills | Loss-framed incentives stop working once they're removed (Patel 2016). The System has to plan for its own removal. |
| 6 | Failures are remembered | **Echo Army.** Every problem you beat becomes a permanent Echo, a visible army of defeated enemies | The brain archives failures and forgets wins. The army is a memory prosthetic. |
| 7 | Do everything at once | **Gate cap.** Max 3 open Gates (life areas). Ignored gates trigger a *Rift Surge* that forces a decision | Directly attacks "starts too many things" and silent procrastination. |
| 8 | Loss aversion is evil, avoid it | **Loss framing on bonuses only.** A weekly escrow of bonus XP you forfeit by missing days. Base progress is never touched | Loss framing measurably works (45% vs 30% goal days in Patel 2016), so put it where it can't hurt. |
| 9 | Locked in, no escape | **Strictness ratchet (Ulysses contract).** Raising strictness is instant, lowering it takes 72 hours. Safety exit always instant | Gives the "locked in" feeling the user asked for, legally and ethically. |
| 10 | Self-reported XP | **Evidence-tiered stats.** Sensor/API-verified actions count fully, self-reports count and are marked | Prevents the app from becoming a logging game (Goodhart's law). |
| 11 | Monetize like a game | **No Architect.** The business model is forbidden from selling relief from penalties, loot boxes, or ads | In the anime the System secretly served someone else's agenda. Ours can't. |
| 12 | Gamify everything | **Sanctuary.** Grief, intrusive thoughts, specific people and family stay *outside* the game, never scored | Some things are degraded by being turned into points. |

---

## 3. Product principles — "The Laws of the System"

These are user-facing (shown in the Codex, §5.11) **and** engineering invariants (§12).

1. **The System never takes back what you earned.** Levels, stats, titles, Echoes and earned gold never decrease.
2. **The System always gives you the next task.** There is no state, after any lapse, where the app has nothing for you to do.
3. **Every punishment has an end.** Every penalty is a specific task, time-boxed, and fully clears when completed.
4. **The System judges actions, never the Player.** No copy may comment on the user's worth, looks, character or intelligence.
5. **The System never lies.** No fake streak saves, fake urgency, fake social proof, or progress bars that move without data.
6. **The rules are public and the same for everyone.** Every mechanic and number is documented in the Codex. No hidden rules, no paid exceptions.
7. **The door is always open.** Uninstall, export, the safety exit, calls and emergency services always work.
8. **The System's goal is to become unnecessary.** Success is measured by habits that graduate out of it.

---

## 4. The core loop

```
                ┌──────────────────────────────────────────────┐
                │  MORNING: Condition check (20s)              │
                │  sleep · energy · mood · meds taken          │
                └──────────────┬───────────────────────────────┘
                               ▼
                ┌──────────────────────────────────────────────┐
                │  System issues DAILY QUEST                   │
                │  sized to Condition (Full / Reduced / Min)   │
                └──────────────┬───────────────────────────────┘
                               ▼
        ┌───────────── DAY: enter RIFTS (focus blocks, apps shielded)
        │                      │
        │                      ▼
        │        Quest progress auto-verified where possible
        │        (Health Connect, Codeforces/GitHub, screen time)
        │                      │
        ▼                      ▼
   CLEARED ───────────► XP, Gold, stat gains, Weekly Pool kept
        │                      │
        │                      ▼
        │             Shop / world grows / Gate progress
        │
   MISSED ───────────► PENALTY QUEST tomorrow (task, not loss)
                               │
                 cleared ◄─────┴─────► ignored ×3
                    │                       │
              "Penalty survived"      RE-ENTRY PROTOCOL
              (counts as a record)    (5-minute quest, door open)
```

**Weekly:** Sunday Reckoning (5 min): this week's record, Weekly Pool settled, Gates reviewed, Echo Army updated, one honest question.
**Monthly ("Season"):** fresh-start landmark. Quests may be re-sized, progress carries over completely.
**Quarterly:** Rank Evaluation. Photo log, doctor re-tests, Gate review, Passive Skill graduation.

---

## 5. Feature specification

### 5.1 Awakening (onboarding) and the System Contract

**Goal:** within 3 minutes, the user feels *chosen and bound*, and has consented to every mechanic in plain language.

**Flow:**
1. **The Awakening.** Dark screen, System panel slides in:
   `[An unrecorded deed has been found. The Ledger seeks a Bearer. Will you accept?]` → **Accept** / **Not now**. "Not now" is a real option and works.
2. **Status Window reveal.** Level 1, all stats at their *baseline from real data* (§5.2). Not zero. The user is never told they start at nothing.
3. **Choose up to 3 Gates** (life areas, §5.6) from: Body, Vitality, Craft, Coin, Bonds, Self.
4. **Set the first Daily Quest** with System suggestions (§5.3), sized small. *The first week must be easy to clear.* (Endowed-progress and goal-gradient effects.)
5. **Choose Hunter Strictness** (E → S, §5.4.4). Default **D**. S is locked until 30 days.
6. **The System Contract.** One screen per mechanic, in plain language: what happens when you miss, what's blocked in Rifts, how to lower strictness (72h), how the safety exit works (instant), how to export and leave. The user signs by **holding** the seal (2 seconds), not by tapping a checkbox.
7. **Permissions**, each with its own prominent disclosure screen (usage access, notifications, Health Connect, optionally Accessibility). Each is skippable. The app degrades gracefully.
8. **Safety setup** (cannot be skipped, takes 20s): one trusted contact (optional), Tele-MANAS 14416 pre-loaded, "I'm not okay" button shown and explained.

**Acceptance criteria:**
- Contract screens are versioned. A material rule change requires re-consent.
- User can reach the Contract again from the Codex at any time.
- Onboarding completion < 4 minutes median.

### 5.2 Status Window and stats

The Status Window is the home screen. It has two halves that must never be confused:

**A. Stats: permanent, earned, only go up.**

| Stat | Fed by (evidence) | Example quests |
|---|---|---|
| **STR** (Strength) | Workouts, physio exercises | Physio routine, bodyweight circuit, progressive gym log |
| **VIT** (Vitality) | Sleep, meals logged, meds adherence, re-tests done | B12/D taken, 3 meals logged, in bed by 00:30 |
| **AGI** (Agility) | Focus time in Rifts | 2 × 45-min Rift |
| **INT** (Intelligence) | DSA problems, study, applications | 2 DSA problems, 1 mock interview |
| **PER** (Perception) | Self-awareness work: check-ins, Reality Ledger, Mana Drain logs | Morning Condition, Sunday Reckoning |
| **BND** (Bonds) | Connection quests | 1 low-stakes message, 1 group activity/week |

- Stats are computed from **cumulative evidence**, with diminishing returns per day (so 10 hours on one day doesn't beat 1 hour on 10 days).
- **Stats never decrease.** A month off leaves STR exactly where it was.
- **Level** = f(total XP). Rank (E→S) = f(Level + Gate clears). Both monotonic.

**B. Condition: current state, honestly allowed to go up and down.**

| Meter | Source |
|---|---|
| **HP** (physical) | Sleep hours, meals, energy self-report, steps |
| **MP** (mental) | Mood self-report, Mana Drain (rumination) minutes |
| **Fatigue** | Rolling load from last 3 days of quests vs. sleep |

Condition is **not a score of the person**. It's a weather report the System uses to size the day (§5.5). This split mirrors the anime: Jinwoo's stats only rise, while HP/MP/Fatigue fluctuate.

**Evidence tiers:**
| Tier | Badge | Examples | XP |
|---|---|---|---|
| Verified | ◆ | Health Connect workouts/steps/sleep, Codeforces/GitHub API, OS screen-time data | 100% |
| Attested | ◇ | Self-report with a detail (problem URL, photo, note) | 100% |
| Claimed | ○ | Bare tap "done" | 70% |

The point isn't distrust. *The System trusts but records.* The difference stays visible to the user only.

### 5.3 Quests

| Type | Cadence | Canon basis | Spec |
|---|---|---|---|
| **Daily Quest** | Every day | The daily training quest | 3–5 objectives across open Gates, sized by Condition. Resets at a user-chosen hour (default 04:00, not midnight, to avoid a manufactured cliff). |
| **Penalty Quest** | After a missed Daily | The penalty zone | See §5.4. |
| **Emergency Quest** | Event-driven, hard deadline | Emergency quests | Real deadlines only: EMI due date, doctor re-test, placement OA. **Never invented urgency.** |
| **Hidden Quest** | Unannounced, discovered | Hidden quests | Triggered by real behavior worth noticing, e.g. *"You entered a Rift on a Minimum day."* Reward: a title. Deterministic rules, documented in the Codex after discovery. |
| **Gate Quest** | Multi-week | Rift raids | The milestone that clears a Gate (§5.6). |
| **Trial of the Scribe** | Once per arc | Class trial | A major real-world trial chosen by the user: e.g. *"Clear one placement interview loop"* or *"150 DSA problems + 3 mocks."* Clearing it grants a **Class** (§5.7.3). |
| **Re-entry Quest** | After 3+ missed days | — (new) | One 5-minute objective. See §5.4.3. |

**Quest authoring rules:**
- Every objective is **concrete and checkable** ("2 DSA problems on arrays"), never vague ("study more").
- Every Daily Quest has an **implementation intention** field: *"When ___, I will ___ at ___."* (Gollwitzer & Sheeran 2006, average effect d ≈ 0.65.)
- Max 5 objectives per Daily. The System refuses a 6th: *"[Quest capacity exceeded. Remove one objective.]"*

### 5.4 The Punishment Engine

This is the heart of the user's request. The System **is** punishing, through obligation, not destruction.

#### 5.4.1 Penalty Quest (missed Daily Quest)

When a Daily Quest isn't cleared by reset:

```
[WARNING]
Daily Quest: Preparation of the Bearer — FAILED.
A Penalty Quest has been issued.

PENALTY QUEST: The Desert
 · Clear today's Daily Quest.
 · AND enter one 60-minute Rift (apps shielded).
Time limit: until reset.
Reward on clear: Penalty record expunged. Title progress: "Survivor".
```

- A Penalty Quest = **today's Daily + one restitution objective** (a Rift, an extra set, a chore from the backlog).
- Restitution size is **capped at 50% of a Full day** and further reduced by Condition.
- **Clearing it fully expunges the miss** from the active record. The historical log keeps it, labeled "Penalty survived". Survived penalties *count toward a title*: the System respects recovery.

#### 5.4.2 The Ashen Ghats (ignored Penalty Quest)

If the Penalty Quest is also missed, the Player is sent to **the Ashen Ghats** (the penalty zone, named in the story as an endless burning riverbank), a temporary restricted state:

| Restricted while in Zone | Never restricted |
|---|---|
| Shop is closed (no spending Gold) | Levels, stats, gold balance, Echoes, titles |
| World map doesn't grow | Safety exit, Codex, export |
| Gate progress paused | Calls, SMS, maps, banking, settings |
| Daily Pool share for those days forfeited (§5.10) | Re-entry |
| (Strictness ≥ B, opt-in) Entertainment apps shielded in a user-set window | |

**Exit:** clear one Daily Quest (at Condition-adjusted size). The Zone lifts immediately.

#### 5.4.3 Re-entry Protocol (3+ consecutive misses)

**This is the most important retention feature in the product.** Escalating punishment past this point causes abandonment. So at 3 consecutive misses the System *stops escalating* and changes mode:

```
[The Player has gone silent for 3 days.]
[The System does not forget its Player.]

RE-ENTRY QUEST
 · One objective. 5 minutes.
   (e.g. "Take your B12." / "Open one DSA problem and read it.")
Reward: The door reopens. All Ashen Ghats restrictions lifted.
```

- Copy is cold, terse, and **never mentions how long they've been gone** beyond the fact of it.
- On clearing: title progress **"One Who Returned"** (the most common title in the game, deliberately).
- Re-entry is offered via **one** notification at day 3, one at day 7, one at day 30, then never again unless the user re-opens the app. No nagging (a CCPA-specified dark pattern).

#### 5.4.4 Hunter Strictness (user-chosen difficulty)

| Rank | Penalty Quest | Ashen Ghats extras | Rift exit | Unlock |
|---|---|---|---|---|
| **E** | Daily only (no restitution) | Shop closed | Free exit | Default for Minimum Condition |
| **D** *(default)* | +25% restitution | + Gate pause | 10-second hold to exit | Day 1 |
| **C** | +50% restitution | + Pool forfeits ×1.5 | 30-second hold + reason | Day 7 |
| **B** | +50% + 1 Rift | + Entertainment shield in chosen window | Exit costs Rift's reward | Day 14 |
| **A** | +50% + 2 Rifts | + Shield extends to evenings | 2 emergency exits/day | Day 21 |
| **S** | Same as A | + Shield any time outside chosen free hours | 1 emergency exit/day | Day 30, 2 Gate clears |

**The Ratchet (the ethical "locked in"):**
- Raising strictness: **instant**.
- Lowering strictness: requested now, takes effect in **72 hours**. Can be cancelled during the wait.
- **The Lantern (§5.13) overrides everything instantly.** This exception is not negotiable.

#### 5.4.5 What punishment is never allowed to be

- Loss of levels, stats, earned gold, Echoes, titles or world items.
- Public (no one is ever notified of a failure, unless the user has explicitly set up a Party and chosen *per-week* to share).
- Financial: no real-money pledges in v1. (The primary persona has ₹0 runway. A Beeminder-style pledge could be added later, capped, and auto-disabled when Coin Gate runway < 30 days.)
- Humiliating: no typed confessions ("I am weak"), no insult copy, no "your [character] is disappointed".
- Blocking calls, SMS, emergency services, maps, banking, settings or health apps.
- Applied while the Lantern is lit.

### 5.5 Condition calibration

Every morning, a 20-second check (4 taps): sleep (auto from Health Connect if available), energy 1–5, mood 1–5, meds taken (y/n).

| Condition | Daily Quest size | Penalty restitution | Copy tone |
|---|---|---|---|
| **Full** | 100% | per Strictness | Standard |
| **Reduced** | 60% | halved | `[Condition: impaired. Quest adjusted.]` |
| **Minimum** | 1 objective, ≤10 min | none | `[Minimum Quest issued. Clearing it counts as a full clear.]` |

- **A Minimum clear counts as a full clear** for the Pool, penalties, titles and records. Its XP follows the smaller Minimum pot (100 XP vs. 150 for a Full day, see docs/05 §2.1). *Showing up on a bad day is the hardest rep there is, so the System scores it that way.*
- The user can always choose a *bigger* quest than Condition suggests, never a smaller one without going through Condition. This stops gaming without trapping.
- **Anti-gaming:** if Condition is Minimum on more than 10 of 14 days, the System doesn't accuse. It surfaces a Healer's Guild card: *"Your Condition has been low for two weeks. This is worth raising with your doctor."* (Isotretinoin users get a dermatologist-specific line, §5.12.)

### 5.6 Gates and world unlocking

**Gates are life areas.** Each Gate is a portal in the world map with a rank, a boss (milestone), and a rift interior that visibly fills as you progress.

| Gate | Covers (persona) | Example Gate Quest (boss) |
|---|---|---|
| **Body** | Posture, strength, weight, physio | "Attend first physio session + 21 sessions of prescribed routine" |
| **Vitality** | Meds, sleep, meals, deficiencies, skin/hair care | "B12/D: 60 days adherence + re-test done" |
| **Craft** | DSA, placements, projects | "100 DSA problems" → later "Clear an interview loop" |
| **Coin** | Runway, EMI, impulse control | "Pay first 3 EMIs on time + 10 wishlist items survived cooldown" |
| **Bonds** | Friendship, group belonging, boundaries | "Attend a recurring group activity 6 times" |
| **Self** | Taste, style, identity | "Taste Log: 12 saved things + 1 outfit built from them" |

**Rules:**
- **Max 3 open Gates.** Opening a 4th requires *clearing* or *sealing* one. Sealing = closing it with a reopen date. Sealed gates keep all progress.
- **Rift Surge:** an open Gate untouched for 21 days surges. This is not damage, it's a **forced decision**: an Emergency Quest appears: *"Gate [Craft] is unstable. Enter it today, or seal it with a return date."* Procrastination becomes an explicit choice instead of silent rot.
- Gate rank (E→S) is set by the user's own estimate of difficulty and calibrated by the System after the first 2 weeks.

**World map** (persistent, only grows):
- The map is a city: districts unlock by Hunter Rank, buildings appear with Gate clears, the Player's base grows with Shop purchases.
- **The map never decays.** Months of absence leave it exactly as it was, with the lights dimmed (cosmetic only). The first clear after a return turns the lights back on, a visual "welcome back."

### 5.7 Echo Army, Titles, and Classes — the memory prosthetic

#### 5.7.1 Echo Army

When the Player defeats a real problem, the System offers: **`[Inscribe?]`**. The defeated problem becomes a permanent soldier in their army.

Examples:
- *"Vitamin D Deficiency — 14.8 → 34 ng/mL. Defeated 2027-02-10."*
- *"The 20-Problem Wall — 100 DSA problems. Defeated 2027-01-03."*
- *"EMI Month 1 — paid on time from ₹0. Defeated 2026-12-05."*
- *"Ashen Ghats ×4 — survived."*

Echo Army requirements:
- Each Echo carries **evidence** (numbers, dates, the before/after).
- Echoes have ranks by difficulty (Soldier → Knight → Elite → Marshal). The user's own rating, adjusted by duration.
- **On a low-MP day, the home screen shows the Army** instead of the stat bars. This is the direct counter to "I'm a failure": the user sees a dated record of things they beat.
- Echoes can never be lost, removed by the System, or used as currency.

#### 5.7.2 Titles

Titles are awarded for *patterns*, chosen to reward the behaviors that matter for this persona:

| Title | Earned by | Why it exists |
|---|---|---|
| **One Who Returned** | Clearing a Re-entry Quest | Coming back is the core skill |
| **Survivor** | 5 Penalty Quests cleared | Recovering is respected |
| **The Unbending** | Rift on a Minimum day | Showing up when it's hardest |
| **Keeper of the Ledger** | 8 Reality Ledger entries | Separating fact from interpretation |
| **Gatekeeper** | Sealing a Gate on purpose | Saying no is a skill |
| **Wolf at the Door** | 30 days of shopping cooldowns survived | Impulse control |

Titles are **equippable** (one at a time shown on the Status Window). No title is ever removed.

#### 5.7.3 Classes

Granted by the Trial of the Scribe. Classes are **named from the user's real pursuit**, not borrowed fantasy (the persona doesn't know his own taste yet, so the System shouldn't hand him an identity). The user picks a class name from a short list generated from their cleared Gates (e.g. "Engineer," "Architect," "Builder"), or writes their own. A class unlocks a cosmetic set and one passive bonus (e.g. +10% INT XP).

### 5.8 Economy and the Shop

**Currencies:**
- **XP**: levels. Earned only, never spent.
- **Gold**: earned from quests, spent in the Shop. Never purchasable with real money.

**The Shop has three counters:**

1. **The Merchant (real-world rewards).** The user lists things they want (food out, a game, clothes, a gadget) with a ₹ price. The System sets a **Gold price** proportional to the ₹ price. Rules:
   - Buying sets a **24-hour cooldown** before the user is told "you may now buy this." Items bought after cooldown are logged. The *survival rate* of wishlist items is shown monthly.
   - The Merchant is **closed in the Ashen Ghats**.
   - If the Coin Gate is open and **runway < 30 days**, the Merchant shows the runway next to every item. Information, not refusal.
2. **The Armory (world and cosmetics).** Base buildings, outfits, UI themes, Echo skins. Purely cosmetic.
3. **The Apothecary (functional items, Gold only):**
   - **Elixir of Rest**: a planned rest day with zero penalty. **2 free per month**, plus up to **2 more** bought with Gold. Must be used *in advance*, not retroactively.
   - **Rift Key**: start a Rift with a pre-set app list in one tap.
   - **Return Stone**: lift the Ashen Ghats immediately. Only available once per Season. Costs heavy Gold.

**Overjustification guard:** Gold pays well for *dull, necessary* tasks (meds, DSA grind, EMI, physio reps) and little for tasks that should stay intrinsically rewarding (Taste Log, Bonds quests). Paying people to do what they already enjoy reduces their enjoyment (Deci, Koestner & Ryan, 1999).

**No random boxes.** The anime has them; this persona lists impulse spending as a core problem. Every Shop item has a known price and known contents.

### 5.9 Rifts — distraction control

A **Rift** is a focus block (25–120 min) during which chosen apps are shielded.

**Entering:**
```
[Instant Rift — Rank C]
Duration: 45 min
Sealed: Instagram, YouTube, BGMI, Reddit
Objective: 2 DSA problems (arrays)
Reward: 45 XP (AGI) · 20 Gold · +INT on objective clear
```

**While inside:**
- Opening a sealed app shows a full-screen **System shield**: time remaining, the objective, a single **"Return to Rift"** button, and a smaller **"Flee"** button.
- Fleeing behavior by Strictness (§5.4.4): free → 10s hold → 30s hold + one-line reason → forfeit reward → limited emergency exits.
- Fleeing is **logged, not punished** below Strictness B. The log becomes data in the Sunday Reckoning: *"You fled 4 Rifts this week, 3 of them between 23:00 and 01:00."* That's an insight, not a verdict.

**Scheduled Shields (Ashen Ghats hours / chosen windows):**
- User sets windows where entertainment apps are shielded, e.g. 22:30–07:00 (sleep) and 10:00–13:00 (study).
- Changing a schedule follows the Ratchet: tightening is instant, loosening takes 72h.

**Hard exemptions (code-level, not configurable):** Phone/dialer, SMS, emergency, Settings, Maps, the user's banking/UPI apps, Health apps, Cheyme itself, and any app the OS marks as a default handler for calls/SMS.

**Platform implementation:**
- **Android (v1):** `UsageStatsManager` polling plus an overlay for the shield. Preferred over AccessibilityService, which Play allows for non-accessibility tools only with prominent disclosure and affirmative consent, and which developers report gets rejected repeatedly. AccessibilityService is a **v2 optional mode** behind its own disclosure screen (`DisclosureScreen`), and must **only detect the foreground package, never read screen content**.
- **iOS (v2):** Screen Time API: `FamilyControls` (individual authorization), `ManagedSettings` shields, `DeviceActivity` schedules. Requires Apple's Family Controls distribution entitlement. Apply early.
- **Never:** Device Admin / device-owner, uninstall blocking, VPN-based network kill switches, Reels-only blocking that reads screen content, or modified third-party clients (ToS violation).

**Known limits (shown to the user in the Codex):** *"You can always bypass the System by uninstalling it or revoking permissions. That's by design. The System is a contract, not a cage. Every bypass is recorded."* Honesty about the escape hatch makes the contract more credible, not less.

### 5.10 The Weekly Pool — loss aversion, done safely

The evidence is clear that loss framing beats gain framing. In Patel et al. (2016, Annals of Internal Medicine), people given money up front and losing a portion for each missed day hit their step goal on **45% of days vs. 30% for control**, while an equivalent *gain*-framed reward did not significantly beat control. So we use it, on a pool that's never part of earned progress.

- Every Monday the System deposits a **Weekly Pool** of bonus XP and Gold into escrow, visible on the Status Window: `[Weekly Pool: 700 XP · 140 Gold — held]`.
- Each missed Daily Quest **forfeits 1/7** of the pool (×1.5 at Strictness C+).
- Sunday Reckoning **releases the remainder** into the permanent balance.
- The pool is visibly separate from earned progress. Copy never says "you lost." It says `[Pool settled: 5/7 released.]`
- Lantern days and Elixir days don't forfeit.

**Caveat from the same study:** the effect didn't last after the incentive stopped. That's why Passive Skills (§5.14) exist. The Pool is a starter motor, not the engine.

### 5.11 The Codex — the System's rules, and the Reality Ledger

**The Codex** is a book inside the app containing:
1. **The Laws** (§3), verbatim.
2. **Every mechanic and every number**: XP formulas, Pool rules, Strictness tables, Penalty rules, Gold prices. *If it affects the user, it's in the Codex.*
3. **The Contract** the user signed, with version history.
4. **Change log.** Any rule change is dated and explained. Changes never apply retroactively.

**Why this matters for this persona specifically:** his core wound is a world where rules secretly bend for some people. The Codex makes the System the one place where rules are written down, apply equally, and can't be bought. The fairness *is* the product.

**The Reality Ledger** (inside the Codex, PER stat): once a week, two fields:
1. *What the world actually did* (a specific event).
2. *What I concluded about myself.*

Field 2 is permanently stamped by the System: `[Interpretation. Not an observation.]` No forced reframe, no AI commentary. After 8 weeks, the user can filter by conclusion. Seeing the same conclusion across unrelated events is strong evidence that the conclusion belongs to the critic, not to reality.

Monthly optional entry: **"What got rewarded this month"** (money, connections, looks, luck vs. honesty, effort). This names the unfair game honestly without concluding that moves don't matter. The System's stance is: *the world's game is rigged. This game isn't. Keep records and make moves.*

### 5.12 Healer's Guild — the care protocol

The highest real-world-value feature, carried over from the grounding research (§1 there). In-world it's a guild hall in the city. In practice it's a care tracker plus a doctor packet.

- **Protocols:** meds (isotretinoin, B12, D) as daily VIT objectives, with dose/time. **Re-test dates** become Emergency Quests with real deadlines.
- **Doctor Packet:** one-tap PDF export for an appointment: last 90 days of Condition, adherence, weight trend, energy-crash log, symptoms flagged, and *questions to ask*. Pre-filled from the open items:
  - Low WBC/neutrophils + B12 + underweight: *"Could these be linked? Should we check absorption?"*
  - Bilirubin: *"Is it direct or indirect?"*
  - Vitamin D: *"What dose, how long, when do we re-test?"*
  - Isotretinoin + mood: *"My mood has been low since starting. How do we weigh that against finishing the course?"*
  - Post-meal crashes, zoning out, word-finding: *"Worth checking glucose/thyroid? Could B12 be contributing?"*
  - Hair (crown tenderness, shedding, recession): *"Seb derm, traction, or androgenetic?"*
  - Posture pattern: *"Can I get a physiotherapy referral?"*
  - Jaw asymmetry: dentist/orthodontist bite check.
- **After the visit:** record what the doctor said and the next date. That becomes the next Emergency Quest.
- **Isotretinoin mood watch:** if MP is low on 7 of 14 days during an active isotretinoin protocol, the System surfaces: *"Mood changes during isotretinoin should be told to your dermatologist. Don't stop the medicine on your own. Call them."* Shown once per 14 days, never as a penalty.
- **Monthly photo log** (skin, hair, posture, same light and angle). Stored locally, encrypted, **never scored or rated**, shown side-by-side only on user request.

The app **never diagnoses** and never names a condition the user hasn't entered.

### 5.13 The Lantern — safety

**Trigger (any of):**
- The always-visible **"I'm not okay"** button (top of every screen, one tap), which lights **the Lantern**.
- Mood = 1 on 3 consecutive check-ins.
- A weekly 2-question mood screen (interest and mood over the last 2 weeks) crossing a threshold. Screening and routing only. The app shows no diagnosis or score label.

**Effect (instant, one tap, no cooldown, no Ratchet):**
1. All Penalty Quests, the Ashen Ghats, Pool forfeits and Rift shields are **suspended**.
2. The screen changes to a calm, non-game state. The System voice goes quiet. Plain language only.
3. Shows: **Tele-MANAS 14416** (free, 24×7, multilingual), the trusted contact (one-tap call/message), emergency number 112, and a short grounding exercise.
4. Offers only recovery quests (no XP framing): drink water, eat something, step outside, message one person.
5. The Lantern goes out when the user chooses, or automatically after 72h with a soft check-in.

**Policy:**
- Using the Lantern is **never punished, never counted against** the user, and never limited in frequency.
- If the Lantern is used 3+ times in 30 days, the System shows (once): *"You've needed the Lantern several times this month. Talking to a doctor or counselor could help. Here's how."*
- **Abuse case** (using the Lantern to escape quests): accepted. A user who fakes distress to skip a Penalty Quest costs the product one day. A user in real distress who can't exit costs a life. This trade-off is not up for debate.

### 5.14 Passive Skills — graduation

When an objective has been active for **at least 60 days** and its Momentum (habit strength, docs/05 §4) has stayed **≥ 0.85 for 14 consecutive days** (Lally et al. 2010: habit automaticity takes a median of 66 days, and a single missed day did not materially affect habit formation), the System offers:

```
[Skill acquired: "Morning Meds" (Passive)]
This action no longer appears in your Daily Quest.
It will be checked weekly.
```

- Passive Skills move to a weekly check (≥ 5/7 days). If they slip below that for 3 weeks, the System offers to *re-activate* (not punish).
- Passive Skills free up Daily Quest slots for the next hard thing. This is how the System grows the Player without growing the daily load.
- **Success of the whole product is partly measured by this** (§11).

### 5.15 Mana Drain — rumination log

One tap from anywhere: *"I'm ruminating."* Optional: topic (from user's own list), trigger, minutes. At the end: *"Did thinking about it change anything?"* yes/no.

Weekly in Sunday Reckoning: *"Mana Drain this week: 6h 20m across 3 topics. 0 changed anything."* No advice, just the number. Feeds PER (self-awareness is the skill being trained, not the absence of rumination).

### 5.16 Bonds — connection without a scoreboard

- **Connection ladder:** one low-stakes outbound message per week to a specific person (old classmate, cousin, gym acquaintance). Cleared by sending, **never by the response**. The System must never track whether anyone replied. That's the anxious-attachment loop with a UI.
- **Group belonging:** a Gate Quest for a recurring group (sports, club, volunteering, coding meetup). Groups beat one-to-one pursuit for building friendship from zero.
- **Script Bank** (in Sanctuary, not scored): pre-written lines with a 10-second read timer: boundary with the ex (*"I'm not available to talk. Please stop contacting me."*), stopping an overshare (*"I'd rather not get into that today."*).
- **Party (v3, opt-in):** one trusted person who can see a weekly summary the user chooses to share. No failure broadcasts, no shared bosses, no guilt mechanics.

### 5.17 Sanctuary — what the System doesn't touch

A separate, visually quiet area. **No XP, no Gold, no quests, no System voice.**
- **Memorial:** a private space for grief, with date awareness. The app warns gently *before* anniversaries ("This week may be hard") and suspends Penalties that day automatically.
- **Thought Cards:** for intrusive thoughts: *"That's a thought, not something I need to act on or say."* Never logged as a stat. If distressing and frequent, links to therapist resources.
- **Family:** a private notes space for the father relationship. No quests, no metrics.
- **Script Bank** (§5.16).

**Rule:** nothing in Sanctuary can ever be read by the quest engine, the stats engine, or any analytics. The one exception is a **content-free signal**: Sanctuary can tell the quest engine *"suspend penalties on date X"*, with no reason, name or label attached. That's how Memorial dates pause penalties without the quest engine knowing why.

---

## 6. Traceability — every persona issue to a mechanic

| Persona issue | Mechanic | Section |
|---|---|---|
| B12 / D deficiency on treatment | Healer's Guild protocol + re-test Emergency Quests | 5.12 |
| Low WBC/neutrophils, bilirubin | Doctor Packet questions, follow-up Emergency Quest | 5.12 |
| Underweight, post-meal crashes | VIT meals objective, monthly weight trend, crash log → doctor | 5.2, 5.12 |
| Acne / isotretinoin | Meds objective, isotretinoin mood watch, photo log (no score) | 5.12 |
| Seb derm, hair issues | Care routine → Passive Skill; questions in packet | 5.12, 5.14 |
| Posture pattern | Body Gate: physio visit + prescribed routine as STR | 5.6 |
| Jaw / bite | One-off Emergency Quest: dentist visit | 5.3 |
| Low mood, possible depression | Condition calibration, Lantern, weekly screen → route | 5.5, 5.13 |
| Harsh self-criticism | Law #4 copy rules, Echo Army on low days, Reality Ledger | 3, 5.7, 5.11 |
| Zoning out, word-finding | Logged as symptom for the doctor, not gamified | 5.12 |
| Rumination, replaying memories | Mana Drain + weekly count | 5.15 |
| Emotional numbness, flat affect | Pattern flag → Healer's Guild, never a judgment | 5.5 |
| Intrusive sexual thoughts | Sanctuary Thought Cards, never scored | 5.17 |
| Grief over two people + friend group | Sanctuary Memorial, anniversary-aware penalty suspension | 5.17 |
| No close friends | Bonds Gate: weekly message, recurring group | 5.16 |
| Validation-seeking, oversharing | Quests cleared by sending, never by reply; Script Bank | 5.16 |
| Ex contact | Boundary script (Sanctuary) | 5.16 |
| Father tension | Sanctuary Family notes | 5.17 |
| ~20 DSA, placements, procrastination | Craft Gate, INT, Rifts, Trial of the Scribe | 5.6, 5.3 |
| ₹0, EMI next month | Coin Gate: runway, EMI as Emergency Quest | 5.6, 5.3 |
| Impulse spending | Merchant 24h cooldown, Gold-gated wishlist, no random boxes | 5.8 |
| Inconsistency | Condition sizing, Re-entry, Passive Skills | 5.5, 5.4.3, 5.14 |
| Starting too many things | 3-Gate cap, Rift Surge | 5.6 |
| Phone, reels, games | Rifts, Scheduled Shields, Ratchet | 5.9 |
| Feeling plain, no taste | Self Gate: Taste Log, photo log without ratings | 5.6, 5.12 |
| The inequality wound | The Codex (public, equal rules) + Reality Ledger | 5.11 |

---

## 7. The System's voice — copy rules

The anime's System is cold, terse and mechanical. **That tone is kept.** What's removed is contempt.

**Rules:**
1. Square-bracket System panels. Short. Present tense. No exclamation marks.
2. The subject of every sentence is **the action or the quest**, never the Player's character.
3. No guilt framing, no references to broken promises, no "disappointed."
4. No countdown pressure except real external deadlines.
5. Numbers are always true.

| Situation | ❌ Never | ✅ System voice |
|---|---|---|
| Missed Daily | "You failed again. Weak." | `[Daily Quest failed. Penalty Quest issued.]` |
| Ignored Penalty | "Your streak is dead. Start over." | `[Ashen Ghats entered. Clear one Daily Quest to exit.]` |
| 3 days absent | "We miss you! Don't give up 😢" | `[The Player has gone silent. Re-entry Quest issued.]` |
| Low Condition | "No excuses. Push through." | `[Condition impaired. Minimum Quest issued. A clear is a clear.]` |
| Fled a Rift | "Quitter." | `[Rift abandoned at 31:12. Recorded.]` |
| Level up | "You're amazing!!!" | `[Level up. Lv. 14 → 15. INT +2.]` |
| Late night | "Your streak ends in 10 minutes!" | *(nothing, no notification after 22:30 unless user scheduled one)* |

**Notifications:** max 3/day, all user-scheduled except Emergency Quests with real deadlines and Re-entry (day 3/7/30 only). Quiet hours enforced by default 22:30–07:00.

---

## 8. Dark patterns used by big companies — and what Cheyme does with each

You asked for the implicit machinery big companies use. Here it is, with the real examples, and a verdict: **Adopt** (use as-is, it's not actually dark), **Adapt** (keep the pull, remove the harm), **Reject**.

### 8.1 The taxonomy

| # | Pattern | How it works | Real-world examples | Verdict for Cheyme |
|---|---|---|---|---|
| 1 | **Streaks with loss** | A counter that resets to 0. Fear of the reset drives behavior | Snapchat Snapstreaks, Duolingo streak | **Adapt** → monotonic counters ("days shown up, all time"), Weekly Pool for loss framing |
| 2 | **Selling the cure for the fear you created** | Pay to protect a streak the app made you anxious about | Duolingo Streak Freeze/Repair, Habitica's streak-freezing skill | **Reject** for money. Free Elixirs earned with Gold only |
| 3 | **Withering pet/world** | Your creation visibly decays when you're away | Tamagotchi-style habit pets, Forest's dead tree | **Reject**. World only grows, lights dim cosmetically |
| 4 | **Variable-ratio rewards** | Unpredictable payoff, the slot-machine schedule | Instagram/TikTok feed refresh, loot boxes, gacha games (incl. the *Solo Leveling: Arise* mobile game), Tinder swipes | **Reject**. Deterministic rewards. Hidden Quests are discoverable surprises, not gambling |
| 5 | **Infinite scroll / autoplay** | Removes natural stopping points | Instagram, TikTok, YouTube autoplay, Netflix post-play | **Reject**. No feeds. Every screen has an end |
| 6 | **Social reciprocity hooks** | Make users feel they owe a reply or a look | Read receipts, typing indicators, LinkedIn "who viewed your profile" | **Reject**. Bonds quests cleared on sending, never on reply |
| 7 | **Social obligation / guilt** | Your absence hurts your group | Habitica party bosses, Duolingo leagues and friend streaks | **Reject**. Guild Raids (doc 12) only ever add: nobody loses anything because a friend missed a day |
| 8 | **Leaderboards / leagues** | Rank loss as social loss | Duolingo leagues, Strava segments | **Adapt** (changed 2026-11-17, doc 12). Friends-only Guild boards ranked on days cleared, not volume; weekly reset; no failures, Lantern or private data ever shown; anyone with no clears is "not ranked yet", never last. Competition is allowed to be intense inside those rules |
| 9 | **Endowed progress** | Start users partway so they want to finish | LinkedIn profile-strength meter, loyalty cards with stamps pre-filled | **Adopt**. Stats start from real baselines, first-week quests are small. Not deceptive when the progress is real |
| 10 | **Goal gradient** | Effort rises as the goal nears | Progress bars, "2 more to unlock" | **Adopt** with real data only |
| 11 | **Guilt-trip copy / confirmshaming** | "No thanks, I don't want to get better" | Countless opt-out buttons, Duolingo owl notifications | **Reject**. A CCPA-specified dark pattern in India |
| 12 | **Nagging** | Repeated prompts until you comply | Permission re-prompts, "turn on notifications?" loops | **Reject**. A CCPA-specified dark pattern |
| 13 | **False urgency / fake scarcity** | "Only 2 left", "offer ends in 9:59" | Booking/ticketing sites, flash sales | **Reject**. Only real deadlines (EMI, re-tests) |
| 14 | **Roach motel / subscription trap** | Easy in, hard out | Amazon Prime's "Iliad" cancellation flow: FTC settlement of $2.5B, Sept 2025 | **Reject**. Cancel in 2 taps, same channel as signup |
| 15 | **Data hostage** | Years of history you can't take with you | Most proprietary trackers | **Reject**. Full JSON + PDF export, always |
| 16 | **Engagement as success** | Optimizing time-in-app | Every ad-funded feed | **Reject**. North Star is cleared quests + re-entry, time-in-app is a guardrail to keep *low* (§11) |
| 17 | **Interface interference / trick wording** | Visual tricks steering choices | Pre-ticked boxes, grey "decline" buttons, Epic Games' Fortnite purchase UI (FTC, 2022) | **Reject** |
| 18 | **Notification timing manipulation** | Batch/delay rewards to maximize returns | Social apps holding back notifications to time re-engagement | **Reject**. Notifications are user-scheduled |
| 19 | **Identity lock-in** | "You are a Level 80 Warrior", leaving means losing yourself | Gaming, Habitica classes | **Adapt**. Classes named from real pursuits, Echo Army is about *facts*, and all of it is exportable |
| 20 | **Commitment devices** | Self-chosen constraints | stickK, Beeminder, Forest, app blockers | **Adopt**. This isn't dark when the user chooses it, it's bounded, and exit is honest (Ratchet + Lantern) |
| 21 | **Loss-framed incentives** | Pre-endowed reward you can lose | Patel 2016 trial, some employer wellness programs | **Adapt** → Weekly Pool on bonuses only |
| 22 | **Hook model (trigger → action → variable reward → investment)** | The general engagement recipe | Most consumer social apps | **Adapt**: trigger = user's own schedule, reward = deterministic, investment = the user's real record (which they own) |

### 8.2 The test every mechanic must pass

Before any engagement mechanic ships, it answers all eight:

1. **Who chose it?** The user, with a plain explanation?
2. **Can it be undone?** Within a bounded time, and instantly via Lantern?
3. **Is the reason honest?** Does the copy describe the real reason?
4. **Does it protect a real need** (health, money, career, sleep), not the app's retention?
5. **Is the exit cost bounded?** Minutes, not money or social standing?
6. **Do emergency paths always work?**
7. **Is anything fabricated?** Must be no.
8. **Does it help the user at their worst, or hurt them most then?**

A mechanic that fails #7 or #8 is rejected regardless of metrics.

---

## 9. Would a real company accept this? — a mock company review

This is how the concept fares in front of each function that would actually review it.

### 9.1 Review matrix

| Reviewer | Original concept (punishing, lock-in, dark patterns, SL-branded) | This PRD |
|---|---|---|
| **Google Play review** | ❌ Device Admin/uninstall blocking and screen-reading accessibility for non-accessibility purposes are rejection triggers. Network kill switch via VPN is a policy and safety problem | ✅ UsageStats + overlay, prominent disclosures per permission, no Device Admin, no VPN. Accessibility only as an optional v2 mode with its own disclosure |
| **Apple App Review** | ❌ Same issues, plus no system-level blocking without Screen Time API | ✅ Screen Time API via FamilyControls individual authorization (needs entitlement) |
| **Legal — India consumer law** | ❌ CCPA's 2023 Guidelines on dark patterns specify 13 patterns, including false urgency, confirmshaming, forced action, subscription traps and nagging. CCPA asked platforms to self-audit in June 2025 and has enforced since | ✅ §8 rejects every CCPA-specified pattern. Recommend an annual self-audit against Annexure I |
| **Legal — India data (DPDP)** | ❌ Health, mood and location data with weak consent, cloud storage, no export/erase | ✅ Local-first, granular consent per data type, export, erase. Note: DPDP Rules notified 14 Nov 2025, phased over ~18 months, so build consent records now |
| **Legal — EU (if ever offered there)** | ❌ AI Act Art. 5(1)(b) prohibits AI systems that exploit vulnerabilities due to age, disability or a *specific social or economic situation* to distort behavior in ways likely to cause significant harm. Fines up to €35M / 7% of global turnover. A system that adaptively increases pressure on distressed, low-income users is exactly that shape | ✅ Adaptation only ever *reduces* pressure (Condition, Lantern). No LLM-driven persuasion in v1 |
| **Legal — US** | ❌ FTC Section 5 enforcement on dark patterns (Epic 2022, Amazon $2.5B 2025) | ✅ Cancel-as-easy-as-signup, no trick UI |
| **Legal — IP** | ❌ "Solo Leveling", "Arise", Sung Jinwoo, the blue System UI look, shadow designs are copyrighted/trademarked by the rights holders. A store listing using them invites takedowns | ✅ Uses the *System trope*, which is genre-wide (LitRPG/gamelit) and not ownable. Original name, art and terms: the Ledger, Inscription and the Echo Army, Rifts, the Ashen Ghats, the Trial of the Scribe, the Lantern |
| **Trust & Safety / clinical** | ❌ Punishment escalation during depressive episodes on isotretinoin is a foreseeable-harm case. One bad press story ("app punished depressed student") ends the company | ✅ Lantern, Condition calibration, Sanctuary, no diagnosis, routing to Tele-MANAS and doctors. Recommend a clinical advisor review before launch |
| **Brand / PR** | ❌ "App that punishes you" is a headline risk | ✅ "The System that never takes back what you earned" is a pitch |
| **Investor** | ⚠️ Strong hook, weak retention thesis, regulatory overhang | ✅ Differentiated in a crowded niche (§9.2), clean model, defensible ethics, measurable outcomes |

### 9.2 The market, honestly

- **Demand is proven.** The App Store and Play Store already have a crowd of small *Solo Leveling*-style habit apps ("Solo Level: System", "Solo Hunter: Level Up", "Quest Leveling", "SYSTEM — Habit Tracker", "Level Up: SoloLeveling Life XP" and more). The fandom wants this.
- **Nobody has won it.** The most-rated of these has under a hundred ratings on Android. They're nearly all XP-and-quest skins on a to-do list, with no real-world evidence, no distraction control, no safety, and no reason to come back after a lapse.
- **Gentle gamified self-care can be very large.** Finch (a self-care pet app) shows third-party estimates of tens of millions of installs and roughly $1M/month revenue with a 4.9★ rating. The gentle side of the market is validated at scale. The *strict* side has no credible leader.
- **Cheyme's position:** the strict System fantasy *with* Finch-grade safety. That gap is real.

### 9.3 Required before a company would ship

1. Original name and art. No *Solo Leveling* terms in store listing, metadata or UI.
2. Clinical advisor sign-off on §5.4, §5.5, §5.13, §7.
3. Privacy counsel review of consent flows under DPDP.
4. Apple Family Controls entitlement application (lead time).
5. Play Console declarations for usage-access (and accessibility, if v2).
6. A written **dark-pattern self-audit** against the CCPA Annexure and §8.2, repeated every release that touches engagement.

---

## 10. Will it actually help? — the evidence

### 10.1 What the evidence supports

| Mechanism | Evidence | How Cheyme uses it |
|---|---|---|
| **Implementation intentions** ("when X, I will Y") | Meta-analysis, average effect d ≈ 0.65 on goal attainment (Gollwitzer & Sheeran, 2006) | Required field on every Daily Quest |
| **Loss-framed incentives** | 45% vs 30% goal days, gain framing not significant (Patel et al., 2016). Effect faded after removal | Weekly Pool + Passive Skills for the fade |
| **Habit automaticity takes time, a single miss doesn't matter** | Median 66 days (range 18–254). One missed day didn't materially affect formation (Lally et al., 2010) | No streak resets. Passive Skill at 60 days |
| **Fresh-start effect** | Temporal landmarks increase goal pursuit (Dai, Milkman & Riis, 2014) | Monthly Seasons, Monday Pools |
| **Self-compassion after failure raises improvement motivation** | Experiments show self-compassion after a failure increased effort to improve vs. self-esteem boosting (Breines & Chen, 2012) | Copy rules, Penalty-survived titles, Re-entry |
| **Abstinence-violation effect** | Rigid all-or-nothing rules turn a single lapse into a full relapse (Marlatt & Gordon, 1985) | Penalty-as-task, Re-entry Protocol, no streak resets |
| **Overjustification** | Expected tangible rewards reduce intrinsic motivation for interesting tasks (Deci, Koestner & Ryan, 1999) | Gold pays for dull tasks, little for intrinsically rewarding ones |
| **Gamification effects** | Small-to-moderate, positive, and decline with novelty (meta-analyses in education and physical activity) | The game is a starter motor. Evidence, care and graduation are the engine |
| **Commitment devices** | Effective for those who choose them (e.g. stickK-style contracts, CARES savings/smoking trials) | The Ratchet and the Contract |

### 10.2 What the evidence warns about

- **Retention is the whole game.** Across 93 Android mental-health apps with ≥10k installs, median 15-day retention was **3.9%** and 30-day retention **3.3%** (Baumel et al., 2019). Any design decision that makes week 2 harder to survive is a bad decision, no matter how motivating it looks on day 1.
- **Incentive effects fade after removal.** Plan for graduation, not permanent dependence.
- **Punishment works on the punished behavior and teaches avoidance of the punisher.** A user who is punished hard learns to avoid *the app*. That's why Cheyme punishes with tasks and makes returning the most rewarded behavior in the game.

### 10.3 Honest prediction for the primary persona

| Problem cluster | Expected impact | Why |
|---|---|---|
| DSA / placements | **High** | Concrete, countable, Rift-friendly. 20 → 100+ problems is very achievable with daily small quests |
| Meds adherence, re-tests, doctor visits | **High** | The most measurable real-world outcome in the product |
| Phone, reels, games | **Medium–High** | Rifts + Scheduled Shields work while installed. The Ratchet makes impulsive loosening hard |
| Money (EMI, impulse) | **Medium** | Cooldown + runway visibility help. Income isn't solved by an app |
| Posture, weight | **Medium** | Depends on actually getting the physio visit and eating enough. The app makes both trackable |
| Inconsistency, too many things | **Medium–High** | Gate cap, Condition sizing and Re-entry are designed exactly for this |
| Self-criticism | **Low–Medium** | Echo Army, Ledger and copy rules help at the margin. Therapy helps more |
| Depression, numbness, grief | **Low (direct)** | The app's job is to route, flag and not make it worse. That's achievable and important |
| Attachment, father, friendships | **Low–Medium** | Bonds quests create opportunities. They can't create relationships |

**Bottom line:** Cheyme can be the most effective *structure* in this person's life. It won't be a treatment, and it must never present itself as one.

---

## 11. Success metrics

**North Star:** **Weekly Cleared Days per Active Player**: days with a cleared Daily Quest (any size, Minimum included), per user active that week.

**Core metrics:**
| Metric | Target (6 months post-launch) |
|---|---|
| D30 retention | ≥ 15% (≈ 4–5× the mental-health-app median) |
| **Re-entry rate**: % of users who lapse ≥7 days and come back within 30 | ≥ 35% |
| Penalty Quest clear rate | ≥ 50% |
| Passive Skills graduated per user at day 90 | ≥ 1 |
| Healer's Guild: doctor visits logged per user with open health items, day 60 | ≥ 1 |
| Rift minutes per active user per week | ≥ 300 |

**Guardrail metrics (must not get worse):**
| Guardrail | Threshold |
|---|---|
| Median time-in-app per day | ≤ 6 minutes. *Rising time-in-app is a warning, not a win* |
| Lantern activations per 1,000 users | Monitored, no target. Trend reviewed monthly with clinical advisor |
| Uninstall within 48h of an Ashen Ghats entry | Must trend down release over release |
| Notification opt-out rate | ≤ 20% |
| Strictness downgrades requested | Monitored. A spike means the Ratchet is mis-calibrated |

**Analytics policy:** on-device by default. Any aggregate telemetry is opt-in, anonymous, and **never** includes Sanctuary, Ledger text, Mana Drain topics, mood values, or health data.

---

## 12. Engineering invariants (for coding agents)

These are hard rules. Any AI agent or developer building Cheyme must treat them as tests that must always pass. They're written to be directly translatable into unit/property tests.

```
INV-01  Once a day has closed (04:00), no code path decreases: level, XP total, any stat, earned Gold balance
        (except Shop spending initiated by the user, and the opt-in Hard Mode
        Gold tithe of at most 10%), Echoes, Titles, world items.
        Within the open day, XP and stats follow that day's progress: lowering or unchecking a quest takes back what it gave
        today, including a level reached today.
INV-02  Penalty Quests are always: finite, time-boxed, and cleared fully on completion.
INV-03  Penalty restitution ≤ 50% of a Full Daily, then scaled by Condition.
INV-04  Condition = Minimum ⇒ Daily Quest has 1 objective ≤ 10 minutes,
        and its clear counts as a full clear for Pool, penalties, titles and records
        (XP follows the Minimum pot).
INV-05  After 3 consecutive missed days, escalation stops and a Re-entry Quest is issued.
INV-06  Lantern activation suspends ALL penalties, shields and forfeits
        within one tap, with no delay, cooldown or confirmation beyond one tap.
INV-07  Strictness decrease and shield loosening take effect ≥ 72h after request;
        increases are immediate. INV-06 overrides INV-07.
INV-08  The hard exemption list (dialer, SMS, emergency, settings, maps, banking/UPI,
        health, Cheyme, default call/SMS handlers) can never be shielded.
INV-09  No Device Admin, no uninstall prevention, no VPN service, no screen-content reading.
        Personal-build exception: Accessibility may identify the screen *type*
        (e.g. Reels vs DMs) for Drain detection; content is never stored.
INV-10  Sanctuary data is unreadable by quest, stats, and analytics modules (separate store).
        Sanctuary may emit only content-free SuspendDate(date) signals.
INV-11  Bonds quests clear on user action only; no field stores whether anyone replied.
INV-12  No random-reward mechanics. Every reward amount is computable before the action.
INV-13  No real-money purchase can affect penalties, streak-equivalents, Pool, or stats.
INV-14  Every number shown to the user is derived from stored data (no fabricated progress).
INV-15  Notifications: ≤ 3/day user-scheduled + real-deadline Emergency + Re-entry (d3/d7/d30);
        none in quiet hours unless user-scheduled.
INV-16  Full export (JSON + PDF) and full local erase are available offline, in ≤ 3 taps.
INV-17  Every rule that affects outcomes is documented in the Codex; rule changes are
        versioned and never retroactive.
INV-18  System copy strings are lint-checked against a banned-terms list
        (weak, pathetic, failure (as noun for the user), lazy, disappointed, promise, etc.).
```

---

## 13. Technical architecture (high level)

**Stack recommendation:**
- **Android-first** (India: Android is the overwhelming majority of devices). Kotlin + Jetpack Compose. The blocking layer (UsageStats, overlay, foreground service, exact alarms) is native-only anyway, and cross-platform frameworks add friction there.
- **iOS (v2):** Swift + SwiftUI with `FamilyControls`, `ManagedSettings`, `DeviceActivity` extensions.
- **Shared domain logic** (XP, Pool, Penalty engine, Condition): a pure, platform-free module (Kotlin Multiplatform) with property-based tests for every invariant in §12.
- **Storage:** local-first SQLite (Room / SQLDelight), encrypted at rest (SQLCipher). Separate encrypted DB file for Sanctuary.
- **No account required.** Optional E2E-encrypted backup in v2.
- **Integrations (all optional, all degradable):**
  - Health Connect (Android) / HealthKit (iOS): steps, sleep, exercise.
  - Codeforces official API, GitHub API for Verified-tier INT.
  - LeetCode: **no official public API**. v1 uses Attested tier (problem URL entry). Don't scrape.
- **LLM usage:** **none in v1.** All System copy is templated and deterministic (auditable, AI-Act-safe, and it keeps rules predictable). v2 may use an LLM *only* to break a user-written goal into checkable objectives, with the user approving every objective. Never for mental-health conversation.

**Core entities:**
```
Player(level, xp_total, rank, strictness, strictness_pending{value, effective_at}, title_equipped)
Stat(name, value)                         -- monotonic
ConditionLog(date, sleep_h, energy, mood, meds_taken, tier)
Gate(id, domain, rank, state{open|sealed|cleared}, reopen_date, last_touched)
Quest(id, type, gate_id, objectives[], size_tier, issued_at, due_at, state, intention)
Objective(id, quest_id, spec, evidence_tier, cleared_at, evidence_ref)
Penalty(id, source_quest_id, restitution_objectives[], state, expunged_at)
WeeklyPool(week, xp_escrow, gold_escrow, forfeited_days[], settled_at)
Rift(id, start, planned_end, sealed_apps[], fled_at, reason, objective_id)
Shield(schedule, apps[], pending_change{value, effective_at})
ShopItem(id, counter, gold_price, inr_price, cooldown_until, bought_at)
Echo(id, name, evidence{before, after, dates}, rank, extracted_at)
Title(id, earned_at)   PassiveSkill(objective_spec, graduated_at, weekly_state)
CareProtocol(med, dose, schedule, retest_date)   DoctorVisit(date, notes, next_date)
LedgerEntry(week, world_event, self_conclusion)  ManaDrain(ts, topic, minutes, changed)
RedGate(activated_at, trigger, lifted_at)
-- Sanctuary DB (separate): Memorial, ThoughtCard, FamilyNote, Script
```

---

## 14. Release plan

| Phase | Scope | Exit criteria |
|---|---|---|
| **0 — Core System** (4–6 wks) | Awakening + Contract, Status Window, Daily/Penalty/Re-entry, Condition, Lantern, Codex, Weekly Pool, export/erase, copy linting | All §12 invariants green in property tests. 10 alpha users through 14 days |
| **1 — Rifts & Gates** (4–6 wks) | Android Rifts + Scheduled Shields + Ratchet, 3-Gate cap, Rift Surge, Shop (Merchant, Armory, Apothecary), Titles, world map v1 | Play review passed. D14 retention ≥ 25% in beta |
| **2 — Evidence & Care** (4 wks) | Health Connect, Codeforces/GitHub, evidence tiers, Healer's Guild + Doctor Packet, Echo Army, Passive Skills, Mana Drain, Reality Ledger, Sanctuary | Clinical advisor sign-off. ≥ 1 doctor visit logged per beta user with open health items |
| **3 — Expansion** | iOS, Trial of the Scribe + Classes, Bonds + Party (opt-in), E2E backup, Seasons | — |

**Business model (post-Phase 1):**
- **Free forever:** all quests, penalties, Condition, Lantern, Rifts, Healer's Guild, Codex, export. *Anything that affects outcomes or safety is free.*
- **Paid ("Monarch" tier, ~₹99/month or ~₹999 lifetime for India, priced regionally elsewhere):** world themes, cosmetic sets, advanced stats history, extra Gate slots beyond 3 *after* 2 Gate clears.
- **Never sold:** penalty relief, Pool protection, stats, Gold, random boxes, ads, data.

---

## 15. Non-goals

- Not a therapy app, a diagnosis tool, or a crisis service.
- Not a social network. No feeds, no follower counts, no public profiles. Friends meet only in invite-only Guilds (doc 12).
- Not a device lock or parental-control product.
- Not a *Solo Leveling* licensed product.
- No AI companion or chatbot.
- No dating, attractiveness, or appearance scoring of any kind.

---

## 16. Risks and open questions

| Risk | Mitigation | Owner |
|---|---|---|
| Users find it "too soft" vs. the anime fantasy | Strictness S is genuinely hard (shields outside free hours, 1 exit/day). Copy keeps the cold System tone | Product |
| Users abuse the Lantern to skip quests | Accepted by design (§5.13). Monitor, never punish | Product + Clinical |
| Play rejects overlay/usage approach | Follow disclosure patterns used by established open-source blockers (e.g. FocusForcePlus's disclosure screen). Pre-submit review | Eng |
| Apple entitlement delay | Apply in Phase 0. iOS is Phase 3 | Eng |
| IP challenge from rights holders | Original name, art and vocabulary. Legal review of store listing | Legal |
| Novelty decay after ~6 weeks | Seasons, Gate clears, Trial of the Scribe arc, world growth, graduation as the real long-term reward | Product |
| Primary persona's needs vs. mass market | Persona-specific features (Healer's Guild, Sanctuary) are modules: on by default, hideable | Product |

**Open questions:**
1. ~~Should Strictness S exist at all at launch?~~ **Decided 2026-11-03:** S ships, locked until day 30 + 2 Gate clears. Everyone starts at D ([06](docs/06-system-overlay-mana-and-loss.md) §10 #6).
2. What's the right default Daily Quest reset hour for students (04:00 assumed)?
3. Do we let users rename the System's voice/persona, or keep one canonical voice?
4. Which clinical advisor (psychiatrist/psychologist with digital-health experience in India)?

---

## 17. Sources

**Canon (the System's mechanics)**
- [What Is the Solo Leveling Daily Quest? — Epicstream](https://epicstream.com/article/what-is-solo-leveling-daily-quest-sung-jin-woo-workout)
- [The Penalty Zone explained — Fiction Horizon](https://fictionhorizon.com/solo-leveling-the-penalty-zone-explained-heres-how-sung-jinwoo-ended-up-in-the-desert/)
- [Complete list of Sung Jin-Woo's quests — The Filibuster Blog](https://thefilibusterblog.com/complete-list-of-quests-sung-jinwoo-has-accomplished-in-the-solo-leveling-anime-updated/)

**Behavioral and clinical evidence**
- Baumel, Muench, Edan & Kane (2019). [Objective User Engagement With Mental Health Apps](https://www.jmir.org/2019/9/e14567/). *JMIR* 21(9):e14567.
- Patel et al. (2016). Framing financial incentives to increase physical activity. *Annals of Internal Medicine*. Summaries: [Penn Medicine](https://pennmedicine.org/news/news-releases/2016/february/to-encourage-physical-activity), [Penn Today](https://penntoday.upenn.edu/2016-03-24/research/prospect-losing-money-pushes-people-achieve-fitness-goals), [CHIBE](https://chibe.upenn.edu/blog/move-it-or-lose-it/).
- Lally, van Jaarsveld, Potts & Wardle (2010). How are habits formed. *European Journal of Social Psychology*.
- Gollwitzer & Sheeran (2006). Implementation intentions and goal achievement: a meta-analysis. *Advances in Experimental Social Psychology*.
- Dai, Milkman & Riis (2014). The fresh start effect. *Management Science*.
- Breines & Chen (2012). Self-compassion increases self-improvement motivation. *Personality and Social Psychology Bulletin*.
- Deci, Koestner & Ryan (1999). A meta-analytic review of experiments examining the effects of extrinsic rewards on intrinsic motivation. *Psychological Bulletin*.
- Marlatt & Gordon (1985). *Relapse Prevention*. Guilford Press.

**Regulation and policy**
- India CCPA dark patterns: [Mondaq overview](https://www.mondaq.com/article/1844140/ccpas-guidelines-on-dark-patterns-an-overview), [AZB on the June 2025 self-audit advisory](https://www.azbpartners.com/bank/central-consumer-protection-authority-issues-advisory-to-e-commerce-platforms-for-self-audit-to-detect-dark-patterns-on-their-platforms/), [IFF critique](https://www.internetfreedom.in/dark-patterns-and-weak-remedies-why-the-ccpa-advisory-falls-short/)
- India DPDP Rules 2025: [PIB document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf), [YourStory on the 18-month rollout](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months)
- EU AI Act Art. 5: [Openlayer compliance guide](https://www.openlayer.com/blog/post/eu-ai-act-prohibited-practices-compliance-guide), [AI Law Decoded](https://ailawdecoded.substack.com/p/prohibited-ai-practices-eu-ai-act)
- Google Play Accessibility API policy: [Play Console Help](https://support.google.com/googleplay/android-developer/answer/10964491?hl=en), [developer experience report](https://dev.to/lui61140/why-i-removed-accessibilityservice-from-my-android-app-and-finally-got-into-play-store-4i52)
- FTC v. Amazon Prime settlement: [eMarketer](https://www.emarketer.com/content/amazon-ftc-prime-settlement-2-5-billion), [The Week](https://theweek.com/politics/amazon-prime-ftc-settlement)

**Market**
- Existing System-style apps: [Solo Level: System](https://apps.apple.com/us/app/id6755756882) ([AppGoblin](https://appgoblin.info/apps/com.RedDragon.SoloLevel)), [Solo Hunter: Level Up](https://apps.apple.com/us/app/-/id6758021041), [Quest Leveling](https://apps.apple.com/us/app/quest-leveling/id6744368718), [SYSTEM — Habit Tracker](https://apps.apple.com/us/app/-/id6761079302)
- Finch: [AppGoblin](https://appgoblin.info/apps/1528595748), [Adapty paywall library](https://adapty.io/paywall-library/finch/), [FoxData](https://foxdata.com/en/blogs/finch-as-app-store-editors-choice-a-self-care-companion/). Third-party estimates, not company disclosures.

**Safety**
- Tele-MANAS national mental-health helpline, 14416 (24×7, free, multilingual): [Adda247 / World Mental Health Day 2026](https://currentaffairs.adda247.com/world-mental-health-day-2026-theme-tele-manas-helpline-14416-and-key-initiatives/)

**Prior research in this project**
- `grounding-tools-repo-research.md`, `gamified-repo-addendum.md`, `dark-retention-mechanics-addendum.md`

---

*This document is a product spec, not medical or legal advice. Regulatory summaries are based on secondary sources as of 2026-11-02 and need counsel review before launch.*
