# T08: Items: tools and potions that mean something

**Model:** Sonnet. **Depends on:** T07. (D2: the item art ships in both builds.)
**Touches:** `gates.js` (item catalog, inventory, effects), `engine.js` (one hook for streak shields),
`index.html` (Inventory section, item info sheets, item drops on the Gate clear screen),
`canon/skin.js` (item art ids, personal build only), tests.

## Why

Your friend wants the wiki's tools and potions. They must be **hard to get** and **mean something when used**.

## Ground rules (every item obeys these)

- An item never gives XP, levels, shadows or boss kills, and never cancels a Penalty Quest (PRD invariants).
- Every item ties to something real you did to earn it, and does something real for your habits when used.
- Each item has a hold limit and a use limit, written on its info sheet.
- Items can't be bought with gold, except the two T07 Shop goods (Key, Rune Stone).

## The catalog (implement exactly these 8)

| id | Name | Kind | How you earn it | What it does | Limits |
|----|------|------|-----------------|--------------|--------|
| `potion-heal` | Healing Potion | potion | Clear 5 Gates in a row with every trial done (no retreats between) | Shields your streak for one missed day: used the morning after a miss, that day counts as "kept" for the streak only (no XP, Penalty Quest still due) | hold 2; 1 use per 14 days |
| `elixir` | Elixir of Life | potion | A 30-day streak | A sick day: today's Daily drops to the "reduced" Condition pot (existing `RULES.pot.reduced`) with no penalty for the lower pot | hold 1; 1 use per 30 days |
| `box` | Random Box | box | Every 7th cleared Daily Quest day | Opens into one of: 40–120 gold (60%), a Rune Stone (30%), a Healing Potion (10%, respects its hold limit, else gold) | open any time |
| `rune` | Rune Stone | tool | Any boss defeat drops one; Shop | Swap one Gate trial before entering (T07) | hold 5 |
| `key` | Dungeon Key | tool | Defeating Cerberus gives 2; Shop | One extra Gate today (T05) | 1 per day |
| `knight-killer` | Knight Killer | weapon | Defeat Igris | Equipped: +10% Gate damage | 1 weapon slot |
| `venom-fang` | Kasaka's Venom Fang | weapon | Defeat Kasaka (the impulse-spending boss) | Equipped: +25% Mana from Gates | 1 weapon slot |
| `orb-avarice` | Orb of Avarice | relic | Defeat Vulcan (the endless-feed boss) | Used: the next 3 cleared Gates give double gold | hold 1; 1 use per 30 days |

## Steps

1. **Catalog.** `gates.js`: `const ITEMS = [...]` with `id, name, kind, glyph, earn (text), does (text), limits`.
   Inventory lives in `st.inv` from T07 (counts) plus `st.equipped.weapon` and `st.itemLog` (uses with dates).
2. **Earning.** In `finish()` and the Daily clear path, check the earn conditions and push drops into
   `loot.items`. The Gate clear screen (`gclearHtml`) shows each new item with its art (or glyph) and a
   one-line "what it does". The Daily clear path lives in `index.html` (`react` on `daily-clear`); add a
   `Gates.onDailyClear(dayKey, streak)` call there.
3. **Using.** `Gates.useItem(id, ctx)` returns `{ ok, reason }` and enforces every limit. Effects:
   - Healing Potion: write the shield to `engine.js` with one new function `Engine.shieldStreak(dayKey)`
     that the streak calculation treats as kept. Nothing else in the engine changes.
   - Elixir: `Engine.setCondition("reduced", today)` if it exists; if not, add the smallest possible
     hook and note it in the report.
   - Weapons: equip/unequip in the Inventory; `finish()` reads the bonus.
4. **Inventory screen.** A section on the Hunter page ("Inventory", under the Army) as a grid of item
   tiles (3.5 tiles visible per row, ui-principles #12). Tap a tile → an info sheet (reuse `infoSheet`
   from the info-card work: art, kind chip, "How you earn it", "What it does", "Limits", count).
   Use / Equip buttons are hold buttons (800 ms). Locked items show as silhouettes with their earn text.
5. **Art (both builds).** `canon/art/items/<id>.webp`, listed in `canon/skin.js` under
   `window.SKIN_ITEMS`. **Ask the owner before downloading** any image. Use the item's main image
   from solo-leveling.fandom.com, crop square, 256×256, webp. When `SKIN_ITEMS` is missing (a build made
   without `canon/`) or an image fails to load, draw the item as an inline SVG glyph (flask, bottle, box,
   rune, key, dagger, fang, orb), same 1.5 px line style as the companion icons.
6. **Tests** (`gates.test.js`): each earn condition triggers once; each limit refuses with the right
   reason; the potion shield keeps the streak but gives 0 XP; double gold lasts exactly 3 clears.

## Done when

- Checks 11–15 pass with the tests.
- Both flavors build and both show the item art; with `canon/skin.js` renamed away, the browser shows glyphs.
- Browser: give yourself items in the console, equip Knight Killer, clear a Gate, the clear screen shows
  the bonus damage.

## Don't

- Don't reference `canon/art/items/...` anywhere except `canon/skin.js`.
- Don't let any item touch XP, levels, shadows or Penalty Quests.
