# Google Stitch — prompt pack for the Cheyme prototype

Copy-paste prompts for generating the UI in Google Stitch from your manhwa references and Stitch shots.

---

## Before you start: prepare the references

**Don't upload the whole manhwa.** Stitch takes a handful of images per prompt, not hundreds of pages, and a big dump of mostly action panels muddies the output. Curate instead:

| Folder | What to crop from the manhwa | How many |
|---|---|---|
| `ref-system/` | System windows: status window, quest alerts, warnings, notifications, level-up messages | 6–10 |
| `ref-items/` | Item and inventory windows, weapon/potion close-ups, shop screens | 4–6 |
| `ref-mood/` | Full pages that capture the mood (dark dungeon, glowing gate, night city) | 3–4 |
| `ref-stitch/` | Your existing Stitch shots that you like | all of them |

Tips:
- Crop tight around the UI element. Remove speech bubbles and characters where you can, so Stitch copies the *interface*, not the scene.
- Use **Experimental mode** for image references. Standard mode may not accept images. Check the export menu after: reviews disagree on whether image-mode designs export to Figma.
- Generate **one batch of up to 5 screens at a time**. Stitch keeps consistency within a batch better than across a single giant prompt.
- Keep the master prompt (below) at the top of every new batch so the style stays consistent.

> **Prototype vs. launch:** for your personal prototype, matching the manhwa's look is fine. Before anything goes on a store, keep a list of which screens and objects were copied from the manhwa so they can be swapped for original art. Cropped panels, character art and named items can't ship. The generic "glowing System window" look can.

---

## 0. Canon skin: what to attach for each screen

The manhwa has already been processed: 46 System-window reference pages are in `skins/canon/refs/` (private, git-ignored), cataloged in [07-canon-catalog.md](07-canon-catalog.md). **You don't need to upload the whole manhwa to Stitch.** Attach only the refs listed for each screen.

| Screen | Attach these refs | Component (07 §A) |
|---|---|---|
| Style guide | SYS-05, SYS-11, SYS-30, SYS-33, SYS-17 | All five |
| Awakening / Welcome | SYS-02, SYS-03 | A1 |
| Contract | SYS-04 | A1 |
| Status | **SYS-11**, SYS-31 | A1 + A6 Status |
| Daily Quest | **SYS-05**, SYS-09 | A1 + A6 Quest Directions |
| Penalty alarm (overlay) | **SYS-30**, SYS-06 | A2 |
| Penalty Quest: Survive (locked Rift) | SYS-07, SYS-08 | A1 |
| Level-up alarm (overlay) | **SYS-26** | A2 |
| Emergency Quest | **SYS-17** | A4 |
| Inventory / Skills | **SYS-10**, SYS-25 | A1 + A6 |
| Store | **SYS-32**, SYS-29 | A1 + A6 Store |
| Item / rune / title tooltip | **SYS-33**, SYS-34, SYS-14 | A3 |
| Shadow Extraction (ARISE) | **SYS-38**, SYS-39 | A3 |
| Job Change alert | SYS-27, SYS-35 | A2 / A1 |
| Rift entry (Instant Dungeon) | SYS-12, SYS-13 | A2 |
| Reward choice / random boxes | SYS-09, SYS-43 | A1 |

Add this paragraph to the master prompt below when using the refs:

```
COMPONENTS — reproduce these exactly from the references:
A1 Window: translucent deep-blue glass panel, ornate glowing cyan filigree in
all four corners, a symmetrical crest centered on the top edge, "— X" controls
top right, a circle icon + ALL-CAPS bold condensed title between two thin cyan
light-lines, body text in ALL-CAPS condensed sans, progress numbers in SERIF
inside square brackets like [0/100].
A2 Alarm: short wide window titled "(!) ALARM" with one bracketed message line,
appearing with vertical light beams above and below it.
A3 Tooltip: dark glass card, no title bar, crest on top edge, glowing corners,
lines like [ITEM: NAME] / ITEM CLASS: B / TYPE / EFFECT.
A4 Emergency hologram: frameless electric-blue rectangle with vertical
scan-line glitch texture, centered text.
Color meaning: green = positive / PLAYER / goals, red = warning / punishment,
blue = item names, magenta = runes and rare skills, white = default.
```

