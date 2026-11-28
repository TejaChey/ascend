# T08b: Cinzel and Cormorant everywhere

**Model:** Sonnet. **Depends on:** T08.
**Load skills:** `system-window-ui`, `ui-principles`.
**Touches:** new `prototype/system-window/fonts/cinzel/`, `fonts/cormorant/`, `fonts/app-fonts.css`,
`index.html` (the font-family declarations and the size scale), `android/app/src/main/res/font/`
(Cinzel for the companion), `ManaOrb.kt` / `CompanionPill.kt` (font reference only),
`.claude/skills/system-window-ui/SKILL.md` (font rule).

## What the owner asked

The font from the Gate screenshot (`docs/15-friends-feedback/ref/gate-style.webp`), used **everywhere**.
The closest free (OFL) match: **Cinzel** for display, **Cormorant Garamond** for text.

## Steps

1. **Ask the owner before downloading.** From the official Google Fonts repository
   (`github.com/google/fonts`, folders `ofl/cinzel` and `ofl/cormorantgaramond`) take: Cinzel variable or
   600 + 700; Cormorant Garamond 500, 600, 500 italic. Convert to `woff2` for the web
   (`pip install fonttools brotli` in a scratch venv, `fonttools ttLib.woff2 compress`), keep the `.ttf`
   of Cinzel 700 for Android. Put each `OFL.txt` next to its files.
2. `fonts/app-fonts.css`: `@font-face` for each, `font-display: swap`, local `url()` only. Link it from
   `index.html` next to `fonts/jost.css`. Keep `jost.css` (see rule 4 below).
3. **Where each face goes** (replace today's Jost declarations, search `font-family` and `var(--sys)` /
   `--display` in `index.html`):

   | Text | Face | Minimum |
   |------|------|---------|
   | Page titles, section heads (`.sechead`), window titles and header boxes, tab bar labels, buttons, card titles, the Hunter name, chips | **Cinzel** 600/700, uppercase is natural for it | 12 px, tracking .06em |
   | Paragraphs, list rows, quest names, info sheets, form fields, Settings rows | **Cormorant Garamond** 600 | **18 px** body (it runs small; raise today's 16–17 px), line-height 1.45 |
   | Digits that tick or line up (timers, Mana, XP, counters, stat numbers) | Cormorant Garamond with `font-variant-numeric: lining-nums tabular-nums`; if it has no tabular figures (check in the browser), keep **Jost** for those digits only | – |

   Define the faces once as variables (`--display`, `--text`, `--digits`) on `:root` and use them;
   no other place names a font family.
4. **Android:** add `res/font/cinzel_bold.ttf`; the companion orb's badge text (`ManaOrb`, `R.font.jost`)
   uses it. Load it with `runCatching` as today.
5. **Typewriter text** (`charify`) and the canvas text in `warp-carousel.js`: wait for the fonts
   (`document.fonts.ready`) before measuring or painting, with the old font as the fallback.
6. Update `.claude/skills/system-window-ui/SKILL.md`: replace "Jost exclusively" with the table above.

## Done when

- Checks 11–15 pass.
- Browser at 360 px: every page and window uses the new faces; no text overflows a button, chip, tab
  or card; tab labels fit; body text is readable (18 px).
- Both flavors build; the APK grows by less than 600 KB.

## Don't

- Don't load fonts from the web at runtime.
- Don't set long paragraphs in Cinzel.
