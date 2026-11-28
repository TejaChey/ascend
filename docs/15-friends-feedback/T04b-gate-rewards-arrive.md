# T04b: Gate rewards always arrive, and say what they are

**Model:** Sonnet. **Depends on:** T04.
**Touches:** `gates.js` (`finish` Mana table), `index.html` (`bank`, a new `settleGate`, the app's open /
resume paths, `briefHtml` loot line, `gclearHtml`, a new `gaway` window), `ManaLedger.kt` +
`SystemBridge.kt` (`earnRoom()`), tests.

## Why

A friend cleared Gates and didn't get the Mana the Gate promised. Three causes in today's code:

1. **The reward is only paid on the dungeon page.** `Gates.tick()` (which finishes a Gate and returns the
   loot) runs only inside the dungeon page's timer, and `bank(loot)` only after it. If the timer ends while
   the app is closed or you're on another page, the Gate stays "active" and nothing is paid until you
   happen to open that page again.
2. **Short Gates pay 0 Mana.** `finish()` pays `floor(minutes / 30) × 5`, so E (15 min) and D (25 min)
   always give 0, and C only 5.
3. **A silent cap.** The phone's `ManaLedger.earn()` allows extra Mana up to half the day's allowance
   (45 of 90), shared with every other source. Past it, the Gate pays 0 and nothing says why.

## Steps

1. **Settle on every open.** Add `settleGate()` in `index.html`: if `Gates.state.active` and its time box
   has ended (`Gates.remainingMs() <= 0`), run `Gates.tick()` (which finishes it), `bank()` the loot, and
   show a `gaway` window: `[The Gate closed while you were away.]` with the same loot block as `gclear`.
   Call it at start-up (after `seed()`), in `window.systemResume`, and in `showPage` before rendering.
   It must never double-pay: `finish()` already clears `st.active`, so a second call finds nothing.
2. **Every cleared Gate pays Mana.** Replace the 30-minute blocks with a table by rank:
   E 3 · D 5 · C 8 · B 10 · A 15 · S 20 (× `lootX`, × the Venom Fang bonus from T08 when that exists).
   Retreats keep paying Mana for completed trials only: `round(table × completion)`.
3. **Say the cap out loud.** New `ManaLedger.earnRoom(): Int` (= `allowance / 2 − earned`, not below 0),
   exposed as `System.earnRoom()`; browser fallback: unlimited.
   - Brief: `Loot on clear: Gold +15 · Mana +5 (you can earn 20 more today)`. When the room is 0:
     `Mana +0 today: you've reached today's extra Mana (resets at 04:00)`.
   - Clear screen: when `System.earn` paid less than promised, show `Mana +2 of 5 (today's extra Mana is full)`.
4. **Log it** (for the diagnostic log): `DebugLog` line from `SystemBridge.earn`: `earn asked=5 paid=2 room=0`.
5. **Tests** (`gates.test.js`): an E-rank clear pays 3 Mana; a Gate whose time ended while "closed" is
   settled once by `settleGate` and a second call pays nothing; a retreat at 50% completion pays half.
   Kotlin (`ManaLedgerTest`): `earnRoom` after earning 40 of 45 is 5; `earn(10)` then pays 5.

## Done when

- Checks 11–15 pass with the tests.
- Browser: enter an E Gate with the sandbox speed (`G.speed`), leave the dungeon page, wait past the
  timer, open the System page: the "closed while you were away" window shows +3 Mana.
- Phone (owner): clear a Gate, the Mana figure on the System page rises by what the clear screen says.

## Don't

- Don't raise the daily extra-Mana cap; only make it visible.
- Don't pay a Gate twice.
