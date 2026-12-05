package app.cheyme.system.guild

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import org.json.JSONArray
import org.json.JSONObject

/**
 * Everything the Guild needs on the phone (doc 12 §11): a cache the UI reads instantly, online or not; an outbox of
 * actions waiting to be sent, in order, that survives restarts; and the alerts waiting to be shown.
 */
class GuildStore(context: Context) : SQLiteOpenHelper(context, "guild.db", null, 1) {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT)")
        db.execSQL("CREATE TABLE guilds (id TEXT PRIMARY KEY, json TEXT NOT NULL, rev TEXT)")
        db.execSQL("""CREATE TABLE outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, method TEXT NOT NULL,
            path TEXT NOT NULL, body TEXT NOT NULL, label TEXT, created INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
            last_error TEXT)""")
        db.execSQL("""CREATE TABLE alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, text TEXT NOT NULL,
            day TEXT NOT NULL, created INTEGER NOT NULL, shown INTEGER NOT NULL DEFAULT 0)""")
    }

    override fun onUpgrade(db: SQLiteDatabase, old: Int, new: Int) {}

    /* ---------- key/value ---------- */

    fun get(k: String): String? = readableDatabase.rawQuery("SELECT v FROM kv WHERE k = ?", arrayOf(k)).use { if (it.moveToFirst()) it.getString(0) else null }
    fun put(k: String, v: String?) {
        if (v == null) writableDatabase.delete("kv", "k = ?", arrayOf(k))
        else writableDatabase.insertWithOnConflict("kv", null, ContentValues().apply { put("k", k); put("v", v) }, SQLiteDatabase.CONFLICT_REPLACE)
    }
    fun long(k: String, d: Long = 0) = get(k)?.toLongOrNull() ?: d
    fun json(k: String): JSONObject = get(k)?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject()
    fun array(k: String): JSONArray = get(k)?.let { runCatching { JSONArray(it) }.getOrNull() } ?: JSONArray()

    /* ---------- cached Guilds ---------- */

    fun guilds(): List<JSONObject> = readableDatabase.rawQuery("SELECT json FROM guilds", null).use { c ->
        buildList { while (c.moveToNext()) add(JSONObject(c.getString(0))) } }
    fun guild(id: String): JSONObject? = readableDatabase.rawQuery("SELECT json FROM guilds WHERE id = ?", arrayOf(id)).use { if (it.moveToFirst()) JSONObject(it.getString(0)) else null }
    fun revs(): JSONObject = JSONObject().apply { readableDatabase.rawQuery("SELECT id, rev FROM guilds WHERE rev IS NOT NULL", null).use { c -> while (c.moveToNext()) put(c.getString(0), c.getString(1)) } }
    fun putGuild(g: JSONObject, rev: String?) = writableDatabase.insertWithOnConflict("guilds", null,
        ContentValues().apply { put("id", g.getString("id")); put("json", g.toString()); put("rev", rev) }, SQLiteDatabase.CONFLICT_REPLACE)
    fun dropGuild(id: String) = writableDatabase.delete("guilds", "id = ?", arrayOf(id))

    /* ---------- outbox (doc 12 §11.2: optimistic UI + pending-action queue) ---------- */

    data class Op(val id: Long, val kind: String, val method: String, val path: String, val body: String, val label: String?, val attempts: Int)

    fun enqueue(kind: String, method: String, path: String, body: JSONObject, label: String?) =
        writableDatabase.insert("outbox", null, ContentValues().apply {
            put("kind", kind); put("method", method); put("path", path); put("body", body.toString()); put("label", label)
            put("created", System.currentTimeMillis()) })
    fun next(): Op? = readableDatabase.rawQuery("SELECT id, kind, method, path, body, label, attempts FROM outbox ORDER BY id LIMIT 1", null).use {
        if (it.moveToFirst()) Op(it.getLong(0), it.getString(1), it.getString(2), it.getString(3), it.getString(4), it.getString(5), it.getInt(6)) else null }
    fun done(id: Long) = writableDatabase.delete("outbox", "id = ?", arrayOf(id.toString()))
    /** Every queued action, oldest first (sign-up looks for a Join's invite code among them). */
    fun all(): List<Op> = readableDatabase.rawQuery("SELECT id, kind, method, path, body, label, attempts FROM outbox ORDER BY id", null).use { c ->
        buildList { while (c.moveToNext()) add(Op(c.getLong(0), c.getString(1), c.getString(2), c.getString(3), c.getString(4), c.getString(5), c.getInt(6))) } }
    fun retried(id: Long, error: String) = writableDatabase.execSQL("UPDATE outbox SET attempts = attempts + 1, last_error = ? WHERE id = ?", arrayOf<Any>(error, id))
    fun pending(): JSONArray = JSONArray().apply { readableDatabase.rawQuery("SELECT kind, label, created, attempts, last_error FROM outbox ORDER BY id", null).use { c ->
        while (c.moveToNext()) put(JSONObject().put("kind", c.getString(0)).put("label", c.getString(1)).put("created", c.getLong(2))
            .put("attempts", c.getInt(3)).put("error", c.getString(4))) } }

    /* ---------- alerts ---------- */

    fun addAlert(kind: String, text: String, day: String) = writableDatabase.insert("alerts", null, ContentValues().apply {
        put("kind", kind); put("text", text); put("day", day); put("created", System.currentTimeMillis()) })
    fun alertsToday(kind: String, day: String) = readableDatabase.rawQuery("SELECT COUNT(*) FROM alerts WHERE kind = ? AND day = ?", arrayOf(kind, day)).use { it.moveToFirst(); it.getInt(0) }
    /** The oldest alert not shown yet (from the last 6 hours: older news isn't worth a pop-up). */
    fun takeAlert(): Pair<String, String>? {
        val c = readableDatabase.rawQuery("SELECT id, kind, text FROM alerts WHERE shown = 0 AND created > ? ORDER BY id LIMIT 1",
            arrayOf((System.currentTimeMillis() - 6 * 3_600_000L).toString()))
        return c.use { if (it.moveToFirst()) { writableDatabase.execSQL("UPDATE alerts SET shown = 1 WHERE id = ?", arrayOf<Any>(it.getLong(0))); it.getString(1) to it.getString(2) } else null }
    }
    fun recentAlerts(n: Int = 20): JSONArray = JSONArray().apply { readableDatabase.rawQuery("SELECT kind, text, created FROM alerts ORDER BY id DESC LIMIT ?", arrayOf(n.toString())).use { c ->
        while (c.moveToNext()) put(JSONObject().put("kind", c.getString(0)).put("text", c.getString(1)).put("created", c.getLong(2))) } }

    fun wipe() = writableDatabase.run { delete("kv", null, null); delete("guilds", null, null); delete("outbox", null, null); delete("alerts", null, null) }
}
