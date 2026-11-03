# 04 — Flywheels, Engagement & the Dark-Pattern Playbook

**Branch:** `feat/flywheels` · **Date:** 2026-11-02

> **The question:** you've watched people install gamified apps, love them for a few weeks, then skip them and delete them. How do big companies keep people coming back, what's the hidden machinery, and which of it should Cheyme use?

---

## 0. The short answer

1. **Big companies' engagement engines** (Google, Facebook, Instagram, Duolingo, Snapchat) are mostly **network and content flywheels**: more users make the product better for each user. A solo self-improvement app has no network, so copying their *surface* mechanics (streaks, red badges, infinite feeds) without their *engine* gets you the side effects without the power.
2. **The dark patterns work in the short term and cause the exact churn you've observed.** The best evidence: in a study of gamified fitness-app users, **regret was the strongest predictor of quitting**, stronger than habit or the gamification itself. Dark patterns manufacture regret. Regret ends in uninstall.
3. **So Cheyme's goal isn't "addiction"**, which maximizes app opens. It's **compulsion toward the real action**, which maximizes cleared quests. Those are different products. The first one is what people delete. The flywheels in §5 are built to pull hard toward *doing*, and to make the app *more* valuable the longer you use it, which is the only retention that lasts.

---

## 1. Vocabulary

