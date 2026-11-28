# T02: The System survives the night

**Model:** Sonnet. **Depends on:** T00. **Parallel OK** with T01.
**Touches:** `WatcherService.kt`, a new `WatchdogReceiver.kt`, `BootReceiver.kt`, `AndroidManifest.xml`,
`Permissions.kt`, and the first-run / Setup permission list in `index.html` (`SETUP_STEPS`, `frPerms`).

## Why

By morning the watcher is gone: no pop-ups, no companion, until the app is opened again. The service
already returns `START_STICKY` and runs in the foreground (`specialUse`). What's missing:

- Nothing restarts it when the phone's battery manager kills it overnight (Doze, OEM "smart"
  battery). `START_STICKY` alone is often ignored by Vivo/iQOO, Xiaomi, Oppo and Samsung.
- Nothing restarts it when the user swipes the app away (`onTaskRemoved`).
- "Battery: unrestricted" and the OEM autostart switch are not required steps in setup, so friends skip them.

## Steps

1. **Watchdog alarm.** New `WatchdogReceiver.kt` (a `BroadcastReceiver`). Its `onReceive`: if
   `Permissions.ready(ctx)` and `WatcherService.instance == null`, call `WatcherService.start(ctx)` and
   `DebugLog.add(ctx, "Cheyme", "watchdog restarted the watcher")`. Then reschedule itself.
   Schedule with `AlarmManager.setAndAllowWhileIdle(ELAPSED_REALTIME_WAKEUP, now + 15 min, pendingIntent)`
   (inexact is fine and needs no exact-alarm permission; Doze allows one per ~9 min per app).
   Register it in the manifest, `android:exported="false"`.
2. Schedule the watchdog from: `WatcherService.onCreate`, `BootReceiver.onReceive`, and `MainActivity.onCreate`.
   Use `PendingIntent.FLAG_UPDATE_CURRENT or FLAG_IMMUTABLE` so it's one alarm, not many.
3. **Swipe-away.** Override `onTaskRemoved(rootIntent)` in `WatcherService`: schedule the watchdog for
   now + 5 s, and log `"task removed: restart scheduled"`.
4. **Log the gap.** In `WatcherService.onCreate`, read the last heartbeat time (write
   `System.currentTimeMillis()` to prefs `watcher.lastBeat` once a minute from the tick). If the gap is
   over 10 minutes, `DebugLog.add(this, "Cheyme", "watcher was down for N min")`. The diagnostic log
   (from T00) then shows the owner exactly when phones killed it.
5. **Setup asks for the two switches that matter.**
   - "Battery: unrestricted" becomes a required step (it is in `SETUP_STEPS` already; check its `need`
     flag and `setupReady()`). Use the existing `Permissions.batteryIntent`.
   - Add an "Autostart" step only when `Permissions.oemAutostartIntents(ctx)` finds a matching screen
     (Vivo/iQOO, Xiaomi, Oppo, Realme, Huawei). It can't be checked, so it's "Done" once tapped.
     Text: "Let Ascend start on its own. Your phone stops apps overnight unless this is on."
   - Bridge: `SetupBridge.status()` gains `battery` (already there? check) and `autostartScreen: Boolean`.
6. Don't change what the watcher does, only how it stays alive.

## Done when

- Checks 11–14 pass.
- Kill test on the phone, logs only:
  ```
  adb -s 10BEAL0LZT002CP shell am kill app.cheyme.system
  ```
  then wait 16 minutes (or `adb shell cmd alarm` to inspect) and the log shows
  `watchdog restarted the watcher`.
- Doze test: `adb shell dumpsys deviceidle force-idle`, wait, `adb shell dumpsys deviceidle unforce`;
  the watcher is still running or the watchdog restarts it, and the log shows the down-gap line.
- Swipe the app away from recents: within a minute the log shows the restart.

## Don't

- Don't request `SCHEDULE_EXACT_ALARM` behaviour (exact alarms are restricted on Android 14+).
- Don't start the service from the watchdog when `Permissions.ready` is false.
- Don't flip any phone setting from adb (owner rule).
