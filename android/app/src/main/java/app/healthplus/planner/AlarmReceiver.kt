package app.healthplus.planner

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.content.ContextCompat

/** An alarm's time has come. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, intent: Intent) {
        val id = intent.data?.schemeSpecificPart ?: return
        if (id == Alarms.TEST || (Alarms.find(c, id) != null && !Alarms.isAnswered(c, id))) {
            try {
                ContextCompat.startForegroundService(c, Intent(c, AlarmService::class.java).putExtra("id", id))
            } catch (e: IllegalStateException) { // the phone refused to start it in the background
                Log.w("HealthPlus", "alarm service refused", e)
                AlarmService.missed(c, id)
            }
        }
        Alarms.schedule(c)
    }
}

/** Phones forget alarms when they restart, and times move when the clock or time zone changes. */
class RestartReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, intent: Intent) = Alarms.schedule(c)
}
