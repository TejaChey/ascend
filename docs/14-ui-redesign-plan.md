# 14 — UI/UX redesign plan

**Status:** plan only, waiting for the owner's go-ahead. Nothing in this doc is built yet.
**Rules:** the `system-window-ui` skill (`.claude/skills/system-window-ui/SKILL.md`), the owner's rules in [13-handoff-plan.md](13-handoff-plan.md) §2, and the decisions in §9 below.

---

## 1. What's wrong today (audit, 2026-11-19)

Checked in the browser at 390×844 and on the phone.

| # | Problem | Where it shows | Why it matters |
|---|---|---|---|
| A1 | **First open is a blank System frame.** The first thing a new player sees is an empty glowing box for about a second, then a cryptic line ("The Secret Quest"). Nothing says what the app is for | First run | A friend opening it has no idea what it does: the "dead end" you described |
| A2 | **Status is a character sheet, not a home.** Portrait, XP, Strength 10 / Vitality 10…, then Mana hidden in a row at the bottom. No "what do I do now", no Daily Quest progress, no clear next step | Status | The things that matter today (quest, Mana, Gate) are buried; stats that never change take the space |
| A3 | **Two languages mixed on one page.** The Daily Quest page is an app page, but it carries System-window text: "[Preparation of the Bearer]", a green "GOAL", a red "WARNING — … penalty", "REWARD: 101 XP" in caps | Quest, Gates, Codex | It reads as unfinished. The skill forbids mixing Mode A and Mode B |
| A4 | **Busy backgrounds behind text.** Full-screen manhwa paintings sit behind every page, so lists float over noisy art | All pages | Low contrast, hard to scan, looks like a template |
| A5 | **No hierarchy of actions.** "Status" and "Forge" sit as two equal big buttons under the quest; rows don't look tappable | Quest and others | You can't tell what the main action is |
| A6 | **Type is inconsistent.** Jost titles, system-font body, caps labels, bracketed text, three sizes of small grey text | Everywhere | Looks assembled rather than designed |
| A7 | **Motion and sound have no system.** Each window flickers in its own way, typing is slow, and almost every tap makes a synthesized sound | Pop-ups, taps | Feels noisy and cheap instead of premium |
| A8 | **Empty states say nothing useful.** "No shadows yet", "Nobody has cleared a day yet", with no way forward | Status, Guild, Codex | Dead ends again |
| A9 | **The companion's buttons are crooked and unlabelled.** Three icon squares sit off-centre from the orb; nothing says what each does | Companion bubble | Looks broken, and icon-only buttons are guesswork |

## 2. The three bugs, found

| Bug | Cause (verified) | Fix |
|---|---|---|
| **"I'm not okay" does nothing** | Its click handler (`lanternBtn.onclick = lightLantern`) was removed in commit `98bc364` when the app moved to the Status home, and never added back. The button is drawn but wired to nothing | Wire it again, and add a test in the browser check list: tapping it must open the Lantern from every page |
| **The companion stops showing** | The Watcher service is running, but no companion window exists. A clean restart brings it back. The last event in the log was a Drain window whose page kept reporting itself as visible, and the companion hides whenever a System window counts as showing. Likely cause: the overlay's "showing" flag stuck on after the app was swiped away mid-window. **Not proven yet** | (1) Log every reason the companion hides. (2) Make the overlay's "showing" state self-correcting: if the window isn't actually on screen, the flag clears. (3) Re-show the companion whenever the service restarts. (4) Reproduce your exact steps (open a Drain app, swipe Cheyme from recents, reopen) and confirm in the log |
| **Companion buttons misaligned** | The orb view grew taller when the counter tag was added below it, so its visual centre is no longer the view's centre. The buttons are aligned with a fixed 18dp offset | Part of the companion redesign (§6.6): align to the orb's real centre, and add labels |

These go first (Phase 0), before any redesign.

---

## 3. Direction in one paragraph

