package app.cheyme.system

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Restart the Watcher after a reboot. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action !in setOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED)) return
        WatchdogReceiver.schedule(context)   // a reboot clears alarms, so the watchdog is planned again here
        if (Permissions.ready(context)) WatcherService.start(context)
    }
}
