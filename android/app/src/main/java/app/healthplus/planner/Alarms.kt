package app.healthplus.planner

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZonedDateTime

/** Keeps the phone's alarms matched to the reminders in HealthPlus. */
object Alarms {
    const val TEST = "test"
    const val SNOOZE_MS = 600_000L

    /** Called when an answer is given while the HealthPlus screen is open. */
    var onAnswer: (() -> Unit)? = null

    private fun store(c: Context) = c.getSharedPreferences("alarms", Context.MODE_PRIVATE)
    private fun plan(c: Context) = runCatching { JSONObject(store(c).getString("plan", "{}")!!) }.getOrDefault(JSONObject())
    private fun local(c: Context) = runCatching { JSONObject(store(c).getString("local", "{}")!!) }.getOrDefault(JSONObject())
    fun waiting(c: Context) = runCatching { JSONArray(store(c).getString("waiting", "[]")!!) }.getOrDefault(JSONArray())

    fun answers(c: Context) = readAnswers(plan(c), local(c))
    fun find(c: Context, id: String) = readReminders(plan(c)).find { it.id == id }

    @Synchronized
    fun save(c: Context, plan: JSONObject) {
        store(c).edit().putString("plan", plan.toString()).apply()
        schedule(c)
        // The meal may just have been ticked, here or on another device.
        AlarmService.ringing?.let { if (it != TEST && (find(c, it) == null || isAnswered(c, it))) AlarmService.stop(c) }
    }

    fun isAnswered(c: Context, id: String): Boolean {
        val k = key(LocalDate.now(), id)
        val a = answers(c)
        return k in a.handled || (a.snoozed[k] ?: 0) > System.currentTimeMillis()
    }

    fun canBeExact(c: Context) = Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

    @Synchronized
    fun schedule(c: Context) {
        val prefs = store(c)
        val now = ZonedDateTime.now()
        val answers = answers(c)
        val next = readReminders(plan(c)).mapNotNull { r -> nextRing(r, now, answers)?.let { r.id to it } }.toMap()
        val before = prefs.getStringSet("scheduled", emptySet())!!
        val manager = c.getSystemService(AlarmManager::class.java)
        (before - next.keys).forEach { manager.cancel(ringIntent(c, it)) }
        next.forEach { (id, at) -> set(c, id, at) }
        prefs.edit().putStringSet("scheduled", next.keys).apply()
    }

    fun test(c: Context) = set(c, TEST, System.currentTimeMillis() + 10_000)

    private fun set(c: Context, id: String, at: Long) {
        val manager = c.getSystemService(AlarmManager::class.java)
        if (canBeExact(c)) {
            val show = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
            manager.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), ringIntent(c, id))
        } else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, ringIntent(c, id))
    }

    private fun ringIntent(c: Context, id: String) = PendingIntent.getBroadcast(
        c, 0, Intent(c, AlarmReceiver::class.java).setData(Uri.fromParts("healthplus", id, null)),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    /** how: "done", "off" or "snooze". Kept until HealthPlus has taken it into the person's plan. */
    @Synchronized
    fun answer(c: Context, id: String, how: String) {
        if (id != TEST) {
            val now = System.currentTimeMillis()
            val today = LocalDate.now()
            val until = if (how == "snooze") now + SNOOZE_MS else 0
            val old = local(c)
            val kept = JSONObject()
            old.keys().forEach { if (it.startsWith("$today|")) kept.put(it, old.optLong(it)) }
            kept.put(key(today, id), until)
            val list = waiting(c).put(JSONObject().put("id", id).put("how", how).put("date", today.toString()).put("until", until).put("at", now))
            store(c).edit().putString("local", kept.toString()).putString("waiting", list.toString()).apply()
            schedule(c)
        }
        AlarmService.stop(c)
        onAnswer?.invoke()
    }

    /** HealthPlus has saved every answer given up to this time. */
    @Synchronized
    fun taken(c: Context, upTo: Long) {
        val left = JSONArray()
        val all = waiting(c)
        for (i in 0 until all.length()) all.getJSONObject(i).let { if (it.getLong("at") > upTo) left.put(it) }
        store(c).edit().putString("waiting", left.toString()).apply()
    }
}
