# 11 — Gates, the Cast, and what to borrow from Opal

**Answers:** "What is a Gate, what kinds are there, how do the characters, villains, shadows and items come into the app, and what do they mean?" Also: the Opal research (`opal-to-system-mapping.md`) checked against our rules, and where your own AI key lives.

**Skin:** names here are the **canon skin** (personal build). The Play build swaps them via the `cheyme` skin (Echo Army, Hollow Lords, Arkapur, [01](01-world-and-story.md)). Mechanics are identical.

**Built in the prototype:** `gates.js` (gate types, ranks, cast, sessions), and the Gates, Dungeon, Encounter, Gate Pass, Codex and Settings windows.

---

## 0. What was already there, and what was missing

Docs [01](01-world-and-story.md) and [07](07-canon-catalog.md) already map the manhwa's cast, villains, shadows, items and places with chapter.page refs. Three things were wrong or missing:

1. **"Gate" meant two things.** The PRD used it for a life area that lasts weeks, and the Opal research used it for a focus session that lasts minutes. Fixed in §1: it's one idea at two scales.
2. **Characters had roles but no contract.** Nothing said *when* a character appears, *where* on screen, with *what* art and lines. Fixed in §3: every character is one data record with a hook.
3. **None of it was in the prototype.** It is now (§6).

---

## 1. What a Gate is

> **A Gate is a commitment with a boundary.** You choose its rank before you enter. Inside, some things are sealed. It has a boss, which is what "cleared" means, and it drops loot. Earned progress is never taken back, even if you retreat.

Every Gate, at every scale, has the same seven parts. That's what makes it buildable as data instead of code:

| Part | Short Gate (minutes to hours) | Long Gate (weeks) |
|---|---|---|
| **Rank** | E → S by length (and by strictness for Red Gates) | E → S by your own difficulty estimate, calibrated after 2 weeks |
| **Boundary** | A timer | A milestone |
| **Interior** | Drain apps sealed | Its quests join your Daily Quest |
| **Boss** | Takes damage every minute you stay | HP = a real metric (problems solved, re-tests done) |
| **Exit** | Retreat (always, except Red Gate) | Seal with a return date |
| **Loot** | Mana, Gold, boss damage, sometimes an item | A shadow (ARISE), a set piece, a title, a story chapter |
| **Host** | The character who briefs you | The same |

### 1.1 What a Gate looks like

The canon look, rebuilt in the anime System style ([08](08-system-window-spec.md)):

