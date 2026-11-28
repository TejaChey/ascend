package app.cheyme.system

import android.app.AppOpsManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings

/**
 * Where each permission is granted, on every phone. Android and the makers move these screens between versions,
 * so each permission lists its candidate screens in order. [SetupBridge] opens the first one that starts; the app's
 * own settings page is the last resort, and every Android phone has it, so no permission ends in a dead tap.
 */
object Permissions {

    fun overlay(ctx: Context) = Settings.canDrawOverlays(ctx)

    fun usage(ctx: Context): Boolean {
        val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= 29)
            ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        else @Suppress("DEPRECATION") ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun battery(ctx: Context) =
        (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(ctx.packageName)

    fun ready(ctx: Context) = overlay(ctx) && usage(ctx)

    /** Personal build: the Accessibility service is switched on. */
    fun accessibility() = SystemAccessibility.enabled()

    /** The app's own settings page: the last resort for every permission. */
    fun appDetailsIntent(ctx: Context): Intent =
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))

    /** Display over other apps (Android 6+). */
    fun overlayCandidates(ctx: Context): List<Intent> = listOf(
        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${ctx.packageName}")))

    /** Usage access: the list of apps that can see usage. */
    fun usageCandidates(): List<Intent> = listOf(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))

    /** Battery: the direct request where the phone has it, then the battery optimisation list. */
    fun batteryCandidates(ctx: Context): List<Intent> = listOf(
        Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${ctx.packageName}")),
        Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))

    /** Notifications below Android 13 are on by default; the switch is in the app's notification page (Android 8+). */
    fun notificationCandidates(ctx: Context): List<Intent> = listOf(
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName))

    /** Accessibility: the list of installed services. */
    fun accessibilityCandidates(): List<Intent> = listOf(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))

    /** The service's own page, which Android 9+ offers; older phones get the list. */
    fun accessibilityDetailsCandidates(ctx: Context): List<Intent> = listOf(
        Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS")
            .putExtra(Intent.EXTRA_COMPONENT_NAME, ComponentName(ctx, SystemAccessibility::class.java).flattenToString()),
        Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))

    /**
     * Device-specific "autostart" / background screens (docs/06 §10, decision 1). Each brand hides these differently;
     * these are the ones we know, tried in order. Android 11+ hides other apps from resolveActivity, so the
     * packages are listed in the manifest and SetupBridge simply tries each one.
     */
    fun oemAutostartIntents(ctx: Context): List<Intent> = oemAutostartScreens() + appDetailsIntent(ctx)

    /** Only the brand's own autostart screens (none on phones we don't know, such as Pixel). */
    fun oemAutostartScreens(): List<Intent> {
        val brand = Build.MANUFACTURER.lowercase()
        val c = { pkg: String, cls: String -> Intent().setComponent(ComponentName(pkg, cls)) }
        return when {
            brand.contains("xiaomi") || brand.contains("redmi") || brand.contains("poco") -> listOf(
                c("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"))
            brand.contains("oppo") || brand.contains("realme") || brand.contains("oneplus") -> listOf(
                c("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
                c("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"),
                c("com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"),
                c("com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity"))
            brand.contains("vivo") || brand.contains("iqoo") -> listOf(
                c("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
                c("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"),
                c("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"))
            brand.contains("huawei") || brand.contains("honor") -> listOf(
                c("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
                c("com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"))
            brand.contains("samsung") -> listOf(
                c("com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"))
            brand.contains("asus") -> listOf(
                c("com.asus.mobilemanager", "com.asus.mobilemanager.autostart.AutoStartActivity"))
            else -> emptyList()
        }
    }

    /** The packages the autostart screens live in. Listed in the manifest so Android 11+ lets us see them. */
    val oemPackages = listOf("com.miui.securitycenter", "com.coloros.safecenter", "com.oppo.safe", "com.oneplus.security",
        "com.vivo.permissionmanager", "com.iqoo.secure", "com.huawei.systemmanager", "com.samsung.android.lool",
        "com.asus.mobilemanager")
}
