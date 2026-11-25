package app.cheyme.system

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * The window alarm. It wakes the Watcher, which shows the pop-up; if the Watcher can't be woken, the alert goes
 * out as a notification instead. Either way it plans the next window.
 */
class WindowAlertReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val woke = runCatching {
            ctx.startForegroundService(Intent(ctx, WatcherService::class.java).setAction(WindowAlerts.ACTION_CHECK))
        }.isSuccess
        if (!woke) WindowAlerts.checkNow(ctx)
        WindowAlerts.scheduleNext(ctx)
    }
}
