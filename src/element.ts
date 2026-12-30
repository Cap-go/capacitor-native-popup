import type { NativeViewPlacement, SurfaceTelemetry } from '@capgo/capacitor-native-surface';

import type {
  NativePopupAction,
  NativePopupMode,
  NativePopupStyle,
  NativePopupTheme,
  PopupActionEvent,
  UpdatePopupOptions,
} from './definitions';
import { NativePopupSurface } from './popup-surface';

/**
 * Custom element `<native-popup-canvas popup-style="glass-card" alpha></native-popup-canvas>`.
 * Renders interactive native iOS/Android popups directly inside a transparent DOM `<canvas>`
 * (or Mode B same-layer view when `mode="native-view"` is set).
 */
export class NativePopupCanvasElement extends HTMLElement {
  private canvas: HTMLCanvasElement;
  private surface: NativePopupSurface | null = null;

  static get observedAttributes(): string[] {
    return [
      'popup-style',
      'popup-title',
      'title',
      'message',
      'badge',
      'actions',
      'theme',
      'mode',
      'placement',
      'alpha',
      'fps',
      'bitrate',
      'visible',
      'surface-id',
    ];
  }

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host {
        display: block;
        position: relative;
        overflow: hidden;
        touch-action: none;
      }
      canvas {
        display: block;
        width: 100%;
        height: 100%;
        touch-action: none;
      }
    `;
    this.canvas = document.createElement('canvas');
    shadow.append(style, this.canvas);
  }

  connectedCallback(): void {
    void this.restart();
  }

  disconnectedCallback(): void {
    void this.surface?.stop();
    this.surface = null;
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (!this.isConnected || oldValue === newValue) {
      return;
    }

    if (this.surface && name === 'popup-style') {
      void this.surface.setStyle((newValue || 'glass-card') as NativePopupStyle);
      return;
    }

    if (
      this.surface &&
      (name === 'popup-title' ||
        name === 'title' ||
        name === 'message' ||
        name === 'badge' ||
        name === 'actions' ||
        name === 'theme' ||
        name === 'visible')
    ) {
      void this.surface.update(this.readPopupAttributes());
      return;
    }

    void this.restart();
  }

  /**
   * Active surface identifier for this element.
   */
  public get surfaceId(): string | undefined {
    return this.surface?.surfaceId;
  }

  /**
   * Stops and restarts the popup surface with current element attributes.
   */
  public async restart(): Promise<void> {
    if (this.surface) {
      await this.surface.stop();
      this.surface = null;
    }

    // Replace canvas in case a previous session transferred control to an OffscreenCanvas worker
    const freshCanvas = document.createElement('canvas');
    this.canvas.replaceWith(freshCanvas);
    this.canvas = freshCanvas;

    const mode = (this.getAttribute('mode') || 'canvas') as NativePopupMode;
    const placement = (this.getAttribute('placement') || 'same-layer') as NativeViewPlacement;
    const alphaAttr = this.getAttribute('alpha');
    const alpha = !this.hasAttribute('alpha') || alphaAttr !== 'false';
    const fps = Number(this.getAttribute('fps') || '60');
    const bitrate = Number(this.getAttribute('bitrate') || '12000000');
    const surfaceId = this.getAttribute('surface-id') || undefined;
    const popupAttrs = this.readPopupAttributes();

    const target: HTMLCanvasElement | HTMLElement = mode === 'native-view' ? this : this.canvas;
    this.surface = new NativePopupSurface(target, {
      surfaceId,
      mode,
      placement,
      alpha,
      fps: Number.isFinite(fps) ? fps : 60,
      bitrate: Number.isFinite(bitrate) ? bitrate : 12_000_000,
      ...popupAttrs,
      onAction: (event: PopupActionEvent) => {
        this.dispatchEvent(new CustomEvent('popup-action', { detail: event, bubbles: true, composed: true }));
      },
      onTelemetry: (stats: SurfaceTelemetry) => {
        this.dispatchEvent(new CustomEvent('telemetry', { detail: stats }));
      },
      onError: (err: Error) => {
        this.dispatchEvent(new CustomEvent('popup-error', { detail: err }));
      },
    });

    await this.surface.start();
  }

  /**
   * Live-updates popup content, style, theme, actions, or visibility.
   */
  public async update(options: Omit<UpdatePopupOptions, 'surfaceId'>): Promise<void> {
    await this.surface?.update(options);
  }

  /**
   * Switches the active popup style preset.
   */
  public async setStyle(style: NativePopupStyle): Promise<void> {
    this.setAttribute('popup-style', style);
    await this.surface?.setStyle(style);
  }

  /**
   * Triggers a redraw of the native popup surface.
   */
  public async redraw(): Promise<void> {
    await this.surface?.redraw();
  }

  private readPopupAttributes(): Omit<UpdatePopupOptions, 'surfaceId'> {
    const style = (this.getAttribute('popup-style') || 'glass-card') as NativePopupStyle;
    const title = this.getAttribute('popup-title') ?? this.getAttribute('title') ?? undefined;
    const message = this.getAttribute('message') ?? undefined;
    const badge = this.getAttribute('badge') ?? undefined;
    const theme = (this.getAttribute('theme') || 'dark') as NativePopupTheme;
    const visibleAttr = this.getAttribute('visible');
    const visible = visibleAttr === null ? true : visibleAttr !== 'false';
    const actions = this.parseActionsAttribute();

    return {
      style,
      title,
      message,
      badge,
      theme,
      visible,
      actions,
    };
  }

  private parseActionsAttribute(): NativePopupAction[] | undefined {
    const raw = this.getAttribute('actions');
    if (!raw) return undefined;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return undefined;
      const result: NativePopupAction[] = [];
      for (const item of parsed) {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          const id = typeof rec.id === 'string' ? rec.id : '';
          const title = typeof rec.title === 'string' ? rec.title : '';
          if (id && title) {
            const role =
              rec.role === 'cancel' || rec.role === 'destructive' || rec.role === 'default' ? rec.role : undefined;
            result.push({ id, title, role });
          }
        }
      }
      return result;
    } catch {
      return undefined;
    }
  }
}

/**
 * Registers the `<native-popup-canvas>` custom element (idempotent).
 */
export function defineNativePopupElement(tagName = 'native-popup-canvas'): void {
  if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
    customElements.define(tagName, NativePopupCanvasElement);
  }
}
