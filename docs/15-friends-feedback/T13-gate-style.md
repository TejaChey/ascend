# T13: Gates: the ornate red style and its font

**Model:** Sonnet. **Depends on:** T12.
**Load skills:** `system-window-ui`, `ux-motion`, `ui-principles`.
**Touches:** `index.html` (Gates page CSS and markup in `gatesHtml`, the Gate-family windows' CSS via
`#win.win-gate`). No logic changes. The fonts are already bundled and applied everywhere by T08b.

## Reference

`docs/15-friends-feedback/ref/gate-style.webp` (local file). Study it before writing CSS.

## What to match

| Part | Spec |
|------|------|
| Ground | Near-black with deep crimson smoke rising from the bottom (`#0b0203` → `#3b0710`), soft and grainy. |
| Frame | A large rounded panel, radius 28 px, 2 px line `#e8173c`, a faint inner second line 6 px inside at 35%. |
| Header tabs | Labels that sit **on** the frame's top line: black fill, 2 px red border, both ends cut as chevrons (`clip-path` hexagon), red uppercase text. A small diamond node (10 px rotated square, red border, light centre dot) at each end, joined to the frame line. |
| Side buttons | Circular, 48 px, 2 px red ring, red line icons (back, info, sound), stacked on the left edge. |
| Cards (Gate types, trials, items) | Black, a double border (2 px red outside, 1 px red 60% inside, 8 px apart), thin corner arcs in each inner corner, a shield badge on the top edge holding a Roman numeral or the rank letter, a pill label under it in red caps. Featured card tilts 2–3° with a deep shadow. |
| Type | Titles and tabs: **Cinzel** 700, uppercase. Big titles `clamp(28px, 8vw, 56px)` bone `#f1e9da`; tabs 15 px, tracking .06em, red. Card text: **Cormorant Garamond** 500, 20 px, bone. Body text: Cormorant Garamond 600, 18 px (T08b). |
| Colour | Lines `#e8173c`, secondary `#7a0f20`, text `#f1e9da`, labels `#ff2a4a`. Rank colour appears only in the badge. |

## Fonts

Use the variables from T08b (`--display` Cinzel, `--text` Cormorant Garamond, `--digits`). The type
row in the table above gives the Gate-specific sizes; don't declare new font families.

## Where it applies

- The Gates page (`gatesHtml`: featured Gate, type cards, boss block, gold/Mana summary, Shop card)
  and the Shop page from T07 (both are pages, styled through `#pgBody`).
- Gate-family windows through `#win.win-gate` (class from T12): `drain` (Gate Pass), `passrun`,
  `passend`, `encounter`, `brief`, `entered`, `dungeon`, `gclear`, `sealed`.
- The header tab replaces the window title for Gate windows (`THE GATE`, `GATE PASS`, `ENCOUNTER`...).

## Motion

- Enter: tabs fade and slide 8 px down onto the frame line, staggered 40 ms; cards rise 12 px with
  opacity, staggered 50 ms, total under 300 ms (ux-motion #3, #5).
- Smoke drifts slowly at the bottom (transform only, 20 s loop), paused when not visible.
- Pressing a card: scale 0.97, 100 ms. The encounter window's guardian portrait gets one short red pulse.
- `prefers-reduced-motion`: no drift, no stagger, 150 ms fades.

## Done when

- Checks 11–15 pass.
- Browser: Gates page and `?overlay=1&v=encounter`, `?overlay=1&v=drain` match the reference's frame,
  tabs, nodes and fonts at 360 px and 412 px wide; no text overflows the tabs.
- Both flavors build.
- System windows from T12 are unchanged.

## Don't

- Don't load fonts from a CDN or Google Fonts at runtime.
- Don't restyle non-Gate windows.
