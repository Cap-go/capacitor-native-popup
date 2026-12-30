// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "CapgoCapacitorNativePopup",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "CapgoCapacitorNativePopup",
            targets: ["NativePopupPlugin"]
        )
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0"),
        .package(url: "https://github.com/Cap-go/capacitor-native-surface.git", from: "9.0.1")
    ],
    targets: [
        .target(
            name: "NativePopupPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor"),
                .product(name: "CapgoNativeSurfaceCore", package: "capacitor-native-surface")
            ],
            path: "ios/Sources/NativePopupPlugin",
            linkerSettings: [
                .linkedFramework("UIKit"),
                .linkedFramework("QuartzCore")
            ]
        ),
        .testTarget(
            name: "NativePopupPluginTests",
            dependencies: [
                "NativePopupPlugin",
                .product(name: "CapgoNativeSurfaceCore", package: "capacitor-native-surface")
            ],
            path: "ios/Tests/NativePopupPluginTests"
        )
    ]
)
