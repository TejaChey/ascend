# 06 — The System Overlay, Mana & Loss

**Opal-style screen control, done the way the System would do it: pop-ups over any app, a time currency, and losses that hurt without making you quit.**

**Branch:** `feat/flywheels` · **Date:** 2026-11-03

---

## 0. Short answers

| Question | Answer |
|---|---|
| Can System windows pop up **over any app**, not in the notification shade, like in the manhwa? | **Yes on Android.** "Display over other apps" (`SYSTEM_ALERT_WINDOW`) lets Cheyme draw its own windows over Instagram, YouTube, games, anything. **No on iOS.** iPhones don't allow overlays. iOS gets a styled Screen Time shield screen instead (§6) |
| Can it **sense which app** I'm in? | **Yes.** Usage Access tells us the foreground app within about a second |
| Can it sense **what I'm watching inside** an app (Reels vs DMs, Shorts vs a lecture)? | **Yes in your personal build, risky on the Play Store.** It needs an Accessibility Service reading which screen of the app is open. Fine on a sideloaded APK for your own phone. Google restricts it for store apps (§7) |
| Can time on worthless apps **cost points**? | **Yes.** That's the Mana system (§3) |
| Can it show a **timer over the screen**? | **Yes.** A floating HUD at the screen edge (§2.3) |
| Can it **stop me from uninstalling**? | **I won't build that** (§5). It's banned on the Play Store, it's what malware does, a factory reset beats it anyway, and you're the proof it backfires: you uninstalled Opal in 6 hours. §5 covers what actually keeps people |

---

## 1. Why you uninstalled Opal in 6 hours (the most important data point we have)

You installed a well-funded, polished app and deleted it the same day. The reasons generalize:

1. **It blocked before it earned trust.** Hard restriction on day one triggers *reactance*: when something takes away a freedom, people push back by reclaiming it, and the easiest way to reclaim it is to delete the app. Opal's top mode (Deep Focus) is explicitly uncancellable, so the only exit is uninstall.
2. **A ban, not a budget.** All-or-nothing blocking makes every craving a fight with the app.
3. **It blocked the useful part with the useless part.** Blocking Instagram blocks DMs too. That social cost makes uninstalling feel *justified*.
4. **Nothing to lose by leaving.** Six hours in, you had built nothing in Opal. No record, no story, no army.
5. **Core features behind a paywall.** The most common Opal complaint in reviews is that the useful modes need the ~$100/year Pro plan.

**What the research says works instead:** the *one sec* field experiment (Grüning et al., PNAS 2023, 280 users, 6 weeks) put a pop-up with a short wait **and an option to back out** in front of chosen apps. Openings of those apps dropped **57%**. In their follow-up experiment, **the option to dismiss had the strongest effect**, the time delay also helped, and **the "think about it" message alone did nothing**. Friction plus a choice beats both lectures and walls.

**So Cheyme's rules:**
- **Week 1: observe, don't block.** `[The System is observing.]` It records, shows you the numbers, and on day 7 proposes a Contract based on *your* data.
- **A budget, not a ban** (Mana).
- **Every pop-up has a way out.** Friction and a cost, never a wall (except inside Rifts you started yourself).
- **Gate the drain, not the app.** Reels cost Mana, DMs don't (personal build).
- **Earn more time by doing real things.** A whole app category now does "push-ups to unlock" (Pushscroll, PushUp Time, EarnScroll and more). The System does it better, because it's tied to your quests and story.

---

## 2. The System Overlay

### 2.1 The Watcher (sensing)

| Layer | How | Latency | Build |
|---|---|---|---|
| **App-level** | `UsageStatsManager` polled every ~1s by a foreground service | ~1s | Personal + Play |
| **Screen-level** (Reels vs DMs, Shorts vs long video, game lobby vs match) | `AccessibilityService` listening for window-change events and matching known screen identifiers per app. **Reads screen *type*, never stores content** | instant | **Personal build only** (Play build: optional mode behind its own disclosure, expect review friction) |
| **Device state** | Screen on/off, unlocks, charging, time of day | instant | Both |

