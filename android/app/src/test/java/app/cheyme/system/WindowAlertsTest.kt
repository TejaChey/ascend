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

    // what pending() would show, for one day's windows (yesterday's unshown ones are dropped, not shown)
    private fun shows(s: WindowAlerts.Sync, fired: Set<String>, now: Long) = WindowAlerts.pending(s, fired, now, zone).first

    @Test fun aWindowShowsOnceWhenItOpens() {
        val now = at("2026-11-25T07:05:00+05:30")
        assertEquals(listOf("meds"), shows(sync(meds), emptySet(), now).map { it.def.id })
        assertTrue(shows(sync(meds), setOf("2026-11-25|meds"), now).isEmpty())   // already shown
    }

    @Test fun aDoneOrRetiredWindowIsNotShown() {
        val now = at("2026-11-25T07:05:00+05:30")
        assertTrue(shows(sync(meds, doneDay = "2026-11-25", done = setOf("meds")), emptySet(), now).isEmpty())
        assertTrue(shows(sync(meds.copy(retiredFrom = "2026-11-25")), emptySet(), now).isEmpty())
    }

    @Test fun aWindowThatHasClosedStaysQuiet() {
        val late = at("2026-11-25T09:30:00+05:30")   // it closed at 08:00
        assertTrue(shows(sync(meds), emptySet(), late).isEmpty())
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
        // at 09:41 neither has been shown: both wait, merged into one window
        assertEquals(listOf(0, 1), shows(sync(water), emptySet(), at("2026-11-25T09:41:00+05:30")).single().ks)
    }

    @Test fun aShownReminderIsNotShownAgainAndTheOthersStillAre() {
        val fired = setOf(WindowAlerts.key("2026-11-25", water, 0), WindowAlerts.key("2026-11-25", water, 1))
        assertTrue(shows(sync(water), fired, at("2026-11-25T09:41:00+05:30")).isEmpty())
        assertEquals(listOf(2), shows(sync(water), fired, at("2026-11-25T10:21:00+05:30")).single().ks)
    }

    @Test fun doneStopsEveryReminderThatDay() {
        val done = sync(water, doneDay = "2026-11-25", done = setOf("water"))
        assertTrue(shows(done, emptySet(), at("2026-11-25T09:41:00+05:30")).isEmpty())
        // the next reminder is tomorrow's first one
        assertEquals(at("2026-11-26T09:00:00+05:30"), WindowAlerts.nextOpen(done, emptySet(), at("2026-11-25T09:05:00+05:30"), zone))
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

    /* ----- Waiting and merging (the phone locked from 07:00 to 11:00) ----- */

    private val drink = WindowAlerts.Def("drink", "Drink water", 7 * 60, 19 * 60 + 40, null, every = 40, times = 20)

    @Test fun remindersMissedWhileLockedBecomeOneWindow() {
        // 07:00, 07:40, 08:20, 09:00, 09:40, 10:20 were due; at 11:00 the 11:00 one is due too
        val (show, stale) = WindowAlerts.pending(sync(drink), emptySet(), at("2026-11-25T10:59:00+05:30"), zone)
        assertEquals(1, show.size)
        assertEquals(listOf(0, 1, 2, 3, 4, 5), show[0].ks)
        assertEquals(at("2026-11-25T07:00:00+05:30"), show[0].firstAt)
        assertEquals(at("2026-11-25T10:20:00+05:30"), show[0].lastAt)
        assertTrue(stale.none { it.day == "2026-11-25" })          // only yesterday's unshown ones are dropped
    }

    @Test fun shownRemindersDontComeBackAndTheNextOneStandsAlone() {
        val shown = (0..5).map { WindowAlerts.key("2026-11-25", drink, it) }.toSet()
        val (show, _) = WindowAlerts.pending(sync(drink), shown, at("2026-11-25T11:01:00+05:30"), zone)
        assertEquals(listOf(6), show.single().ks)                       // 11:00, on its own
    }

    @Test fun yesterdaysRemindersAndClosedWindowsGoStale() {
        // just after 04:00: yesterday's unshown reminders are dropped, not shown
        val (show, stale) = WindowAlerts.pending(sync(drink), emptySet(), at("2026-11-26T04:30:00+05:30"), zone)
        assertTrue(show.isEmpty())
        assertEquals(20, stale.size)
        // a fixed-time window waits while it is open, and is dropped once it has closed
        assertEquals(listOf("meds"), WindowAlerts.pending(sync(meds), emptySet(), at("2026-11-25T07:50:00+05:30"), zone).first.map { it.def.id })
        val late = WindowAlerts.pending(sync(meds), emptySet(), at("2026-11-25T08:10:00+05:30"), zone)
        assertTrue(late.first.isEmpty()); assertEquals(1, late.second.count { it.day == "2026-11-25" })
    }

    @Test fun doneQuestsWantNothing() {
        val done = sync(drink, doneDay = "2026-11-25", done = setOf("drink"))
        val (show, stale) = WindowAlerts.pending(done, emptySet(), at("2026-11-25T11:00:00+05:30"), zone)
        assertTrue(show.isEmpty()); assertTrue(stale.none { it.day == "2026-11-25" })
    }
}
