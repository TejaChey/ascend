package app.cheyme.system.guild

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import app.cheyme.system.DebugLog
import app.cheyme.system.ManaLedger
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.TimeZone

/**
 * The Guild's sync engine (doc 12 §11). Runs on its own thread; the phone works fully offline and this only
 * ever catches up:
 *
 *  1. register once (when you first create or join a Guild),
 *  2. send the outbox in order (every write is idempotent on the server, so retries are always safe),
 *  3. send your snapshot (card + last 14 days) only when it changed,
 *  4. pull what changed since the revisions we hold (delta sync),
 *  5. turn board changes into alerts (overtakes, First Blood, salutes, duels, weekly results).
 *
 * Failures back off 30 s → 15 min with jitter. Polling is every 3 min while your Guild is active and every 15 when
 * it's quiet, only with the screen on and a network up (intervals come from the server's /v1/config).
 */
class GuildSync private constructor(private val ctx: Context) {

    companion object {
        /** Where the Guild server lives (server/README.md). For a local dev server: Settings → Guild server → http://127.0.0.1:8787 with `adb reverse tcp:8787 tcp:8787`. */
        const val DEFAULT_URL = "https://cheyme-guild.cheyme-guild.workers.dev"
        @Volatile private var instance: GuildSync? = null
        fun get(ctx: Context): GuildSync = instance ?: synchronized(this) { instance ?: GuildSync(ctx.applicationContext).also { instance = it } }
        private val ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
    }

    val store = GuildStore(ctx)
    val keys = GuildKeys()
    private val thread = HandlerThread("guild-sync").apply { start() }
    private val bg = Handler(thread.looper)
    private val main = Handler(Looper.getMainLooper())
    private val listeners = mutableSetOf<() -> Unit>()
    private val random = SecureRandom()

    @Volatile var syncing = false; private set
    @Volatile private var nextPollAt = 0L
    @Volatile private var backoff = 0L

