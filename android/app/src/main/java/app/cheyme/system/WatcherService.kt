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
    private var allowedPkg: String? = null       // entered after the hold-to-enter gate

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
        if (fg == null || fg == lastForeground) return
        lastForeground = fg
        if (fg != allowedPkg && fg != packageName) allowedPkg = null   // left the app you entered

        val label = Drain.label(fg) ?: return
        if (fg == allowedPkg || overlay.isShowing) return
        overlay.show("drain", mapOf("app" to label, "mana" to "32"))
    }

    override fun onEnter() { allowedPkg = lastForeground }
    override fun onLeave() { allowedPkg = null; handler.removeCallbacks(passEnd) }

    private var passApp = ""
    private var passIntention = ""
    private val passEnd = Runnable {
        // Pass time is up: if they're still in the app, show what they wrote.
        val pkg = allowedPkg ?: return@Runnable
        allowedPkg = null
        if (lastForeground == pkg) overlay.show("passend", mapOf("app" to passApp, "intent" to passIntention))
    }

    override fun onEnterFor(minutes: Int, intention: String) {
        allowedPkg = lastForeground
        passApp = lastForeground?.let { Drain.label(it) } ?: ""
        passIntention = intention
        handler.removeCallbacks(passEnd)
        handler.postDelayed(passEnd, minutes.coerceIn(1, 60) * 60_000L)
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        overlay.hide()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
