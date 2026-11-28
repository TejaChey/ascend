package app.cheyme.system

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock

/**
 * The watchdog (T02): an alarm every 15 minutes that restarts the Watcher if a battery manager killed it.
 * Inexact on purpose (no exact-alarm permission needed); Doze lets it through about once per 9 minutes.
 */
class WatchdogReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (Permissions.ready(context) && WatcherService.instance == null) {
            runCatching { WatcherService.start(context) }
                .onSuccess { DebugLog.add(context, "Cheyme", "watchdog restarted the watcher") }
                .onFailure { DebugLog.add(context, "Cheyme", "watchdog could not restart the watcher: ${it.javaClass.simpleName}") }
        }
        schedule(context)   // the next one; always one alarm, since every schedule replaces the last
    }

    companion object {
        private const val REQUEST = 7
        private const val EVERY_MS = 15 * 60_000L

        /** Plans the next check [delayMs] from now. One PendingIntent, so calling it again replaces the alarm. */
        fun schedule(ctx: Context, delayMs: Long = EVERY_MS) {
            val am = ctx.getSystemService(AlarmManager::class.java)
            val pi = PendingIntent.getBroadcast(ctx, REQUEST, Intent(ctx, WatchdogReceiver::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + delayMs, pi)
        }
    }
}