Screen-level detection is a small per-app rules file (`watch-rules.json`) that needs updating when Instagram or YouTube change their UI. That's maintenance we accept for the personal build.

### 2.2 App Worth tiers

| Tier | Examples | Effect |
|---|---|---|
| **Worthy** | LeetCode, docs, banking/UPI, maps, calls, health, learning apps | Free. Some feed quests (time in LeetCode → INT evidence) |
| **Neutral** | WhatsApp, Instagram DMs, email | Free. Tracked only |
| **Drain** | Reels, Shorts, TikTok-style feeds, games, endless browsing | **Costs Mana** |
| **Abyss** (optional) | Anything you mark as worst-of-all (e.g. 2 a.m. reels) | Costs Mana ×3 and triggers a warning on entry |

The System **suggests** tiers from week-1 data. You confirm them in the Contract. Changing a tier follows the Ratchet (stricter: instant, looser: 72h).

### 2.3 Pop-up types (System windows over any app)

| Pop-up | When | Content | Actions |
|---|---|---|---|
| **Gate Entry** | Opening a Drain app/screen | `[You are entering a Drain zone.] Mana 32/60 · Cost ×2/min` | Hold 3s to **Enter** · tap to **Leave**. (The one-sec mechanism: short delay + a real choice) |
| **Mana HUD** | While inside a Drain zone | Small draggable floating timer at the screen edge: remaining Mana, a draining bar | Tap to minimize. Never blocks touches |
| **Threshold Warning** | Mana at 50%, 20%, 5 min | `[Warning: Mana 20%. The Scroll Wraith grows stronger.]` | Dismiss · Leave now (+5 Gold for leaving early) |
| **Mana Depleted** | Mana hits 0 | `[Mana depleted.]` | **Leave** · **Overdraw** (if strictness allows: borrow from tomorrow at a cost, §3.3) |
| **Quest Arrival** | Your Daily Quest time, the moment you unlock the phone | `[Daily Quest has arrived.]` over whatever is on screen, with the quest list | Accept → opens Cheyme · Later (10 min snooze, once) |
| **Penalty Notice** | Morning after a missed Daily | Red System window: penalty issued, timer | Accept |
| **Level Up / Quest Clear** | When earned, shown at the next unlock (never mid-video) | `[Level Up]` mini-cinematic, 2s | Tap to dismiss |
| **Rift Seal** | Opening a sealed app during a Rift you started | Full-screen shield (PRD §5.9) | Return to Rift · Flee (per strictness) |
| **Hidden Quest** | Behavior worth noticing (left a Drain zone early 3 times today) | `[Hidden Quest cleared: The One Who Walks Away]` | Dismiss |

**Pop-up rules (hard-coded):**
- Never over: calls, video calls, navigation, camera, banking/UPI, the keyboard while typing, or the Lantern.
- Never more than 1 pop-up per 3 minutes, except Mana Depleted and Rift Seal.
- Quiet hours respected except for Rift Seal and Drain entry (you chose those).
- Every pop-up has a dismiss path. Only Rift Seal can block, and only inside a Rift you started.

### 2.4 Technical shape (Android)

```
CheymeWatcherService  (foreground service, persistent quiet notification;
                       Android 14+: foregroundServiceType="specialUse")
 ├─ ForegroundAppSource     UsageStatsManager poll (1s)  [both builds]
 ├─ ScreenTypeSource        AccessibilityService events   [personal build]
 ├─ WorthClassifier         package + screen type → tier
 ├─ ManaLedger              append-only Mana events (spend, earn, overdraw)
 ├─ PopupDirector           rules engine: what to show, when, rate limits
 └─ OverlayHost             WindowManager TYPE_APPLICATION_OVERLAY windows
                              - interactive windows: consume touches
                              - HUD: FLAG_NOT_TOUCHABLE, opacity ≤ 0.8
                                (Android 12+ blocks touches passing through
                                 more opaque overlays from other apps)
```

