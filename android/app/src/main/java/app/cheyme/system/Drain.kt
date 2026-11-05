package app.cheyme.system

/**
 * Drain apps (docs/06 §10): which packages cost Mana. Personal-build defaults;
 * in the full app this list comes from the user's Contract, not code.
 */
object Drain {
    data class App(val label: String, val costPerMinute: Int)

    // App-level rate: 1 crystal/min. Reels and Shorts cost ×2 once screen-type detection
    // (Accessibility, docs/06 §2.1) can tell them apart from the feed.
    val apps: Map<String, App> = mapOf(
        "com.instagram.android" to App("Instagram", 1),
        "com.google.android.youtube" to App("YouTube", 1),
        "com.twitter.android" to App("X", 1),
    )

    /**
     * The same three, opened as websites in a browser. Their keys stand in for a package name
     * everywhere (passes, the wall, the Penalty Zone), so a tab costs and locks like the app.
     */
    val sites: Map<String, App> = mapOf(
        "web:instagram" to App("Instagram (web)", 1),
        "web:youtube" to App("YouTube (web)", 1),
        "web:x" to App("X (web)", 1),
    )
    private val hosts = mapOf(
        "instagram.com" to "web:instagram",
        "youtube.com" to "web:youtube", "youtu.be" to "web:youtube",
        "x.com" to "web:x", "twitter.com" to "web:x",
    )

    /** Browsers whose address bar the Accessibility service reads (only the site's host, nothing else). */
    val browsers = setOf(
        "com.android.chrome", "com.chrome.beta", "com.brave.browser", "com.microsoft.emmx", "org.mozilla.firefox",
        "com.sec.android.app.sbrowser", "com.vivo.browser", "com.android.browser", "com.opera.browser",
        "com.duckduckgo.mobile.android", "com.kiwibrowser.browser",
    )

    /** "m.youtube.com/watch?v=…" or "https://www.instagram.com/reels" → its site key, else null. */
    fun siteFor(addressBar: String?): String? {
        val host = addressBar?.trim()?.lowercase()?.substringAfter("://")?.substringBefore('/')?.substringBefore('?')
            ?.substringBefore(':') ?: return null
        if (' ' in host || '.' !in host) return null     // a search being typed, not an address
        return hosts.entries.firstOrNull { host == it.key || host.endsWith("." + it.key) }?.value
    }

    /**
     * Some browsers (Vivo's) show the page title instead of the address. These sites' own title
     * patterns, kept narrow so an article that merely mentions YouTube doesn't count.
     */
    fun siteForTitle(title: String?): String? {
        val t = title?.trim() ?: return null
        return when {
            t.equals("YouTube", true) || t.endsWith(" - YouTube") -> "web:youtube"
            t.equals("Instagram", true) || t.endsWith("• Instagram") || t.contains("• Instagram photos and videos")
                || t.contains(" on Instagram: ") -> "web:instagram"
            t == "X" || t.endsWith(" / X") || t.contains(" on X: ") -> "web:x"
            else -> null
        }
    }

    fun label(pkg: String): String? = apps[pkg]?.label ?: sites[pkg]?.label
    fun cost(pkg: String): Int = apps[pkg]?.costPerMinute ?: sites[pkg]?.costPerMinute ?: 0
}
