import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  NativeSurfaceClient,
  NativeViewController,
  type NativeSurfaceClientOptions,
  type NativeViewPlacement,
  type SendSurfaceCommandResult,
} from '@capgo/capacitor-native-surface';

import type {
  NativePopupAction,
  NativePopupMode,
  NativePopupStyle,
  NativePopupTheme,
  PopupActionEvent,
  UpdatePopupOptions,
} from './definitions';
import { NativePopup } from './plugin';
import { WebPopupFallbackRenderer, type WebPopupState } from './web-fallback';
import { getDefaultPopupConfig, registerWebPopupSurface, unregisterWebPopupSurface } from './web-registry';

/**
 * Configuration options for `NativePopupSurface`.
 */
export interface NativePopupSurfaceOptions extends Omit<NativeSurfaceClientOptions, 'producer'> {
  /**
   * Rendering mode:
   * - `'canvas'` (default): Mode A offscreen native UIKit / Android rendering into `<canvas>` with stacked alpha.
   * - `'native-view'`: Mode B real native view hosting via `NativeViewController` (`viewType: 'native-popup-view'`).
   *
   * @default 'canvas'
   */
  mode?: NativePopupMode;
  /**
   * Mode B placement strategy when `mode` is `'native-view'`.
   *
   * @default 'same-layer'
   */
  placement?: NativeViewPlacement;
  /**
   * Optional scroll container element for Mode B `'same-layer'` attachment.
   */
  scrollContainer?: HTMLElement | null;
  /**
   * Popup presentation style.
   *
   * @default 'glass-card'
   */
  style?: NativePopupStyle;
  /**
   * Primary popup heading text.
   */
  title?: string;
  /**
   * Secondary popup message copy.
   */
  message?: string;
  /**
   * Optional uppercase pill/badge text.
   */
  badge?: string;
  /**
   * Interactive popup actions (buttons or menu items).
   */
  actions?: NativePopupAction[];
  /**
   * Color theme (`'dark'`, `'light'`, or `'auto'`).
   *
   * @default 'dark'
   */
  theme?: NativePopupTheme;
  /**
   * Initial visibility state.
   *
   * @default true
   */
  visible?: boolean;
  /**
   * Callback invoked whenever a native popup action button is tapped.
   */
  onAction?: (event: PopupActionEvent) => void;
}

function serializePopupState(state: Partial<WebPopupState>): Record<string, string> {
  const payload: Record<string, string> = {};
  if (state.style !== undefined) payload.style = state.style;
  if (state.title !== undefined) payload.title = state.title;
  if (state.message !== undefined) payload.message = state.message;
  if (state.badge !== undefined) payload.badge = state.badge;
  if (state.theme !== undefined) payload.theme = state.theme;
  if (state.visible !== undefined) payload.visible = state.visible ? 'true' : 'false';
  if (state.actions !== undefined) payload.actions = JSON.stringify(state.actions);
  return payload;
}

/**
 * High-level controller rendering native iOS/Android popups, glass cards, popovers,
 * context menus, and action sheets inside a DOM `<canvas>` (Mode A, stacked alpha)
 * or via Mode B same-layer native view hosting (`NativeViewController`).
 */
export class NativePopupSurface {
  public readonly surfaceId: string;
  public readonly mode: NativePopupMode;

  private readonly target: HTMLElement;
  private readonly options: NativePopupSurfaceOptions;
  private state: WebPopupState;

  private client: NativeSurfaceClient | null = null;
  private viewController: NativeViewController | null = null;
  private webRenderer: WebPopupFallbackRenderer | null = null;
  private actionListener: PluginListenerHandle | null = null;
  private started = false;

  constructor(target: HTMLCanvasElement | HTMLElement, options: NativePopupSurfaceOptions = {}) {
    this.target = target;
    this.options = options;
    this.mode = options.mode ?? 'canvas';
    this.surfaceId = options.surfaceId ?? `popup_${Math.random().toString(36).slice(2, 10)}`;

    const defaults = getDefaultPopupConfig();
    this.state = {
      style: options.style ?? defaults.style ?? 'glass-card',
      title: options.title ?? defaults.title ?? 'Native Popup',
      message: options.message ?? defaults.message ?? '',
      badge: options.badge ?? defaults.badge ?? '',
      actions: (options.actions ?? defaults.actions ?? []).map((a) => ({ ...a })),
      theme: options.theme ?? defaults.theme ?? 'dark',
      visible: options.visible ?? true,
    };
  }

  /**
   * Active popup presentation style.
   */
  public get style(): NativePopupStyle {
    return this.state.style;
  }

