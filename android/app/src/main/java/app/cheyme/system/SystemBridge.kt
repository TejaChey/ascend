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
    @JavascriptInterface fun dailyCleared(): Boolean = ledger.dailyCleared().also {
        if (it) app.cheyme.system.guild.GuildSync.get(context).kick(1_500)   // the live race: tell the Guild now
        if (it) WatcherService.instance?.flash("+15", null)
    }

    /** Mana loot from a Gate. Returns how much was actually added after the daily cap. */
    @JavascriptInterface fun earn(amount: Int): Int {
        val room = ledger.earnRoom()
        val paid = ledger.earn(amount)
        DebugLog.add(context, "Mana", "earn asked=$amount paid=$paid room=$room")
        return paid
    }

    /** Extra Mana still allowed today (the daily cap, minus what was already earned). */
    @JavascriptInterface fun earnRoom(): Int = ledger.earnRoom()

    /** The window quests and which are done today (docs/05 §1.2). The phone pops each window up when it opens. */
    @JavascriptInterface fun setWindowAlerts(json: String) = WindowAlerts.save(context, json)

    /** Daily Quest arrival time, minutes after midnight. */
    @JavascriptInterface fun arrival(): Int = ledger.arrivalMinutes
    @JavascriptInterface fun setArrival(minutes: Int) { ledger.arrivalMinutes = minutes }

    /** The quest engine reports today's progress, so the companion can show "Daily 2/4". */
    @JavascriptInterface fun reportDaily(done: Int, total: Int) = ledger.reportDaily(done, total)

    /** A Gate (focus session) started or ended. [until] is epoch ms as a string ("0" when it ends). */
    @JavascriptInterface fun reportGate(until: String, boss: String, hpPct: Int) =
        ledger.reportGate(until.toDoubleOrNull()?.toLong() ?: 0L, boss, hpPct)

    /** The next "Still here?" of a Gate falls due at [at] (epoch ms as a string; "0" for none). The Watcher posts it once. */
    @JavascriptInterface fun reportCheckin(at: String) {
        val t = at.toDoubleOrNull()?.toLong() ?: 0L
        ledger.reportCheckin(t)
        GateCheckIns.schedule(context, t)   // an exact alarm, so it rings on time with the phone locked
    }

    /** A brief reward on the companion: "Level 4", "+30 Gold"… */
    @JavascriptInterface fun flash(text: String, sub: String) { WatcherService.instance?.flash(text, sub.ifBlank { null }) }

    /** The companion pill on/off (Settings). */
    @JavascriptInterface fun companionOn(): Boolean = context.getSharedPreferences("companion", Context.MODE_PRIVATE).getBoolean("on", true)
    @JavascriptInterface fun setCompanion(on: Boolean) {
        context.getSharedPreferences("companion", Context.MODE_PRIVATE).edit().putBoolean("on", on).apply()
    }

    /* ---------- The Lantern and Re-entry ---------- */

    /** Light the Lantern. Returns how many times it's been lit in the last 30 days, or -1 when the limit (2 in 30 days) is reached. */
    @JavascriptInterface fun lightLantern(): Int = ledger.lightLantern()
    @JavascriptInterface fun putOutLantern() = ledger.putOutLantern()
    /** JSON: lit, until, usesIn30d, nextAllowedAt (0 = allowed now). A string, because a bridge can't return an object. */
    @JavascriptInterface fun lanternStatus(): String = ledger.lanternStatus().toString()

    /** The in-app update (friends build): whether this build can update, and whether a newer one is ready (JSON). */
    @JavascriptInterface fun updateInfo(): String = AppUpdate.statusJson(context)

    /** Download the newer build and hand it to Android's installer. Returns a line for the screen. */
    @JavascriptInterface fun startUpdate(): String = AppUpdate.start(context)

    /** Open Android's package installer on the downloaded update (the pop-up calls this once the download is checked). */
    @JavascriptInterface fun installUpdate(): String = AppUpdate.install(context)

    /** The app's version name, for the Settings About row. */
    @JavascriptInterface fun appInfo(): String {
        val info = context.packageManager.getPackageInfo(context.packageName, 0)
        return org.json.JSONObject().put("version", info.versionName ?: "").toString()
    }

    /**
     * "Start over on this phone": clears the Mana ledger and Lantern history, then closes the app, so no service
     * (the watcher keeps its own copy in memory) writes the old state back. The Guild, permissions and the AI key stay.
     */
    @JavascriptInterface fun startOver() {
        context.getSharedPreferences("mana", Context.MODE_PRIVATE).edit().clear().commit()
        android.os.Process.killProcess(android.os.Process.myPid())
    }
    /** Over other apps: open Ascend on the Lantern page. Nothing is lit here. */
    @JavascriptInterface fun openLantern() {
        onOpen()
        context.startActivity(Intent(context, MainActivity::class.java)
            .putExtra(MainActivity.EXTRA_FULL, true)
            .putExtra(MainActivity.EXTRA_PAGE, "lantern")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP))
    }
    @JavascriptInterface fun reentryCleared(): Boolean = ledger.reentryCleared().also {
        if (it) WatcherService.instance?.flash("RETURNED", null)
    }

    /** Opens the dialer with the number filled in; you press call (no call permission needed). */
    @JavascriptInterface fun dial(number: String) {
        context.startActivity(Intent(Intent.ACTION_DIAL, android.net.Uri.parse("tel:" + number.filter { it.isDigit() || it == '+' }))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    /* ---------- Drain apps and sites (your Contract) ---------- */

    @JavascriptInterface fun drainList(): String = Drain.toJson()

    /** Minutes in Drain apps per game day for the last [days] days, oldest first, today last: [{"day","minutes"}]. */
    @JavascriptInterface fun drainHistory(days: Int): String = org.json.JSONArray(
        ledger.drainHistory(days.coerceIn(1, 30)).map { org.json.JSONObject().put("day", it.first.toString()).put("minutes", it.second) }
    ).toString()

    /** Apps you could add: everything with a home-screen icon, minus the never-blockable ones. */
    @JavascriptInterface fun installedApps(): String {
        val pm = context.packageManager
        val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val list = pm.queryIntentActivities(launcher, 0)
            .map { it.activityInfo.packageName to it.loadLabel(pm).toString() }
            .distinctBy { it.first }
            .filter { it.first !in Drain.NEVER && it.first !in Drain.apps }
            .sortedBy { it.second.lowercase() }
        return org.json.JSONArray(list.map { org.json.JSONObject().put("pkg", it.first).put("label", it.second) }).toString()
    }

    /** Returns an error message, or "" when added. */
    @JavascriptInterface fun addDrainApp(pkg: String, label: String, cost: Int): String = Drain.addApp(pkg, label, cost) ?: ""
    @JavascriptInterface fun addDrainSite(host: String, cost: Int): String = Drain.addSite(host, cost) ?: ""
    @JavascriptInterface fun removeDrain(key: String) = Drain.requestRemove(key)
    @JavascriptInterface fun cancelRemoveDrain(key: String) = Drain.cancelRemove(key)

    /** Open the full System (e.g. from the Penalty Zone window, to clear the Daily Quest). */
    @JavascriptInterface fun openSystem() {
        onOpen()
        context.startActivity(Intent(context, MainActivity::class.java)
            .putExtra(MainActivity.EXTRA_FULL, true)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP))
    }
}