- **The portal:** a tall vertical oval of swirling light in the rank's colour, with a dark core and particles drawn *into* it. Drawn on the same canvas as the window frame, behind the panel.
- **The Gates page:** the featured gate is a panel with its arch (swirling light in the rank's colour, rising motes, a scan line and a breathing rim), its rank plate, the boss's HP and the Enter or Return button. The other gates are cards with their own small arch; locked ones are dimmed under drifting fog. The arch is CSS, so it costs no canvas.
- **The System window over it:** title `GATE`, a big rank letter in its own box next to the title (same component as the header icon), then the briefing: type, time box, what's sealed (the "roster": your Drain apps shown as the monsters guarding them), the boss with an HP bar, and the loot.
- **Rank colours** (the canon gates are blue, and the Red Gate is red):

| Rank | Colour | Short Gate length |
|---|---|---|
| E | pale blue | 15 min |
| D | blue | 25 min |
| C | cyan | 45 min |
| B | violet | 60 min |
| A | gold | 90 min |
| S | white core, gold rim | 120 min |
| Red Gate | red | 1–4 h, chosen |

### 1.2 The Gate types

| # | Type | Canon source | What it is in your life | How you get in | Exit | Boss | Loot |
|---|---|---|---|---|---|---|---|
| 1 | **Instant Dungeon** | Dungeon Key, ch 12–15, `12.59` | A focus session, any time | Use a **Rift Key**, pick a rank | **Retreat** any time (hold 3s). You keep the boss damage already dealt and Mana for whole 30-min blocks done, but lose the clear loot | Next boss in the story order (§3.4), takes damage per minute | +5 Mana per 30 min, Gold, boss damage, item drop on clear |
| 2 | **Red Gate** | Red Gate, ch 47–55 | A hard-locked focus session you opt into, each time | Unlocks with the Job Change. Once a day (cooldown, `88.39`) | **None** until the timer ends. Calls, maps, banking, the Lantern and emergency numbers always stay open | Baruka's ice elves | ×2 loot ("time runs differently inside") |
| 3 | **Scheduled Gate** | "A Gate has appeared" alarms | Recurring sessions you plan once: work block, study block, **Sleep Seal** (Drain apps sealed 23:00–06:00) | Appears on schedule with a 10-min warning pop-up | Decline is allowed, but that skips that day's loot. Changing the schedule follows the Ratchet (stricter now, looser after 72h) | Same as Instant Dungeon | Same, plus +1 floor-climb bonus for the Sleep Seal |
| 4 | **Penalty Zone** | ch 11–12, `11.87` | The penalty for a missed Daily: a harder task, never lost progress | Not chosen. Arrives the morning after a miss | **Survive** it (finish the task). Always ends. The Lantern always works | Giant centipedes | `[PENALTY QUEST COMPLETE]`, the Weakened debuff lifts |
| 5 | **Gate (life area)** | Regular gates and raids | A multi-week area of your life: Body, Vitality, Craft, Coin, Bonds, Self. **Max 3 open** | Open one from the Gates screen | **Seal** it with a return date (keeps all progress) | A real milestone, e.g. "100 DSA problems" as a 4-part quest chain (`57.15`) | A shadow, a set piece, a title, a story chapter |
| 6 | **Dungeon Break** | Gates left uncleared break open | An open life Gate you haven't touched for 21 days (the PRD's Rift Surge) | It happens to you: its monsters spill into your Daily Quest as an Emergency Quest | Enter it today, or seal it with a date | Its own boss, now loose | Clearing it gives the "Gatekeeper" progress |
| 7 | **Demon Castle** | ch 26–27, 57–90 | The Season itself: a 100-floor tower | Opens at the Demon Castle Key (first 7 cleared days) | Never closes. Floors never go down. A missed day just doesn't climb | Floor bosses at 25, 50, 75, 100 | One floor per cleared Daily, Entry Permits every 25 floors |
| 8 | **Raid** | Jeju Island, ch 83–110 | A once-a-Season, multi-week event with your Guild (real friends) | Season event | Leave the raid any time. Your contribution stays | The Ant King (too many commitments) | Beru, if you're the one who lands the final blow on your own goal |
| — | **Double Dungeon** | ch 1–9 | Onboarding, once | First launch | — | The statues' three commandments = the Contract's three Laws | Awakening |

**How the scales connect:** short Gates feed long ones. Each Instant Dungeon is tied to one open life Gate (you pick it at entry, default = the one with the nearest boss), and its minutes deal damage to *that* Gate's boss. So a 45-min C-rank focus session on DSA visibly chips the Craft Gate's boss.

### 1.3 Why Retreat is always allowed (except Red Gate)

Your Opal data point: you uninstalled it in 6 hours because it walled you in. A Gate you can't leave turns every bad day into a reason to delete the app. So:

- **Retreat keeps what you earned** (boss damage, completed Mana blocks). It only forfeits the clear loot. It's a loss you feel without being punished.
- **The Red Gate is the only no-exit Gate**, and you choose it each time, for a time you choose, once a day. That's Opal's Deep Focus, but opt-in and bounded.
- **The Mana wall is separate** (your locked decision, [06](06-system-overlay-mana-and-loss.md) §10): at 0 crystals Drain apps stay sealed until the reset, Gate or no Gate.

---

## 2. Monster Encounters — what you see when you break a seal

Inside a Gate, opening a sealed app shows a **Monster Encounter** over that app, not a plain block screen:

```
                 ALERT
[A monster blocks the way: Vulcan's Hound.]
[Instagram is sealed inside this Gate. 12:40 remain.]
        [Return to the Gate]   [Retreat]
```

Each Drain app is shown as a minion of the boss it feeds:

