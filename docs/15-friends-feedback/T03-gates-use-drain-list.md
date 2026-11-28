# T03: Gates seal your own Drain apps

**Model:** Sonnet. **Depends on:** T00 (the native seal fix must be committed).
**Touches:** `gates.js` (`DRAIN`), `index.html` (`dungeon:` window, `encounterHtml`, `encounter:` window, `briefHtml` text).

## Why

A Gate should seal *your* Drain apps (Settings → Drain apps, stored on the phone by `Drain.kt`).
In the JavaScript it is still a fixed list:

```js
const DRAIN = [ { app: "Instagram", ... }, { app: "YouTube", ... }, { app: "X", ... } ];
```

and the active Gate page has a hard-coded "Open Instagram" button. Since T00 the phone already seals
every Drain app during a Gate (`WatcherService.poll`, the `ledger.gate()` branch). The page still talks
as if only Instagram, YouTube and X exist.

## Steps

1. **One source of truth.** In `index.html` add a helper near `reportGate`:
   ```js
   /** Your Drain list: the phone's when there is one, the starting list in a browser. */
   function drainApps(){
     try { if (window.System?.drainList) { const d = JSON.parse(System.drainList());
       return [...d.apps, ...d.sites].map(x => x.label); } } catch {}
     return ["Instagram", "YouTube", "X"];
   }
   ```
2. **Monsters for any app.** In `gates.js`, turn `DRAIN` into a pool of guardians, not a list of apps:
   keep the three existing entries as named matches, and add `guardFor(label)`, which returns the named
   one when the label matches (case-insensitive, `"Instagram (web)"` matches Instagram) and otherwise picks
   from a pool by a stable hash of the label (same app, same monster, every time). Pool: reuse the
   `minion` / `feeds` pairs already in `CAST` (each boss has a `minion` and `lines.encounter`).
   Export `guardFor` on the `Gates` object. Remove direct uses of `DRAIN[0]`.
3. **Encounter text.** `encounterHtml()` and the `encounter:` window's `voice` use
   `Gates.guardFor(param("app") || drainApps()[0])`. The text keeps saying
   `[<app> is sealed inside this Gate. mm:ss remain.]`, now with the real label.
4. **The dungeon page.** Replace the hard-coded "Open Instagram" button with
   `["Sealed apps", () => show("sealed")]`: a new small window (`sealed:` in `V`, `hidden: true`) that
   lists `drainApps()` as rows with a lock glyph and one line: "Opening any of these shows the Gate's
   guardian until the timer ends." Its button: `["Back", () => show("dungeon")]`.
   Keep "Retreat" where it is.
5. **Brief and entered text.** Search `briefHtml` and the `entered:` window for "Drain apps are sealed".
   Change to name them when there are 3 or fewer (`Instagram, YouTube and X are sealed for 25 minutes.`),
   else `Your 7 Drain apps are sealed for 25 minutes.`
6. **Tests.** New `prototype/test/gates.test.js` using the same `vm` sandbox pattern as
   `schedules.test.js` (load `gates.js` with a fake `localStorage` and `window: {}`):
   - `guardFor("Instagram")` returns the Instagram guardian; `guardFor("instagram (web)")` too.
   - `guardFor("Reddit")` returns a guardian, and the same one on a second call.

## Done when

- Checks 11–15 pass, including the new tests.
- In a browser, an active Gate page shows "Sealed apps" (not "Open Instagram"), and the list shows the
  three starting apps.
- Phone (owner): add Reddit to Drain apps, start a Gate, close Ascend, open Reddit. The red encounter
  window names Reddit, shows a guardian and the time left. Logs show `show encounter {app=Reddit}`.

## Don't

- Don't touch `WatcherService.kt`; the seal itself already works since T00.
- Don't read the Drain list from `localStorage`; the phone owns it.
