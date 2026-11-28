# T05: Gates can't be farmed asleep

**Model:** Sonnet. **Depends on:** T04.
**Touches:** `gates.js`, `index.html` (`gatesHtml`, `briefHtml`, Settings), tests.

## Why

Your friend cleared Gates by starting them and sleeping. T04 already makes clearing need real work.
This task closes the rest: when Gates can open, how many per day, and the timer-only fallback trial.
"Gates we can set time zone to it" = a **Gate hours** window that you set.

## Rules

1. **Gate hours.** A setting, stored in `Gates.state.hours = { from: "06:00", to: "23:00" }`.
   Default: the start and end of the Sleep Seal's opposite (06:00–23:00). Instant and Red Gates can
   only be **entered** inside Gate hours. A Gate already running when Gate hours end keeps going until
   its timer ends (no cut-off mid-session). Times are local phone time; the game day still runs
   04:00 → 04:00 (`today()` in `gates.js`), don't change that.
2. **Daily cap.** At most **3 Gates entered per game day** (`st.entered[today()]`). A Dungeon Key
   (T07) adds one, at most one key per day. The cap counts entries, not clears, so retreating and
   re-entering doesn't reset it.
3. **The focus fallback trial** (T04 rule 4, the only timer-only trial) needs **check-ins**: every 20
   minutes the dungeon page shows "Still here?" with a hold button (1 s, `holdButton`). On the phone
   the watcher posts the same as a quiet notification. A missed check-in (not answered within 5 min)
   voids that 20-minute block's damage. Store `st.active.checkins = [{ due, done }]`.
4. **The Sleep Seal** (`TYPES.sched`) is unchanged: it locks Drain apps overnight and never deals
   damage or gives loot. Say so on its card: "Rest. No loot, no damage."

## Screen

- `gatesHtml`: under the featured Gate, a small line: `2 of 3 Gates left today · Gate hours 06:00–23:00`.
  Outside Gate hours the Enter button is disabled and says `Opens at 06:00`.
- Settings → "Gates": a row "Gate hours" with two time inputs (reuse the arrival time input style).
  Changing them takes effect **tomorrow** (same 72-hour-style ratchet spirit: no loosening on the spot).
  Show "Changes apply from tomorrow."

## Tests (add to `prototype/test/gates.test.js`)

- Enter at 02:30 with hours 06:00–23:00 → refused with reason `hours`.
- Fourth entry in a game day → refused with reason `cap`; with a key → allowed once.
- Focus trial with a missed check-in → that block's damage is 0.
- A Gate entered at 22:50 with 25 min still finishes normally at 23:15.

## Done when

- Checks 11–15 pass with the new tests.
- Browser: set your clock-independent test by calling `Gates.canEnter(date)` in the console with a
  02:00 date → `{ ok:false, reason:"hours" }`.
- Phone (owner): at night the Gates page shows the closed state; in the day, the fourth Gate is refused.

## Don't

- Don't change the Sleep Seal's overnight lock.
- Don't apply Gate hours to Penalty Zone, Demon Castle or Raids.
