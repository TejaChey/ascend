package app.cheyme.system

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class DrainTest {
    @org.junit.Before fun reset() = Drain.resetForTest()
    @Test fun `address bars map to the right site`() {
        assertEquals("web:youtube", Drain.siteFor("m.youtube.com/watch?v=abc"))
        assertEquals("web:youtube", Drain.siteFor("https://www.youtube.com/shorts/xyz"))
        assertEquals("web:youtube", Drain.siteFor("youtu.be/abc"))
        assertEquals("web:instagram", Drain.siteFor("instagram.com/reels"))
        assertEquals("web:x", Drain.siteFor("https://x.com/home"))
        assertEquals("web:x", Drain.siteFor("mobile.twitter.com"))
    }

    @Test fun `other sites and searches are not Drain`() {
        assertNull(Drain.siteFor("google.com/search?q=youtube"))
        assertNull(Drain.siteFor("youtube tutorial java"))       // typed search, not an address
        assertNull(Drain.siteFor("notyoutube.com"))
        assertNull(Drain.siteFor("box.com"))
        assertNull(Drain.siteFor(null))
    }

    @Test fun `sites cost and label like the apps`() {
        assertEquals(1, Drain.cost("web:instagram"))
        assertEquals("YouTube (web)", Drain.label("web:youtube"))
    }

    @Test fun `title-bar browsers are matched by the sites' own title patterns`() {
        assertEquals("web:instagram", Drain.siteForTitle("Instagram"))
        assertEquals("web:instagram", Drain.siteForTitle("Teja (@teja) • Instagram photos and videos"))
        assertEquals("web:youtube", Drain.siteForTitle("Lo-fi beats to study to - YouTube"))
        assertEquals("web:x", Drain.siteForTitle("Home / X"))
        assertNull(Drain.siteForTitle("How YouTube changed music | The Guardian"))
        assertNull(Drain.siteForTitle("Instagram's new feature explained"))
        assertNull(Drain.siteForTitle("Google"))
    }

    @Test fun `added sites and apps count straight away`() {
        assertNull(Drain.addSite("https://www.reddit.com/r/all", 2))
        assertEquals("web:reddit.com", Drain.siteFor("old.reddit.com/r/x"))
        assertEquals(2, Drain.cost("web:reddit.com"))
        assertEquals("web:reddit.com", Drain.siteForTitle("Funny cats - Reddit"))
        assertNull(Drain.addApp("com.reddit.frontpage", "Reddit", 1))
        assertEquals("Reddit", Drain.label("com.reddit.frontpage"))
    }

    @Test fun `never-blockable apps can't be added, and nonsense sites are refused`() {
        org.junit.Assert.assertNotNull(Drain.addApp("com.google.android.dialer", "Phone", 1))
        org.junit.Assert.assertNotNull(Drain.addSite("not a site", 1))
        org.junit.Assert.assertNotNull(Drain.addSite("youtube.com", 1))      // already there
    }

    @Test fun `removing takes 72 hours and can be cancelled`() {
        var now = 1_000_000L; Drain.clock = { now }
        Drain.requestRemove("com.google.android.youtube")
        now += 71 * 3_600_000L
        assertEquals("YouTube", Drain.label("com.google.android.youtube"))   // still a Drain app
        Drain.cancelRemove("com.google.android.youtube")
        now += 5 * 3_600_000L
        assertEquals("YouTube", Drain.label("com.google.android.youtube"))   // cancelled
        Drain.requestRemove("web:x")
        now += 72 * 3_600_000L + 1
        assertNull(Drain.label("web:x"))
        assertNull(Drain.siteFor("x.com/home"))
    }
}
