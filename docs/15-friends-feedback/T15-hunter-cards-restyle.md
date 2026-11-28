# T15: Hunter cards and the profile card, restyled

**Model:** Sonnet. **Depends on:** T14.
**Load skills:** `system-window-ui`, `ux-motion`, `ui-principles`, `unslop`.
**Touches:** `prototype/system-window/warp-carousel.js` (**only** `paintCard`, `paintMesh` and the colour
helpers they use), `index.html` (`statWarpCard`, `STAT_MESH`, `STAT_NUMERAL`, `STAT_RGB` values,
`armyWarpCards`, `bossWarpCards`, `trophyWarpCards` card data, `heroHtml` markup and its CSS).

## What the owner asked

**Keep every card component and its animation exactly as it is**: the Warp Carousels (drag, warp, spread,
tap to open the info sheet, the one-card repaint after a stat change) and the Hunter card's entrance.
Change only the **design**: the stat cards' colours and look to match the app's world, and the profile
(Hunter) card too. Take the look from the reference pictures.

## Hard limits (what must not change)

- `WarpCarousel.mount(...)` options, its WebGL code, the drag, warp, spread, halo and autoplay behaviour.
- The card data fields that exist (`title`, `value`, `unit`, `footer`, `mesh`, `numeral`, `accent`,
  `glow`, `info`, art). You may **add** optional fields (for example `frame: "system" | "gate" | "shadow"`).
- `setCardData` must still repaint one card in place.
- `heroHtml`'s structure that `bindHeroCard` and the entrance (`heroPlayed`) rely on: keep ids and the
  classes JS queries. Restyle with CSS and new inner markup only.

Before editing, `grep` for every class and id that JS reads inside `heroHtml` and list them in your
report as "kept".

## The look (references in `docs/15-friends-feedback/ref/`)

The app's world is two surfaces: the **System** (blue notification glass, `notification-panel.jpg`,
`notification-item-panel.jpg`) and the **Gates** (red ornate frames, `gate-style.webp`). Cards borrow from both.

| Card | Base | Frame | Colour |
|------|------|-------|--------|
| **Stats** (STR VIT AGI INT SEN) | Navy System glass `#04101f`, the stat's colour bleeding in from one corner (dark, 25%) instead of today's bright mesh | Thin cyan hairline with **corner brackets** (the L-shapes in `notification-item-panel.jpg`), a small header box with the stat's abbreviation like the `NOTIFICATION` box | The numeral in the stat colour with a soft glow; everything else bone/white. Stat colours: STR crimson `#e8173c`, VIT emerald `#30d158`, AGI cyan `#64d2ff`, INT violet `#9a6bff`, SEN gold `#ffc446`. |
| **Army** (shadows) | Black with violet smoke at the bottom (T14's smoke, violet) | The Gate frame: double border, corner arcs, a shield badge with the tier (`I`, `II`, `III` for low, mid, boss) | Violet `#9a6bff` lines, bone text |
| **Bosses** | Black with crimson smoke | The Gate frame, red, an HP bar along the bottom edge styled like T13's lines | Crimson |
| **Trophies** | Black with gold smoke | Gate frame in gold | Gold `#ffc446` |
| **Locked** (any) | Same frame at 35%, art as a silhouette | – | "Level N" from T06 in the header box |

Type on cards: titles in Cinzel 700 caps (bundled in T08b), numbers in Jost tabular. The canvas text in
`paintCard` must wait for the fonts: `await document.fonts.load("700 20px Cinzel")` before the first
paint, with a Jost fallback if it fails.

## The profile (Hunter) card

Rebuild its look as a **Player status window**, from `notification-item-panel.jpg`:

- A header row: the `(!)` icon box and a bordered box reading `PLAYER` (T12 style).
- Left column: the name large in Cinzel caps, then `Level 12 · Job · Title` rows in small caps, the
  segmented XP gauge (keep the existing gauge and its animation, restyle its colours to cyan), and Mana/Gold.
- Right: the portrait in a rounded art window with a cyan hairline border (as the dagger's window in the
  reference). Friends build without art: the glyph portrait, same window.
- Corner brackets on the panel, navy glass base, the equipped frame from T07 drawn as the outer border
  (Iron grey, Gold, Monarch violet-black with a slow light sweep).
- At 360 px wide the two columns stack: portrait on top, details under it.

## Steps

1. Change `paintCard` / `paintMesh` to draw the new bases, frames, header boxes and corner ornaments for
   each `frame` value. Draw ornaments as paths on the 2D canvas (they become the WebGL texture as today).
2. Set `frame` in `statWarpCard` (`"system"`), `armyWarpCards` (`"shadow"`), `bossWarpCards` (`"gate"`),
   `trophyWarpCards` (`"trophy"`). Update `STAT_MESH` / `STAT_RGB` to the colours above.
3. Restyle `heroHtml` with new inner markup and CSS, keeping the ids/classes the JS uses.
4. Keep texture size and repaint count the same as now (no extra GPU memory).

## Done when

- Checks 11–15 pass.
- Browser: Hunter page at 360 and 412 px: all four carousels drag, warp and open info sheets exactly as
  before; changing a stat with `+` repaints one card in place; the Hunter card's entrance still plays once.
- With `canon/` missing (a build made without it), cards and the profile card still look complete.
- Phone perf (logs only): Hunter page `dumpsys gfxinfo` is no worse than before this task (record the
  numbers before you start, then after).

## Don't

- Don't touch `mount`, the shaders, or the drag code in `warp-carousel.js`.
- Don't rename or remove any class or id that JavaScript reads.