| Drain app | Shown as | Feeds |
|---|---|---|
| Instagram (Reels) | **Vulcan's Hound** | Vulcan (the endless feed) |
| YouTube (Shorts) | **Vulcan's Hound** | Vulcan |
| X | **Demon of the Castle** | Vulcan |
| Anything you add | Picks a minion by tier | Vulcan, or the Ant King for "too many tabs" apps |

Outside a Gate, opening a Drain app shows the **Gate Pass** (§5.1).

---

## 3. The Cast — who appears, where, and what they represent

### 3.1 Five kinds of character

| Kind | What they represent | Where they appear | Example |
|---|---|---|---|
| **The Player** | You. Your name replaces Jin-woo's everywhere | Status, every window | — |
| **Hosts** (human NPCs) | One function of the app each, so the app has faces instead of menus | A one-line **comms** strip at the bottom of their window: small portrait, name, one sentence | Woo Jin-chul on Drain and Watcher screens: *"I'm only here to observe."* |
| **Bosses** (monsters and villains) | One real problem each. Their HP is a real number | Gate briefings, Monster Encounters, boss bars, Sunday Reckoning | Vulcan = your feed time above budget |
| **Shadows** (your army) | Problems you've already beaten, risen to work for you. Each gives one passive | The Army screen, ARISE cinematic, low-Mana days (Igris appears) | Tusk = procrastination beaten, gives Protection |
| **Guild** (your real friends) | People who **witness**, never rank you | Guild screen, Raids | Jin-ho is the Guild's NPC face; your real invitees are the members |

**Family (Jin-ah, the mother) is never gamified** (the Sanctuary rule). The mother's cure arc is pointed at *your* health (the Holy Water of Life craft).

### 3.2 Hosts — one character per screen

