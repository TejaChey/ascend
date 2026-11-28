# T12: System windows: the blue notification style

**Model:** Sonnet. **Depends on:** T10.
**Load skills:** `system-window-ui`, `ux-motion`, `ui-principles`.
**Touches:** `index.html` (window CSS: `#win`, `.panel`, `.hdr`, `.icon`, `.title`, `.btn`, the stage
background, the `show()` / `close()` animation classes). No logic changes.

## Reference

Open these before you start (local files):
- `docs/15-friends-feedback/ref/notification-panel.jpg`: the panel and header.
- `docs/15-friends-feedback/ref/notification-buttons.jpg`: body text, red emphasis, Yes / No.
- `docs/15-friends-feedback/ref/notification-yes-zoom.jpg`: the chosen button zooming forward.
- `docs/15-friends-feedback/ref/notification-item-panel.jpg`: a wide item panel with corner brackets.
- The video: `/Users/teja/Downloads/original-5f3ed0808c0c92011e04b306dcc21fae.mp4` (first 9 seconds).

## What to match

| Part | Spec |
|------|------|
| Backdrop behind the window | Deep electric blue (`#020a1c` → `#06245a`), with thin branching lightning veins in cyan at 20–35% opacity drifting slowly, like plasma under glass. |
| Neon bars | A bright cyan-white bar across the full width above and below the window (4–6 px core, 18 px glow), with a crackling, slightly uneven edge. They flicker: opacity 0.85–1 at random 80–200 ms steps. |
| Panel | Dark navy glass `rgba(4,16,31,.82)`, square corners, 1 px border `rgba(155,231,255,.7)` with a 12 px cyan outer glow. Keep the existing slight 3D tilt of `#win`. |
| Header | A square icon box with a circled `!` (1.5 px cyan border, glow), then a separate bordered box holding `NOTIFICATION`: uppercase, letter-spacing .12em, `#dff6ff` text with a cyan text glow. The window's title word goes in this box. |
| Body | White at 90%, centred. Emphasis (`em`) bold italic white with a soft glow (already close). Danger words `.r` in `#ff2d55`. |
| Buttons | Outlined rectangles, 1.5 px cyan border, transparent fill, white text with glow. Min 48 px tall. |
| Item panels (wide windows like Codex/info) | Corner brackets on the panel's inner corners (thin L-shapes), as in `notification-item-panel.jpg`. |

## Motion (from the video, with ux-motion numbers)

- **Enter (240 ms, `cubic-bezier(0.16,1,0.3,1)`):** the neon bars slide in from the left edge, the panel
  fades from 0 and scales 0.96 → 1, then a scan line wipes top to bottom across the panel once (300 ms).
  Text keeps its existing typewriter reveal.
- **Choice moment** (only windows where the button is a real decision: `arise`, `onboard*`, `levelup`'s
  continue, Gate Pass "Hold to enter"): the chosen button zooms forward to about 2.2× with the glow
  growing (350 ms ease-out) while the rest of the panel fades, then everything closes (150 ms ease-in).
  Everyday buttons (Close, Later) just close fast (ux-motion #18, #20).
- **Exit:** 140 ms ease-in fade and 0.98 scale.
- **Backdrop loop:** veins drift (translate) over 12 s; bars flicker. These are the "moment" of the
  window, so they may loop, but **only while a window is visible**.
- `prefers-reduced-motion`: static veins, no flicker, no zoom; a 150 ms fade in and out.

## How (performance first; this runs over other apps too)

1. Veins: one `<canvas>` behind `#win` at half resolution, drawn once per resize (pre-generate 6–8
   branching polylines with a seeded random walk), then **moved with CSS `transform`** for the drift. No
   per-frame canvas redraw.
2. Bars: two absolutely positioned divs with layered `box-shadow`/gradients; flicker with a CSS
   `@keyframes` using `steps()` on `opacity`. Edge crackle: an SVG `feTurbulence` mask rendered once to a
   data URL at load, not animated.
3. Everything paused (`animation-play-state: paused`, canvas hidden) when no window is visible and when
   `systemIdle()` runs in the overlay.
4. Gate-family windows (`drain`, `passrun`, `passend`, `encounter`, `brief`, `entered`, `dungeon`,
   `gclear`, `sealed`) are **excluded**: T13 gives them their own red style. Add a class on
   `#win` per family (`win-system` / `win-gate`) in `show()` so the two never mix.

## Done when

- Checks 11–15 pass.
- Browser: open `?overlay=1&v=arrived`, `?overlay=1&v=levelup`, `?overlay=1&v=quest` and the in-app
  windows; they match the reference images; the Gate windows are untouched.
- Phone perf (logs only): open the quest window over another app 3 times; `dumpsys gfxinfo` janky frames
  ≤ 5%. The overlay pop-up appears within 400 ms of the trigger (log timestamps `show quest` → page `open quest`).

## Don't

- Don't change any window's text, buttons or behaviour, only how it looks and moves.
- Don't add or change fonts: use the `--display` / `--text` / `--digits` variables from T08b.
  The `NOTIFICATION` header box and window titles use `--display` (Cinzel).
