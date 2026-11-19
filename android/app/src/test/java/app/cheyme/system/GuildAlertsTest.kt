package app.cheyme.system

import app.cheyme.system.guild.GuildAlerts
import app.cheyme.system.guild.GuildAlerts.Alert
import app.cheyme.system.guild.GuildAlerts.Board
import app.cheyme.system.guild.GuildAlerts.Champion
import app.cheyme.system.guild.GuildAlerts.Row
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GuildAlertsTest {
    private val names = mapOf("me" to "You", "a" to "Arjun", "m" to "Meera", "k" to "Kabir")
    private fun board(vararg rows: Pair<String, Int?>, week: String = "2026-11-16", fb: String? = null, mi: String? = null,
                      lastWeek: String? = null, lastPlace: Int? = null, crown: Set<String> = emptySet(), champs: List<Champion> = emptyList(),
                      raid: GuildAlerts.Raid? = null) =
        Board("Night Shift", week, rows.map { Row(it.first, it.second) }, names, fb, mi, lastWeek, lastPlace, crown, champs, raid)
    private fun kinds(a: List<Alert>) = a.map { it.kind }

    @Test fun `someone passes me`() {
        val a = GuildAlerts.diff(board("a" to 2, "me" to 1), board("a" to 1, "me" to 2), "me", true)
        assertEquals(listOf("overtaken"), kinds(a))
        assertEquals("[Arjun has overtaken you. 2nd in Night Shift.]", a[0].text)
    }

    @Test fun `I pass someone`() {
        val a = GuildAlerts.diff(board("a" to 1, "me" to 2), board("me" to 1, "a" to 2), "me", true)
        assertEquals(listOf("overtook"), kinds(a))
        assertEquals("[You overtook Arjun. 1st in Night Shift.]", a[0].text)
    }

    @Test fun `someone joins the ranked list above me from unranked`() {
        val a = GuildAlerts.diff(board("me" to 1, "k" to null), board("k" to 1, "me" to 2), "me", true)
        assertEquals(listOf("overtaken"), kinds(a))
    }

    @Test fun `someone ranked below me stays below`() {
        assertTrue(GuildAlerts.diff(board("me" to 1, "k" to null), board("me" to 1, "k" to 2), "me", true).isEmpty())
    }

    @Test fun `a new week produces no overtake alerts`() {
        val a = GuildAlerts.diff(board("a" to 2, "me" to 1, week = "2026-11-09"), board("a" to 1, "me" to 2, week = "2026-11-16"), "me", true)
        assertTrue(a.isEmpty())
    }

    @Test fun `overtake alerts can be switched off, and need me on the board`() {
        assertTrue(GuildAlerts.diff(board("a" to 2, "me" to 1), board("a" to 1, "me" to 2), "me", false).isEmpty())
        assertTrue(GuildAlerts.diff(board("a" to 1, "me" to null), board("a" to 1, "m" to 2, "me" to null), "me", true).isEmpty())
    }

    @Test fun `First Blood and most improved become mine`() {
        val a = GuildAlerts.diff(board("me" to 1, fb = "a", mi = null), board("me" to 1, fb = "me", mi = "me"), "me", true)
        assertEquals(listOf("firstblood", "improved"), kinds(a))
        assertTrue("already mine: nothing new", GuildAlerts.diff(board("me" to 1, fb = "me", mi = "me"), board("me" to 1, fb = "me", mi = "me"), "me", true).isEmpty())
    }

    @Test fun `a finished week tells me my place, or that I am the Monarch`() {
        val old = board("me" to 1)
        val placed = GuildAlerts.diff(old, board("me" to 1, lastWeek = "2026-11-09", lastPlace = 3), "me", true)
        assertEquals("[Week complete. You placed 3rd in Night Shift.]", placed[0].text); assertTrue(placed[0].force)
        val crowned = GuildAlerts.diff(old, board("me" to 1, lastWeek = "2026-11-09", lastPlace = 1, crown = setOf("me")), "me", true)
        assertEquals("[Week complete. You are the Guild Monarch of Night Shift.]", crowned[0].text)
        val unranked = GuildAlerts.diff(old, board("me" to 1, lastWeek = "2026-11-09", lastPlace = null), "me", true)
        assertEquals("[Week complete in Night Shift. A new week begins.]", unranked[0].text)
        assertTrue("same final week again: silent", GuildAlerts.diff(board("me" to 1, lastWeek = "2026-11-09"), board("me" to 1, lastWeek = "2026-11-09"), "me", true).isEmpty())
    }

    @Test fun `ordinals`() {
        assertEquals(listOf("1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"), listOf(1, 2, 3, 4, 11, 12, 13, 21, 22).map(GuildAlerts::ord))
    }

    @Test fun `Season champions are announced once, only to me, and never on a first look`() {
        val b = board("me" to 1, champs = listOf(Champion(1, listOf("me")), Champion(2, listOf("a"))))
        val (first, keys) = GuildAlerts.seasons("g1", b, "me", emptySet(), announce = true)
        assertEquals(listOf("[Season 1 complete. You are its Monarch.]"), first.map { it.text })
        assertEquals(setOf("g1:1", "g1:2"), keys)
        assertTrue("seen already", GuildAlerts.seasons("g1", b, "me", keys, announce = true).first.isEmpty())
        val (fresh, freshKeys) = GuildAlerts.seasons("g1", b, "me", emptySet(), announce = false)
        assertTrue("a fresh phone: old Seasons are history", fresh.isEmpty()); assertEquals(keys, freshKeys)
    }

    private fun raid(status: String, id: String = "r1", winners: Set<String> = emptySet()) = GuildAlerts.Raid(id, status, "The Ant King", winners)

    @Test fun `a Raid starting, falling and escaping each tell the Guild once`() {
        val none = board("me" to 1)
        assertEquals(listOf("[Your Guild has started a Raid: The Ant King.]"), GuildAlerts.diff(none, board("me" to 1, raid = raid("active")), "me", true).map { it.text })
        assertTrue("no change: silent", GuildAlerts.diff(board("me" to 1, raid = raid("active")), board("me" to 1, raid = raid("active")), "me", true).isEmpty())
        val won = GuildAlerts.diff(board("me" to 1, raid = raid("active")), board("me" to 1, raid = raid("won", winners = setOf("me"))), "me", true)
        assertEquals("[The Ant King falls. Its shadow rises for you.]", won[0].text); assertTrue(won[0].force)
        val notMe = GuildAlerts.diff(board("me" to 1, raid = raid("active")), board("me" to 1, raid = raid("won", winners = setOf("a"))), "me", true)
        assertEquals("[The Ant King falls.]", notMe[0].text)
        val lost = GuildAlerts.diff(board("me" to 1, raid = raid("active")), board("me" to 1, raid = raid("lost")), "me", true)
        assertEquals("[The Ant King escaped. Your Guild can start another Raid.]", lost[0].text)
        assertTrue("an old finished Raid seen for the first time is not news", GuildAlerts.diff(board("me" to 1, raid = raid("won")), board("me" to 1, raid = raid("won")), "me", true).isEmpty())
    }
}
