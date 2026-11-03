package app.cheyme.system

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Restart the Watcher after a reboot. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED && Permissions.ready(context)) WatcherService.start(context)
    }
}
