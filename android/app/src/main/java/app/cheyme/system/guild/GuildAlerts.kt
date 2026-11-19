package app.cheyme.system.guild

/**
 * What a board change is worth telling you about (doc 12 §10). Pure Kotlin with no Android types, so every rule is
 * unit-tested: [GuildSync] turns the server's JSON into these plain values and shows what comes back.
 */
object GuildAlerts {

    data class Row(val pid: String, val place: Int?)
    data class Champion(val season: Int, val pids: List<String>)
    /** The Guild's latest Raid. [winners] are the members who cleared a day before the boss fell. */
    data class Raid(val id: String, val status: String, val name: String, val winners: Set<String>)
    /** One Guild's board as the alerts care about it. [lastWeek] is the Monday of the most recent final week. */
    data class Board(
        val name: String, val week: String, val rows: List<Row>, val names: Map<String, String>,
        val firstBlood: String?, val mostImproved: String?,
        val lastWeek: String?, val lastWeekPlace: Int?, val crown: Set<String>, val champions: List<Champion>,
        val raid: Raid? = null,
    )
    /** [force] alerts (results, challenges) ignore the daily cap that overtakes and the like are held to. */
    data class Alert(val kind: String, val text: String, val force: Boolean = false)

    fun ord(n: Int) = "$n" + when { n % 100 in 11..13 -> "th"; n % 10 == 1 -> "st"; n % 10 == 2 -> "nd"; n % 10 == 3 -> "rd"; else -> "th" }

    /** Compare [old] and [new] for [me]. [overtakes] is the player's "overtake alerts" setting. */
    fun diff(old: Board, new: Board, me: String, overtakes: Boolean): List<Alert> {
        val out = mutableListOf<Alert>()
        val sameWeek = old.week == new.week
        val was = old.rows.associate { it.pid to it.place }
        val now = new.rows.associate { it.pid to it.place }
        val myWas = was[me]; val myNow = now[me]

        // Passing and being passed only make sense inside one week, once you're on the board yourself.
        if (sameWeek && myNow != null && overtakes) for ((pid, p) in now) {
            if (pid == me || p == null) continue
            val before = was[pid]
            val wasBelow = myWas != null && (before == null || before > myWas)
            val wasAbove = before != null && (myWas == null || before < myWas)
            if (wasBelow && p < myNow) out += Alert("overtaken", "[${new.names[pid]} has overtaken you. ${ord(myNow)} in ${new.name}.]")
            else if (wasAbove && p > myNow && myWas != null) out += Alert("overtook", "[You overtook ${new.names[pid]}. ${ord(myNow)} in ${new.name}.]")
        }
        if (sameWeek && new.firstBlood == me && old.firstBlood != me) out += Alert("firstblood", "[First Blood. You cleared first in ${new.name} today.]")
        if (sameWeek && new.mostImproved == me && old.mostImproved != me) out += Alert("improved", "[You're the most improved in ${new.name} this week.]")

        // Raids: one begins, falls, or runs out. Nobody is blamed for any of them.
        val r = new.raid; val before = old.raid
        if (r != null) when {
            r.status == "active" && before?.id != r.id -> out += Alert("raid", "[Your Guild has started a Raid: ${r.name}.]", force = true)
            before?.id == r.id && before.status == "active" && r.status == "won" ->
                out += Alert("raid", if (me in r.winners) "[${r.name} falls. Its shadow rises for you.]" else "[${r.name} falls.]", force = true)
            before?.id == r.id && before.status == "active" && r.status == "lost" ->
                out += Alert("raid", "[${r.name} escaped. Your Guild can start another Raid.]", force = true)
        }

        // A week just became final: everyone hears how they placed.
        if (new.lastWeek != null && new.lastWeek != old.lastWeek) out += Alert("week", when {
            me in new.crown -> "[Week complete. You are the Guild Monarch of ${new.name}.]"
            new.lastWeekPlace != null -> "[Week complete. You placed ${ord(new.lastWeekPlace)} in ${new.name}.]"
            else -> "[Week complete in ${new.name}. A new week begins.]"
        }, force = true)
        return out
    }

    /**
     * Season champions you haven't been told about. [seen] holds "guildId:season" keys; returns the alerts and the
     * keys to remember. With no previous board (a fresh phone or a Guild just joined) nothing is announced: old
     * Seasons are history, not news.
     */
    fun seasons(guildId: String, board: Board, me: String, seen: Set<String>, announce: Boolean): Pair<List<Alert>, Set<String>> {
        val keys = board.champions.map { "$guildId:${it.season}" }.toSet()
        if (!announce) return emptyList<Alert>() to keys
        val alerts = board.champions.filter { "$guildId:${it.season}" !in seen && me in it.pids }
            .map { Alert("season", "[Season ${it.season} complete. You are its Monarch.]", force = true) }
        return alerts to keys
    }
}