| Term | Meaning | Example |
|---|---|---|
| **Funnel** | One-way: acquire → activate → retain | Classic marketing |
| **Loop** | An output feeds back as an input | A post gets likes → poster posts again |
| **Flywheel** | Several loops that reinforce each other and get *easier to spin over time* because of stored momentum | Amazon: lower prices → more customers → more sellers → more selection → lower costs → lower prices |
| **Aha moment / activation metric** | The early action that predicts long-term retention | Facebook's "7 friends in 10 days" |
| **Hook** | Trigger → action → variable reward → investment (Nir Eyal's model) | Most social apps |

**The flywheel test:** does using the product today make it *more* valuable tomorrow? If yes, you have stored momentum. If the value resets daily (a to-do list), you only have a loop, and loops stop the moment motivation dips.

---

## 2. Case studies — how the giants do it

### 2.1 Google

| Flywheel | Mechanism | Lesson for Cheyme |
|---|---|---|
| **Search data flywheel** | More searches → more click data → better ranking → better results → more searches | **Your data should make your System smarter for you.** Cheyme's adaptive difficulty (Elo) and Condition calibration get better the more days you log |
| **Google Maps Local Guides** | Contribute reviews/photos → points → 10 levels (0 → 100,000 points) → badge from level 4, early-access perks → more contributions → better Maps for everyone | **Google itself uses gamification**, but the points reward *real-world useful contributions*, there's no penalty, points don't expire, and the levels are exponential so progress always feels possible. That's the model Cheyme follows |
| **HEART framework** (Google's UX metrics: Happiness, Engagement, Adoption, Retention, Task success) | Measure user experience on several axes, not just usage | Cheyme measures **Task success (cleared quests)** first, not time-in-app (§7) |

### 2.2 Facebook

| Flywheel / mechanism | How it works | Lesson |
|---|---|---|
| **"7 friends in 10 days"** | The growth team found that users who reached ~7 friends within 10 days of signup stayed. Everything (friend suggestions shown before the feed, contact import) was tuned to get people there | **Find Cheyme's aha moment and engineer onboarding to reach it.** Our hypothesis (to verify with data): *"3 cleared Daily Quests and 1 Echo inscribed in the first 7 days."* |
| **Notification loops** | Friends' actions (tags, comments) generate notifications that pull you back, and your response generates theirs | Cheyme has no network, so **the user's own past self is the "friend"**: Chronicle, Echoes and Memories (below) generate the reasons to return |
| **Memories / "On This Day"** | Resurfaces your past posts. Facebook reported over 90 million people a day used it in 2017, and its research found people valued nostalgia when they had control over what appears | **Direct adoption:** *"One year ago today you inscribed 'The 20-Problem Wall.'"* Nostalgia is linked with social connectedness, meaning and self-continuity. That's exactly the antidote to "my brain forgets every win" |
| **The dark side** | 2021 reporting on Facebook's internal research ("The Facebook Files", WSJ) described findings that Instagram worsened body-image issues for a significant share of teen girls | Comparison-driven engagement harms vulnerable users. **No feeds, no comparison, no appearance metrics** in Cheyme |

### 2.3 Instagram

| Mechanism | How it works | Lesson |
|---|---|---|
| **Creator ↔ viewer flywheel** | Posts → likes/comments (variable social reward) → creators post more → more content → viewers return | Variable *social* reward is the core addictive element. **Not used.** Cheyme rewards are deterministic |
| **Stories (24h ephemeral)** | Content disappears → fear of missing it → daily check-in | FOMO through expiry. **Rejected.** Nothing in Cheyme expires |
| **Infinite feed + Reels** | No stopping point. Algorithmic next item | **Rejected.** Every Cheyme screen has an end. The Scroll Wraith is literally a villain |
| **Close Friends / DMs** | Small trusted audiences drive frequent, low-pressure sharing | **Adapted** for v3 Party: one trusted person, a weekly summary the user chooses to share |

### 2.4 Duolingo (the closest real-world analog to Cheyme)

| Mechanism | How it works | Lesson |
|---|---|---|
| **Streaks** | A daily counter. Loss aversion drives return | Works on frequency, and also drives guilt and "streak anxiety." Cheyme uses **monotonic counters + the Weekly Pool** (PRD §5.10) instead |
| **Notification bandit** | Duolingo's KDD 2020 paper describes a "sleeping, recovering" multi-armed bandit choosing which reminder to send. It produced **+0.5% DAU and +2% new-user retention** over a strong baseline, partly by penalizing templates sent recently (novelty fades) | **Adopt the method, change the objective** (§6): pick among *user-approved* reminder times and texts to maximize *quest clears*, not opens |
| **Leagues** | Weekly leaderboards with promotion/demotion | **Rejected.** Comparison is the injury for this persona |
| **Mascot guilt** | The owl's passive-aggressive reminders became a meme | **Rejected.** The Ledger never guilt-trips |
| **Streak Freeze (purchasable)** | Sell protection from the fear you created | **Rejected** for money. Elixirs are earned with Gold |

### 2.5 Others worth stealing from

| Product | Mechanism | Cheyme adaptation |
|---|---|---|
| **Spotify Wrapped** | Annual personalized identity recap, built to be shared, huge organic acquisition | **Chronicle Wrapped**: yearly Volume + shareable card of *deeds* (never failures). Opt-in share. The acquisition flywheel |
| **Strava** | Kudos (social), personal records, Year in Sport | Personal records ✅, kudos ⏳ (v3 Party only) |
| **Finch** | A creature that grows when you take care of yourself. Gentle, no punishment, massive scale | Proves gentle care loops retain. Cheyme adds strictness on top, with the same safety floor |
| **Snapchat Snapstreaks** | Social obligation streaks between two people | **Rejected.** Social debt |
| **Forest** | A tree grows while you don't touch your phone. Leave early and it dies | Focus-session concept ✅ (Rifts). Dying tree ❌. Fleeing is recorded, never destroys |
| **Amazon** | Classic flywheel (price → customers → sellers → selection) | The meta-lesson: **find the loop where each turn makes the next turn cheaper** |

---

## 3. Why people skip and delete gamified apps

Your observation matches the research. The causes, with Cheyme's specific counter for each:

| # | Churn cause | Evidence | Cheyme counter |
|---|---|---|---|
| 1 | **Regret** ("I wasted time on this," "I feel worse") | Strongest predictor of discontinuance in a structural model of 210 gamified fitness-app users (*Information Technology & People*, 2019) | No feeds, no guilt copy, no time-sink loops. Median target ≤ 6 min/day in-app. The app should make you feel *better about your day* every time you close it |
| 2 | **Loss of tracking motivation** | Most strongly linked to *permanent* abandonment among former wearable users (Lübeck study, 2020) | Tracking produces **story, Echoes, and boss damage**, not just charts. Every log *does* something visible |
| 3 | **Data seen as inaccurate or useless** | Same study | Verifiers (◆) auto-log. The doctor packet turns data into a real-world payoff |
| 4 | **The first big failure** (streak breaks → "what's the point") | Abstinence-violation effect (Marlatt & Gordon) | No streak to break. Penalty-as-task. **Re-entry Protocol**. "One Who Returned" title |
| 5 | **Logging burden** | — (common in user research, under-measured) | 20-second Condition check, auto-verifiers, home-screen widget for 1-tap logging |
| 6 | **Novelty decay** (the game gets stale after ~6 weeks) | Gamification effects shrink over time in meta-analyses | Seasons, storylets, Chronicle, new Hollow Lords, graduation. The content refreshes as the user's real life changes |
| 7 | **Overload** (added too much, collapsed) | — | Fixed daily XP pot, 5-objective cap, 3-Gate cap, Trial stage |
| 8 | **The game disconnects from real life** (points feel fake) | "Lack of perceived results" is commonly cited in fitness-app dropout | Boss HP = real metrics. Echoes = real defeated problems with real numbers |
| 9 | **Cost** | Cost is a major abandonment factor in mHealth survey work | Everything that affects outcomes is free |
| 10 | **The baseline: almost everyone leaves** | Median 30-day retention across 93 mental-health apps: **3.3%** (Baumel et al., 2019) | Design for the return (§5, F4), not for the streak |

---

## 4. The implicit dark-pattern playbook

You asked for the hidden patterns software uses to keep people engaged and stop them leaving. Here's the full catalog, so you can recognize them. Each has a verdict for Cheyme. (PRD §8 covers the interface-level list. This section adds the game-design and retention-specific ones.)

### 4.1 Game-design dark patterns
*(category structure following Zagal, Björk & Lewis, "Dark Patterns in the Design of Games," FDG 2013)*

| Category | Pattern | Mechanism | Who uses it | Verdict |
|---|---|---|---|---|
| **Temporal** | **Grinding** | Repetitive low-value actions required to progress | MMOs, gacha | ❌ Every quest maps to a real action. No filler |
| | **Playing by appointment** | You must return at specific times or lose out (crops wither, daily chests expire) | FarmVille-likes, gacha daily logins | ❌ Story unlocks by deeds, never by clock. Nothing expires |
| | **Daily login rewards / escalating calendars** | Day 1 = small, day 7 = big, miss a day = reset | Most mobile games | ❌ Rewards attach to cleared quests, not app opens |
| | **Energy / stamina systems** | Play is rationed. Wait or pay | Candy Crush lives, many RPGs | ❌ Never limit how much good you can do |
| **Monetary** | **Pay to skip** | Sell relief from friction the design created | Speed-ups, streak repairs | ❌ PRD INV-13 |
| | **Loot boxes / gacha** | Paid variable rewards with near-misses | Gacha games (incl. *Solo Leveling: ARISE*) | ❌ No random rewards at all (INV-12) |
| | **Battle passes with expiring tiers** | Paid track that vanishes at season end → FOMO | Fortnite-likes | ❌ Seasons exist, nothing expires |
| | **Pre-delivered / locked content** | Content already in the app, held behind payment | Many | ❌ Story is earned by deeds only |
| **Social** | **Social obligation** | Your absence hurts friends | Snapstreaks, party bosses | ❌ No shared stakes |
| | **Social pyramid / invite-to-progress** | Progress requires recruiting friends | Early Facebook games | ❌ Never gate progress on invites |
| | **Leaderboards / leagues** | Rank loss as social loss | Duolingo, fitness apps | ❌ |
| | **Impersonated social proof** | Fake "friends" or bots acting active | Some games | ❌ Never fabricate (INV-14) |

### 4.2 Attention-economy patterns (feeds and notifications)

| Pattern | Mechanism | Who uses it | Verdict |
|---|---|---|---|
| **Variable-ratio rewards** | Unpredictable payoff (the slot-machine schedule) | Feeds, likes, pull-to-refresh | ❌ |
| **Infinite scroll / autoplay** | No natural stopping cue | Instagram, TikTok, YouTube, Netflix | ❌ |
| **Red badge counts** | Unread counters that itch | Nearly every app | ❌ The app icon badge shows only *quests remaining today*, and can be turned off |
| **Engagement-optimized notifications** | ML picks timing/text to maximize opens | Duolingo, social apps | ⚠️ **Adapted:** objective = cleared quests, user-approved templates only, ≤ 3/day |
| **Re-engagement guilt** | "We miss you," "Your streak is dying," "X is waiting" | Duolingo, food delivery | ❌ Re-entry at day 3/7/30, then silence |
| **Ephemeral content (FOMO)** | It disappears in 24h | Stories | ❌ |
| **Social reciprocity** | Read receipts, typing indicators, "who viewed you" | Messaging, LinkedIn | ❌ |
| **Comparison feeds** | Others' highlight reels | Instagram | ❌ |

### 4.3 Retention and anti-churn patterns (the "don't let them leave" layer)

| Pattern | Mechanism | Who uses it | Verdict |
|---|---|---|---|
| **Sunk-cost reminders** | "You've invested 214 days, don't throw it away" | Subscription cancel flows, streak apps | ❌ Leaving never threatens what you built. It stays exportable |
| **Confirmshaming at exit** | "No thanks, I don't care about my goals" | Many cancel flows | ❌ CCPA-specified dark pattern in India |
| **Obstruction ("roach motel")** | Easy in, hard out | Amazon Prime's cancellation flow (FTC settlement, $2.5B, Sept 2025) | ❌ Cancel in 2 taps |
| **Data hostage** | No export | Many trackers | ❌ The event log *is* the export |
| **Win-back discount ladders** | Deeper discounts each time you try to cancel | Subscriptions | ⚠️ One honest offer at most, never a ladder |
| **Identity lock-in** | "You *are* a Level 80 Warrior" | Games | ⚠️ Classes come from real pursuits. Echoes are facts that travel with the export |
| **Artificial incompleteness** | Collections at 4/5 to trigger the collector's itch | Gacha, achievements | ⚠️ Collections exist only where completion = real progress (e.g. Gate items) |
| **Cliffhanger-gated episodes** | Story stops mid-scene until tomorrow | Episodic games | ⚠️ **Adapted:** cliffhangers allowed, but the next chapter unlocks by *deeds*, not by waiting |

### 4.4 The unifying principle

Every dark pattern above **optimizes a proxy (opens, minutes, revenue) at the expense of what the user came for.** In a feed app the proxy and the product are almost the same thing, so it works for years. In a self-improvement app they're opposites: every extra minute in the app is a minute not spent on DSA or sleep. Dark patterns produce regret, and regret predicts quitting. That's why the gamified apps you watched got deleted.

---

## 5. Cheyme's flywheels

Nine flywheels. Each has: the loop, where it lives in UI/UX, the metric that proves it's spinning, and the dark twin it replaces.

### F1 — The Record flywheel *(the core engine)*

```
Real action ─▶ Verified evidence ─▶ Stats / Echo / boss damage / Chronicle line
     ▲                                              │
     └──── Identity: "I'm someone who shows up" ◀───┘
```
- **Why it compounds:** every record makes the next "I'm a failure" thought easier to contradict, and the evidence pile only grows (INV-01).
- **UI:** damage numbers on boss HP, ink-in Echo ceremony, Status Window count-ups, low-MP days show the Echo Army first.
- **Metric:** Echoes inscribed per active user per month. % of quest objectives with ◆/◇ evidence.
- **Dark twin replaced:** streak counters (fragile, loss-driven).

### F2 — The Story flywheel

```
Cleared days ─▶ Chapters / storylets unlock ─▶ Curiosity (cliffhanger points at a real deed)
     ▲                                                  │
     └──────────────── more cleared days ◀──────────────┘
```
- **Why it compounds:** the Chronicle (story Layer 4) gets richer with every week of real life, and storylets fire on real milestones, so the story becomes *about you*.
- **UI:** chapter-unlock card after the Daily clear, "Next chapter: clear 3 more days" progress, Chronicle page every Sunday.
- **Metric:** % of users reading the weekly Chronicle. Chapter unlock → next-day clear rate.
- **Dark twin replaced:** playing by appointment, expiring events.

### F3 — The Capacity flywheel *(momentum)*

```
Right-sized quest ─▶ Clear ─▶ Competence ─▶ Better sleep/meds/energy (Condition ↑)
     ▲                                                  │
     └──────── Elo suggests a bigger quest ◀────────────┘
```
- **Why it compounds:** health inputs (B12, D, sleep, food) raise real capacity, and adaptive difficulty raises the challenge at the same pace, keeping the user in the flow channel.
- **UI:** "Quest upgrade available" panels, Condition trend sparkline, Minimum Quests on bad days.
- **Metric:** median objective difficulty rising over 90 days. Clear rate stable at 70–85%.
- **Dark twin replaced:** fixed grinding.

### F4 — The Return flywheel *(the anti-churn engine)*

```
Lapse ─▶ Re-entry Quest (5 min) ─▶ "One Who Returned" + story scene of Ashvar at the door
  ▲                                              │
  └──── Lower fear of lapsing ◀── Shorter lapses ┘
```
- **Why it compounds:** each successful return makes the next lapse less catastrophic. Users learn that falling off is survivable, so they stop quitting *permanently*.
- **UI:** the door scene, the most common title in the game, zero mention of time missed.
- **Metric:** **Re-entry rate** (lapsed ≥7 days → returned within 30). Median lapse length trending down.
- **Dark twin replaced:** guilt notifications, streak repair purchases.

### F5 — The Graduation flywheel *(infinite growth without infinite load)*

```
Habit ─▶ Momentum ≥ 0.85 ─▶ Passive Skill (leaves daily list)
  ▲                                │
  └── Free slot → new harder Gate / new skill / new Hollow Lord ◀┘
```
- **Why it compounds:** capability grows while daily load stays flat, which is what makes "unlimited progression" possible without burnout.
- **UI:** `[Skill acquired: Morning Meds (Passive)]`, Passive Skills shelf on Status Window, new Gate offer.
- **Metric:** Passive Skills per user at day 90 / 180 / 365.
- **Dark twin replaced:** endless grind lists.

### F6 — The Investment flywheel *(personal, never hostage)*

```
Customize (quests, skill trees, Echo names, world, outfits) ─▶ Product fits your life better
     ▲                                                              │
     └──────────────────── more use ◀───────────────────────────────┘
```
- **Why it compounds:** people value what they helped build (the IKEA effect). The more Cheyme is shaped to you, the more useful it is.
- **Ethics check:** the investment is **exportable** (the event log), so it's value, not a cage.
- **Metric:** custom trackables per user. Skill-tree nodes created.
- **Dark twin replaced:** data hostage, identity lock-in.

### F7 — The Memory flywheel *(Facebook Memories, done for self-respect)*

```
Past deeds ─▶ "On this day" Echo / Chronicle anniversary ─▶ Pride, self-continuity
     ▲                                                          │
     └─────────────── reason to return today ◀──────────────────┘
```
- **UI:** one Memory card on the Status Window when there's an anniversary ("1 year ago: Vitamin D 14.8 → inscribed at 34"). User can hide any memory. **Never resurfaces Sanctuary content**, failures or penalties.
- **Metric:** Memory card view → same-day quest clear.

### F8 — The Real-world payoff flywheel *(the one that matters most)*

```
Quests ─▶ Real outcomes (DSA count, re-test improved, EMI paid, placement offer)
  ▲                                    │
  └── Trust in the System ─▶ User raises Strictness (Ratchet) ─▶ more outcomes
```
- **Why it compounds:** when the System visibly changes your life, you *choose* to give it more power. That's the ethical version of "locked in."
- **UI:** Healer's Guild results, Gate bosses tied to real milestones, Trial of the Scribe.
- **Metric:** voluntary Strictness increases. Gates cleared. Doctor visits logged.

### F9 — The Share flywheel *(acquisition, v3)*

```
Chronicle Wrapped / Echo milestone card ─▶ Opt-in share ─▶ Friends install ─▶ (optional) Party
```
- **Rules:** shares only *deeds*, never failures, Condition, mood or health. No referral rewards that gate progress. No leaderboards.
- **Metric:** share rate on yearly Wrapped. Installs per share.

### How they mesh

```
                    F8 Real-world payoff
                           ▲
         F3 Capacity ──▶ F1 RECORD ◀── F5 Graduation
                           │  ▲
            F2 Story ◀─────┘  └───── F7 Memory
                           │
                 F4 Return (catches every fall)
                           │
            F6 Investment ──┘        F9 Share (outward)
```
**F1 is the hub.** Every other flywheel either produces records (F3, F5, F8) or turns records into reasons to return (F2, F7, F9). **F4 is the safety net** that keeps the whole machine from stopping after a bad week.

---

## 6. Frequency design — high frequency, low time

**Target rhythm:** 3–5 short opens per day, under 6 minutes total, plus Rift time (which is phone-*off* time).

| Touchpoint | When | Duration | Pull |
|---|---|---|---|
| **Morning Condition** | User-set (e.g. 08:00) | 20s | Today's quest reveal (ink-in panel), Memory card |
| **Rift entries** | User-scheduled blocks | 25–120 min (in-app but phone locked) | Boss damage on exit |
| **Quick logs** | Any time, mostly via **home-screen widget** | 2–5s | Objective ring closes, gold tick |
| **Evening Report** | User-set (e.g. 21:30) | 30s | Daily clear ceremony, chapter unlock |
| **Sunday Reckoning** | Weekly | 3–5 min | Chronicle page, Pool release, boss weekly result |
| **Season / Rank Evaluation** | Monthly / quarterly | 10 min | Fresh-start landmark, new realm teaser |

**Surfaces beyond the app** (Google's big lesson: be where the user already is):
- **Home-screen widget:** the System panel with today's objectives, tap-to-log. Highest-leverage feature for frequency.
- **Lock-screen / ongoing notification during Rifts:** timer and objective.
- **Quick Settings tile:** "Enter Rift."
- **Wear OS (later):** log meds/physio from the wrist.

### 6.1 The notification engine (Duolingo's method, Cheyme's objective)

- **Candidate pool:** only times and templates the user approved during Awakening.
- **Selector:** a sleeping-recovering bandit (as in Duolingo's KDD 2020 paper) with a recency penalty so the same line doesn't fatigue.
- **Reward signal:** **an objective cleared within 2 hours of the notification.** *Not* an app open.
- **Hard caps:** ≤ 3/day, quiet hours, no guilt copy (lint-checked), Re-entry only at day 3/7/30, auto-suppressed while the Lantern is lit.
- **Learning stays on-device.**

---

## 7. Measuring whether the flywheels spin

Adapted from Google's HEART framework, with Cheyme's priorities:

| HEART | Cheyme signal | Metric |
|---|---|---|
| **Task success** *(primary)* | Quests cleared | **Weekly Cleared Days per Active Player** (North Star) |
| **Retention** | Coming back after lapses | **Re-entry rate**, D30, D90 |
| **Engagement** | Real action, not app time | Rift minutes/week, ◆/◇ evidence share |
| **Adoption** | Depth of use | Gates opened, custom trackables, Passive Skills |
| **Happiness** | User feels better, not worse | Monthly 1-question pulse ("Did Cheyme make this month better?"), **regret signals**: uninstall within 48h of a Penalty, Strictness downgrades |
| **Guardrail** | Not becoming a feed | Median in-app time ≤ 6 min/day. Rising time-in-app is investigated, not celebrated |

**Activation hypothesis to test in alpha:** users who clear 3 Daily Quests and inscribe 1 Echo within 7 days retain at D30 at ≥3× the rate of those who don't. If confirmed, onboarding is tuned to get everyone there (Facebook's method).

---

## 8. The line, in one table

| You want | Dark version (gets deleted) | Cheyme version (gets kept) |
|---|---|---|
| "Addicted" | Compulsive opens, guilt, FOMO | Compulsion toward *doing*, with low app time and high Rift time |
| "Locked in" | Can't leave, data hostage, punishment for leaving | Ratchet you chose, exportable record, the Lantern always within reach |
| "Punished" | Loss of progress, shame | Penalty Quests, harder work with an end |
| "Can't stop playing" | Infinite feed, random loot | A story that advances only when your life does |
| "Keeps coming back" | Streak fear | Return flywheel, Memories, a world that waits for you |

---

## Sources
- Duolingo: [Yancey & Settles, KDD 2020 — A Sleeping, Recovering Bandit Algorithm for Optimizing Recurring Notifications](https://research.Duolingo.com/papers/yancey.kdd20.pdf), [Duolingo blog — the AI behind the meme](https://blog.duolingo.com/hi-its-duo-the-ai-behind-the-meme/)
- Facebook: [Andrew Chen on "7 friends in 10 days"](https://andrewchen.com/my-quora-answer-to-how-do-you-find-insights-like-facebooks-7-friends-in-10-days-to-grow-your-product-faster/), [Mode — Facebook's aha moment](https://mode.com/blog/facebook-aha-moment-simpler-than-you-think/), [Meta Research — the research behind Facebook Memories (2017)](https://research.facebook.com/blog/2017/09/facebook-memories-the-research-behind-the-products-that-connect-you-with-your-past/), [Business Insider on On This Day](https://www.businessinsider.in/How-Facebook-decides-which-memories-to-show-you-in-one-of-its-most-sensitive-features/articleshow/51545126.cms), [New Statesman on Memories and nostalgia](https://newstatesman.com/?p=26589)
- Google: [Local Guides points, levels & badging](https://support.google.com/maps/answer/6225851?hl=en), [TechCrunch on the 2017 Local Guides revamp](https://techcrunch.com/2017/06/13/google-maps-updates-it-local-guides-program-with-a-new-points-system-and-more-levels/). HEART: Rodden, Hutchinson & Fu, CHI 2010.
- Dark patterns in games: [Zagal, Björk & Lewis (FDG 2013)](https://research.chalmers.se/en/publication/177148), [deceptive.design summary](https://www.deceptive.design/articles/dark-patterns-in-the-design-of-games), [Deterding et al., DiGRA 2020 critique](https://eprints.whiterose.ac.uk/156460/1/DiGRA_2020_paper_189.pdf)
- Churn research: [Discontinuance intention of gamification apps (Information Technology & People, 2019)](https://unpaywall.org/10.1108%2FITP-08-2017-0271), [Why do people abandon activity trackers? (Univ. of Lübeck)](https://www.imis.uni-luebeck.de/en/node/10562), [mHealth engagement and abandonment survey (2022)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8872344/), [Baumel et al., JMIR 2019](https://www.jmir.org/2019/9/e14567/)
- FTC v. Amazon: [eMarketer](https://www.emarketer.com/content/amazon-ftc-prime-settlement-2-5-billion)
- Eyal, N. (2014). *Hooked: How to Build Habit-Forming Products*. Marlatt & Gordon (1985). *Relapse Prevention*.
