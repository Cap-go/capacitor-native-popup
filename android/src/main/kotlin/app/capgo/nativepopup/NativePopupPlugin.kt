package app.capgo.nativepopup

import app.capgo.nativesurface.core.NativeSurfaceManager
import app.capgo.nativesurface.core.NativeSurfaceRegistry
import app.capgo.nativesurface.plugin.CapacitorNativeSurfacePlugin
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "NativePopup")
class NativePopupPlugin : Plugin() {

    private val implementation = NativePopup()
    private val viewProvider = NativePopupViewProvider()

    override fun load() {
        super.load()
        // Apps never install Native Surface: register its bridge when the app does not list it.
        CapacitorNativeSurfacePlugin.ensureRegistered(bridge)
        context?.applicationContext?.let { NativeSurfaceManager.setApplicationContext(it) }
        NativePopupStore.setActionCallback { surfaceId, actionId, title ->
            val payload = JSObject().apply {
                put("surfaceId", surfaceId)
                put("actionId", actionId)
                put("title", title)
            }
            notifyListeners("popupAction", payload)
        }
        NativeSurfaceRegistry.registerViewProvider(viewProvider)
        NativeSurfaceRegistry.registerProducer("native-popup") {
            NativePopupProducer(viewProvider)
        }
    }

    @PluginMethod
    fun getPluginVersion(call: PluginCall) {
        val ret = JSObject().apply {
            put("version", implementation.getPluginVersion())
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun configurePopup(call: PluginCall) {
        val payload = extractPayload(call)
        implementation.configureDefaults(payload)

        val surfaceId = call.getString("surfaceId")?.trim().orEmpty()
        if (surfaceId.isNotEmpty()) {
            applyUpdate(surfaceId, payload)
        }
        call.resolve()
    }

    @PluginMethod
    fun updatePopup(call: PluginCall) {
        val surfaceId = call.getString("surfaceId")?.trim().orEmpty()
        if (surfaceId.isEmpty()) {
            call.reject("surfaceId is required")
            return
        }
        val payload = extractPayload(call)
        applyUpdate(surfaceId, payload)
        call.resolve()
    }

    private fun extractPayload(call: PluginCall): Map<String, String> {
        val payload = HashMap<String, String>()
        call.getString("style")?.let { payload["style"] = it }
        call.getString("title")?.let { payload["title"] = it }
        call.getString("message")?.let { payload["message"] = it }
        call.getString("badge")?.let { payload["badge"] = it }
        call.getString("theme")?.let { payload["theme"] = it }
        call.getBoolean("visible")?.let { payload["visible"] = if (it) "true" else "false" }
        call.getArray("actions")?.let { arr ->
            val parsed = NativePopupConfiguration.parseActions(arr)
            payload["actions"] = NativePopupConfiguration.encodeActions(parsed)
        }
        return payload
    }

    private fun applyUpdate(surfaceId: String, payload: Map<String, String>) {
        val sent = try {
            NativeSurfaceManager.sendCommand(surfaceId, "updatePopup", payload)
            true
        } catch (_: Throwable) {
            false
        }
        if (!sent) {
            NativePopupStore.updateActiveView(surfaceId, payload)
        }
    }
}
