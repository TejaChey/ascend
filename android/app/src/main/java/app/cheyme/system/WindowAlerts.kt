package app.cheyme.system

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/**
 * Fixed-time and repeating quests (docs/05 §1.2, WINDOW). When a window opens or a reminder is due, the System shows it as
 * its own window over whatever is on screen, never as an Android notification.
 *
 * The page hands over its window and repeating quests and which are done today (SystemBridge.setWindowAlerts). The Watcher
 * checks every few seconds; an exact alarm wakes it if the system stopped it. When a window can't show right now (the screen
 * is off or locked, a call, the camera or maps, Ascend itself in front, or another pop-up in the last three minutes), it
 * waits. Reminders that waited are merged: the first chance after unlocking shows one window per quest with every reminder
 * it missed ("6 reminders came while your phone was locked"), and the person logs how many they did. A fixed-time window
 * that closed while it waited is dropped quietly. Android notifications are only a fallback, when Ascend may not draw over
 * other apps (or the Watcher can't be woken), so nothing is lost. The Lantern silences all of it.
 */
object WindowAlerts {
    /** The intent action that asks the Watcher to check now. */
    const val ACTION_CHECK = "app.cheyme.system.WINDOW_CHECK"
    /** At most one pop-up every three minutes (docs/06 §2.3). */
    const val POPUP_GAP_MS = 3 * 60_000L
    /** The engine day starts at 04:00 (ManaLedger.RESET_HOUR). */
    private const val RESET_MIN = 4 * 60

    private const val PREFS = "window_alerts"
    private const val KEY_SYNC = "sync"
    private const val KEY_FIRED = "fired"
    private const val KEY_POPUP_AT = "popupAt"
    private const val CHANNEL_LOUD = "window_loud"
    private const val CHANNEL_QUIET = "window_quiet"
    private const val ALARM_REQUEST = 4731

    /** A window quest: opens at [start] and closes at [end] (minutes after midnight). Retired from [retiredFrom] on.
     *  A repeating quest ([times] above 1) pops up [times] times a day, [every] minutes apart, from [start]. */
    data class Def(val id: String, val name: String, val start: Int, val end: Int, val retiredFrom: String?,
                   val every: Int = 0, val times: Int = 1)
    /** What the page last reported: its window quests, and which of them were done on [doneDay]. */
    data class Sync(val defs: List<Def>, val doneDay: String, val done: Set<String>)
    /** Pop-up [k] of a window on engine day [day] (k is 0 for a window's only pop-up, or a repeating quest's first),
     *  at [opensAt] (epoch millis). */
    data class Open(val def: Def, val day: String, val opensAt: Long, val k: Int = 0)

    /* ----- The time rules: pure functions, so they can be tested without a phone. ----- */

    /** What one System window shows: a quest's pop-ups on [day] that are due and not shown yet, merged. [ks] are their
     *  numbers (0-based), [firstAt] and [lastAt] when the first and last of them were due. */
    data class Batch(val def: Def, val day: String, val ks: List<Int>, val firstAt: Long, val lastAt: Long) {
        val count get() = ks.size
        fun opens(): List<Open> = ks.map { Open(def, day, firstAt, it) }
    }

    /** When a fixed-time window closes on engine day [day] (its end, the next day when it runs past midnight). */
    fun closesAt(d: Def, day: String, zone: ZoneId): Long {
        val open = opensAt(day, d.start, zone)
        var close = opensAt(day, d.end, zone)
        if (close <= open) close += 86_400_000L
        return close
    }

    /** Everything waiting to be shown, merged into one batch per quest, and what went stale (to drop quietly).
     *  A repeating quest's reminders wait all day: today's that are due and not shown form one batch; yesterday's are stale.
     *  A fixed-time window waits while it is open; once it has closed it is stale. Done and retired quests want nothing. */
    fun pending(s: Sync, fired: Set<String>, now: Long, zone: ZoneId): Pair<List<Batch>, List<Open>> {
        val today = dayOf(now, zone)
        val show = mutableListOf<Batch>(); val stale = mutableListOf<Open>()
        for (day in listOf(LocalDate.parse(today).minusDays(1).toString(), today)) for (d in s.defs) {
            if (!wantedDay(d, day, s)) continue
            val due = occurrences(d, day, zone).filter { (k, at) -> now >= at && key(day, d, k) !in fired }
            if (due.isEmpty()) continue
            val live = if (d.times > 1) day == today else now < closesAt(d, day, zone)
            if (live) show += Batch(d, day, due.map { it.first }, due.first().second, due.last().second)
            else stale += due.map { (k, at) -> Open(d, day, at, k) }
        }
        return show.sortedBy { it.firstAt } to stale
    }

