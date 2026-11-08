# 03 — Master Feature List

Every feature planned for Cheyme, grouped by system.
**Priority:** P0 = personal-use MVP (what you use first) · P1 = public launch · P2 = growth · P3 = later
**Phases** match PRD §14 (0 Core → 1 Rifts & Gates → 2 Evidence & Care → 3 Expansion).

---

## A. The System core

| # | Feature | Description | Pri |
|---|---|---|---|
| A1 | **Awakening** | Cinematic onboarding: Ledger chooses the Player, Status reveal from real baselines | P0 |
| A2 | **System Contract** | Plain-language consent per mechanic, signed by holding the seal. Versioned | P0 |
| A3 | **Status Window** | Home screen: level, rank, title, 6 stats, Condition (HP/MP/Fatigue), Weekly Pool, top skills | P0 |
| A4 | **Condition check** | 20-second morning check (sleep, energy, mood, meds) → sizes the day | P0 |
| A5 | **The Ledger voice** | Templated, terse System copy in `[ panels ]`, lint-checked against banned terms | P0 |
| A6 | **The Codex** | In-app rulebook: every Law, formula, number, contract version and change log | P0 |
| A7 | **Hunter Rank** | E → S → National → Sovereign → Ascendant ★… (infinite) | P0 |
| A8 | **Infinite levels** | `40 × L^1.5` XP curve (steepened from 1.3), no cap | P0 |
| A9 | **Titles** | Pattern-based titles (One Who Returned, Survivor, The Unbending…), equippable | P1 |
| A10 | **Classes** | From the Trial of the Scribe, named from real pursuits | P2 |

## B. Quests

| # | Feature | Description | Pri |
|---|---|---|---|
| B1 | **Daily Quest** | 3–5 objectives across open Gates, sized by Condition, user-set reset hour | P0 |
| B2 | **Implementation intention** | "When ___, I will ___" on every Daily Quest | P0 |
| B3 | **Penalty Quest** | Missed Daily → today's Daily + capped restitution. Clearing expunges | P0 |
| B4 | **Ashen Ghats** | Ignored penalty → Shop closed, Gate paused, Pool share forfeited. Exit by one clear | P0 |
| B5 | **Re-entry Protocol** | 3+ misses → escalation stops, one 5-minute quest, door reopens | P0 |
| B6 | **Emergency Quests** | Real deadlines only (EMI, re-test, OA) | P0 |
| B7 | **Side Quests** | One-off to-dos, capped XP, stale-check after 7 days | P0 |
| B8 | **Hidden Quests** | Discoverable rules that reward noticed behaviors with titles | P1 |
| B9 | **Gate Quests (bosses)** | Multi-week milestone that clears a Gate | P1 |
| B10 | **Trial of the Scribe** | A major real-world trial the user chooses → Class | P2 |
| B11 | **Quest Upgrade / Split** | Elo-driven suggestions to grow or split objectives | P1 |
| B12 | **Weekly objectives** | Lower-frequency habits outside the Daily cap | P1 |

## C. Punishment and strictness

| # | Feature | Description | Pri |
|---|---|---|---|
| C1 | **Hunter Strictness E–S** | User-chosen difficulty for penalties and Rift exits | P0 |
| C2 | **The Ratchet** | Raise strictness instantly, lower it after 72h | P0 |
| C3 | **Restitution cap** | Penalty extra ≤ 50% of a Full day, scaled by Condition | P0 |
| C4 | **Weekly Pool** | Bonus XP/Gold in escrow, 1/7 forfeited per missed day. Earned progress untouched | P0 |
| C5 | **Penalty-survived records** | Survived penalties count toward titles and the Ghat-Forged Talwar | P1 |

## D. Safety and care

| # | Feature | Description | Pri |
|---|---|---|---|
| D1 | **Lantern** | One-tap "I'm not okay": suspends all penalties/shields, shows Tele-MANAS 14416, 112, trusted contact | P0 |
| D2 | **Trusted contact** | One person, one-tap call/message from the Lantern | P0 |
| D3 | **Low-Condition pattern flag** | 10 of 14 days Minimum → suggest doctor, never accuse | P0 |
| D4 | **Healer's Guild** | Meds protocols, re-test dates, doctor visit log | P1 (P0 for personal use) |
| D5 | **Doctor Packet** | 90-day PDF + pre-filled questions for the appointment | P1 (P0 for personal use) |
| D6 | **Isotretinoin mood watch** | Low MP during the course → "tell your dermatologist" (once per 14 days) | P1 |
| D7 | **Photo log** | Monthly skin/hair/posture photos, encrypted, never scored | P2 |
| D8 | **Anniversary awareness** | Warns before hard dates, auto-suspends penalties that day | P2 |

