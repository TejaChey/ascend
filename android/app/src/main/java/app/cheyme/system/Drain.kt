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

    fun label(pkg: String): String? = apps[pkg]?.label
    fun cost(pkg: String): Int = apps[pkg]?.costPerMinute ?: 0
}
