package app.capgo.nativepopup

import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.util.concurrent.ConcurrentHashMap

enum class NativePopupStyle(val value: String) {
    GLASS_CARD("glass-card"),
    POPOVER("popover"),
    ACTION_SHEET("action-sheet"),
    CONTEXT_MENU("context-menu"),
    ALERT("alert");

    companion object {
        fun fromValue(raw: String?): NativePopupStyle? = entries.firstOrNull { it.value == raw }
    }
}

enum class NativePopupTheme(val value: String) {
    DARK("dark"),
    LIGHT("light"),
    AUTO("auto");

    companion object {
        fun fromValue(raw: String?): NativePopupTheme? = entries.firstOrNull { it.value == raw }
    }
}

enum class NativePopupActionRole(val value: String) {
    DEFAULT("default"),
    CANCEL("cancel"),
    DESTRUCTIVE("destructive");

    companion object {
        fun fromValue(raw: String?): NativePopupActionRole = entries.firstOrNull { it.value == raw } ?: DEFAULT
    }
}

data class NativePopupAction(
    val id: String,
    val title: String,
    val role: NativePopupActionRole = NativePopupActionRole.DEFAULT
)

data class NativePopupConfiguration(
    val style: NativePopupStyle = NativePopupStyle.GLASS_CARD,
    val title: String = "Native Android Popup",
    val message: String = "Rendered offscreen by Android Views with stacked alpha transparency and touch forwarding.",
    val badge: String = "NATIVE POPUP",
    val actions: List<NativePopupAction> = listOf(
        NativePopupAction("confirm", "Confirm Action", NativePopupActionRole.DEFAULT),
        NativePopupAction("cancel", "Cancel", NativePopupActionRole.CANCEL)
    ),
    val theme: NativePopupTheme = NativePopupTheme.DARK,
    val visible: Boolean = true
) {
    fun applying(options: Map<String, String>): NativePopupConfiguration {
        val nextStyle = NativePopupStyle.fromValue(options["style"]) ?: style
        val nextTitle = options["title"] ?: title
        val nextMessage = options["message"] ?: message
        val nextBadge = options["badge"] ?: badge
        val nextTheme = NativePopupTheme.fromValue(options["theme"]) ?: theme
        val nextVisible = options["visible"]?.let { it != "false" && it != "0" } ?: visible
        val nextActions = options["actions"]?.let { parseActions(it) } ?: actions
        return copy(
            style = nextStyle,
            title = nextTitle,
            message = nextMessage,
            badge = nextBadge,
            actions = nextActions,
            theme = nextTheme,
            visible = nextVisible
        )
    }

    companion object {
        fun parseActions(json: String): List<NativePopupAction>? {
            return try {
                parseActions(JSONArray(json))
            } catch (_: Throwable) {
                null
            }
        }

        fun parseActions(array: JSONArray): List<NativePopupAction> {
            val result = ArrayList<NativePopupAction>(array.length())
            for (i in 0 until array.length()) {
                val obj = array.optJSONObject(i) ?: continue
                val id = obj.optString("id", "").trim()
                val title = obj.optString("title", "").trim()
                if (id.isEmpty() || title.isEmpty()) continue
                val role = NativePopupActionRole.fromValue(obj.optString("role", "default"))
                result.add(NativePopupAction(id, title, role))
            }
            return result
        }

        fun encodeActions(actions: List<NativePopupAction>): String {
            val array = JSONArray()
            for (action in actions) {
                array.put(
                    JSONObject().apply {
                        put("id", action.id)
                        put("title", action.title)
                        put("role", action.role.value)
                    }
                )
            }
            return array.toString()
        }
    }
}

object NativePopupStore {
    @Volatile
    private var defaultConfig: NativePopupConfiguration = NativePopupConfiguration()

    @Volatile
    private var actionCallback: ((surfaceId: String, actionId: String, title: String) -> Unit)? = null

    private val activeViews = ConcurrentHashMap<String, WeakReference<NativePopupContainerView>>()
    private val mainHandler by lazy { Handler(Looper.getMainLooper()) }

    fun getDefaultConfiguration(): NativePopupConfiguration = defaultConfig

    fun updateDefaultConfiguration(options: Map<String, String>) {
        defaultConfig = defaultConfig.applying(options)
    }

    fun setActionCallback(callback: (surfaceId: String, actionId: String, title: String) -> Unit) {
        actionCallback = callback
    }

    fun emitAction(surfaceId: String, actionId: String, title: String) {
        actionCallback?.invoke(surfaceId, actionId, title)
    }

    fun registerView(surfaceId: String, view: NativePopupContainerView) {
        activeViews[surfaceId] = WeakReference(view)
    }

    fun unregisterView(surfaceId: String) {
        activeViews.remove(surfaceId)
    }

    fun updateActiveView(surfaceId: String, options: Map<String, String>): Boolean {
        val view = activeViews[surfaceId]?.get() ?: return false
        mainHandler.post {
            val updated = view.configuration.applying(options)
            view.apply(updated)
        }
        return true
    }
}
