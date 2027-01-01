import Foundation

@objc public class NativePopup: NSObject {
    @objc public func getPluginVersion() -> String {
        return "9.0.1"
    }

    public func configureDefaults(options: [String: String]) {
        NativePopupStore.shared.updateDefaultConfiguration { config in
            config = config.applying(options: options)
        }
    }
}
