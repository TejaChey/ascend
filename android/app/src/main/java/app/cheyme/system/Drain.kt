package app.cheyme.system

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Drain apps and sites (docs/06 §10): what costs Mana. Part of your Contract, edited in
 * Settings, stored on the phone. Instagram, YouTube and X are the starting list.
 *
 * The Ratchet (PRD §5.4.4, INV-07) applies: adding is instant, removing takes effect 72 hours
 * after you ask and can be cancelled in between. Apps that keep you safe or keep the phone
 * usable (calls, maps, camera, Settings, Cheyme) can never be added.
 */
object Drain {
    data class App(val label: String, val costPerMinute: Int, val removeAt: Long = 0)
    /** A site: its key stands in for a package everywhere (passes, the wall, the Penalty Zone). */
    data class Site(val label: String, val costPerMinute: Int, val hosts: List<String>, val removeAt: Long = 0)

    const val REMOVE_DELAY_MS = 72 * 3_600_000L

    /**
     * Payment and banking apps. They refuse to run while an untrusted Accessibility service is on
     * (an anti-fraud check), so the System switches its Accessibility off when one opens.
     * They can never be Drain apps either.
     */
    val PAYMENT = setOf(
        "com.google.android.apps.nbu.paisa.user", "com.phonepe.app", "net.one97.paytm", "in.org.npci.upiapp",
        "com.dreamplug.androidapp", "in.amazon.mShop.android.shopping", "com.mobikwik_new", "com.freecharge.android",
        "com.sbi.lotusintouch", "com.sbi.SBIFreedomPlus", "com.snapwork.hdfc", "com.csam.icici.bank.imobile",
        "com.axis.mobile", "com.msf.kbank.mobile", "com.bankofbaroda.mconnect", "com.pnb.mobilebanking",
        "com.canarabank.mobility", "com.idfcfirstbank.optimus", "com.yesbank", "com.indusind.mobile",
        "com.fedmobile", "com.unionbankofindia.mobilebanking",
    )

    /** Never blockable, whatever the Contract says. */
    val NEVER = setOf(
        "app.cheyme.system", "com.android.settings", "com.android.systemui",
        "com.google.android.dialer", "com.android.dialer", "com.android.incallui", "com.android.server.telecom",
        "com.google.android.apps.maps", "com.android.camera", "com.google.android.GoogleCamera",
        "com.android.emergency", "com.google.android.apps.safetyhub",
    ) + PAYMENT

    private val DEFAULT_APPS = mapOf(
        "com.instagram.android" to App("Instagram", 1),
        "com.google.android.youtube" to App("YouTube", 1),
        "com.twitter.android" to App("X", 1),
    )
    private val DEFAULT_SITES = mapOf(
        "web:instagram" to Site("Instagram (web)", 1, listOf("instagram.com")),
        "web:youtube" to Site("YouTube (web)", 1, listOf("youtube.com", "youtu.be")),
        "web:x" to Site("X (web)", 1, listOf("x.com", "twitter.com")),
    )

    // App-level rate. Reels and Shorts cost ×2 once screen-type detection can tell them apart from the feed.
    @Volatile var apps: Map<String, App> = DEFAULT_APPS; private set
    @Volatile var sites: Map<String, Site> = DEFAULT_SITES; private set

    /** Where the Contract is saved; null in unit tests (defaults only). */
    private var save: ((String) -> Unit)? = null
    var clock: () -> Long = System::currentTimeMillis