## E. Gates and the world

| # | Feature | Description | Pri |
|---|---|---|---|
| E1 | **Gates** | Life areas: Body, Vitality, Craft, Coin, Bonds, Self | P0 |
| E2 | **3-Gate cap** | Open a 4th only by clearing or sealing one | P0 |
| E3 | **Rift Surge** | 21 days untouched → forced decision: enter or seal with a date | P1 |
| E4 | **World map (Arkapur)** | Persistent illustrated city that only grows. Districts by rank, buildings by Gate clears | P1 |
| E5 | **Lights on/off** | Absence dims the map (cosmetic). First clear back lights it up | P1 |
| E6 | **Player base** | Personal hideout upgraded with Armory purchases | P2 |
| E7 | **Fourteen Realms** | Each Season opens a new realm map | P2 |
| E8 | **Ages (NG+)** | After 14 realms, a new Age with everything kept | P3 |

## F. Combat and the Echo Army

| # | Feature | Description | Pri |
|---|---|---|---|
| F1 | **Hollow Lord boss battles** | Boss HP = real metrics (reels over budget, debt, overdue backlog…) | P1 |
| F2 | **Damage numbers** | Every real improvement plays a hit with the real number | P1 |
| F3 | **3-stage boss art** | Full / wounded / broken illustrations | P1 |
| F4 | **Inscription ceremony** | Defeated real problem → Echo, with a 4s cinematic | P1 (P0 simple version) |
| F5 | **Echo Army** | Permanent dated army with evidence. Ranks Soldier → Marshal | P1 |
| F6 | **Low-MP army view** | Bad days open on the army instead of stats | P1 |
| F7 | **Ashvar, the First Echo** | Named army captain, appears in story and Re-entry | P1 |
| F8 | **Echo naming and customization** | Rename, choose armor trim | P2 |
| F9 | **Rift battle scene** | Focus session shows a slow ambient battle in the Rift biome (24fps, dims) | P2 |

## G. Story

| # | Feature | Description | Pri |
|---|---|---|---|
| G1 | **Season 1 main story** | Prologue + 9 arcs in Arkapur, unlocked by real milestones | P1 (Prologue + Arc 1 in P0) |
| G2 | **Story pacing by deeds** | Chapters unlock by cleared days, never by clock. Nothing expires | P0 |
| G3 | **Storylet engine** | Quality-based narrative: storylets gated on stats, titles, real events | P1 |
| G4 | **Procedural Rift names and intros** | Biome × enemy × objective × twist templates | P1 |
| G5 | **Real-event storylets** | Story reacts to first interview, improved re-test, graduation… | P1 |
| G6 | **Weekly Chronicle** | Mythic-prose page of the week's real deeds, from the event log | P1 |
| G7 | **Chapters and Volumes** | Monthly/yearly compiled Chronicle | P2 |
| G8 | **Chronicle Wrapped** | Yearly shareable recap card (deeds only) | P2 |
| G9 | **Allies** | Meera, Kab, Ananya, Noor, Tara, each hosting a feature | P1 |
| G10 | **Rival arc** | Rehaan Varenya with a player choice in Arc 6 | P2 |
| G11 | **LLM-polished Chronicle** | Optional, fact-checked against events | P3 |

## H. Economy and items

| # | Feature | Description | Pri |
|---|---|---|---|
| H1 | **Gold** | Earned only, never purchasable | P0 |
| H2 | **The Merchant** | Real-world wishlist priced in Gold, 24h cooldown, runway shown | P1 (P0 for personal use) |
| H3 | **Wishlist survival stats** | % of items still wanted after cooldown | P1 |
| H4 | **The Apothecary** | Elixir of Rest, Rift Key, Return Stone, Healer's Seal | P1 |
| H5 | **The Armory** | Cosmetic weapons, outfits, themes, base items | P1 |
| H6 | **Bearer's Arsenal** | Original Indian-weapon set (talwar, katar, chakram, urumi, khanda, gada), earned by deeds | P1 |
| H7 | **Weapon inspection (3D)** | Rotate the weapon in real 3D (Filament) | P2 |
| H8 | **Outfit sets per Season** | Change portrait, Echo trim, panel ornaments | P2 |
| H9 | **No random boxes** | Every reward deterministic and known in advance | P0 (rule) |

