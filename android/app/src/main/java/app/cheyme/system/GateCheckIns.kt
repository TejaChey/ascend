package app.cheyme.system

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat

/**
 * "Still here?" for a focus Gate (docs/15 T05). The app tells the Watcher when the next check-in falls due. At that moment,
 * and only within its five minutes, the Watcher posts one quiet notification. Answering happens in the app, where the page
 * counts the block; after five minutes the page treats it as missed.
 */
object GateCheckIns {
    /** How long a check-in stays answerable after it falls due (the same five minutes the page allows). */
    const val WINDOW_MS = 5 * 60_000L
    private const val CHANNEL = "gate-checkins"
    private const val NOTIFY_ID = 0x5ca1

    /** Post when the check-in has fallen due, inside its window, and this due time hasn't been posted yet. */
    fun shouldPost(now: Long, due: Long, posted: Long): Boolean =
        due > 0 && due != posted && now >= due && now < due + WINDOW_MS

    /** The quiet notification. Tapping it opens the app, where the Gate's dungeon page holds the "Still here?". */
    fun post(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Gate check-ins (quiet)", NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(ctx, NOTIFY_ID,
            Intent(ctx, MainActivity::class.java).putExtra(MainActivity.EXTRA_FULL, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_system)
            .setContentTitle("[Still here?]")
            .setContentText("[Open the Gate and hold to answer. You have five minutes.]")
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setAutoCancel(true)
            .setContentIntent(open)
            .build()
        nm.notify(NOTIFY_ID, n)
    }
}