    fun load(context: Context) {
        val p = context.getSharedPreferences("drain", Context.MODE_PRIVATE)
        save = { p.edit().putString("contract", it).apply() }
        p.getString("contract", null)?.let { runCatching { fromJson(it) } }
    }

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
        return active(sites).entries.firstOrNull { (_, s) -> s.hosts.any { host == it || host.endsWith(".$it") } }?.key
    }

    /**
     * Some browsers (Vivo's) show the page title instead of the address. The built-in sites' own
     * title patterns, kept narrow so an article that merely mentions YouTube doesn't count; added
     * sites match a title that is, or ends with, their name.
     */
    fun siteForTitle(title: String?): String? {
        val t = title?.trim() ?: return null
        val builtIn = when {
            t.equals("YouTube", true) || t.endsWith(" - YouTube") -> "web:youtube"
            t.equals("Instagram", true) || t.endsWith("• Instagram") || t.contains("• Instagram photos and videos")
                || t.contains(" on Instagram: ") -> "web:instagram"
            t == "X" || t.endsWith(" / X") || t.contains(" on X: ") -> "web:x"
            else -> null
        }
        if (builtIn != null) return builtIn.takeIf { it in active(sites) }
        return active(sites).entries.firstOrNull { (key, s) -> key !in DEFAULT_SITES &&
            s.label.removeSuffix(" (web)").let { n -> t.equals(n, true) || listOf(" - ", " | ", " / ", " • ").any { t.endsWith(it + n, true) } }
        }?.key
    }

    private fun <T> active(m: Map<String, T>): Map<String, T> {
        applyRemovals(); return m
    }

    fun label(pkg: String): String? = active(apps)[pkg]?.label ?: active(sites)[pkg]?.label
    fun cost(pkg: String): Int = active(apps)[pkg]?.costPerMinute ?: active(sites)[pkg]?.costPerMinute ?: 0

    /* ---------- editing the Contract ---------- */

    /** Add an app (instant: stricter). Returns an error message, or null. */
    fun addApp(pkg: String, label: String, cost: Int): String? {
        if (pkg in NEVER) return "$label can never be a Drain app."
        apps = apps + (pkg to App(label, cost.coerceIn(1, 3)))
        persist(); return null
    }

    /** Add a site by host ("reddit.com"). Returns an error message, or null. */
    fun addSite(input: String, cost: Int): String? {
        val host = input.trim().lowercase().substringAfter("://").substringBefore('/').removePrefix("www.").removePrefix("m.")
        if (' ' in host || '.' !in host || host.length < 4) return "That doesn't look like a site (try reddit.com)."
        if (siteFor(host) != null) return "$host is already on the list."
        val name = host.substringBefore('.').replaceFirstChar { it.uppercase() }
        sites = sites + ("web:$host" to Site("$name (web)", cost.coerceIn(1, 3), listOf(host)))
        persist(); return null
    }

    /** Ask to remove: takes effect in 72 hours (looser: the Ratchet). */
    fun requestRemove(key: String) {
        val at = clock() + REMOVE_DELAY_MS
        apps[key]?.let { apps = apps + (key to it.copy(removeAt = at)) }
        sites[key]?.let { sites = sites + (key to it.copy(removeAt = at)) }
        persist()
    }

    fun cancelRemove(key: String) {
        apps[key]?.let { apps = apps + (key to it.copy(removeAt = 0)) }
        sites[key]?.let { sites = sites + (key to it.copy(removeAt = 0)) }
        persist()
    }

    private fun applyRemovals() {
        val now = clock()
        val a = apps.filterValues { it.removeAt == 0L || it.removeAt > now }
        val s = sites.filterValues { it.removeAt == 0L || it.removeAt > now }
        if (a.size != apps.size || s.size != sites.size) { apps = a; sites = s; persist() }
    }

    /* ---------- storage ---------- */

    fun toJson(): String {
        applyRemovals()
        val a = JSONArray(); apps.forEach { (k, v) -> a.put(JSONObject().put("key", k).put("label", v.label).put("cost", v.costPerMinute).put("removeAt", v.removeAt)) }
        val s = JSONArray(); sites.forEach { (k, v) -> s.put(JSONObject().put("key", k).put("label", v.label).put("cost", v.costPerMinute)
            .put("hosts", JSONArray(v.hosts)).put("removeAt", v.removeAt)) }
        return JSONObject().put("apps", a).put("sites", s).toString()
    }

    private fun fromJson(json: String) {
        val o = JSONObject(json)
        val a = o.getJSONArray("apps"); val s = o.getJSONArray("sites")
        apps = (0 until a.length()).map(a::getJSONObject).associate {
            it.getString("key") to App(it.getString("label"), it.getInt("cost"), it.optLong("removeAt")) }
        sites = (0 until s.length()).map(s::getJSONObject).associate { j ->
            val h = j.getJSONArray("hosts")
            j.getString("key") to Site(j.getString("label"), j.getInt("cost"), (0 until h.length()).map(h::getString), j.optLong("removeAt")) }
    }

    private fun persist() { save?.invoke(toJson()) }

    /** Unit tests: back to the starting list. */
    internal fun resetForTest() { apps = DEFAULT_APPS; sites = DEFAULT_SITES; save = null; clock = System::currentTimeMillis }
}
