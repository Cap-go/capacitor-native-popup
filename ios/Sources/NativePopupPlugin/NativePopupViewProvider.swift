#if canImport(CapgoNativeSurfaceCore)
import CapgoNativeSurfaceCore
#elseif canImport(CapgoCapacitorNativeSurface)
import CapgoCapacitorNativeSurface
#endif
import Foundation
import QuartzCore
import UIKit

@MainActor
public final class NativePopupContainerView: UIView {
    public let surfaceId: String
    public private(set) var configuration: NativePopupConfiguration

    private let contentHost = UIView()
    private let arrowLayer = CAShapeLayer()
    private var lastArrowWidth: CGFloat = 0

    public init(surfaceId: String, configuration: NativePopupConfiguration) {
        self.surfaceId = surfaceId
        self.configuration = configuration
        super.init(frame: .zero)
        backgroundColor = .clear
        isOpaque = false
        contentHost.backgroundColor = .clear
        contentHost.translatesAutoresizingMaskIntoConstraints = false
        addSubview(contentHost)
        NSLayoutConstraint.activate([
            contentHost.topAnchor.constraint(equalTo: topAnchor),
            contentHost.bottomAnchor.constraint(equalTo: bottomAnchor),
            contentHost.leadingAnchor.constraint(equalTo: leadingAnchor),
            contentHost.trailingAnchor.constraint(equalTo: trailingAnchor)
        ])
        rebuildLayout()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    public func apply(configuration: NativePopupConfiguration) {
        self.configuration = configuration
        rebuildLayout()
    }

    override public func layoutSubviews() {
        super.layoutSubviews()
        if configuration.style == .popover, abs(bounds.width - lastArrowWidth) > 0.5 {
            lastArrowWidth = bounds.width
            updatePopoverArrowPath()
        }
    }

    private func rebuildLayout() {
        arrowLayer.removeFromSuperlayer()
        for subview in contentHost.subviews {
            subview.removeFromSuperview()
        }

        contentHost.isHidden = !configuration.visible
        if !configuration.visible {
            setNeedsLayout()
            layoutIfNeeded()
            return
        }

        let palette = PopupPalette.resolve(theme: configuration.theme, traitCollection: traitCollection)
        switch configuration.style {
        case .glassCard:
            buildGlassCard(palette: palette)
        case .popover:
            buildPopover(palette: palette)
        case .actionSheet:
            buildActionSheet(palette: palette)
        case .contextMenu:
            buildContextMenu(palette: palette)
        case .alert:
            buildAlert(palette: palette)
        }
        setNeedsLayout()
        layoutIfNeeded()
    }

    private func makeBlurCard(cornerRadius: CGFloat, palette: PopupPalette) -> (UIView, UIView) {
        let container = UIView()
        container.translatesAutoresizingMaskIntoConstraints = false
        container.backgroundColor = palette.cardBacking
        container.layer.cornerRadius = cornerRadius
        container.layer.borderWidth = 1.25
        container.layer.borderColor = palette.borderColor.cgColor
        container.clipsToBounds = true

        let blur = UIVisualEffectView(effect: UIBlurEffect(style: palette.blurStyle))
        blur.translatesAutoresizingMaskIntoConstraints = false
        container.addSubview(blur)
        NSLayoutConstraint.activate([
            blur.topAnchor.constraint(equalTo: container.topAnchor),
            blur.bottomAnchor.constraint(equalTo: container.bottomAnchor),
            blur.leadingAnchor.constraint(equalTo: container.leadingAnchor),
            blur.trailingAnchor.constraint(equalTo: container.trailingAnchor)
        ])

        return (container, blur.contentView)
    }

    private func buildGlassCard(palette: PopupPalette) {
        let (card, inner) = makeBlurCard(cornerRadius: 22, palette: palette)
        contentHost.addSubview(card)

        let stack = makeVerticalStack(spacing: 10)
        appendHeader(to: stack, alignment: .center, palette: palette)
        for action in configuration.actions {
            stack.addArrangedSubview(makePillButton(for: action, height: 40, cornerRadius: 12, palette: palette))
        }
        inner.addSubview(stack)

        NSLayoutConstraint.activate([
            card.leadingAnchor.constraint(equalTo: contentHost.leadingAnchor, constant: 14),
            card.trailingAnchor.constraint(equalTo: contentHost.trailingAnchor, constant: -14),
            card.centerYAnchor.constraint(equalTo: contentHost.centerYAnchor),
            stack.topAnchor.constraint(equalTo: inner.topAnchor, constant: 18),
            stack.bottomAnchor.constraint(equalTo: inner.bottomAnchor, constant: -18),
            stack.leadingAnchor.constraint(equalTo: inner.leadingAnchor, constant: 18),
            stack.trailingAnchor.constraint(equalTo: inner.trailingAnchor, constant: -18)
        ])
    }

    private func buildPopover(palette: PopupPalette) {
        let (card, inner) = makeBlurCard(cornerRadius: 16, palette: palette)
        contentHost.addSubview(card)

        let stack = makeVerticalStack(spacing: 8)
        appendHeader(to: stack, alignment: .left, palette: palette)
        for action in configuration.actions {
            stack.addArrangedSubview(makePillButton(for: action, height: 38, cornerRadius: 10, palette: palette))
        }
        inner.addSubview(stack)

        NSLayoutConstraint.activate([
            card.topAnchor.constraint(equalTo: contentHost.topAnchor, constant: 20),
            card.leadingAnchor.constraint(equalTo: contentHost.leadingAnchor, constant: 14),
            card.trailingAnchor.constraint(equalTo: contentHost.trailingAnchor, constant: -14),
            stack.topAnchor.constraint(equalTo: inner.topAnchor, constant: 14),
            stack.bottomAnchor.constraint(equalTo: inner.bottomAnchor, constant: -14),
            stack.leadingAnchor.constraint(equalTo: inner.leadingAnchor, constant: 16),
            stack.trailingAnchor.constraint(equalTo: inner.trailingAnchor, constant: -16)
        ])

        arrowLayer.fillColor = palette.cardBacking.cgColor
        arrowLayer.strokeColor = palette.borderColor.cgColor
        arrowLayer.lineWidth = 1.0
        contentHost.layer.addSublayer(arrowLayer)
        lastArrowWidth = 0
        updatePopoverArrowPath()
    }

    private func updatePopoverArrowPath() {
        let midX = bounds.width > 0 ? bounds.width * 0.5 : 160
        let path = UIBezierPath()
        path.move(to: CGPoint(x: midX, y: 8))
        path.addLine(to: CGPoint(x: midX + 12, y: 21))
        path.addLine(to: CGPoint(x: midX - 12, y: 21))
        path.close()
        arrowLayer.path = path.cgPath
    }

    private func buildActionSheet(palette: PopupPalette) {
        let cancelActions = configuration.actions.filter { $0.role == .cancel }
        let primaryActions = configuration.actions.filter { $0.role != .cancel }

        let outer = makeVerticalStack(spacing: 10)
        contentHost.addSubview(outer)

        let (sheetCard, sheetInner) = makeBlurCard(cornerRadius: 18, palette: palette)
        let sheetStack = makeVerticalStack(spacing: 0)

        let headerWrap = UIView()
        headerWrap.translatesAutoresizingMaskIntoConstraints = false
        let headerStack = makeVerticalStack(spacing: 4)
        let grabber = UIView()
        grabber.backgroundColor = palette.dividerColor
        grabber.layer.cornerRadius = 2
        grabber.translatesAutoresizingMaskIntoConstraints = false
        grabber.heightAnchor.constraint(equalToConstant: 4).isActive = true
        grabber.widthAnchor.constraint(equalToConstant: 38).isActive = true

        let grabberRow = UIStackView(arrangedSubviews: [grabber])
        grabberRow.axis = .vertical
        grabberRow.alignment = .center
        headerStack.addArrangedSubview(grabberRow)
        appendHeader(to: headerStack, alignment: .center, palette: palette)

        headerWrap.addSubview(headerStack)
        NSLayoutConstraint.activate([
            headerStack.topAnchor.constraint(equalTo: headerWrap.topAnchor, constant: 10),
            headerStack.bottomAnchor.constraint(equalTo: headerWrap.bottomAnchor, constant: -12),
            headerStack.leadingAnchor.constraint(equalTo: headerWrap.leadingAnchor, constant: 14),
            headerStack.trailingAnchor.constraint(equalTo: headerWrap.trailingAnchor, constant: -14)
        ])
        sheetStack.addArrangedSubview(headerWrap)

        for action in primaryActions {
            sheetStack.addArrangedSubview(makeDivider(color: palette.dividerColor))
            sheetStack.addArrangedSubview(makeRowButton(for: action, centered: true, height: 44, palette: palette))
        }

        sheetInner.addSubview(sheetStack)
        NSLayoutConstraint.activate([
            sheetStack.topAnchor.constraint(equalTo: sheetInner.topAnchor),
            sheetStack.bottomAnchor.constraint(equalTo: sheetInner.bottomAnchor),
            sheetStack.leadingAnchor.constraint(equalTo: sheetInner.leadingAnchor),
            sheetStack.trailingAnchor.constraint(equalTo: sheetInner.trailingAnchor)
        ])
        outer.addArrangedSubview(sheetCard)

        if let cancelAction = cancelActions.first {
            let (cancelCard, cancelInner) = makeBlurCard(cornerRadius: 16, palette: palette)
            let cancelBtn = makeRowButton(for: cancelAction, centered: true, height: 46, palette: palette)
            cancelBtn.titleLabel?.font = .systemFont(ofSize: 15, weight: .bold)
            cancelInner.addSubview(cancelBtn)
            NSLayoutConstraint.activate([
                cancelBtn.topAnchor.constraint(equalTo: cancelInner.topAnchor),
                cancelBtn.bottomAnchor.constraint(equalTo: cancelInner.bottomAnchor),
                cancelBtn.leadingAnchor.constraint(equalTo: cancelInner.leadingAnchor),
                cancelBtn.trailingAnchor.constraint(equalTo: cancelInner.trailingAnchor)
            ])
            outer.addArrangedSubview(cancelCard)
        }

        NSLayoutConstraint.activate([
            outer.leadingAnchor.constraint(equalTo: contentHost.leadingAnchor, constant: 12),
            outer.trailingAnchor.constraint(equalTo: contentHost.trailingAnchor, constant: -12),
            outer.bottomAnchor.constraint(equalTo: contentHost.bottomAnchor, constant: -12)
        ])
    }

    private func buildContextMenu(palette: PopupPalette) {
        let (card, inner) = makeBlurCard(cornerRadius: 16, palette: palette)
        contentHost.addSubview(card)

        let stack = makeVerticalStack(spacing: 0)
        if !configuration.title.isEmpty {
            let titleWrap = UIView()
            titleWrap.translatesAutoresizingMaskIntoConstraints = false
            let label = UILabel()
            label.text = configuration.title
            label.font = .systemFont(ofSize: 12, weight: .semibold)
            label.textColor = palette.messageColor
            label.translatesAutoresizingMaskIntoConstraints = false
            titleWrap.addSubview(label)
            NSLayoutConstraint.activate([
                label.topAnchor.constraint(equalTo: titleWrap.topAnchor, constant: 10),
                label.bottomAnchor.constraint(equalTo: titleWrap.bottomAnchor, constant: -8),
                label.leadingAnchor.constraint(equalTo: titleWrap.leadingAnchor, constant: 14),
                label.trailingAnchor.constraint(equalTo: titleWrap.trailingAnchor, constant: -14)
            ])
            stack.addArrangedSubview(titleWrap)
        }

        for (index, action) in configuration.actions.enumerated() {
            if index > 0 || !configuration.title.isEmpty {
                stack.addArrangedSubview(makeDivider(color: palette.dividerColor))
            }
            stack.addArrangedSubview(makeRowButton(for: action, centered: false, height: 42, palette: palette))
        }

        inner.addSubview(stack)
        NSLayoutConstraint.activate([
            card.centerXAnchor.constraint(equalTo: contentHost.centerXAnchor),
            card.centerYAnchor.constraint(equalTo: contentHost.centerYAnchor),
            card.widthAnchor.constraint(lessThanOrEqualTo: contentHost.widthAnchor, constant: -28),
            card.widthAnchor.constraint(greaterThanOrEqualToConstant: 220),
            stack.topAnchor.constraint(equalTo: inner.topAnchor, constant: 4),
            stack.bottomAnchor.constraint(equalTo: inner.bottomAnchor, constant: -4),
            stack.leadingAnchor.constraint(equalTo: inner.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: inner.trailingAnchor)
        ])
    }

    private func buildAlert(palette: PopupPalette) {
        let (card, inner) = makeBlurCard(cornerRadius: 18, palette: palette)
        contentHost.addSubview(card)

        let rootStack = makeVerticalStack(spacing: 0)
        let bodyWrap = UIView()
        bodyWrap.translatesAutoresizingMaskIntoConstraints = false
        let bodyStack = makeVerticalStack(spacing: 6)
        appendHeader(to: bodyStack, alignment: .center, palette: palette)
        bodyWrap.addSubview(bodyStack)
        NSLayoutConstraint.activate([
            bodyStack.topAnchor.constraint(equalTo: bodyWrap.topAnchor, constant: 18),
            bodyStack.bottomAnchor.constraint(equalTo: bodyWrap.bottomAnchor, constant: -16),
            bodyStack.leadingAnchor.constraint(equalTo: bodyWrap.leadingAnchor, constant: 16),
            bodyStack.trailingAnchor.constraint(equalTo: bodyWrap.trailingAnchor, constant: -16)
        ])
        rootStack.addArrangedSubview(bodyWrap)

        if !configuration.actions.isEmpty {
            rootStack.addArrangedSubview(makeDivider(color: palette.dividerColor))
        }

        if configuration.actions.count == 2 {
            let row = UIStackView()
            row.axis = .horizontal
            row.distribution = .fill
            row.translatesAutoresizingMaskIntoConstraints = false
            let first = makeRowButton(for: configuration.actions[0], centered: true, height: 44, palette: palette)
            let sep = UIView()
            sep.backgroundColor = palette.dividerColor
            sep.translatesAutoresizingMaskIntoConstraints = false
            sep.widthAnchor.constraint(equalToConstant: 1).isActive = true
            let second = makeRowButton(for: configuration.actions[1], centered: true, height: 44, palette: palette)
            row.addArrangedSubview(first)
            row.addArrangedSubview(sep)
            row.addArrangedSubview(second)
            first.widthAnchor.constraint(equalTo: second.widthAnchor).isActive = true
            rootStack.addArrangedSubview(row)
        } else {
            for (index, action) in configuration.actions.enumerated() {
                if index > 0 {
                    rootStack.addArrangedSubview(makeDivider(color: palette.dividerColor))
                }
                rootStack.addArrangedSubview(makeRowButton(for: action, centered: true, height: 42, palette: palette))
            }
        }

        inner.addSubview(rootStack)
        NSLayoutConstraint.activate([
            card.centerXAnchor.constraint(equalTo: contentHost.centerXAnchor),
            card.centerYAnchor.constraint(equalTo: contentHost.centerYAnchor),
            card.leadingAnchor.constraint(greaterThanOrEqualTo: contentHost.leadingAnchor, constant: 18),
            card.trailingAnchor.constraint(lessThanOrEqualTo: contentHost.trailingAnchor, constant: -18),
            card.widthAnchor.constraint(lessThanOrEqualToConstant: 300),
            card.widthAnchor.constraint(greaterThanOrEqualToConstant: 240),
            rootStack.topAnchor.constraint(equalTo: inner.topAnchor),
            rootStack.bottomAnchor.constraint(equalTo: inner.bottomAnchor),
            rootStack.leadingAnchor.constraint(equalTo: inner.leadingAnchor),
            rootStack.trailingAnchor.constraint(equalTo: inner.trailingAnchor)
        ])
    }

    private func makeVerticalStack(spacing: CGFloat) -> UIStackView {
        let stack = UIStackView()
        stack.axis = .vertical
        stack.alignment = .fill
        stack.spacing = spacing
        stack.translatesAutoresizingMaskIntoConstraints = false
        return stack
    }

    private func appendHeader(to stack: UIStackView, alignment: NSTextAlignment, palette: PopupPalette) {
        if !configuration.badge.isEmpty {
            let badge = UILabel()
            badge.text = configuration.badge.uppercased()
            badge.font = .systemFont(ofSize: 10, weight: .bold)
            badge.textColor = palette.accentColor
            badge.textAlignment = alignment
            stack.addArrangedSubview(badge)
        }
        if !configuration.title.isEmpty {
            let title = UILabel()
            title.text = configuration.title
            title.font = .systemFont(ofSize: 17, weight: .bold)
            title.textColor = palette.titleColor
            title.textAlignment = alignment
            title.numberOfLines = 2
            stack.addArrangedSubview(title)
        }
        if !configuration.message.isEmpty {
            let message = UILabel()
            message.text = configuration.message
            message.font = .systemFont(ofSize: 13, weight: .regular)
            message.textColor = palette.messageColor
            message.textAlignment = alignment
            message.numberOfLines = 0
            stack.addArrangedSubview(message)
        }
    }

    private func makePillButton(
        for action: NativePopupAction,
        height: CGFloat,
        cornerRadius: CGFloat,
        palette: PopupPalette
    ) -> UIButton {
        let btn = UIButton(type: .system)
        btn.translatesAutoresizingMaskIntoConstraints = false
        btn.setTitle(action.title, for: .normal)
        btn.titleLabel?.font = .systemFont(ofSize: 14, weight: .semibold)
        btn.layer.cornerRadius = cornerRadius
        btn.heightAnchor.constraint(equalToConstant: height).isActive = true

        switch action.role {
        case .destructive:
            btn.backgroundColor = UIColor.systemRed
            btn.setTitleColor(.white, for: .normal)
        case .cancel:
            btn.backgroundColor = palette.cancelBg
            btn.setTitleColor(palette.cancelText, for: .normal)
        case .defaultRole:
            btn.backgroundColor = palette.accentBg
            btn.setTitleColor(.white, for: .normal)
        }

        let capturedSurfaceId = surfaceId
        btn.addAction(UIAction { _ in
            NativePopupStore.shared.emitAction(surfaceId: capturedSurfaceId, actionId: action.id, title: action.title)
        }, for: .touchUpInside)
        return btn
    }

    private func makeRowButton(
        for action: NativePopupAction,
        centered: Bool,
        height: CGFloat,
        palette: PopupPalette
    ) -> UIButton {
        let btn = UIButton(type: .system)
        btn.translatesAutoresizingMaskIntoConstraints = false
        btn.setTitle(action.title, for: .normal)
        btn.titleLabel?.font = .systemFont(ofSize: 15, weight: action.role == .cancel ? .medium : .semibold)
        btn.contentHorizontalAlignment = centered ? .center : .leading
        var config = UIButton.Configuration.plain()
        config.title = action.title
        config.contentInsets = NSDirectionalEdgeInsets(top: 0, leading: 16, bottom: 0, trailing: 16)
        switch action.role {
        case .destructive:
            config.baseForegroundColor = UIColor.systemRed
        case .cancel:
            config.baseForegroundColor = palette.cancelText
        case .defaultRole:
            config.baseForegroundColor = centered ? palette.accentColor : palette.titleColor
        }
        btn.configuration = config
        btn.heightAnchor.constraint(equalToConstant: height).isActive = true

        let capturedSurfaceId = surfaceId
        btn.addAction(UIAction { _ in
            NativePopupStore.shared.emitAction(surfaceId: capturedSurfaceId, actionId: action.id, title: action.title)
        }, for: .touchUpInside)
        return btn
    }

    private func makeDivider(color: UIColor) -> UIView {
        let line = UIView()
        line.backgroundColor = color
        line.translatesAutoresizingMaskIntoConstraints = false
        line.heightAnchor.constraint(equalToConstant: 1).isActive = true
        return line
    }
}

private struct PopupPalette {
    let blurStyle: UIBlurEffect.Style
    let cardBacking: UIColor
    let borderColor: UIColor
    let titleColor: UIColor
    let messageColor: UIColor
    let accentColor: UIColor
    let accentBg: UIColor
    let cancelBg: UIColor
    let cancelText: UIColor
    let dividerColor: UIColor