    /** The engine day [now] falls in: the calendar date with the 04:00 reset applied. */
    fun dayOf(now: Long, zone: ZoneId): String =
        Instant.ofEpochMilli(now).atZone(zone).minusMinutes(RESET_MIN.toLong()).toLocalDate().toString()

    /** When a window starting at [startMin] opens on engine day [day]. Starts before 04:00 fall on the next calendar day. */
    fun opensAt(day: String, startMin: Int, zone: ZoneId): Long {
        var at = LocalDate.parse(day).atTime(startMin / 60, startMin % 60)
        if (startMin < RESET_MIN) at = at.plusDays(1)
        return at.atZone(zone).toInstant().toEpochMilli()
    }

    /** When each pop-up of [d] falls on engine day [day]: its start, then every [d.every] minutes, [d.times] times. */
    fun occurrences(d: Def, day: String, zone: ZoneId): List<Pair<Int, Long>> {
        val first = opensAt(day, d.start, zone)
        return (0 until d.times.coerceAtLeast(1)).map { k -> k to first + k * d.every * 60_000L }
    }

    /** The key a pop-up is remembered by. A window's first (or only) pop-up keeps the key it always had. */
    fun key(day: String, d: Def, k: Int): String = if (k == 0) "$day|${d.id}" else "$day|${d.id}|$k"

    /** Whether a window quest still wants its pop-ups on [day]: not retired by then, and not done that day. */
    private fun wantedDay(d: Def, day: String, s: Sync): Boolean =
        (d.retiredFrom == null || day < d.retiredFrom)      // retired from that day on
            && !(day == s.doneDay && d.id in s.done)        // done that day: no pop-ups

    /** The next pop-up that will open and still wants its alert, or null. */
    fun nextOpen(s: Sync, fired: Set<String>, now: Long, zone: ZoneId): Long? {
        val today = dayOf(now, zone)
        var best: Long? = null
        for (day in listOf(today, LocalDate.parse(today).plusDays(1).toString())) for (d in s.defs) {
            if (!wantedDay(d, day, s)) continue
            for ((k, at) in occurrences(d, day, zone)) {
                if (at > now && key(day, d, k) !in fired && (best == null || at < best)) best = at
            }
        }
        return best
    }

    /** "07:30" to 450. */
    fun clock(hhmm: String): Int = hhmm.split(":").let { it[0].toInt() * 60 + it[1].toInt() }
    /** 450 to "07:30". */
    fun clockText(min: Int): String = "%02d:%02d".format(min / 60, min % 60)

    /** The page's report, from its JSON: {"defs":[{id,name,start,end,retiredFrom}],"doneDay":"…","done":[ids]}. */
    fun parse(json: String): Sync {
        val o = JSONObject(json)
        val defs = o.optJSONArray("defs")?.let { arr ->
            (0 until arr.length()).map { i ->
                val x = arr.getJSONObject(i)
                Def(x.getString("id"), x.getString("name"), clock(x.getString("start")), clock(x.getString("end")),
                    x.optString("retiredFrom").takeIf { it.isNotEmpty() && it != "null" },
                    every = x.optInt("every", 0), times = x.optInt("times", 1).coerceAtLeast(1))
            }
        } ?: emptyList()
        val done = o.optJSONArray("done")?.let { arr -> (0 until arr.length()).map { arr.getString(it) }.toSet() } ?: emptySet()
        return Sync(defs, o.optString("doneDay"), done)
    }

    /* ----- Storage, the alarm and the Android alert. ----- */

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private fun zone(): ZoneId = ZoneId.systemDefault()

    /** The page's latest report. Saving it plans the next alarm again. */
    fun save(ctx: Context, json: String) {
        prefs(ctx).edit().putString(KEY_SYNC, json).apply()
        DebugLog.add(ctx, "Cheyme", "window alerts: ${runCatching { parse(json).defs.size }.getOrDefault(0)} window quest(s) from the page")
        scheduleNext(ctx)
    }

