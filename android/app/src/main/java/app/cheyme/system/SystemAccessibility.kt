package app.cheyme.system

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent

/**
 * Personal build only (docs/06 §2.1). Two jobs:
 * 1. See app switches the moment they happen, so a locked app is caught as it opens.
 * 2. Send a Drain app away the way your thumb would: Back out of it, then Home. Going straight
 *    Home makes YouTube turn a playing video into a floating window; backing out closes the player
 *    first, so nothing is left to float.
 * It never reads what's on screen beyond which app owns a window.
 */
class SystemAccessibility : AccessibilityService() {

    companion object {
        @Volatile var instance: SystemAccessibility? = null
        fun enabled() = instance != null
    }

    private val main = Handler(Looper.getMainLooper())

    override fun onServiceConnected() { instance = this }
    override fun onDestroy() { instance = null; super.onDestroy() }
    override fun onInterrupt() {}

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED ||
            event.eventType == AccessibilityEvent.TYPE_WINDOWS_CHANGED) WatcherService.instance?.pollNow()
    }

    private fun inFront(pkg: String) = rootInActiveWindow?.packageName == pkg
    private fun floating(pkg: String) = windows.any { it.isInPictureInPictureMode && it.root?.packageName == pkg }

    /** Back out of [pkg] until it's gone from the front (at most 6 presses), end any floating window, then Home. */
    fun sendAway(pkg: String) = step(pkg, 0)

    private fun step(pkg: String, n: Int) {
        when {
            n >= 10 -> performGlobalAction(GLOBAL_ACTION_HOME)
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
                performGlobalAction(GLOBAL_ACTION_HOME)
                // One last look: if it still slipped into a floating window, go round again.
                main.postDelayed({ if (floating(pkg)) step(pkg, n + 1) }, 1_000)
            }
        }
    }
}
