package app.cheyme.system

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId

class ManaLedgerTest {
    private val zone = ZoneId.of("Asia/Kolkata")
    private var now = at(2026, 11, 3, 10, 0)
    private val store = object : ManaLedger.Store {
        val m = mutableMapOf<String, Any>()
        override fun long(key: String, default: Long) = m[key] as? Long ?: default
        override fun putLong(key: String, value: Long) { m[key] = value }
        override fun string(key: String) = m[key] as? String
        override fun putString(key: String, value: String) { m[key] = value }
    }
    private val ledger = ManaLedger(store, { now }, zone)

    private fun at(y: Int, mo: Int, d: Int, h: Int, mi: Int) =
        LocalDateTime.of(y, mo, d, h, mi).atZone(zone).toInstant().toEpochMilli()
    private fun minutes(n: Int, cost: Int = 1) = repeat(n * 60) { ledger.spend(1, cost) }

    @Test fun `starts the first week at 90`() {
        ledger.rollover()
        assertEquals(90, ledger.crystals)
    }

    @Test fun `spending per minute drains to a wall at zero`() {
        ledger.rollover()
        minutes(89)
        assertEquals(1, ledger.crystals)
        assertFalse(ledger.sealed())
        minutes(1)
        assertEquals(0, ledger.crystals)
        assertTrue(ledger.sealed())
    }

    @Test fun `double-cost screens drain twice as fast`() {
        ledger.rollover()
        minutes(10, cost = 2)
        assertEquals(70, ledger.crystals)
    }

    @Test fun `the day resets at 04-00, not midnight`() {
        ledger.rollover(); ledger.dailyCleared()
        minutes(105)                                    // 90 + the 15 from the clear
        now = at(2026, 11, 4, 3, 59)                    // still "yesterday"
        assertTrue(ledger.sealed())
        now = at(2026, 11, 4, 4, 0)                     // reset
        assertFalse(ledger.sealed())
        assertEquals(90, ledger.crystals)
    }

    @Test fun `allowance steps down 10 a week to a floor of 60`() {
        ledger.rollover()
        now = at(2026, 11, 10, 10, 0); assertEquals(80, ledger.allowance)
        now = at(2026, 11, 17, 10, 0); assertEquals(70, ledger.allowance)
        now = at(2026, 12, 30, 10, 0); assertEquals(60, ledger.allowance)
    }

    @Test fun `earning is capped at half the allowance per day`() {
        ledger.rollover()
        assertEquals(15, ledger.earn(15))
        assertEquals(30, ledger.earn(100))              // 45 cap, 15 already earned
        assertEquals(0, ledger.earn(5))
        assertEquals(135, ledger.crystals)
    }

    @Test fun `the room left under the cap is shown, and earning fills it`() {
        ledger.rollover()
        assertEquals(45, ledger.earnRoom())
        assertEquals(40, ledger.earn(40))
        assertEquals(5, ledger.earnRoom())              // 45 cap, 40 already earned
        assertEquals(5, ledger.earn(10))                // only the 5 that is left
        assertEquals(0, ledger.earnRoom())
    }

    @Test fun `install day is free, a missed day after that brings the Penalty Zone`() {
        ledger.rollover()                               // day 1, not cleared
        now = at(2026, 11, 4, 10, 0)
        assertFalse(ledger.sealed())                    // install day isn't judged
        now = at(2026, 11, 5, 10, 0)                    // day 2 ended without a clear
        assertTrue(ledger.inPenalty)
        assertTrue(ledger.sealed())
    }

    @Test fun `clearing the Daily Quest lifts the penalty and gives 15`() {
        ledger.rollover()
        now = at(2026, 11, 5, 10, 0)
        assertTrue(ledger.sealed())
        assertTrue(ledger.dailyCleared())
        assertFalse(ledger.sealed())
        assertEquals(105, ledger.crystals)
        assertFalse(ledger.dailyCleared())              // only once a day
    }

    @Test fun `a cleared day means no penalty tomorrow`() {
        ledger.rollover()
        now = at(2026, 11, 4, 10, 0); ledger.dailyCleared()
        now = at(2026, 11, 5, 10, 0)
        assertFalse(ledger.inPenalty)
    }

    @Test fun `penalties always end at the next reset if the new day is cleared`() {
        ledger.rollover()
        now = at(2026, 11, 5, 10, 0)                    // in penalty
        ledger.dailyCleared()
        now = at(2026, 11, 6, 10, 0)
        assertFalse(ledger.inPenalty)
        assertEquals(0, ledger.missedStreak)
    }

