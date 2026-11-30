package app.cheyme.system

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.core.content.FileProvider
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * In-app updates for the friends build. The app reads a small version file from the Guild server; when a newer build is
 * published, the page shows a pop-up with what changed and an Update button. Updating downloads the APK inside the app
 * (the pop-up shows the progress), checks its SHA-256, and opens Android's package installer while the app is in front,
 * where the person taps Install (Android never installs silently).
 *
 * The installer is opened from the app's own screen on purpose: Android 10+ blocks opening it from the background, which
 * is why the old download-manager version only ever left a "download complete" notification.
 */
object AppUpdate {
    data class Latest(val versionCode: Int, val versionName: String, val apk: String, val sha256: String, val size: Long,
                      val notes: String, val changes: List<String> = emptyList())

    private const val PREFS = "update"
    private const val KEY = "latest"
    private const val CHECK_EVERY_MS = 3_600_000L   // at most once an hour
    const val AUTHORITY = "app.cheyme.system.updates"

    /** The download, for the pop-up: idle, downloading, ready (verified, waiting for the installer) or failed. */
    @Volatile var state = "idle"; private set
    @Volatile var progress = 0; private set
    @Volatile var error = ""; private set

    /** The version file the server publishes, or null if it isn't one. `changes` is the list the pop-up shows; an older
     *  file with only `notes` shows that one line. */
    fun parse(json: String): Latest? = try {
        val o = JSONObject(json)
        val notes = o.optString("notes", "")
        val arr = o.optJSONArray("changes")
        val changes = if (arr != null) (0 until arr.length()).map { arr.optString(it) }.filter { it.isNotBlank() }
                      else if (notes.isNotBlank()) listOf(notes) else emptyList()
        Latest(o.getInt("versionCode"), o.getString("versionName"), o.getString("apk"), o.getString("sha256").lowercase(),
            o.optLong("size", 0), notes, changes)
    } catch (e: Exception) { null }

    /** Newer than the build that is running now. */
    fun isNewer(latest: Latest?, installedCode: Int): Boolean = latest != null && latest.versionCode > installedCode

    /** The APK's address: next to the version file on the Guild server (both in the /app/ folder). */
    fun apkUrl(updateUrl: String, latest: Latest): String = updateUrl.substringBeforeLast("/") + "/" + latest.apk

    fun installedCode(ctx: Context): Int = ctx.packageManager.getPackageInfo(ctx.packageName, 0).longVersionCode.toInt()

