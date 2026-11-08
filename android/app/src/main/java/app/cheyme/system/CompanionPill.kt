package app.cheyme.system

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.abs

/**
 * Kaisel, the companion (docs/07 D2: "the floating quick-action bubble"): a small pill that is
 * always on screen and says what's happening right now. Native views, not a WebView, so being
 * on screen all day costs next to nothing. Drag to move (it snaps to the nearest edge), tap for
 * the Daily Quest, long-press for the full System.
 */
class CompanionPill(private val context: Context, private val onTap: () -> Unit, private val onLongPress: () -> Unit) {

    /** What the pill shows. [tone]: normal, warn (Mana under half), low (under a fifth), penalty, lantern, reward. */
    data class State(val main: String, val sub: String?, val tone: String)

    private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val prefs = context.getSharedPreferences("companion", Context.MODE_PRIVATE)
    private var root: LinearLayout? = null
    private lateinit var mainText: TextView
    private lateinit var subText: TextView
    private lateinit var params: WindowManager.LayoutParams
    private var shown: State? = null

    var enabled: Boolean
        get() = prefs.getBoolean("on", true)
        set(v) { prefs.edit().putBoolean("on", v).apply(); if (!v) hide() }

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, context.resources.displayMetrics)

    @SuppressLint("ClickableViewAccessibility")
    private fun build() {
        val pill = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f).toInt(), dp(7f).toInt(), dp(14f).toInt(), dp(7f).toInt())
            background = GradientDrawable().apply { cornerRadius = dp(18f) }
            elevation = dp(6f)
        }
        mainText = TextView(context).apply {
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(Color.WHITE); letterSpacing = 0.04f; isSingleLine = true
        }
        subText = TextView(context).apply {
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f); setTextColor(Color.argb(200, 220, 236, 255)); isSingleLine = true
            maxWidth = dp(170f).toInt(); ellipsize = android.text.TextUtils.TruncateAt.END
        }
        pill.addView(mainText); pill.addView(subText)

        params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            // Never takes focus or the keyboard; touches outside the pill go to the app underneath.
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = prefs.getInt("x", 0); y = prefs.getInt("y", dp(140f).toInt())
        }

        // Drag to move; a tap or long-press without moving acts instead.
        var downX = 0f; var downY = 0f; var startX = 0; var startY = 0; var moved = false; var downAt = 0L
        val longPress = Runnable { if (!moved) { moved = true; onLongPress() } }
        pill.setOnTouchListener { v, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { downX = e.rawX; downY = e.rawY; startX = params.x; startY = params.y; moved = false
                    downAt = e.eventTime; v.postDelayed(longPress, 600) }
                MotionEvent.ACTION_MOVE -> if (abs(e.rawX - downX) > dp(6f) || abs(e.rawY - downY) > dp(6f)) {
                    if (!moved) v.removeCallbacks(longPress); moved = true
                    params.x = startX + (e.rawX - downX).toInt(); params.y = startY + (e.rawY - downY).toInt()
                    runCatching { wm.updateViewLayout(v, params) } }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> { v.removeCallbacks(longPress)
                    if (moved) snap(v) else if (e.action == MotionEvent.ACTION_UP && e.eventTime - downAt < 600) onTap() }
            }
            true
        }
        root = pill
    }

    /** Snap to the nearest side edge and remember the spot. */
    private fun snap(v: View) {
        val screenW = context.resources.displayMetrics.widthPixels
        params.x = if (params.x + v.width / 2 < screenW / 2) 0 else screenW - v.width
        params.y = params.y.coerceIn(dp(40f).toInt(), context.resources.displayMetrics.heightPixels - v.height - dp(40f).toInt())
        runCatching { wm.updateViewLayout(v, params) }
        prefs.edit().putInt("x", params.x).putInt("y", params.y).apply()
    }

    /** Show [state], or hide when null. Cheap when nothing changed. */
    fun render(state: State?) {
        if (state == null || !enabled || !Settings.canDrawOverlays(context)) { hide(); return }
        if (root == null) build()
        val v = root!!
        if (state != shown) {
            mainText.text = state.main
            subText.text = state.sub ?: ""; subText.visibility = if (state.sub.isNullOrBlank()) View.GONE else View.VISIBLE
            val (fill, stroke) = when (state.tone) {
                "low" -> Color.argb(225, 60, 14, 26) to Color.argb(220, 255, 70, 110)
                "warn" -> Color.argb(225, 44, 32, 6) to Color.argb(220, 255, 200, 70)
                "reward" -> Color.argb(225, 6, 36, 26) to Color.argb(230, 63, 224, 160)
                "penalty" -> Color.argb(225, 50, 8, 16) to Color.argb(230, 255, 60, 80)
                "lantern" -> Color.argb(225, 40, 26, 8) to Color.argb(200, 255, 190, 110)
                else -> Color.argb(215, 6, 16, 32) to Color.argb(210, 110, 180, 255)
            }
            (v.background as GradientDrawable).apply { setColor(fill); setStroke(dp(1.2f).toInt(), stroke) }
            shown = state
        }
        if (v.parent == null) runCatching { wm.addView(v, params) }
    }

    /** A brief reward ("+15 ◆ Daily cleared", "Level 4") that replaces the pill's text for a few seconds. */
    @Volatile private var flashUntil = 0L
    private var flashState: State? = null
    fun flash(text: String, sub: String? = null, ms: Long = 4_000) {
        flashState = State(text, sub, "reward"); flashUntil = System.currentTimeMillis() + ms
        pulse()
    }
    /** What to draw: a running flash wins over the normal state. */
    fun withFlash(state: State?): State? =
        if (state != null && System.currentTimeMillis() < flashUntil) flashState else state

    /** One gentle pulse to catch the eye, without a sound or a pop-up. */
    fun pulse() {
        val v = root ?: return
        v.animate().cancel()
        v.animate().scaleX(1.12f).scaleY(1.12f).setDuration(160).withEndAction {
            v.animate().scaleX(1f).scaleY(1f).setDuration(260).start()
        }.start()
    }

    fun hide() {
        root?.let { if (it.parent != null) runCatching { wm.removeView(it) } }
        shown = null
    }
}
