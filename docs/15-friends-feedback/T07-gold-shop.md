# T07: Gold has a use: the Shop

**Model:** Sonnet. **Depends on:** T06.
**Touches:** `gates.js` (inventory, `buy`), `index.html` (a `shop` page, Gates page entry, Hunter card frames), tests.

## Why

Cleared Gates give gold (`finish()`: rank minutes × 0.6 × lootX, so E 9 … S 72), but gold is only shown,
never spent. Your friend asked "where do I spend it?"

## The rules of the Shop

Gold buys **convenience and looks, never progress**. Nothing in the Shop gives XP, levels, shadows,
boss damage, or removes a penalty (PRD invariant). Real money is never involved.

| Item | Price | What it does | Limit |
|------|-------|--------------|-------|
| Dungeon Key | 60 | One extra Gate today, past the daily cap (T05) | 1 per game day |
| Rune Stone | 25 | Swap one Gate trial for a different Daily Quest before you start | 1 per Gate |
| Hunter card frame: Iron | 150 | A frame on your Hunter and Guild card | once |
| Hunter card frame: Gold | 400 | same | once, needs Iron |
| Hunter card frame: Monarch | 1200 | same | once, needs Gold, Level 20 |
| Title plate | 200 each | A title under your name, from titles you've unlocked (boss drops) | once each |
| Gate portal colour | 100 each | Recolour your Gate arches (5 colours) | once each |

Prices are a starting point: one week of steady Gates (about 3 a day at D/C) is roughly 400–600 gold,
so a key now and then and one frame a month.

## Steps

1. **State.** In `gates.js`: `st.inv = { key: 0, rune: 0 }`, `st.owned = []` (cosmetic ids),
   `st.equipped = { frame: null, title: null, portal: null }`. Migrate old saves (missing = empty).
2. **`Gates.buy(id, level)`** returns `{ ok:true }` or `{ ok:false, reason: "gold" | "limit" | "locked" }`.
   It never lets `gold` go below 0. `Gates.useKey()`, `Gates.useRune(trialIndex, newSource)`,
   `Gates.equip(slot, id)`.
3. **Shop page** (`shop` in `PAGES`, opened from a "Shop" card on the Gates page and the gold figure in
   the Gates summary). Layout: your gold at the top (tabular numbers, odometer roll when it changes, per
   ui-principles #6), then three groups: "For Gates" (key, rune), "Your card" (frames, titles),
   "Your Gates" (portal colours). Each row: glyph, name, one-line effect, price, and a **hold-to-buy**
   button (`holdButton`, 800 ms). After buying: an Undo snackbar for 5 s (ui-principles #5); Undo refunds
   fully. No "are you sure?" dialogs.
4. **Where items show up.** Key: on the Gates page when the cap is reached, "Use a Dungeon Key (you
   have 1)". Rune: on the brief, a small swap icon on each trial row when you own runes. Frames and
   titles: `heroHtml` (Hunter card) and the Guild card (`publishCard`, add `frame` and `title` fields).
   Portal colour: `gateArch` reads `Gates.state.equipped.portal`.
5. **Friends build:** everything works; frames are drawn in CSS (no canon art needed).

## Tests (`gates.test.js`)

- Buy with too little gold → `reason: "gold"`, gold unchanged.
- Second key on the same game day → `reason: "limit"`.
- Monarch frame at Level 12 → `reason: "locked"`.
- Undo after buying → gold and inventory exactly as before.

## Done when

- Checks 11–15 pass with the tests.
- Browser: give yourself gold in the console (`Gates.state.gold = 500`), buy a key and a frame, see the
  frame on the Hunter card, undo a purchase.

## Don't

- Don't sell anything that changes XP, level, shadows, bosses or penalties.
- Don't add a currency other than gold.