**Permissions (each with its own explanation screen):** Display over other apps · Usage access · Notifications · Accessibility (personal build) · Battery optimization exemption.

**The India-specific gotcha:** Xiaomi/Redmi/POCO, Realme, Oppo, Vivo and OnePlus aggressively kill background services. Without per-brand "autostart" and "no battery restriction" settings, the Watcher dies and the pop-ups stop. Onboarding needs a per-brand setup guide (screenshots per OEM), plus a self-check that warns `[The System's sight has been severed.]` if the service was killed.

Some apps (mostly banking) can hide overlays over themselves (Android 12+). That's fine: they're Worthy anyway.

### 2.5 Sound and vibration for pop-ups

| Pop-up | Sound (≤1.5s) | Vibration |
|---|---|---|
| Gate Entry | Low glassy chime, door hum | Single soft tick |
| Mana HUD | Silent | None |
| Threshold Warning | Two-tone alert, rising | Double tick |
| Mana Depleted | Heavy bell, short | One strong thud |
| Quest Arrival | The System's signature chime (one recognizable 3–4 note motif) | Tick-tick-thud |
| Penalty Notice | Cracked low bell | One long buzz |
| Level Up | Rising choir/orchestral sting | Crescendo (ticks rising into a spin) |
| Hidden Quest | Sparkle + chime | Quick double tick |

