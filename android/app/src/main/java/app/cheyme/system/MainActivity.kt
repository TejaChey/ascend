package app.cheyme.system

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.os.Build
import android.os.Bundle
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
        /** Open the developer screen (permissions, test pop-ups, debug buttons) instead of the System. */
        const val EXTRA_DEV = "dev"
    }

    private var web: WebView? = null

    private lateinit var status: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Drain.load(this)   // your Drain apps and sites, from Settings
        // The app opens straight into the System: Status, or the first-run setup. The plain developer
        // screen is only reachable from Settings → Developer.
        if (intent?.getBooleanExtra(EXTRA_DEV, false) == true) devScreen()
        else {
            if (Permissions.ready(this)) WatcherService.start(this)
            openFull()
        }
    }

    private fun devScreen() {
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 32, 48, 48)
            setBackgroundColor(Color.rgb(4, 9, 20))
        }
        fun title(t: String, size: Float) = TextView(this).apply {
            text = t; textSize = size; setTextColor(Color.rgb(220, 238, 255)); setPadding(0, 0, 0, 24)
        }
        col.addView(title("[ THE SYSTEM ]", 26f))
        status = title("", 14f).also { col.addView(it) }

        fun btn(label: String, onClick: () -> Unit) = col.addView(Button(this).apply {
            text = label; isAllCaps = false; setOnClickListener { onClick() }
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = 16 })

        btn("1 · Allow display over other apps") { startActivity(Permissions.overlayIntent(this)) }
        btn("2 · Allow usage access (to see which app is open)") { startActivity(Permissions.usageIntent()) }
        btn("3 · Allow notifications") {
            if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }
        btn("4 · Don't restrict battery") { startActivity(Permissions.batteryIntent(this)) }
        btn("5 · Allow autostart (${Build.MANUFACTURER})") {
            Permissions.oemAutostartIntents(this).firstOrNull { it.resolveActivity(packageManager) != null }
                ?.let { runCatching { startActivity(it) } }
        }
        btn("6 · Turn on Accessibility (closes locked apps properly)") { startActivity(Permissions.accessibilityIntent()) }
        btn("7 · Volume-key shortcut (turn it back on after paying)") {
            // Opens Cheyme System's own Accessibility page, where the shortcut toggle lives (Android 12+).
            val details = Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS")
                .putExtra(Intent.EXTRA_COMPONENT_NAME, android.content.ComponentName(this, SystemAccessibility::class.java).flattenToString())
            runCatching { startActivity(details) }.onFailure { startActivity(Permissions.accessibilityIntent()) }
        }
        btn("Start the System") { WatcherService.start(this); refresh() }
        btn("Test pop-up in 5s (switch to any app now)") { WatcherService.test(this, "arrived") }
        btn("Test level-up in 5s") { WatcherService.test(this, "levelup") }
        btn("Test Drain gate in 5s") { WatcherService.test(this, "drain") }
        btn("Open the System") { openFull() }
        if (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            val ledger = ManaLedger(ManaLedger.prefs(this))
            btn("Debug · set Mana to 1") { ledger.debugSetCrystals(1); refresh() }
            btn("Debug · enter the Penalty Zone") { ledger.debugPenalty(); refresh() }
            btn("Debug · clear today's Daily Quest") { ledger.dailyCleared(); refresh() }
            btn("Debug · reset today") { ledger.debugResetToday(); refresh() }
        }

        val scroll = ScrollView(this).apply { addView(col); setBackgroundColor(Color.rgb(4, 9, 20)) }
        // Android 15+ draws apps edge to edge: keep the content clear of the status and navigation bars.
        ViewCompat.setOnApplyWindowInsetsListener(scroll) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(0, bars.top, 0, bars.bottom); insets
        }
        setContentView(scroll)
        refresh()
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
            webViewClient = WebViewClient()
            // Page errors go to logcat (tag CheymeJS) so on-device problems can be read without screenshots.
            webChromeClient = object : android.webkit.WebChromeClient() {
                override fun onConsoleMessage(m: android.webkit.ConsoleMessage): Boolean {
                    DebugLog.add(this@MainActivity, "CheymeJS", "${m.messageLevel()} ${m.message()} @${m.sourceId()?.substringAfterLast('/')}:${m.lineNumber()}")
                    return true
                }
            }
            // Hold buttons need long presses: don't let the WebView turn them into text selection.
            setOnLongClickListener { true }
            isHapticFeedbackEnabled = false
            addJavascriptInterface(Vault(this@MainActivity), "Vault")   // the user's API key, Keystore-encrypted
            addJavascriptInterface(SystemBridge(this@MainActivity), "System")   // Mana, Daily Quest clears
            addJavascriptInterface(app.cheyme.system.guild.GuildBridge(this@MainActivity), "Guild")   // friends, boards, duels (doc 12)
            addJavascriptInterface(SetupBridge(this@MainActivity) {
                startActivity(Intent(this@MainActivity, MainActivity::class.java).putExtra(EXTRA_DEV, true))
            }, "Setup")   // first-run setup and Settings
            loadUrl("file:///android_asset/system-window/index.html?app=1")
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
    override fun onBackPressed() {
        // Back: the System handles it (close a window, back to Status); at Status, leave the app.
        val w = web ?: return super.onBackPressed()
        w.evaluateJavascript("window.systemBack ? window.systemBack() : false") { handled ->
            if (handled != "true") moveTaskToBack(true)
        }
    }
}