    static func resolve(theme: NativePopupTheme, traitCollection: UITraitCollection) -> PopupPalette {
        let isDark: Bool
        switch theme {
        case .dark:
            isDark = true
        case .light:
            isDark = false
        case .auto:
            isDark = traitCollection.userInterfaceStyle != .light
        }

        if isDark {
            return PopupPalette(
                blurStyle: .systemChromeMaterialDark,
                cardBacking: UIColor(red: 0.08, green: 0.12, blue: 0.20, alpha: 0.88),
                borderColor: UIColor(red: 0.58, green: 0.64, blue: 0.72, alpha: 0.36),
                titleColor: .white,
                messageColor: UIColor.white.withAlphaComponent(0.80),
                accentColor: UIColor(red: 0.49, green: 0.83, blue: 0.99, alpha: 1.0),
                accentBg: UIColor(red: 0.05, green: 0.65, blue: 0.91, alpha: 1.0),
                cancelBg: UIColor.white.withAlphaComponent(0.14),
                cancelText: UIColor.white.withAlphaComponent(0.90),
                dividerColor: UIColor.white.withAlphaComponent(0.16)
            )
        }

        return PopupPalette(
            blurStyle: .systemChromeMaterialLight,
            cardBacking: UIColor(red: 0.97, green: 0.98, blue: 0.99, alpha: 0.92),
            borderColor: UIColor(red: 0.06, green: 0.09, blue: 0.16, alpha: 0.14),
            titleColor: UIColor(red: 0.06, green: 0.09, blue: 0.16, alpha: 1.0),
            messageColor: UIColor(red: 0.20, green: 0.25, blue: 0.33, alpha: 0.88),
            accentColor: UIColor(red: 0.01, green: 0.52, blue: 0.78, alpha: 1.0),
            accentBg: UIColor(red: 0.01, green: 0.52, blue: 0.78, alpha: 1.0),
            cancelBg: UIColor.black.withAlphaComponent(0.08),
            cancelText: UIColor(red: 0.20, green: 0.25, blue: 0.33, alpha: 1.0),
            dividerColor: UIColor.black.withAlphaComponent(0.10)
        )
    }
}

public final class NativePopupViewProvider: NativeViewProvider {
    public let viewType = "native-popup-view"

    public init() {}

    @MainActor
    public func createView(surfaceId: String, options: [String: String]) -> UIView {
        let base = NativePopupStore.shared.getDefaultConfiguration()
        let config = base.applying(options: options)
        let view = NativePopupContainerView(surfaceId: surfaceId, configuration: config)
        NativePopupStore.shared.registerView(view, for: surfaceId)
        return view
    }

    @MainActor
    public func destroyView(surfaceId: String, view: UIView) {
        NativePopupStore.shared.unregisterView(for: surfaceId)
    }
}