    fun load(ctx: Context): Sync? = prefs(ctx).getString(KEY_SYNC, null)?.let { runCatching { parse(it) }.getOrNull() }

    private fun fired(ctx: Context): Set<String> = prefs(ctx).getStringSet(KEY_FIRED, emptySet()) ?: emptySet()

    fun lastPopupAt(ctx: Context): Long = prefs(ctx).getLong(KEY_POPUP_AT, 0L)

    fun recordPopup(ctx: Context, now: Long) {
        prefs(ctx).edit().putLong(KEY_POPUP_AT, now).apply()
    }

    /** What is waiting to be shown now, and what went stale (see [pending]). */
    fun pendingNow(ctx: Context, now: Long = System.currentTimeMillis()): Pair<List<Batch>, List<Open>> {
        val s = load(ctx) ?: return emptyList<Batch>() to emptyList()
        return pending(s, fired(ctx), now, zone())
    }

    /** Remember every pop-up in [opens] as shown (or dropped), so none comes back. */
    fun markAll(ctx: Context, opens: List<Open>) {
        if (opens.isEmpty()) return
        val keepFrom = LocalDate.now(zone()).minusDays(2).toString()
        val f = fired(ctx).filter { it.substringBefore('|') >= keepFrom }.toMutableSet()
        opens.forEach { f += key(it.day, it.def, it.k) }
        prefs(ctx).edit().putStringSet(KEY_FIRED, f).apply()
    }

    /** Plans the one alarm for the next window, or cancels it. The receiver plans the following one when it fires. */
    fun scheduleNext(ctx: Context) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        val pi = PendingIntent.getBroadcast(ctx, ALARM_REQUEST, Intent(ctx, WindowAlertReceiver::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val at = load(ctx)?.let { nextOpen(it, fired(ctx), System.currentTimeMillis(), zone()) }
        if (at == null) { am.cancel(pi); DebugLog.add(ctx, "Cheyme", "window alarm: none planned"); return }
        DebugLog.add(ctx, "Cheyme", "window alarm planned for ${Instant.ofEpochMilli(at).atZone(zone()).toLocalTime()}")
        // Exact when the user allows exact alarms (Android 12+, "Alarms & reminders"); otherwise close enough.
        val exactAllowed = if (Build.VERSION.SDK_INT >= 31) am.canScheduleExactAlarms() else true
        val scheduled = exactAllowed && runCatching { am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi) }.isSuccess
        if (!scheduled) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    }

    /** The fallback, when Ascend may not draw over other apps or the Watcher can't be woken: an Android notification. */
    fun notify(ctx: Context, b: Batch, loud: Boolean) {
        val o = b.opens().last()
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL_LOUD, "Windows opening", NotificationManager.IMPORTANCE_HIGH))
        nm.createNotificationChannel(NotificationChannel(CHANNEL_QUIET, "Windows opening (quiet)", NotificationManager.IMPORTANCE_LOW))
        val id = key(o.day, o.def, o.k).hashCode()
        val open = PendingIntent.getActivity(ctx, id,
            Intent(ctx, MainActivity::class.java).putExtra(MainActivity.EXTRA_FULL, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(ctx, if (loud) CHANNEL_LOUD else CHANNEL_QUIET)
            .setSmallIcon(R.drawable.ic_system)
            .setContentTitle("[WINDOW OPEN]")
            .setContentText(if (o.def.times > 1 && b.count > 1) "[${o.def.name}. ${b.count} reminders. Open Ascend to log them.]"
                            else if (o.def.times > 1) "[${o.def.name}. Reminder ${o.k + 1} of ${o.def.times}.]"
                            else "[${o.def.name}. Open until ${clockText(o.def.end)}.]")
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(if (loud) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_LOW)
            .setAutoCancel(true)
            .setContentIntent(open)
            .build()
        nm.notify(id, n)
    }

    /** The Watcher can't be woken: whatever is due goes out as a notification, so it isn't lost. The Lantern silences it. */
    fun checkNow(ctx: Context) {
        val lantern = ManaLedger(ManaLedger.prefs(ctx)).lanternLit
        val (show, stale) = pendingNow(ctx)
        markAll(ctx, stale)
        for (b in show) {
            if (!lantern) notify(ctx, b, loud = true)
            markAll(ctx, b.opens())
        }
    }
}
