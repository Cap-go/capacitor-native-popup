import { WebPlugin } from '@capacitor/core';

import type {
  NativePopupConfig,
  NativePopupPlugin,
  PluginVersionResult,
  PopupActionEvent,
  UpdatePopupOptions,
} from './definitions';
import { getWebPopupSurface, mergeDefaultPopupConfig, setWebPopupActionEmitter } from './web-registry';

export class NativePopupWeb extends WebPlugin implements NativePopupPlugin {
  constructor() {
    super();
    setWebPopupActionEmitter((event: PopupActionEvent) => {
      this.notifyListeners('popupAction', event);
    });
  }

  async getPluginVersion(): Promise<PluginVersionResult> {
    return {
      version: '9.0.0',
    };
  }

  async configurePopup(options: NativePopupConfig): Promise<void> {
    mergeDefaultPopupConfig(options);
    if (options.surfaceId) {
      const surface = getWebPopupSurface(options.surfaceId);
      surface?.applyUpdate({
        style: options.style,
        title: options.title,
        message: options.message,
        badge: options.badge,
        actions: options.actions,
        theme: options.theme,
      });
    }
  }

  async updatePopup(options: UpdatePopupOptions): Promise<void> {
    const surface = getWebPopupSurface(options.surfaceId);
    surface?.applyUpdate({
      style: options.style,
      title: options.title,
      message: options.message,
      badge: options.badge,
      actions: options.actions,
      theme: options.theme,
      visible: options.visible,
    });
  }
}
