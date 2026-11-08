package app.cheyme.system

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Personal build only (docs/06 §2.1). Two jobs:
 * 1. See app switches the moment they happen, so a locked app is caught as it opens.
 * 2. Send a Drain app away the way your thumb would: Back out of it, then Home. Going straight
 *    Home makes YouTube turn a playing video into a floating window; backing out closes the player
 *    first, so nothing is left to float.
 * 3. In a browser, read only the address bar's site, so instagram.com, youtube.com and x.com are
 *    treated like the apps. Nothing else on the page is read, and nothing is stored or sent.
 */
class SystemAccessibility : AccessibilityService() {

    companion object {
        @Volatile var instance: SystemAccessibility? = null
        fun enabled() = instance != null

        /** You turned it on at some point, and it's off now (paused for a payment app, or switched off). */
        fun reduced(context: android.content.Context) = !enabled() &&
            context.getSharedPreferences("a11y", MODE_PRIVATE).getBoolean("wanted", false)
        fun pausedForPayment(context: android.content.Context) = !enabled() &&
            context.getSharedPreferences("a11y", MODE_PRIVATE).getBoolean("paused", false)
    }

    private val prefs by lazy { getSharedPreferences("a11y", MODE_PRIVATE) }

    private val main = Handler(Looper.getMainLooper())

    override fun onServiceConnected() {
        instance = this
        prefs.edit().putBoolean("wanted", true).putBoolean("paused", false).apply()
    }
    override fun onDestroy() { instance = null; super.onDestroy() }
    override fun onInterrupt() {}

    /** The Drain site open in the browser in front ("web:youtube"…), and which browser. */
    @Volatile var site: String? = null; private set
    @Volatile var siteBrowser: String? = null; private set
    private var lastRead = 0L

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        val pkg = event.packageName?.toString()
        // A payment app is opening: step aside so its anti-fraud check passes. Android only lets you
        // switch it back on (hold both volume keys once the shortcut is set).
        if (pkg != null && pkg in Drain.PAYMENT && event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            prefs.edit().putBoolean("paused", true).commit()
            instance = null
            disableSelf()
            return
        }
        val stateChange = event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED ||
            event.eventType == AccessibilityEvent.TYPE_WINDOWS_CHANGED
        if (pkg != null && pkg in Drain.browsers) {
            // Page content changes constantly: read the address bar at most every 400 ms.
            val now = SystemClock.uptimeMillis()
            if (stateChange || now - lastRead > 400) { lastRead = now; readSite(pkg) }
        }
        if (stateChange) WatcherService.instance?.pollNow()
    }

    private fun readSite(pkg: String) {
        val root = rootInActiveWindow ?: return
        if (root.packageName != pkg) return
        val bar = addressBar(root, pkg)
        val now = Drain.siteFor(bar) ?: Drain.siteForTitle(bar)
        if (now != site || pkg != siteBrowser) {
            site = now; siteBrowser = pkg
            WatcherService.instance?.pollNow()
        }
    }

    /** The address bar's text: known ids first (Chrome, Brave, Edge, Firefox, Samsung, Opera, DDG), then any url-ish field. */
    private fun addressBar(root: AccessibilityNodeInfo, pkg: String): String? {
        for (id in listOf("url_bar", "mozac_browser_toolbar_url_view", "location_bar_edit_text", "omnibarTextInput", "url_field", "url", "search_content"))
            root.findAccessibilityNodeInfosByViewId("$pkg:id/$id").firstOrNull()?.text?.let { return it.toString() }
        // Fallback (e.g. the Vivo browser): breadth-first, top of the screen, a field whose id looks like an address bar.
        val queue = ArrayDeque(listOf(root)); var seen = 0
        while (queue.isNotEmpty() && seen++ < 250) {
            val n = queue.removeFirst()
            val id = n.viewIdResourceName?.lowercase() ?: ""
            if (n.text != null && listOf("url", "address", "omnibar", "location", "search_box", "title_bar").any { it in id })
                return n.text.toString()
            for (i in 0 until n.childCount) n.getChild(i)?.let(queue::addLast)
        }
        return null
    }

    private fun inFront(pkg: String) = rootInActiveWindow?.packageName == pkg
    private fun floating(pkg: String) = windows.any { it.isInPictureInPictureMode && it.root?.packageName == pkg }

    /** Does [pkg] have any window on screen right now (full, split, floating or PiP)? */
    fun hasWindow(pkg: String) = runCatching { windows.any { it.root?.packageName == pkg } }.getOrDefault(true)

    /** Back out of [pkg] until it's gone from the front (at most 6 presses), end any floating window, then Home. */
    fun sendAway(pkg: String) {
        busyUntil = SystemClock.uptimeMillis() + 8_000
        if (pkg.startsWith("web:")) stepSite(pkg, siteBrowser, 0) else step(pkg, 0)
    }

    /** True while Back/Home presses are in flight: whatever flashes past then mustn't be judged. */
    val sendingAway get() = SystemClock.uptimeMillis() < busyUntil
    @Volatile private var busyUntil = 0L
    private fun home() {
        performGlobalAction(GLOBAL_ACTION_HOME)
        main.postDelayed({ busyUntil = 0 }, 600)    // let Home land before judging resumes
    }

    /** A site: Back through the tab's history until it's no longer that site (at most 8), then Home. */
    private fun stepSite(key: String, browser: String?, n: Int) {
        // Back can close a tab and drop you into the previous app: once the browser isn't in front, just go Home.
        if (browser == null || !inFront(browser)) { home(); return }
        readSite(browser)
        if (site == key && n < 8) {
            performGlobalAction(GLOBAL_ACTION_BACK)
            main.postDelayed({ stepSite(key, browser, n + 1) }, 450)
        } else home()
    }

    private fun step(pkg: String, n: Int) {
        when {
            n >= 10 -> home()
            floating(pkg) -> {
                // Bring the floating video back to full screen so it can be backed out of.
                packageManager.getLaunchIntentForPackage(pkg)?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    ?.let { runCatching { startActivity(it) } }
                main.postDelayed({ step(pkg, n + 1) }, 700)
            }
            inFront(pkg) && n < 7 -> {
                performGlobalAction(GLOBAL_ACTION_BACK)
                main.postDelayed({ step(pkg, n + 1) }, 350)
            }
            else -> {
                home()
                // One last look: if it still slipped into a floating window, go round again.
                main.postDelayed({ if (floating(pkg)) step(pkg, n + 1) }, 1_000)
            }
        }
    }
}