    @Test fun `days away from the phone count as missed`() {
        ledger.rollover()
        now = at(2026, 11, 4, 10, 0); ledger.dailyCleared()
        now = at(2026, 11, 8, 10, 0)                    // 5th, 6th, 7th untouched
        assertTrue(ledger.inPenalty)
        assertEquals(3, ledger.missedStreak)
    }

    @Test fun `the Daily Quest arrives once a day after its time, not once cleared`() {
        ledger.rollover()
        ledger.arrivalMinutes = 9 * 60
        now = at(2026, 11, 3, 8, 59); assertFalse(ledger.arrivalDue())
        now = at(2026, 11, 3, 9, 0); assertTrue(ledger.arrivalDue())
        ledger.markArrived(); assertFalse(ledger.arrivalDue())
        now = at(2026, 11, 4, 9, 30); assertTrue(ledger.arrivalDue())   // next day, again
        ledger.dailyCleared(); assertFalse(ledger.arrivalDue())
        now = at(2026, 11, 5, 2, 0)                     // 02:00 is still the 4th's day
        assertFalse(ledger.arrivalDue())
    }

    @Test fun `the Lantern lifts every lock at once and is never counted against you`() {
        ledger.rollover()
        now = at(2026, 11, 5, 10, 0)                    // in the Penalty Zone
        minutes(200)                                    // and out of Mana
        assertTrue(ledger.sealed())
        assertEquals(72, ledger.lightLantern())         // 144 hours a month, 72 of them now
        assertFalse(ledger.sealed())                    // instant, no Ratchet
        assertFalse(ledger.arrivalDue())                // the System stays quiet
        now = at(2026, 11, 6, 10, 0)                    // the 5th wasn't cleared, but the Lantern was lit
        assertFalse(ledger.inPenalty)
    }

    @Test fun `a lantern lasts up to three days, then goes out on its own`() {
        ledger.rollover()
        ledger.lightLantern()
        now += 71 * 3_600_000L; assertTrue(ledger.lanternLit)
        now += 2 * 3_600_000L; assertFalse(ledger.lanternLit)
    }

    @Test fun `putting it out early gives back the hours it was not lit`() {
        ledger.rollover()
        now = at(2026, 11, 5, 10, 0)
        ledger.lightLantern()
        now += 3_600_000L; ledger.putOutLantern()               // one hour lit
        assertFalse(ledger.lanternLit)
        assertEquals(143, ledger.lanternStatus().getLong("leftHours"))
        assertEquals(1, ledger.lanternStatus().getLong("litHours"))
    }

    @Test fun `six days a month - two full lanterns use it all, and the third is refused until a day frees up`() {
        ledger.rollover()
        now = at(2026, 11, 5, 10, 0)
        val first = now
        assertEquals(72, ledger.lightLantern())
        now += 3 * 86_400_000L                                   // it runs its three days
        assertEquals(0, ledger.lightLantern())           // the second: the 72 hours left, all of it used, none left after
        now += 3 * 86_400_000L
        assertEquals(-1, ledger.lightLantern())          // nothing left this month: refused, nothing changes
        assertFalse(ledger.lanternLit)
        assertEquals(0, ledger.lanternStatus().getLong("leftHours"))
        assertEquals(first + 30 * 86_400_000L, ledger.nextLanternAt())
        now = first + 30 * 86_400_000L + 3_600_000L                     // the first lantern has left the window
        assertEquals(0, ledger.lightLantern())
    }

    @Test fun `the last lantern of the month is cut to the hours left`() {
        ledger.rollover()
        now = at(2026, 11, 5, 10, 0)
        ledger.lightLantern()                            // 72 used, runs its three days
        now = at(2026, 11, 8, 10, 0)
        ledger.lightLantern()                            // the second, 72 left: planned for 72
        now += 50 * 3_600_000L; ledger.putOutLantern()          // put out after 50: 72 + 50 = 122 used, 22 left
        now = at(2026, 11, 10, 10, 0)
        assertEquals(0, ledger.lightLantern())           // lit for the 22 hours left, no more
        assertEquals(at(2026, 11, 10, 10, 0) + 22 * 3_600_000L, ledger.lanternUntil)
    }

    @Test fun `a refused light does not extend a Lantern that is already lit`() {
        ledger.rollover()
        now = at(2026, 11, 5, 10, 0)
        ledger.lightLantern()
        val until = ledger.lanternUntil
        now += 3_600_000L; ledger.lightLantern()                 // already lit: nothing changes
        assertEquals(until, ledger.lanternUntil)
    }

    @Test fun `the page can tell when lit time is free again`() {
        ledger.rollover()
        now = at(2026, 11, 5, 10, 0)
        val first = now
        ledger.lightLantern(); now += 3 * 86_400_000L
        ledger.lightLantern(); now += 3 * 86_400_000L; ledger.putOutLantern()
        assertEquals(first + 30 * 86_400_000L, ledger.lanternStatus().getLong("nextAllowedAt"))
        now = first + 30 * 86_400_000L - 1
        assertEquals(-1, ledger.lightLantern())          // one ms early: still none
    }