**Cheyme should feel like a premium iOS app that the System lives inside.** The app's own screens are calm, dark, editorial and obvious: one clear thing to do on every screen. The System's voice (glowing windows, brackets, typing) appears only when the System speaks: pop-ups, level-ups, the Penalty Zone, story moments. Atmosphere comes from **living ambient effects tied to what's happening** (embers in a Red Gate, frost in Baruka's Gate, blood mist in the Penalty Zone, violet smoke for shadows, mana motes at rest), not from busy wallpapers.

---

## 4. Information architecture (what goes where)

### 4.1 Tabs (proposal, decision D1)

| Today | Quests | Gates | Guild | Hunter |
|---|---|---|---|---|
| The dashboard (new) | Daily Quest, your quests, Forge | Enter a Gate, active Gate, boss | Board, duels, Raid, invite | Your character: form, stats, Shadow Army, Codex, Settings |

Why: Today answers "what now?". Guild is a reason to open the app every day, so it earns a tab. Codex and Settings are visited rarely, so they move inside Hunter.

### 4.2 Today (the dashboard)

Top to bottom, every card has one job and one action.

1. **Header:** "Good evening, Teja", the day count ("Day 12"), and the time until the 04:00 reset. The Lantern button sits here as a quiet, always-visible icon.
2. **Hero card:** Jinwoo's current form, large, with the level and an XP ring. Behind it: the ambient effect for your state (mana motes, or embers in a Gate, and so on). Tap → Hunter.
3. **Daily Quest card (the primary card):** a progress ring (2/4), the next objective with a one-tap "+" to log it, and the time left today. When it's cleared, the card turns gold and says so.
4. **Mana card:** a liquid gauge of crystals left, the minutes it buys in each Drain app, and today's spend. Colour follows state: blue normal, amber under half, red in the Penalty Zone.
5. **Gate card:** an active Gate's timer and boss HP, or "Enter a Gate" with a suggested length.
6. **Guild card:** your place this week, who's cleared today (avatars with check marks), and First Blood. Tap → Guild.
7. **Story card:** the next boss and what it represents. Tap → Codex.

States the dashboard must handle: first day, in a Gate, Penalty Zone (the dashboard turns red with one action: "Clear the Daily Quest to unseal"), Lantern lit (everything soft and paused, only the Lantern card), offline, no Guild.

### 4.3 First run (the fix for A1)

1. **Three short intro screens,** in plain words with one animation each:
   - "Cheyme watches the apps that drain you."
   - "Clear your Daily Quest to earn Mana. Mana buys time in those apps."
   - "Miss a day and the System pushes back. Need a break? The Lantern pauses everything."
2. **Permissions,** each with one sentence of why and a status tick. (The current Contract screen, redesigned.)
3. **Pick your first quests** from templates (water, push-ups, read, bed…) with the amounts adjustable. No empty quest list on day one.
4. **Pick your Drain apps** (Instagram, YouTube, X preselected if installed).
5. **A live demo:** "Open Instagram now": the Gate Pass pop-up appears over it, so the player sees the core loop once.
6. **Land on Today,** with a one-time tip on each card.

---

## 5. Design system (built first, approved before screens)

A living style guide page (`index.html?styleguide=1`) shows every token and component, so the look is agreed once and every screen reuses it.

### 5.1 Tokens

| Group | Values |
|---|---|
| **Canvas and surfaces** (dark only, decision D3) | Canvas `#0D0E11`. Card `#18191E`. Raised card `#202229`. Hairline `rgba(128,128,128,.16)` |
| **Ink** | Primary `#F2F3F5`. Secondary at 62% opacity. Tertiary at 38% |
| **Accents** (one per context) | Mana blue `#4DA3FF`, Gate amber `#FFB547`, Breach crimson `#FF4D5E`, Shadow violet `#9B6BFF`, Clear green `#3DDC84`, Lantern warm `#FFC27A` |
| **Type** (Jost only, decision D2) | Title 32/700/−0.02em. Headline 22/600. Body 16/400/1.45. Callout 15. Section 13/600 caps +0.04em. Caption 12. All numbers use tabular figures |
| **Spacing** | 4, 8, 12, 16, 20, 24, 32 |
| **Radius** | Card 18, row 14, button 14, chip 10 |
| **Motion** | Quick 120 ms. Standard 220 ms with `cubic-bezier(.16,1,.3,1)`. Page 320 ms. Only `transform` and `opacity` animate |
| **Touch** | Minimum 48×48, 8 between targets. Press: scale .97 over 100 ms |