## I. Rifts (distraction control)

| # | Feature | Description | Pri |
|---|---|---|---|
| I1 | **Rifts (focus sessions)** | 25–120 min with sealed apps and an objective | P0 |
| I2 | **System shield** | Full-screen block on sealed apps: time left, objective, Return / Flee | P0 |
| I3 | **Flee rules by strictness** | Free → hold → reason → forfeit → limited exits | P0 |
| I4 | **Scheduled Shields** | Recurring windows (sleep, study) with Ratchet on loosening | P1 |
| I5 | **Hard exemptions** | Dialer, SMS, emergency, settings, maps, banking/UPI, health: never blockable | P0 |
| I6 | **Flee analytics** | Patterns surfaced in Sunday Reckoning | P1 |
| I7 | **Quick Settings tile** | "Enter Rift" from the shade | P1 |
| I8 | **iOS Screen Time shields** | FamilyControls + ManagedSettings + DeviceActivity | P3 |
| I9 | **Accessibility mode (optional)** | Foreground-package detection only, own disclosure | P2 |

## J. Customization engine (see 05)

| # | Feature | Description | Pri |
|---|---|---|---|
| J1 | **Trackable model** | Habit / Skill / To-do / Limit / Project in one schema | P0 |
| J2 | **Measurement types** | Boolean, count, duration, quantity, at-most, checklist (scale = Condition only) | P0 |
| J3 | **Flexible schedules** | Daily, weekdays, N per period, every N days, windows, deadlines | P0 |
| J4 | **Partial credit + overachievement bonus** | `c ∈ [0, 1.2]` | P0 |
| J5 | **Fixed daily XP pot** | Adding habits re-splits the pot, no inflation | P0 |
| J6 | **Elo difficulty calibration** | Per-objective difficulty adapts to clear rate | P1 |
| J7 | **Momentum (habit strength)** | Loop Habit Tracker EMA, no resets | P0 |
| J8 | **Lifecycle** | Draft → Trial (7d, no penalties) → Active → Passive → Archived | P0 |
| J9 | **Capacity check** | 5-objective cap prompts swap / passive / weekly | P0 |
| J10 | **Impact preview** | Shows exactly how a new trackable re-splits XP and feeds stats | P1 |
| J11 | **Skills with mastery levels** | Own level track, MMO-style curve, tiers Novice → Grandmaster → Beyond | P1 |
| J12 | **Skill trees** | Milestone DAGs, templates (DSA topics, gym, language levels) | P2 |
| J13 | **Template library** | 1-tap common quests with verifier and stat map pre-filled | P0 |
| J14 | **Stat auto-tagging** | Keyword suggestions + slider confirm | P1 |
| J15 | **Event-sourced history** | Append-only log, versioned rules, grandfathered monotonic values | P0 |

## K. Verifiers (checkers)

| # | Feature | Description | Pri |
|---|---|---|---|
| K1 | **Evidence tiers** | ◆ Verified / ◇ Attested / ○ Claimed | P0 |
| K2 | **Manual + detail** | URL/note/number for Attested | P0 |
| K3 | **Rift timer** | Built-in Verified duration | P0 |
| K4 | **Screen time (UsageStats)** | Limits and Scroll Wraith HP | P0 |
| K5 | **Health Connect** | Steps, workouts, sleep, weight | P1 |
| K6 | **Codeforces / GitHub APIs** | Verified INT | P1 |
| K7 | **NFC / QR tags** | Tap a sticker at the gym or desk | P1 |
| K8 | **Geofence** | Opt-in presence verification | P2 |
| K9 | **Calendar** | Appointments attended | P2 |
| K10 | **Local intent API** | Tasker/Automate/scripts log via signed intents | P2 |
| K11 | **Evidence merging** | Max tier, non-overlapping additive merge, 36h late credit | P0 |

## L. Mind, bonds and Sanctuary

