package app.cheyme.system

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class DrainTest {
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
}
