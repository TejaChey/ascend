package app.cheyme.system

/**
 * Drain apps (docs/06 §10): which packages cost Mana. Personal-build defaults;
 * in the full app this list comes from the user's Contract, not code.
 */
object Drain {
    val apps: Map<String, String> = mapOf(
        "com.instagram.android" to "Instagram",
        "com.google.android.youtube" to "YouTube",
        "com.twitter.android" to "X",
    )

    fun label(pkg: String): String? = apps[pkg]
}
