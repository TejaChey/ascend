# T11: The 3D Mana crystal

**Model:** Sonnet (switch to Opus if the shader fights back). **Depends on:** T00. **Parallel OK.**
**Load skills:** `system-window-ui`, `ux-motion`.
**Touches:** new `prototype/system-window/mana-crystal.js`, `index.html` (`todayManaBar` call site, one
`<script>` tag, a little CSS). Nothing else.

## What the owner asked

A liquid-glass, 3D Mana crystal on the System page, filled with a **thick sludge** of liquid that moves
with the phone's **gyroscope**, and the crystal **spins slowly**.

## Design

- **Shape:** an elongated hexagonal bipyramid (a classic crystal), about 1 : 1.7, slightly tilted (8°).
- **Shell, liquid glass:** mostly clear; Fresnel rim light (bright at grazing angles), two soft specular
  highlights, faint chromatic edge (blue/violet split along the rim), the facets visible as subtle
  brightness steps. No heavy outline, no glow halo bigger than 12 px.
- **Inside, the sludge:** fills the crystal to `ratio` (today's Mana / allowance). Colour by tone (same
  thresholds as `todayManaBar`): normal mana blue (surface `#7cc8ff`, depth `#0b2a6b`), warn amber, low red.
  The surface is a plane clipped by the crystal, with a slow wave (amplitude 2% of height) and a bright
  surface line. Inside the liquid: slow drifting specks (5–8), darker with depth.
- **Thick:** the surface follows the phone's tilt through a heavy damped spring: stiffness 6,
  damping 4.5, mass 1 (it lags, overshoots slightly once, settles in about 1.5 s). Max surface tilt 25°.
- **Spin:** around the vertical axis, one turn per 24 s, linear (a continuous loop is fine here). The
  liquid's surface stays level relative to gravity, not to the crystal.

## How to build it (no libraries)

1. **WebGL, one full-quad fragment shader, raymarched SDF.** Crystal SDF = a hexagonal prism with
   pyramid caps (or an octahedron scaled on y). March ≤ 64 steps, epsilon 0.001. For the shell, shade the
   first hit with Fresnel (Schlick, F0 = 0.04) + a fake refraction: march a second, short ray offset by
   the normal to sample the interior. Liquid = `max(crystalSDF, dot(p, n) - h)` where `n` is the tilted
   surface normal and `h` maps `ratio` to height.
2. **Gyro:** `window.addEventListener("deviceorientation", e => ...)`, use `beta`/`gamma` (degrees) to get a
   target tilt; run the spring in JS each frame; pass the normal as a uniform. Browser without a gyro:
   drag on the crystal to tilt (1:1 while dragging, spring back on release, ui-principles #4).
3. **API:** `ManaCrystal.mount(el, { ratio, tone })` returns `{ setRatio(r, tone), destroy() }`. The
   ratio change animates the fill over 600 ms ease-out (secondary action: the number in `todayManaBar`
   rolls with it).
4. **Performance (this phone has dropped frames before, be strict):**
   - Canvas CSS size about 140×200 px; backing store at `min(devicePixelRatio, 1.5)`.
   - Cap at 30 fps (skip frames by timestamp). Stop the loop when the canvas is off screen
     (`IntersectionObserver`), when `document.hidden`, and when another page is shown (`destroy()` from
     the page teardown, like `teardownCarousel`).
   - Compile the shader once; reuse buffers; no allocation inside the frame loop.
5. **Fallbacks:** WebGL missing or shader compile fails → render the current SVG `manaCrystal(ratio)`
   (keep that function). `prefers-reduced-motion` → one still frame, no spin, no gyro.
6. **Tap:** a small squash (scaleX 1.06 / scaleY 0.94, 120 ms) and the existing Mana info opens.

## Done when

- Checks 11–15 pass.
- Browser: the crystal spins, the fill matches the Mana figure, dragging tilts the sludge and it settles
  heavily; off-screen the GPU loop stops (check with `performance` in DevTools: no rAF callbacks).
- Phone (owner): tilting the phone moves the liquid slowly and heavily.
- Phone perf (logs only): `adb -s 10BEAL0LZT002CP shell dumpsys gfxinfo app.cheyme.system reset`, use the
  System page for 30 s, then `dumpsys gfxinfo app.cheyme.system`: janky frames ≤ 5%, 90th percentile ≤ 16 ms.
  If it fails, lower the step count to 48 and the backing store to 1.0, then retest.

## Don't

- Don't add three.js or any library.
- Don't run the loop when the crystal isn't visible.