### 5.2 Components

- Card, which can hold a hero image.
- List row: leading icon, title, subtitle, trailing value or chevron.
- Buttons: one primary per screen (filled); secondary (tinted); plain (text).
- Progress ring.
- Liquid gauge (Mana).
- Stat bar.
- Avatar stack (Guild).
- Bottom sheet, for actions instead of new pages where possible.
- Segmented control.
- Toast.
- Empty state: an illustration-style icon, one sentence, and one action.
- Skeleton, for loading.
- Tab bar.

### 5.3 Icons

One set of line-art SVG icons, at a 1.6 px stroke on a 24 px grid, drawn for this app: crystal, gate, blades, quest list, shadow, crown, flame, shield, frost, ember, Lantern. No emoji anywhere.

---

## 6. Feature by feature

### 6.1 Ambient effects (ash, ice, blood and more)

One small particle engine on a single `<canvas>` behind the content, plain JS, with presets:

| Preset | Look | Where |
|---|---|---|
| **Mana motes** | Slow blue specks rising | Today at rest, Mana card |
| **Embers / ash** | Orange sparks and grey ash drifting up, slight flicker | Red Gate, Vulcan, a level-up burst |
| **Frost** | Fine snow drifting down, frost creeping in at the edges | Baruka's Gate (ice boss), cold streak days |
| **Blood mist** | Dark red haze with slow droplets, a pulsing vignette | Penalty Zone, low Mana under 20% |
| **Shadow smoke** | Violet smoke curling up from below | Shadow Army, Arise, Codex shadows |
| **Gold dust** | Brief shimmer | Daily Quest cleared, weekly crown |
| **None** | Still | **The Lantern** (always calm), reduced-motion setting |

Budget:
- Under 120 particles at once, and 30 fps in pop-ups over other apps.
- It pauses when the page is hidden.
- It respects the phone's reduced-motion setting, and Settings has a switch for it.
- It's measured with the existing frame-rate probe before release.

### 6.2 App pages

- **Quests:** the Daily Quest as clean rows with big tap targets. The "+" logs, a long-press opens details. The penalty note becomes one calm line. Forge is a secondary button.
- **Gates:** large Gate cards with the boss portrait, length chips (15, 25, 45, 90 min) and one "Enter" button. An active Gate gets a full-screen focus view (timer, boss HP, embers).
- **Guild:** the board as before, but with avatars and an animated rank change when someone moves. Raid and duels as cards.
- **Hunter:** the form hero, stats as bars rather than a list of "10"s, the Shadow Army, then Codex and Settings rows.
- **Settings:** grouped like iOS Settings, with an icon for each section.
- **Backgrounds** (decision D4): the full-page paintings go. Manhwa art appears only *inside* hero cards (Today, Gate, Codex), cropped and dimmed, with the ambient effect over it.

### 6.3 Pop-ups (keep the look, sharpen it)

You like them, so the identity stays: glowing frame, Jost, brackets.

- **Scannable in 2 seconds:** one headline line, one key number, one primary button. Secondary text drops to the second line.
- **Faster:** entrance at 220 ms, and the flicker shortened to a single flash. Typing is about twice as fast, and a tap reveals everything at once.
- **Clear buttons:** primary on the right and filled with glow; secondary as outlined text. Hold-to-enter keeps its fill ring.
- **Per-event effects:** the Drain gate in blue, the Penalty Zone in blood mist, level-up in gold dust, Arise in shadow smoke, a Red Gate in embers.
- **Readable:** text no smaller than 15 px, contrast at least 4.5:1, and the landscape layout kept.

