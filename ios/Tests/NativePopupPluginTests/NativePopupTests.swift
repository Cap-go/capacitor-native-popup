import XCTest
@testable import NativePopupPlugin

class NativePopupTests: XCTestCase {
    func testGetPluginVersion() {
        let implementation = NativePopup()
        XCTAssertEqual("9.0.0", implementation.getPluginVersion())
    }

    func testConfigurationParsesStyleActionsAndTheme() {
        let json = """
        [
          {"id":"ok","title":"Accept","role":"default"},
          {"id":"delete","title":"Delete","role":"destructive"},
          {"id":"close","title":"Cancel","role":"cancel"}
        ]
        """
        let config = NativePopupConfiguration.defaultConfig.applying(options: [
            "style": "action-sheet",
            "title": "Confirm Upload",
            "message": "Ready to ship build?",
            "badge": "CAPGO",
            "theme": "light",
            "visible": "true",
            "actions": json
        ])

        XCTAssertEqual(config.style, .actionSheet)
        XCTAssertEqual(config.title, "Confirm Upload")
        XCTAssertEqual(config.message, "Ready to ship build?")
        XCTAssertEqual(config.badge, "CAPGO")
        XCTAssertEqual(config.theme, .light)
        XCTAssertTrue(config.visible)
        XCTAssertEqual(config.actions.count, 3)
        XCTAssertEqual(config.actions[1].role, .destructive)
        XCTAssertEqual(config.actions[2].role, .cancel)
    }

    func testProducerAndProviderIdentifiers() {
        let provider = NativePopupViewProvider()
        let producer = NativePopupProducer(viewProvider: provider)

        XCTAssertEqual(provider.viewType, "native-popup-view")
        XCTAssertEqual(producer.producerType, "native-popup")
    }
}
