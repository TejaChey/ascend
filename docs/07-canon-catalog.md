# 07 — Canon Catalog: the manhwa, mapped 1:1 to the app

**Source:** the uploaded manhwa, chapters 1–140 (141 PDFs, ~10,400 pages), processed with on-device OCR (Apple Vision) plus visual review of key pages.
**Scope:** the private **canon skin** for the personal build (see [06](06-system-overlay-mana-and-loss.md) §7–8). Nothing in this catalog ships in the Play build.
**References** are written `ch.page` (e.g. `11.77` = chapter 11, page 77 of that chapter's PDF), so any element can be re-found and cropped.

---

## A. The System UI component library

> **Superseded for pop-ups and panels (2026-11-03):** the System windows now follow the **anime** style, specified in [08-system-window-spec.md](08-system-window-spec.md). This section stays as the reference for the manhwa's screen *layouts* (Status, Inventory, Store, Quest Directions, §A6), which the anime-style frame wraps.

Every System screen in the manhwa is built from five components. Reproduce these exactly and every app screen will feel like the manhwa.

### A1. The Window (full panel)
*Refs: Quest Directions `11.77`, Status `12.49`, Skills/Inventory `12.44`, Store `43.19`*

| Part | Spec |
|---|---|
| Body | Translucent deep-blue glass, darker at the edges, slightly lighter top band. In dark scenes it's near-opaque navy, over bright scenes the background bleeds through |
| Corners | Ornate cyan filigree in all four corners (Art Nouveau-style vine scrolls), glowing |
| Crest | A symmetrical cyan ornament centered on the top edge |
| Controls | `— X` (minimize, close) top right, thin white |
| Title bar | Circle-icon + title in **all caps, bold condensed sans**, white with a soft glow, between two thin horizontal cyan light-lines |
| Body text | All caps, condensed sans, white |
| Numbers | **Serif** numerals in square brackets: `[0/100]`, `[0/10km]` (the one serif element in the whole system) |
| Accent colors | **Green**: positive, goals, the word PLAYER, names. **Red**: warning, punishment, danger. **Blue**: item names. **Magenta**: rune and rare-skill names. **Gold/yellow**: occasionally for emphasis |
| Icons | Thin white line icons in circles: `!` (quests, alarms), coin (store), disc (inventory), stopwatch (time limit) |

### A2. The Alarm (horizontal banner)
*Refs: Penalty Zone transfer `42.36`, Level up `36.53`*

A short wide Window: `! ALARM` title, one bracketed message line with one colored keyword (`[YOU LEVELED UP!]` with LEVELED in green; `[... PENALTY ZONE.]` in red). **Appears with vertical light beams above and below it**, like a hologram projecting in. This is the pop-up that goes over other apps.

### A3. The Tooltip (compact info card)
*Refs: Knight Killer `43.22`, Rune Stone `43.25`*

No title bar, no controls. Dark glass, glowing cyan corner filigree, a crest centered on the top edge. Text lines: `[ITEM: name]` (name in blue), `ITEM CLASS: B`, `TYPE`, stat line (`+75 ATTACK`), `EFFECT '...'`. Used for items, runes, skills, titles, buffs.

### A4. The Hologram Alert (emergency)
*Ref: Emergency Quest `23.42`*

Frameless, bright electric-blue rectangle with **vertical scan-line glitch texture**, text centered, heavy use of red and green keywords. Used only for Emergency Quests. Feels urgent and unstable.

### A5. The Inline Message
*Refs: throughout (skill activations, fatigue readouts, buffs)*

A single bracketed line floating in the scene: `[SKILL: SPRINT WAS ACTIVATED.]`, `[FATIGUE: 57]`, `[HP: 1036 / 10278]`. No panel or a minimal strip. Used for live status changes.

### A6. Screen layouts

| Screen | Layout (from the manhwa) | Ref |
|---|---|---|
| **Status** | Left and right columns of 5 dark square equipment slots each, framing a glowing pixel-art avatar silhouette with the name in green above. Right panel: NAME, LEVEL, JOB, FATIGUE, TITLE, HP and MP with thin bars, divider, five stats (STRENGTH, VITALITY, AGILITY, INTELLIGENCE, SENSE) each with a small `+` button, divider, REMAINING POINTS | `12.49` |
| **Inventory** | Category tabs across the top, a grid of dark square slots, Gold counter (coin icon + number) at the bottom | `12.44` |
| **Skills** | Two sections: `[PASSIVE]` and `[ACTIVE]`, each a list | `12.44`, `13.107` |
| **Store** | Category tabs, then rows: white weapon silhouette icon, item name, price in serif `890,000 G`, small cyan `BUY` button. Footer: Gold balance with coin icon, `BUY` / `SELL` toggle | `43.19` |
| **Quest Directions** | `! QUEST DIRECTIONS` title, quest name line, green `GOAL` label, objective rows `[INCOMPLETE] NAME ........ [0/100]`, red `WARNING!` line, stopwatch icon at bottom | `11.77` |
| **Quest Rewards** | `QUEST REWARDS` title, "choose your reward" line, numbered options `REWARD #1. …` | `12.39`, `22.83` |

### A7. Typography match (free fonts)

| Manhwa element | Closest free font (Google Fonts, OFL) |
|---|---|
| Titles and body (bold condensed caps) | **Oswald** 600 / **Bebas Neue** for titles, **Barlow Condensed** 600 for body |
| Bracketed serif numbers | **Cinzel** or **Libre Caslon Text** |
| Speech/narration (not System) | **Comic Neue** or **Bangers** for SFX only |

> These are matches, not the manhwa's own lettering fonts. Close enough that the windows read as identical at phone size.

### A8. Motion and sound cues seen in the manhwa

- Windows **flicker in** with light beams (A2), sometimes tilted in 3D perspective (`43.19`, `12.44`).
- A distinct "ding" SFX accompanies System windows (the Korean onomatopoeia drawn next to the level-up alarm `36.53`). The app's signature chime should be a bright, short, glassy "ding" to match.
- Electric crackle around items and weapons on equip (`43.22`).

---

## B. System mechanics → app (1:1)

| ID | Canon element | Refs | In the manhwa | In the app (canon skin) |
|---|---|---|---|---|
| B1 | **Secret Quest: Courage of the Weak** | `10.80`, `25.30` | A hidden quest the Player completed without knowing, by staying behind | **Awakening.** The app reveals a Secret Quest you already cleared: *installing it and choosing to change.* Its reward is unlocked later (`25.30`: it cured all diseases and status effects), so the app's version pays off at your first big health milestone |
| B2 | **Right to become a Player** (accept / refuse) | `10.85`–`10.87` | Accept, or refuse and die | Accept / Not now. **No death threat** (Law 4) |
| B3 | **[WELCOME, PLAYER.]** | `10.93`, `11.1` | First System greeting | First screen after accepting, full-screen Window A1 |
| B4 | **System rules** ("will help the Player's growth… may be a penalty") | `11.71` | The System's terms | **The Contract**, shown as System windows, signed by holding the seal |
| B5 | **Daily Quest: Getting Ready to Become Powerful** | `11.77`, `18.30`, `42.29` | Push-ups, curl-ups, squats, running, with `[INCOMPLETE]` rows, `GOAL`, `WARNING!` and a stopwatch | **Daily Quest** screen, identical layout. Objectives = your habits. `[INCOMPLETE]/[COMPLETE]` row states, `[0/2]` serif counters, red WARNING line, stopwatch = reset timer |
| B6 | **Failure → moved to the Penalty Zone** | `11.87`, `42.33`, `42.36` | Alarm, then teleport | **Alarm pop-up over any app** (Window A2): `[YOU ARE BEING MOVED TO THE PENALTY ZONE.]` |
| B7 | **Penalty Quest: Survive** | `11.101`, `12.11`–`12.20`, `42.61`–`43.33` | Survive 4 hours in a desert with giant centipedes | **Penalty Quest = survive a locked Rift.** All Drain apps sealed, no fleeing for the duration. "Survive" means not breaking it. Completion shows `[PENALTY QUEST COMPLETE]` |
| B8 | **Penalty Zone restrictions** | `38.28` (job-change area: potions and shop disabled, no heal on level-up) | Rules of a restricted zone | **Penalty Zone state** (Loss Ladder rungs 3–5): Store closed, Mana Potions disabled, level-up doesn't clear debuffs |
| B9 | **Quest Rewards: choose one** (Status Recovery / Stat Points / Random Box) | `12.39`, `22.83`, `24.121`, `34.28` | Pick a reward after the Daily | **Daily clear reward choice:** *Status Recovery* = clear Fatigue and one debuff · *Stat Points* = +3 allocatable points · *Box* = see B10 |
| B10 | **Blessed / Cursed Random Box** | `26.72`, `61.23` | Blessed gives what the Player *wants*, Cursed gives what the Player *needs* | **Kept, made deterministic** (no gambling, INV-12): *Blessed* = Gold toward a Merchant wishlist item you want · *Cursed* = the item your data says you need (Elixir of Rest when Fatigue is high, Rift Key when Drain time is high, Mana Potion when Mana is low) |
| B11 | **Status window** | `12.49` | Name, level, job, title, fatigue, HP/MP, 5 stats with `+` buttons, remaining points, equipment slots, avatar | **Status screen, identical layout.** Stats: STRENGTH, VITALITY, AGILITY, INTELLIGENCE, SENSE (canon names). Evidence-derived growth plus **allocatable points** from level-ups (autonomy: you choose where bonus points go) |
| B12 | **Fatigue** | `22.43`, `22.75`, `42.46`, `42.50` | Rises with exertion; sleep restores it | Condition **Fatigue** from quest load vs. sleep (Health Connect). `[YOUR FATIGUE IS BEING RESTORED.]` inline message after a good night |
| B13 | **HP / MP** | `23.70`, `41.44`, `42.46` | Health and mana pools | **HP** = physical Condition · **MP** = Mana Crystals (the time currency, [06](06-system-overlay-mana-and-loss.md) §3). The canon "MP" bar *is* your scrolling allowance |
| B14 | **Level up restores status** | `36.53`, `43.12`–`43.15` | Leveling heals fully | Level-up clears Fatigue and the Weakened debuff (not Corruption, which needs debt repaid) |
| B15 | **Inventory** | `12.44`, `13.71` | Tabbed slot grid, Gold counter | **Inventory screen**, identical |
| B16 | **Skills: Passive / Active** | `12.44`, `13.107`, `36.40` | Two lists, levels (`LV.1`) | **Skills screen.** *Passive* = graduated habits (Passive Skills, PRD §5.14). *Active* = app abilities you trigger (B17). Skills level up with use (`[SKILL HAS LEVELED UP!]`) |
| B17 | **Rune Stones** (break to learn a skill) | `34.42`, `40.84`, `43.25`–`43.26` | Breaking a rune teaches a skill | **How app features unlock.** You earn a Rune Stone at milestones and break it to learn a new ability (C-table below). Progressive disclosure: day 1 isn't overwhelming, and every week something new unlocks |
| B18 | **Store** | `43.19` | Tabs, item rows, prices, BUY/SELL, Gold | **Store screen**, identical. Tabs: Weapons · Armor · Consumables · Merchant (real-world wishlist) |
| B19 | **Gold** (`G`, pouches) | `38.65`–`38.66`, `38.97` | Currency from loot | **Gold**, earned from quests, Gate clears, unspent Mana |
| B20 | **Dungeon Key → Instant Dungeon** | `12.59`, `12.71`, `26.83` | Key opens a private dungeon anytime | **Rift Key → Instant Dungeon** = start a focus session. `[YOU HAVE ENTERED THE INSTANT DUNGEON.]` alarm on start |
| B21 | **Emergency Quest** (kill the enemies / extermination, or your heart stops) | `23.38`–`23.65`, `32.90`–`32.92`, `24.120` | Sudden lethal-stakes quest | **Emergency Quest = real deadline** (EMI, re-test, OA), shown as the hologram alert (A4). The failure stake is a Loss Ladder rung, **never death** |
| B22 | **Hidden Quest** | `26.69` | A quest that converts into a better hidden version | **Hidden Quests** triggered by behavior worth noticing. Bigger rewards |
| B23 | **Normal Quest chains** (Collect Demon's Souls, Parts 1–2, with completion requirement, reward choice, hidden reward) | `57.15`, `61.16`, `80.32` | Multi-part quest with chosen rewards | **Gate quest chains** (e.g. "100 DSA problems: Part 1 of 4"), each part with a reward choice and a hidden reward |
| B24 | **Job Change Quest** | `36.55`–`36.56`, `41.9`, `44.59`–`45.36` | Trial of survival against knights, ends with the System analysing the Player, then a new job | **Job Change Quest** = your biggest real milestone (you choose it). Ends with a System screen *analysing your actions* (your real data, `44.61`) and grants a **Job** |
| B25 | **Job: Necromancer**, job-exclusive skills, bonus stats | `45.7`, `45.34`–`45.35` | Job grants exclusive skills | Job grants **Shadow Extraction** (B26) and bonus allocatable points |
| B26 | **Shadow Extraction ("ARISE")**, extraction can fail, limited slots (`30/30`) | `45.45`, `45.53`, `45.70`–`45.74` | Defeated enemies rise as shadow soldiers | **ARISE = inscribe a beaten real problem as a shadow soldier.** Extraction "fails" if the evidence is weak (e.g. a re-test not logged yet), and you retry. Shadow capacity grows with level |
| B27 | **Shadow Storage / Save** | `45.54` | Keep shadows | Shadow Army roster |
| B28 | **Shadow Exchange** (swap places with a shadow) | `88.44` | Teleport | One tap from any pop-up drops you straight into your next scheduled Rift |
| B29 | **Titles** with effects | `15.16`, `45.36`, `45.92`, `88.35` | Equippable titles with passive effects | **Titles**, one equipped, each with a small real effect (C-table) |
| B30 | **Buffs / status effects** | `25.26`, `74.51` | Cures, removals | **Buffs & Debuffs** on the Status window (Weakened, Mana Sickness, Corruption) with inline messages |
| B31 | **Item Class** (E → S, `??`) | `12.59`, `43.22`, `61.11` | Rarity grade | Item rarity: E, D, C, B, A, S, `??` (unknown until identified) |
| B32 | **Set items** (set effect when all equipped) | `60.7`, `61.11`, `88.6` | Demon Monarch's earring/necklace/ring | **Set bonus = clear all 3 open Gates.** Each Gate's boss drops one piece |
| B33 | **Ingredients → crafting** | `60.6`, `88.5`–`88.17` | Gather ingredients, craft an S-class item | **Crafting:** ingredients drop from real milestones and combine into big items (B34) |
| B34 | **Holy Water of Life** (crafted, cures the mother's Eternal Sleep) | `61` (quest), `88.17`–`88.21` | The goal that drove the whole Demon Castle arc | **Your own Holy Water of Life:** crafted from health milestones (B12 re-test done, D re-test done, 60 days meds, first physio visit). Crafting it = your health Gate's final clear. The manhwa's biggest motivation, pointed at curing *you* |
| B35 | **"Your desire for strength burns strong"**: the System evaluates the Player | `44.61`–`45.1` | The System explains its judgment | **Monthly Rank Evaluation screen** that analyses your actual month |
| B36 | **Skill cooldowns** | `88.39`, `88.51` | Timers between uses | Cooldowns on Active Skills (e.g. Red Gate Rift once a day) |
| B37 | **Area restriction** | `38.28` | Rules change inside special zones | Inside a Red Gate Rift or the Penalty Zone, the Store and potions are disabled |

---

## C. Skills, runes, titles and items → app abilities

### C1. Active and passive skills

| Canon skill | Refs | App ability (canon skin) | Unlocked by |
|---|---|---|---|
| **Sprint** | `22.58`, `27.28`, `36.40` | 25-minute quick Rift (one tap) | Start |
| **Bloodlust** | `24.121`, `27.34`, `41.36` | Lock all Drain apps for a chosen 1–4 hours, no fleeing | Emergency Quest reward |
| **Perseverance** (passive) | `27.58`, `41.45` | Bad days pay more: up to +50% XP on Reduced/Minimum Condition days | First Penalty Quest survived |
| **Vital Strike** | `36.40`, `43.12`, `87.27` | "Eat the frog": clearing your hardest objective first gives a critical bonus | Level 5 |
| **Advanced Dagger Arts** (passive) | `36.40` | Craft mastery: DSA skill level boosts INT gains | 25 DSA problems |
| **Stealth** (rune) | `34.42`, `44.2` | Do Not Disturb during Rifts: silences every notification except calls | Rune at Level 10 |
| **Dagger Throw** | `43.57`, `43.66` | Quick capture: throw a to-do into your quest log from any overlay | Rune |
| **Dominator's Touch** (rune) | `40.84`, `43.25`–`43.28` | Act without opening the app: log habits from the home-screen widget and pop-ups | Rune |
| **Detection** (enemy skill) | `41.24`, `43.60` | The Watcher's sensing, shown as `[DETECTION ACTIVE]` | Start |
| **Shadow Extraction (ARISE)** | `45.53` | Inscribe beaten problems as soldiers | Job Change |
| **Shadow Exchange** | `88.44` | Jump into your next Rift from anywhere | Job Change + Level 30 |
| **Domain of the Monarch** | `73.38` | +XP while at your chosen study/gym location (geofence) | Level 40 |
| **Mutilate** | `103.131` | Boss burst: a 2-hour Rift deals massive damage to the current boss | Level 50 |
| **Shadow soldiers' skills**: Taunting Cry (Iron), Hymn of Protection & Gravitation Magic (Tusk) | `54.19`, `82.26`–`82.29` | Shadow passives (see D2) | Extracting that shadow |

### C2. Titles

| Canon title | Refs | Effect in the manhwa | App title |
|---|---|---|---|
| **Wolf Slayer** | `15.16` | Bonus vs. wolves | First Rift boss defeated. +10% damage to bosses of your first Gate |
| **The One Who Overcame Adversity** | `45.36`, `45.92` | +1% stats per 1% HP missing | **The re-entry title** (replaces "One Who Returned"): earned by clearing a Re-entry Quest. Bonus XP scales with how low your Condition is |
| **Demon Hunter** | `88.35` | Bonus vs. demons | Clearing the Demon Castle tower (E1) |

### C3. Items

| Canon item | Class | Refs | App item |
|---|---|---|---|
| Dungeon Key | E | `12.59` | **Rift Key**: one-tap Instant Dungeon |
| Kim Sang-shik's Steel Blade | — | `13.77`, `13.108` | Starter weapon (cosmetic) |
| Raikan's Fang | none | `14.17` | First Rift boss drop, sellable for Gold |
| Rasaka's Fang (dagger) | C | `16.130`, `17.12` | First real weapon: +STR display, earned at first Gate boss |
| Rasaka's Venom | A | `16.130`, `25.37` | Consumable: **cures one debuff** (Weakened or Mana Sickness) |
| Demon Castle's Key | S | `26.70` | Opens the Demon Castle tower (E1) |
| Warden's Necklace, Castle Door Key, Cerberus' Fang | A / A / none | `27.89`–`27.90` | Tower entry items, earned by beating the gatekeeper |
| Leather Pouch | — | `38.63`, `38.97` | Gold drop (e.g. 30,000 G) from Gate clears |
| High Knight's Chestplate / Gauntlet, Red Knight's Helmet | B | `38.63`, `40.27`, `40.81` | Armor with **stat requirements** (equippable only when your real STR/VIT is high enough) |
| Hearthstone | — | `40.85` | **Return Stone**: lifts the Penalty Zone once per Season |
| Knight Killer | B | `43.22` | Weapon: +25% damage to armored bosses (the hardest Lords) |
| Mana Potion | E | `36.42` | **+10 Mana Crystals**, bought with Gold, max 1/day, disabled in the Penalty Zone |
| Baruka's Dagger | A | `55.41` | Red Gate boss drop |
| Low-grade Demon's Horn, World Tree's Fragment, purified ingredients | none / ?? | `57.82`, `60.6`, `88.9` | Crafting ingredients from milestones |
| Entry Permit / Entry Pass | ?? | `58.37`, `84.11` | Unlocks the next tower section (every 25 floors) |
| Orb of Avarice | A (magic) | `60.5`, `60.10` | **Doubles the Gold from unspent Mana** while equipped |
| Demon Monarch's Earring / Necklace / Ring | S (set) | `60.5`, `61.11`, `88.6` | **Set**: one per Gate boss. All three = set bonus (+20% XP) |
| Holy Water of Life | S (crafted) | `88.17`, `88.21` | The health Gate's final craft (B34) |
| Store weapons: Guardian Sabre, Oracle Sword, Stone Axe, Knight Killer | — | `43.19` | Store stock with Gold prices |

---

## D. Characters → app roles

### D1. Humans

| Character | First seen | Role in the manhwa | Role in the app |
|---|---|---|---|
| **Sung Jin-woo** | `1.1` | The Player, "the weakest hunter" | **You.** Your name replaces his everywhere |
| **Yoo Jin-ho** | `18.83` | Loyal friend, later guild partner | **Your trusted contact** in the Lantern, and your first Party member |
| **Lee Ju-hee** | `3.11` | Healer, kind to Jin-woo | **Healer's Guild host**: care protocols and doctor packet |
| **Woo Jin-chul** | `34.90` | Association surveillance chief who watches Jin-woo | **The Watcher's face**: the screen-time and Drain-detection screens |
| **Go Gun-hee** | `63.52` | Association chairman, mentor who believes in Jin-woo | **Sunday Reckoning narrator** and the Contract's witness |
| **Baek Yoon-ho** | `47.65` | White Tiger guild master who reads people's strength | **Monthly Rank Evaluation** host (B35) |
| **Choi Jong-in** | `57.73` | Hunters guild master, raid leader | Gate raid briefings |
| **Cha Hae-in** | `57.73` | S-rank swordswoman | Story ally only. **No affection or approval meters, ever**: needing women's validation is on the persona list, so no mechanic may reward winning a female character's approval |
| **Kim Chul** | `51.86` | Arrogant A-rank, dies, becomes the shadow Iron | See Iron (D2) |
| **Hwang Dong-suk** | `18.71` | Betrays Jin-woo's party | Villain of the first Emergency Quest storyline |
| **Kang Tae-shik** | `28.84` | Association inspector secretly killing hunters | **Hidden threat**: an Emergency Quest the Watcher triggers when it detects a hidden bad pattern (e.g. a 1 a.m. scrolling habit) |
| **Goto Ryuji**, **Thomas Andre**, **Liu Zhigang**, **Sugimoto** | `85.23`, `107.27`, `100.54`, `94.12` | International S-rank / National Level hunters | Later-season rivals and raid NPCs |
| **Selner** | `108.75` | Awakener who can see a hunter's true power | **Yearly re-evaluation event** |
| **Sung Jin-ah**, **mother** | `26.10`, `1.21` | Family | **Not gamified** (Sanctuary rule). The mother's cure storyline is mapped to *your own* health (B34) |

### D2. Shadow soldiers → Shadow Army roles

Each named shadow is extracted from a specific kind of real victory and gives one passive.

| Shadow | First seen | Origin in the manhwa | Extracted when you beat… | Passive |
|---|---|---|---|---|
| **Igris** (knight commander) | `39.6` | Red Knight, boss of the Job Change trial | **Your Job Change milestone** | Army captain: shows your army on low-MP days |
| **Iron** (tank, Taunting Cry) | `54.13`, `54.19` | Kim Chul | Your first Gate boss | **Absorbs one Penalty per month** (draws aggro) |
| **Tank** (ice bear) | Red Gate arc | Red Gate beast | Your first Red Gate Rift | +10% Rift rewards |
| **Tusk** (orc shaman: Hymn of Protection, Gravitation Magic) | `75.48`, `82.26` | Kargalgan, risen as a shadow | **Defeating Kargalgan** (procrastination). *Changed in [11](11-gates-cast-and-opal.md) §3.5: was "30 days of meds", which broke the canon link* | **Protection**: Minimum days never trigger a combo break |
| **Kaisel** (wyvern mount) | `88.30` | Flying mount | 100 Rifts | **The floating quick-action bubble** (fly anywhere) |
| **Beru** (ant king) | `106.27` | Jeju ant raid boss | **A Season's final boss** | Elite marshal: +1 allocatable point per level |
| Generic soldiers / knights / orcs / ants | throughout | Mass army | Every other beaten problem | Count toward army size |

### D3. Monsters and villains → bosses

| Canon enemy | Refs | App boss |
|---|---|---|
| **Statues of the Double Dungeon** (the commandments) | `3.37`, ch 2–9 | **Prologue onboarding**: survive three commandments (the Contract's three Laws) to awaken |
| **Giant centipedes** (Penalty Zone) | ch 11–12, `38` | Penalty Quest enemies |
| **Raikan** (wolf boss, first Instant Dungeon) | `13.22`, ch 13–15 | First Rift boss → Wolf Slayer |
| **Rasaka** (blue venom serpent) | `15.102`, ch 16–17 | **The Debt Serpent** (impulse spending) in the canon skin |
| **Cerberus** (Demon Castle gatekeeper) | `27.2` | Gatekeeper of the tower: your first 7 cleared days |
| **Knights / Red Knight Igris** | ch 38–45 | Job Change trial bosses |
| **Baruka** (ice elf, Red Gate) | `53.51`, ch 47–55 | Red Gate Rift boss |
| **Vulcan** (Demon Castle, avaricious demon) | `58.47` | Tower floor 50 boss: **the Scroll Wraith** (insatiable feed) |
| **Metus**, **Esil** (demon nobles) | `61.7`, `82.53` | Tower floor 25 / 75 bosses |
| **Baran, the Demon King** | `80.32`, `90` (soul) | **Tower floor 100**: Season 1 final boss → Demon Hunter title, Beru-tier rewards |
| **Kargalgan** (high orc shaman) | `71.22` | Orc dungeon boss: **the Tomorrow Titan** (procrastination) |
| **The Ant King and the Jeju ants** | ch 83–110 | **The Raid**: a multi-week Season event against the Thousand-Handed (too many commitments) |
| **The Monarchs** | `56.39`, `60`, `80`, `88`, `104` | Season 2+ antagonists (most Monarchs are named only after chapter 140, beyond the upload) |


---

## E. Places → progression structure

| Canon place | Chapters | App structure |
|---|---|---|
| **The Double Dungeon** (temple, statues, commandments) | 1–9 | **Prologue / onboarding.** Three commandments = the three Laws you accept |
| **Hospital awakening** | 10–11 | First launch: `[WELCOME, PLAYER.]` |
| **Penalty Zone** (desert) | 11–12, 42–43 | **Penalty Quest** state (survive a locked Rift) |
| **Instant Dungeons** (key-opened, private) | 12–15, 26 | **Rifts** (focus sessions), opened with Rift Keys |
| **Regular gates and raids** (E → S rank) | throughout | **Gates** (life areas, max 3 open), with ranks |
| **The Demon Castle** (100 floors, entry items, boss every few floors, Demon King at the top) | 26–27, 57–90 | **E1. Season 1 progression tower: 100 floors.** Every cleared Daily Quest climbs one floor. Bosses on floors 25 (Metus), 50 (Vulcan), 75 (Esil), 100 (Baran). Entry Permits every 25 floors. ~100 cleared days ≈ one Season. Floors never go down: missed days just don't climb |
| **Red Gate** (sealed dungeon, can't leave until the boss dies, time runs differently) | 47–55 | **Red Gate Rift: a hard-locked focus session you choose to enter.** No fleeing (emergency exits stay open: calls, maps, banking). Like Opal's Deep Focus, but you opt in each time |
| **Job Change dungeon** (knights' castle) | 38–45 | **Job Change trial** (your biggest milestone) |
| **Orc dungeon** | 70–75 | Procrastination boss storyline (Kargalgan → Tusk) |
| **Jeju Island** (S-rank ant raid, failed for years) | 83–110 | **The Raid**: a once-per-Season multi-week event with a giant boss and daily raid objectives |
| **Guilds, Association, Ahjin Guild** | throughout, `133.10` | Party / your guild (later). The Association = the institution that measures you (Rank Evaluations) |

---

## F. Story arcs in the upload (chapters 1–140)

| Chapters | Arc | Use in the app |
|---|---|---|
| 1–9 | The Double Dungeon | Prologue cinematic + onboarding |
| 10–15 | Awakening, first Daily Quest, Penalty Zone, first Instant Dungeon, Wolf Slayer | Week 1 story beats, unlocked by your first cleared days |
| 16–25 | Rasaka dungeon, the betrayal party, first Emergency Quest, Secret Quest reward revealed | Weeks 2–4 |
| 26–37 | Demon Castle key, Cerberus, Kang Tae-shik, school-gate events | Tower opens |
| 38–45 | Job Change Quest, Igris, Necromancer, ARISE | **The Job Change chapter** (your milestone) |
| 46–55 | Red Gate (ice elves, Baruka) | Red Gate Rift unlock |
| 56–90 | Demon Castle floors, Vulcan, Esil, Baran, Holy Water of Life, mother wakes | Tower floors 1–100 and the Holy Water craft |
| 83–110 | Jeju Island ant raid, Beru, Goto Ryuji, Thomas Andre | The Raid event |
| 105–110 | Beru extracted, Thomas Andre and the Scavenger guild, recognised as a National Level hunter, Selner's re-evaluation | Rank beyond S (National), the yearly Selner evaluation event |
| 111 | The Shadow Monarch, the Rulers and the Architect named | Lore only. The app's System has no hidden master (§G) |
| 112–117 | Founding the **Ahjin Guild** with Yoo Jin-ho, guild operations, US dungeon break | **Your guild** (Party, later): Jin-ho as guild master, you as the solo player. Shadow Exchange learned (`113`) |
| 118–120 | Domain of the Monarch (`118`), lich dungeon break, Jin-ah | Domain of the Monarch skill unlock |
| 121–126 | Gates multiply worldwide, Japan's S-rank crisis, a contract with Japan | Season 2 setup: The Raid on a bigger scale |
| 127–131 | **Level 101**, return to the Double Dungeon, questioning the System's designer, data retrieval prompts | Proof the levels never cap. Story callback to the prologue |
| 132–137 | Tokyo giants, the Giant King, Mutilate, many level-ups at once (`137`) | Season 2 boss. A huge boss clear can grant several levels in one cinematic |
| 138–140 | Rulers vs. Monarchs, Christopher Reed, Shadow Exchange Lv.2 with a 3-hour cooldown (`140`) | Season 3 teaser. Skill-cooldown model |

---

## G. Where the canon skin deliberately differs from the manhwa

| Manhwa | Why it changes | App version |
|---|---|---|
| Refusing the System or failing an Emergency Quest = death | Law 4 and safety. A depressed user can't be told his heart will stop | Accept / Not now. Failure = a Loss Ladder rung |
| Random Boxes | Impulse spending is on the persona list (INV-12) | Blessed/Cursed boxes made deterministic (B10) |
| Stats only from allocated points | The app's stats must reflect real evidence | Evidence-driven stats + allocatable bonus points |
| Penalty Zone is lethal | Safety | Locked Rift, always with emergency exits, Lantern overrides |
| Romance with Cha Hae-in | Persona's validation-seeking | No affection mechanics with any character |
| Family drives the plot | Sanctuary rule | Family stays out of the game. The cure storyline points at your own health |
| The System's hidden master (revealed later) | Law 5: the System never lies | No hidden agenda. Every rule is in the Codex |

---

## H. Reference images (private, `skins/canon/refs/`, git-ignored)

46 System-window reference pages, rendered at 110 dpi, named by ID:

| ID range | Covers |
|---|---|
| SYS-01 → 04 | Secret Quest, becoming a Player, Welcome, System rules |
| SYS-05 → 09 | Daily Quest window, failure, Penalty Quest, completion, reward choice |
| SYS-10 → 13 | Skills/Inventory, **Status**, Dungeon Key, Instant Dungeon entry |
| SYS-14 → 20 | Title, Fatigue, skill activation, **Emergency Quest hologram**, HP, reward with skill, buff |
| SYS-21 → 29 | Hidden Quest, random boxes, castle items, rune, skill list, **Level-up alarm**, Job Change alert, area restriction, Gold |
| SYS-30 → 39 | **Penalty Zone alarm**, HP/MP/Fatigue, **Store**, **item tooltip**, rune tooltip, System analysis, job skill, title, **Shadow Extraction**, extraction failed |
| SYS-40 → 46 | Quest chain, set item, Orb of Avarice, Blessed/Cursed box, Holy Water of Life, Demon Hunter reward, cooldown |

Use these as Stitch attachments (see the updated [stitch-prompts.md](stitch-prompts.md)).
