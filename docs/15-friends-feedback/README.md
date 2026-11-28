# Friends' feedback: the build plan (Nov 2026)

Twelve things came back from the first friend who used the friends build, plus two more from the owner
(smoke backgrounds everywhere, and restyled Hunter cards that keep their components and animation).
This folder turns them into **20 small tasks**, one per coding session, written so Sonnet or Haiku can do
each one without guessing.

Read this page first. Then open only the task file you were given.

---

## How to run a task (for the human)

1. Open a new Claude Code session in `/Users/teja/Projects/Cheyme`, pick the model in the table below.
2. Paste this prompt, changing only the task file name:

   > Read `docs/15-friends-feedback/README.md`, then `docs/15-friends-feedback/T03-gates-use-drain-list.md`.
   > Do only that task. Follow "Rules for every session" exactly. When you finish, run every check
   > in the task's "Done when" list and report what passed and what you could not check.

3. Do tasks **in the order of the table**. Tasks marked "parallel OK" touch different files and can run
   at the same time as the one before them. Everything else waits for the previous task to be committed.
4. After each task: install the build on your phone and try the "Try it on the phone" steps yourself.

---

## The order

| # | Task | Your item | Model | Depends on | Parallel OK |
|---|------|-----------|-------|------------|-------------|
| T00 | [Commit what's already in the tree](T00-commit-hygiene.md) | – | Sonnet | – | no |
| T01 | [Import and export work on the phone](T01-import-export.md) | 4 | Haiku | T00 | yes (native + 2 JS functions) |
| T02 | [The System survives the night](T02-watcher-survives-night.md) | 3 | Sonnet | T00 | yes (native only) |
| T03 | [Gates seal your own Drain apps](T03-gates-use-drain-list.md) | 2 | Sonnet | T00 | no |
| T04 | [Gate trials: your Daily Quests, tripled](T04-gate-trials.md) | 6 (tasks) | Sonnet | T03 | no |
| T04b | [Gate rewards always arrive](T04b-gate-rewards-arrive.md) | Mana not received | Sonnet | T04 | no |
| T05 | [Gates can't be farmed asleep](T05-gate-hours-and-checkins.md) | 2 (night) | Sonnet | T04b | no |
| T06 | [Progression: levels gate the cards](T06-progression-balance.md) | 1 | Sonnet | T05 | no |
| T06b | [Daily Quests grow with you](T06b-quests-grow-with-you.md) | quest difficulty | Sonnet | T06 | no |
| T07 | [Gold has a use: the Shop](T07-gold-shop.md) | 6 (gold) | Sonnet | T06b | no |
| T08 | [Items: tools and potions that mean something](T08-items.md) | 9 | Sonnet | T07 | no |
| T08b | [Cinzel and Cormorant everywhere](T08b-fonts-everywhere.md) | font | Sonnet | T08 | no |
| T08c | [More pictures in the Forge picker](T08c-forge-pictures.md) | Forge pictures | Sonnet | T08b | no |
| T09 | [The Lantern, rebuilt](T09-lantern.md) | 7 | Sonnet | T08c | no |
| T10 | [Settings tab, Hunter dashboard, generative cards](T10-settings-tab-and-dashboard.md) | 8 | Sonnet | T09 | no |
| T11 | [The 3D Mana crystal](T11-mana-crystal-3d.md) | 5 | Sonnet (Opus if it struggles) | T00 | yes (new file + one call site) |
| T12 | [System windows: the blue notification style](T12-system-window-style.md) | 10 | Sonnet | T10 | no |
| T13 | [Gates: the ornate red style](T13-gate-style.md) | 11 | Sonnet | T12 | no |
| T14 | [The smoke behind every section](T14-smoke-backgrounds.md) | smoke | Sonnet | T13 | no |
| T15 | [Hunter cards and the profile card, restyled](T15-hunter-cards-restyle.md) | Hunter cards | Sonnet | T14 | no |

Your items 12 (the two skill files) are done already: they live in `.claude/skills/ux-motion/` and
`.claude/skills/ui-principles/`, so every session can load them. T09–T15 must load both.

Why this order: reliability first (people lose trust when the app dies overnight or a backup fails),
then the game rules (each one changes what the next one balances), then looks last, because the
restyles would otherwise be redone after the rule changes add new screens.

---

## Decisions (all made by the owner, 2026-11-28)

- **D1, the Lantern (T09): the owner's plan.** "I'm not okay" opens the Lantern page without lighting it;
  a hold button lights it; it can be lit at most **twice in 30 days**; "Put the Lantern out" sits at the top;
  a real lantern that lights up and blows out. One floor stays: the helplines (Tele-MANAS 14416, 112),
  breathing and small steps on that page are always shown, even after the limit, because that page is the
  crisis path.
- **D2, the wiki art: both builds.** Friends get all the wiki art, including the item art from T08.
  The friends build already copies `canon/` (changed in `android/app/build.gradle.kts`, committed by T00).
  Art still lives only in `canon/` (git-ignored) and is reached only through `window.SKIN_ART*`, so a build
  made without the folder still works with glyphs. Downloading new images still needs the owner's OK in
  that session.
- **D3, the font: Cinzel and Cormorant Garamond everywhere**, not only on Gates. They're bundled once in
  T08b, before the first UI task, and every UI task after that uses them. Downloading them needs the
  owner's OK in that session.

---

## Rules for every session

These are not optional. A task that breaks one of them is not done.

**Scope**
1. Do only your task. If you notice something else broken, write it under "Noticed, not fixed" in
   your report. Do not fix it.
2. Line numbers in these files drift. Always find code by **searching for the function or key name**
   (`grep -n "function lanternHtml" prototype/system-window/index.html`), never by line number.
3. If the task file and the code disagree (a function is gone, a name changed), stop and report it.
   Do not invent a replacement.

**The codebase**
4. `prototype/system-window/` is plain HTML, CSS and JavaScript. No frameworks, no npm, no bundlers,
   no CDN links. One new `.js` file is fine when a task says so; load it with a `<script src>` next to
   the others in `index.html`.
5. The same files run in a desktop browser and inside the Android WebView. Every call to
   `window.System`, `window.Setup`, `window.Guild` or `window.Vault` must be guarded
   (`window.System?.foo?.()`), with a sensible browser fallback.
6. Nothing outside `prototype/system-window/canon/` may reference a `canon/` path except through
   `window.SKIN_ART` / `window.SKIN_ART_BACKUP` (and `window.SKIN_ITEMS` from T08). Both builds ship
   `canon/` now, but it is git-ignored, so code must still work when the folder is missing (glyphs).
   The only difference between the builds is `window.CHEYME_FLAVOR` (`flavor.js`): use that, never
   `window.SKIN_ART`, to tell the builds apart.
7. Inside `onDraw` (Kotlin) never allocate (`Paint`, `Path`, `RectF`, shaders): create them once.
8. Never change these invariants from the PRD: punishment is a Penalty Quest that ends, never loss of
   earned XP, level or items; the Lantern is always reachable; AI only proposes, never changes XP or
   rules, and never sees mood, Lantern or medication data.

**UI tasks (T08b–T15)**
9. Load the skills `system-window-ui`, `ux-motion` and `ui-principles` before writing UI. Use their
   numbers (durations, easings, touch sizes). Every animation needs a `prefers-reduced-motion` path.
10. Touch targets at least 48×48 px. Animate only `transform` and `opacity` (plus colours).

**Checks you run before saying done**
11. Web tests: `node --test prototype/test/` (all pass, and add tests where the task says).
12. Page script syntax:
    ```
    node -e 'const fs=require("fs");const h=fs.readFileSync("prototype/system-window/index.html","utf8");const m=[...h.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)];fs.writeFileSync("/tmp/inline.js",m.map(x=>x[1]).join("\n;\n"))' && node --check /tmp/inline.js
    ```
13. Android, from `android/`:
    ```
    JAVA_HOME=/opt/homebrew/opt/openjdk@17 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools ./gradlew --console=plain assemblePersonalDebug assembleFriendsDebug testPersonalDebugUnitTest testFriendsDebugUnitTest
    ```
14. Phone (iQOO, serial `10BEAL0LZT002CP`, adb at `/opt/homebrew/share/android-commandlinetools/platform-tools/adb`):
    install with `adb -s 10BEAL0LZT002CP install -r app/build/outputs/apk/personal/debug/app-personal-debug.apk`,
    then read logs with `adb -s 10BEAL0LZT002CP logcat -d -s CheymeJS:I Cheyme:I Companion:I AndroidRuntime:E`.
    **Never take screenshots of the phone and never read its screen** (privacy). Logs only. The owner
    tests the look himself.
15. Browser check for UI tasks: open `prototype/system-window/index.html` at 360×800 and 412×915.
    No horizontal scroll, nothing overlapping, no console errors.

**Git**
16. Before starting: `git status`. If anything is uncommitted that is not yours, stop and report it.
17. Commit once at the end with a message that says what changed and why, ending with the
    Co-Authored-By line your harness gives you. Never push. Never commit `android/keystore.properties`,
    anything in `canon/`, or `docs/15-friends-feedback/ref/`.

**Report**
18. End with: what changed (files), what you checked and the result, what you could not check, and
    "Try it on the phone" steps for the owner.

---

## Map of the code (where things live)

| Area | File | Find by searching for |
|------|------|-----------------------|
| Quest engine, XP, levels | `prototype/system-window/engine.js` | `RULES`, `levelInfo`, `log(`, `todaysObjectives` |
| Gates, bosses, shadows, gold | `prototype/system-window/gates.js` | `RANKS`, `TYPES`, `CAST`, `DRAIN`, `nextBoss`, `tick(`, `finish(` |
| Every window and page | `prototype/system-window/index.html` | `const V = {` (window definitions), `function show(`, `const PAGES` |
| Gates page and flow | `index.html` | `gatesHtml`, `briefHtml`, `enterGate`, `reportGate`, `dungeon:`, `encounterHtml`, `gclearHtml` |
| Lantern | `index.html` | `#lanternBtn`, `lanternHtml`, `lanternPageHtml`, `bindLantern`, `lightLantern` |
| Mana crystal on the System page | `index.html` | `function manaCrystal`, `function todayManaBar` |
| Hunter page, nav bar | `index.html` | `hunterPageHtml`, `bindHunterPage`, `class="nav"`, `const TAB` |
| Settings, import/export | `index.html` | `settingsHtml`, `bindSettings`, `exportData`, `importData` |
| AI calls | `prototype/system-window/ai.js` | `PRESETS`, `ask(` / the chat call |
| Watcher (pop-ups, companion, Gate seal) | `android/.../WatcherService.kt` | `poll(`, `companionTick`, `onStartCommand` |
| Mana, Lantern, Gate state on the phone | `android/.../ManaLedger.kt` | `lightLantern`, `reportGate`, `gate()` |
| JS ↔ phone bridges | `SystemBridge.kt`, `SetupBridge.kt`, `MainActivity.kt` | `@JavascriptInterface` |
| Private art (personal only) | `prototype/system-window/canon/skin.js` | `SKIN_ART` |

Reference images for T12 and T13 are in `docs/15-friends-feedback/ref/` (local only, git-ignored).
The original video is `/Users/teja/Downloads/original-5f3ed0808c0c92011e04b306dcc21fae.mp4`.
