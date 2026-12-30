package app.healthplus.planner

import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextClock
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/** The full-screen alarm, shown over the lock screen. */
class AlarmActivity : Activity() {
    private lateinit var title: TextView
    private lateinit var text: TextView
    private lateinit var done: Button
    private lateinit var snooze: Button
    private var id = ""
    private val dp get() = resources.displayMetrics.density

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
        else @Suppress("DEPRECATION") window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        build()
        AlarmService.onChange = { runOnUiThread { refresh() } }
        refresh()
    }

    override fun onNewIntent(intent: Intent?) { super.onNewIntent(intent); refresh() }
    override fun onDestroy() { if (isFinishing) AlarmService.onChange = null; super.onDestroy() }

    @Deprecated("An alarm is answered with its buttons, not the back key")
    override fun onBackPressed() = Unit

    private fun refresh() {
        id = AlarmService.ringing ?: return finish()
        title.text = AlarmService.label(this, id)
        text.text = AlarmService.text(this, id)
        done.setText(AlarmService.doneText(id))
        snooze.visibility = if (id == Alarms.TEST) View.GONE else View.VISIBLE
    }

    private fun build() {
        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(0xFF14633F.toInt(), 0xFF1B8A56.toInt(), 0xFF0C3B25.toInt()))
        }
        WindowCompat.setDecorFitsSystemWindows(window, false)
        (24 * dp).toInt().let { page.setPadding(it, 2 * it, it, 2 * it) }
        ViewCompat.setOnApplyWindowInsetsListener(page) { v, insets ->
            val side = (24 * dp).toInt()
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(side, bars.top + side, side, bars.bottom + side)
            insets
        }
        page.addView(TextClock(this).apply { format12Hour = "h:mm a"; format24Hour = "HH:mm"; textSize = 56f; setTextColor(Color.WHITE); typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER })

        val circle = FrameLayout(this).apply { background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(0x26FFFFFF) } }
        circle.addView(ImageView(this).apply { setImageResource(R.drawable.mark) }, FrameLayout.LayoutParams((104 * dp).toInt(), (91 * dp).toInt(), Gravity.CENTER))
        val middle = FrameLayout(this)
        middle.addView(circle, FrameLayout.LayoutParams((196 * dp).toInt(), (196 * dp).toInt(), Gravity.CENTER))
        page.addView(middle, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        pulse(circle, true)

        title = TextView(this).apply { textSize = 30f; typeface = Typeface.DEFAULT_BOLD; setTextColor(Color.WHITE); gravity = Gravity.CENTER }
        text = TextView(this).apply { textSize = 18f; setTextColor(0xFFDCF0E2.toInt()); gravity = Gravity.CENTER; setPadding(0, (6 * dp).toInt(), 0, (24 * dp).toInt()) }
        page.addView(title)
        page.addView(text)
        done = button(true) { if (AlarmService.opensApp(id)) open() else answer("done") }
        snooze = button(false) { answer("snooze") }.apply { setText(R.string.snooze) }
        for (b in listOf(done, snooze, button(false) { answer("off") }.apply { setText(R.string.dismiss) }))
            page.addView(b, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, (60 * dp).toInt()).apply { topMargin = (10 * dp).toInt() })
        setContentView(page)
    }

    private fun pulse(v: View, grow: Boolean) {
        if (isDestroyed) return
        val s = if (grow) 1.08f else 1f
        v.animate().scaleX(s).scaleY(s).setDuration(700).withEndAction { pulse(v, !grow) }
    }

    private fun button(main: Boolean, tap: () -> Unit) = Button(this).apply {
        isAllCaps = false
        textSize = 18f
        typeface = Typeface.DEFAULT_BOLD
        stateListAnimator = null
        setTextColor(if (main) 0xFF14532D.toInt() else Color.WHITE)
        background = GradientDrawable().apply { cornerRadius = 18 * dp; setColor(if (main) Color.WHITE else 0x26FFFFFF); if (!main) setStroke(dp.toInt(), 0x66FFFFFF) }
        setOnClickListener { tap() }
    }

    private fun answer(how: String) = Alarms.answer(this, id, how)
    private fun open() {
        getSystemService(KeyguardManager::class.java).requestDismissKeyguard(this, null)
        startActivity(Intent(this, MainActivity::class.java).putExtra("done", id))
    }
}
