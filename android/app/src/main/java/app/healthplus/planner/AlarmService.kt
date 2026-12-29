package app.healthplus.planner

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log
import java.time.LocalDate

/** Rings until the person answers, or for three minutes. */
class AlarmService : Service() {
    private var player: MediaPlayer? = null
    private var lock: PowerManager.WakeLock? = null
    private val waiting = ArrayDeque<String>()
    private val hands = Handler(Looper.getMainLooper())
    private val giveUp = Runnable { ringing?.let { missed(this, it) }; next() }

    override fun onBind(intent: Intent?) = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            STOP -> next()
            ANSWER -> Alarms.answer(this, intent.getStringExtra("id")!!, intent.getStringExtra("how")!!)
            else -> {
                val id = intent?.getStringExtra("id")
                if (id == null) stopSelf()
                else if (ringing == null) ring(id)
                else {
                    if (ringing != id && id !in waiting) waiting += id
                    show(ringing!!) // Android expects every start to be answered with a notification
                }
            }
        }
        return START_NOT_STICKY
    }

    private fun next() {
        silence()
        ringing = null
        while (waiting.isNotEmpty()) {
            val id = waiting.removeFirst()
            if (Alarms.isAnswered(this, id)) continue
            ring(id)
            onChange?.invoke()
            return
        }
        onChange?.invoke()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun ring(id: String) {
        ringing = id
        show(id)
        lock = lock ?: getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "healthplus:alarm")
        lock?.acquire(LIMIT + 10_000)
        play()
        getSystemService(Vibrator::class.java).vibrate(
            VibrationEffect.createWaveform(longArrayOf(0, 700, 500), 0),
            AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build(),
        )
        hands.removeCallbacks(giveUp)
        hands.postDelayed(giveUp, LIMIT)
    }

    /** Uses the alarm sound chosen on the phone, at the phone's alarm volume. */
    private fun play() {
        val sounds = listOf(RingtoneManager.TYPE_ALARM, RingtoneManager.TYPE_RINGTONE, RingtoneManager.TYPE_NOTIFICATION)
            .mapNotNull { RingtoneManager.getActualDefaultRingtoneUri(this, it) ?: RingtoneManager.getDefaultUri(it) }
        for (sound in sounds) {
            val p = MediaPlayer()
            try {
                p.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                p.setDataSource(this, sound)
                p.isLooping = true
                p.prepare()
                p.start()
                player = p
                return
            } catch (e: Exception) {
                Log.w("HealthPlus", "could not play $sound", e)
                p.release()
            }
        }
    }

    private fun silence() {
        hands.removeCallbacks(giveUp)
        player?.release()
        player = null
        getSystemService(Vibrator::class.java).cancel()
        lock?.let { if (it.isHeld) it.release() }
    }

    override fun onDestroy() {
        silence()
        ringing = null
        onChange?.invoke()
        super.onDestroy()
    }

    private fun show(id: String) {
        val alarm = PendingIntent.getActivity(this, 1, Intent(this, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)
        channels(this)
        val n = Notification.Builder(this, "alarms")
            .setSmallIcon(R.drawable.bell).setColor(getColor(R.color.brand))
            .setContentTitle(label(this, id)).setContentText(text(this, id))
            .setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true).setContentIntent(alarm).setFullScreenIntent(alarm, true)
        if (id != Alarms.TEST) n.addAction(action(id, "snooze", R.string.snooze_short))
        n.addAction(if (opensApp(id)) openAction(id) else action(id, "done", doneText(id)))
        if (Build.VERSION.SDK_INT >= 31) n.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
        else startForeground(1, n.build())
    }

    private fun action(id: String, how: String, name: Int): Notification.Action {
        val go = Intent(this, AlarmService::class.java).setAction(ANSWER).putExtra("id", id).putExtra("how", how)
        val tap = PendingIntent.getService(this, if (how == "done") 2 else 3, go, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return Notification.Action.Builder(null, getString(name), tap).build()
    }

    private fun openAction(id: String): Notification.Action {
        val go = Intent(this, MainActivity::class.java).putExtra("done", id)
        val tap = PendingIntent.getActivity(this, 4, go, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return Notification.Action.Builder(null, getString(R.string.open), tap).build()
    }

    companion object {
        private const val STOP = "stop"
        private const val ANSWER = "answer"
        private const val LIMIT = 180_000L
        private val MEALS = setOf("breakfast", "morning", "lunch", "afternoon", "dinner", "bedtime")

        /** The reminder ringing now. Changed only on the main thread. */
        @Volatile var ringing: String? = null
            private set
        var onChange: (() -> Unit)? = null

        fun stop(c: Context) { if (ringing != null) c.startService(Intent(c, AlarmService::class.java).setAction(STOP)) }

        fun opensApp(id: String) = id == "workout" || id == "weigh"
        fun doneText(id: String) = when {
            id == Alarms.TEST -> R.string.got_it
            id in MEALS -> R.string.ate
            id == "water" -> R.string.glass
            opensApp(id) -> R.string.open
            else -> R.string.done
        }
        fun label(c: Context, id: String) = if (id == Alarms.TEST) "Test alarm" else Alarms.find(c, id)?.label ?: c.getString(R.string.app_name)
        fun text(c: Context, id: String) = if (id == Alarms.TEST) "Your alarms will look and sound like this" else Alarms.find(c, id)?.texts?.getOrNull(dayNumber(LocalDate.now())) ?: ""

        fun channels(c: Context) {
            val m = c.getSystemService(NotificationManager::class.java)
            // Silent, because the service plays the sound itself at alarm volume.
            m.createNotificationChannel(NotificationChannel("alarms", c.getString(R.string.alarms), NotificationManager.IMPORTANCE_HIGH).apply { setSound(null, null); enableVibration(false); lockscreenVisibility = Notification.VISIBILITY_PUBLIC })
            m.createNotificationChannel(NotificationChannel("missed", c.getString(R.string.missed), NotificationManager.IMPORTANCE_DEFAULT))
        }

        fun missed(c: Context, id: String) {
            if (id == Alarms.TEST) return
            channels(c)
            val open = PendingIntent.getActivity(c, 5, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
            c.getSystemService(NotificationManager::class.java).notify(id, 2, Notification.Builder(c, "missed")
                .setSmallIcon(R.drawable.bell).setColor(c.getColor(R.color.brand)).setContentTitle(label(c, id))
                .setContentText(c.getString(R.string.missed_text)).setContentIntent(open).setAutoCancel(true).build())
        }
    }
}
