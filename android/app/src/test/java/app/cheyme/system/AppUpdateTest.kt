package app.cheyme.system

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AppUpdateTest {
    private val file = """{"versionCode":12,"versionName":"0.5","apk":"Ascend-friends-0.5.apk",
        "sha256":"ABCDEF","size":7500000,"notes":"Gate fixes"}"""

    @Test fun `a valid version file is read, with the checksum in lower case`() {
        val l = AppUpdate.parse(file)!!
        assertEquals(12, l.versionCode)
        assertEquals("0.5", l.versionName)
        assertEquals("Ascend-friends-0.5.apk", l.apk)
        assertEquals("abcdef", l.sha256)
        assertEquals(7_500_000L, l.size)
        assertEquals("Gate fixes", l.notes)
    }

    @Test fun `a file without a version or checksum is refused`() {
        assertNull(AppUpdate.parse("""{"versionName":"0.5"}"""))
        assertNull(AppUpdate.parse("not json"))
    }

    @Test fun `only a higher build counts as newer`() {
        val l = AppUpdate.parse(file)
        assertTrue(AppUpdate.isNewer(l, 11))
        assertFalse(AppUpdate.isNewer(l, 12))
        assertFalse(AppUpdate.isNewer(l, 13))
        assertFalse(AppUpdate.isNewer(null, 1))
    }

    @Test fun `the APK is fetched from the same server as the version file`() {
        val l = AppUpdate.parse(file)!!
        assertEquals("https://guild.example.dev/app/Ascend-friends-0.5.apk",
            AppUpdate.apkUrl("https://guild.example.dev/app/latest.json", l))
    }

    @Test fun `the pop-up lists the changes, or the one-line notes from an older version file`() {
        val withList = AppUpdate.parse("""{"versionCode":13,"versionName":"0.5","apk":"a.apk","sha256":"ab","notes":"Fuel",
            "changes":["New tab bar","Photos now reach the food reader",""]}""")!!
        assertEquals(listOf("New tab bar", "Photos now reach the food reader"), withList.changes)
        assertEquals(listOf("Gate fixes"), AppUpdate.parse(file)!!.changes)
    }
}
