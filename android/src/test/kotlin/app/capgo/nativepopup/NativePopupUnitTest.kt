package app.capgo.nativepopup

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativePopupUnitTest {
    @Test
    fun pluginVersionIs900() {
        val impl = NativePopup()
        assertEquals("9.0.0", impl.getPluginVersion())
    }

    @Test
    fun configurationAppliesStyleThemeAndVisibility() {
        val config = NativePopupConfiguration().applying(
            mapOf(
                "style" to "action-sheet",
                "title" to "Deploy Build",
                "message" to "Ship v9.0.0 now?",
                "badge" to "CAPGO",
                "theme" to "light",
                "visible" to "false"
            )
        )
        assertEquals(NativePopupStyle.ACTION_SHEET, config.style)
        assertEquals("Deploy Build", config.title)
        assertEquals("Ship v9.0.0 now?", config.message)
        assertEquals("CAPGO", config.badge)
        assertEquals(NativePopupTheme.LIGHT, config.theme)
        assertFalse(config.visible)
    }

    @Test
    fun providerIdentifierAndStylesMatchSpec() {
        val provider = NativePopupViewProvider()
        assertEquals("native-popup-view", provider.viewType)
        assertTrue(NativePopupStyle.entries.size == 5)
    }
}