  /**
   * Starts streaming the native popup into `<canvas>` (Mode A), mounts the native view (Mode B),
   * or launches the interactive Canvas2D preview fallback on web.
   */
  public async start(): Promise<void> {
    if (this.started) return;
    this.started = true;

    const alpha = this.options.alpha ?? true;

    if (!Capacitor.isNativePlatform()) {
      const canvas = this.ensureWebCanvas();
      this.webRenderer = new WebPopupFallbackRenderer(canvas, {
        surfaceId: this.surfaceId,
        state: this.state,
        alpha,
        onAction: this.options.onAction,
        onTelemetry: this.options.onTelemetry,
      });
      registerWebPopupSurface(this.surfaceId, this.webRenderer);
      this.webRenderer.start(this.options.forwardInput !== false, this.options.autoResize !== false);
      return;
    }

    this.actionListener = await NativePopup.addListener('popupAction', (event: PopupActionEvent) => {
      if (event.surfaceId === this.surfaceId) {
        this.options.onAction?.(event);
      }
    });

    const nativeOptions: Record<string, string> = {
      ...this.options.options,
      ...serializePopupState(this.state),
    };

    if (this.mode === 'native-view') {
      this.viewController = new NativeViewController(this.target, {
        surfaceId: this.surfaceId,
        viewType: 'native-popup-view',
        placement: this.options.placement ?? 'same-layer',
        scrollContainer: this.options.scrollContainer,
        options: nativeOptions,
      });
      await this.viewController.mount();
      if (!this.state.visible) {
        await this.viewController.setVisible(false);
      }
      return;
    }

    if (!(this.target instanceof HTMLCanvasElement)) {
      throw new Error('NativePopupSurface in "canvas" mode requires an HTMLCanvasElement target.');
    }

    this.client = new NativeSurfaceClient(this.target, {
      ...this.options,
      surfaceId: this.surfaceId,
      producer: 'native-popup',
      alpha,
      options: nativeOptions,
    });

    await this.client.start();
  }

  /**
   * Stops streaming or unmounts the native popup view and removes event listeners.
   */
  public async stop(): Promise<void> {
    if (!this.started) return;
    this.started = false;

    if (this.actionListener) {
      await this.actionListener.remove().catch(() => undefined);
      this.actionListener = null;
    }

    if (this.webRenderer) {
      unregisterWebPopupSurface(this.surfaceId);
      this.webRenderer.stop();
      this.webRenderer = null;
    }

    if (this.viewController) {
      await this.viewController.unmount();
      this.viewController = null;
    }

    if (this.client) {
      await this.client.stop();
      this.client = null;
    }
  }

  /**
   * Live-updates popup content, style, theme, actions, or visibility without recreating the surface.
   */
  public async update(options: Omit<UpdatePopupOptions, 'surfaceId'>): Promise<void> {
    if (options.style !== undefined) this.state.style = options.style;
    if (options.title !== undefined) this.state.title = options.title;
    if (options.message !== undefined) this.state.message = options.message;
    if (options.badge !== undefined) this.state.badge = options.badge;
    if (options.actions !== undefined) this.state.actions = options.actions.map((a) => ({ ...a }));
    if (options.theme !== undefined) this.state.theme = options.theme;
    if (options.visible !== undefined) this.state.visible = options.visible;

    if (this.webRenderer) {
      this.webRenderer.applyUpdate(options);
      return;
    }

    if (!Capacitor.isNativePlatform()) return;

    if (this.mode === 'native-view') {
      await NativePopup.updatePopup({
        surfaceId: this.surfaceId,
        ...options,
      });
      if (options.visible !== undefined && this.viewController) {
        await this.viewController.setVisible(options.visible);
      }
      return;
    }

    if (this.client) {
      await this.client.sendCommand('updatePopup', serializePopupState(options));
    }
  }

  /**
   * Switches the popup presentation style live (`'glass-card' | 'popover' | 'action-sheet' | 'context-menu' | 'alert'`).
   */
  public async setStyle(style: NativePopupStyle): Promise<void> {
    this.state.style = style;

    if (this.webRenderer) {
      this.webRenderer.applyUpdate({ style });
      return;
    }

    if (!Capacitor.isNativePlatform()) return;

    if (this.mode === 'native-view') {
      await NativePopup.updatePopup({ surfaceId: this.surfaceId, style });
      return;
    }

    if (this.client) {
      await this.client.sendCommand('setStyle', { style });
    }
  }

  /**
   * Shows or hides the popup inside its surface.
   */
  public async setVisible(visible: boolean): Promise<void> {
    await this.update({ visible });
  }

  /**
   * Forces an immediate native offscreen redraw of the popup.
   */
  public async redraw(): Promise<void> {
    if (this.webRenderer) {
      this.webRenderer.render();
      return;
    }
    if (this.client) {
      await this.client.sendCommand('redraw');
    }
  }

  /**
   * Sends a raw command directly to the active Mode A `native-popup` producer.
   */
  public async sendCommand(command: string, payload?: Record<string, string>): Promise<SendSurfaceCommandResult> {
    if (!this.client) {
      return { result: {} };
    }
    return this.client.sendCommand(command, payload);
  }

  private ensureWebCanvas(): HTMLCanvasElement {
    if (this.target instanceof HTMLCanvasElement) {
      return this.target;
    }
    const existing = this.target.querySelector('canvas[data-native-popup-fallback]');
    if (existing instanceof HTMLCanvasElement) {
      return existing;
    }
    const canvas = document.createElement('canvas');
    canvas.setAttribute('data-native-popup-fallback', '1');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.target.appendChild(canvas);
    return canvas;
  }
}
