package app.cheyme.system

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.ZoneId
import java.time.ZonedDateTime

class WindowAlertsTest {
    private val zone = ZoneId.of("Asia/Kolkata")
    private fun at(s: String): Long = ZonedDateTime.parse(s).toInstant().toEpochMilli()
    private val meds = WindowAlerts.Def("meds", "Meds", 7 * 60, 8 * 60, null)
    private fun sync(vararg defs: WindowAlerts.Def, doneDay: String = "", done: Set<String> = emptySet()) =
        WindowAlerts.Sync(defs.toList(), doneDay, done)

    @Test fun engineDayRunsFourToFour() {
        assertEquals("2026-11-24", WindowAlerts.dayOf(at("2026-11-25T02:00:00+05:30"), zone))
        assertEquals("2026-11-25", WindowAlerts.dayOf(at("2026-11-25T05:00:00+05:30"), zone))
    }

    @Test fun aWindowOpensAtItsStartOnTheEngineDay() {
        assertEquals(at("2026-11-25T07:00:00+05:30"), WindowAlerts.opensAt("2026-11-25", 7 * 60, zone))
        // a start before 04:00 falls on the next calendar day
        assertEquals(at("2026-11-26T02:00:00+05:30"), WindowAlerts.opensAt("2026-11-25", 2 * 60, zone))
    }

    @Test fun duePopsUpOnceWhenTheWindowOpens() {
        val now = at("2026-11-25T07:05:00+05:30")
        assertEquals(listOf("meds"), WindowAlerts.due(sync(meds), emptySet(), now, zone).map { it.def.id })
        assertTrue(WindowAlerts.due(sync(meds), setOf("2026-11-25|meds"), now, zone).isEmpty())   // already shown
    }

    @Test fun aDoneOrRetiredWindowIsNotDue() {
        val now = at("2026-11-25T07:05:00+05:30")
        assertTrue(WindowAlerts.due(sync(meds, doneDay = "2026-11-25", done = setOf("meds")), emptySet(), now, zone).isEmpty())
        assertTrue(WindowAlerts.due(sync(meds.copy(retiredFrom = "2026-11-25")), emptySet(), now, zone).isEmpty())
    }

    @Test fun aLongOverdueWindowStaysQuiet() {
        val late = at("2026-11-25T09:30:00+05:30")   // two and a half hours after it opened
        assertTrue(WindowAlerts.due(sync(meds), emptySet(), late, zone).isEmpty())
    }

    @Test fun theNextOpenIsTheNextStartStillWanted() {
        val early = at("2026-11-25T06:00:00+05:30")
        assertEquals(at("2026-11-25T07:00:00+05:30"), WindowAlerts.nextOpen(sync(meds), emptySet(), early, zone))
        val afterwards = at("2026-11-25T07:30:00+05:30")
        assertEquals(at("2026-11-26T07:00:00+05:30"), WindowAlerts.nextOpen(sync(meds), emptySet(), afterwards, zone))
        assertNull(WindowAlerts.nextOpen(sync(meds.copy(retiredFrom = "2026-11-25")), emptySet(), early, zone))
    }

    private val water = WindowAlerts.Def("water", "Drink water", 9 * 60, 10 * 60 + 20, null, every = 40, times = 3)

    @Test fun aRepeatingQuestPopsUpAtEachReminder() {
        // 09:00, 09:40 and 10:20
        val times = WindowAlerts.occurrences(water, "2026-11-25", zone).map { it.second }
        assertEquals(listOf(at("2026-11-25T09:00:00+05:30"), at("2026-11-25T09:40:00+05:30"), at("2026-11-25T10:20:00+05:30")), times)
        // at 09:41 the first reminder is over the grace period, the second is due
        assertEquals(listOf(1), WindowAlerts.due(sync(water), emptySet(), at("2026-11-25T09:41:00+05:30"), zone).map { it.k })
    }

    @Test fun aShownReminderIsNotShownAgainAndTheOthersStillAre() {
        val fired = setOf(WindowAlerts.key("2026-11-25", water, 1))
        assertTrue(WindowAlerts.due(sync(water), fired, at("2026-11-25T09:41:00+05:30"), zone).isEmpty())
        assertEquals(listOf(2), WindowAlerts.due(sync(water), fired, at("2026-11-25T10:21:00+05:30"), zone).map { it.k })
    }

    @Test fun doneStopsEveryReminderThatDay() {
        val done = sync(water, doneDay = "2026-11-25", done = setOf("water"))
        assertTrue(WindowAlerts.due(done, emptySet(), at("2026-11-25T09:41:00+05:30"), zone).isEmpty())
        // the next reminder is tomorrow's first one
        assertEquals(at("2026-11-26T09:00:00+05:30"), WindowAlerts.nextOpen(done, emptySet(), at("2026-11-25T09:05:00+05:30"), zone))
    }

    @Test fun theNextReminderIsTheNextOneStillWanted() {
        assertEquals(at("2026-11-25T09:40:00+05:30"), WindowAlerts.nextOpen(sync(water), emptySet(), at("2026-11-25T09:05:00+05:30"), zone))
    }

    @Test fun keysKeepTheWindowFormForTheFirstPopUp() {
        assertEquals("2026-11-25|meds", WindowAlerts.key("2026-11-25", meds, 0))
        assertEquals("2026-11-25|water|1", WindowAlerts.key("2026-11-25", water, 1))
    }

    @Test fun parsesRepeatingQuests() {
        val s = WindowAlerts.parse("""{"defs":[{"id":"water","name":"Drink water","start":"09:00","end":"10:20",""" +
            """"retiredFrom":null,"every":40,"times":3}],"doneDay":"","done":[]}""")
        assertEquals(WindowAlerts.Def("water", "Drink water", 540, 620, null, every = 40, times = 3), s.defs[0])
    }

    @Test fun parsesThePagesReport() {
        val s = WindowAlerts.parse("""{"defs":[{"id":"meds","name":"Meds","start":"07:00","end":"08:00","retiredFrom":null}],""" +
            """"doneDay":"2026-11-25","done":["x"]}""")
        assertEquals(listOf(meds), s.defs)
        assertEquals("2026-11-25", s.doneDay)
        assertEquals(setOf("x"), s.done)
    }
}
