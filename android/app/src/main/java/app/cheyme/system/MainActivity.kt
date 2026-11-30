package app.cheyme.system

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import android.view.ViewGroup
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/**
 * Personal-build setup screen: grant permissions, start the Watcher, fire test pop-ups.
 * "Open the System" shows the full in-app UI (same HTML as the prototype).
 */
class MainActivity : Activity() {

    companion object {
        /** Open straight into the System UI (from the Penalty Zone window). Now the default anyway. */
        const val EXTRA_FULL = "full"
        /** Open straight onto a page, e.g. "lantern" from the overlay's Open Ascend route. */
        const val EXTRA_PAGE = "page"
        /** Request code for the file picker opened by the page's import button. */
        const val REQ_PICK_FILE = 42
    }

    private var web: WebView? = null

    /** The page's pending file-picker callback (Settings → Import); always answered, or the input stops working. */
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    private lateinit var status: TextView

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        // The app is already open: go to the Lantern page in place.
        if (intent.getStringExtra(EXTRA_PAGE) == "lantern") web?.evaluateJavascript("window.openLanternPage && openLanternPage()", null)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Drain.load(this)   // your Drain apps and sites, from Settings
        // The app opens straight into the System: Status, or the first-run setup.
        if (Permissions.ready(this)) WatcherService.start(this)
        WatchdogReceiver.schedule(this)
        openFull()
    }

    /** The Guild cache changed (a sync finished, an action was queued): let the page redraw from it. */
    private val guildListener: () -> Unit = { web?.evaluateJavascript("window.guildChanged && window.guildChanged()", null) }

    override fun onDestroy() {
        app.cheyme.system.guild.GuildSync.get(this).removeListener(guildListener)
        super.onDestroy()
    }

    override fun onResume() {
        super.onResume()
        app.cheyme.system.guild.GuildSync.get(this).kick()
        if (::status.isInitialized) refresh()
        // back from a settings screen: let the System re-check what's been granted
        web?.evaluateJavascript("window.systemResume && window.systemResume()", null)
        // friends build: on every return to the app, look for a newer build (at most once an hour, silent offline). A newer
        // one, found now or earlier, shows the update pop-up (unless Later was tapped for it today).
        AppUpdate.check(this) { runOnUiThread { web?.evaluateJavascript("window.updateReady && window.updateReady()", null) } }
        web?.evaluateJavascript("window.updateReady && window.updateReady()", null)
    }

    private fun refresh() {
        val mana = ManaLedger(ManaLedger.prefs(this))
        fun mark(ok: Boolean) = if (ok) "✓" else "✗"
        status.text = """
            ${mark(Permissions.overlay(this))} Display over other apps
            ${mark(Permissions.usage(this))} Usage access
            ${mark(Permissions.battery(this))} Battery unrestricted
            ${mark(Permissions.accessibility())} Accessibility${when {
                Permissions.accessibility() -> ""
                SystemAccessibility.pausedForPayment(this) -> " (paused for a payment app: hold both volume keys to restore)"
                else -> " (if greyed out: App info → ⋮ → Allow restricted settings)" }}
            Mana ${mana.crystals} / ${mana.allowance}${if (mana.inPenalty) " · PENALTY ZONE" else ""}${if (mana.clearedDaily) " · Daily cleared" else ""}
            Device: ${Build.MANUFACTURER} ${Build.MODEL} · Android ${Build.VERSION.RELEASE}
        """.trimIndent()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun openFull() {
        val web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            // The page is a file:// page, so Chrome treats its images as cross-origin and refuses to upload them to the
            // Hunter carousels' WebGL textures. Only the app's own bundled files are loaded here, and the origin stays
            // file://, so saved data is untouched.
            @Suppress("DEPRECATION")
            settings.allowUniversalAccessFromFileURLs = true
            webViewClient = WebViewClient()
            // Page errors go to logcat (tag CheymeJS) so on-device problems can be read without screenshots.
            webChromeClient = object : android.webkit.WebChromeClient() {
                override fun onConsoleMessage(m: android.webkit.ConsoleMessage): Boolean {
                    DebugLog.add(this@MainActivity, "CheymeJS", "${m.messageLevel()} ${m.message()} @${m.sourceId()?.substringAfterLast('/')}:${m.lineNumber()}")
                    return true
                }

                // Settings → Import: the page's <input type="file"> opens the system file picker.
                override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, p: WebChromeClient.FileChooserParams): Boolean {
                    fileCallback?.onReceiveValue(null)
                    fileCallback = cb
                    return runCatching { startActivityForResult(p.createIntent(), REQ_PICK_FILE); true }
                        .getOrElse { fileCallback = null; false }
                }
            }
            // Hold buttons need long presses: don't let the WebView turn them into text selection.
            setOnLongClickListener { true }
            isHapticFeedbackEnabled = false
            addJavascriptInterface(Vault(this@MainActivity), "Vault")   // the user's API key, Keystore-encrypted
            addJavascriptInterface(SystemBridge(this@MainActivity), "System")   // Mana, Daily Quest clears
            addJavascriptInterface(app.cheyme.system.guild.GuildBridge(this@MainActivity), "Guild")   // friends, boards, duels (doc 12)
            addJavascriptInterface(SetupBridge(this@MainActivity), "Setup")   // first-run setup and Settings
            val page = intent?.getStringExtra(EXTRA_PAGE)
            loadUrl("file:///android_asset/system-window/index.html?app=1" + if (page == "lantern") "&page=lantern" else "")
        }
        this.web = web
        app.cheyme.system.guild.GuildSync.get(this).addListener(guildListener)
        web.setBackgroundColor(Color.rgb(2, 4, 10))
        // Edge to edge on Android 15+: a WebView ignores its own padding, so a container keeps the page
        // clear of the status and navigation bars.
        val frame = android.widget.FrameLayout(this).apply { setBackgroundColor(Color.rgb(2, 4, 10)); addView(web) }
        ViewCompat.setOnApplyWindowInsetsListener(frame) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(0, bars.top, 0, bars.bottom); insets
        }
        setContentView(frame)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        when (requestCode) {
            SetupBridge.REQ_SAVE_BACKUP -> {
                val json = SetupBridge.pendingBackup
                SetupBridge.pendingBackup = null
                val uri = data?.data
                val saved = resultCode == RESULT_OK && json != null && uri != null && runCatching {
                    contentResolver.openOutputStream(uri)?.use { it.write(json.toByteArray()) } != null
                }.getOrDefault(false)
                web?.evaluateJavascript("window.backupSaved && window.backupSaved($saved)", null)
            }
            REQ_PICK_FILE -> {
                // Several photos come back in clipData, which parseResult ignores: read both, or the page gets nothing.
                val clip = data?.clipData
                val picked: Array<Uri>? = if (resultCode != RESULT_OK) null
                    else if (clip != null && clip.itemCount > 0) Array(clip.itemCount) { clip.getItemAt(it).uri }
                    else WebChromeClient.FileChooserParams.parseResult(resultCode, data)
                DebugLog.add(this, "Cheyme", "file picker: ${picked?.size ?: 0} file(s)")
                fileCallback?.onReceiveValue(picked)
                fileCallback = null
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Back: the System handles it (close a window, back to Status); at Status, leave the app.
        val w = web ?: return super.onBackPressed()
        w.evaluateJavascript("window.systemBack ? window.systemBack() : false") { handled ->
            if (handled != "true") moveTaskToBack(true)
        }
    }
}
