import type { PluginListenerHandle } from '@capacitor/core';

/**
 * Visual presentation style for a native popup rendered inside a `<canvas>` or same-layer view.
 */
export type NativePopupStyle = 'glass-card' | 'popover' | 'action-sheet' | 'context-menu' | 'alert';

/**
 * All supported native popup presentation styles.
 */
export const NATIVE_POPUP_STYLES: readonly NativePopupStyle[] = [
  'glass-card',
  'popover',
  'action-sheet',
  'context-menu',
  'alert',
] as const;

/**
 * Color appearance theme for the native popup UI.
 */
export type NativePopupTheme = 'dark' | 'light' | 'auto';

/**
 * Semantic role determining button styling for a popup action.
 */
export type NativePopupActionRole = 'default' | 'cancel' | 'destructive';

/**
 * Rendering mode used by `NativePopupSurface`.
 * - `'canvas'`: Mode A offscreen native UIKit/Android rendering into a transparent `<canvas>` (stacked RGB+Alpha).
 * - `'native-view'`: Mode B live native view hosting via `NativeViewController` (`same-layer` / `overlay` / `underlay`).
 */
export type NativePopupMode = 'canvas' | 'native-view';

/**
 * Interactive button/row action displayed inside a native popup.
 */
export interface NativePopupAction {
  /**
   * Unique identifier emitted back in `PopupActionEvent.actionId` when tapped.
   */
  id: string;
  /**
   * Visible label rendered on the native button or menu item.
   */
  title: string;
  /**
   * Semantic button role controlling native styling (`'default'`, `'cancel'`, or `'destructive'`).
   *
   * @default 'default'
   */
  role?: NativePopupActionRole;
}

/**
 * Full configuration payload for a native popup surface.
 */
export interface NativePopupConfig {
  /**
   * Optional target surface identifier. When provided, configures an active surface immediately;
   * when omitted, updates the default configuration applied to newly created popup surfaces.
   */
  surfaceId?: string;
  /**
   * Popup visual style preset.
   *
   * @default 'glass-card'
   */
  style?: NativePopupStyle;
  /**
   * Primary heading text rendered inside the popup.
   */
  title?: string;
  /**
   * Supporting body copy rendered beneath the title.
   */
  message?: string;
  /**
   * Optional uppercase pill/badge displayed above the title.
   */
  badge?: string;
  /**
   * Ordered list of interactive native buttons or menu items.
   */
  actions?: NativePopupAction[];
  /**
   * Color theme applied to the native popup material and typography.
   *
   * @default 'dark'
   */
  theme?: NativePopupTheme;
}

/**
 * Partial live-update payload for an existing native popup surface.
 */
export interface UpdatePopupOptions {
  /**
   * Target active surface identifier.
   */
  surfaceId: string;
  /**
   * Updated presentation style preset.
   */
  style?: NativePopupStyle;
  /**
   * Updated primary heading text.
   */
  title?: string;
  /**
   * Updated body message text.
   */
  message?: string;
  /**
   * Updated badge label (pass empty string `""` to hide the badge).
   */
  badge?: string;
  /**
   * Updated list of interactive actions.
   */
  actions?: NativePopupAction[];
  /**
   * Updated color theme.
   */
  theme?: NativePopupTheme;
  /**
   * Whether the popup content should be visible (`false` hides the popup smoothly inside its transparent surface).
   */
  visible?: boolean;
}

/**
 * Event payload emitted when a user taps a native action button inside a popup.
 */
export interface PopupActionEvent {
  /**
   * Surface identifier of the popup whose action was tapped.
   */
  surfaceId: string;
  /**
   * Action identifier matching `NativePopupAction.id`.
   */
  actionId: string;
  /**
   * Visible title of the tapped action.
   */
  title: string;
}

/**
 * Plugin version response payload.
 */
export interface PluginVersionResult {
  /**
   * Semantic version identifier returned by the platform implementation (`"9.0.0"`).
   */
  version: string;
}

/**
 * Capacitor plugin interface for `@capgo/capacitor-native-popup`.
 *
 * Renders genuine native UIKit (iOS) and Android View popups, glass cards, popovers,
 * context menus, and action sheets directly inside a DOM `<canvas>` with stacked alpha
 * transparency and interactive hit-tested buttons, or via Mode B same-layer hosting.
 */
export interface NativePopupPlugin {
  /**
   * Returns the plugin version (`"9.0.0"`).
   */
  getPluginVersion(): Promise<PluginVersionResult>;

  /**
   * Configures default popup options or applies a full configuration to an active popup surface.
   */
  configurePopup(options: NativePopupConfig): Promise<void>;

  /**
   * Updates text, badge, style, actions, theme, or visibility on an active popup surface.
   */
  updatePopup(options: UpdatePopupOptions): Promise<void>;

  /**
   * Subscribes to native button/menu action taps emitted by active popup surfaces.
   */
  addListener(eventName: 'popupAction', listenerFunc: (event: PopupActionEvent) => void): Promise<PluginListenerHandle>;

  /**
   * Removes all listeners attached to this plugin.
   */
  removeAllListeners(): Promise<void>;
}
