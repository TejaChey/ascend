# T06: Progression: levels gate the cards

**Model:** Sonnet. **Depends on:** T05.
**Touches:** `gates.js` (`RANKS`, `CAST` unlocks, `nextBoss`, shadow `earned`), `index.html` (Gates page
locks, Codex locks, Hunter cards), `engine.js` (one new function, `awardBonus`, rule 5), tests.

## Why

Your friend had every card and shadow in 2 days while still Level 3. Gates and levels are two separate
tracks: the level only grows from Daily Quests (about 150 XP a day), while the bosses fell to raw minutes
(Raikan 75, Cerberus 150, Igris 240, Baruka 300: under 13 hours of "focus"), and every rank from E to S
was open on day one. T04 and T05 already make Gates real work. This task ties the cards to the level.

## Rules

1. **Ranks unlock by level.** E 1 · D 3 · C 6 · B 10 · A 15 · S 20. Locked ranks show in the picker
   dimmed with `Lv 10`. `Gates.rankOpen(rank, level)`.
2. **Bosses unlock by level.** Raikan 1 · Cerberus 4 · Kasaka 6 · Igris 8 · Baruka **13** (tuned from 11, see below) · Kargalgan 14 ·
   Vulcan 17 · Baran 22. `nextBoss(level)` skips bosses above your level and the Gates page says
   `Next boss: Igris, at Level 8`. A Gate entered while no boss is open still deals no damage but gives
   Mana, gold and trials (it's still worth doing).
3. **Shadows need a level as well as their condition.** Soldier 2 · Soldier Ant 4 · Knight 5 ·
   High Orc 8 · Igris (shadow) 8 · Iron 10 · Tank 11 · Tusk 14 · Kaisel 25 · Beru (Raid) unchanged.
   Add `level` to each shadow in `CAST`; `earned(s, level)` checks both.
4. **A boss loses at most 25% of its HP per game day** (`st.dayDamage[today()][bossId]`).
5. **Gates give XP too**, so levels and cards move together: a cleared Gate gives
   `round(10 × rankIndex)` XP (E 10 … S 60) through a new `Engine.awardBonus(xp, "gate")`, which goes into
   the total like the clear bonus does (no stat points from it). Retreats give no XP.
6. **Never take anything back** (PRD invariant). A player who already has cards keeps them. New rules
   apply to what is earned from now on. `defeated`, `damage` and claimed shadows are untouched by this
   migration.

## The pacing target (this is the acceptance test)

Write `prototype/test/pacing.test.js`. It simulates a **perfect player**: every Daily objective done
every day, 3 Gates a day, all trials completed, the highest rank their level allows. It runs day by day
with the real `engine.js` and `gates.js` (fake clock: advance `Date.now` in the sandbox). Assert:

| Day | Must be true |
|-----|--------------|
| 2 | Level ≤ 4. At most 2 shadows. Cerberus not defeated. |
| 7 | Raikan defeated. Igris not defeated. |
| 30 | Not all shadows. Baruka not defeated. |
| 70 | Igris and Baruka defeated; Tank and Knight earned. |

Tune only the numbers in rules 1–5 (levels, the 25% cap, the Gate XP) until the test passes. Write the
final numbers into this file's tables in your commit, so the plan and the code agree.

## Final numbers (as built, after tuning)

The pacing test passed with the brief's numbers except one: at Level 11, Baruka fell on day 28, before the
day-30 check. Level 12 passed with two days to spare; Level 13 passed with Baruka opening on day 36, so it's the
one kept. Everything else is as written above.

| Rule | Number | Where |
|------|--------|-------|
| 1 · rank levels | E 1 · D 3 · C 6 · B 10 · A 15 · S 20 | `gates.js` `RANKS[r].level` |
| 2 · boss levels | Raikan 1 · Cerberus 4 · Kasaka 6 · Igris 8 · Baruka 13 · Kargalgan 14 · Vulcan 17 · Baran 22 | `gates.js` `CAST` (`level`) |
| 3 · shadow levels | Soldier 2 · Soldier Ant 4 · Knight 5 · High Orc 8 · Igris 8 · Iron 10 · Tank 11 · Tusk 14 · Kaisel 25 · Beru none | `gates.js` `CAST` (`level`) |
| 4 · daily boss cap | 25% of max HP per game day (`DAY_CAP`), per boss | `gates.js` `dayCap`, `st.dayDamage` |
| 5 · Gate XP | 10 × rank place: E 10 · D 20 · C 30 · B 40 · A 50 · S 60 (`GATE_XP`), clears only | `gates.js` `finish`, `engine.js` `awardBonus` |
| 6 · no take-backs | shadows earned are kept in `st.cards`; an old save earns every shadow whose condition it already met | `gates.js` `shadowEarned`, `load` |

Pacing (`pacing.test.js`, perfect player, 1 Nov 2026 start): day 2 Lv 4, 2 shadows; day 5 Raikan down;
day 9 Cerberus down; day 15 Igris down; day 30 Lv 12, 5 shadows, Baruka not open yet (Level 13 comes on day 36); day 40 Baruka down,
6 shadows; day 70 Lv 17, Igris, Baruka, Tank and Knight all earned.

## Screen

- Brief rank picker: locked ranks dimmed with their level.
- Gates page boss block: `Next boss at Level N` when the next one is locked.
- Codex and the Hunter Army/Boss carousels: a locked card says `Level N` plus its condition.

## Done when

- Checks 11–15 pass, including `pacing.test.js`.
- Browser: a fresh profile sees only E-rank, Raikan as the boss, and locked shadows with levels.

## Don't

- Don't change the level curve (`RULES.level`) or the Daily XP pot.
- Don't remove anything a player already earned.
