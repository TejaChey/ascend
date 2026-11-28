package app.cheyme.system

import android.content.Context
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit

/**
 * Mana Crystals, the time currency for Drain apps (docs/06 §3, §10).
 *
 * - The day runs 04:00 to 04:00. Each day starts with the allowance: 90 in week 1,
 *   10 less each week, never below 60.
 * - Minutes in a Drain app cost crystals. At 0 the Drain apps are sealed until the reset
 *   (personal build: no overdraw at any strictness).
 * - Clearing the Daily Quest gives +15, Gates give their Mana loot. Earned crystals are
 *   capped at half the allowance per day.
 * - A day that ends without a Daily Quest clear puts you in the Penalty Zone the next day:
 *   Drain apps stay sealed until that day's Daily Quest is cleared. Penalties always end:
 *   at the latest, the next reset re-judges.
 *
 * Plain logic over [Store] and an injected clock, so it can be tested without a phone.
 */
class ManaLedger(
    private val store: Store,
    private val clock: () -> Long = System::currentTimeMillis,
    private val zone: ZoneId = ZoneId.systemDefault(),
) {
    interface Store {
        fun long(key: String, default: Long): Long
        fun putLong(key: String, value: Long)
        fun string(key: String): String?
        fun putString(key: String, value: String)
    }

    companion object {
        const val RESET_HOUR = 4L
        const val START = 90
        const val WEEKLY_STEP = 10
        const val LANTERN_BUDGET_MS = 6 * 86_400_000L   // six days of lit time in any rolling 30 days
        const val LANTERN_MAX_MS = 3 * 86_400_000L     // one lantern lasts at most three days
        const val LANTERN_WINDOW_MS = 30 * 86_400_000L
        const val FLOOR = 60
        const val CLEAR_BONUS = 15

        fun prefs(context: Context): Store {
            val p = context.getSharedPreferences("mana", Context.MODE_PRIVATE)
            return object : Store {
                override fun long(key: String, default: Long) = p.getLong(key, default)
                override fun putLong(key: String, value: Long) { p.edit().putLong(key, value).apply() }
                override fun string(key: String) = p.getString(key, null)
                override fun putString(key: String, value: String) { p.edit().putString(key, value).apply() }
            }
        }
    }

    /** What changed at a reset, for the UI. */
    data class Rollover(val missedDays: Int, val penalty: Boolean)

    fun today(): LocalDate = Instant.ofEpochMilli(clock()).atZone(zone).minusHours(RESET_HOUR).toLocalDate()

    private fun firstDay(): LocalDate = store.string("firstDay")?.let(LocalDate::parse)
        ?: today().also { store.putString("firstDay", it.toString()) }

    val allowance: Int get() {
        val weeks = ChronoUnit.DAYS.between(firstDay(), today()) / 7
        return maxOf(FLOOR, START - WEEKLY_STEP * weeks.toInt())
    }

    private var spentSeconds: Long
        get() = store.long("spentSec", 0)
        set(v) = store.putLong("spentSec", v)
    private var earned: Int
        get() = store.long("earned", 0).toInt()
        set(v) = store.putLong("earned", v.toLong())
    private var clearedToday: Boolean
        get() = store.long("cleared", 0) == 1L
        set(v) = store.putLong("cleared", if (v) 1 else 0)
    private var penalty: Boolean
        get() = store.long("penalty", 0) == 1L
        set(v) = store.putLong("penalty", if (v) 1 else 0)
    private val streak: Int get() = store.long("missedStreak", 0).toInt()

    // Public reads apply the 04:00 reset first, so nothing is ever a day stale.
    val inPenalty: Boolean get() { rollover(); return penalty }
    val missedStreak: Int get() { rollover(); return streak }
    /** Crystals spent so far today, in whole crystals (spending is tracked per second). */
    val spent: Int get() { rollover(); return (spentSeconds / 60).toInt() }
    val crystals: Int get() { rollover(); return maxOf(0, allowance + earned - (spentSeconds / 60).toInt()) }
    val clearedDaily: Boolean get() { rollover(); return clearedToday }

    /**
     * Starts a new day if the 04:00 reset has passed. Call before reading or changing anything.
     * Returns what happened, or null if it's still the same day.
     */
    fun rollover(): Rollover? {
        val now = today()
        val last = store.string("day")?.let(LocalDate::parse)
        if (last == now) return null
        firstDay()
        store.putString("day", now.toString())
        if (last == null) return null                    // first run: nothing to judge

        // Judge the day(s) that ended. The first day after install is a free trial day, and a day
        // the Lantern was lit is never counted against you (PRD §5.13).
        val gap = ChronoUnit.DAYS.between(last, now).toInt()
        val lanternThatDay = lanternOn(last)
        val missedLast = !clearedToday && last != firstDay() && !lanternThatDay && !isRest(last)
        if (!clearedToday && (lanternThatDay || isRest(last))) record(last, 'o', null)
        // Days with the phone untouched count as missed, unless the Lantern was lit or it was a declared rest day.
        var untouched = 0
        for (i in 1 until gap) {
            val d = last.plusDays(i.toLong())
            if (lanternOn(d) || isRest(d)) record(d, 'o', null) else untouched++
        }
        val missed = (if (missedLast) 1 else 0) + untouched
        store.putLong("missedStreak", if (missed > 0) (streak + missed).toLong() else 0)
        penalty = missed > 0
        spentSeconds = 0; earned = 0; clearedToday = false
        return Rollover(missed, missed > 0)
    }

    /** Time spent in a Drain app. [costPerMinute] is the app's rate (docs/06 §10.1). */
    fun spend(seconds: Long, costPerMinute: Int) {
        rollover()
        spentSeconds += seconds * costPerMinute
        addDrainSeconds(seconds)
    }

    /* ---------- Drain time per day, for the Hunter's Drain chart (docs/15 T10) ---------- */

    /** Real seconds in Drain apps per game day, the last 30 days: "2026-11-03:5400;2026-11-04:120". */
    private fun drainDays(): MutableMap<LocalDate, Long> = (store.string("drainDaily") ?: "").split(';')
        .mapNotNull { e -> e.split(':').takeIf { it.size == 2 }?.let { p -> runCatching { LocalDate.parse(p[0]) to p[1].toLong() }.getOrNull() } }
        .toMap(sortedMapOf())

    private fun addDrainSeconds(seconds: Long) {
        if (seconds <= 0) return
        val days = drainDays(); val t = today()
        days[t] = (days[t] ?: 0L) + seconds
        val keep = t.minusDays(29)
        store.putString("drainDaily", days.filterKeys { it >= keep }.entries.joinToString(";") { "${it.key}:${it.value}" })
    }

    /** Whole minutes in Drain apps for the last [days] game days, oldest first, today last (zero where nothing was spent). */
    fun drainHistory(days: Int): List<Pair<LocalDate, Int>> {
        rollover()
        val seconds = drainDays(); val t = today()
        return (days - 1 downTo 0).map { t.minusDays(it.toLong()) }.map { it to ((seconds[it] ?: 0L) / 60).toInt() }
    }

    /** Extra crystals still allowed today: what [earn] can add before the day's cap (half the allowance). */
    fun earnRoom(): Int { rollover(); return maxOf(0, allowance / 2 - earned) }

    /** Extra crystals (Gate loot, push-ups…), capped at half the allowance per day. */
    fun earn(amount: Int): Int {
        val add = amount.coerceIn(0, earnRoom())
        earned += add
        return add
    }

    /** The Daily Quest was cleared: +15 and the Penalty Zone lifts. Only counts once a day. */
    fun dailyCleared(): Boolean {
        rollover()
        if (clearedToday) return false
        clearedToday = true
        penalty = false
        store.putLong("missedStreak", 0)
        record(today(), 'c', clock())
        earn(CLEAR_BONUS)
        return true
    }

    /** Can this Drain app be opened right now? */
    fun sealed(): Boolean = !lanternLit && (inPenalty || crystals <= 0)

    /* ---------- Daily Quest progress, reported by the quest engine (for the companion) ---------- */

    fun reportDaily(done: Int, total: Int) {
        store.putString("dailyDay", today().toString()); store.putLong("dailyDone", done.toLong()); store.putLong("dailyTotal", total.toLong())
    }
    /** (done, total) today, or (0, 0) if nothing has been reported today. */
    fun dailyProgress(): Pair<Int, Int> =
        if (store.string("dailyDay") == today().toString()) store.long("dailyDone", 0).toInt() to store.long("dailyTotal", 0).toInt()
        else 0 to 0

    /* ---------- A Gate (focus session) in progress, reported by the app, for the companion ---------- */

    data class Gate(val until: Long, val boss: String, val hpPct: Int)
    fun reportGate(until: Long, boss: String, hpPct: Int) {
        store.putLong("gateUntil", until); store.putString("gateBoss", boss); store.putLong("gateHp", hpPct.toLong())
    }
    fun gate(): Gate? = store.long("gateUntil", 0).takeIf { it > clock() }
        ?.let { Gate(it, store.string("gateBoss") ?: "Gate", store.long("gateHp", -1).toInt()) }

    /* ---------- The next "Still here?" of a Gate, reported by the app (docs/15 T05) ---------- */

    /** When the next check-in falls due (epoch ms), or 0 for none. */
    fun reportCheckin(at: Long) { store.putLong("checkinAt", at) }
    fun checkinAt(): Long = store.long("checkinAt", 0)
    /** The due time last posted as a notification, so each check-in posts once. */
    fun checkinPosted(): Long = store.long("checkinPosted", 0)
    fun markCheckinPosted(due: Long) { store.putLong("checkinPosted", due) }

    /** Minutes until today's Daily Quest arrives, or -1 if it has arrived, is cleared, or the Lantern is lit. */
    fun minutesToArrival(): Int {
        rollover()
        if (lanternLit || clearedToday || store.string("arrivedDay") == today().toString()) return -1
        val t = Instant.ofEpochMilli(clock()).atZone(zone)
        val m = if (t.hour < RESET_HOUR) t.hour * 60 + t.minute + 24 * 60 else t.hour * 60 + t.minute
        return (arrivalMinutes - m).takeIf { it > 0 } ?: -1
    }

    /* ---------- The Lantern (PRD §5.13): everything suspended, never counted against you, six days a month ---------- */

    val lanternLit: Boolean get() = clock() < store.long("lanternUntil", 0)
    val lanternUntil: Long get() = store.long("lanternUntil", 0)

    /**
     * Lit sessions as [start, end, until]. While it is lit, the session counts its planned length (up to [until]); when it
     * is put out, [end] is when that happened, so the unused hours come back.
     */
    private fun lanternSessions(): MutableList<LongArray> = (store.string("lanternSessions") ?: "").split(';').mapNotNull { p ->
        val f = p.split('-').mapNotNull { it.toLongOrNull() }; if (f.size == 3) f.toLongArray() else null }.toMutableList()
    private fun saveSessions(list: List<LongArray>) =
        store.putString("lanternSessions", list.joinToString(";") { "${it[0]}-${it[1]}-${it[2]}" })
    private fun inWindow(s: LongArray, now: Long) = now - s[0] < LANTERN_WINDOW_MS
    private fun countedMs(s: LongArray) = maxOf(0L, (if (s[1] > 0) s[1] else s[2]) - s[0])

    /** Lit time used in the rolling 30 days, in ms. */
    private fun litMsInWindow(now: Long): Long = lanternSessions().filter { inWindow(it, now) }.sumOf { countedMs(it) }

    /** The lit time left this rolling 30 days, in ms. */
    fun lanternBudgetLeftMs(): Long = maxOf(0L, LANTERN_BUDGET_MS - litMsInWindow(clock()))

    /**
     * Light it: penalties, walls and pop-ups pause for as long as it is lit, at most three days and never past the lit
     * time left this month (six days in any rolling 30). Returns the lit hours left after this, or -1 (and changes nothing)
     * when none are left. Lighting a lantern that is already lit changes nothing.
     */
    fun lightLantern(): Int {
        rollover()
        val now = clock()
        if (lanternLit) return (lanternBudgetLeftMs() / 3_600_000L).toInt()
        val left = lanternBudgetLeftMs()
        if (left <= 0) return -1
        val until = now + minOf(LANTERN_MAX_MS, left)
        store.putLong("lanternUntil", until)
        if (!clearedToday) record(today(), 'o', null)
        saveSessions(lanternSessions().filter { inWindow(it, now) } + longArrayOf(now, 0L, until))
        val uses = (store.string("lanternUses") ?: "").split(',').mapNotNull { it.toLongOrNull() }.filter { now - it < LANTERN_WINDOW_MS } + now
        store.putString("lanternUses", uses.joinToString(","))
        return (lanternBudgetLeftMs() / 3_600_000L).toInt()
    }

    /** When lit time will be free again: 0 if some is left now, else when the oldest lit session leaves the window. */
    fun nextLanternAt(): Long {
        val now = clock()
        if (lanternBudgetLeftMs() > 0) return 0L
        return lanternSessions().filter { inWindow(it, now) }.minOfOrNull { it[0] + LANTERN_WINDOW_MS } ?: 0L
    }

    /** What the Lantern page needs: lit, until, lit hours used and left this month, next time one can be lit (0 = now). */
    fun lanternStatus(): JSONObject {
        val now = clock()
        return JSONObject()
            .put("lit", lanternLit)
            .put("until", lanternUntil)
            .put("budgetHours", LANTERN_BUDGET_MS / 3_600_000L)
            .put("litHours", litMsInWindow(now) / 3_600_000L)
            .put("leftHours", lanternBudgetLeftMs() / 3_600_000L)
            .put("usesIn30d", lanternSessions().count { inWindow(it, now) })
            .put("nextAllowedAt", nextLanternAt())
    }

    /** You put it out yourself: the hours it has not been lit come back, and nothing is owed for the rest. */
    fun putOutLantern() {
        val now = clock()
        if (lanternLit) {
            val s = lanternSessions()
            s.lastOrNull()?.let { if (it[1] == 0L) it[1] = minOf(now, it[2]) }
            saveSessions(s)
        }
        store.putLong("lanternUntil", 0)
    }

    /* ---------- Re-entry (PRD §5.4.3): after 3 missed days, stop escalating ---------- */

    /** In the Penalty Zone after 3+ missed days in a row: one small objective reopens everything. */
    val reentry: Boolean get() = inPenalty && missedStreak >= 3

    /** The Re-entry objective is done: the door reopens, the streak of misses is forgiven. */
    fun reentryCleared(): Boolean {
        if (!reentry) return false
        penalty = false
        store.putLong("missedStreak", 0)
        store.putLong("returned", store.long("returned", 0) + 1)
        return true
    }

    /** When the Daily Quest window pops up each day, in minutes after midnight (default 08:00). */
    var arrivalMinutes: Int
        get() = store.long("arrival", 8 * 60L).toInt()
        set(v) = store.putLong("arrival", v.coerceIn(4 * 60, 23 * 60 + 59).toLong())

    /** True once per day, from the arrival time on, until the Daily Quest is shown (or cleared). */
    fun arrivalDue(): Boolean {
        rollover()
        if (lanternLit || clearedToday || store.string("arrivedDay") == today().toString()) return false
        val t = Instant.ofEpochMilli(clock()).atZone(zone)
        val minutes = t.hour * 60 + t.minute
        // Within the 04:00 day, a time before 04:00 belongs to the late end of the day.
        val m = if (t.hour < RESET_HOUR) minutes + 24 * 60 else minutes
        return m >= arrivalMinutes
    }
    fun markArrived() = store.putString("arrivedDay", today().toString())

    /** Debug builds only: jump to a state so the wall and the Penalty Zone can be tried without waiting a day. */

    /* ---------- the day log (doc 12): what each past day was, for the Guild board ---------- */

    private fun dayStartMs(d: LocalDate) = d.atTime(RESET_HOUR.toInt(), 0).atZone(zone).toInstant().toEpochMilli()
    /** Was the Lantern lit at any point during game day [d]? (Only the most recent lighting is known.) */
    private fun lanternOn(d: LocalDate) = store.long("lanternUntil", 0) > dayStartMs(d) &&
        (store.string("lanternUses") ?: "").split(',').mapNotNull { it.toLongOrNull() }.any { it < dayStartMs(d) + 86_400_000L }

    /** date → (status, cleared time). Status 'c' cleared or 'o' off (Lantern / rest). Kept for 70 days. */
    private fun history(): MutableMap<LocalDate, Pair<Char, Long?>> = (store.string("hist") ?: "").split(';')
        .mapNotNull { e -> e.split(':').takeIf { it.size >= 2 }?.let { runCatching { LocalDate.parse(it[0]) to (it[1][0] to it.getOrNull(2)?.toLongOrNull()) }.getOrNull() } }
        .toMap(sortedMapOf())

    private fun record(d: LocalDate, status: Char, at: Long?) {
        val h = history()
        if (h[d]?.first == 'c' && status != 'c') return          // a clear is never downgraded
        h[d] = status to at
        val keep = today().minusDays(70)
        store.putString("hist", h.filterKeys { it >= keep }.entries.joinToString(";") { (k, v) -> "$k:${v.first}" + (v.second?.let { ":$it" } ?: "") })
    }

    /**
     * A past clear the quest engine logged (with its real time) but the day log doesn't have, because the day log
     * is newer than the engine's history. Only fills gaps: never changes a recorded day, never today or the future.
     */
    fun backfillClear(d: LocalDate, at: Long): Boolean {
        val h = history()
        if (d >= today() || d < today().minusDays(60) || h[d]?.first == 'c') return false
        val start = dayStartMs(d)
        if (at < start || at >= start + 86_400_000L) return false
        record(d, 'c', at)
        return true
    }

    private fun rests(): Set<LocalDate> = (store.string("rest") ?: "").split(',').mapNotNull { runCatching { LocalDate.parse(it) }.getOrNull() }.toSet()
    private fun isRest(d: LocalDate) = d in rests()
    private fun monday(d: LocalDate) = d.minusDays((d.dayOfWeek.value - 1).toLong())

    /** Upcoming rest days you've declared. */
    fun restDays(): List<LocalDate> = rests().filter { it >= today() }.sorted()

    /**
     * Declare a rest day (doc 12 §3.1): a future day, within two weeks, one per Monday-to-Sunday week. A rest day
     * is an off day on the Guild board and isn't a miss for the Penalty Zone. Declaring after the fact isn't allowed.
     */
    fun declareRest(d: LocalDate): Boolean {
        rollover()
        if (d <= today() || d > today().plusDays(14)) return false
        val r = rests().filter { it >= today().minusDays(14) }
        if (r.any { monday(it) == monday(d) && it != d }) return false
        store.putString("rest", (r + d).sorted().joinToString(","))
        return true
    }

    /** Take a rest day back, while it's still in the future. */
    fun cancelRest(d: LocalDate): Boolean {
        if (d <= today() || !isRest(d)) return false
        store.putString("rest", rests().filter { it != d }.sorted().joinToString(","))
        return true
    }

    data class Day(val date: LocalDate, val status: Char?, val clearedAt: Long?)

    /** The last [n] game days, today included, as the Guild sees them: cleared, off, or nothing (null). */
    fun guildDays(n: Int = 14): List<Day> {
        rollover()
        val h = history(); val t = today()
        return (n - 1 downTo 0).map { t.minusDays(it.toLong()) }.map { d ->
            val e = h[d]
            when {
                e?.first == 'c' -> Day(d, 'c', e.second)
                e?.first == 'o' || isRest(d) || (d == t && lanternLit) -> Day(d, 'o', null)
                else -> Day(d, null, null)
            }
        }
    }

    /** Your own current streak of cleared days (off days don't break it), and your best in the last 70 days. */
    fun streaks(): Pair<Int, Int> {
        val h = history(); val t = today()
        val start = h.keys.minOrNull() ?: return 0 to 0
        var run = 0; var best = 0
        var d = start
        while (d <= t) {
            val s = h[d]?.first
            when {
                s == 'c' -> { run++; best = maxOf(best, run) }
                s == 'o' || isRest(d) -> {}
                d == t -> {}                                   // today isn't over yet: it doesn't break the run
                else -> run = 0
            }
            d = d.plusDays(1)
        }
        return run to best
    }

    fun toJson(): String {
        rollover()
        return JSONObject()
            .put("crystals", crystals).put("allowance", allowance).put("spent", spent).put("earned", earned)
            .put("cleared", clearedToday).put("penalty", penalty).put("missedStreak", streak)
            .put("lantern", lanternLit).put("lanternUntil", lanternUntil).put("reentry", penalty && streak >= 3)
            .put("returned", store.long("returned", 0))
            .put("day", today().toString())
            .toString()
    }
}
