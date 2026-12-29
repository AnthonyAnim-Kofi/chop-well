package app.healthplus.planner

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

/** One reminder as set in HealthPlus. Days run from 0 for Sunday to 6 for Saturday. */
data class Reminder(val id: String, val label: String, val time: LocalTime, val days: Set<Int>, val texts: List<String>)

/** What the person has already done or put off, by "date|id". */
data class Answers(val handled: Set<String>, val snoozed: Map<String, Long>)

fun key(date: LocalDate, id: String) = "$date|$id"
fun dayNumber(date: LocalDate) = date.dayOfWeek.value % 7

/** The next moment a reminder should ring, or null if it has no days. */
fun nextRing(r: Reminder, now: ZonedDateTime, answers: Answers): Long? {
    val today = now.toLocalDate()
    val done = key(today, r.id) in answers.handled
    answers.snoozed[key(today, r.id)]?.let { if (!done && it > now.toInstant().toEpochMilli()) return it }
    for (ahead in 0L..7L) {
        val date = today.plusDays(ahead)
        if (dayNumber(date) !in r.days || (ahead == 0L && done)) continue
        val at = date.atTime(r.time).atZone(now.zone)
        if (at.isAfter(now)) return at.toInstant().toEpochMilli()
    }
    return null
}

fun readReminders(plan: JSONObject): List<Reminder> {
    if (!plan.optBoolean("on")) return emptyList()
    val list = plan.optJSONArray("list") ?: JSONArray()
    return (0 until list.length()).mapNotNull { i ->
        val o = list.optJSONObject(i) ?: return@mapNotNull null
        val time = runCatching { LocalTime.parse(o.getString("time")) }.getOrNull() ?: return@mapNotNull null
        val days = o.optJSONArray("days") ?: return@mapNotNull null
        val texts = o.optJSONArray("texts") ?: JSONArray()
        Reminder(
            o.optString("id").ifEmpty { return@mapNotNull null }, o.optString("label", "Reminder"), time,
            (0 until days.length()).map { days.getInt(it) }.toSet(), (0 until texts.length()).map { texts.getString(it) },
        )
    }
}

/** Joins what the app last reported about today with answers given on the alarm itself. */
fun readAnswers(plan: JSONObject, local: JSONObject): Answers {
    val handled = mutableSetOf<String>()
    val snoozed = mutableMapOf<String, Long>()
    val today = plan.optJSONObject("today")
    if (today != null) {
        val date = today.optString("date")
        val done = today.optJSONArray("done") ?: JSONArray()
        for (i in 0 until done.length()) handled += "$date|${done.getString(i)}"
        today.optJSONObject("snooze")?.let { s -> s.keys().forEach { snoozed["$date|$it"] = s.optLong(it) } }
    }
    local.keys().forEach { k -> local.optLong(k).let { if (it > 0) snoozed[k] = maxOf(it, snoozed[k] ?: 0) else handled += k } }
    return Answers(handled, snoozed)
}