    private fun saved(ctx: Context): Latest? = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)?.let { parse(it) }
    private fun apkFile(ctx: Context, l: Latest) = File(ctx.getExternalFilesDir("updates"), "Ascend-${l.versionCode}.apk")
    @Volatile private var okKey = ""   // the file last found to match its checksum, so the pop-up's polling doesn't re-hash it
    private fun verified(ctx: Context, l: Latest): Boolean {
        val f = apkFile(ctx, l); if (!f.exists()) return false
        val key = "${f.path}:${f.length()}:${f.lastModified()}:${l.sha256}"
        if (key == okKey) return true
        return (sha256(f) == l.sha256).also { if (it) okKey = key }
    }

    @Volatile private var checking = false   // one check at a time (quick returns to the app don't start more)

    /** Background check, at most once an hour. Silent offline, and silent in builds with no update address (personal).
     *  `onNewer` runs (on the check's thread) when the server has a build newer than this one, so the page can show it. */
    fun check(ctx: Context, onNewer: (() -> Unit)? = null) {
        val url = BuildConfig.UPDATE_URL
        if (url.isEmpty()) return
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (checking || System.currentTimeMillis() - prefs.getLong("checkedAt", 0) < CHECK_EVERY_MS) return
        checking = true
        Thread {
            try {
                val c = URL(url).openConnection() as HttpURLConnection
                c.connectTimeout = 8000; c.readTimeout = 8000
                if (c.responseCode == 200) {
                    val body = c.inputStream.bufferedReader().use { it.readText() }
                    val l = parse(body)
                    if (l != null) {
                        prefs.edit().putString(KEY, body).putLong("checkedAt", System.currentTimeMillis()).apply()
                        if (isNewer(l, installedCode(ctx))) onNewer?.invoke()
                    }
                }
                c.disconnect()
            } catch (_: Exception) { /* offline: the next check tries again */ }
            finally { checking = false }
        }.start()
    }

    /** What the page shows, as JSON: whether this build can update, the newer build and its changes, and the download. */
    fun statusJson(ctx: Context): String {
        val latest = saved(ctx)
        val available = isNewer(latest, installedCode(ctx))
        val st = if (available && state != "downloading" && latest != null && verified(ctx, latest)) "ready" else state
        return JSONObject().put("enabled", BuildConfig.UPDATE_URL.isNotEmpty()).put("installed", installedCode(ctx))
            .put("available", available).put("versionName", latest?.versionName ?: "").put("versionCode", latest?.versionCode ?: 0)
            .put("notes", latest?.notes ?: "").put("changes", JSONArray(latest?.changes ?: emptyList<String>()))
            .put("size", latest?.size ?: 0).put("state", st).put("progress", progress).put("error", error)
            .put("canInstall", ctx.packageManager.canRequestPackageInstalls()).toString()
    }

    /** Update: download the newer build (or, when it is already here and checked, open the installer). Returns a line. */
    fun start(ctx: Context): String {
        val latest = saved(ctx) ?: return "There is no update to install."
        if (!isNewer(latest, installedCode(ctx))) return "This is already the latest version."
        // Installing another app needs this app's permission (Android 8+): send the person to that switch first.
        if (!ctx.packageManager.canRequestPackageInstalls()) {
            ctx.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${ctx.packageName}"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return "Allow installs from Ascend, then come back and tap Update."
        }
        if (verified(ctx, latest)) { state = "ready"; return install(ctx) }
        if (state == "downloading") return "Downloading…"
        state = "downloading"; progress = 0; error = ""
        val app = ctx.applicationContext
        Thread {
            val dir = app.getExternalFilesDir("updates")
            dir?.listFiles()?.forEach { if (it.name != "Ascend-${latest.versionCode}.apk") it.delete() }   // older downloads
            val out = apkFile(app, latest); val part = File(out.path + ".part")
            try {
                val c = URL(apkUrl(BuildConfig.UPDATE_URL, latest)).openConnection() as HttpURLConnection
                c.connectTimeout = 10000; c.readTimeout = 20000
                if (c.responseCode != 200) throw Exception("the server answered ${c.responseCode}")
                val total = c.contentLengthLong.takeIf { it > 0 } ?: latest.size
                var got = 0L
                c.inputStream.use { i -> part.outputStream().use { o ->
                    val b = ByteArray(65536)
                    while (true) { val n = i.read(b); if (n < 0) break; o.write(b, 0, n); got += n
                        if (total > 0) progress = (got * 100 / total).toInt().coerceIn(0, 99) }
                } }
                c.disconnect()
                if (sha256(part) != latest.sha256) { part.delete(); throw Exception("the download did not match the published checksum") }
                out.delete(); part.renameTo(out)
                progress = 100; state = "ready"
                DebugLog.add(app, "Update", "downloaded and checked ${latest.versionName} (code ${latest.versionCode})")
            } catch (e: Exception) {
                part.delete(); state = "failed"; error = e.message ?: "the download failed"
                DebugLog.add(app, "Update", "download failed: $error")
            }
        }.start()
        return "Downloading ${latest.versionName}…"
    }

    /** Open Android's package installer on the downloaded, checked APK. Called from the app's screen (in front). */
    fun install(ctx: Context): String {
        val latest = saved(ctx) ?: return "There is no update to install."
        if (!verified(ctx, latest)) return "The update isn't downloaded yet."
        val uri = FileProvider.getUriForFile(ctx, AUTHORITY, apkFile(ctx, latest))
        val i = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        if (ctx !is Activity) i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return runCatching { ctx.startActivity(i); DebugLog.add(ctx, "Update", "installer opened for ${latest.versionName}"); "Opening the installer…" }
            .getOrElse { "Couldn't open the installer: ${it.message}" }
    }

    fun sha256(f: File): String {
        val md = MessageDigest.getInstance("SHA-256")
        f.inputStream().use { i -> val b = ByteArray(65536); while (true) { val n = i.read(b); if (n < 0) break; md.update(b, 0, n) } }
        return md.digest().joinToString("") { "%02x".format(it) }
    }
}
