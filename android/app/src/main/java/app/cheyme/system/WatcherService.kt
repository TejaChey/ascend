package app.cheyme.system

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * The Watcher (docs/06 §2.1): polls the foreground app every second. When a Drain app
 * comes to the front, the System window appears over it. "Enter" lets you in until you
 * leave that app; "Leave" sends you home.
 */
class WatcherService : Service(), OverlayController.Listener {

    companion object {
        /** Apps the Daily Quest never pops up over. */
        private val ARRIVAL_EXEMPT = setOf(
            "com.google.android.dialer", "com.android.dialer", "com.android.incallui", "com.android.server.telecom",
            "com.google.android.apps.maps", "com.android.camera", "com.google.android.GoogleCamera",
        )

        /** The running Watcher, so the Accessibility service can nudge it. */
        @Volatile var instance: WatcherService? = null
        private const val CHANNEL = "watcher"
        fun start(ctx: Context) = ctx.startForegroundService(Intent(ctx, WatcherService::class.java))
    }

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var overlay: OverlayController
    private lateinit var usage: UsageStatsManager
    private var lastForeground: String? = null
    private lateinit var ledger: ManaLedger
    private lateinit var companion: CompanionPill
    private lateinit var power: PowerManager

    /** A Gate Pass: the app stays open until [until], even if you step out and come back (docs/11 §5.1). */
    private class Pass(val until: Long, val intention: String, val length: Long = 5 * 60_000L)
    private val passes = mutableMapOf<String, Pass>()   // package → its pass

    // Each step runs on its own: a step that throws is logged and skipped, so the others and the next tick still run.
    // Before, one exception ended the whole loop, and with it the companion pill and the windows.
    private val tickSteps: List<Pair<String, () -> Unit>> = listOf(
        "poll" to { poll() }, "companion" to { companionTick() }, "guild" to { guildTick() }, "windows" to { windowTick() },
        "checkins" to { checkInTick() })
    private val failedSteps = HashSet<String>()

    /** Heartbeat for the down-gap log (T02): when the Watcher starts again, the last beat says how long it was dead. */
    private val beats by lazy { getSharedPreferences("watcher", MODE_PRIVATE) }
    private var lastBeatSaved = 0L
    private fun beat() {
        val now = System.currentTimeMillis()
        if (now - lastBeatSaved >= 60_000L) { lastBeatSaved = now; beats.edit().putLong("lastBeat", now).apply() }
    }

    private val tick = object : Runnable {
        override fun run() {
            for ((name, step) in tickSteps) {
                try { step() } catch (e: Exception) {
                    // Logged once per step and message, so a step that fails every second doesn't flood the log.
                    if (failedSteps.add("$name: $e")) DebugLog.add(this@WatcherService, "Watcher", "$name failed: $e")
                }
            }
            beat()
            handler.postDelayed(this, 1000)
        }
    }

