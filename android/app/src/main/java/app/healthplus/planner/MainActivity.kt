package app.healthplus.planner

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException

/** Shows HealthPlus and connects its reminders to the phone's alarms. */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private var page: JavaScriptReplyProxy? = null
    private var picking: ValueCallback<Array<Uri>>? = null
    /** Set when the site cannot be reached: the copy inside the app is shown instead. */
    @Volatile private var useCopy = false

    private val pick = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        picking?.onReceiveValue(if (uri == null) null else arrayOf(uri))
        picking = null
    }
    private val askNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) { askNext(mayNotify()) }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        AlarmService.channels(this)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web = WebView(this).apply {
            setBackgroundColor(getColor(R.color.page))
            isVerticalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webViewClient = Client()
            webChromeClient = Chrome()
        }
        // Only pages from the HealthPlus address can talk to the phone.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "HealthPlusPhone", setOf(ORIGIN)) { _, message, _, main, reply ->
                if (main) { page = reply; runCatching { heard(JSONObject(message.data ?: "{}")) } }
            }
        }
        val root = FrameLayout(this).apply { setBackgroundColor(getColor(R.color.page)); addView(web) }
        setContentView(root)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        barColours()
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val i = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(i.left, i.top, i.right, i.bottom)
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else moveTaskToBack(true) }
        })
        Alarms.onAnswer = { runOnUiThread { tell() } }
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME)
        opened(intent)
    }

    private fun barColours() {
        val light = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK != Configuration.UI_MODE_NIGHT_YES
        WindowCompat.getInsetsController(window, window.decorView).apply { isAppearanceLightStatusBars = light; isAppearanceLightNavigationBars = light }
        (web.parent as? View)?.setBackgroundColor(getColor(R.color.page))
    }

    override fun onConfigurationChanged(c: Configuration) { super.onConfigurationChanged(c); barColours() }
    override fun onSaveInstanceState(out: Bundle) { super.onSaveInstanceState(out); web.saveState(out) }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); opened(intent) }
    override fun onResume() {
        super.onResume()
        web.onResume()
        tell()
        // Without notifications an alarm can only sound, so opening the app must offer a way to stop it.
        if (AlarmService.ringing != null) startActivity(Intent(this, AlarmActivity::class.java))
    }
    override fun onPause() { web.onPause(); super.onPause() }
    override fun onDestroy() { Alarms.onAnswer = null; web.destroy(); super.onDestroy() }

    /** "Open" on a workout or weigh-in alarm. */
    private fun opened(intent: Intent) {
        val id = intent.getStringExtra("done") ?: return
        intent.removeExtra("done")
        if (AlarmService.ringing == id) Alarms.answer(this, id, "done")
        web.post { tell(id) }
    }

    // ---------- messages from HealthPlus ----------
    private fun heard(m: JSONObject) {
        when (m.optString("type")) {
            "hello" -> tell()
            "alarms" -> Alarms.save(this, m)
            "taken" -> Alarms.taken(this, m.optLong("upTo"))
            "test" -> Alarms.test(this)
            "permissions" -> askFirst()
            "file" -> share(m.optString("name"), m.optString("mime"), m.optString("text"))
        }
    }

    /** Sends HealthPlus the phone's permissions and any alarms answered since it last looked. */
    private fun tell(open: String? = null) {
        val state = JSONObject().put("type", "phone").put("notifications", mayNotify()).put("exact", Alarms.canBeExact(this))
            .put("fullScreen", mayFillScreen()).put("answers", Alarms.waiting(this)).put("open", open ?: JSONObject.NULL)
        runCatching { page?.postMessage(state.toString()) }
    }

    // ---------- permissions, one at a time ----------
    private fun mayNotify() = NotificationManagerCompat.from(this).areNotificationsEnabled()
    private fun mayFillScreen() = Build.VERSION.SDK_INT < 34 || getSystemService(NotificationManager::class.java).canUseFullScreenIntent()

    private fun askFirst() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        else askNext(mayNotify())
    }

    private fun askNext(notifications: Boolean) {
        val app = Uri.fromParts("package", packageName, null)
        when {
            !notifications -> if (!shouldAskAgain()) settings(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
            Build.VERSION.SDK_INT >= 31 && !Alarms.canBeExact(this) -> settings(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, app))
            Build.VERSION.SDK_INT >= 34 && !mayFillScreen() -> settings(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, app))
        }
        tell()
    }

    /** After two refusals Android stops asking, so the settings page is the only way left. */
    private fun shouldAskAgain() = Build.VERSION.SDK_INT >= 33 && shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)

    private fun settings(intent: Intent) {
        try { startActivity(intent) } catch (e: ActivityNotFoundException) { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null))) }
    }

    private fun share(name: String, mime: String, text: String) {
        val safe = name.replace(Regex("[^A-Za-z0-9._-]"), "-").ifEmpty { "healthplus.json" }
        val file = File(File(cacheDir, "shared").apply { mkdirs() }, safe).apply { writeText(text) }
        val uri = FileProvider.getUriForFile(this, "$packageName.files", file)
        startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), getString(R.string.save_file)))
    }

    // ---------- the web page ----------
    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url
            if (url.scheme == "https" && url.host == HOST && url.path.orEmpty().startsWith(PATH)) return false
            if (url.scheme == "https" || url.scheme == "mailto") try { startActivity(Intent(Intent.ACTION_VIEW, url)) } catch (_: ActivityNotFoundException) {}
            return true
        }
        override fun onPageStarted(view: WebView, url: String, icon: android.graphics.Bitmap?) { page = null }
        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame && !useCopy) { useCopy = true; view.loadUrl(HOME) }
        }
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            val url = request.url
            if (!useCopy || url.host != HOST || !url.path.orEmpty().startsWith(PATH)) return null
            val name = url.path!!.removePrefix(PATH).ifEmpty { "index.html" }
            return try { WebResourceResponse(TYPES[name.substringAfterLast('.')] ?: "application/octet-stream", "utf-8", assets.open(name)) }
            catch (_: IOException) { WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), ByteArrayInputStream(ByteArray(0))) }
        }
        override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean { recreate(); return true }
    }

    private inner class Chrome : WebChromeClient() {
        override fun onShowFileChooser(view: WebView, answer: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            picking?.onReceiveValue(null)
            picking = answer
            val pictures = params.acceptTypes.any { it.startsWith("image/") }
            return try { pick.launch(if (pictures) "image/*" else "*/*"); true } catch (_: ActivityNotFoundException) { picking = null; false }
        }
    }

    companion object {
        const val HOST = "anthonyanim-kofi.github.io"
        const val ORIGIN = "https://$HOST"
        const val PATH = "/chop-well/"
        const val HOME = "$ORIGIN$PATH"
        private val TYPES = mapOf("html" to "text/html", "js" to "text/javascript", "css" to "text/css", "jpg" to "image/jpeg", "webp" to "image/webp", "png" to "image/png", "webmanifest" to "application/manifest+json")
    }
}
