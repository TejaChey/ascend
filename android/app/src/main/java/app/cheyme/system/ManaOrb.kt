package app.cheyme.system

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.util.TypedValue
import android.view.Choreographer
import android.view.View
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * The companion's face: a Diablo-style Mana orb. Glowing liquid fills it to your Mana level and
 * sloshes; crystal motes rise through it; a vector icon in the middle says what's happening
 * (crystal, hourglass, swords, chains, flame); a segmented outer ring is the second meter (pass time
 * or boss HP); gains float up out of it as game numbers. Drawn with gradients only (no blur), and
 * animated at ~30 fps only while it's on screen.
 */
class ManaOrb(context: Context) : View(context) {

    enum class Icon { CRYSTAL, HOURGLASS, SWORDS, CHAINS, FLAME, SCROLL }

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics)

    val orbSize = dp(58f)
    private val headroom = dp(30f)          // space above the orb for rising numbers
    private val pad = dp(4f)

    /** Liquid level 0–1 (Mana left). */
    var fill = 1f; set(v) { field = v.coerceIn(0f, 1f) }
    /** Outer ring 0–1, or null for no ring. */
    var ring: Float? = null
    var icon = Icon.CRYSTAL
    /** Small counter under the icon ("87", "3:42", "2/4"); blank for none. */
    var badge = ""
    /** Base colour of the liquid, ring and glow. */
    var color = Color.rgb(96, 176, 255)
    /** Faster, brighter pulsing when something needs attention (low Mana, Penalty Zone). */
    var urgent = false
    /** Dimmed (docked at the edge). */
    var dim = false; set(v) { if (field != v) { field = v; animate().alpha(if (v) 0.55f else 1f).setDuration(250).start() } }

    private val liquid = Paint(Paint.ANTI_ALIAS_FLAG)
    private val glass = Paint(Paint.ANTI_ALIAS_FLAG)
    private val glow = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rim = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = dp(1.4f) }
    private val seg = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = dp(3f); strokeCap = Paint.Cap.BUTT }
    private val iconFill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val iconLine = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeJoin = Paint.Join.ROUND; strokeCap = Paint.Cap.ROUND }
    private val mote = Paint(Paint.ANTI_ALIAS_FLAG)
    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER; isFakeBoldText = true }
    private val badgeBg = Paint(Paint.ANTI_ALIAS_FLAG)
    private val clip = Path()
    private val path = Path()

    /* ---------- rising numbers ("+15", "LV 4") ---------- */
    private class Floater(val text: String, val color: Int, val born: Long)
    private val floaters = mutableListOf<Floater>()
    fun float(text: String, color: Int = Color.rgb(63, 224, 160)) { floaters += Floater(text, color, System.currentTimeMillis()) }

    /* ---------- animation loop: ~30 fps while attached ---------- */
    private var t = 0f
    private var lastFrame = 0L
    private var shownFill = fill               // eased toward fill so drains and refills slosh, not jump
    private val tick = object : Choreographer.FrameCallback {
        override fun doFrame(now: Long) {
            if (!isAttachedToWindow) return
            if (now - lastFrame > 32_000_000L) {
                t += (now - lastFrame).coerceAtMost(100_000_000L) / 1e9f
                lastFrame = now
                shownFill += (fill - shownFill) * 0.08f
                invalidate()
            }
            Choreographer.getInstance().postFrameCallback(this)
        }
    }
    override fun onAttachedToWindow() { super.onAttachedToWindow(); lastFrame = System.nanoTime(); Choreographer.getInstance().postFrameCallback(tick) }
    override fun onDetachedFromWindow() { Choreographer.getInstance().removeFrameCallback(tick); super.onDetachedFromWindow() }

    override fun onMeasure(w: Int, h: Int) = setMeasuredDimension((orbSize + 2 * pad).toInt(), (orbSize + headroom + dp(12f)).toInt())

    private fun a(c: Int, alpha: Float) = Color.argb((alpha.coerceIn(0f, 1f) * 255).toInt(), Color.red(c), Color.green(c), Color.blue(c))
    private fun darken(c: Int, f: Float) = Color.rgb((Color.red(c) * (1 - f)).toInt(), (Color.green(c) * (1 - f)).toInt(), (Color.blue(c) * (1 - f)).toInt())
    private fun lighten(c: Int, f: Float) = Color.rgb(
        (Color.red(c) + (255 - Color.red(c)) * f).toInt(), (Color.green(c) + (255 - Color.green(c)) * f).toInt(), (Color.blue(c) + (255 - Color.blue(c)) * f).toInt())

    override fun onDraw(c: Canvas) {
        val cx = width / 2f; val cy = headroom + pad + orbSize / 2f; val r = orbSize / 2f - dp(3f)
        val pulse = if (urgent) 0.5f + 0.5f * sin(t * 6f) else 0.5f + 0.5f * sin(t * 1.6f)

        // outer glow (radial gradient, no blur)
        glow.shader = RadialGradient(cx, cy, r + dp(10f), intArrayOf(a(color, 0.0f), a(color, 0.0f), a(color, 0.28f + 0.22f * pulse), a(color, 0f)),
            floatArrayOf(0f, 0.62f, 0.8f, 1f), Shader.TileMode.CLAMP)
        c.drawCircle(cx, cy, r + dp(10f), glow)

        // dark glass sphere
        glass.shader = RadialGradient(cx - r * 0.3f, cy - r * 0.35f, r * 1.4f, Color.rgb(22, 30, 54), Color.rgb(2, 5, 12), Shader.TileMode.CLAMP)
        c.drawCircle(cx, cy, r, glass)

        // liquid with a moving wave surface, clipped to the sphere
        clip.reset(); clip.addCircle(cx, cy, r - dp(1f), Path.Direction.CW)
        c.save(); c.clipPath(clip)
        // Even full, keep a sliver of glass above the liquid so the wave surface always shows.
        val level = cy + r - 2 * r * (0.08f + 0.8f * shownFill)
        path.reset(); path.moveTo(cx - r, cy + r)
        var x = cx - r
        while (x <= cx + r) {
            val y = level + sin((x / r) * 3.2f + t * 2.4f) * dp(2.2f) + sin((x / r) * 5.1f - t * 1.7f) * dp(1.2f)
            path.lineTo(x, y); x += dp(2f)
        }
        path.lineTo(cx + r, cy + r); path.close()
        // Deep liquid: bright at the surface, dark at the bottom, with a lit surface line.
        liquid.shader = LinearGradient(0f, level, 0f, cy + r, intArrayOf(lighten(color, 0.3f), color, darken(color, 0.65f)),
            floatArrayOf(0f, 0.35f, 1f), Shader.TileMode.CLAMP)
        c.drawPath(path, liquid)
        liquid.shader = null; liquid.style = Paint.Style.STROKE; liquid.strokeWidth = dp(1.2f); liquid.color = a(Color.WHITE, 0.55f)
        path.reset(); x = cx - r
        while (x <= cx + r) {
            val y = level + sin((x / r) * 3.2f + t * 2.4f) * dp(2.2f) + sin((x / r) * 5.1f - t * 1.7f) * dp(1.2f)
            if (x == cx - r) path.moveTo(x, y) else path.lineTo(x, y); x += dp(2f)
        }
        c.drawPath(path, liquid); liquid.style = Paint.Style.FILL
        // inner shadow toward the edge, so it reads as a sphere, not a disc
        glass.shader = RadialGradient(cx, cy, r, intArrayOf(a(Color.BLACK, 0f), a(Color.BLACK, 0f), a(Color.BLACK, 0.45f)),
            floatArrayOf(0f, 0.7f, 1f), Shader.TileMode.CLAMP)
        c.drawCircle(cx, cy, r, glass)
        // crystal motes rising through the liquid
        for (i in 0 until 7) {
            val ph = (t * 0.25f + i * 0.143f) % 1f
            val my = cy + r - ph * 2 * r
            if (my < level) continue
            val mx = cx + sin(i * 2.3f + t * 0.8f) * r * 0.55f
            mote.color = a(Color.WHITE, 0.55f * (1 - ph))
            c.drawCircle(mx, my, dp(1.1f + (i % 3) * 0.4f), mote)
        }
        c.restore()

        // glass highlight and rim
        glass.shader = RadialGradient(cx - r * 0.35f, cy - r * 0.45f, r * 0.55f, a(Color.WHITE, 0.32f), a(Color.WHITE, 0f), Shader.TileMode.CLAMP)
        c.drawCircle(cx, cy, r, glass)
        rim.color = a(lighten(color, 0.4f), 0.9f); c.drawCircle(cx, cy, r, rim)

        // segmented outer ring (pass time / boss HP): 12 notched segments
        ring?.let { p ->
            val box = RectF(cx - r - dp(5f), cy - r - dp(5f), cx + r + dp(5f), cy + r + dp(5f))
            val n = 12; val gap = 6f; val each = 360f / n
            for (i in 0 until n) {
                val lit = (i + 1) / n.toFloat() <= p + 0.001f || (i / n.toFloat() < p && p < (i + 1) / n.toFloat())
                seg.color = if (lit) lighten(color, 0.15f) else a(Color.WHITE, 0.14f)
                c.drawArc(box, -90f + i * each + gap / 2, each - gap, false, seg)
            }
        }

        // the icon
        drawIcon(c, cx, cy - (if (badge.isBlank()) 0f else dp(5f)), r * 0.42f, pulse)

        // badge under the icon
        if (badge.isNotBlank()) {
            text.textSize = dp(10.5f); text.color = Color.WHITE
            text.setShadowLayer(0f, 0f, 0f, 0)
            val bw = text.measureText(badge) + dp(8f); val by = cy + r * 0.48f
            badgeBg.color = a(Color.BLACK, 0.45f)
            c.drawRoundRect(cx - bw / 2, by - dp(8f), cx + bw / 2, by + dp(4f), dp(6f), dp(6f), badgeBg)
            c.drawText(badge, cx, by + dp(1.5f), text)
        }

        // rising numbers
        val now = System.currentTimeMillis()
        floaters.removeAll { now - it.born > 1600 }
        for (f in floaters) {
            val k = (now - f.born) / 1600f
            text.textSize = dp(15f); text.color = a(f.color, 1 - k * k)
            c.drawText(f.text, cx, cy - r - dp(4f) - k * (headroom - dp(4f)), text)
        }
    }

    private fun drawIcon(c: Canvas, cx: Float, cy: Float, s: Float, pulse: Float) {
        val hi = lighten(color, 0.55f)
        iconFill.color = a(Color.WHITE, 0.92f)
        iconLine.color = a(Color.WHITE, 0.95f); iconLine.strokeWidth = dp(1.6f)
        path.reset()
        when (icon) {
            Icon.CRYSTAL -> {   // faceted mana crystal
                path.moveTo(cx, cy - s); path.lineTo(cx + s * 0.62f, cy - s * 0.25f); path.lineTo(cx + s * 0.38f, cy + s * 0.95f)
                path.lineTo(cx - s * 0.38f, cy + s * 0.95f); path.lineTo(cx - s * 0.62f, cy - s * 0.25f); path.close()
                iconFill.shader = LinearGradient(cx - s, cy - s, cx + s, cy + s, Color.WHITE, hi, Shader.TileMode.CLAMP)
                c.drawPath(path, iconFill); iconFill.shader = null
                iconLine.color = a(color, 0.9f); iconLine.strokeWidth = dp(1f)
                c.drawLine(cx, cy - s, cx, cy + s * 0.95f, iconLine)
                c.drawLine(cx - s * 0.62f, cy - s * 0.25f, cx + s * 0.62f, cy - s * 0.25f, iconLine)
                c.drawLine(cx - s * 0.62f, cy - s * 0.25f, cx, cy + s * 0.95f, iconLine)
                c.drawLine(cx + s * 0.62f, cy - s * 0.25f, cx, cy + s * 0.95f, iconLine)
            }
            Icon.HOURGLASS -> {   // with sand falling
                path.moveTo(cx - s * 0.6f, cy - s); path.lineTo(cx + s * 0.6f, cy - s); path.lineTo(cx, cy)
                path.lineTo(cx + s * 0.6f, cy + s); path.lineTo(cx - s * 0.6f, cy + s); path.lineTo(cx, cy); path.close()
                c.drawPath(path, iconLine)
                val sand = 0.35f + 0.25f * ((t * 0.3f) % 1f)
                path.reset(); path.moveTo(cx - s * 0.6f * sand, cy + s - s * sand); path.lineTo(cx + s * 0.6f * sand, cy + s - s * sand)
                path.lineTo(cx + s * 0.55f, cy + s); path.lineTo(cx - s * 0.55f, cy + s); path.close()
                iconFill.color = hi; c.drawPath(path, iconFill)
                c.drawCircle(cx, cy + s * 0.3f * ((t * 3f) % 1f), dp(0.9f), iconFill)
            }
            Icon.SWORDS -> {   // crossed blades
                for (d in listOf(1f, -1f)) {
                    c.drawLine(cx - s * 0.8f * d, cy + s * 0.8f, cx + s * 0.75f * d, cy - s * 0.75f, iconLine)
                    c.drawLine(cx - s * 0.75f * d, cy + s * 0.35f, cx - s * 0.35f * d, cy + s * 0.75f, iconLine)
                }
            }
            Icon.CHAINS -> {   // two interlocked links
                iconLine.color = Color.WHITE; iconLine.strokeWidth = dp(1.8f)
                c.save(); c.rotate(-35f, cx, cy)
                c.drawRoundRect(cx - s * 0.95f, cy - s * 0.32f, cx + s * 0.1f, cy + s * 0.32f, s * 0.32f, s * 0.32f, iconLine)
                c.drawRoundRect(cx - s * 0.1f, cy - s * 0.32f, cx + s * 0.95f, cy + s * 0.32f, s * 0.32f, s * 0.32f, iconLine)
                c.restore()
            }
            Icon.FLAME -> {   // flickering
                val f = 1f + 0.08f * sin(t * 9f) + 0.05f * sin(t * 13f)
                path.moveTo(cx, cy - s * f); path.cubicTo(cx + s * 0.9f, cy - s * 0.1f, cx + s * 0.7f, cy + s, cx, cy + s)
                path.cubicTo(cx - s * 0.7f, cy + s, cx - s * 0.9f, cy - s * 0.1f, cx, cy - s * f)
                iconFill.shader = LinearGradient(cx, cy - s, cx, cy + s, Color.rgb(255, 240, 200), Color.rgb(255, 150, 60), Shader.TileMode.CLAMP)
                c.drawPath(path, iconFill); iconFill.shader = null
            }
            Icon.SCROLL -> {
                c.drawRoundRect(cx - s * 0.6f, cy - s * 0.8f, cx + s * 0.6f, cy + s * 0.8f, s * 0.15f, s * 0.15f, iconLine)
                for (k in 0 until 3) c.drawLine(cx - s * 0.35f, cy - s * 0.35f + k * s * 0.35f, cx + s * 0.35f, cy - s * 0.35f + k * s * 0.35f, iconLine)
            }
        }
        // a soft halo behind urgent icons
        if (urgent) { mote.color = a(Color.WHITE, 0.12f * pulse); c.drawCircle(cx, cy, s * 1.3f, mote) }
        iconLine.color = a(Color.WHITE, 0.95f); iconLine.strokeWidth = dp(1.6f)
    }
}
