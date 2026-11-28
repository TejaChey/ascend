package app.cheyme.system

import android.Manifest
import android.app.Activity
import android.content.ComponentName
import android.content.Context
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
class SetupBridge(private val activity: Activity) {

    companion object {
        /** Request code for the "Save to" screen of an export; MainActivity.onActivityResult writes the file. */
        const val REQ_SAVE_BACKUP = 41
        /** The backup JSON waiting for the "Save to" screen to return a location. */
        @Volatile var pendingBackup: String? = null
    }

    /** Which permissions are granted, as JSON, plus the brand (for the autostart step). */
    @JavascriptInterface fun status(): String = JSONObject()
        .put("overlay", Permissions.overlay(activity))
        .put("usage", Permissions.usage(activity))
        .put("battery", Permissions.battery(activity))
        .put("notifications", Build.VERSION.SDK_INT < 33 ||
            activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
        .put("accessibility", Permissions.accessibility())
        .put("accessibilityPaused", SystemAccessibility.pausedForPayment(activity))
        .put("autostartScreen", Permissions.oemAutostartScreens().any { it.resolveActivity(activity.packageManager) != null })
        .put("autostartTapped", activity.getSharedPreferences("setup", Context.MODE_PRIVATE).getBoolean("autostartTapped", false))
        .put("running", WatcherService.instance != null)
        .put("brand", Build.MANUFACTURER)
        .put("debug", activity.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        .toString()

    /**
     * Open the screen where [kind] is granted. Each kind tries its screens in order; the app's own settings page is the
     * last resort, so a tap always lands somewhere that grants the permission.
     */
    @JavascriptInterface fun open(kind: String) = activity.runOnUiThread {
        when (kind) {
            "overlay" -> openFirst(Permissions.overlayCandidates(activity))
            "usage" -> openFirst(Permissions.usageCandidates())
            "battery" -> openFirst(Permissions.batteryCandidates(activity))
            "notifications" -> if (Build.VERSION.SDK_INT >= 33) activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
                else openFirst(Permissions.notificationCandidates(activity))
            "autostart" -> {
                // The phone can't tell us whether autostart is on, so the step is "Done" once the owner has tapped it.
                activity.getSharedPreferences("setup", Context.MODE_PRIVATE).edit().putBoolean("autostartTapped", true).apply()
                openFirst(Permissions.oemAutostartIntents(activity))
            }
            "accessibility" -> openFirst(Permissions.accessibilityCandidates())
            "shortcut" -> openFirst(Permissions.accessibilityDetailsCandidates(activity))
        }
    }

    /** Starts the first screen that opens on this phone. A screen the phone doesn't have throws, and the next is tried. */
    private fun openFirst(screens: List<Intent>) {
        for (screen in screens) {
            if (runCatching { activity.startActivity(screen) }.isSuccess) return
        }
        activity.startActivity(Permissions.appDetailsIntent(activity))
    }

    /** Start the Watcher (the part that sees your apps and shows windows over them). */
    @JavascriptInterface fun start() = WatcherService.start(activity)

    /** Export: the page hands over the backup JSON; the system "Save to" screen lets the user pick where. */
    @JavascriptInterface fun saveBackup(json: String, fileName: String) = activity.runOnUiThread {
        pendingBackup = json
        activity.startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, fileName), REQ_SAVE_BACKUP)
    }

    /** Share a diagnostic report (the app and phone, the permissions, the debug log) through the share sheet. */
    @JavascriptInterface fun shareLog() = activity.runOnUiThread {
        val pi = runCatching { activity.packageManager.getPackageInfo(activity.packageName, 0) }.getOrNull()
        val text = buildString {
            appendLine("Ascend diagnostics")
            appendLine("App ${pi?.versionName ?: "?"} (code ${pi?.longVersionCode ?: "?"})")
            appendLine("Phone ${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})")
            appendLine("Overlay ${Permissions.overlay(activity)}, usage ${Permissions.usage(activity)}, battery ${Permissions.battery(activity)}, accessibility ${Permissions.accessibility()}")
            appendLine("Companion on ${activity.getSharedPreferences("companion", Context.MODE_PRIVATE).getBoolean("on", true)}, watcher running ${WatcherService.instance != null}")
            appendLine("--- debug log ---")
            append(DebugLog.read(activity))
        }
        val send = Intent(Intent.ACTION_SEND).setType("text/plain")
            .putExtra(Intent.EXTRA_SUBJECT, "Ascend diagnostics").putExtra(Intent.EXTRA_TEXT, text)
        activity.startActivity(Intent.createChooser(send, "Send diagnostics"))
    }

}