    @Test fun `three missed days switch the penalty to Re-entry, which reopens everything`() {
        ledger.rollover()
        now = at(2026, 11, 4, 10, 0); ledger.dailyCleared()
        now = at(2026, 11, 6, 10, 0)                    // missed the 4th? no: cleared. Missed the 5th
        assertFalse(ledger.reentry)
        now = at(2026, 11, 8, 10, 0)                    // missed the 5th, 6th, 7th
        assertTrue(ledger.reentry)
        assertTrue(ledger.reentryCleared())
        assertFalse(ledger.sealed())
        assertEquals(0, ledger.missedStreak)
    }

    /* ---------- the day log, rest days and the Guild view (doc 12) ---------- */

    @Test fun `a clear is logged with its time and shows in the Guild days`() {
        ledger.rollover()
        now = at(2026, 11, 3, 7, 12)
        ledger.dailyCleared()
        val today = ledger.guildDays(3).last()
        assertEquals('c', today.status)
        assertEquals(now, today.clearedAt)
    }

    @Test fun `a Lantern day is off, never missed, and never a penalty`() {
        ledger.rollover()
        ledger.lightLantern()
        now = at(2026, 11, 4, 10, 0)
        ledger.rollover()
        assertFalse(ledger.inPenalty)
        assertEquals('o', ledger.guildDays(2).first().status)
    }

    @Test fun `rest days are declared ahead, one a week, and are not misses`() {
        ledger.rollover()
        val tomorrow = java.time.LocalDate.of(2026, 11, 4)
        assertFalse("not today", ledger.declareRest(java.time.LocalDate.of(2026, 11, 3)))
        assertTrue(ledger.declareRest(tomorrow))
        assertFalse("one a week", ledger.declareRest(java.time.LocalDate.of(2026, 11, 6)))
        assertTrue("next week is fine", ledger.declareRest(java.time.LocalDate.of(2026, 11, 10)))
        ledger.dailyCleared()
        now = at(2026, 11, 5, 10, 0)            // the rest day passed untouched
        ledger.rollover()
        assertFalse(ledger.inPenalty)
        assertEquals(listOf<Char?>('c', 'o', null), ledger.guildDays(3).map { it.status })
    }

    @Test fun `drain minutes are kept per game day, zero-filled, and the oldest day falls out after 30`() {
        ledger.rollover()
        minutes(10)                                     // 10 min on the 3rd
        now = at(2026, 11, 4, 10, 0); ledger.rollover()
        minutes(3, cost = 2)                            // cost doesn't change real minutes: 3 min on the 4th
        val h = ledger.drainHistory(3)
        assertEquals(listOf(0, 10, 3), h.map { it.second })   // 2nd, 3rd, 4th: the 2nd has nothing
        assertEquals(java.time.LocalDate.of(2026, 11, 4), h.last().first)
        now = at(2026, 12, 6, 10, 0); ledger.rollover()
        assertEquals(0, ledger.drainHistory(30).sumOf { it.second })   // the 3rd is 33 days back: dropped from the 30-day map
    }

    @Test fun `streaks count clears, skip off days, and break on a miss`() {
        ledger.rollover()
        for (d in 3..6) { now = at(2026, 11, d, 9, 0); ledger.dailyCleared() }      // 4 clears
        now = at(2026, 11, 7, 9, 0); ledger.lightLantern(); ledger.putOutLantern()  // an off day
        now = at(2026, 11, 8, 9, 0); ledger.dailyCleared()                          // 5
        assertEquals(5 to 5, ledger.streaks())
        now = at(2026, 11, 10, 9, 0); ledger.rollover()                            // the 9th was missed
        assertEquals(0 to 5, ledger.streaks())
    }

    @Test fun `past clears from the engine fill gaps, only with times inside that day`() {
        ledger.rollover()
        now = at(2026, 11, 5, 10, 0); ledger.rollover()
        assertTrue(ledger.backfillClear(java.time.LocalDate.of(2026, 11, 4), at(2026, 11, 4, 21, 0)))
        assertFalse("not today", ledger.backfillClear(java.time.LocalDate.of(2026, 11, 5), at(2026, 11, 5, 9, 0)))
        assertFalse("time outside the day", ledger.backfillClear(java.time.LocalDate.of(2026, 11, 3), at(2026, 11, 2, 21, 0)))
        assertEquals(listOf<Char?>(null, 'c', null), ledger.guildDays(3).map { it.status })
    }
}