| Character | Represents | Hosts | Sample line |
|---|---|---|---|
| **Woo Jin-chul** | Being watched, honestly | Drain zone, Gate Pass, Mana HUD, Watcher self-check | *"I'm only here to observe."* |
| **Choi Jong-in** | Planning | Gate briefings (all types) | *"We go in, we clear it, we come out."* |
| **Lee Ju-hee** | Care | Body, Fuel, Healer's Guild, doctor packets | *"Eat first. Then fight."* |
| **Go Gun-hee** | Being believed in | The Contract, Sunday Reckoning | *"I've seen people change. Show me."* |
| **Baek Yoon-ho** | An honest mirror | Monthly Rank Evaluation | *"Your numbers moved. Let's see which."* |
| **Yoo Jin-ho** | Loyalty | Guild, the Lantern's trusted contact | *"I'm with you, hyung-nim."* |
| **The Merchant** (the System's store) | Spending with a price tag | Store, Merchant wishlist | *"Goods, at the price on the tag."* |

Lines are short and original (no quoted manhwa text), and the copy linter applies: the System and its hosts judge *actions*, never the person.

### 3.3 Bosses and villains — what each represents

| Boss | Canon | Represents (real problem) | HP comes from (verified data only) | Beaten → |
|---|---|---|---|---|
| **Raikan** (wolf) | first Instant Dungeon | Starting at all | Your first 3 Instant Dungeons | Title *Wolf Slayer* |
| **Cerberus** | Demon Castle gate | The first week | 7 cleared Dailies | Demon Castle opens |
| **Kasaka** (venom serpent) | ch 16–17 | Impulse spending | Remaining EMI and debt from the payment schedule | Kasaka's Venom (cures one debuff) |
| **Igris** (Red Knight) | Job Change, ch 38–45 | Your biggest milestone | Your chosen Job Change milestone | **ARISE: Igris**, army captain |
| **Baruka** (ice elf) | Red Gate | Deep-focus endurance | Red Gate hours | Baruka's Dagger, Tank (ice bear) |
| **Kargalgan** (high orc shaman) | Orc dungeon | Procrastination | Overdue tasks × days overdue | **ARISE: Tusk** |
| **Vulcan** | Demon Castle floor 50 | The endless feed | Weekly Drain minutes above budget | Floor 50, Orb of Avarice |
| **Kang Tae-shik** | Hidden killer, ch 28 | A hidden bad pattern (e.g. 1 a.m. scrolling) | Watcher detections | Hidden Quest clear |
| **Hwang Dong-suk** | Betrayal party, ch 18 | Being pulled off track by others' plans | Emergency Quest only | Story only |
| **Baran, the Demon King** | Floor 100 | The inner critic | Reality Ledger entries (story fight, no mood HP) | Season 1 ends. Title *Demon Hunter* |
| **The Ant King** | Jeju raid | Too many commitments | Open, untouched commitments | **ARISE: Beru** |
| **The Monarchs** | ch 56+ | Season 2+ | — | — |

**The honest-logging rule holds:** only verified data can raise a boss's HP. Anything you self-report can only damage it.

### 3.4 Story order (which boss you meet next)

Instant Dungeons don't pick bosses at random. They follow the manhwa's order, so your sessions *are* the story:

1. **Dungeon bosses** fall to focus minutes alone: Raikan → Cerberus → Igris → Baruka.
2. **Metric bosses** come next: Kasaka → Kargalgan → Vulcan → Baran. Focus minutes can wound them **to half HP**, and only their real metric (debt paid, overdue tasks cleared, Drain minutes under budget) can finish them. So a timer left running can't beat your procrastination boss for you.
3. The Ant King is the Raid, fought with your Guild.

### 3.5 Shadows — beaten problems that work for you

| Shadow | Extracted from | Passive |
|---|---|---|
| **Igris** | Your Job Change milestone | Captain: appears on low-Mana days with your army count |
| **Iron** | Your first life-Gate boss | Absorbs one Penalty a month |
| **Tank** | Your first Red Gate | +10% Gate loot |
| **Tusk** | Kargalgan (procrastination) — *fixed: Tusk is Kargalgan's shadow in canon; doc 07 had him from meds* | Protection: Minimum days never break your combo |
| **Kaisel** | 100 Instant Dungeons | The floating quick-action bubble |
| **Beru** | The Ant King (Raid) | +1 stat point per level |
| Soldiers | Every other beaten problem | Army size |

**ARISE can fail** (`45.70`): if the evidence isn't in yet (a re-test not logged), extraction fails and you retry later.

### 3.6 Items — what they mean in real life

| Group | Items | Means |
|---|---|---|
| **Keys** | Rift Key, Demon Castle Key, Entry Permits | Access to Gates |
| **Consumables** | Mana Potion (+10 Mana, 1/day), Kasaka's Venom (cure a debuff), Hearthstone (lift the Penalty Zone once a Season) | Relief, earned and rationed |
| **Gear** | Knight Killer, Baruka's Dagger, High Knight's armor | Cosmetic, with **real stat requirements** (equip only when your real STR/VIT is high enough) |
| **Sets** | Demon Monarch's earring, necklace, ring | Clear all 3 open life Gates |
| **Crafting** | Demon's horn, World Tree fragment → **Holy Water of Life** | Your health Gate's final clear |
| **Random Box** | Blessed / Cursed | Deterministic: *Blessed* = toward what you want, *Cursed* = what your data says you need. No gambling |

### 3.7 How a character is implemented

One record per character, in a content pack (data, not code):

```json
{
  "id": "vulcan",
  "kind": "boss",
  "name": "Vulcan",
  "represents": "The endless feed",
  "metric": "drain.minutesOverBudget.week",
  "art": "canon/art/vulcan.webp",
  "glyph": "flame",
  "hosts": [],
  "minions": [{ "id": "hound", "name": "Vulcan's Hound", "apps": ["com.instagram.android", "com.google.android.youtube"] }],
  "lines": { "encounter": "The feed is hungry.", "defeated": "The hounds go quiet." },
  "unlock": { "floor": 50 },
  "drops": ["orb_of_avarice"]
}
```

- **`art`** loads from the private canon skin (`prototype/system-window/canon/`, git-ignored). Without it the window draws the character's **glyph** in a rank-coloured frame, which is what the Play build ships with until original art exists.
- **`lines`** keyed by event (`brief`, `encounter`, `defeated`, `lowMana`…). Windows look up `cast[id].lines[event]`.
- **`metric`** binds a boss to a projection in the engine. No metric = story-only boss.
- **`unlock`** reuses the storylet prerequisites from [01](01-world-and-story.md) §4 (level, floor, titles, real events).

The prototype has 18 of these in `gates.js`. The **Codex** window lists them: unlocked ones show what they represent; locked ones show `[???]` and the condition.

---

### 3.8 Portraits (personal build)

Cropped from the manhwa into `prototype/system-window/canon/art/` (git-ignored, never pushed, never in the Play build). `canon/skin.js` registers them; without it every window falls back to glyphs.

| Character | Source panel (chapter.page) |
|---|---|
| Woo Jin-chul | 34.93 |
| Choi Jong-in | 57.72 |
| Lee Ju-hee | 3.13 |
| Go Gun-hee | 63.56 |
| Yoo Jin-ho | 18.83 |
| Raikan | 13.25 |
| Kasaka | 15.105 |
| Cerberus | 27.2 |
| Igris (boss) / Igris (shadow) | 39.6 / 39.10 |
| Baruka | 53.51 |
| Kargalgan | 74.47 (Hymn of Blindness) |
| Vulcan | 58.48 |
| Baran | 86.2 |
| Ant King / Beru | 106.30 |
| Iron | 54.13 |
| Tusk | 75.48 |

**Backup set:** each character's main image from the Solo Leveling fandom wiki (pulled through the wiki's API, since the page blocks scripts), saved in `prototype/system-window/canon/backup/`, also git-ignored. **Settings → Portraits** picks *Manhwa panels* or *Wiki art*. If the chosen image fails to load, the other set is used, then the glyph. The wiki has no separate red-knight image for Igris, so both Igris records use his shadow form in the wiki set.

