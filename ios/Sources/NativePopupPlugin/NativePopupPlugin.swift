import Capacitor
#if canImport(CapgoNativeSurfaceCore)
import CapgoNativeSurfaceCore
#elseif canImport(CapgoCapacitorNativeSurface)
import CapgoCapacitorNativeSurface
#endif
#if canImport(CapacitorNativeSurfacePlugin)
import CapacitorNativeSurfacePlugin
#endif
import Foundation

@objc(NativePopupPlugin)
public class NativePopupPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativePopupPlugin"
    public let jsName = "NativePopup"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getPluginVersion", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "configurePopup", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "updatePopup", returnType: CAPPluginReturnPromise)
    ]

    private let implementation = NativePopup()
    private let viewProvider = NativePopupViewProvider()

    override public func load() {
        super.load()
        // Apps never install Native Surface: register its bridge when the app does not list it.
        CapacitorNativeSurfacePlugin.ensureRegistered(on: bridge)
        NativePopupStore.shared.setActionCallback { [weak self] surfaceId, actionId, title in
            self?.notifyListeners("popupAction", data: [
                "surfaceId": surfaceId,
                "actionId": actionId,
                "title": title
            ])
        }
        NativeSurfaceRegistry.shared.registerViewProvider(viewProvider)
        let provider = viewProvider
        NativeSurfaceRegistry.shared.registerProducer(type: "native-popup") {
            NativePopupProducer(viewProvider: provider)
        }
    }

    @objc func getPluginVersion(_ call: CAPPluginCall) {
        call.resolve([
            "version": implementation.getPluginVersion()
        ])
    }

    @objc func configurePopup(_ call: CAPPluginCall) {
        let payload = extractPayload(from: call)
        implementation.configureDefaults(options: payload)

        if let surfaceId = call.getString("surfaceId"), !surfaceId.isEmpty {
            applyUpdate(surfaceId: surfaceId, payload: payload)
        }
        call.resolve()
    }

    @objc func updatePopup(_ call: CAPPluginCall) {
        guard let surfaceId = call.getString("surfaceId"), !surfaceId.isEmpty else {
            call.reject("surfaceId is required")
            return
        }
        let payload = extractPayload(from: call)
        applyUpdate(surfaceId: surfaceId, payload: payload)
        call.resolve()
    }

    private func extractPayload(from call: CAPPluginCall) -> [String: String] {
        var payload: [String: String] = [:]
        if let style = call.getString("style") {
            payload["style"] = style
        }
        if let title = call.getString("title") {
            payload["title"] = title
        }
        if let message = call.getString("message") {
            payload["message"] = message
        }
        if let badge = call.getString("badge") {
            payload["badge"] = badge
        }
        if let theme = call.getString("theme") {
            payload["theme"] = theme
        }
        if let visible = call.getBool("visible") {
            payload["visible"] = visible ? "true" : "false"
        }
        if let rawActions = call.getArray("actions") as? [[String: Any]] {
            let parsed = NativePopupConfiguration.parseActions(from: rawActions)
            if let encoded = NativePopupConfiguration.encodeActions(parsed) {
                payload["actions"] = encoded
            }
        }
        return payload
    }

    private func applyUpdate(surfaceId: String, payload: [String: String]) {
        if (try? NativeSurfaceManager.shared.sendCommand(
            surfaceId: surfaceId,
            command: "updatePopup",
            payload: payload
        )) != nil {
            return
        }
        Task { @MainActor in
            _ = NativePopupStore.shared.updateActiveView(surfaceId: surfaceId, options: payload)
        }
    }
}
