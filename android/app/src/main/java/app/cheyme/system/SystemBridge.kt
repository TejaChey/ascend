package app.cheyme.system

import android.content.Context
import android.content.Intent
import android.webkit.JavascriptInterface

/**
 * What the System windows (HTML) can ask the phone, as window.System.*.
 * Added to both the full-app WebView and the over-app overlay.
 */
class SystemBridge(private val context: Context, private val onOpen: () -> Unit = {}) {
    private val ledger = ManaLedger(ManaLedger.prefs(context))

    /** Mana and penalty state as JSON (see ManaLedger.toJson). */
    @JavascriptInterface fun state(): String = ledger.toJson()

    /** The Daily Quest was cleared in the app. Returns true the first time each day. */
    @JavascriptInterface fun dailyCleared(): Boolean = ledger.dailyCleared()

    /** Mana loot from a Gate. Returns how much was actually added after the daily cap. */
    @JavascriptInterface fun earn(amount: Int): Int = ledger.earn(amount)

    /** Daily Quest arrival time, minutes after midnight. */
    @JavascriptInterface fun arrival(): Int = ledger.arrivalMinutes
    @JavascriptInterface fun setArrival(minutes: Int) { ledger.arrivalMinutes = minutes }

    /** Open the full System (e.g. from the Penalty Zone window, to clear the Daily Quest). */
    @JavascriptInterface fun openSystem() {
        onOpen()
        context.startActivity(Intent(context, MainActivity::class.java)
            .putExtra(MainActivity.EXTRA_FULL, true)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP))
    }
}
