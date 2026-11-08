package app.cheyme.system

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Shader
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
 * Kaisel, the companion (docs/07 D2: "the floating quick-action bubble"): a round bubble with the
 * wyvern shadow's face, always on screen. A ring around it carries the information: how much Mana is
 * left, how much of a pass is left, or the boss's HP during a Gate, coloured by state. Tap shows the
 * details beside it for a few seconds; tap again for the Daily Quest; long-press for the full System.
 * Native views, so being on screen all day costs next to nothing.
 */
class CompanionPill(private val context: Context, private val onTap: () -> Unit, private val onLongPress: () -> Unit) {

    /**
     * What the bubble shows. [progress] fills the ring (0–1). [tone]: normal, warn (Mana under half),
     * low (under a fifth), penalty, lantern, reward. [main]/[sub] are the details shown on tap.
     */
    data class State(val main: String, val sub: String?, val tone: String, val progress: Float = 1f)

    private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val prefs = context.getSharedPreferences("companion", Context.MODE_PRIVATE)
    private var root: LinearLayout? = null
    private lateinit var bubble: Bubble
    private lateinit var label: LinearLayout
    private lateinit var mainText: TextView
    private lateinit var subText: TextView
    private lateinit var params: WindowManager.LayoutParams
    private var shown: State? = null

