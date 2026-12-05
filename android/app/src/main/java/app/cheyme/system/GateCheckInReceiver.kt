package app.cheyme.system

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** The check-in alarm: when a Gate's "Still here?" falls due, ring now, even if the phone is locked and idle. */
class GateCheckInReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) { GateCheckIns.fireIfDue(ctx) }
}