---

## 1. Master prompt (paste first, with all reference images attached)

```
I'm designing a mobile app (Android, 390×844) called Cheyme. It's a real-life
self-improvement app that works like the "System" in a leveling manhwa: the user
is the Player, the app is the System that issues daily quests, punishes missed
quests with harder penalty quests, and rewards real progress with levels, stats,
items and story.

VISUAL STYLE — match the attached reference images exactly:
- Use the System windows in the reference panels as the core component: the
  same translucent panel look, glowing borders, header style, bracketed titles,
  notification boxes, and typography feel.
- Use the attached Stitch screens as the layout and quality bar.
- Dark, atmospheric backgrounds like the mood references. Glow and light come
  from the UI itself.
- Panels animate in like the System appearing (describe motion in notes).
- Every screen should feel like a System message appearing in the Player's
  vision, not like a normal productivity app.

FIRST, generate a style guide screen showing: color palette with hex codes,
type scale, the System panel component (default, warning/penalty, success,
level-up variants), buttons, progress bars, stat rows, item cards by rarity,
and icon style. Every later screen must reuse these components.

TONE OF SYSTEM TEXT:
- Terse, cold, mechanical, in [Square Brackets] for System headers.
- It judges actions, never the person. Never insulting, never guilt-tripping.
  Example: "[Daily Quest failed. Penalty Quest issued.]"
- Numbers are always specific (XP, minutes, counts).

CONSTRAINTS:
- Mobile only, one-handed use, primary actions in the bottom third.
- Text must stay readable: body text at least 14px, good contrast on dark.
- No social feeds, no leaderboards, no ads, no random loot boxes.
```

---

## 2. Batch 1 — the core loop (5 screens)

```
Using the style guide and references above, generate these 5 connected screens:

1. AWAKENING (first launch). Full-screen System panel appears over darkness:
   "[An unrecorded deed has been found. Will you accept the System?]"
   Two buttons: Accept / Not now. Below, a small note that every rule can be
   read later in the Codex.

2. STATUS WINDOW (home screen). Player name, Level (big), Rank badge (E–S),
   equipped Title. Six stats with bars and numbers: STR, VIT, AGI, INT, PER, BND.
   A Condition row with HP, MP, Fatigue. A "Weekly Pool: 700 XP · 140 Gold held"
   strip. Primary button: "Open Daily Quest".

3. DAILY QUEST. System header "[Daily Quest has arrived]". Quest title.
   4 objectives, each with a circular progress indicator, a count (e.g. 1/2),
   and an evidence badge (verified ◆ / attested ◇ / claimed ○):
   "Take B12 + Vitamin D", "Solve 2 DSA problems", "Physio routine 20 reps",
   "Rift: 45 min focus". Reward line (XP, Gold, stat gains). Reset time.
   An "Intention" panel: "When I finish lunch, I will solve one problem."
   Primary button: "Enter Rift".

4. PENALTY QUEST WARNING. Red warning variant of the System panel.
   "[WARNING] Daily Quest not cleared. Penalty Quest issued."
   Objectives: clear today's Daily Quest + survive one 60-minute Rift.
   Countdown timer. A small reassuring line: "Clearing this erases the penalty.
   Nothing you have earned is taken." Button: "Accept Penalty".

5. RIFT (focus session) ACTIVE. Big timer, Rift name and rank ("Instant Rift —
   Rank C"), the objective, row of sealed app icons shown as locked/chained.
   Small "Flee" text button, large "Return to Rift" when a blocked app is opened.
   Calm, low-motion, dark: this screen stays on while the phone is down.
```

## 3. Batch 2 — progress and world (5 screens)