| # | Feature | Description | Pri |
|---|---|---|---|
| L1 | **Mana Drain log** | One-tap rumination log + weekly count | P1 |
| L2 | **Reality Ledger** | Weekly fact vs. interpretation entries, stamped "Interpretation" | P1 |
| L3 | **Taste Log** | Save one thing a week you genuinely like. Builds the Self Gate | P1 |
| L4 | **Connection ladder** | Weekly low-stakes message, cleared on send, replies never tracked | P1 |
| L5 | **Group Gate Quest** | Join a recurring group activity | P2 |
| L6 | **Script Bank** | Boundary/overshare scripts with 10s read timer | P1 |
| L7 | **Sanctuary** | No-game zone: Memorial, Thought Cards, Family notes. Separate encrypted store | P1 |
| L8 | **Party (opt-in)** | One trusted person sees a weekly summary you choose | P3 |

## M. Engagement surfaces (see 04)

| # | Feature | Description | Pri |
|---|---|---|---|
| M1 | **Home-screen widget** | Today's objectives, tap-to-log | P0 |
| M2 | **Morning reveal / Evening report** | The two daily ceremonies | P0 |
| M3 | **Sunday Reckoning** | Weekly record, Pool settle, Chronicle, boss result | P1 |
| M4 | **Seasons** | Monthly fresh-start landmarks | P1 |
| M5 | **Memories ("On this day")** | Anniversary Echo cards, hideable | P2 |
| M6 | **Notification bandit** | User-approved templates, optimized for clears, ≤ 3/day | P2 |
| M7 | **Ongoing Rift notification** | Timer + objective on lock screen | P0 |
| M8 | **Wear OS logging** | Meds/physio from the wrist | P3 |

## N. Graphics, sound and feel (see 02)

| # | Feature | Description | Pri |
|---|---|---|---|
| N1 | **Ink & Gold design system** | Tokens, type, components | P0 |
| N2 | **Rive panel animations** | Ink-in panels, quest clear, level-up | P0 (panels) / P1 (cinematics) |
| N3 | **AGSL shader VFX** | Ink bleed, gold shimmer, penalty crack (Android 13+, fallbacks) | P1 |
| N4 | **Illustrated portraits and bosses** | Commissioned key art | P1 |
| N5 | **Haptic language** | Composition primitives per event | P0 |
| N6 | **Sound and music** | Ledger leitmotif, hybrid orchestral + Indian classical | P1 |
| N7 | **Reduce effects / accessibility** | Reduced motion, contrast, scaling, TalkBack | P0 |
| N8 | **Season asset packs** | Play Asset Delivery | P2 |

## O. Data, privacy and platform

| # | Feature | Description | Pri |
|---|---|---|---|
| O1 | **Local-first encrypted storage** | SQLCipher. Sanctuary in a separate store | P0 |
| O2 | **Full export** | JSON event log + PDF, offline, ≤ 3 taps | P0 |
| O3 | **Full erase** | Local wipe, ≤ 3 taps | P0 |
| O4 | **Granular consent** | Per data type, DPDP-ready consent records | P1 |
| O5 | **E2E encrypted backup** | Optional | P3 |
| O6 | **Multilingual** | English first, then Hindi/Telugu/Tamil | P2 |
| O7 | **iOS app** | Swift + Screen Time API | P3 |

## P. Business (post-launch)

| # | Feature | Description | Pri |
|---|---|---|---|
| P1 | **Free core forever** | Anything affecting outcomes or safety is free | P1 |
| P2 | **Monarch tier** | Cosmetics, themes, extra history, extra Gate slot after 2 clears | P2 |
| P3 | **Never sold** | Penalty relief, Pool protection, stats, Gold, loot boxes, ads, data | P0 (rule) |

---

## Your personal-use MVP (P0 cut)

What to build first so you can start using it yourself in ~4–6 weeks:

1. Awakening + Contract + Status Window + Condition (A1–A5, A7, A8)
2. Daily / Penalty / Ashen Ghats / Re-entry / Emergency / Side Quests (B1–B7)
3. Strictness + Ratchet + Pool (C1–C4)
4. Lantern + trusted contact (D1–D3), plus Healer's Guild and Doctor Packet (D4–D5) because your health items are the highest real-world value
5. Gates with cap (E1–E2)
6. Rifts with shields and exemptions (I1–I3, I5) + screen-time verifier (K4)
7. Customization core (J1–J5, J7–J9, J13, J15) + manual/timer verifiers (K1–K3, K11)
8. Merchant with cooldown (H1–H2)
9. Widget + ongoing Rift notification (M1, M2, M7)
10. Ink & Gold system + Rive panels + haptics + accessibility (N1, N2, N5, N7)
11. Prologue + Arc 1 story and a simple inscription (G1 partial, G2, F4 simple)
12. Local encrypted storage + export + erase (O1–O3)
