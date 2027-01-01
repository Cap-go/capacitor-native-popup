package app.capgo.nativepopup

class NativePopup {
    fun getPluginVersion(): String {
        return "9.0.1"
    }

    fun configureDefaults(options: Map<String, String>) {
        NativePopupStore.updateDefaultConfiguration(options)
    }
}
