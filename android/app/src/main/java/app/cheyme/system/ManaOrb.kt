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
 * (crystal, hourglass, daggers, the System's "!", flame, quest list); a segmented outer ring is the second meter (pass time
 * or boss HP); gains float up out of it as game numbers. Drawn with gradients only (no blur), and
 * animated at ~30 fps only while it's on screen.
 */
class ManaOrb(context: Context) : View(context) {

    /** Line-art icons in the System window's style (thin glowing strokes, angular, no fills). */
    enum class Icon { CRYSTAL, HOURGLASS, BLADES, ALERT, FLAME, QUEST }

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
    private val iconLine = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeJoin = Paint.Join.ROUND; strokeCap = Paint.Cap.ROUND }
    private val mote = Paint(Paint.ANTI_ALIAS_FLAG)
    // Cinzel Bold, the display face of the System windows (SIL OFL, licenses/Cinzel-OFL.txt)
    private val cinzel = runCatching { androidx.core.content.res.ResourcesCompat.getFont(context, R.font.cinzel_bold) }.getOrNull()
    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER; typeface = cinzel; letterSpacing = 0.06f }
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

    // room below the orb for its System tag ("[ 87 ]"), and at the sides for the tag and the crackle
    override fun onMeasure(w: Int, h: Int) = setMeasuredDimension((orbSize + 2 * pad + dp(14f)).toInt(), (orbSize + headroom + dp(26f)).toInt())

    private fun a(c: Int, alpha: Float) = Color.argb((alpha.coerceIn(0f, 1f) * 255).toInt(), Color.red(c), Color.green(c), Color.blue(c))
    /* ---------- the Statue of God (the System's face; private canon art, liquid orb fallback) ---------- */

    private val face: android.graphics.Bitmap? = runCatching {
        context.assets.open("system-window/canon/art/statue.webp").use(android.graphics.BitmapFactory::decodeStream)
    }.getOrNull()
    // Where its eyes are in that image (fractions of width/height), so they can glow in the state's colour.
    private val eyes = listOf(0.14f to 0.283f, 0.61f to 0.11f)
    private val facePaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private var tintedFor = 0

    private fun drawFace(c: Canvas, cx: Float, cy: Float, r: Float, pulse: Float) {
        val f = face ?: return
        val scale = 2 * r / f.width
        facePaint.shader = android.graphics.BitmapShader(f, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply {
            setLocalMatrix(android.graphics.Matrix().apply { setScale(scale, scale); postTranslate(cx - r, cy - r) })
        }
        // Re-tint the statue to the state's colour (its own blue when calm): luminance times the colour.
        if (tintedFor != color) {
            val rr = Color.red(color) / 255f; val gg = Color.green(color) / 255f; val bb = Color.blue(color) / 255f
            val lum = floatArrayOf(0.30f, 0.59f, 0.11f)
            facePaint.colorFilter = android.graphics.ColorMatrixColorFilter(android.graphics.ColorMatrix(floatArrayOf(
                lum[0] * rr * 2.0f, lum[1] * rr * 2.0f, lum[2] * rr * 2.0f, 0f, 8f,
                lum[0] * gg * 2.0f, lum[1] * gg * 2.0f, lum[2] * gg * 2.0f, 0f, 8f,
                lum[0] * bb * 2.0f, lum[1] * bb * 2.0f, lum[2] * bb * 2.0f, 0f, 14f,
                0f, 0f, 0f, 1f, 0f)))
            tintedFor = color
        }
        c.drawCircle(cx, cy, r, facePaint)
        // vignette so it sits inside the orb, and a darker band under the number
        glass.shader = RadialGradient(cx, cy, r, intArrayOf(a(Color.BLACK, 0f), a(Color.BLACK, 0.05f), a(Color.BLACK, 0.6f)),
            floatArrayOf(0f, 0.62f, 1f), Shader.TileMode.CLAMP)
        c.drawCircle(cx, cy, r, glass)
        // the eyes: two glowing points that breathe, faster when something's urgent
        for ((ex, ey) in eyes) {
            val x = cx - r + ex * 2 * r; val y = cy - r + ey * 2 * r; val gr = dp(5f + 3f * pulse)
            mote.shader = RadialGradient(x, y, gr, intArrayOf(a(Color.WHITE, 0.95f), a(lighten(color, 0.4f), 0.75f), a(color, 0f)),
                floatArrayOf(0f, 0.3f, 1f), Shader.TileMode.CLAMP)
            c.drawCircle(x, y, gr, mote)
        }
        mote.shader = null
        // a thin glass highlight and rim
        glass.shader = RadialGradient(cx - r * 0.35f, cy - r * 0.45f, r * 0.5f, a(Color.WHITE, 0.16f), a(Color.WHITE, 0f), Shader.TileMode.CLAMP)
        c.drawCircle(cx, cy, r, glass)
        rim.color = a(lighten(color, 0.4f), 0.9f); c.drawCircle(cx, cy, r, rim)
    }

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

        if (face != null) { drawFace(c, cx, cy, r, pulse); systemSkin(c, cx, cy, r) }
        else {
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

        }

        // segmented outer ring (pass time / boss HP): 12 notched segments
        (ring ?: if (face != null) fill else null)?.let { p ->
            val box = RectF(cx - r - dp(5f), cy - r - dp(5f), cx + r + dp(5f), cy + r + dp(5f))
            val n = 12; val gap = 6f; val each = 360f / n
            for (i in 0 until n) {
                val lit = (i + 1) / n.toFloat() <= p + 0.001f || (i / n.toFloat() < p && p < (i + 1) / n.toFloat())
                seg.color = if (lit) lighten(color, 0.15f) else a(Color.WHITE, 0.14f)
                c.drawArc(box, -90f + i * each + gap / 2, each - gap, false, seg)
            }
        }

        // the icon: over the statue, a small System icon box at the lower right; otherwise big in the centre
        if (face != null) {
            val bx = cx + r * 0.62f; val by = cy + r * 0.62f; val h = dp(9.5f); val k = dp(3f)
            path.reset(); path.moveTo(bx - h + k, by - h); path.lineTo(bx + h, by - h); path.lineTo(bx + h, by + h - k)
            path.lineTo(bx + h - k, by + h); path.lineTo(bx - h, by + h); path.lineTo(bx - h, by - h + k); path.close()
            mote.color = Color.argb(225, 4, 10, 22); c.drawPath(path, mote)
            stroke(c) { c.drawPath(path, it) }
            drawIcon(c, bx, by, h * 0.6f, pulse)
        } else drawIcon(c, cx, cy - (if (badge.isBlank()) 0f else dp(5f)), r * 0.42f, pulse)

        crackle(c, cx, cy, r + dp(8f))
        // the counter, in a System tag under the orb (the window's notched frame, red/cyan edges, glowing text)
        if (badge.isNotBlank()) tag(c, cx, cy + r + dp(15f), badge)

        // rising numbers
        val now = System.currentTimeMillis()
        floaters.removeAll { now - it.born > 1600 }
        for (f in floaters) {
            val k = (now - f.born) / 1600f
            text.textSize = dp(14f); text.color = a(Color.WHITE, 1 - k * k)
            text.setShadowLayer(dp(4f), 0f, 0f, a(f.color, 1 - k * k))
            c.drawText("[${f.text}]", cx, cy - r - dp(4f) - k * (headroom - dp(4f)), text)
            text.clearShadowLayer()
        }
    }

    /* ---------- the System window's skin, from the anime references ---------- */

    /** Scan lines across the face, and the window's red/cyan split edge around it. */
    private fun systemSkin(c: Canvas, cx: Float, cy: Float, r: Float) {
        clip.reset(); clip.addCircle(cx, cy, r, Path.Direction.CW)
        c.save(); c.clipPath(clip)
        mote.shader = null; mote.color = a(Color.WHITE, 0.07f)
        var y = cy - r; val step = dp(2.6f)
        while (y < cy + r) { c.drawRect(cx - r, y, cx + r, y + dp(0.6f), mote); y += step }
        // a slow bright band drifting down, like a refresh line
        val band = cy - r + ((t * 0.35f) % 1f) * 2 * r
        glass.shader = LinearGradient(0f, band - dp(6f), 0f, band + dp(6f), intArrayOf(a(color, 0f), a(lighten(color, 0.6f), 0.22f), a(color, 0f)),
            null, Shader.TileMode.CLAMP)
        c.drawRect(cx - r, band - dp(6f), cx + r, band + dp(6f), glass); glass.shader = null
        c.restore()
        rim.strokeWidth = dp(1.2f)
        rim.color = Color.argb(150, 255, 70, 110); c.drawCircle(cx - dp(1.3f), cy, r, rim)
        rim.color = Color.argb(150, 60, 220, 255); c.drawCircle(cx + dp(1.3f), cy, r, rim)
        rim.color = a(Color.rgb(226, 238, 255), 0.9f); c.drawCircle(cx, cy, r, rim)
        rim.strokeWidth = dp(1.4f)
    }

    private val rnd = java.util.Random()
    /** Electric crackle along the top of the ring, like the lightning on the window's top and bottom edges. Re-strikes ~10×/s. */
    private fun crackle(c: Canvas, cx: Float, cy: Float, rr: Float) {
        rnd.setSeed((t * 10f).toLong())
        val from = -150f + rnd.nextFloat() * 30f; val span = 50f + rnd.nextFloat() * 50f
        path.reset()
        val n = 14
        for (i in 0..n) {
            val ang = Math.toRadians((from + span * i / n).toDouble())
            val j = if (i == 0 || i == n) 0f else (rnd.nextFloat() - 0.5f) * dp(5f)
            val x = cx + (rr + j) * cos(ang).toFloat(); val y = cy + (rr + j) * sin(ang).toFloat()
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        iconLine.strokeWidth = dp(3.2f); iconLine.color = a(color, 0.28f); c.drawPath(path, iconLine)
        iconLine.strokeWidth = dp(1f); iconLine.color = a(lighten(color, 0.85f), 0.9f); c.drawPath(path, iconLine)
    }

    /** A small System frame (two cut corners) holding [s] in glowing Jost. */
    private fun tag(c: Canvas, cx: Float, cy: Float, s: String) {
        text.textSize = dp(10.5f)
        val w = text.measureText(s) / 2 + dp(7f); val h = dp(8f); val k = dp(3f)
        path.reset(); path.moveTo(cx - w + k, cy - h); path.lineTo(cx + w, cy - h); path.lineTo(cx + w, cy + h - k)
        path.lineTo(cx + w - k, cy + h); path.lineTo(cx - w, cy + h); path.lineTo(cx - w, cy - h + k); path.close()
        mote.shader = null; mote.color = Color.argb(225, 4, 12, 26); c.drawPath(path, mote)
        rim.strokeWidth = dp(1f)
        c.save(); c.translate(-dp(1f), 0f); rim.color = Color.argb(140, 255, 70, 110); c.drawPath(path, rim); c.restore()
        c.save(); c.translate(dp(1f), 0f); rim.color = Color.argb(140, 60, 220, 255); c.drawPath(path, rim); c.restore()
        rim.color = a(Color.rgb(226, 238, 255), 0.9f); c.drawPath(path, rim); rim.strokeWidth = dp(1.4f)
        text.color = Color.WHITE; text.setShadowLayer(dp(3f), 0f, 0f, lighten(color, 0.3f))
        c.drawText(s, cx, cy + dp(3.7f), text); text.clearShadowLayer()
    }

    /** Glowing line art: each stroke is drawn twice, a wide faint glow under a thin bright core. */
    private fun stroke(c: Canvas, draw: (Paint) -> Unit) {
        iconLine.strokeWidth = dp(4f); iconLine.color = a(color, 0.35f); draw(iconLine)
        iconLine.strokeWidth = dp(1.4f); iconLine.color = a(lighten(color, 0.75f), 0.98f); draw(iconLine)
    }

    private fun drawIcon(c: Canvas, cx: Float, cy: Float, s: Float, pulse: Float) {
        path.reset()
        when (icon) {
            Icon.CRYSTAL -> {   // faceted mana crystal, outline and facets only
                path.moveTo(cx, cy - s); path.lineTo(cx + s * 0.62f, cy - s * 0.3f); path.lineTo(cx, cy + s)
                path.lineTo(cx - s * 0.62f, cy - s * 0.3f); path.close()
                path.moveTo(cx - s * 0.62f, cy - s * 0.3f); path.lineTo(cx + s * 0.62f, cy - s * 0.3f)
                path.moveTo(cx - s * 0.25f, cy - s * 0.3f); path.lineTo(cx, cy + s); path.lineTo(cx + s * 0.25f, cy - s * 0.3f)
                path.moveTo(cx - s * 0.25f, cy - s * 0.3f); path.lineTo(cx, cy - s); path.lineTo(cx + s * 0.25f, cy - s * 0.3f)
                stroke(c) { c.drawPath(path, it) }
            }
            Icon.HOURGLASS -> {   // angular frame, sand trickling
                path.moveTo(cx - s * 0.62f, cy - s); path.lineTo(cx + s * 0.62f, cy - s)
                path.moveTo(cx - s * 0.62f, cy + s); path.lineTo(cx + s * 0.62f, cy + s)
                path.moveTo(cx - s * 0.48f, cy - s); path.lineTo(cx, cy - s * 0.08f); path.lineTo(cx + s * 0.48f, cy - s)
                path.moveTo(cx - s * 0.48f, cy + s); path.lineTo(cx, cy + s * 0.08f); path.lineTo(cx + s * 0.48f, cy + s)
                stroke(c) { c.drawPath(path, it) }
                val k = (t * 0.6f) % 1f
                mote.color = a(lighten(color, 0.8f), 1 - k); c.drawCircle(cx, cy + s * 0.08f + k * s * 0.7f, dp(1f), mote)
                mote.color = a(lighten(color, 0.6f), 0.8f); c.drawRect(cx - s * 0.3f, cy + s * 0.78f, cx + s * 0.3f, cy + s * 0.92f, mote)
            }
            Icon.BLADES -> {   // twin daggers, crossed: blade, guard, grip
                for (d in listOf(1f, -1f)) {
                    path.moveTo(cx - s * 0.85f * d, cy + s * 0.85f); path.lineTo(cx + s * 0.7f * d, cy - s * 0.7f)
                    path.lineTo(cx + s * 0.85f * d, cy - s * 0.95f)
                    path.moveTo(cx - s * 0.55f * d, cy + s * 0.25f); path.lineTo(cx - s * 0.2f * d, cy + s * 0.6f)
                }
                stroke(c) { c.drawPath(path, it) }
            }
            Icon.ALERT -> {   // the System's "!" in its circle, as in the window header
                stroke(c) { p -> c.drawCircle(cx, cy, s * 0.98f, p); c.drawLine(cx, cy - s * 0.5f, cx, cy + s * 0.12f, p) }
                mote.color = a(lighten(color, 0.8f), 1f); c.drawCircle(cx, cy + s * 0.48f, dp(1.6f), mote)
            }
            Icon.FLAME -> {   // line-art flame, flickering
                val f = 1f + 0.08f * sin(t * 9f) + 0.05f * sin(t * 13f)
                path.moveTo(cx, cy - s * f); path.cubicTo(cx + s * 0.85f, cy - s * 0.1f, cx + s * 0.7f, cy + s, cx, cy + s)
                path.cubicTo(cx - s * 0.7f, cy + s, cx - s * 0.85f, cy - s * 0.1f, cx, cy - s * f)
                path.moveTo(cx, cy - s * 0.15f * f); path.cubicTo(cx + s * 0.35f, cy + s * 0.35f, cx + s * 0.25f, cy + s * 0.8f, cx, cy + s * 0.8f)
                path.cubicTo(cx - s * 0.25f, cy + s * 0.8f, cx - s * 0.35f, cy + s * 0.35f, cx, cy - s * 0.15f * f)
                stroke(c) { c.drawPath(path, it) }
            }
            Icon.QUEST -> {   // the Daily Quest window: a frame with three objective rows and boxes
                path.moveTo(cx - s * 0.75f, cy - s * 0.85f); path.lineTo(cx + s * 0.75f, cy - s * 0.85f)
                path.lineTo(cx + s * 0.75f, cy + s * 0.85f); path.lineTo(cx - s * 0.75f, cy + s * 0.85f); path.close()
                for (k in 0 until 3) {
                    val y = cy - s * 0.42f + k * s * 0.42f
                    path.moveTo(cx - s * 0.45f, y); path.lineTo(cx + s * 0.15f, y)
                    path.addRect(cx + s * 0.3f, y - s * 0.12f, cx + s * 0.52f, y + s * 0.12f, Path.Direction.CW)
                }
                stroke(c) { c.drawPath(path, it) }
            }
        }
        if (urgent) { mote.color = a(color, 0.14f * pulse); c.drawCircle(cx, cy, s * 1.35f, mote) }
    }
}
