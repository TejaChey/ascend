# T14: The smoke behind every section

**Model:** Sonnet. **Depends on:** T13.
**Load skills:** `system-window-ui`, `ux-motion`, `ui-principles`.
**Touches:** `index.html` only (the `#page` background layers: `#pgBg`, `.shade`, `#pgThunder`, the
per-page `body.<page>page #pgBg` rules, and the window stage background). No logic changes.

## What the owner asked

The rising smoke in `docs/15-friends-feedback/ref/gate-style.webp` (the red fog along the bottom, thinner
fog drifting higher up) becomes the background of **every section** of the app.

## Design

- **Same effect everywhere, tinted per section.** One smoke system; each tab tints it with its own
  colour, so you always know where you are:

  | Section | Tint | Note |
  |---------|------|------|
  | System (status, quest) | `rgb(10,132,255)` electric blue | matches T12's notification blue |
  | Forge | `rgb(255,196,70)` gold | |
  | Gates (+ Shop, Gate windows) | `rgb(232,23,60)` crimson | exactly the screenshot |
  | Guild | `rgb(48,209,88)` green | |
  | Hunter | `rgb(100,210,255)` cyan | |
  | Settings | `rgb(120,130,150)` steel | quiet |
  | Lantern | `rgb(255,170,80)` warm amber, 50% strength | calm page, slowest drift |

  These are the existing tab colours (`GCOL` / `TAB`). The tint lives in one CSS variable
  `--smoke` on `#page`, set where the page key is known (`showPage`). If the owner later wants red
  smoke everywhere, it's a one-line change: say so in your report.
- **Shape:** dense near the bottom edge (bottom 30% of the screen), wisps up to about 60%, the top stays
  dark so headings read. A soft vignette on the sides. Fine film grain at 4% (the screenshot is grainy).
- **Motion:** two smoke layers drifting in opposite directions, 40 s and 55 s loops, plus a slow rise
  (translateY −2%) and fall. Barely noticeable: this is atmosphere, not an effect.

## How (performance: this phone dropped frames before, so no live filters)

1. At start-up, render a **smoke texture once** to an offscreen canvas: 512×512 fractal noise (4–5
   octaves of value noise, seeded), greyscale, tileable. Convert to an object URL. Also render a 128×128
   grain texture.
2. Two `div` layers inside `#page` behind the content and above `#pgBg`: each uses the smoke texture as
   `background-image` (size 140% wide), a vertical `mask-image` (opaque at the bottom, transparent by 60%
   height), and `background-color: rgb(var(--smoke))` with `background-blend-mode: multiply` or a
   colour overlay, so the grey noise takes the section's tint. Opacity 0.55 bottom layer, 0.3 upper layer.
3. Animate **only `transform`** (translate) with CSS keyframes, `will-change: transform`. No `filter`,
   no `backdrop-filter`, no canvas redraws per frame.
4. Change of section: the tint crossfades over 300 ms (transition on the colour variable via two
   stacked tint layers and `opacity`, since custom properties don't interpolate without `@property`).
5. The window stage (System windows and Gate windows): Gate windows use the same smoke in crimson as the
   `#win.win-gate` backdrop; System windows keep T12's lightning veins (don't stack both).
6. Over other apps (`body.overlay`): no smoke behind blocking windows except a thin bottom band for Gate
   windows. Pages never show over other apps anyway.
7. Pause the drift (`animation-play-state: paused`) when `document.hidden`, when `systemIdle()` runs,
   and under `prefers-reduced-motion` (then it's a still image).
8. Keep the existing per-page background art (`body.statuspage #pgBg` etc.) underneath; the smoke sits
   over it. Check the friends build, which has no backdrop art: the smoke must still look complete on
   the plain dark background.

## Done when

- Checks 11–15 pass.
- Browser at 360 px: every tab shows its tinted smoke, text contrast still passes (headings and body
  ≥ 4.5:1 over the smoke at its densest point behind text).
- Phone perf (logs only): `dumpsys gfxinfo` over 30 s of switching tabs and scrolling: janky frames ≤ 5%.
  If it fails, drop to one smoke layer, then report.

## Don't

- Don't animate `filter`, `background-position` on large layers, or redraw canvases per frame.
- Don't put smoke behind Lantern text at full strength (50% only).
