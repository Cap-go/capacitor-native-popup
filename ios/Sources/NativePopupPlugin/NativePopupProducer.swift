#if canImport(CapgoNativeSurfaceCore)
import CapgoNativeSurfaceCore
#elseif canImport(CapgoCapacitorNativeSurface)
import CapgoCapacitorNativeSurface
#endif
import Foundation
import UIKit

/// Mode A offscreen UIKit popup producer streaming stacked RGB+Alpha frames into a DOM `<canvas>`.
public final class NativePopupProducer: UIViewSurfaceProducer {
    private let viewProvider: NativePopupViewProvider
    private weak var popupView: NativePopupContainerView?

    public init(viewProvider: NativePopupViewProvider = NativePopupViewProvider()) {
        self.viewProvider = viewProvider
        super.init(producerType: "native-popup")
    }

    @MainActor
    override public func makeView(config: NativeSurfaceConfig) -> UIView? {
        let created = viewProvider.createView(surfaceId: config.surfaceId, options: config.options)
        if let container = created as? NativePopupContainerView {
            popupView = container
        }
        return created
    }

    @MainActor
    override public func destroyView(_ view: UIView, config: NativeSurfaceConfig) {
        popupView = nil
        viewProvider.destroyView(surfaceId: config.surfaceId, view: view)
    }

    override public func handleCommand(_ command: String, payload: [String: String]) -> [String: Any]? {
        switch command {
        case "updatePopup":
            Task { @MainActor [weak self] in
                guard let self, let view = self.popupView else { return }
                let updated = view.configuration.applying(options: payload)
                view.apply(configuration: updated)
                self.setNeedsRender()
            }
            return ["ok": true]
        case "setStyle":
            guard let rawStyle = payload["style"], let style = NativePopupStyle(rawValue: rawStyle) else {
                return ["ok": false, "error": "Invalid popup style"]
            }
            Task { @MainActor [weak self] in
                guard let self, let view = self.popupView else { return }
                var updated = view.configuration
                updated.style = style
                view.apply(configuration: updated)
                self.setNeedsRender()
            }
            return ["ok": true, "style": style.rawValue]
        case "redraw", "refresh":
            setNeedsRender()
            return ["ok": true]
        default:
            return super.handleCommand(command, payload: payload)
        }
    }
}
