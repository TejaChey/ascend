package app.cheyme.system.guild

import android.content.Context
import android.webkit.JavascriptInterface
import app.cheyme.system.ManaLedger
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/**
 * window.Guild in the app's WebView. Reads come from the on-device cache (instant, offline too); writes are queued
 * in the outbox and confirmed in the background (doc 12 §11). The page listens for window.guildChanged().
 */
class GuildBridge(private val context: Context) {
    private val ctx = context.applicationContext
    private val g = GuildSync.get(ctx)
    private val ledger get() = ManaLedger(ManaLedger.prefs(ctx))

    @JavascriptInterface fun state(): String = g.state()
        .put("restDays", JSONArray(ledger.restDays().map { it.toString() }))
        .put("today", ledger.today().toString())
        .toString()

    /** Start using Guilds (registers on the next sync). */
    @JavascriptInterface fun enable() { g.store.put("enabled", "1"); g.kick() }
    @JavascriptInterface fun syncNow() = g.kick()

    @JavascriptInterface fun setCard(json: String) = runCatching { g.setCard(JSONObject(json)) }.isSuccess
    @JavascriptInterface fun create(name: String, colour: String): String = g.createGuild(name.trim().take(24), colour)
    @JavascriptInterface fun join(code: String) = g.join(code)
    @JavascriptInterface fun invite(gid: String) = g.invite(gid)
    @JavascriptInterface fun leave(gid: String) = g.leave(gid)
    @JavascriptInterface fun remove(gid: String, pid: String) = g.remove(gid, pid)
    @JavascriptInterface fun startRaid(gid: String, boss: String) = g.startRaid(gid, boss)
    @JavascriptInterface fun salute(pid: String) = g.salute(pid)
    @JavascriptInterface fun duel(gid: String, pid: String) = g.duel(gid, pid)
    @JavascriptInterface fun answerDuel(id: String, accept: Boolean) = g.answerDuel(id, accept)
    @JavascriptInterface fun cancelDuel(id: String) = g.cancelDuel(id)

    @JavascriptInterface fun settings(): String = g.settings().toString()
    @JavascriptInterface fun setSettings(json: String) = runCatching { g.setSettings(JSONObject(json)) }.isSuccess

    @JavascriptInterface fun declareRest(date: String) = runCatching { ledger.declareRest(LocalDate.parse(date)) }.getOrDefault(false).also { if (it) g.setSettings(g.settings()) }
    @JavascriptInterface fun cancelRest(date: String) = runCatching { ledger.cancelRest(LocalDate.parse(date)) }.getOrDefault(false).also { if (it) g.setSettings(g.settings()) }

    @JavascriptInterface fun recoveryCode(): String = g.recoveryCode() ?: ""
    @JavascriptInterface fun markRecoverySaved() = g.markRecoverySaved()
    /** Sign this phone out: "" when it's done, otherwise why it couldn't. The profile stays on the server. */
    @JavascriptInterface fun logout(): String = g.logout().fold({ "" }, { it.message ?: "Couldn't sign out." })
    @JavascriptInterface fun server(): String = g.url
    @JavascriptInterface fun setServer(url: String) { if (url.startsWith("http")) g.url = url }

    /** Open the Android share sheet with [text] (an invite message), so a code goes straight into WhatsApp and the like. */
    @JavascriptInterface fun share(text: String) {
        val send = android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT, text)
        context.startActivity(android.content.Intent.createChooser(send, "Invite to your Guild").addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    /** The next alert to show in the app (the Watcher shows them over other apps). */
    @JavascriptInterface fun takeAlert(): String = g.takeAlert()?.let { JSONObject().put("kind", it.first).put("text", it.second).toString() } ?: ""

    /** Slow calls run off the main thread; the page hears back through guildChanged() and lastResult(). */
    @Volatile private var result = ""
    @JavascriptInterface fun lastResult(): String = result.also { result = "" }

    @JavascriptInterface fun recover(code: String) = Thread {
        result = g.recover(code).fold({ JSONObject().put("ok", true) }, { JSONObject().put("ok", false).put("message", it.message) }).toString()
    }.start()

    @JavascriptInterface fun deleteProfile() = Thread {
        result = g.deleteProfile().fold({ JSONObject().put("ok", true) }, { JSONObject().put("ok", false).put("message", it.message) }).toString()
    }.start()
}
