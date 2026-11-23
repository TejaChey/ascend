# 14 — UI/UX redesign plan

**Status:** plan only, restructured 2026-11-23 around the `unslop` method, waiting for the owner's go-ahead on §9.
**Method:** `.claude/skills/unslop/SKILL.md` (installed from [heydamir/unslop](https://github.com/heydamir/unslop), CC BY 4.0 — unslop by Damir Sokolovsky, [@heydamir](https://x.com/heydamir)). Everything in §4–§6 follows its audit → direction → nine-pass structure. Project rules still apply on top: `.claude/skills/system-window-ui/SKILL.md` and [13-handoff-plan.md](13-handoff-plan.md) §2.
**Workflow:** built and checked in the Claude Browser pane first (§2), pushed to the phone only at the checkpoint after each pass (§7).

---

## 1. The three bugs (fix first, before any visual work)

Found by reading the code and reproducing on the phone, 2026-11-19.

| Bug | Cause (verified) | Fix |
|---|---|---|
| **"I'm not okay" does nothing** | Its click handler (`lanternBtn.onclick = lightLantern`) was deleted in commit `98bc364` when the app moved to the Status home, and never added back | Wire it again; check from every page, not just Status |
| **The companion stops showing after the app is cleared from recents** | The Watcher service was running, but no companion window existed. A restart brought it back. Not yet proven which of the hide conditions in `companionTick()`/`CompanionPill.render()` is stuck true | Log every reason the companion hides; make the overlay's "showing" state self-correcting; re-show the companion when the service (re)starts; reproduce your exact steps and confirm in the log |
| **Companion buttons misaligned** | The orb's view grew taller when the counter tag was added below it; the fan's buttons still align to the old fixed offset, not the orb's real centre | Fixed as part of the companion pass (§6, Details and Layout) |

These are correctness bugs, not style, so they're Phase 0 regardless of which visual direction gets chosen.

---

## 2. Workflow: browser first, phone at checkpoints

`prototype/system-window/index.html` is the same file in a desktop browser and inside the Android WebView (doc 13 §1), so the redesign is built and judged in the **Claude Browser pane** almost the whole way:

1. Serve it locally: `cd prototype/system-window && python3 -m http.server 8080`, open `?app=1` in the Browser pane.
2. Every screen is checked with the real bridges absent — `window.System`, `window.Guild`, `window.Setup`, `window.Vault` all `undefined` — and with them stubbed to realistic data, at **390×844** and **360×800** (skill §5.1), matching the existing audit viewports.
3. Only at the end of each pass (§7) does a build go to the phone, and only to confirm what a browser can't show: the native companion (`ManaOrb`/`CompanionPill`, Kotlin Canvas, §6.7), real overlay behaviour (`TYPE_APPLICATION_OVERLAY`), and the frame-rate probe already in the app. Per doc 13 §2 rule 10, anything checked on your actual phone is checked by log, not by screenshot.
4. A pass is not "done" until both checks pass: clean in the browser, clean on the phone where native code is involved.

This means most iteration this week costs nothing on your phone at all.

---

## 3. Direction (unslop §"Direction" — five lines, written before any pass starts)

Per the skill: never from what's trending, always from what the product already is. Two modes, two directions, because the skill's "quiet chrome, color only in moments" is correct for the app pages and wrong for the System windows, which are supposed to look like an alert.

### 3.1 App pages (Mode B — Status/Today, Quest, Gates, Guild, Hunter, Settings)

- **Product.** A daily-discipline app that blocks your Drain apps behind a Daily Quest and a Mana budget, and lets you race friends on who shows up.
- **Character.** *Exacting, watchful, quietly relentless.* Not "clean", "modern" or "premium" — the System holds you to what you said you'd do, calmly, every day, without raising its voice.
- **World.** A night watchtower over a dungeon city: dark stone, crystal light, a ledger kept by hand. Cool, near-black, blue-tinted — the **Ink** ramp from the skill's tokens, already the direction the app was heading (`#0D0E11` canvas, mana blue accent).
- **Moments** (where richness lives, per unslop's "one bright element" rule):
  1. **The hero card on Today/Hunter** — Jinwoo's current form, with the ambient effect for your state (embers in a Gate, frost for the ice boss, blood mist in the Penalty Zone, mana motes at rest). This is the one thing on the screen that's alive.
  2. **The Guild board** — a real, cared-for chart of the week (not a second generic card grid): who's ahead, by how much, redrawn live. This is the "rich chart" moment the skill calls for in a dashboard.
  Everything else — rows, buttons, the tab bar, Settings — stays quiet: the Ink ramp, one accent, hairlines.
- **Signature.** **The bracket readout.** Every number that matters — Mana, your streak, your Guild place, a Gate timer — is set in brackets, `[ 42 ]`, tabular figures, mono-leaning. It's the one place the System's own typographic habit (already used in its pop-up text) is let onto an app page, deliberately and only there, so the app never feels like a different product from its own alerts.

### 3.2 System windows (Mode A — pop-ups, Gate Pass, Penalty Zone, level-up, Arise)

- **Product.** The System itself speaking: a notification from something that is watching and keeping score.
- **Character.** *Tactical, immediate, absolute.* It states one fact and asks for one decision.
- **World.** The same watchtower, but lit up: a HUD thrown onto the glass, not a page.
- **Moments.** The whole window is the moment — this is Mode A's one exception to "quiet chrome", because the window's job is to be an alert, not a resting screen. The glow stays, but gets sharper and faster (§6, Visuals and Motion passes), not softer.
- **Signature.** Already decided and correct, kept as-is: the glowing frame, the broken top highlight, Jost in brackets, the typing reveal (sped up, §6 Motion).

> **Template check (skill's final checklist item):** could this be any gamified habit app with the name swapped? No — the bracket readout, the Ink world, the Jinwoo hero moment and the Gate/boss ambient effects all come from this product's own facts (the manhwa cast, the Mana ledger, the Gate types), not from a generic "productivity app" template.

---

## 4. Audit (unslop §"Signs of slop", applied to the current screens)

Checked at 390×844 and 360×800, bridges both present and absent, 2026-11-19 and re-confirmed 2026-11-23. Grouped by the skill's own categories so each line has a named fix in §6.

### Surfaces and color
- Full-page manhwa paintings sit behind every app page, so lists float over noisy art with no fixed neutral ramp underneath → Layout + Visuals passes: art moves into hero-card moments only (§3.1)
- No single neutral ramp: card backgrounds, the big "statgrid" card and plain rows each pick their own near-black → Color pass: the Ink ramp, one accent

### Type
- Three visual languages on one page: Jost titles, system-font body, ALL-CAPS tracked labels ("GOAL", "WARNING", "REWARD: 101 XP"), and bracketed System text, all on the same Quest/Gates pages → Copy + Type passes
- Numbers aren't uniformly tabular (XP, Mana, timers each format differently) → Type pass

### Icons
- Mostly already a single line-art set (good) — a few places lean on raw emoji-style glyphs → Icons pass, finish the set

### Spacing
- Equal-looking rows (Status stat rows, Settings rows) have slightly different internal padding depending on which function generated them → Spacing pass, one 4px-scale pass over every page

### Copy
- "[Preparation of the Bearer]", green "GOAL", red "WARNING — … penalty", caps "REWARD" on an **app page** (Quest) — System-voice copy bleeding into Mode B → Copy pass: plain sentence-case copy on app pages; the bracket voice stays in Mode A only (and as the Signature detail in §3.1)
- Empty states say nothing useful: "No shadows yet", "Nobody has cleared a day yet this week" with no next action → Copy pass

### Components
- "Status" is a character sheet (Strength 10, Vitality 10, Agility 10…) with no sense of "what do I do today" → Layout pass, replaced by the Today dashboard (§5)
- Equal-weight buttons under the Daily Quest ("Status" / "Forge") with no primary → Details pass, one primary per screen
- The companion's three fan buttons are visibly off the orb's centre line (confirmed bug, §1) → Details pass

### Motion
- Every pop-up uses the same flicker-in regardless of what it's telling you; typing speed is slow and uniform → Motion pass, timing from tokens.md, see §3.2
- Near every tap fires a synthesized sound → separate from unslop (this is sound, not CSS motion) but the same instinct: fewer, meaningful cues (§6, Motion pass notes)

### First run
- First screen is an empty glowing frame for ~1s, then a cryptic line ("The Secret Quest"), with nothing saying what the app does → Layout + Copy passes (§5.3)

---

## 5. The shape of the result (what each pass is building toward)

### 5.1 Information architecture
- **Tabs:** Today · Quests · Gates · Guild · Hunter (Codex and Settings move inside Hunter) — decision D1.
- **Today** replaces Status as the home: a greeting line, the hero moment (Jinwoo's form + ambient effect), the Daily Quest card as the primary action, a Mana gauge, an active-Gate card, a Guild-race card, the next-boss story card. One job per card, one primary action per screen (unslop Details pass).

### 5.2 Ambient effects (the "moments", built as one small canvas-based particle engine, plain JS)
| Preset | Where |
|---|---|
| Mana motes | Today at rest, Mana card |
| Embers / ash | Red Gate, Vulcan, level-up burst |
| Frost | Baruka's Gate |
| Blood mist | Penalty Zone, Mana under 20% |
| Shadow smoke | Shadow Army, Arise, Codex shadows |
| Gold dust | Daily Quest cleared, weekly crown |
| None | The Lantern (always still), reduced-motion setting |

Budget: under 120 particles, 30fps minimum over other apps, pauses when hidden, respects `prefers-reduced-motion` and a Settings switch — checked with the app's existing frame-rate probe (doc 13 reference).

### 5.3 First run
Three plain-language intro lines → permissions with one reason each → starter quests → Drain apps → a live demo of the Gate Pass over Instagram → land on Today. No empty glowing frame before the player knows what the app is.

---

## 6. The nine passes, in unslop's order

Each pass runs across every screen before the next starts (skill §"Fix in nine passes"). Exact values come from `.claude/skills/unslop/references/tokens.md`, read against the Ink ramp and the brand's existing mana-blue accent.

1. **Spacing** — everything onto the 4px scale; equal things get equal sizes (row heights, card padding); fixes the Audit's "Spacing" line.
2. **Color** — the Ink ramp for every app-page surface (`#07080d` deepest, `#0b0d14` background, `#11141c` card, `#1a1e28` raised), hairlines at 8% of primary text, one accent (mana blue) used only for the primary action / selection / the one number that matters. System windows (Mode A) keep their glow deliberately — this pass does not touch them except to make the glow consistent (one accent-driven glow recipe instead of several).
3. **Icons** — finish the single line-art set: 18px, 1.5 stroke, secondary/muted text color, fixed icon-column width.
4. **Copy** — sentence case everywhere on app pages; System-voice brackets and caps removed from Mode B; empty states get one sentence plus one action; the bracket-readout signature applied to Mana/streak/timer figures (not as shouting caps, as a quiet typographic habit).
5. **Type** — Jost for display and the bracket-readout figures; one clear body size scale; tabular figures everywhere a number can change; no more than two weights per screen.
6. **Layout** — the Today dashboard (§5.1); first-run rebuilt (§5.3); Quest/Gates/Guild/Hunter restructured as cards with one primary action each; full-page art replaced by hero-card moments.
7. **Details** — nested radius (card 16, row 10, button 10); one primary button per screen; the companion fan re-aligned to the orb's true centre with labels (also closes bug #3); stat "10/10/10" rows become bars with the one meaningful stat called out.
8. **Visuals** — the ambient-effect engine (§5.2) wired to real states; the Guild board as the one cared-for chart (unslop's "one main chart" rule); no generated images needed (dashboards and app screens almost never need them, per `references/visuals.md` — Cheyme's own data and Jinwoo's forms are the visual, not a stock scene).
9. **Motion** — one easing curve (`cubic-bezier(0.22, 1, 0.36, 1)` from tokens.md) across app pages; pop-up entrances sped up to 220–320ms with per-event accent (mana blue for a Drain gate, breach crimson for the Penalty Zone, gold for a level-up, violet for Arise); typing reveal roughly doubled in speed; no looping/pulsing motion anywhere except the deliberate ambient effects from pass 8.

Sound is called out separately (decision D5) since it isn't part of the unslop method, but follows the same instinct as pass 9: fewer cues, each one meaningful, no sound on every ordinary tap.

---

## 7. Checkpoints (phases, now mapped to passes + the browser/phone split from §2)

| Checkpoint | Covers | Checked |
|---|---|---|
| **0 · Bugs** | §1, the three bugs | Phone, by log (recents-clear repro for the companion bug) |
| **1 · Direction & tokens** | §3 written and agreed; tokens.md values picked for the Ink ramp + accent; a one-page style reference built in `index.html` itself | Browser only |
| **2 · Today & navigation** | Passes 1, 6 (spacing, layout) for the new IA and Today dashboard | Browser at both viewports, bridges on/off, then phone |
| **3 · First run** | Pass 6 continued (§5.3) | Phone walkthrough (fresh install) |
| **4 · Remaining pages** | Passes 1–7 across Quests, Gates, Guild, Hunter, Settings | Browser, then phone |
| **5 · Ambient effects** | Pass 8 | Browser, then phone frame-rate probe, reduced-motion, battery |
| **6 · Pop-ups** | Passes 2, 4, 5, 9 applied to Mode A per §3.2 | Developer previews, both orientations |
| **7 · Companion** | Pass 7 finish (native Kotlin) | Phone, following `system-window-ui` skill §4 |
| **8 · Sound** | Decision D5 | Phone, by ear |
| **9 · QA** | unslop's checklist (§8 below) + skill-driven checks: viewports, bridge-offline, friends build has no canon art, accessibility, performance | Both |

Design-review skills to pull in alongside unslop where useful: `design-skills:design-critique` (checkpoints 1 and 9), `design-skills:interaction-design` (5, 6), `design-skills:ux-writing` (2, 3), `design-skills:accessibility-audit` (9).

---

## 8. Checklist (from `unslop`, plus this project's own)

- [ ] The two directions (§3.1, §3.2) are written and every pass follows the right one for the screen it's on
- [ ] Every spacing value is on the 4px scale; equal things are equal sizes
- [ ] Icons, labels and numbers each sit in one aligned column
- [ ] One tinted (Ink) ramp on app pages, three text roles, one accent with 4.5:1 contrast
- [ ] No hue gradients, gradient text, glows or color blobs **on app pages**; System windows keep one consistent glow recipe
- [ ] No emoji anywhere
- [ ] One icon set, one size, one stroke
- [ ] Type: Jost, a few sizes, weights 400–600, no uppercase tracked labels on app pages, tabular figures throughout
- [ ] No exclamation marks, no trailing periods on short strings, no greeting headline, no unverified claims
- [ ] Nested radii add up
- [ ] A hero has a real moment (Jinwoo's form + ambient effect), never a filler image
- [ ] The first screen is composed as a whole, no empty glowing-frame dead end
- [ ] No looping or bouncy motion outside the deliberate ambient presets; one easing curve on app pages
- [ ] Template check passed (§3, final line)
- [ ] **Project-specific:** no emoji, no frameworks/bundlers added, bridges guarded with fallbacks, Jost only (no web fonts), friends build excludes `canon/`, 48px touch targets, `./gradlew testPersonalDebugUnitTest` still green

---

## 9. Decisions for you (unchanged from the previous draft, recommendation first)

| # | Question | Recommended | Alternative |
|---|---|---|---|
| D1 | Tabs | **Today · Quests · Gates · Guild · Hunter** | Keep Status · Quest · Gates · Codex · Settings |
| D2 | Font | **Jost everywhere** | Jost for titles, system font for body |
| D3 | Theme | **Dark only** (the Ink ramp, §3.1) | Dark and light |
| D4 | Manhwa art | **Only inside hero-card moments** (§3.1, §5.1) | Keep full-page backdrops, dimmed further |
| D5 | Sound | **About 8 sounds from a free CC0 pack** (needs downloading audio files; I'd ask before downloading) | Better synthesized sounds, no files |

Say "as recommended" to take all five, or tell me which to change, and I'll start at Checkpoint 0.
