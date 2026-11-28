package app.cheyme.system

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GateCheckInsTest {
    private val due = 1_000_000L

    @Test fun postsOnceWhenItFallsDue() {
        assertFalse(GateCheckIns.shouldPost(due - 1, due, 0))           // not due yet
        assertTrue(GateCheckIns.shouldPost(due, due, 0))                 // due now
        assertFalse(GateCheckIns.shouldPost(due + 1_000, due, due))      // already posted for this one
    }

    @Test fun staysQuietAfterItsFiveMinutes() {
        assertTrue(GateCheckIns.shouldPost(due + GateCheckIns.WINDOW_MS - 1, due, 0))
        assertFalse(GateCheckIns.shouldPost(due + GateCheckIns.WINDOW_MS, due, 0))
    }

    @Test fun noCheckInMeansNothingToPost() {
        assertFalse(GateCheckIns.shouldPost(due, 0, 0))
    }
}
