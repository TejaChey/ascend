# T09: The Lantern, rebuilt

**Model:** Sonnet. **Depends on:** T08c. (D1: the owner's plan, below.)
**Load skills:** `system-window-ui`, `ux-motion`, `ui-principles`.
**Touches:** `index.html` (`#lanternBtn` click, `lanternHtml`, `lanternPageHtml`, `bindLantern`,
`lightLantern`, Lantern CSS), `ManaLedger.kt` (`lightLantern`), `SystemBridge.kt` (`lightLantern`,
new `lanternStatus`), `ManaLedgerTest.kt`.

## What the owner asked

1. "Put the Lantern out" goes **above**, not at the bottom.
2. The Lantern can be lit **no more than twice a month**.
3. Tapping "I'm not okay" must **not** light it straight away. It opens the Lantern page, where a **hold
   button** lights it.
4. A **real lantern** on that page: holding the button fires it up; putting it out blows the flame away.

## The one floor under the owner's plan

The limit is on **lighting** the Lantern (the pause on penalties, walls and pop-ups), exactly as the owner
asked. The "I'm not okay" chip, the page, Tele-MANAS 14416, 112, the breathing and the small steps are
**always** shown, every time, even after the limit: that page is the crisis path, so it never locks.

## Steps

1. **The limit lives on the phone.** `ManaLedger.lightLantern()` already keeps `lanternUses` (30-day
   rolling list). Change it to refuse when 2 uses are in the last 30 days: return a result object (or
   `-1`) without touching `lanternUntil`. Add `fun lanternStatus(): JSONObject` with `lit`, `until`,
   `usesIn30d`, `nextAllowedAt` (the oldest use + 30 days). Expose `lanternStatus()` on `SystemBridge`.
   The browser fallback `lanternLocal` gets the same limit in `localStorage`.
   Unit tests in `ManaLedgerTest.kt`: 2 lights allowed, the 3rd refused, allowed again 30 days after the first.
2. **The chip opens, doesn't light.** `#lanternBtn` click → `show("lantern")` only. `lightLantern()` is
   called only by the hold button.
3. **The page, top to bottom** (`lanternPageHtml`):
   - The lantern itself (see 4), centred, about 160 px tall.
   - Under it, one line of state: "The Lantern is out" / "The Lantern is lit until Fri 18:00".
   - **Not lit, allowed:** a hold button "Hold to light the Lantern" (1.2 s, `holdButton`), and under it
     "Pauses penalties, walls and pop-ups for up to 3 days. You can light it twice in 30 days."
   - **Not lit, limit reached:** the button is replaced by a calm line: "The Lantern can be lit twice in
     30 days. It can be lit again on 12 Dec. Everything below is still here for you." No red, no warning style.
   - **Lit:** "Put the Lantern out" sits **here**, under the state line and above everything else, as a
     plain secondary button with "When you're ready. The System will wait." under it.
   - Then, unchanged: Talk to someone, Breathe, small steps, and the counsellor note.
4. **The lantern (inline SVG, no images).** A hanging lantern: a ring and handle, a cap, four glass panes
   with a metal frame, a base. Inside, a flame made of 3 layered paths (outer orange, mid gold, white core)
   plus a radial glow behind the glass.
   - **Out:** glass dark, no flame, a faint wick.
   - **Holding:** the button fills; the wick glows brighter with the hold progress (anticipation, ux-motion #2).
   - **Lighting** (hold complete): the flame grows from the wick, `scale(0.2 → 1.08 → 1)` in 420 ms
     ease-out with a small overshoot, the glow fades in over 600 ms, the panes warm to amber. Peak-end
     moment (ux-motion #19), so it can be a little longer.
   - **Lit idle:** a gentle flicker: the flame's `scaleY` between 0.96 and 1.04 and `skewX` ±2°, random
     intervals 180–420 ms, `transform` only. Pause it when the page isn't visible.
   - **Blowing out:** the flame leans sideways (`skewX` to 18°, 120 ms), shrinks to 0 (200 ms ease-in), a
     grey smoke wisp (a path with `stroke-dashoffset`) rises and fades over 900 ms, the glow fades in
     250 ms. Closing is faster than opening (ux-motion #18).
   - `prefers-reduced-motion`: no flicker, no smoke; states switch with a 150 ms fade.
5. **Over other apps** (`lanternHtml`, the overlay window): no lantern art and no light button there.
   Show the support content and "Open Ascend to light the Lantern" (opens the app on the Lantern page).
6. Keep `lanternUses` messaging: at 2 uses in 30 days, show the existing counsellor line.

## Done when

- Checks 11–15 pass, plus the new `ManaLedgerTest` cases.
- Browser: chip opens the page unlit; hold lights it with the animation; "Put the Lantern out" is at the
  top and blows it out; a third light in 30 days shows the calm limit line, and helplines and breathing
  still work.
- Phone (owner): the same, and Drain walls pause only while lit.

## Don't

- Don't hide, disable or delay the "I'm not okay" chip, the helplines or breathing, ever.
- Don't use warning colours or wording for the limit.
