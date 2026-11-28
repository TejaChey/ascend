package app.cheyme.system

import android.annotation.SuppressLint
import android.content.Context
import androidx.core.graphics.PathParser
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import kotlin.math.abs

/**
 * Kaisel, the companion (docs/07 D2: "the floating quick-action bubble"), as a living Mana orb
 * ([ManaOrb]). Chat-head behaviour: drag anywhere, it springs to the nearest edge; idle, it tucks half
 * off the edge and dims; drag it to the bottom centre to hide it for an hour. Tap fans out three icon
 * buttons (Daily Quest, Lantern, the System). No text pop-ups: changes show in the orb itself and gains
 * float up out of it.
 */
class CompanionPill(
    private val context: Context,
    private val onQuest: () -> Unit,
    private val onLantern: () -> Unit,
    private val onSystem: () -> Unit,
) {
    /** What the orb shows. See [ManaOrb] for each field. */
    data class State(val icon: ManaOrb.Icon, val fill: Float, val ring: Float?, val badge: String, val tone: String) {
        val urgent get() = tone == "low" || tone == "penalty"
    }

    private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val prefs = context.getSharedPreferences("companion", Context.MODE_PRIVATE)
    private val metrics get() = context.resources.displayMetrics
    private var root: LinearLayout? = null
    private lateinit var orb: ManaOrb
    private lateinit var fan: LinearLayout
    private lateinit var params: WindowManager.LayoutParams
    private var lastTouch = System.currentTimeMillis()

    var enabled: Boolean
        get() = prefs.getBoolean("on", true)
        set(v) { prefs.edit().putBoolean("on", v).apply(); if (!v) hide() }
    private val snoozed get() = System.currentTimeMillis() < prefs.getLong("snoozeUntil", 0)

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, metrics)

    private fun toneColor(tone: String) = when (tone) {
        "low", "penalty" -> Color.rgb(255, 64, 96)
        "warn" -> Color.rgb(255, 196, 70)
        "lantern" -> Color.rgb(255, 170, 80)
        "reward" -> Color.rgb(63, 224, 160)
        else -> Color.rgb(80, 165, 255)
    }

    /**
     * A quick-action button in the fan: a quiet dark tile with a hairline edge and cut corners, holding one icon.
     * The icons are from Supericons (Lucide: quest and system, drawn as a stroke; MingCute: the lantern, a fill),
     * each parsed once from its SVG path data, so onDraw only draws.
     */
    private inner class FanButton(val kind: String, val action: () -> Unit) : View(context) {
        private val size = dp(40f).toInt()
        private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(236, 7, 13, 24) }
        private val edge = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = dp(1f); color = Color.argb(40, 150, 190, 235) }
        // Icon ink, in 24-unit space: a 2-unit stroke is 1.5dp at the 18dp icon size.
        private val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; strokeWidth = 2f; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND
            color = if (kind == "lantern") Color.rgb(255, 170, 80) else Color.rgb(214, 224, 238)
        }
        private val p = Path()
        private val glyph = Path()                       // the icon, in its 24-unit grid, parsed once
        private val fillInk = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL; color = Color.rgb(255, 170, 80) }
        init {
            setOnClickListener { collapse(); action() }
            when (kind) {
                "quest" -> listOf(   // Lucide scroll-text: a parchment with two lines of text
                    "M15 12h-5", "M15 8h-5", "M19 17V5a2 2 0 0 0-2-2H4",
                    "M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3")
                    .forEach { glyph.addPath(PathParser.createPathFromPathData(it)) }
                "lantern" -> glyph.addPath(PathParser.createPathFromPathData(   // MingCute lantern: a filled round lantern with tassels
                    "M12 2a1 1 0 0 1 .993.883L13 3v1h1a1 1 0 0 1 .993.883L15 5h1a1 1 0 0 1 .997.924c.696.278 1.341.614 1.922 1.001C20.726 8.13 22 9.905 22 12s-1.274 3.87-3.081 5.075c-1.125.75-2.493 1.31-4.004 1.627l-.415.08V21a1 1 0 0 1-1.993.117L12.5 21v-2.009c-.166.006-.332.009-.5.009l-.25-.002-.25-.007V21a1 1 0 0 1-1.993.117L9.5 21v-2.218c-1.675-.297-3.192-.89-4.419-1.707C3.274 15.87 2 14.095 2 12s1.274-3.87 3.081-5.075a10.49 10.49 0 0 1 1.922-1.001 1 1 0 0 1 .877-.917L8 5h1a1 1 0 0 1 .883-.993L10 4h1V3a1 1 0 0 1 1-1m0 5.16c-.34.222-.818.572-1.293 1.047C9.817 9.098 9 10.36 9 12s.816 2.902 1.707 3.793A8.13 8.13 0 0 0 12 16.839a8.04 8.04 0 0 0 1.293-1.046C14.183 14.902 15 13.64 15 12s-.816-2.902-1.707-3.793A8.133 8.133 0 0 0 12 7.161m-3.308.296A9.078 9.078 0 0 0 6.19 8.589C4.74 9.556 4 10.781 4 12c0 1.219.74 2.444 2.19 3.41a9.08 9.08 0 0 0 2.502 1.134C7.795 15.45 7 13.932 7 12c0-1.932.795-3.45 1.692-4.544m6.616 0C16.205 8.55 17 10.068 17 12c0 1.932-.795 3.45-1.692 4.544a9.081 9.081 0 0 0 2.501-1.133C19.26 14.444 20 13.219 20 12c0-1.219-.74-2.444-2.19-3.41a9.079 9.079 0 0 0-2.502-1.134"))
                else -> {   // Lucide layout-dashboard: four panels in a grid
                    for ((x, y, w, h) in listOf(listOf(3f, 3f, 7f, 9f), listOf(14f, 3f, 7f, 5f), listOf(14f, 12f, 7f, 9f), listOf(3f, 16f, 7f, 5f)))
                        glyph.addRoundRect(RectF(x, y, x + w, y + h), 1f, 1f, Path.Direction.CW)
                }
            }
        }
        override fun onMeasure(w: Int, h: Int) = setMeasuredDimension(size, size)
        override fun onDraw(c: Canvas) {
            val w = size.toFloat(); val k = dp(6f); val i = dp(1f)
            // cut-corner tile with a hairline edge
            p.reset(); p.moveTo(k, i); p.lineTo(w - i, i); p.lineTo(w - i, w - k); p.lineTo(w - k, w - i)
            p.lineTo(i, w - i); p.lineTo(i, k); p.close()
            c.drawPath(p, fill); c.drawPath(p, edge)
            // the glyph, drawn on the 24-unit grid centred in the tile
            val box = dp(18f); val u = box / 24f; val o = (w - box) / 2f
            c.save(); c.translate(o, o); c.scale(u, u)
            if (kind == "lantern") c.drawPath(glyph, fillInk) else c.drawPath(glyph, ink)
            c.restore()
        }
    }
    @SuppressLint("ClickableViewAccessibility")
    private fun build() {
        orb = ManaOrb(context)
        fan = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; visibility = View.GONE
            val lp = { LinearLayout.LayoutParams(-2, -2).apply { marginStart = dp(4f).toInt(); topMargin = dp(18f).toInt() } }
            addView(FanButton("quest", onQuest), lp()); addView(FanButton("lantern", onLantern), lp()); addView(FanButton("system", onSystem), lp())
        }
        val row = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; addView(orb); addView(fan) }

        params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            // Never takes focus or the keyboard; touches outside it go to the app underneath.
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        ).apply { gravity = Gravity.TOP or Gravity.START }
        place()

        var downX = 0f; var downY = 0f; var startX = 0; var startY = 0; var moved = false
        orb.setOnTouchListener { _, e ->
            lastTouch = System.currentTimeMillis(); undock()
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { downX = e.rawX; downY = e.rawY; startX = params.x; startY = params.y; moved = false }
                MotionEvent.ACTION_MOVE -> if (moved || abs(e.rawX - downX) > dp(6f) || abs(e.rawY - downY) > dp(6f)) {
                    moved = true; collapse()
                    params.x = startX + (e.rawX - downX).toInt(); params.y = startY + (e.rawY - downY).toInt()
                    runCatching { wm.updateViewLayout(row, params) } }
                MotionEvent.ACTION_UP -> when {
                    // Dropped at the bottom centre: hide for an hour.
                    moved && e.rawY > metrics.heightPixels * 0.86f && abs(e.rawX - metrics.widthPixels / 2f) < metrics.widthPixels * 0.25f -> {
                        prefs.edit().putLong("snoozeUntil", System.currentTimeMillis() + 3_600_000L).apply()
                        params.x = startX; params.y = startY; remember(); hide()
                    }
                    moved -> spring(row)
                    else -> if (fan.visibility == View.VISIBLE) collapse() else expand()
                }
                MotionEvent.ACTION_CANCEL -> if (moved) spring(row)
            }
            true
        }
        root = row
    }

    private val onRight get() = params.x + orbW / 2 > metrics.widthPixels / 2
    /** The orb's width before it has been laid out (matches ManaOrb.onMeasure). */
    private val orbW get() = if (orb.width > 0) orb.width else (dp(58f) + 2 * dp(4f) + dp(14f)).toInt()

    /*
     * Where it sits is saved as a side (left / right) and how far down the screen (0–1), not as pixels:
     * a spot saved while the phone was sideways (2800 px wide) put it off the right edge in portrait.
     */
    private var placedFor = 0
    private fun remember() {
        val h = (metrics.heightPixels - orbW).coerceAtLeast(1)
        prefs.edit().putBoolean("right", onRight).putFloat("yf", (params.y.toFloat() / h).coerceIn(0f, 1f))
            .remove("x").remove("y").apply()
    }
    private fun place() {
        val w = metrics.widthPixels; val h = metrics.heightPixels
        // older builds saved pixels: keep the side they meant
        val right = if (prefs.contains("right")) prefs.getBoolean("right", true) else prefs.getInt("x", w) > 0
        val yf = if (prefs.contains("yf")) prefs.getFloat("yf", 0.08f)
            else prefs.getInt("y", dp(140f).toInt()).toFloat() / (h - orbW).coerceAtLeast(1)
        if (::fan.isInitialized) fan.visibility = View.GONE
        docked = false; if (::orb.isInitialized) orb.dim = false
        params.x = if (right) w - orbW else 0
        params.y = (yf * (h - orbW)).toInt().coerceIn(dp(40f).toInt(), (h - orbW - dp(40f).toInt()).coerceAtLeast(dp(40f).toInt()))
        placedFor = w * 10_000 + h
    }

    /** Tap: the three buttons fan out on the side away from the edge. */
    private fun expand() {
        val row = root ?: return
        val right = onRight
        if ((row.getChildAt(0) === orb) == right) { row.removeView(orb); if (right) row.addView(orb) else row.addView(orb, 0) }
        fan.visibility = View.VISIBLE
        fan.measure(View.MeasureSpec.UNSPECIFIED, View.MeasureSpec.UNSPECIFIED)
        if (right) params.x = metrics.widthPixels - orb.width - fan.measuredWidth
        runCatching { wm.updateViewLayout(row, params) }
        fan.alpha = 0f; fan.translationX = if (right) dp(20f) else -dp(20f)
        fan.animate().alpha(1f).translationX(0f).setDuration(180).start()
        row.removeCallbacks(autoCollapse); row.postDelayed(autoCollapse, 4_000)
    }
    private val autoCollapse = Runnable { collapse() }
    private fun collapse() {
        val row = root ?: return
        if (fan.visibility != View.VISIBLE) return
        fan.visibility = View.GONE
        if (onRight || params.x > 0) params.x = metrics.widthPixels - orb.width
        runCatching { wm.updateViewLayout(row, params) }
    }

    /** Spring to the nearest side edge (overshoot, then settle) and remember the spot. */
    private fun spring(v: View) {
        val target = if (params.x + orb.width / 2 < metrics.widthPixels / 2) 0 else metrics.widthPixels - orb.width
        params.y = params.y.coerceIn(dp(40f).toInt(), metrics.heightPixels - v.height - dp(40f).toInt())
        val from = params.x
        android.animation.ValueAnimator.ofFloat(0f, 1f).apply {
            duration = 320; interpolator = android.view.animation.OvershootInterpolator(1.6f)
            addUpdateListener { params.x = (from + (target - from) * (it.animatedValue as Float)).toInt(); runCatching { wm.updateViewLayout(v, params) } }
            doOnEnd { remember() }
        }.start()
    }
    private fun android.animation.ValueAnimator.doOnEnd(f: () -> Unit) = addListener(object : android.animation.AnimatorListenerAdapter() {
        override fun onAnimationEnd(animation: android.animation.Animator) = f()
    })

    /** Idle for a while: tuck half off the edge and dim, so it's there without being in the way. */
    private var docked = false
    private fun dock() {
        val row = root ?: return
        if (docked || fan.visibility == View.VISIBLE) return
        docked = true; orb.dim = true
        params.x = if (onRight) metrics.widthPixels - orb.width / 2 else -orb.width / 2
        runCatching { wm.updateViewLayout(row, params) }
    }
    private fun undock() {
        val row = root ?: return
        if (!docked) return
        docked = false; orb.dim = false
        params.x = if (params.x > 0) metrics.widthPixels - orb.width else 0
        runCatching { wm.updateViewLayout(row, params) }
    }

    /**
     * Why render(null) last hid it, for the bubble-disappears bug: logged once per change, not every
     * tick, so a day of normal "screen off" hides doesn't bury the one that matters.
     */
    private var lastHideReason: String? = null
    private fun logHide(reason: String) { if (reason != lastHideReason) { lastHideReason = reason; DebugLog.add(context, "Companion", "hidden: $reason") } }
    private fun logShown() { if (lastHideReason != null) { DebugLog.add(context, "Companion", "showing again"); lastHideReason = null } }

    /** Show [state], or hide when null. */
    fun render(state: State?) {
        if (state == null) { logHide("the Watcher has nothing to show right now"); hide(); return }
        if (!enabled) { logHide("turned off in Settings"); hide(); return }
        if (snoozed) { logHide("snoozed (dragged to the bottom)"); hide(); return }
        if (!Settings.canDrawOverlays(context)) { logHide("the \"display over other apps\" permission is off"); hide(); return }
        logShown()
        if (root == null) build()
        val v = root!!
        if (placedFor != metrics.widthPixels * 10_000 + metrics.heightPixels) {
            // isAttachedToWindow, not v.parent: if the OS ever force-removed the window (the permission
            // above being revoked mid-session, for one), parent can go stale while attachment doesn't.
            place(); if (v.isAttachedToWindow) runCatching { wm.updateViewLayout(v, params) }
        }
        orb.icon = state.icon; orb.fill = state.fill; orb.ring = state.ring; orb.badge = state.badge
        orb.color = toneColor(state.tone); orb.urgent = state.urgent
        if (!v.isAttachedToWindow) {
            try { wm.addView(v, params); DebugLog.add(context, "Companion", "added to the screen") }
            catch (e: Exception) { DebugLog.add(context, "Companion", "addView failed: ${e.message}") }
        }
        // Something is running (a pass, a Gate, urgent state): stay out. Otherwise tuck away after 6 s idle.
        if (state.ring != null || state.urgent) undock()
        else if (System.currentTimeMillis() - lastTouch > 6_000) dock()
    }

    /** A gain floats up out of the orb ("+15", "LV 4") with a pulse. */
    fun flash(text: String, tone: String = "reward") {
        if (root == null) return
        undock(); lastTouch = System.currentTimeMillis()
        orb.float(text, toneColor(tone)); pulse()
    }

    /** One gentle pulse, without a sound or a pop-up. */
    fun pulse() {
        if (root == null) return
        orb.animate().cancel()
        orb.animate().scaleX(1.15f).scaleY(1.15f).setDuration(160).withEndAction {
            orb.animate().scaleX(1f).scaleY(1f).setDuration(260).start()
        }.start()
    }

    fun hide() {
        root?.let { if (it.parent != null) runCatching { wm.removeView(it) } }
    }
}