Portraits appear in the Codex, Gate briefings, the Dungeon boss bar, Monster Encounters (the boss the app feeds), and the one-line host strips.

**Android:** the app's assets folder is `prototype/`, so a personal build includes `canon/`. A Play build must exclude it (a Gradle `exclude "system-window/canon/**"` in that flavour).

## 4. Story beats: when the manhwa shows up

Each real milestone unlocks a **chapter beat**: a short sequence of manhwa panels (personal build) followed by a System window. For example, clearing your first Instant Dungeon plays the Raikan panels from ch 13–15, then `[Title acquired: Wolf Slayer]`. Beats never interrupt a Drain app or a Gate; they wait for the next time you open Cheyme.

Portraits are extracted (§3.8). Multi-panel story beats are not yet.

---

## 5. Opal's features, checked against our rules

| Opal feature | Research suggestion | Verdict | What we do |
|---|---|---|---|
| **Breaks** (write an intention, set a timer) | **Gate Pass** | **Adopt.** It's the best idea in the research | §5.1. Built |
| Escalating pass price, ending in "pass 5 costs a Stat point" | Price curve | **Change.** Taking a stat point breaks Law 1 (earned progress never decreases) | Pass 3+ needs a longer hold and a longer intention. Mana is still spent per minute |
| "Break the seal: 40 Mana + 1 Gold" (Sovereign's Offer) | Always-available priced bypass | **Adapt.** It conflicts with your locked rule that 0 Mana = sealed | Lives *inside* Instant Dungeons as **Retreat** (you lose the clear loot). Not offered at 0 Mana, not in Red Gates |
| **Blocks** | The Gate | **Adopt** | Instant Dungeon + Scheduled Gate |
| **Deep Focus** (no cancel) | Reject it | **Keep, opt-in only** | The Red Gate: chosen each time, bounded, once a day, emergency exits open. The research is right that an *imposed* no-exit block is the problem; a chosen one is the canon Red Gate |
| **Focus Difficulty dial** | Gate Rank chosen in advance | **Adopt** | Rank picker at entry |
| **Mindful block screen** | Monster Encounter | **Adopt** | §2. Built |
| **App Limits** | Mana budget | **Already have it** | Mana Crystals ([06](06-system-overlay-mana-and-loss.md)) |
| **Focus Score** | Mana Integrity | **Adopt** | `% of today with Mana above 20%` on Status. One number, no grade |
| **Focus Report** | Dungeon Report | **Merge** | Into the Sunday Reckoning, plus "biggest leak" (the app and hour you lost the most Mana) |
| **Calendar / routines** | Gate Schedule | **Adopt** | Scheduled Gates incl. the Sleep Seal |
| **Leaderboard** | "Shadow Army rankings" for friends | **Adopt the idea, rename it** | Friends are your **Guild** (canon: Ahjin Guild). The Shadow Army stays = beaten problems, otherwise one name means two things. The Guild shows only Gates cleared this week. No global board |
| **Milestones (paid)** | Earned Hunter Rank | **Already have it** | Ranks are never for sale |
| **Focus reminders** | System Warning | **Already have it** | Threshold Warnings |
| **Widget** | System window on the home screen | **Already have it** | Rune: Dominator's Touch |
| "EXP = 1 per minute survived" | Prototype reward | **Reject** | Uncapped XP per minute breaks the fixed daily XP pot (anyone could grind levels by leaving a timer running). Minutes give Mana, Gold and boss damage instead |
| "No blocking at all in v1" | Ship timer-only first | **Superseded** | You chose real blocking at 0 Mana for the personal build. For the Play build it's still the right v1 |
| iOS Screen Time API | Needs Apple's entitlement | **Agree** | Android first. iOS later via Shortcuts automations ([06](06-system-overlay-mana-and-loss.md) §6) |

### 5.1 The Gate Pass (built)

Opening a Drain app outside a Gate now shows:

```
                 ALERT
[You are entering a Drain zone: Instagram.]
[Mana 32 / 90 · cost ×2 per minute]
  Why are you opening it?  [ checking DMs from Rahul      ]
  For how long?            ( 5 min ) ( 10 min ) ( 15 min )
         [ Hold to enter ]          [ Leave ]
```

- **Enter** stays disabled until you type an intention (3+ characters). Typing "bored" is fine. The point is to see your own reason.
- **When the pass ends**, a window shows `[Your pass has ended.]` and *your own words*, with **Leave** first and **+5 min** second (which needs a new intention).
- **Passes today** are counted. Pass 1–2: 3-second hold. Pass 3+: 6-second hold. Mana is spent per minute either way.
- **Leave** before the pass ends: +2 Mana back (from [06](06-system-overlay-mana-and-loss.md) §3.1).

---

## 6. Your own AI key, and where your data lives

**Settings → AI link** takes your own key. That's how anyone around you can use AI features without you paying, and without their data going through you:

| Question | Answer |
|---|---|
| Who pays? | Whoever owns the key. Each person makes a free Gemini or Groq key in 2 minutes and pastes it in |
| Where does the key live? | **Only on that phone.** In the browser prototype: local storage. In the Android app: encrypted with a key in the **Android Keystore** (`Vault.kt`), so other apps and backups can't read it |
| Where do AI requests go? | **Straight from the phone to the provider**, on that person's own account. No Cheyme server sees them |
| Where's everything else? | On the phone. **Settings → Data** has *Export* (a JSON file you own), *Import*, and *Erase everything* |
| What does the AI see? | Only what you type or photograph for food and quest drafts. Never mood, medication, Sanctuary or history ([10](10-fuel-and-ai.md) §2.2) |
| Free-tier warning | Gemini's free tier may use prompts to improve Google's products. The Settings screen says so next to the key |

For a public release, keep BYOK as an option and add a paid proxy for people who don't want to make a key ([10](10-fuel-and-ai.md) §2.3).

---

## 7. Status and next steps

| Piece | State |
|---|---|
| Gate types, ranks, 18 cast records, Gate sessions with retreat and clear, story-order bosses with the half-HP cap | Built in `gates.js`, tested in the browser and Node |
| Windows: Gates, Gate briefing, Dungeon (live timer, boss HP, seals), Monster Encounter, Gate Pass with intention, Pass ended, Codex, Settings | Built |
| Android key storage (`Vault.kt` + bridge) | Written, **not built** (no Android SDK on this Mac) |
| Character portraits | **Done** for all 18 characters (§3.8), private. Story-beat panel sequences still to do |
| Scheduled Gates, Dungeon Break, Demon Castle floors, Raid, Guild, linking an Instant Dungeon to a life Gate | Specified here, not built. The Red Gate shows in the list and unlocks when Igris falls |
| The Watcher sealing apps during a Gate (Android) | Not built. The Android side knows Gate Passes, not Gates yet |
