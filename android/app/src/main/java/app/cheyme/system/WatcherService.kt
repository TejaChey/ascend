package app.cheyme.system

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * The Watcher (docs/06 §2.1): polls the foreground app every second. When a Drain app
 * comes to the front, the System window appears over it. "Enter" lets you in until you
 * leave that app; "Leave" sends you home.
 */
class WatcherService : Service(), OverlayController.Listener {

    companion object {
        const val ACTION_TEST = "app.cheyme.system.TEST"
        const val EXTRA_VARIANT = "variant"
        private const val CHANNEL = "watcher"
        fun start(ctx: Context) = ctx.startForegroundService(Intent(ctx, WatcherService::class.java))
        fun test(ctx: Context, variant: String) = ctx.startForegroundService(
            Intent(ctx, WatcherService::class.java).setAction(ACTION_TEST).putExtra(EXTRA_VARIANT, variant))
    }

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var overlay: OverlayController
    private lateinit var usage: UsageStatsManager
    private var lastForeground: String? = null
    private lateinit var ledger: ManaLedger
    private lateinit var power: PowerManager

    /** A Gate Pass: the app stays open until [until], even if you step out and come back (docs/11 §5.1). */
    private class Pass(val until: Long, val intention: String)
    private val passes = mutableMapOf<String, Pass>()   // package → its pass

    private val tick = object : Runnable {
        override fun run() {
            poll()
            handler.postDelayed(this, 1000)
        }
    }

    override fun onCreate() {
        super.onCreate()
        overlay = OverlayController(this).also { it.listener = this }
        usage = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        ledger = ManaLedger(ManaLedger.prefs(this))
        power = getSystemService(PowerManager::class.java)
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "The System is watching", NotificationManager.IMPORTANCE_MIN))
        val n: Notification = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_system)
            .setContentTitle("[DETECTION ACTIVE]")
            .setContentText("The System is watching your Drain apps.")
            .setOngoing(true)
            .build()
        ServiceCompat.startForeground(this, 1, n,
            if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0)
        handler.post(tick)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_TEST) {
            // Test pop-up: wait 5s so you can switch to any app first, then appear over it.
            val v = intent.getStringExtra(EXTRA_VARIANT) ?: "arrived"
            handler.postDelayed({ overlay.show(v) }, 5000)
        }
        return START_STICKY
    }

    private fun poll() {
        val now = System.currentTimeMillis()
        val events = usage.queryEvents(now - 10_000, now)
        val e = UsageEvents.Event()
        var fg: String? = null
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED) fg = e.packageName
        }
        val changed = fg != null && fg != lastForeground
        if (fg != null) lastForeground = fg
        val cur = lastForeground ?: return
        // A System window belongs to the Drain app it was shown over: if you move to another app
        // (the shade, Settings, a call), it goes away instead of following you.
        if (changed && overlay.isShowing && overlay.shownFor != null && overlay.shownFor != cur && cur != packageName) overlay.hide()
        val label = Drain.label(cur) ?: return

        // Inside a Drain app on a pass, with the screen on: every second costs Mana.
        val pass = passes[cur]
        if (pass != null && pass.until > now && power.isInteractive && !overlay.isShowing) {
            ledger.spend(1, Drain.cost(cur))
            if (ledger.sealed()) {                       // ran dry mid-pass: the wall comes down now
                passes.remove(cur)
                showWall(cur, label)
                return
            }
        }
        if (!changed || overlay.isShowing) return

        when {
            ledger.sealed() -> { passes.remove(cur); showWall(cur, label) }
            pass != null && pass.until > now -> return   // inside the time you chose
            pass != null -> {                            // it ran out while you were elsewhere
                passes.remove(cur)
                overlay.show("passend", mapOf("app" to label, "intent" to pass.intention), cur)
            }
            else -> overlay.show("drain", mapOf("app" to label), cur)
        }
    }

    /** Penalty Zone first (it lifts with the Daily Quest), otherwise the 0-crystal wall (lifts at 04:00). */
    private fun showWall(pkg: String, label: String) =
        overlay.show(if (ledger.inPenalty) "pzone" else "mana", mapOf("app" to label), pkg)

    override fun onEnter() = onEnterFor(5, "")

    override fun onEnterFor(minutes: Int, intention: String) {
        val pkg = lastForeground ?: return
        val until = System.currentTimeMillis() + minutes.coerceIn(1, 60) * 60_000L
        passes[pkg] = Pass(until, intention)
        handler.postAtTime({ expire(pkg, until) }, android.os.SystemClock.uptimeMillis() + (until - System.currentTimeMillis()))
    }

    /** Pass time is up. If you're still in the app, show what you wrote; otherwise it shows next time you open it. */
    private fun expire(pkg: String, until: Long) {
        val pass = passes[pkg] ?: return
        if (pass.until != until) return                  // replaced by a newer pass (+5 min)
        if (lastForeground != pkg) return
        if (overlay.isShowing) { handler.postDelayed({ expire(pkg, until) }, 5_000); return }
        passes.remove(pkg)
        overlay.show("passend", mapOf("app" to (Drain.label(pkg) ?: ""), "intent" to pass.intention), pkg)
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        overlay.hide()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
