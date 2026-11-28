# T10: Settings tab, Hunter dashboard, generative cards

**Model:** Sonnet. **Depends on:** T09.
**Load skills:** `system-window-ui`, `ux-motion`, `ui-principles`.
**Touches:** `index.html` (dock `class="nav"`, `PAGES`, `TAB`, `hunterPageHtml`, `bindHunterPage`,
`settingsHtml`), `ai.js` (one new call), `ManaLedger.kt` + `SystemBridge.kt` (Drain history), tests.

## Part A: Settings becomes its own tab

1. Add a sixth dock button `data-k="settings"` after Hunter, with a gear-hexagon icon in the same 24×24,
   1.6 px stroke style as the others, label "Settings".
2. `TAB` maps `settings`, `ailink`, `drainset` to `settings` (check which sub-pages Settings opens and map them).
3. Remove the Settings row from the Hunter page's "More" group (Codex stays).
4. Six tabs at 360 px wide: each tab ≥ 56 px, labels 11 px, no truncation. Check 360×800 and 412×915.

## Part B: a dashboard on the Hunter page

A "Dashboard" section after the Hunter card and before Stats. Four widgets, built from data the app
already has, each a card with a title, one big figure, and a small chart. Charts are inline SVG, one
accent per chart (unslop/dataviz rule), muted grid, tabular numbers.

| Widget | Figure | Chart | Data |
|--------|--------|-------|------|
| Daily Quest | `86%` cleared, last 30 days | 30 small squares, cleared/missed/Lantern | `Engine` day history (the streak card already reads it; reuse that function) |
| Stats this week | XP gained | 5 horizontal bars, one per stat, in its `STAT_RGB` colour | Engine events of the last 7 days |
| Drain time | `42 min/day`, last 14 days | 14 bars; today highlighted | **New:** `System.drainHistory(14)` → `[{day, minutes}]` |
| Gates | `5 h` focused this week | 8 weekly bars | `Gates.state.log` |

Drain history: check `ManaLedger.kt` for a per-day record of spent seconds (it has `record(day, ...)`).
If spent minutes per day aren't kept, add a 30-day rolling map in prefs (`drain.<day> = minutes`) written
where `spend()` runs. Browser fallback: an empty chart with "Shown on your phone".

Loading: the widgets render synchronously; no skeletons needed. Visual stability: fixed heights.

## Part C: generative cards ("System briefing")

At the top of the dashboard, a "System briefing" card: up to 3 short insights the System writes for
you, drawn by **fixed components** chosen by the model. The model never writes HTML.

1. **Input** (built in `index.html`, aggregated numbers only): 30-day clear rate, current streak,
   XP by stat this week vs last, average Drain minutes this week vs last, Gate minutes this week, level
   and XP to next. **Never** quest names, mood, Lantern data, food or medication (PRD invariant).
2. **Output contract** (validate strictly, drop anything else):
   ```json
   { "cards": [ { "kind": "insight" | "goal" | "warning",
                  "title": "≤ 40 chars", "body": "≤ 140 chars",
                  "metric": "clear" | "streak" | "stat" | "drain" | "gates" | null,
                  "action": "open_forge" | "open_gates" | "open_drain" | "none" } ] }
   ```
   At most 3 cards. Unknown `kind`/`metric`/`action` → drop the card. Strings over the limit → cut on a
   word boundary.
3. **Rendering:** `insight` = blue accent, `goal` = gold, `warning` = amber (never red). The metric
   picks a small sparkline from Part B's data. `action` becomes a button.
4. **When:** once per game day, cached in `localStorage` `cheyme.briefing.v1` with the day key. A
   refresh button, at most 3 a day. Uses the existing AI daily cap in `ai.js`.
5. **No AI key** or AI off or the call fails: a **rule-based** generator in `index.html` produces the
   same JSON from the same numbers (for example clear rate < 60% → a `goal` card "Clear 4 of the next 7
   days"). The UI is identical either way; a small "Written by the System" / "Written by Gemini" note.
6. **Tests** (`prototype/test/briefing.test.js`): the validator drops bad cards and cuts long strings;
   the rule-based generator returns valid JSON for an empty profile, a perfect one and a struggling one.

## Done when

- Checks 11–15 pass with the tests.
- Browser at 360 px: six tabs fit; Hunter page shows the briefing and four widgets; Settings opens from its tab.
- Phone (owner): Drain time widget shows real minutes.

## Don't

- Don't send any personal text to the AI. Numbers only.
- Don't let the model's text become HTML (always `esc()`).
