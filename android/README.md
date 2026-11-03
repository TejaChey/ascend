# Cheyme — Android overlay (personal build)

A small native shell that makes the System windows appear **over any app**, using the same HTML as `prototype/system-window/` (packaged as assets, so there's one UI for the web prototype and the phone).

## What it does

- **Watcher service** checks the foreground app every second (Usage Access).
- Opening **Instagram, YouTube or X** brings up the Drain gate over the app: hold **Enter** for 3 seconds to go in, or tap **Leave** to be sent home. Entering lasts until you switch away from that app.
- **Test buttons** fire a pop-up 5 seconds later, so you can switch to any app and watch it appear on top.
- Notifications float over the app without blurring it, and close on tap-outside or after a few seconds. Blocking windows (Drain gate, penalty) frost the app behind them on Android 12+.
- Sounds play through the page. Vibration goes through the native vibrator (`window.Android.vibrate`).
- Device-specific setup: battery and autostart screens for Xiaomi/Redmi/POCO, Oppo/Realme/OnePlus, Vivo/iQOO, Huawei/Honor, Samsung, with a fallback to app settings.

## Build

Needs a JDK 17 and the Android SDK. The easiest way is **Android Studio**: *Open* → this `android/` folder → let it sync → Run on your phone (USB debugging on).

From the command line, with the SDK installed:
```
cd android
gradle wrapper        # once, creates ./gradlew
./gradlew installDebug
```

## First run on the phone

Tap through steps 1–5 on the setup screen (overlay, usage access, notifications, battery, autostart), then **Start the System**. Open Instagram to see the gate, or use a test button and switch apps within 5 seconds.

## Files

| File | Role |
|---|---|
| `WatcherService.kt` | Foreground service, 1s foreground-app polling, Drain detection |
| `OverlayController.kt` | `TYPE_APPLICATION_OVERLAY` window hosting a transparent WebView + the JS bridge |
| `Drain.kt` | Drain app list (personal defaults; becomes Contract data later) |
| `Permissions.kt` | Permission checks and per-brand autostart/battery screens |
| `MainActivity.kt` | Setup and test screen, plus the full in-app System UI |
| `BootReceiver.kt` | Restarts the Watcher after reboot |
