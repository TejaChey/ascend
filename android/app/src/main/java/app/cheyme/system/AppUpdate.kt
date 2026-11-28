package app.cheyme.system

import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.provider.Settings
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * In-app updates for the friends build. The app reads a small version file from the Guild server; when a newer build is
 * published, Settings offers it. Installing downloads the APK, checks its SHA-256, and hands it to Android's installer,
 * where the person taps Install (Android never installs silently).
 */
object AppUpdate {
    data class Latest(val versionCode: Int, val versionName: String, val apk: String, val sha256: String, val size: Long, val notes: String)

    private const val PREFS = "update"
    private const val KEY = "latest"
    private const val CHECK_EVERY_MS = 6 * 3_600_000L
    const val AUTHORITY = "app.cheyme.system.updates"

    /** The version file the server publishes, or null if it isn't one. */
    fun parse(json: String): Latest? = try {
        val o = JSONObject(json)
        Latest(o.getInt("versionCode"), o.getString("versionName"), o.getString("apk"), o.getString("sha256").lowercase(),
            o.optLong("size", 0), o.optString("notes", ""))
    } catch (e: Exception) { null }

    /** Newer than the build that is running now. */
    fun isNewer(latest: Latest?, installedCode: Int): Boolean = latest != null && latest.versionCode > installedCode

    /** The APK's address: the Guild server's /v1/app/apk/ path, on the same server as the version file. */
    fun apkUrl(updateUrl: String, latest: Latest): String = updateUrl.substringBefore("/v1/") + "/v1/app/apk/" + latest.apk

    fun installedCode(ctx: Context): Int = ctx.packageManager.getPackageInfo(ctx.packageName, 0).longVersionCode.toInt()

    private fun saved(ctx: Context): Latest? = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)?.let { parse(it) }

    /** Background check, at most every few hours. Silent offline, and silent in builds with no update address (personal). */
    fun check(ctx: Context) {
        val url = BuildConfig.UPDATE_URL
        if (url.isEmpty()) return
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (System.currentTimeMillis() - prefs.getLong("checkedAt", 0) < CHECK_EVERY_MS) return
        Thread {
            try {
                val c = URL(url).openConnection() as HttpURLConnection
                c.connectTimeout = 8000; c.readTimeout = 8000
                if (c.responseCode == 200) {
                    val body = c.inputStream.bufferedReader().use { it.readText() }
                    if (parse(body) != null) prefs.edit().putString(KEY, body).putLong("checkedAt", System.currentTimeMillis()).apply()
                }
                c.disconnect()
            } catch (_: Exception) { /* offline: the next check tries again */ }
        }.start()
    }

    /** What Settings shows, as JSON: whether this build can update, and whether a newer one is ready. */
    fun statusJson(ctx: Context): String {
        val latest = saved(ctx)
        return JSONObject().put("enabled", BuildConfig.UPDATE_URL.isNotEmpty()).put("installed", installedCode(ctx))
            .put("available", isNewer(latest, installedCode(ctx))).put("versionName", latest?.versionName ?: "")
            .put("notes", latest?.notes ?: "").put("size", latest?.size ?: 0).toString()
    }

    /** Download the newer build. When it's on the phone, the receiver checks it and opens Android's installer. */
    fun start(ctx: Context): String {
        val latest = saved(ctx) ?: return "There is no update to install."
        if (!isNewer(latest, installedCode(ctx))) return "This is already the latest version."
        // Installing another app needs this app's permission (Android 8+): send the person to that switch first.
        if (!ctx.packageManager.canRequestPackageInstalls()) {
            ctx.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${ctx.packageName}"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return "Allow installs from Ascend, then tap Install again."
        }
        val dm = ctx.getSystemService(DownloadManager::class.java)
        val req = DownloadManager.Request(Uri.parse(apkUrl(BuildConfig.UPDATE_URL, latest)))
            .setTitle("Ascend ${latest.versionName}").setMimeType("application/vnd.android.package-archive")
            .setDestinationInExternalFilesDir(ctx, "updates", "Ascend.apk")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
        val id = dm.enqueue(req)
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong("downloadId", id).apply()
        ContextCompat.registerReceiver(ctx.applicationContext, receiver, IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
            ContextCompat.RECEIVER_EXPORTED)
        return "Downloading ${latest.versionName}. You'll be asked to install it when it's ready."
    }

    /** When the download finishes: check the file against the published SHA-256, then open Android's installer. */
    private val receiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context, intent: Intent) {
            val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            if (intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1) != prefs.getLong("downloadId", -2)) return
            ctx.unregisterReceiver(this)
            val latest = saved(ctx) ?: return
            val file = File(ctx.getExternalFilesDir("updates"), "Ascend.apk")
            if (!file.exists() || sha256(file) != latest.sha256) {
                file.delete()
                DebugLog.add(ctx, "Update", "the download did not match the published checksum; not installed")
                return
            }
            val uri = FileProvider.getUriForFile(ctx, AUTHORITY, file)
            ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }

    fun sha256(f: File): String {
        val md = MessageDigest.getInstance("SHA-256")
        f.inputStream().use { i -> val b = ByteArray(65536); while (true) { val n = i.read(b); if (n < 0) break; md.update(b, 0, n) } }
        return md.digest().joinToString("") { "%02x".format(it) }
    }
}
