package app.healthplus.planner

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime

class PlanTest {
    private val zone = ZoneId.of("Africa/Accra")
    private fun at(day: Int, h: Int, m: Int) = ZonedDateTime.of(2026, 12, day, h, m, 0, 0, zone) // the 28th is a Monday
    private fun ms(day: Int, h: Int, m: Int) = at(day, h, m).toInstant().toEpochMilli()
    private val none = Answers(emptySet(), emptyMap())
    private val lunch = Reminder("lunch", "Lunch", LocalTime.of(13, 0), (0..6).toSet(), emptyList())
    private val workout = Reminder("workout", "Workout", LocalTime.of(17, 30), setOf(1, 3, 5), emptyList())

    @Test fun ringsTodayThenTomorrow() {
        assertEquals(ms(28, 13, 0), nextRing(lunch, at(28, 12, 0), none))
        assertEquals(ms(29, 13, 0), nextRing(lunch, at(28, 13, 0), none))
    }
    @Test fun keepsToItsDays() {
        assertEquals(ms(30, 17, 30), nextRing(workout, at(28, 18, 0), none))
        assertNull(nextRing(workout.copy(days = emptySet()), at(28, 18, 0), none))
    }
    @Test fun oneDayAWeekComesRoundAgain() = assertEquals(ms(28, 17, 30) + 7 * 86_400_000L, nextRing(workout.copy(days = setOf(1)), at(28, 17, 31), none))
    @Test fun skipsWhatIsDone() = assertEquals(ms(29, 13, 0), nextRing(lunch, at(28, 12, 0), Answers(setOf("2026-12-28|lunch"), emptyMap())))
    @Test fun snoozeRingsAgainToday() {
        val later = ms(28, 13, 10)
        assertEquals(later, nextRing(lunch, at(28, 13, 1), Answers(emptySet(), mapOf("2026-12-28|lunch" to later))))
        assertEquals(ms(29, 13, 0), nextRing(lunch, at(28, 13, 11), Answers(emptySet(), mapOf("2026-12-28|lunch" to later))))
    }
    @Test fun doneBeatsSnooze() = assertEquals(ms(29, 13, 0), nextRing(lunch, at(28, 13, 1), Answers(setOf("2026-12-28|lunch"), mapOf("2026-12-28|lunch" to ms(28, 13, 10)))))
}
