package app.cheyme.system

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONArray
import org.json.JSONObject

/**
 * Shows a System window on top of whatever app is open, using the same HTML as the
 * web prototype (assets/system-window/index.html?overlay=1). The page is transparent,
 * so only the hologram frame and glass panel are drawn over the other app.
 */
class OverlayController(private val context: Context) {

    companion object {
        /** Windows that must be answered before you can use the app underneath. */
        val BLOCKING = setOf("drain", "penalty", "encounter", "passend", "mana", "pzone")
    }

    interface Listener {
        fun onEnter() {}
        fun onEnterFor(minutes: Int, intention: String) = onEnter()
        fun onLeave() {}
        fun onClosed() {}
    }

    private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val main = Handler(Looper.getMainLooper())
    private var view: WebView? = null
    var listener: Listener? = null

    /**
     * [view] can go stale if the window was torn down by something other than our own hide() — the
     * overlay permission being revoked mid-session force-removes it, for one. isAttachedToWindow
     * reflects what the system actually did, not what we last told it to do, so a stuck "showing" (which
     * would hold the companion back forever, see WatcherService.companionTick) clears itself here.
     */
    val isShowing: Boolean get() {
        val stale = view != null && view?.isAttachedToWindow != true
        if (stale) { DebugLog.add(context, "Companion", "a stale System window cleared itself"); view = null }
        return view != null
    }
    /** The app a window was shown over; null for test pop-ups, which never auto-close. */
    @Volatile var shownFor: String? = null
    /** Survives hide(): the pass being entered belongs to this app, even if it's floating. */
    @Volatile var lastShownFor: String? = null
    /** The Drain app was a floating / PiP window, not the app in front. */
    @Volatile private var shownFloating = false

    fun canDraw(): Boolean = Settings.canDrawOverlays(context)

    /**
     * One warm WebView, reused for every window: building a WebView and loading the page costs a few
     * hundred milliseconds, which is the lag before a pop-up. After the first, a pop-up only tells the
     * already-loaded page which window to show (window.systemOpen).
     */
    private var web: WebView? = null
    @Volatile private var pageReady = false

    @SuppressLint("SetJavaScriptEnabled")
    private fun warmView(): WebView = web ?: WebView(context).apply {
        setBackgroundColor(Color.TRANSPARENT)
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false   // the "ding" plays without a tap
        addJavascriptInterface(Bridge(), "Android")
        // Page errors go to logcat (tag CheymeJS) so on-device problems can be read without screenshots.
        webChromeClient = object : android.webkit.WebChromeClient() {
            override fun onConsoleMessage(m: android.webkit.ConsoleMessage): Boolean {
                DebugLog.add(context, "CheymeJS", "${m.messageLevel()} ${m.message()} @${m.sourceId()?.substringAfterLast('/')}:${m.lineNumber()}")
                return true
            }
        }
        // Hold buttons need long presses: don't let the WebView turn them into text selection.
        setOnLongClickListener { true }
        isHapticFeedbackEnabled = false
        addJavascriptInterface(SystemBridge(context) { hide() }, "System")
        webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) { pageReady = true }
        }
    }.also { web = it }

    /** [variant] is a window key from the prototype: drain, arrived, levelup, penalty, quest, status… */
    fun show(variant: String, extra: Map<String, String> = emptyMap(), forPackage: String? = null) = main.post {
        if (!canDraw() || isShowing) return@post
        shownFor = forPackage
        shownFloating = extra["floating"] == "1"
        if (forPackage != null) lastShownFor = forPackage
        DebugLog.add(context, "Cheyme", "show $variant $extra")
        val all = mapOf("overlay" to "1", "v" to variant) + extra
        val w = warmView()
        if (pageReady) {
            w.onResume()
            w.evaluateJavascript("window.systemOpen(${JSONObject(all as Map<*, *>)})", null)
        } else {
            val query = all.entries.joinToString("&") { "${it.key}=${Uri.encode(it.value)}" }
            w.loadUrl("file:///android_asset/system-window/index.html?$query")
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            PixelFormat.TRANSLUCENT,
        ).apply {
            if (variant in BLOCKING && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                // Blocking windows frost the app behind them (Android 12+). Notifications don't:
                // they float over the app like the anime's windows, unblurred.
                flags = flags or WindowManager.LayoutParams.FLAG_BLUR_BEHIND
                blurBehindRadius = 14
            }
            dimAmount = 0f
            // The Gate Pass has a text field: shrink the window above the keyboard instead of hiding the buttons.
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        }
        wm.addView(w, params)
        view = w
    }

    fun hide() = main.post {
        shownFor = null
        view?.let {
            runCatching { wm.removeView(it) }
            // Keep the page loaded for next time, but quiet: stop its timers and drawing.
            it.evaluateJavascript("window.systemIdle && window.systemIdle()", null)
            it.onPause()
        }
        view = null
        listener?.onClosed()
    }

    /**
     * Going home doesn't close a floating window or PiP, so also take audio focus:
     * YouTube and other players pause when another app takes it for good.
     */
    private fun goHome() = context.startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

    private fun pausePlayback() {
        val am = context.getSystemService(Context.AUDIO_SERVICE) as android.media.AudioManager
        val req = android.media.AudioFocusRequest.Builder(android.media.AudioManager.AUDIOFOCUS_GAIN).build()
        am.requestAudioFocus(req)
        main.postDelayed({ am.abandonAudioFocusRequest(req) }, 1_000)
    }

    private fun vibrate(pattern: LongArray) {
        val vib = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
            (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
        else @Suppress("DEPRECATION") (context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator)
        // pattern from the page is [on, off, on, …]; waveform wants a leading delay
        vib.vibrate(VibrationEffect.createWaveform(longArrayOf(0) + pattern, -1))
    }

    /** Methods the page calls as window.Android.* */
    inner class Bridge {
        @JavascriptInterface fun close() = hide()
        @JavascriptInterface fun enter() { hide(); listener?.onEnter() }
        /** Gate Pass: entered with a typed intention for a set time (docs/11 §5.1). */
        @JavascriptInterface fun enterFor(minutes: Int, intention: String) { hide(); listener?.onEnterFor(minutes, intention) }
        @JavascriptInterface fun leave() {
            val pkg = lastShownFor
            val floating = shownFloating
            hide(); listener?.onLeave()
            // 1. Pause first. Sent home while playing, YouTube turns itself into a floating window.
            pausePlayback()
            // With Accessibility on, back out of the app like a thumb would: no player left to float.
            val a11y = SystemAccessibility.instance
            if (a11y != null && pkg != null) { main.postDelayed({ a11y.sendAway(pkg) }, 250); return }
            var home = 700L
            if (floating && pkg != null) {
                // Already floating: bring it back to full screen, which ends the floating window.
                main.postDelayed({ context.packageManager.getLaunchIntentForPackage(pkg)
                    ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)?.let { runCatching { context.startActivity(it) } } }, 300)
                home = 1_400
            }
            // 2. Then home, once it's paused. (Android 14+ doesn't let one app kill another's process;
            //    paused and sent home, it neither floats nor plays, which is what matters.)
            main.postDelayed({ goHome() }, home)
        }
        @JavascriptInterface fun vibrate(json: String) {
            val arr = JSONArray(json)
            vibrate(LongArray(arr.length()) { arr.getLong(it) })
        }
    }
}
