package app.cheyme.system

import android.Manifest
import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.webkit.JavascriptInterface
import org.json.JSONObject

/**
 * What the in-app System (first-run setup, Settings) can ask of the phone, as window.Setup.*.
 * Only added to the full-app WebView, which has an Activity to open settings screens from.
 */
class SetupBridge(private val activity: Activity, private val openDev: () -> Unit) {

    /** Which permissions are granted, as JSON, plus the brand (for the autostart step). */
    @JavascriptInterface fun status(): String = JSONObject()
        .put("overlay", Permissions.overlay(activity))
        .put("usage", Permissions.usage(activity))
        .put("battery", Permissions.battery(activity))
        .put("notifications", Build.VERSION.SDK_INT < 33 ||
            activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
        .put("accessibility", Permissions.accessibility())
        .put("accessibilityPaused", SystemAccessibility.pausedForPayment(activity))
        .put("autostart", Permissions.oemAutostartIntents(activity).any { it.resolveActivity(activity.packageManager) != null })
        .put("running", WatcherService.instance != null)
        .put("brand", Build.MANUFACTURER)
        .put("debug", activity.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        .toString()

    /** Open the screen where [kind] is granted: overlay, usage, battery, notifications, autostart, accessibility, shortcut. */
    @JavascriptInterface fun open(kind: String) = activity.runOnUiThread {
        runCatching {
            when (kind) {
                "overlay" -> activity.startActivity(Permissions.overlayIntent(activity))
                "usage" -> activity.startActivity(Permissions.usageIntent())
                "battery" -> activity.startActivity(Permissions.batteryIntent(activity))
                "notifications" -> if (Build.VERSION.SDK_INT >= 33) activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
                "autostart" -> Permissions.oemAutostartIntents(activity).firstOrNull { it.resolveActivity(activity.packageManager) != null }
                    ?.let { activity.startActivity(it) }
                "accessibility" -> activity.startActivity(Permissions.accessibilityIntent())
                "shortcut" -> activity.startActivity(Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS")
                    .putExtra(Intent.EXTRA_COMPONENT_NAME, ComponentName(activity, SystemAccessibility::class.java).flattenToString()))
            }
        }
    }

    /** Start the Watcher (the part that sees your apps and shows windows over them). */
    @JavascriptInterface fun start() = WatcherService.start(activity)

    /** Developer tools (debug builds): the plain setup and test screen. */
    @JavascriptInterface fun dev() = activity.runOnUiThread { openDev() }

    /** Fire a test window over whatever app you switch to in the next 5 seconds. */
    @JavascriptInterface fun test(variant: String) = WatcherService.test(activity, variant)
}