    override fun onCreate() {
        super.onCreate()
        instance = this
        DebugLog.add(this, "Watcher", "started: overlay ${Permissions.overlay(this)}, usage ${Permissions.usage(this)}")
        val now = System.currentTimeMillis()
        val lastBeat = beats.getLong("lastBeat", 0L)
        if (lastBeat > 0 && now - lastBeat > 10 * 60_000L)
            DebugLog.add(this, "Cheyme", "watcher was down for ${(now - lastBeat) / 60_000} min")
        Drain.load(this)   // your Drain apps and sites, from Settings
        overlay = OverlayController(this).also { it.listener = this }
        usage = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        ledger = ManaLedger(ManaLedger.prefs(this))
        companion = CompanionPill(this,
            onQuest = { if (!overlay.isShowing) overlay.show("quest") },
            // The Lantern button opens the System on its Lantern page, the same page as "I'm not okay" in the app.
            onLantern = { startActivity(Intent(this, MainActivity::class.java).putExtra(MainActivity.EXTRA_FULL, true)
                .putExtra(MainActivity.EXTRA_PAGE, "lantern").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) },
            onSystem = { startActivity(Intent(this, MainActivity::class.java).putExtra(MainActivity.EXTRA_FULL, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) })
        power = getSystemService(PowerManager::class.java)
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "The System is watching", NotificationManager.IMPORTANCE_MIN))
        val n: Notification = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_system)
            .setContentTitle("[DETECTION ACTIVE]")
            .setContentText("The System is watching your Drain apps.")
            .setOngoing(true)
            .build()
        ServiceCompat.startForeground(this, 1, n,
            if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0)
        WindowAlerts.scheduleNext(this)   // the alarm for the next fixed-time window, in case this service is stopped
        WatchdogReceiver.schedule(this)   // the watchdog, in case the battery manager kills this service overnight
        handler.post(tick)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == WindowAlerts.ACTION_CHECK) handler.post { windowTick(force = true) }
        return START_STICKY
    }

    /** The app was swiped from recents: the watchdog brings the Watcher back within seconds, if it was stopped. */
    override fun onTaskRemoved(rootIntent: Intent?) {
        WatchdogReceiver.schedule(this, delayMs = 5_000L)
        DebugLog.add(this, "Watcher", "task removed: restart scheduled")
        super.onTaskRemoved(rootIntent)
    }

    private var lastApp: String? = null
    private fun effective(app: String): String {
        val a11y = SystemAccessibility.instance ?: return app
        return if (app in Drain.browsers && a11y.siteBrowser == app) a11y.site ?: app else app
    }

    /** Drain apps on screen right now: full screen, floating window, split screen or picture-in-picture. */
    private val visible = mutableMapOf<String, Boolean>()
    private fun onScreen(pkg: String) = pkg == lastForeground || floatingNow(pkg)
    private val seenAt = mutableMapOf<String, Long>()

    /**
     * Is [pkg] really still on screen behind the app in front (floating window, PiP)? A killed app never
     * logs "stopped", so the history alone can leave a ghost. With Accessibility on, its windows decide;
     * otherwise only trust activity from the last few minutes.
     */
    private fun floatingNow(pkg: String): Boolean {
        if (visible[pkg] != true) return false
        SystemAccessibility.instance?.let { a11y -> return a11y.hasWindow(pkg) }
        return System.currentTimeMillis() - (seenAt[pkg] ?: 0) < 5 * 60_000L
    }

    private fun poll() {
        val now = System.currentTimeMillis()
        // The first poll reads back 6 hours so a video already floating when the Watcher (re)starts is known.
        val events = usage.queryEvents(now - if (visible.isEmpty() && lastForeground == null) 6 * 3_600_000L else 10_000L, now)
        val e = UsageEvents.Event()
        var fg: String? = null
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED) fg = e.packageName
            // A floating or PiP window is paused, not stopped: it's still on screen and still playing.
            if (Drain.label(e.packageName) != null) when (e.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED, UsageEvents.Event.ACTIVITY_PAUSED -> { visible[e.packageName] = true; seenAt[e.packageName] = e.timeStamp }
                UsageEvents.Event.ACTIVITY_STOPPED -> visible[e.packageName] = false
            }
        }
        if (fg != null) lastApp = fg
        // In a browser showing instagram.com / youtube.com / x.com, the tab stands in for the app.
        val cur = lastApp?.let(::effective) ?: return
        val changed = cur != lastForeground
        lastForeground = cur

        // The Lantern is lit: the System stays quiet. No Gate Pass, no walls, no Daily Quest pop-ups.
        if (ledger.lanternLit) return

        // The Daily Quest arrives once a day at your time, over whatever is on screen (docs/06 §2.3),
        // but never over a call, the camera or maps, and never over the System itself.
        if (!overlay.isShowing && power.isInteractive && cur != packageName && cur !in ARRIVAL_EXEMPT
            && !inCall() && ledger.arrivalDue()) {
            ledger.markArrived()
            overlay.show("quest", mapOf("arrival" to "1"))
            return
        }

        // A System window belongs to the Drain app it was shown over: once that app is off screen
        // (you went to Settings, the shade, a call), the window goes away instead of following you.
        val shownFor = overlay.shownFor
        if (overlay.isShowing && shownFor != null && !onScreen(shownFor) && cur != packageName) overlay.hide()

        // The Drain app to judge: the one in front, else one floating over whatever is in front.
        val target = if (Drain.label(cur) != null) cur
            else visible.filterValues { it }.keys.firstOrNull { Drain.label(it) != null && floatingNow(it) } ?: return
        val label = Drain.label(target) ?: return

        // On screen on a pass, with the screen on: every second costs Mana.
        val pass = passes[target]
        if (pass != null && pass.until > now && power.isInteractive && !overlay.isShowing) {
            ledger.spend(1, Drain.cost(target))
            if (ledger.sealed()) {                       // ran dry mid-pass: the wall comes down now
                passes.remove(target)
                showWall(target, label)
                return
            }
        }
        // While a Drain app is being sent away (Back presses, then home) it's still briefly on screen:
        // don't judge it then. Only once it's fully off screen (or 6 s pass) is it fair game again.
        leaving?.let { if (!onScreen(it) && cur != it || now > leavingUntil) leaving = null }
        if (target == leaving || SystemAccessibility.instance?.sendingAway == true) return
        // Otherwise judge on every tick, not only when the app changes, so reopening it right away
        // is always caught.
        if (overlay.isShowing || !power.isInteractive) return

        when {
            ledger.sealed() -> { passes.remove(target); showWall(target, label) }
            // A Gate is on: its Drain apps are sealed for the whole Gate, with no passes. The Gate's encounter says so.
            ledger.gate() != null -> { passes.remove(target); overlay.show("encounter", mapOf("app" to label), target) }
            pass != null && pass.until > now -> return   // inside the time you chose
            pass != null -> {                            // it ran out while you were elsewhere
                passes.remove(target)
                overlay.show("passend", mapOf("app" to label, "intent" to pass.intention), target)
            }
            else -> overlay.show("drain", mapOf("app" to label, "cost" to Drain.cost(target).toString())
                + if (SystemAccessibility.reduced(this)) mapOf("sight" to "reduced") else emptyMap(), target)
        }
    }

    /** Mana band on the last tick (2 = over half, 1 = under half, 0 = under a fifth), to pulse once on the way down. */
    private var manaBand = 2

    /** The last reason companionTick stood aside, logged only when it changes (bug: the bubble disappears
     *  and stays gone; this says which of the five conditions below was stuck true when it happened). */
    private var lastStandAside: String? = null
    private fun standAside(why: String): Boolean {
        if (why != lastStandAside) { lastStandAside = why; if (why.isNotEmpty()) DebugLog.add(this, "Companion", "standing aside: $why") }
        return why.isNotEmpty()
    }

    /** What the companion pill says right now (once a second). */
    private fun companionTick() {
        val now = System.currentTimeMillis()
        val app = lastApp
        // Out of the way: screen off, a System window up, inside Cheyme, or over calls / camera / maps.
        val why = when {
            !power.isInteractive -> "screen off"
            overlay.isShowing -> "a System window is up (shown for ${overlay.shownFor})"
            app == packageName -> "Ascend itself is in front"
            app in ARRIVAL_EXEMPT -> "over a call/camera/maps app ($app)"
            inCall() -> "mid-call"
            else -> ""
        }
        if (standAside(why)) { companion.render(null); return }
        val mana = ledger.crystals
        val allowance = ledger.allowance.coerceAtLeast(1)
        val fill = mana.toFloat() / allowance
        if (ledger.lanternLit) { companion.render(CompanionPill.State(ManaOrb.Icon.FLAME, fill, null, "", "lantern")); return }

        // Quiet warnings: crossing half, then a fifth, of the day's Mana pulses the orb (a buzz at a fifth),
        // instead of a pop-up interrupting whatever you're doing.
        val band = when { mana * 5 <= allowance -> 0; mana * 2 <= allowance -> 1; else -> 2 }
        if (band < manaBand) { companion.pulse(); if (band == 0) buzz() }
        manaBand = band
        val manaTone = when (band) { 0 -> "low"; 1 -> "warn"; else -> "normal" }

        val target = lastForeground?.takeIf { Drain.label(it) != null }
            ?: visible.filterValues { it }.keys.firstOrNull { Drain.label(it) != null && floatingNow(it) }
        val pass = target?.let { passes[it] }
        val gate = ledger.gate()
        fun clock(ms: Long) = (ms / 1000).let { "%d:%02d".format(it / 60, it % 60) }
        val state = when {
            // On a pass: hourglass, liquid draining with your Mana, the ring is the pass time left.
            pass != null && pass.until > now -> CompanionPill.State(ManaOrb.Icon.HOURGLASS, fill,
                ((pass.until - now).toFloat() / pass.length), clock(pass.until - now), manaTone)
            // In a Gate: the twin daggers, the ring is the boss's HP.
            gate != null && gate.until > now -> CompanionPill.State(ManaOrb.Icon.BLADES, fill,
                if (gate.hpPct in 0..100) gate.hpPct / 100f else null, clock(gate.until - now), "normal")
            ledger.reentry -> CompanionPill.State(ManaOrb.Icon.QUEST, fill, 0f, "1", "penalty")
            ledger.inPenalty -> {
                val (done, total) = ledger.dailyProgress()
                CompanionPill.State(ManaOrb.Icon.ALERT, fill, if (total > 0) done.toFloat() / total else 0f,
                    if (total > 0) "$done/$total" else "", "penalty")
            }
            else -> {
                val (done, total) = ledger.dailyProgress()
                val soon = ledger.minutesToArrival().takeIf { it in 1..120 }
                // Before the Daily Quest arrives: the quest list with the minutes. Otherwise the crystal and your Mana.
                if (soon != null) CompanionPill.State(ManaOrb.Icon.QUEST, fill, null, "${soon}m", manaTone)
                else CompanionPill.State(ManaOrb.Icon.CRYSTAL, fill, if (total > 0 && done < total) done.toFloat() / total else null,
                    "$mana", manaTone)
            }
        }
        companion.render(state)
    }

    /* ---------- Guilds (doc 12 §10): poll when due, and show alerts over other apps ---------- */
    private val guild by lazy { app.cheyme.system.guild.GuildSync.get(this) }
    private var lastGuildAlert = 0L
    private fun guildTick() {
        val interactive = power.isInteractive
        guild.tick(interactive)
        if (!guild.enabled || !interactive || overlay.isShowing || ledger.lanternLit) return
        val app = lastApp
        // Inside Cheyme the page shows them itself; never over calls, the camera or maps; one every 20 s at most.
        if (app == packageName || app in ARRIVAL_EXEMPT || inCall() || System.currentTimeMillis() - lastGuildAlert < 20_000) return
        val (kind, text) = guild.takeAlert() ?: return
        lastGuildAlert = System.currentTimeMillis()
        companion.flash(when (kind) { "overtaken" -> "▼"; "overtook", "firstblood" -> "▲"; "salute" -> "+1"; else -> "!" }, if (kind == "overtaken") "warn" else "reward")
        overlay.show("guildnote", mapOf("text" to text, "kind" to kind))
    }

    /* ---------- Fixed-time quests (WindowAlerts): a window's pop-up when it opens ---------- */
    private var lastWindowCheck = 0L
    /** A Gate's "Still here?" falls due: one quiet notification, once. The Lantern silences it, as it silences the windows. */
    private fun checkInTick() {
        val now = System.currentTimeMillis()
        val due = ledger.checkinAt()
        if (ledger.gate() == null || !GateCheckIns.shouldPost(now, due, ledger.checkinPosted())) return
        ledger.markCheckinPosted(due)
        if (ledger.lanternLit) return
        GateCheckIns.post(this)
        DebugLog.add(this, "Cheyme", "Gate: Still here? is due (notification)")
    }

    /** Fixed-time windows and repeating reminders, as System windows. One waits until it can show (screen on and unlocked,
     *  not over Ascend, a call, the camera or maps, and three minutes after the last pop-up), and reminders that waited are
     *  merged into one window per quest. Only when Ascend may not draw over other apps does it fall back to a notification. */
    private fun windowTick(force: Boolean = false) {
        val now = System.currentTimeMillis()
        if (!force && now - lastWindowCheck < 5_000) return
        lastWindowCheck = now
        val (show, stale) = WindowAlerts.pendingNow(this, now)
        if (stale.isNotEmpty()) {
            WindowAlerts.markAll(this, stale)
            DebugLog.add(this, "Cheyme", "window: ${stale.size} closed before it could show (dropped)")
        }
        if (show.isEmpty()) return
        if (ledger.lanternLit) { show.forEach { WindowAlerts.markAll(this, it.opens()) }; return }   // the Lantern: nothing
        if (!overlay.canDraw()) {                       // no "display over other apps": a notification, so nothing is lost
            for (b in show) { WindowAlerts.notify(this, b, loud = power.isInteractive && !inCall()); WindowAlerts.markAll(this, b.opens()) }
            DebugLog.add(this, "Cheyme", "window: ${show.size} as notification(s) (Ascend may not draw over apps)")
            return
        }
        if (overlay.isShowing) return                   // one thing at a time: try again on a later check
        val locked = getSystemService(android.app.KeyguardManager::class.java)?.isKeyguardLocked == true
        val app = lastApp
        val why = when {
            !power.isInteractive -> "screen off"
            locked -> "phone locked"
            app == packageName -> "Ascend is open"
            app in ARRIVAL_EXEMPT -> "over a call/camera/maps app"
            inCall() -> "mid-call"
            now - WindowAlerts.lastPopupAt(this) < WindowAlerts.POPUP_GAP_MS -> "a pop-up a moment ago"
            else -> null
        }
        if (why != null) {
            if (force) DebugLog.add(this, "Cheyme", "window: ${show.first().def.name} waits ($why)")
            return
        }
        val b = show.first()
        WindowAlerts.recordPopup(this, now)
        val rep = b.def.times > 1
        overlay.show("windowopen", mapOf("name" to b.def.name, "id" to b.def.id,
            "start" to WindowAlerts.clockText(((b.def.start + b.ks.first() * b.def.every) % 1440)),
            "last" to WindowAlerts.clockText(((b.def.start + b.ks.last() * b.def.every) % 1440)),
            "end" to if (rep) "" else WindowAlerts.clockText(b.def.end),
            "count" to b.count.toString(), "k" to (b.ks.last() + 1).toString(), "times" to b.def.times.toString(),
            "rep" to if (rep) "1" else ""))
        WindowAlerts.markAll(this, b.opens())
        DebugLog.add(this, "Cheyme", "window open: ${b.def.name}" + if (rep) " (${b.count} reminder(s), up to ${b.ks.last() + 1} of ${b.def.times})" else "")
    }

    private fun buzz() {
        val vib = if (Build.VERSION.SDK_INT >= 31) getSystemService(android.os.VibratorManager::class.java).defaultVibrator
            else @Suppress("DEPRECATION") getSystemService(android.os.Vibrator::class.java)
        vib.vibrate(android.os.VibrationEffect.createOneShot(40, 120))
    }

    /** A reward flash on the companion (from the quest engine or the ledger). */
    fun flash(text: String, sub: String?) = handler.post { companion.flash(text) }

    private fun inCall(): Boolean {
        val mode = getSystemService(android.media.AudioManager::class.java).mode
        return mode == android.media.AudioManager.MODE_IN_CALL || mode == android.media.AudioManager.MODE_IN_COMMUNICATION
    }

    /** Penalty Zone first (it lifts with the Daily Quest), otherwise the 0-crystal wall (lifts at 04:00). */
    private fun showWall(pkg: String, label: String) {
        if (ledger.lanternLit) return
        // Going home can't close a floating or PiP video, so the wall keeps returning while it's on
        // screen. Repeats within a minute come back quietly (no alarm, no typing) instead of nagging.
        val now = System.currentTimeMillis()
        val quiet = now - (lastWall[pkg] ?: 0) < 60_000
        lastWall[pkg] = now
        val extra = mutableMapOf("app" to label)
        if (quiet) extra["quiet"] = "1"
        if (pkg != lastForeground) extra["floating"] = "1"
        if (ledger.reentry) extra["reentry"] = "1"
        overlay.show(if (ledger.inPenalty) "pzone" else "mana", extra, pkg)
    }
    private val lastWall = mutableMapOf<String, Long>()

    private var leaving: String? = null
    private var leavingUntil = 0L
    override fun onLeave() { leaving = overlay.lastShownFor; leavingUntil = System.currentTimeMillis() + 6_000 }

    /** Accessibility saw an app change: judge now instead of waiting for the next tick. */
    fun pollNow() = handler.post { poll() }

    override fun onEnter() = onEnterFor(5, "")

    override fun onEnterFor(minutes: Int, intention: String) {
        val pkg = overlay.lastShownFor ?: lastForeground ?: return
        val until = System.currentTimeMillis() + minutes.coerceIn(1, 60) * 60_000L
        passes[pkg] = Pass(until, intention, until - System.currentTimeMillis())
        handler.postAtTime({ expire(pkg, until) }, android.os.SystemClock.uptimeMillis() + (until - System.currentTimeMillis()))
    }

    /** Pass time is up. If you're still in the app, show what you wrote; otherwise it shows next time you open it. */
    private fun expire(pkg: String, until: Long) {
        val pass = passes[pkg] ?: return
        if (pass.until != until) return                  // replaced by a newer pass (+5 min)
        if (!onScreen(pkg)) return
        if (overlay.isShowing) { handler.postDelayed({ expire(pkg, until) }, 5_000); return }
        passes.remove(pkg)
        overlay.show("passend", mapOf("app" to (Drain.label(pkg) ?: ""), "intent" to pass.intention), pkg)
    }

    override fun onDestroy() {
        instance = null
        companion.hide()
        handler.removeCallbacksAndMessages(null)
        overlay.hide()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
