package app.cheyme.system

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat

/**
 * "Still here?" for a Gate (docs/15 T05; every Gate over 20 minutes since 2026-12). The app tells the Watcher when the next
 * check-in falls due. At that moment, and only within its five minutes, the Watcher posts one notification that rings and
 * vibrates, lights the screen and shows on the lock screen, so it is heard with the phone locked in a pocket or a drawer.
 * Answering happens in the app, where the page counts the block; after five minutes the page treats it as missed.
 * The Lantern silences it (the Watcher doesn't post while it is lit).
 */
object GateCheckIns {
    /** How long a check-in stays answerable after it falls due (the same five minutes the page allows). */
    const val WINDOW_MS = 5 * 60_000L
    /** Check-ins come every 20 minutes (Gates.CHECKIN_EVERY on the page). */
    const val EVERY_MS = 20 * 60_000L
    // A channel's importance can't be raised once a phone has it, so the loud one has a new id; the old quiet one is removed.
    private const val CHANNEL = "gate-checkins-alert"
    private const val OLD_CHANNEL = "gate-checkins"
    private const val NOTIFY_ID = 0x5ca1

    /** Post when the check-in has fallen due, inside its window, and this due time hasn't been posted yet. */
    fun shouldPost(now: Long, due: Long, posted: Long): Boolean =
        due > 0 && due != posted && now >= due && now < due + WINDOW_MS

    /** Post the alert if a check-in is due now and hasn't been posted (the Watcher's tick and the alarm both call this; whichever
     *  is first posts it, once). Returns whether it posted. */
    fun fireIfDue(ctx: Context, now: Long = System.currentTimeMillis()): Boolean {
        val ledger = ManaLedger(ManaLedger.prefs(ctx))
        val due = ledger.checkinAt()
        val gate = ledger.gate()
        if (gate == null || !shouldPost(now, due, ledger.checkinPosted())) return false
        ledger.markCheckinPosted(due)
        // The next one is 20 minutes later while the Gate runs. Set it here, so it rings even if this one is never answered
        // and the app stays closed (the page sets the same time again when it is answered).
        val next = due + EVERY_MS
        if (next < gate.until) { ledger.reportCheckin(next); schedule(ctx, next) }
        if (ledger.lanternLit) return false
        post(ctx)
        DebugLog.add(ctx, "Cheyme", "Gate: Still here? is due (alert)")
        return true
    }

    /** An exact alarm at the next check-in, so the alert rings on time with the phone locked and idle (Doze pauses the
     *  Watcher's own loop). [at] 0 cancels it. */
    fun schedule(ctx: Context, at: Long) {
        val am = ctx.getSystemService(android.app.AlarmManager::class.java)
        val pi = PendingIntent.getBroadcast(ctx, NOTIFY_ID, Intent(ctx, GateCheckInReceiver::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        if (at <= System.currentTimeMillis()) { am.cancel(pi); return }
        val exact = if (android.os.Build.VERSION.SDK_INT >= 31) am.canScheduleExactAlarms() else true
        val ok = exact && runCatching { am.setExactAndAllowWhileIdle(android.app.AlarmManager.RTC_WAKEUP, at, pi) }.isSuccess
        if (!ok) am.setAndAllowWhileIdle(android.app.AlarmManager.RTC_WAKEUP, at, pi)
    }

    /** The alert: sound, vibration, heads-up, and the full text on the lock screen. Tapping it opens the Gate in the app,
     *  where the "Still here?" is held to answer. It goes away by itself when the five minutes are up. */
    fun post(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.deleteNotificationChannel(OLD_CHANNEL)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Gate check-ins (Still here?)", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Rings during a Gate every 20 minutes. Answer within five minutes or that block adds no boss damage."
            setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION),
                android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION_EVENT)
                    .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            enableVibration(true); vibrationPattern = longArrayOf(0, 350, 200, 350)
            lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
        })
        val open = PendingIntent.getActivity(ctx, NOTIFY_ID,
            Intent(ctx, MainActivity::class.java).putExtra(MainActivity.EXTRA_FULL, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_system)
            .setContentTitle("[Still here?]")
            .setContentText("[Open the Gate and hold to answer. You have five minutes.]")
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)                     // heads-up on Android 7 and older too
            .setDefaults(NotificationCompat.DEFAULT_SOUND or NotificationCompat.DEFAULT_VIBRATE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)               // the whole text on the lock screen
            .setTimeoutAfter(WINDOW_MS)                                        // gone once it can't be answered
            .setAutoCancel(true)
            .setContentIntent(open)
            .build()
        nm.notify(NOTIFY_ID, n)
    }
}
