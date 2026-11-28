# T04: Gate trials: your Daily Quests, tripled

**Model:** Sonnet. **Depends on:** T03.
**Touches:** `gates.js` (`enter`, `tick`, `finish`, new trial functions), `index.html` (`dungeon:` window,
`dungeonHtml`, `bindDungeon`, `briefHtml`, `gclearHtml`), new tests.

## Why

Today a Gate is only a timer: every minute you stay out of Drain apps is one point of boss damage
(`tick()`), so a phone left on the nightstand clears Gates. Your friend found the Gate tasks "too
simple, the same as the Daily Quests". The fix: a Gate is real work. It takes your Daily Quests and
asks for three times as much, inside the Gate's time box.

## The rules (implement exactly these)

1. **Trials are built when the Gate opens** (`Gates.enter`). Source: `Engine.todaysObjectives()`, skipping
   quests that are locked right now (`isLockedNow` in `index.html`; pass the list in from the page, since
   `gates.js` can't see the page). `enter(type, rank, speed, sources)` gains a 4th argument: an array of
   `{ id, name, type, target, unit, step, items }`.
2. **Tripling.**
   - `count`, `duration`, `quantity`: trial target = `ceil(target × 3)`. Step stays the quest's `step`.
   - `checklist`: every item's target × 3.
   - `boolean` (done / not done): can't be tripled. Skip it.
   - `repeat` schedule quests: skip (they're reminders, not effort).
3. **How many trials** by rank: E 1, D 1, C 2, B 2, A 3, S 3. Pick the quests with the highest
   `effortMinutes` first; ties by name. If fewer quests qualify than the rank wants, use what there is.
4. **No quests qualify** (for example all are booleans): one fallback trial,
   `{ kind: "focus", name: "Hold the Gate", target: rank minutes }`, which still uses the old timer rule,
   and its damage is halved. Show a line: "Forge a counted quest to fight here at full strength."
5. **Logging a trial** (`Gates.logTrial(i, value)`): store progress on `st.active.trials[i].value`.
   The page also logs the same amount into the Daily Quest with `Engine.log(id, ...)`, so doing 90
   push-ups in a Gate also completes today's 30. Use the engine's normal `log` (it caps over-achievement itself).
6. **Clearing.** The Gate clears the moment every trial reaches its target, as long as the time box has
   not run out. If the timer runs out first, the Gate ends **unfinished**: no gold, and it counts as a
   retreat (not a fail screen, no penalty, PRD invariant).
7. **Damage replaces minutes.** Delete the per-minute credit in `tick()` (keep `tick()` for the timer and the
   auto-finish). In `finish()`: `damage = round(RANKS[rank].min × completion × lootX)`, where
   `completion` = average of `min(1, value / target)` over trials. Keep `woundCap` (metric bosses still
   stop at half HP). Mana and gold rules in `finish()` stay as they are, except gold needs `cleared`.
8. **Save shape.** `st.active.trials = [{ id, name, unit, type, target, step, value, items? }]`. Old saves
   with an active Gate and no `trials` must not crash: treat them as a single focus trial.

## The screen

- **Brief** (`briefHtml`): under the rank picker, a "Trials" preview that lists what this rank would ask,
  for example `Push-ups · 90 reps`, `Reading · 60 pages`. It updates when the rank changes.
- **Dungeon** (`dungeonHtml`): one row per trial with name, `value / target unit`, a thin progress bar, and
  `−`, `+` and `Done` controls. Copy the behaviour (not the code) of `questRowHtml` / `bindQuestRows`:
  update rows in place, never `rerender()` the whole window mid-tap, 48 px touch targets.
  `Done` sets the trial to its target. Above the rows, the timer and boss HP stay as they are.
- **Gate clear** (`gclearHtml`): add a "Trials" block: each trial with its final count and a tick.

## Tests (`prototype/test/gates.test.js`, sandbox with `gates.js` and `engine.js`)

- Push-ups 30 reps (count) → D-rank Gate has 1 trial with target 90.
- A boolean-only day → one focus trial, damage halved.
- Checklist with items 10 and 20 → trial items 30 and 60.
- All trials done before time → `cleared: true`, gold > 0. Timer out at 50% → `cleared: false`, gold 0,
  `retreats` +1, damage ≈ half the rank minutes.
- An old save `{ active: { type:"instant", rank:"D", start, min:25, ... } }` without trials loads and
  finishes without throwing.

## Done when

- Checks 11–15 pass, with the tests above.
- Browser: open Gates, pick D, the brief lists the trials; enter, log trials with `+`, the boss HP drops
  only when you finish, the clear screen lists the trials.

## Don't

- Don't change the Daily Quest engine's rules (`engine.js`) beyond calling `Engine.log`.
- Don't let a trial's `Done` write anything other than its target.
