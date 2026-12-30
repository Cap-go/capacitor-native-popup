import Foundation

public enum NativePopupStyle: String, CaseIterable, Sendable {
    case glassCard = "glass-card"
    case popover = "popover"
    case actionSheet = "action-sheet"
    case contextMenu = "context-menu"
    case alert = "alert"
}

public enum NativePopupTheme: String, Sendable {
    case dark
    case light
    case auto
}

public enum NativePopupActionRole: String, Sendable {
    case defaultRole = "default"
    case cancel
    case destructive
}

public struct NativePopupAction: Sendable, Equatable {
    public let id: String
    public let title: String
    public let role: NativePopupActionRole

    public init(id: String, title: String, role: NativePopupActionRole = .defaultRole) {
        self.id = id
        self.title = title
        self.role = role
    }
}

public struct NativePopupConfiguration: Sendable, Equatable {
    public var style: NativePopupStyle
    public var title: String
    public var message: String
    public var badge: String
    public var actions: [NativePopupAction]
    public var theme: NativePopupTheme
    public var visible: Bool

    public static let defaultConfig = NativePopupConfiguration(
        style: .glassCard,
        title: "Native iOS Popup",
        message: "Rendered offscreen by UIKit with stacked alpha transparency and hit-tested buttons.",
        badge: "NATIVE POPUP",
        actions: [
            NativePopupAction(id: "confirm", title: "Confirm Action", role: .defaultRole),
            NativePopupAction(id: "cancel", title: "Cancel", role: .cancel)
        ],
        theme: .dark,
        visible: true
    )

    public init(
        style: NativePopupStyle,
        title: String,
        message: String,
        badge: String,
        actions: [NativePopupAction],
        theme: NativePopupTheme,
        visible: Bool
    ) {
        self.style = style
        self.title = title
        self.message = message
        self.badge = badge
        self.actions = actions
        self.theme = theme
        self.visible = visible
    }

    public func applying(options: [String: String]) -> NativePopupConfiguration {
        var next = self
        if let rawStyle = options["style"], let parsed = NativePopupStyle(rawValue: rawStyle) {
            next.style = parsed
        }
        if let title = options["title"] {
            next.title = title
        }
        if let message = options["message"] {
            next.message = message
        }
        if let badge = options["badge"] {
            next.badge = badge
        }
        if let rawTheme = options["theme"], let parsed = NativePopupTheme(rawValue: rawTheme) {
            next.theme = parsed
        }
        if let rawVisible = options["visible"] {
            next.visible = rawVisible != "false" && rawVisible != "0"
        }
        if let rawActions = options["actions"], let parsed = Self.parseActions(from: rawActions) {
            next.actions = parsed
        }
        return next
    }

    public static func parseActions(from json: String) -> [NativePopupAction]? {
        guard let data = json.data(using: .utf8),
              let raw = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else {
            return nil
        }
        return parseActions(from: raw)
    }

    public static func parseActions(from items: [[String: Any]]) -> [NativePopupAction] {
        var parsed: [NativePopupAction] = []
        for item in items {
            guard let id = item["id"] as? String, !id.isEmpty,
                  let title = item["title"] as? String, !title.isEmpty else {
                continue
            }
            let rawRole = (item["role"] as? String) ?? "default"
            let role = NativePopupActionRole(rawValue: rawRole) ?? .defaultRole
            parsed.append(NativePopupAction(id: id, title: title, role: role))
        }
        return parsed
    }

    public static func encodeActions(_ actions: [NativePopupAction]) -> String? {
        let dicts: [[String: String]] = actions.map { action in
            ["id": action.id, "title": action.title, "role": action.role.rawValue]
        }
        guard let data = try? JSONSerialization.data(withJSONObject: dicts) else {
            return nil
        }
        return String(data: data, encoding: .utf8)
    }
}

public final class NativePopupStore {
    public static let shared = NativePopupStore()

    private let lock = NSLock()
    private var defaultConfiguration = NativePopupConfiguration.defaultConfig
    private var actionCallback: ((String, String, String) -> Void)?
    private var activeViews: [String: WeakPopupViewBox] = [:]

    private init() {}

    public func getDefaultConfiguration() -> NativePopupConfiguration {
        lock.lock()
        defer { lock.unlock() }
        return defaultConfiguration
    }

    public func updateDefaultConfiguration(_ transform: (inout NativePopupConfiguration) -> Void) {
        lock.lock()
        transform(&defaultConfiguration)
        lock.unlock()
    }

    public func setActionCallback(_ callback: @escaping (String, String, String) -> Void) {
        lock.lock()
        actionCallback = callback
        lock.unlock()
    }

    public func emitAction(surfaceId: String, actionId: String, title: String) {
        lock.lock()
        let callback = actionCallback
        lock.unlock()
        callback?(surfaceId, actionId, title)
    }

    @MainActor
    public func registerView(_ view: NativePopupContainerView, for surfaceId: String) {
        lock.lock()
        activeViews[surfaceId] = WeakPopupViewBox(view: view)
        lock.unlock()
    }

    public func unregisterView(for surfaceId: String) {
        lock.lock()
        activeViews.removeValue(forKey: surfaceId)
        lock.unlock()
    }

    @MainActor
    public func updateActiveView(surfaceId: String, options: [String: String]) -> Bool {
        lock.lock()
        let view = activeViews[surfaceId]?.view
        lock.unlock()
        guard let view else { return false }
        let updated = view.configuration.applying(options: options)
        view.apply(configuration: updated)
        return true
    }
}

private final class WeakPopupViewBox {
    weak var view: NativePopupContainerView?

    init(view: NativePopupContainerView) {
        self.view = view
    }
}