    var enabled: Boolean
        get() = prefs.getBoolean("on", true)
        set(v) { prefs.edit().putBoolean("on", v).apply(); if (!v) hide() }

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, context.resources.displayMetrics)

    private fun toneColor(tone: String) = when (tone) {
        "low", "penalty" -> Color.rgb(255, 64, 96)
        "warn" -> Color.rgb(255, 196, 70)
        "lantern" -> Color.rgb(255, 184, 96)
        "reward" -> Color.rgb(63, 224, 160)
        else -> Color.rgb(96, 176, 255)
    }

    /** The round face with its ring. */
    private inner class Bubble : View(context) {
        private val size = dp(54f).toInt()
        private val face: Bitmap? = runCatching {
            // Private canon skin art (git-ignored); without it the bubble draws a plain glyph.
            context.assets.open("system-window/canon/art/kaisel.webp").use(BitmapFactory::decodeStream)
        }.getOrNull()
        private val facePaint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = dp(3f); color = Color.argb(70, 255, 255, 255) }
        private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = dp(3f); strokeCap = Paint.Cap.ROUND }
        private val glow = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = dp(1.5f) }
        private val disc = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(6, 14, 30) }
        private val glyph = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; textAlign = Paint.Align.CENTER; textSize = dp(22f) }
        var progress = 1f; set(v) { field = v.coerceIn(0f, 1f); invalidate() }
        var color = toneColor("normal"); set(v) { field = v; invalidate() }

        init { setLayerType(LAYER_TYPE_SOFTWARE, null) }   // for the soft glow; the view is tiny

        override fun onMeasure(w: Int, h: Int) = setMeasuredDimension(size, size)

        override fun onDraw(c: Canvas) {
            val r = size / 2f; val inset = dp(4.5f); val box = RectF(inset, inset, size - inset, size - inset)
            c.drawCircle(r, r, r - inset, disc)
            face?.let {
                val s = (size - 2 * inset) / minOf(it.width, it.height).toFloat()
                facePaint.shader = BitmapShader(it, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply {
                    setLocalMatrix(Matrix().apply { setScale(s, s); postTranslate(inset, inset) })
                }
                c.drawCircle(r, r, r - inset - dp(1f), facePaint)
            } ?: c.drawText("◆", r, r + glyph.textSize / 3, glyph)
            c.drawArc(box, 0f, 360f, false, track)
            ring.color = color
            ring.setShadowLayer(dp(5f), 0f, 0f, color)
            c.drawArc(box, -90f, 360f * progress, false, ring)
            glow.color = Color.argb(90, Color.red(color), Color.green(color), Color.blue(color))
            c.drawCircle(r, r, r - dp(1.5f), glow)
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun build() {
        bubble = Bubble()
        mainText = TextView(context).apply {
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(Color.WHITE); letterSpacing = 0.04f; isSingleLine = true
        }
        subText = TextView(context).apply {
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f); setTextColor(Color.argb(200, 220, 236, 255)); isSingleLine = true
            maxWidth = dp(170f).toInt(); ellipsize = android.text.TextUtils.TruncateAt.END
        }
        label = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12f).toInt(), dp(6f).toInt(), dp(12f).toInt(), dp(6f).toInt())
            background = GradientDrawable().apply { cornerRadius = dp(14f); setColor(Color.argb(225, 6, 16, 32)) }
            addView(mainText); addView(subText)
            visibility = View.GONE
        }
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            addView(bubble); addView(label, LinearLayout.LayoutParams(-2, -2).apply { marginStart = dp(6f).toInt(); marginEnd = dp(6f).toInt() })
        }

        params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            // Never takes focus or the keyboard; touches outside the bubble go to the app underneath.
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = prefs.getInt("x", 0); y = prefs.getInt("y", dp(140f).toInt())
        }

        // Drag to move; a tap or long-press without moving acts instead.
        var downX = 0f; var downY = 0f; var startX = 0; var startY = 0; var moved = false; var downAt = 0L
        val longPress = Runnable { if (!moved) { moved = true; onLongPress() } }
        bubble.setOnTouchListener { v, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { downX = e.rawX; downY = e.rawY; startX = params.x; startY = params.y; moved = false
                    downAt = e.eventTime; v.postDelayed(longPress, 600) }
                MotionEvent.ACTION_MOVE -> if (abs(e.rawX - downX) > dp(6f) || abs(e.rawY - downY) > dp(6f)) {
                    if (!moved) v.removeCallbacks(longPress); moved = true
                    params.x = startX + (e.rawX - downX).toInt(); params.y = startY + (e.rawY - downY).toInt()
                    runCatching { wm.updateViewLayout(row, params) } }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> { v.removeCallbacks(longPress)
                    if (moved) snap(row)
                    else if (e.action == MotionEvent.ACTION_UP && e.eventTime - downAt < 600) {
                        // First tap: show the details. Tap again while they're showing: the Daily Quest.
                        if (label.visibility == View.VISIBLE) { label.visibility = View.GONE; onTap() } else peek()
                    } }
            }
            true
        }
        root = row
    }

    /** Show the details beside the bubble for a few seconds, on the side away from the screen edge. */
    private fun peek(ms: Long = 4_000) {
        val row = root ?: return
        val onRight = params.x > context.resources.displayMetrics.widthPixels / 2
        if ((row.getChildAt(0) === bubble) == onRight) { row.removeView(bubble); if (onRight) row.addView(bubble) else row.addView(bubble, 0) }
        label.visibility = View.VISIBLE
        if (onRight) params.x = maxOf(0, params.x - label.measuredWidth.coerceAtLeast(dp(120f).toInt()))
        runCatching { wm.updateViewLayout(row, params) }
        row.removeCallbacks(unpeek); row.postDelayed(unpeek, ms)
    }
    private val unpeek = Runnable { root?.let { row -> label.visibility = View.GONE; snap(row) } }

    /** Snap to the nearest side edge and remember the spot. */
    private fun snap(v: View) {
        val screenW = context.resources.displayMetrics.widthPixels
        v.post {
            params.x = if (params.x + v.width / 2 < screenW / 2) 0 else screenW - v.width
            params.y = params.y.coerceIn(dp(40f).toInt(), context.resources.displayMetrics.heightPixels - v.height - dp(40f).toInt())
            runCatching { wm.updateViewLayout(v, params) }
            prefs.edit().putInt("x", params.x).putInt("y", params.y).apply()
        }
    }

    /** Show [state], or hide when null. Cheap when nothing changed. */
    fun render(state: State?) {
        if (state == null || !enabled || !Settings.canDrawOverlays(context)) { hide(); return }
        if (root == null) build()
        val v = root!!
        if (state != shown) {
            mainText.text = state.main
            subText.text = state.sub ?: ""; subText.visibility = if (state.sub.isNullOrBlank()) View.GONE else View.VISIBLE
            (label.background as GradientDrawable).setStroke(dp(1f).toInt(), toneColor(state.tone))
            bubble.color = toneColor(state.tone)
            bubble.progress = state.progress
            shown = state
        }
        if (v.parent == null) runCatching { wm.addView(v, params) }
    }

    /** A brief reward ("+15 ◆ Daily cleared", "Level 4"): the ring turns green and the details show. */
    @Volatile private var flashUntil = 0L
    private var flashState: State? = null
    fun flash(text: String, sub: String? = null, ms: Long = 4_000) {
        flashState = State(text, sub, "reward", 1f); flashUntil = System.currentTimeMillis() + ms
        pulse()
        if (root?.parent != null) { render(flashState); peek(ms) }
    }
    /** What to draw: a running flash wins over the normal state. */
    fun withFlash(state: State?): State? =
        if (state != null && System.currentTimeMillis() < flashUntil) flashState else state

    /** One gentle pulse to catch the eye, without a sound or a pop-up. */
    fun pulse() {
        val v = root?.let { bubble } ?: return
        v.animate().cancel()
        v.animate().scaleX(1.15f).scaleY(1.15f).setDuration(160).withEndAction {
            v.animate().scaleX(1f).scaleY(1f).setDuration(260).start()
        }.start()
    }

    fun hide() {
        root?.let { if (it.parent != null) runCatching { wm.removeView(it) } }
        shown = null
    }
}
