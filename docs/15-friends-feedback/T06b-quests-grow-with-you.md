# T06b: Daily Quests grow with you

**Model:** Sonnet. **Depends on:** T06.
**Touches:** `engine.js` (new weekly review, `base` on measurements, `update` keeps it right),
`index.html` (one review window, a badge on the Today card, Forge edit fields, a Settings switch),
`prototype/test/engine-scaling.test.js`.

## Why

A Daily Quest's target never changes unless you edit it, so 30 push-ups stays 30 push-ups forever. The
owner wants the Daily Quests themselves to get harder as you get stronger. Gates (T04) read the current
target ×3, so they grow with it automatically.

## The rules (implement exactly these)

1. **Which quests grow.** `count`, `duration`, `quantity`: the target goes **up**. `atMost` (limits, like
   "Instagram ≤ 30 min"): the target goes **down**. `checklist`: each item grows like a count.
   `boolean` and `repeat`-schedule quests: never change.
2. **The weekly review** runs once per game week, at the first app open after Monday 04:00
   (`Engine.weeklyReview(today, level)`; store the last review week in state). For each quest that grows,
   look at its **due days in the last 7 days**, leaving out: its first week (trial), Lantern days, and
   days played at "reduced" or "minimum" Condition.
   - **Grow:** hit (credit ≥ 1) on at least 6 of the counted days, and at least 4 counted days exist →
     raise by its `step` (no step: 10% of the target, rounded to a whole number, at least 1).
   - **Ease back:** hit on 3 or fewer of at least 4 counted days → lower by one step, never below `base`.
   - Anything else: no change.
3. **A ceiling tied to level.** A quest's target can't go past
   `base × min(3, 1 + 0.05 × (level − levelAtBase))`. So 30 push-ups set at Level 2 can reach 45 by
   Level 12 and at most 90 ever. `atMost` floor: never below 50% of `base`.
4. **`base`.** When a quest is created, `measurement.base = target` and `measurement.levelAtBase = level`.
   When the player edits the target in the Forge (`Engine.update`), both reset to the new values.
   Old quests without `base` get it set to their current target on the first review (migration).
5. **The player decides.** The review produces proposals; the app shows them in one System window on the
   next open: `[The System has measured your growth.]` and a row per quest, `Push-ups  30 → 35`, each with
   a switch (on by default), and buttons `Accept` / `Not this week`. "Not this week" keeps every target
   for 7 days. Easing back is applied without asking (it's kind) and listed in the same window.
6. **A quest can be locked.** A "Keep this target" switch in the Forge edit form (`measurement.locked`).
   Locked quests are skipped. Settings → Quests: "Quests grow with me" (default on) turns the whole review off.
7. **Nothing else moves.** The XP pot, weights, difficulty labels and the level curve stay as they are
   (PRD: the fixed daily pot). Logged history is never rewritten; a raise applies from the next day.
8. **Record it.** `t.scaleLog = [{ day, from, to, why: "grow" | "ease" | "edit" }]`, last 20.

## Screen

- Today card: for 7 days after a change, a small chip under the progress: `↑ from 30` or `↓ from 35`.
- Forge edit: shows `Started at 30 · now 35 · can reach 45 at your level` and the lock switch.
- The review window uses the System window style (T12 restyles it later; no special styling here).

## Tests (`prototype/test/engine-scaling.test.js`, same sandbox as `schedules.test.js`)

- 7 perfect days → +step. 5 of 7 → unchanged. 2 of 7 → −step, never below base.
- A quest in its trial week → unchanged.
- Reduced-Condition and Lantern days are left out of the count.
- The ceiling: base 30 set at Level 2. Still at Level 2, perfect weeks keep it at 30. At Level 6 it can
  reach 36; at Level 12, 45; it never passes 90.
- `atMost` 30: 7 perfect days → 25 (step 5); never below 15.
- Locked quest and the Settings switch → no proposals.
- Editing the target resets `base` and `levelAtBase`.
- An old quest without `base` migrates without throwing.

## Done when

- Checks 11–15 pass with the new tests, and T06's `pacing.test.js` still passes.
- Browser: set the clock forward a week in the sandbox helper (or call `Engine.weeklyReview` in the
  console with a test day) and see the review window; accept, and the Today card shows `↑ from 30`.

## Don't

- Don't raise a target without the player's Accept (easing back is the only automatic change).
- Don't change XP, the pot or the level curve.