### 6.4 Sound (decision D5)

The fewer sounds, the better they are. A palette of about 8, each tied to a meaning:

- **Ambient:** window open, window close.
- **Positive:** objective logged, quest cleared, level-up.
- **Warning:** a Drain gate, the Penalty Zone.
- **Shadows:** Arise.

No sound on ordinary taps; haptics only there. One master volume plus a quiet mode, and sound follows the phone's silent mode.

### 6.5 Copy (UX writing)

Every screen says what it is and what to do in plain words. The System's voice (brackets, "Player") stays in pop-ups only. Short rewrites of every empty state, error and permission line.

### 6.6 Companion (native)

- **Fan:** buttons arc around the orb's real centre (not a crooked row), each with a short label under it ("Quest", "Lantern", "Open"), and 48 dp touch targets.
- **Performance:** follow skill §4. The orb currently creates gradients on every frame; they get cached. Animators are cancelled when it detaches.
- **Reliability:** the fixes in §2 (logged hide reasons, the self-correcting overlay state, re-show on restart).

---

## 7. Phases (each ends with screenshots for your approval before the next)

| Phase | What | Check |
|---|---|---|
| **0 · Bugs** | "I'm not okay" wired again; companion hide logging and the fix; fan alignment | On your phone: swipe from recents, reopen, the companion comes back; the Lantern opens from every page |
| **1 · Design system** | Tokens, components, icons, the style guide page | You approve the style guide before any screen changes |
| **2 · Today and navigation** | The dashboard, new tabs, page structure | Browser at 390×844 and 360×800, bridges on and off; then the phone |
| **3 · First run** | Intro, permissions, first quests, Drain apps, live demo | A fresh install walkthrough on the phone |
| **4 · Pages** | Quests, Gates (and the focus view), Guild, Hunter, Settings | Each page in the browser, then the phone |
| **5 · Ambient effects** | The particle engine and presets, wired to states | Frame-rate probe, reduced-motion, battery check |
| **6 · Pop-ups** | Timing, layout, buttons, per-event effects | Every window in the developer previews, portrait and landscape |
| **7 · Companion** | The redesigned fan, cached drawing | On the phone over a few apps |
| **8 · Sound** | The new palette, volume, quiet mode | Listen on the phone |
| **9 · QA** | Full pass: viewports, bridge-offline, friends build (no canon), accessibility, performance | Checklist from skill §5 |

Skills used along the way:
- **Audit:** `design-skills:design-critique` (Phase 1 and 9).
- **Motion:** `design-skills:interaction-design` (Phases 5 and 6).
- **Copy:** `design-skills:ux-writing` (Phases 2 and 3).
- **Accessibility:** `design-skills:accessibility-audit` (Phase 9).

---

## 8. What won't change

- The game rules, Mana, Guild logic and server. This is presentation only, apart from the three bug fixes.
- The System windows' identity.
- No frameworks or build step.
- Jost bundled, no web fonts.
- The private art stays out of the friends build. Where the art is missing, the hero cards fall back cleanly to the ambient effect alone.

---

## 9. Decisions for you (recommendation first)

| # | Question | Recommended | Alternative |
|---|---|---|---|
| D1 | Tabs | **Today · Quests · Gates · Guild · Hunter** (Codex and Settings inside Hunter) | Keep Status · Quest · Gates · Codex · Settings |
| D2 | Font | **Jost everywhere** (your new skill says so; this replaces the earlier "system font for body") | Jost for titles, system font for body |
| D3 | Theme | **Dark only** (the skill lists light colours too, but the System is a dark world) | Dark and light |
| D4 | Manhwa art | **Only inside hero cards**, no full-page wallpapers | Keep full-page backdrops, dimmed further |
| D5 | Sound | **About 8 sounds from a free CC0 pack** (needs downloading audio files; I'd ask before downloading) | Better synthesized sounds, no files |