    init {
        // Back online: catch up straight away.
        runCatching {
            ctx.getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) { if (enabled) { backoff = 0; kick() } }
            })
        }
    }

    /* ---------- settings and state ---------- */

    val enabled get() = store.get("enabled") == "1"
    val registered get() = store.get("pid") != null
    val pid get() = store.get("pid")
    var url: String
        get() = store.get("url") ?: DEFAULT_URL
        set(v) { store.put("url", v.trimEnd('/')); kick() }

    fun settings(): JSONObject = store.json("settings").apply {
        if (!has("alerts")) put("alerts", true)
        if (!has("salutes")) put("salutes", true)
        if (!has("showObjectives")) put("showObjectives", false)
        if (!has("muteBoard")) put("muteBoard", false)
        if (!has("hide")) put("hide", JSONArray())
        if (!has("showcase")) put("showcase", JSONArray())
    }

    fun setSettings(s: JSONObject) { store.put("settings", s.toString()); store.put("snapHash", null); kick() }

    fun online(): Boolean = runCatching {
        val cm = ctx.getSystemService(ConnectivityManager::class.java)
        cm.getNetworkCapabilities(cm.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
    }.getOrDefault(false)

    fun addListener(l: () -> Unit) { synchronized(listeners) { listeners += l } }
    fun removeListener(l: () -> Unit) { synchronized(listeners) { listeners -= l } }
    private fun changed() = main.post { synchronized(listeners) { listeners.toList() }.forEach { runCatching { it() } } }

    /* ---------- scheduling ---------- */

    /** Run a sync soon (after a write, on reconnect, or when the poll is due). */
    fun kick(delayMs: Long = 0) {
        if (!enabled) return
        bg.removeCallbacks(runSync); bg.postDelayed(runSync, delayMs)
    }

    /** Called every second by the Watcher: poll when due, only with the screen on. */
    fun tick(interactive: Boolean) {
        if (enabled && interactive && !syncing && System.currentTimeMillis() >= nextPollAt) { nextPollAt = Long.MAX_VALUE; kick() }
    }

    private val runSync = Runnable { sync() }

    private fun sync() {
        if (!enabled) return
        if (!online()) { store.put("lastError", "offline"); changed(); nextPollAt = System.currentTimeMillis() + 60_000; return }
        syncing = true; changed()
        try {
            // A profile belongs to one server. On a different one (dev → live), start fresh there.
            if (store.get("pidServer") != url) forgetServer()
            ensureRegistered()
            flushOutbox()
            pushSnapshot()
            pull()
            backoff = 0
            store.put("lastSync", System.currentTimeMillis().toString()); store.put("lastError", null)
            val cfg = store.json("config")
            val active = System.currentTimeMillis() - store.long("lastActivity") < cfg.optLong("activeWindowSec", 1800) * 1000
            nextPollAt = System.currentTimeMillis() + 1000 * if (active) cfg.optLong("pollActiveSec", 180) else cfg.optLong("pollQuietSec", 900)
        } catch (e: HttpError) {
            if (e.code == 401 && e.error == "unknown_player") forgetServer()   // the server doesn't know us: re-register
            if (e.code == 403 && e.error == "invite_required") { needInvite(); return }
            fail(e)
        } catch (e: Exception) {
            fail(e)
        } finally {
            syncing = false; changed()
        }
    }

    /** Drop what belongs to the old server, or to this phone's profile when signing out (identity, code, cache, queue).
     *  Your phone's own days are untouched. */
    private fun forgetServer(why: String = "new server: starting fresh") {
        for (k in listOf("pid", "seq", "snapHash", "salutesSince", "salutesIn", "duels", "rank", "recovery", "recoverySaved", "lastActivity")) store.put(k, null)
        store.writableDatabase.run { delete("guilds", null, null); delete("outbox", null, null) }
        store.put("pidServer", url)
        DebugLog.add(ctx, "Guild", "$why at $url")
    }

    private fun fail(e: Exception) {
        run {
            // Exponential backoff with jitter: 30 s, 1, 2, 4 … up to 15 minutes.
            backoff = (if (backoff == 0L) 30_000L else backoff * 2).coerceAtMost(15 * 60_000L)
            val wait = backoff / 2 + (random.nextDouble() * backoff / 2).toLong()
            nextPollAt = System.currentTimeMillis() + wait
            store.put("lastError", (e.message ?: e.javaClass.simpleName).take(160))
            DebugLog.add(ctx, "Guild", "sync failed (${e.message}); next in ${wait / 1000}s")
        }
    }

    /* ---------- HTTP with signatures (doc 12 §6.3) ---------- */

    class HttpError(val code: Int, val error: String, message: String) : IOException(message)

    private fun sha256(b: ByteArray) = MessageDigest.getInstance("SHA-256").digest(b)
    private fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }
    private fun tzMinutes() = TimeZone.getDefault().getOffset(System.currentTimeMillis()) / 60_000

    @Synchronized private fun nextSeq(): Long { val n = store.long("seq") + 1; store.put("seq", n.toString()); return n }

    private fun call(method: String, path: String, body: JSONObject?, player: String? = pid): JSONObject {
        val text = body?.toString() ?: ""
        val ts = System.currentTimeMillis(); val seq = nextSeq()
        val msg = "$method\n$path\n$ts\n$seq\n${hex(sha256(text.toByteArray()))}"
        val conn = (URL(url + path).openConnection() as HttpURLConnection).apply {
            requestMethod = method; connectTimeout = 10_000; readTimeout = 15_000
            setRequestProperty("content-type", "application/json")
            setRequestProperty("x-player", player ?: "")
            setRequestProperty("x-ts", ts.toString()); setRequestProperty("x-seq", seq.toString())
            setRequestProperty("x-sig", keys.sign(msg.toByteArray()))
            if (text.isNotEmpty()) { doOutput = true; outputStream.use { it.write(text.toByteArray()) } }
        }
        try {
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val out = stream?.bufferedReader()?.use { it.readText() } ?: "{}"
            val json = runCatching { JSONObject(out) }.getOrDefault(JSONObject())
            if (code !in 200..299) throw HttpError(code, json.optString("error", "http_$code"), json.optString("message", "HTTP $code"))
            return json
        } finally { conn.disconnect() }
    }

    /* ---------- 1. register ---------- */

    /** A recovery code like "K7PQ-M2XD-9RTA-WB4N": shown once, kept in your data Export, moves your profile to a new phone. */
    private fun newCode() = (1..16).map { ALPHABET[random.nextInt(ALPHABET.length)] }.chunked(4).joinToString("-") { it.joinToString("") }
    private fun codeHash(code: String) = hex(sha256(code.uppercase().filter { it.isLetterOrDigit() }.toByteArray()))

    fun recoveryCode(): String? = store.get("recovery")

    private fun ensureRegistered() {
        if (registered) return
        keys.ensure()
        val id = GuildKeys.b64u(ByteArray(16).also(random::nextBytes))
        val code = store.get("recovery") ?: newCode().also { store.put("recovery", it) }
        val name = store.json("card").optString("name", "Player").ifBlank { "Player" }
        // Guilds are invite only: a new profile is made with the code of the Join it was made for.
        val invite = store.all().firstOrNull { it.kind == "join" }?.let { JSONObject(it.body).optString("code") } ?: ""
        call("POST", "/v1/register", JSONObject().put("spki", keys.spki()).put("name", name).put("tz", tzMinutes()).put("recoveryHash", codeHash(code))
            .put("invite", invite), id)
        store.put("pid", id)
        DebugLog.add(ctx, "Guild", "registered")
    }

    /** No profile yet and no live invite code: Guilds are invite only. Whatever was queued is undone, syncing stops until
     *  the player joins with a friend's code, and they are told why (once, not on every retry). */
    private fun needInvite() {
        val triedCode = store.all().any { it.kind == "join" }
        while (true) { val op = store.next() ?: break; store.done(op.id); rollback(op) }
        store.put("enabled", null); store.put("lastError", null)
        alert("error", if (triedCode) "[That invite code is wrong or has expired. Ask your friend for a new one.]"
                       else "[Guilds are invite only. Ask a friend for their Guild's invite code and join with it.]", force = true)
        DebugLog.add(ctx, "Guild", "sign-up needs an invite code")
        changed()
    }

    /** Move an existing profile to this phone with its recovery code (doc 12 §4.3). Blocking: call off the main thread. */
    fun recover(code: String): Result<String> = runCatching {
        keys.delete(); keys.ensure()
        val r = call("POST", "/v1/recover", JSONObject().put("spki", keys.spki()).put("code", code), "recover-000000000000")
        store.put("pid", r.getString("id")); store.put("recovery", code.uppercase()); store.put("enabled", "1"); store.put("snapHash", null)
        store.put("recoverySaved", "1")
        kick(); r.getString("id")
    }

    /* ---------- 2. the outbox ---------- */

    private fun flushOutbox() {
        while (true) {
            val op = store.next() ?: return
            try {
                val res = call(op.method, op.path, JSONObject(op.body))
                applyResult(op, JSONObject(op.body), res)
                store.done(op.id)
            } catch (e: HttpError) {
                when {
                    e.code == 409 && e.error == "replay" -> { store.put("seq", (store.long("seq") + 1000).toString()); store.retried(op.id, e.error); throw e }
                    e.code == 401 && e.error == "unknown_player" -> { store.put("pid", null); store.retried(op.id, e.error); throw e }
                    e.code == 429 || e.code >= 500 -> { store.retried(op.id, e.error); throw e }
                    else -> {   // the server said no for good (expired code, full Guild…): drop it and tell the player
                        store.done(op.id)
                        alert("error", "[${op.label ?: "That"} didn't go through: ${e.message}]", force = true)
                        rollback(op)
                    }
                }
            }
        }
    }

    /** What a confirmed action changes locally (the invite code a new Guild comes with, and so on). */
    private fun applyResult(op: GuildStore.Op, body: JSONObject, res: JSONObject) {
        when (op.kind) {
            "create", "invite" -> {
                val gid = res.optString("id").ifEmpty { body.optString("gid") }
                store.guild(gid)?.let { g -> store.putGuild(g.put("invite", res.getJSONObject("invite")).put("pending", false), null) }
            }
            "join" -> alert("join", "[You have joined ${res.optString("name", "the Guild")}.]", force = true)
        }
    }

    /** Undo an optimistic change the server refused. */
    private fun rollback(op: GuildStore.Op) {
        val body = JSONObject(op.body)
        if (op.kind == "create") store.dropGuild(body.optString("id"))
    }

    /* ---------- 3. your snapshot ---------- */

    private fun pushSnapshot() {
        val ledger = ManaLedger(ManaLedger.prefs(ctx))
        val raw = store.json("card")
        val focus = raw.optJSONObject("focus") ?: JSONObject()
        val s = settings(); val hide = s.optJSONArray("hide") ?: JSONArray()
        val hidden = (0 until hide.length()).map { hide.getString(it) }.toSet()
        val (streak, best) = ledger.streaks()
        val card = JSONObject()
            .put("form", raw.optInt("form", 0)).put("level", raw.optInt("level", 1)).put("title", raw.optString("title"))
            .put("shadows", if ("shadows" in hidden) JSONArray() else raw.optJSONArray("shadows") ?: JSONArray())
            .put("bosses", raw.optJSONArray("bosses") ?: JSONArray())
            .put("titles", raw.optJSONArray("titles") ?: JSONArray())
            .put("showcase", raw.optJSONArray("showcase") ?: JSONArray())
            .put("streak", streak).put("best", best)
            .put("duels", raw.optJSONObject("duels") ?: JSONObject().put("w", 0).put("l", 0))
            .put("since", raw.optString("since").ifEmpty { JSONObject.NULL })
        if (s.optBoolean("showObjectives") && raw.optInt("objectives") > 0) card.put("objectives", raw.optInt("objectives"))
        if ("level" in hidden) card.put("level", 1).put("form", 0).put("title", "")

        val days = JSONArray()
        val log = ledger.guildDays(14)
        for (d in log) {
            val date = d.date.toString(); val f = focus.optInt(date, 0)
            when {
                d.status == 'c' && d.clearedAt != null -> days.put(JSONObject().put("d", date).put("s", "c").put("t", d.clearedAt).put("f", f))
                d.status == 'o' -> days.put(JSONObject().put("d", date).put("s", "o").put("f", f))
                f > 0 -> days.put(JSONObject().put("d", date).put("s", "f").put("f", f))
            }
        }
        val snap = JSONObject().put("name", raw.optString("name", "Player").ifBlank { "Player" }).put("tz", tzMinutes()).put("card", card)
            .put("days", days).put("window", JSONObject().put("from", log.first().date.toString()).put("to", log.last().date.toString()))
        val hash = hex(sha256(snap.toString().toByteArray()))
        if (hash == store.get("snapHash")) return
        val res = call("POST", "/v1/me", snap)
        store.put("snapHash", hash); store.put("rank", res.optString("rank", "E"))
    }

    /* ---------- 4. pull, 5. alerts ---------- */

    private fun pull() {
        val res = call("POST", "/v1/sync", JSONObject().put("revs", store.revs()).put("salutesSince", store.long("salutesSince")))
        res.optJSONObject("config")?.let { store.put("config", it.toString()) }
        val me = pid ?: return
        res.optJSONObject("me")?.let { store.put("rank", it.optString("rank", "E")) }
        val lantern = ManaLedger(ManaLedger.prefs(ctx)).lanternLit

        val guilds = res.optJSONArray("guilds") ?: JSONArray()
        if (guilds.length() > 0) store.put("lastActivity", System.currentTimeMillis().toString())
        for (i in 0 until guilds.length()) {
            val g = guilds.getJSONObject(i)
            val old = store.guild(g.getString("id"))
            old?.optJSONObject("invite")?.let { if (!g.has("invite")) g.put("invite", it) }
            if (!lantern) diffAlerts(old, g, me)
            store.putGuild(g, g.optString("rev"))
        }
        val removed = res.optJSONArray("removed") ?: JSONArray()
        for (i in 0 until removed.length()) store.dropGuild(removed.getString(i))

        // Salutes: one quiet line each.
        val salutes = res.optJSONArray("salutes") ?: JSONArray()
        var since = store.long("salutesSince")
        for (i in 0 until salutes.length()) {
            val s = salutes.getJSONObject(i); since = maxOf(since, s.optLong("created"))
            if (settings().optBoolean("salutes") && !lantern) alert("salute", "[${s.optString("name")} salutes you.]")
            store.put("salutesIn", JSONArray(store.array("salutesIn").toString()).put(s).let { a -> JSONArray((maxOf(0, a.length() - 20) until a.length()).map { a.get(it) }) }.toString())
        }
        store.put("salutesSince", since.toString())

        // Duels: new challenges, accepted ones, and results.
        val duels = res.optJSONArray("duels") ?: JSONArray()
        val before = store.array("duels").let { a -> (0 until a.length()).associate { a.getJSONObject(it).let { d -> d.getString("id") to d } } }
        for (i in 0 until duels.length()) {
            val d = duels.getJSONObject(i); val was = before[d.getString("id")]
            val other = if (d.getString("a") == me) d.getString("b") else d.getString("a")
            val name = d.optJSONObject("names")?.optString(other) ?: "A Hunter"
            if (lantern) continue
            when {
                was == null && d.getString("status") == "pending" && d.getString("b") == me -> alert("duel", "[$name challenges you to a 7-day duel.]", force = true)
                was?.optString("status") == "pending" && d.getString("status") == "active" && d.getString("a") == me -> alert("duel", "[$name accepted your duel. It starts tomorrow.]", force = true)
                was?.optString("status") != "done" && d.getString("status") == "done" -> alert("duel", when (d.optString("winner")) {
                    me -> "[Duel won against $name.]"; "draw" -> "[Your duel with $name ended in a draw.]"; else -> "[$name won your duel.]" }, force = true)
            }
        }
        store.put("duels", duels.toString())
    }

    /** Turn the server's Guild JSON into the plain values [GuildAlerts] works on. */
    private fun boardOf(g: JSONObject): GuildAlerts.Board {
        fun list(a: JSONArray?) = (0 until (a?.length() ?: 0)).map { a!!.getJSONObject(it) }
        val names = list(g.optJSONArray("members")).associate { it.getString("id") to it.getString("name") }
        val lw = g.optJSONObject("lastWeek")
        val standings = list(lw?.optJSONArray("standings"))
        return GuildAlerts.Board(
            name = g.optString("name"), week = g.optString("week"),
            rows = list(g.optJSONArray("board")).map { GuildAlerts.Row(it.getString("pid"), if (it.isNull("place")) null else it.getInt("place")) },
            names = names, firstBlood = g.optString("firstBlood").ifEmpty { null }, mostImproved = g.optString("mostImproved").ifEmpty { null },
            lastWeek = lw?.optString("week"), lastWeekPlace = standings.firstOrNull { it.optString("pid") == pid }?.let { if (it.isNull("place")) null else it.getInt("place") },
            crown = (0 until (g.optJSONArray("crown")?.length() ?: 0)).map { g.getJSONArray("crown").getString(it) }.toSet(),
            raid = g.optJSONObject("raid")?.let { r -> GuildAlerts.Raid(r.getString("id"), r.getString("status"), r.optString("name"),
                (0 until (r.optJSONArray("winners")?.length() ?: 0)).map { r.getJSONArray("winners").getString(it) }.toSet()) },
            champions = list(g.optJSONArray("seasonChampions")).map { c ->
                GuildAlerts.Champion(c.getInt("season"), (0 until c.getJSONArray("pids").length()).map { c.getJSONArray("pids").getString(it) }) },
        )
    }

    private fun diffAlerts(old: JSONObject?, new: JSONObject, me: String) {
        val board = boardOf(new)
        val seen = store.array("seasonsSeen").let { a -> (0 until a.length()).map { a.getString(it) }.toSet() }
        val (seasonAlerts, keys) = GuildAlerts.seasons(new.getString("id"), board, me, seen, announce = old != null)
        store.put("seasonsSeen", JSONArray((seen + keys).toList()).toString())
        val alerts = (if (old != null) GuildAlerts.diff(boardOf(old), board, me, settings().optBoolean("alerts")) else emptyList()) + seasonAlerts
        for (a in alerts) alert(a.kind, a.text, a.force)
    }

    /** Queue an alert; overtakes and the like are capped per day (doc 12 §10), results and challenges always go through. */
    private fun alert(kind: String, text: String, force: Boolean = false) {
        val day = ManaLedger(ManaLedger.prefs(ctx)).today().toString()
        val cap = store.json("config").optInt("alertsPerDay", 3)
        if (!force && store.alertsToday(kind, day) >= cap) return
        store.addAlert(kind, text, day)
    }

    /** The next alert to show, for the Watcher (over other apps) or the app itself. */
    fun takeAlert(): Pair<String, String>? = store.takeAlert()

    /* ---------- actions from the UI: optimistic, queued, idempotent ---------- */

    private fun newId() = GuildKeys.b64u(ByteArray(16).also(random::nextBytes))

    private fun queue(kind: String, path: String, body: JSONObject, label: String, method: String = "POST") {
        store.put("enabled", "1")
        store.enqueue(kind, method, path, body, label)
        changed(); kick()
    }

    fun createGuild(name: String, colour: String, style: String = "{}"): String {
        val id = newId()
        // The crest, frame and motto as the web form sent them; the server keeps only the values it knows.
        val look = runCatching { JSONObject(style) }.getOrElse { JSONObject() }
        val me = store.json("card").optString("name", "You")
        // Shown straight away as pending; the invite code arrives when the server confirms.
        store.putGuild(JSONObject().put("id", id).put("name", name).put("colour", colour).put("style", look).put("founder", pid ?: "me").put("pending", true)
            .put("members", JSONArray().put(JSONObject().put("id", pid ?: "me").put("name", me).put("rank", store.get("rank") ?: "E").put("card", JSONObject())))
            .put("board", JSONArray()), null)
        queue("create", "/v1/guild", JSONObject().put("id", id).put("name", name).put("colour", colour).put("style", look), "Creating $name")
        return id
    }
    fun join(code: String) = queue("join", "/v1/guild/join", JSONObject().put("code", code.uppercase().filter { it.isLetterOrDigit() }), "Joining with ${code.uppercase()}")
    fun invite(gid: String) = queue("invite", "/v1/guild/invite", JSONObject().put("gid", gid), "A new invite code")
    fun leave(gid: String) { store.dropGuild(gid); queue("leave", "/v1/guild/leave", JSONObject().put("gid", gid), "Leaving the Guild") }
    fun remove(gid: String, member: String) = queue("remove", "/v1/guild/remove", JSONObject().put("gid", gid).put("pid", member), "Removing a Hunter")
    fun startRaid(gid: String, boss: String) = queue("raid", "/v1/raid", JSONObject().put("id", newId()).put("gid", gid).put("boss", boss), "Starting a Raid")
    fun salute(to: String) = queue("salute", "/v1/salute", JSONObject().put("to", to), "A salute")
    fun duel(gid: String, to: String) = queue("duel", "/v1/duel", JSONObject().put("id", newId()).put("gid", gid).put("to", to), "A duel challenge")
    fun answerDuel(id: String, accept: Boolean) = queue("answer", "/v1/duel/answer", JSONObject().put("id", id).put("accept", accept), if (accept) "Accepting the duel" else "Declining the duel")
    fun cancelDuel(id: String) = queue("cancel", "/v1/duel/cancel", JSONObject().put("id", id), "Cancelling the duel")

    /** The card and focus minutes from the web UI (level, form, shadows, titles…). Sent when it changes. */
    fun setCard(json: JSONObject) {
        // Fill the day log's gaps from the engine's logged clears (real times only).
        json.optJSONObject("clears")?.let { c ->
            val ledger = ManaLedger(ManaLedger.prefs(ctx))
            var filled = false
            for (k in c.keys()) runCatching { if (ledger.backfillClear(java.time.LocalDate.parse(k), c.getLong(k))) filled = true }
            if (filled) store.put("snapHash", null)
            json.remove("clears")
        }
        val prev = store.get("card")
        store.put("card", json.toString())
        if (prev != json.toString() && enabled) kick(2_000)
    }

    /** Leave every Guild and erase your profile from the server, then from this phone. Blocking: call off the main thread. */
    fun deleteProfile(): Result<Unit> = runCatching {
        if (registered) call("DELETE", "/v1/me", null)
        store.wipe(); keys.delete(); changed()
    }

    /** The player has written their recovery code down (the page asks once). */
    fun markRecoverySaved() { store.put("recoverySaved", "1"); changed() }

    /** Sign this phone out. The profile stays on the server; this phone forgets its key, its code and its cache, and stops
     *  syncing. Coming back needs the recovery code, so the page only offers this once the code is saved. No network. */
    fun logout(): Result<Unit> = runCatching {
        forgetServer("signed out: this phone forgot its Guild profile")
        store.put("enabled", "0")
        keys.delete()
        changed()
    }

    /** Everything the Guild page needs, from the cache: instant, and the same offline. */
    fun state(): JSONObject = JSONObject()
        .put("enabled", enabled).put("registered", registered).put("pid", pid ?: JSONObject.NULL)
        .put("recoverySaved", store.get("recoverySaved") == "1")
        .put("online", online()).put("syncing", syncing)
        .put("lastSync", store.long("lastSync")).put("lastError", store.get("lastError") ?: JSONObject.NULL)
        .put("rank", store.get("rank") ?: "E")
        .put("guilds", JSONArray(store.guilds()))
        .put("duels", store.array("duels")).put("salutes", store.array("salutesIn"))
        .put("pending", store.pending()).put("alerts", store.recentAlerts())
        .put("settings", settings()).put("server", url)
}
