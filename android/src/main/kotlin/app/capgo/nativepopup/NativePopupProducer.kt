package app.capgo.nativepopup

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.view.View
import app.capgo.nativesurface.core.AndroidViewSurfaceProducer
import app.capgo.nativesurface.core.NativeSurfaceConfig
import java.lang.ref.WeakReference

/**
 * Mode A offscreen Android View popup producer streaming stacked RGB+Alpha frames into `<canvas>`.
 */
class NativePopupProducer(
    private val viewProvider: NativePopupViewProvider = NativePopupViewProvider()
) : AndroidViewSurfaceProducer(producerType = "native-popup") {

    private val mainHandler by lazy { Handler(Looper.getMainLooper()) }
    private var popupViewRef: WeakReference<NativePopupContainerView>? = null

    override fun makeView(context: Context, config: NativeSurfaceConfig): View? {
        val created = viewProvider.createView(context, config.surfaceId, config.options)
        if (created is NativePopupContainerView) {
            popupViewRef = WeakReference(created)
        }
        return created
    }

    override fun destroyView(view: View, config: NativeSurfaceConfig) {
        popupViewRef = null
        viewProvider.destroyView(config.surfaceId, view)
    }

    override fun handleCommand(command: String, payload: Map<String, String>): Map<String, Any>? {
        return when (command) {
            "updatePopup" -> {
                mainHandler.post {
                    val view = popupViewRef?.get() ?: return@post
                    val updated = view.configuration.applying(payload)
                    view.apply(updated)
                    setNeedsRender()
                }
                mapOf("ok" to true)
            }
            "setStyle" -> {
                val style = NativePopupStyle.fromValue(payload["style"])
                    ?: return mapOf("ok" to false, "error" to "Invalid popup style")
                mainHandler.post {
                    val view = popupViewRef?.get() ?: return@post
                    view.apply(view.configuration.copy(style = style))
                    setNeedsRender()
                }
                mapOf("ok" to true, "style" to style.value)
            }
            "redraw", "refresh" -> {
                setNeedsRender()
                mapOf("ok" to true)
            }
            else -> super.handleCommand(command, payload)
        }
    }
}