Sound respects silent/vibrate mode. Vibration always plays (it's how the System "touches" you even in silence). A **System Voice** option (text-to-speech in a deep, flat voice reading the window aloud) is a personal-build toggle. The signature chime should be the first sound asset made. It's the sound people will associate with the app.

---

## 3. Mana — the time currency

### 3.1 The rules

- **Daily Mana** = your Drain-time allowance in minutes. Starts from your week-1 average minus 20% (meeting you where you are), then the Contract sets a target that tightens weekly (e.g. 120 → 100 → 80 → 60).
- **Spending:** 1 Mana per minute in Drain apps, ×2 in Reels/Shorts-type screens, ×3 in Abyss.
- **Earning extra Mana** (capped at +50% of the daily allowance):

| Action | Mana |
|---|---|
| Daily Quest cleared | +15 |
| Each 30 min in a Rift | +5 |
| 20 push-ups / squats (camera or manual) | +5 |
| Leaving a Drain zone before a warning | +2 |
| Walking 3,000 steps (Health Connect) | +5 |

- **Unspent Mana converts to Gold** at day's end (10 unspent → 5 Gold). *Not scrolling literally pays.*

### 3.2 Negative points — Mana Debt and Corruption

When you go past zero (Overdraw), you're in **Mana Debt**:
- Tomorrow's allowance is reduced by **1.5× the debt**.
- Your Status Window gets a **Corruption** mark (a visible status effect, see §4) until the debt is repaid.
- Debt feeds the **Scroll Wraith**: it heals by the debt amount (honest, verified data).

Corruption is the "negative points" you asked for. It sits on top of your stats, not inside them, and it's cleared by repaying the debt, never by time alone.

### 3.3 Overdraw by strictness

| Strictness | Overdraw allowed? |
|---|---|
| E–C | Yes, unlimited (debt still applies) |
| B | Up to 15 min/day |
| A | Up to 5 min/day |
| S | No. Mana Depleted is a wall until midnight (except Neutral/Worthy apps) |

> **Personal build override (decision 4, §10):** Overdraw is off at every strictness level. At 0 crystals, Drain apps are walled until the daily reset.

---

## 4. Loss that hurts — the Loss Ladder

You want missing a habit to *hurt*. The trap is making it hurt in a way that ends with you quitting. Losing levels or resetting a streak to zero does that: one bad week and "what's the point" wins. So the System takes away **what you're holding right now** (bonuses, momentum, comfort, status), which is felt immediately, and **never what you've built** (levels, stats, Echoes, story).

Each rung is temporary and cleared by doing the thing.

| Rung | Trigger | What you lose | How it ends |
|---|---|---|---|
| **1. Combo break** | Miss a Daily Quest | Your **Combo multiplier** (builds ×1.0 → ×2.0 over 21 straight clears, boosting XP and Gold) **halves** | Rebuilds with each clear |
| **2. Weekly Pool bleed** | Same | 1/7 of the escrowed bonus XP/Gold | Next Monday's new Pool |
| **3. Debuff: Weakened** | Penalty Quest issued | `[Debuff: Weakened — XP −25%]` shown on the Status Window, portrait dimmed | Clear the Penalty Quest |
| **4. Mana Sickness** | Penalty Quest ignored (sent to the Ashen Ghats) | Tomorrow's Mana **halved**. The punishment is less scrolling, which hurts in the moment and helps you | Clear one Daily Quest |
| **5. District falls** | 2 days in the Ashen Ghats | A district of the city map is overrun: monsters on the map, the Night Bazaar closes (Shop locked), story frozen, the linked Hollow Lord heals to full | Clear a "Reclaim the District" quest |
| **6. Gold tithe** *(Hard Mode, opt-in, strictness A/S)* | Entering the Ashen Ghats | **10% of current Gold**, never more than 10%, never below zero | Permanent: it's a fine |
| **7. Rank stall** | Fewer than 18 cleared days in a month | No promotion at the monthly Rank Evaluation (never a demotion) | Next month |
| ⛔ | Never, at any rung | Levels, stats, Echoes, titles, story chapters, world items | — |

**Why this hurts more than losing levels:** levels are abstract and far away. A halved combo, a dimmed portrait, half your scrolling time tomorrow and a burning district on the map are **visible, immediate, and personal**. That's what loss aversion actually responds to. And because none of it is permanent (except the opt-in Gold tithe), there's always a way back, which is what keeps you from deleting the app after a bad week.

**The Lantern still overrides every rung.** On a real crisis day, nothing is lost.

---

## 5. Keeping people from uninstalling

### 5.1 What I won't build, and why

| Request | Why not |
|---|---|
| Blocking uninstall (Device Admin / device owner) | Banned on the Play Store, flagged as malware, and beaten by safe mode or a factory reset anyway |
| Hiding the app icon, disguising the app | Stalkerware behavior |
| Bouncing you out of Settings when you try to uninstall | Accessibility abuse. Play removes apps for this. Traps the user in their own phone |
| Blocking calls, SMS or emergency | Safety |

More importantly, **it doesn't work for the goal.** The harder the lock, the sooner the uninstall. Opal's uncancellable mode is exactly what made you delete it.

### 5.2 What I will build: friction at the exit, value to stay

1. **Uninstall friction window (personal build).** If you open Cheyme's app-info/uninstall screen, a System window appears over it: your level, Echo count, current Combo, and `[Abandon the System?]` with a 10-second hold. It **never blocks**. After 10 seconds, uninstall works normally. Friction, not a trap. That's the line the most careful open-source blocker (FocusForcePlus) draws too.
2. **Disabling the System takes 72 hours** (the Ratchet). Uninstalling is instant, but most impulse-quits are "turn this off right now", and that can wait.
3. **The exit interview.** Turning off the Watcher from inside the app asks one question: `[What did the System do wrong?]` with 5 options. That's data to fix the real cause.
4. **Things worth staying for:** the story, the Echo Army, the Chronicle, Memories, and an export so leaving never feels like losing years.
5. **Never block before trust.** Week 1 is observe-only.
6. **Never paywall the core.** Blocking, Mana, quests and safety are free.

---

## 6. iOS version (later)

| Android feature | iOS equivalent |
|---|---|
| Pop-ups over any app | ❌ Not possible. **Shield screen** (Screen Time `ShieldConfiguration`) styled as a System window when a limited app opens |
| Mana HUD | Live Activity / Dynamic Island countdown |
| Foreground app sensing | `DeviceActivity` thresholds (coarse, privacy-preserving) |
| Reels-vs-DMs detection | ❌ Not possible |
| Quest Arrival pop-up | Time-sensitive notification (still in the notification system) |

The full manhwa-style "window appears in your vision" experience is **Android-only**.

---

## 7. Two builds

| | **Personal build** (your phone, sideloaded APK) | **Play build** (public) |
|---|---|---|
| Accessibility screen detection | ✅ On | Optional mode, own disclosure, review risk |
| Uninstall friction window | ✅ | ❌ (needs Accessibility) |
| Manhwa skin (names, art, panels) | ✅ (private, never distributed) | ❌ Original Cheyme skin only |
| System Voice (TTS) | ✅ | ✅ |
| Everything else | Same engine | Same engine |

Same codebase, two Gradle flavors: `personal` and `play`. The skin (all names, art, sounds, strings) is a swappable content pack, so the manhwa skin never touches the shippable build (§8).

---

## 8. Manhwa 1:1 mapping — how it will work

You want every tool, utility, character and villain mapped one to one, with manhwa art in the UI. Here's the plan that gets you that without wrecking a future launch:

### 8.1 Skins

```
skins/
 ├─ canon/      ← manhwa names, cropped panels, character art, item art, System text style
 │               PRIVATE: personal build only, git-ignored, never pushed, never shipped
 └─ cheyme/     ← original names and art (Ledger, Echoes, Hollow Lords…), Play build
```

The engine, mechanics and screens are identical. Only the content pack changes. When you're ready to launch, a designer redraws the canon skin item by item, using the provenance list, and nothing else changes.

### 8.2 What I'll do once you upload the manhwa

1. **Index it:** chapters, pages, panel count.
2. **Catalog everything** in `docs/07-canon-catalog.md`: every System window type and its wording style, every quest type, penalty, reward, skill, item (weapons, potions, keys, boxes), shop, inventory, stat, rank, dungeon/gate type, character, Monarch/villain, and location, each with chapter/page references.
3. **Map each one to a Cheyme feature** (one row per canon element → app mechanic → screen → build). Elements with no real-life use get flagged for you to decide.
4. **Crop reference images** into `skins/canon/` (System windows, items, characters, villains), named by catalog ID.
5. **Rewrite the Stitch prompts per screen**, each naming the exact reference crops to attach, so Stitch matches the manhwa one to one.
6. **Character and villain pages:** the canon skin uses the manhwa art directly. For the Play build we'll need commissioned art in the same anime style.

### 8.3 How to upload

Put files here (create the folders, any format: CBZ, PDF, image folders):
```
design/manhwa/      ← the manhwa (git-ignored)
design/stitch/      ← your Stitch shots and exports
design/research/    ← your own research notes
```

A full manhwa is thousands of panels. I'll process it in chapter batches, System-heavy chapters first. If there are chapters or scenes you especially love, tell me and those go first.

---

## 9. New features this adds

| # | Feature | Pri |
|---|---|---|
| Q1 | Watcher service (UsageStats, 1s) | P0 |
| Q2 | Screen-type detection via Accessibility (personal build) | P0 personal |
| Q3 | App Worth tiers with week-1 suggestions | P0 |
| Q4 | Observe-only first week + data-based Contract proposal | P0 |
| Q5 | Overlay pop-ups: Gate Entry, HUD, warnings, Depleted, Quest Arrival, Penalty, Level Up, Hidden Quest | P0 |
| Q6 | Mana currency: allowance, multipliers, earning, unspent → Gold | P0 |
| Q7 | Mana Debt, Overdraw, Corruption status | P0 |
| Q8 | Loss Ladder: Combo, Weakened, Mana Sickness, District falls, Gold tithe (Hard Mode), Rank stall | P0 |
| Q9 | Exercise-to-earn Mana (manual count first, camera pose counting later) | P1 |
| Q10 | OEM battery setup guide + service-killed detection | P0 |
| Q11 | Uninstall friction window (personal build) + exit interview | P1 |
| Q12 | System chime + per-pop-up sound/vibration set | P0 |
| Q13 | System Voice (TTS) | P2 |
| Q14 | Skin system: `canon` (private) / `cheyme` (Play) content packs | P0 |
| Q15 | iOS shield styling + Live Activity Mana timer | P3 |

---

## 10. Decisions (locked 2026-11-03)

| # | Decision | Consequence for the build |
|---|---|---|
| 1 | **Every Android device, with device-specific handling** | An OEM layer detects the brand (Xiaomi/Redmi/POCO, Samsung, Realme, Oppo, Vivo, OnePlus, Motorola, Pixel, others) and runs that brand's setup: autostart, battery restriction, background lock, overlay permission screen. A self-check runs every 15 min and on every unlock. If the Watcher was killed, the next unlock shows `[The System's sight has been severed.]` with a one-tap fix |
| 2 | **Personal build, sideloaded** | Accessibility screen-type detection, uninstall friction window and canon skin are on |
| 3 | **Drain apps: Instagram, YouTube, X** | Costs below. DMs on Instagram and X are Neutral (free). Reels, Shorts and feeds are Drain |
| 4 | **Start with a base of Mana Crystals. At 0, the Drain apps can't be opened** | Mana Depleted becomes a wall at every strictness level: no Overdraw. Instagram, YouTube and X shield until the daily reset. Earning crystals (quests, Rifts, push-ups) is the only way to reopen them the same day |
| 5 | **Hard Mode Gold tithe: on** | 10% of Gold on entering the Ashen Ghats, capped, never below zero, never during the Lantern |
| 6 | **Strictness: default D, S kept but locked** (decided 2026-11-03) | You start at D: +25% restitution on a missed Daily, 10-second hold to leave a Rift. Each rank unlocks on its own schedule (C day 7, B day 14, A day 21, S day 30 + 2 Gate clears). Raise when it feels easy; lowering takes 72h. The 0-crystal wall applies at every rank |

### 10.1 Mana Crystal costs for your three apps

| App / screen | Tier | Crystals per minute |
|---|---|---|
| Instagram DMs | Neutral | 0 |
| Instagram feed, Explore, Stories | Drain | 1 |
| Instagram Reels | Drain | 2 |
| YouTube long-form (outside a Rift) | Drain | 1 |
| YouTube Shorts | Drain | 2 |
| X DMs | Neutral | 0 |
| X timeline, Explore | Drain | 1 |

### 10.2 Starting allowance

**90 crystals/day in week 1, stepping down 10 per week to a floor of 60.** Day-one restriction is what made you delete Opal, so the wall exists from day one but starts loose and tightens. Lowering the floor is instant (stricter). Raising it takes 72h (the Ratchet).

### 10.3 The YouTube problem, and the fix

DSA lectures and tutorials live on YouTube, and a hard wall at 0 crystals would block them. The fix is the **Study Rift**: start a Rift and tag YouTube as a study tool. Inside that Rift, long-form YouTube costs 0 crystals and counts as focus time, while Shorts stay sealed (detected by screen type in the personal build). Outside a Rift, YouTube costs crystals like any Drain app.

## Sources
- [Grüning, Riedel & Lorenz-Spreen (2023), *PNAS* — one sec field experiment (abstract)](https://pesquisa.bvsalud.org/ses/resource/pt/mdl-36795756), [summary](https://synosys.github.io/publication/phillipp-2023-smartphone)
- Opal: [Headway review](https://makeheadway.com/blog/opal-app-review/), [Lifestack review](https://lifestack.ai/blog/opal-focus-app), [App Store listing](https://apps.apple.com/US/app/id1497465230), [competitor critique (biased source)](https://cursedscreen-website.pages.dev/blog/opal-alternative/)
- Exercise-to-unlock apps: [Pushscroll](https://spark.mwm.ai/en/apps/pushscroll-screen-time-control/6741765734), [PushUp Time](https://apps.apple.com/app/id6760923318), [EarnScroll](https://apps.apple.com/us/app/id6760631027), [RepPass](https://apps.apple.com/us/app/-/id6761640708)
- Android overlays: [Android Developers — Untrusted touch events](https://medium.com/androiddevelopers/untrusted-touch-events-2c0e0b9c374c), [OWASP MASTG — overlay testing](https://mas.owasp.org/MASTG/tests/android/MASVS-PLATFORM/MASTG-TEST-0035/)
- Friction-not-trap principle: [FocusForcePlus CONTRIBUTING.md](https://github.com/karOS555/FocusForcePlus/blob/main/CONTRIBUTING.md)

---

## 11. Built on the phone (2026-11-03)

Running on an iQOO (Android 16), personal build:

| Piece | How it works now | Where |
|---|---|---|
| **Gate Pass** | Opening Instagram, YouTube or X shows the pass: type why, pick minutes (capped at the crystals you have), hold to enter (3 s, 6 s from the 3rd pass). The pass is a time window for that app and survives switching away. When it ends you see your own words | `WatcherService.kt`, `index.html` (`drain`, `passend`) |
| **Mana** | 90 a day in week 1, −10 a week to a floor of 60. Day runs 04:00–04:00. 1 crystal per minute in a Drain app, counted per second, only with the screen on and a pass active | `ManaLedger.kt` |
| **The wall** | At 0 crystals the Drain apps show `[Mana Crystals depleted]` and stay sealed until 04:00. No overdraw. Running dry mid-pass brings the wall down immediately | `mana` window |
| **Earning** | Daily Quest clear +15 (once a day), Gate Mana loot, capped at half the allowance per day | `SystemBridge.kt` → `ManaLedger.earn` |
| **Penalty Zone** | A day that ends without a Daily Quest clear (the install day is free; days the phone wasn't touched count as missed) seals the Drain apps the next day until that day's Daily Quest is cleared. Always ends: the next reset re-judges | `pzone` window, `ManaLedger.rollover` |
| **Windows don't follow you** | A System window closes when you move to a different app (Settings, the shade, a call) | `OverlayController.shownFor` |

| **The Lantern** | "I'm not okay" on every System window. One tap pauses penalties, the wall, Gate Passes and pop-ups for up to 72 h or until put out; the day never counts as missed. Calm screen with Tele-MANAS 14416 (dialer), 112, a breathing guide | `lantern` window, `ManaLedger.lightLantern` |
| **Re-entry** | After 3 missed days in a row the Penalty Zone becomes a Re-entry Quest: any progress on your easiest quest reopens everything and counts toward "One Who Returned" | `pzone` (reentry), `ManaLedger.reentryCleared` |
| **Daily Quest arrival** | Pops up once a day at your time (Settings) over any app except calls, camera, maps; loggable right there | `quest` (arrival) |
| **Accessibility (personal build)** | Instant detection; Back-then-Home closes Drain apps so videos can't float; browsers' instagram.com / youtube.com / x.com count as the apps; switches itself off for payment apps (UPI anti-fraud check), restored with the volume-key shortcut | `SystemAccessibility.kt` |
| **Your Contract** | Drain apps and sites editable in Settings, ×1–×3; adding instant, removing after 72 h; calls, maps, camera, Settings, payment apps and Cheyme can never be added | `Drain.kt`, `drainset` window |
| **AI forge (optional)** | Your own key (Gemini free tier works with the Lite model); "Describe it" in Forge drafts a quest you review before saving | `ai.js` |

**Tests:** 22 unit tests (`ManaLedgerTest.kt`, `DrainTest.kt`); originally 11 over the ledger (`ManaLedgerTest.kt`): day reset at 04:00, weekly allowance, wall at 0, ×2 cost, earn cap, free install day, penalty and its lifting, days away count as missed.

**Not yet:** Reels/Shorts at ×2 (needs screen-type detection), the Mana HUD at the screen edge, unspent Mana → Gold, the Loss Ladder rungs beyond the Penalty Zone, the Lantern's trusted contact and mood-check triggers, Re-entry notifications on days 3/7/30, a performance pass on the window animations.
