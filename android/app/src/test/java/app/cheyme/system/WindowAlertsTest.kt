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

    @Test fun parsesThePagesReport() {
        val s = WindowAlerts.parse("""{"defs":[{"id":"meds","name":"Meds","start":"07:00","end":"08:00","retiredFrom":null}],""" +
            """"doneDay":"2026-11-25","done":["x"]}""")
        assertEquals(listOf(meds), s.defs)
        assertEquals("2026-11-25", s.doneDay)
        assertEquals(setOf("x"), s.done)
    }
}
