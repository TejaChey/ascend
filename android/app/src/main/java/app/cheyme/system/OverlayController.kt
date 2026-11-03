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

    val isShowing get() = view != null
    /** The app a window was shown over; null for test pop-ups, which never auto-close. */
    @Volatile var shownFor: String? = null

    fun canDraw(): Boolean = Settings.canDrawOverlays(context)

    /** [variant] is a window key from the prototype: drain, arrived, levelup, penalty, quest, status… */
    @SuppressLint("SetJavaScriptEnabled")
    fun show(variant: String, extra: Map<String, String> = emptyMap(), forPackage: String? = null) = main.post {
        if (!canDraw() || view != null) return@post
        shownFor = forPackage
        android.util.Log.i("Cheyme", "show $variant $extra")
        val web = WebView(context).apply {
            setBackgroundColor(Color.TRANSPARENT)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false   // the "ding" plays without a tap
            addJavascriptInterface(Bridge(), "Android")
            // Hold buttons need long presses: don't let the WebView turn them into text selection.
            setOnLongClickListener { true }
            isHapticFeedbackEnabled = false
            addJavascriptInterface(SystemBridge(context) { hide() }, "System")
            webViewClient = WebViewClient()
        }
        val query = (mapOf("overlay" to "1", "v" to variant) + extra)
            .entries.joinToString("&") { "${it.key}=${Uri.encode(it.value)}" }
        web.loadUrl("file:///android_asset/system-window/index.html?$query")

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
        wm.addView(web, params)
        view = web
    }

    fun hide() = main.post {
        shownFor = null
        view?.let { runCatching { wm.removeView(it) }; it.destroy() }
        view = null
        listener?.onClosed()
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
            hide(); listener?.onLeave()
            // send the user home, out of the Drain app
            context.startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
        @JavascriptInterface fun vibrate(json: String) {
            val arr = JSONArray(json)
            vibrate(LongArray(arr.length()) { arr.getLong(it) })
        }
    }
}
