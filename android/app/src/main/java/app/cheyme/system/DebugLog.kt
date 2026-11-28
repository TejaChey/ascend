package app.cheyme.system

import android.content.Context
import android.util.Log
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Debug lines (window opens, frame rate, page errors) go to logcat and to files/debug.log, because
 * some phones (Vivo) silence an app's logcat output. Read it over USB with
 * `adb shell run-as app.cheyme.system cat files/debug.log`. Last ~300 lines only; nothing personal.
 */
object DebugLog {
    private val time = SimpleDateFormat("HH:mm:ss.SSS", Locale.US)

    @Synchronized fun add(context: Context, tag: String, line: String) {
        Log.i(tag, line)
        runCatching {
            val f = File(context.filesDir, "debug.log")
            f.appendText("${time.format(Date())} $tag $line\n")
            if (f.length() > 60_000) f.writeText(f.readLines().takeLast(300).joinToString("\n", postfix = "\n"))
        }
    }

    /** The log so far, for sharing. Empty if there is none yet. */
    fun read(context: Context): String = runCatching { File(context.filesDir, "debug.log").readText() }.getOrDefault("")
}