```
Same style guide. Generate:

1. QUEST CLEARED / LEVEL UP. Full-screen celebration System message:
   "[Level Up] Lv. 14 → 15", stat gains listed (+2 INT, +1 STR), XP bar
   filling, Gold gained. Skippable. Note the animation sequence.

2. INVENTORY & SHOP. Tabs: Inventory, Shop. Item cards with rarity frames
   (Common → Mythic), item name, type, and what it does. Shop items:
   "Elixir of Rest" (planned rest day), "Rift Key" (one-tap focus session),
   "Return Stone". A "Merchant" section for real-world rewards priced in Gold
   with a "24h cooldown" timer on each.

3. GATES MAP. Up to 3 open Gates (life areas: Body, Vitality, Craft, Coin,
   Bonds, Self) shown as glowing portals with rank and progress. Locked
   slots. A "Seal" option on each Gate.

4. ECHO ARMY. A grid/roster of soldiers, each one a real problem the Player
   defeated, with name, date and evidence: "Vitamin D Deficiency — 14.8 → 34,
   defeated Feb 2027". Ranks: Soldier, Knight, Elite, Marshal. Header shows
   army size.

5. BOSS BATTLE. A villain card for "The Scroll Wraith, Lord of the Endless
   Feed" with a large HP bar where HP = minutes of reels over budget this week
   (e.g. 372 / 600). Floating damage number "-45 · Rift cleared". Short
   explanation text under it.
```

## 4. Batch 3 — customization and safety (5 screens)

```
Same style guide. Generate:

1. FORGE A QUEST (add a new habit/skill/to-do). Step form inside a System
   panel: name, type (Habit / Skill / To-do / Limit), how it's measured
   (yes-no, count, minutes, at most), schedule, how it's checked (manual,
   timer, screen time, Health Connect, NFC tag), which stats it feeds
   (sliders). Bottom: an IMPACT PREVIEW panel showing how daily XP is re-split:
   "DSA 38 → 31 XP, Physio 27 → 22, + Guitar 18 XP (Trial: 9 XP for 7 days)".

2. SKILLS. A skill card list (e.g. "Guitar Lv. 3 · Novice", "DSA Lv. 12 ·
   Apprentice") with XP bars and a small flame showing habit strength. Tapping
   opens a skill tree with unlocked/locked nodes.

3. HEALER'S GUILD. Medications with today's check, next re-test dates as
   urgent quests with real deadlines, last doctor visit notes, and a
   "Generate Doctor Packet (PDF)" button.

4. THE LANTERN (safety screen). IMPORTANT: this screen must NOT look like the
   game. Calm, soft, plain language, no System brackets, no red, no XP.
   Text: "All penalties are paused." Big buttons: "Call Tele-MANAS 14416",
   "Message [trusted person]", "Emergency 112". A short breathing exercise.
   "Return when you're ready" link.

5. CODEX. A rulebook screen listing every rule of the System in readable
   sections (Laws, Penalties, XP, Strictness levels E–S), plus "Contract
   signed on [date] · version 1".
```

---

## 5. Iteration prompts (use after any generation)

```
Keep everything, but make the System panels match reference image [N] more
closely: border glow, header placement and font weight.
```
```
This screen feels like a normal productivity app. Make it feel like a System
message appearing in the Player's vision: more depth, glow and atmosphere,
fewer flat cards.
```
```
Increase readability: body text 15px, more line spacing, stronger contrast,
same style.
```
```
Show the [pressed / empty / error / completed] state of this screen.
```
```
Create the same screen for a "Minimum Condition" day: only one small
objective, and a line saying "[Condition impaired. Minimum Quest issued.
A clear is a clear.]"
```

---

## 6. After Stitch

1. Export each batch (HTML/CSS and/or Figma, whichever your mode supports).
2. Drop the exports and your favorite screenshots into `design/stitch/` in this repo.
3. From there I can: pull the real colors, fonts and components out of the exports into a design-token file, rewrite [02-art-direction.md](02-art-direction.md) to match, and wire a clickable prototype of the core loop.
4. Keep a short `design/provenance.md`: which screens or objects came straight from manhwa references, so they can be replaced before any public release.
