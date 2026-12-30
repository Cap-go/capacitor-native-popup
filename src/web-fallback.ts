import type { SurfaceTelemetry } from '@capgo/capacitor-native-surface';

import type {
  NativePopupAction,
  NativePopupStyle,
  NativePopupTheme,
  PopupActionEvent,
  UpdatePopupOptions,
} from './definitions';
import { emitWebPopupAction } from './web-registry';

export interface WebPopupState {
  style: NativePopupStyle;
  title: string;
  message: string;
  badge: string;
  actions: NativePopupAction[];
  theme: NativePopupTheme;
  visible: boolean;
}

export interface WebPopupRendererOptions {
  surfaceId: string;
  state: WebPopupState;
  alpha: boolean;
  onAction?: (event: PopupActionEvent) => void;
  onTelemetry?: (stats: SurfaceTelemetry) => void;
}

interface HitRegion {
  action: NativePopupAction;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ThemePalette {
  isDark: boolean;
  cardBg: string;
  cardBorder: string;
  cardHighlight: string;
  shadow: string;
  badgeBg: string;
  badgeText: string;
  titleText: string;
  messageText: string;
  divider: string;
  defaultBtnBg: string;
  defaultBtnBgActive: string;
  defaultBtnText: string;
  cancelBtnBg: string;
  cancelBtnBgActive: string;
  cancelBtnText: string;
  destructiveBtnBg: string;
  destructiveBtnBgActive: string;
  destructiveBtnText: string;
  menuHoverBg: string;
}

function resolvePalette(theme: NativePopupTheme): ThemePalette {
  const prefersDark =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true;
  const isDark = theme === 'dark' || (theme === 'auto' && prefersDark);

  if (isDark) {
    return {
      isDark: true,
      cardBg: 'rgba(15, 23, 42, 0.88)',
      cardBorder: 'rgba(148, 163, 184, 0.34)',
      cardHighlight: 'rgba(255, 255, 255, 0.14)',
      shadow: 'rgba(2, 6, 23, 0.48)',
      badgeBg: 'rgba(56, 189, 248, 0.18)',
      badgeText: '#7dd3fc',
      titleText: '#f8fafc',
      messageText: 'rgba(226, 232, 240, 0.82)',
      divider: 'rgba(148, 163, 184, 0.22)',
      defaultBtnBg: '#0ea5e9',
      defaultBtnBgActive: '#0284c7',
      defaultBtnText: '#ffffff',
      cancelBtnBg: 'rgba(148, 163, 184, 0.2)',
      cancelBtnBgActive: 'rgba(148, 163, 184, 0.34)',
      cancelBtnText: '#e2e8f0',
      destructiveBtnBg: 'rgba(239, 68, 68, 0.92)',
      destructiveBtnBgActive: '#dc2626',
      destructiveBtnText: '#ffffff',
      menuHoverBg: 'rgba(56, 189, 248, 0.2)',
    };
  }

  return {
    isDark: false,
    cardBg: 'rgba(248, 250, 252, 0.92)',
    cardBorder: 'rgba(15, 23, 42, 0.14)',
    cardHighlight: 'rgba(255, 255, 255, 0.85)',
    shadow: 'rgba(15, 23, 42, 0.22)',
    badgeBg: 'rgba(14, 165, 233, 0.14)',
    badgeText: '#0369a1',
    titleText: '#0f172a',
    messageText: 'rgba(51, 65, 85, 0.88)',
    divider: 'rgba(15, 23, 42, 0.1)',
    defaultBtnBg: '#0284c7',
    defaultBtnBgActive: '#0369a1',
    defaultBtnText: '#ffffff',
    cancelBtnBg: 'rgba(15, 23, 42, 0.08)',
    cancelBtnBgActive: 'rgba(15, 23, 42, 0.16)',
    cancelBtnText: '#334155',
    destructiveBtnBg: '#ef4444',
    destructiveBtnBgActive: '#dc2626',
    destructiveBtnText: '#ffffff',
    menuHoverBg: 'rgba(14, 165, 233, 0.12)',
  };
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const trimmed = text.trim();
  if (!trimmed || maxWidth <= 10) return [];
  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) {
        break;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Interactive transparent `<canvas>` fallback renderer for desktop browsers when running outside iOS/Android.
 */
export class WebPopupFallbackRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly surfaceId: string;
  private readonly alpha: boolean;
  private readonly onAction?: (event: PopupActionEvent) => void;
  private readonly onTelemetry?: (stats: SurfaceTelemetry) => void;

  private state: WebPopupState;
  private hitRegions: HitRegion[] = [];
  private pressedActionId: string | null = null;
  private hoveredActionId: string | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private cleanupListeners: (() => void) | null = null;
  private frameSeq = 0;
  private started = false;

  constructor(canvas: HTMLCanvasElement, options: WebPopupRendererOptions) {
    this.canvas = canvas;
    this.surfaceId = options.surfaceId;
    this.state = {
      ...options.state,
      actions: options.state.actions.map((a) => ({ ...a })),
    };
    this.alpha = options.alpha;
    this.onAction = options.onAction;
    this.onTelemetry = options.onTelemetry;
  }

  public start(forwardInput = true, autoResize = true): void {
    if (this.started) return;
    this.started = true;

    if (forwardInput) {
      this.attachPointerListeners();
    }

    if (autoResize && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.render();
      });
      this.resizeObserver.observe(this.canvas);
    }

    this.render();
  }

  public stop(): void {
    if (!this.started) return;
    this.started = false;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.cleanupListeners?.();
    this.cleanupListeners = null;
    this.hitRegions = [];
  }

  public applyUpdate(options: Omit<UpdatePopupOptions, 'surfaceId'>): void {
    if (options.style !== undefined) this.state.style = options.style;
    if (options.title !== undefined) this.state.title = options.title;
    if (options.message !== undefined) this.state.message = options.message;
    if (options.badge !== undefined) this.state.badge = options.badge;
    if (options.actions !== undefined) {
      this.state.actions = options.actions.map((a) => ({ ...a }));
    }
    if (options.theme !== undefined) this.state.theme = options.theme;
    if (options.visible !== undefined) this.state.visible = options.visible;
    this.render();
  }

  public render(): void {
    if (!this.started) return;
    const rect = this.canvas.getBoundingClientRect();
    const cssWidth = Math.max(240, Math.round(rect.width || this.canvas.clientWidth || 360));
    const cssHeight = Math.max(180, Math.round(rect.height || this.canvas.clientHeight || 300));
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);

    const pixelW = Math.round(cssWidth * dpr);
    const pixelH = Math.round(cssHeight * dpr);
    if (this.canvas.width !== pixelW || this.canvas.height !== pixelH) {
      this.canvas.width = pixelW;
      this.canvas.height = pixelH;
    }

    const ctx = this.canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const palette = resolvePalette(this.state.theme);
    if (!this.alpha) {
      ctx.fillStyle = palette.isDark ? '#0b1120' : '#e2e8f0';
      ctx.fillRect(0, 0, cssWidth, cssHeight);
    }

    this.hitRegions = [];

    if (this.state.visible) {
      switch (this.state.style) {
        case 'popover':
          this.drawPopover(ctx, cssWidth, cssHeight, palette);
          break;
        case 'action-sheet':
          this.drawActionSheet(ctx, cssWidth, cssHeight, palette);
          break;
        case 'context-menu':
          this.drawContextMenu(ctx, cssWidth, cssHeight, palette);
          break;
        case 'alert':
          this.drawAlert(ctx, cssWidth, cssHeight, palette);
          break;
        case 'glass-card':
        default:
          this.drawGlassCard(ctx, cssWidth, cssHeight, palette);
          break;
      }
    }

    ctx.restore();
    this.frameSeq += 1;
    this.onTelemetry?.({
      fps: 60,
      nativeEncodeMs: 0,
      webDecodeMs: 0.2,
      bitrateMbps: 0,
      frameSeq: this.frameSeq,
      droppedFrames: 0,
      width: pixelW,
      height: pixelH,
      stackedAlpha: this.alpha,
      rendererMode: 'web-fallback',
      codec: 'web-canvas2d-popup',
    });
  }

  private drawGlassCard(ctx: CanvasRenderingContext2D, w: number, h: number, p: ThemePalette): void {
    const padX = Math.max(16, Math.round(w * 0.08));
    const cardW = Math.min(380, w - padX * 2);
    const innerW = cardW - 40;
    const actions = this.state.actions;

    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const msgLines = wrapLines(ctx, this.state.message, innerW, 3);

    const badgeH = this.state.badge ? 28 : 0;
    const titleH = this.state.title ? 28 : 0;
    const msgH = msgLines.length > 0 ? msgLines.length * 18 + 8 : 0;
    const actionsH = actions.length > 0 ? actions.length * 42 + (actions.length - 1) * 8 + 12 : 0;
    const cardH = Math.min(h - 24, 36 + badgeH + titleH + msgH + actionsH);
    const cardX = (w - cardW) / 2;
    const cardY = (h - cardH) / 2;

    this.drawCardShell(ctx, cardX, cardY, cardW, cardH, 24, p);

    let y = cardY + 20;
    if (this.state.badge) {
      y = this.drawBadge(ctx, cardX + cardW / 2, y, this.state.badge, p);
    }
    if (this.state.title) {
      ctx.fillStyle = p.titleText;
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.state.title, cardX + cardW / 2, y, innerW);
      y += 28;
    }
    if (msgLines.length > 0) {
      ctx.fillStyle = p.messageText;
      ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const line of msgLines) {
        ctx.fillText(line, cardX + cardW / 2, y, innerW);
        y += 18;
      }
      y += 10;
    }

    for (const action of actions) {
      this.drawPillButton(ctx, action, cardX + 20, y, innerW, 40, 12, p);
      y += 48;
    }
  }

  private drawPopover(ctx: CanvasRenderingContext2D, w: number, h: number, p: ThemePalette): void {
    const arrowH = 12;
    const cardW = Math.min(340, w - 32);
    const innerW = cardW - 36;
    const actions = this.state.actions;

    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const msgLines = wrapLines(ctx, this.state.message, innerW, 3);
    const headerH = (this.state.badge ? 24 : 0) + (this.state.title ? 26 : 0) + msgLines.length * 18 + 12;
    const btnH = actions.length > 0 ? actions.length * 40 + (actions.length - 1) * 8 + 8 : 0;
    const cardH = Math.min(h - arrowH - 24, 30 + headerH + btnH);
    const cardX = (w - cardW) / 2;
    const cardY = Math.max(arrowH + 10, (h - cardH + arrowH) / 2);

    // Draw top pointer arrow
    ctx.save();
    ctx.shadowColor = p.shadow;
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = p.cardBg;
    ctx.beginPath();
    ctx.moveTo(w / 2, cardY - arrowH);
    ctx.lineTo(w / 2 + 12, cardY + 1);
    ctx.lineTo(w / 2 - 12, cardY + 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    this.drawCardShell(ctx, cardX, cardY, cardW, cardH, 18, p);

    let y = cardY + 16;
    if (this.state.badge) {
      ctx.fillStyle = p.badgeText;
      ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(this.state.badge.toUpperCase(), cardX + 18, y, innerW);
      y += 20;
    }
    if (this.state.title) {
      ctx.fillStyle = p.titleText;
      ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(this.state.title, cardX + 18, y, innerW);
      y += 24;
    }
    if (msgLines.length > 0) {
      ctx.fillStyle = p.messageText;
      ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (const line of msgLines) {
        ctx.fillText(line, cardX + 18, y, innerW);
        y += 18;
      }
      y += 10;
    }

    for (const action of actions) {
      this.drawPillButton(ctx, action, cardX + 18, y, innerW, 38, 10, p);
      y += 46;
    }
  }

  private drawActionSheet(ctx: CanvasRenderingContext2D, w: number, h: number, p: ThemePalette): void {
    const sheetW = Math.min(390, w - 24);
    const sheetX = (w - sheetW) / 2;
    const cancelActions = this.state.actions.filter((a) => a.role === 'cancel');
    const mainActions = this.state.actions.filter((a) => a.role !== 'cancel');

    const cancelH = cancelActions.length > 0 ? 48 : 0;
    const gapH = cancelActions.length > 0 ? 10 : 0;
    const rowH = 44;
    const headerH = 58 + (this.state.badge ? 16 : 0);
    const mainH = Math.min(h - cancelH - gapH - 20, headerH + mainActions.length * rowH);
    const totalH = mainH + gapH + cancelH;
    const mainY = Math.max(10, h - totalH - 12);

    this.drawCardShell(ctx, sheetX, mainY, sheetW, mainH, 20, p);

    // Drag handle pill
    ctx.fillStyle = p.divider;
    traceRoundedRect(ctx, sheetX + sheetW / 2 - 20, mainY + 8, 40, 4, 2);
    ctx.fill();

    let y = mainY + 18;
    if (this.state.badge) {
      ctx.fillStyle = p.badgeText;
      ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.state.badge.toUpperCase(), sheetX + sheetW / 2, y, sheetW - 32);
      y += 16;
    }
    if (this.state.title) {
      ctx.fillStyle = p.titleText;
      ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.state.title, sheetX + sheetW / 2, y, sheetW - 32);
      y += 18;
    }
    if (this.state.message) {
      ctx.fillStyle = p.messageText;
      ctx.font = '400 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.state.message, sheetX + sheetW / 2, y, sheetW - 32);
    }

    let rowY = mainY + headerH;
    for (const action of mainActions) {
      ctx.strokeStyle = p.divider;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sheetX, rowY);
      ctx.lineTo(sheetX + sheetW, rowY);
      ctx.stroke();

      const active = this.pressedActionId === action.id || this.hoveredActionId === action.id;
      if (active) {
        ctx.fillStyle = p.menuHoverBg;
        ctx.fillRect(sheetX + 1, rowY + 1, sheetW - 2, rowH - 2);
      }

      ctx.fillStyle = action.role === 'destructive' ? '#f87171' : p.badgeText;
      ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(action.title, sheetX + sheetW / 2, rowY + rowH / 2, sheetW - 28);

      this.hitRegions.push({ action, x: sheetX, y: rowY, width: sheetW, height: rowH });
      rowY += rowH;
    }

    if (cancelActions.length > 0) {
      const cancelAction = cancelActions[0];
      const cancelY = mainY + mainH + gapH;
      this.drawCardShell(ctx, sheetX, cancelY, sheetW, cancelH, 16, p);
      const active = this.pressedActionId === cancelAction.id || this.hoveredActionId === cancelAction.id;
      if (active) {
        ctx.fillStyle = p.menuHoverBg;
        traceRoundedRect(ctx, sheetX + 1, cancelY + 1, sheetW - 2, cancelH - 2, 15);
        ctx.fill();
      }
      ctx.fillStyle = p.titleText;
      ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cancelAction.title, sheetX + sheetW / 2, cancelY + cancelH / 2, sheetW - 28);
      this.hitRegions.push({ action: cancelAction, x: sheetX, y: cancelY, width: sheetW, height: cancelH });
    }
  }

  private drawContextMenu(ctx: CanvasRenderingContext2D, w: number, h: number, p: ThemePalette): void {
    const menuW = Math.min(280, w - 32);
    const rowH = 42;
    const headerH = this.state.title ? 38 : 0;
    const menuH = Math.min(h - 24, headerH + this.state.actions.length * rowH + 8);
    const menuX = (w - menuW) / 2;
    const menuY = (h - menuH) / 2;

    this.drawCardShell(ctx, menuX, menuY, menuW, menuH, 16, p);

    let y = menuY + 4;
    if (this.state.title) {
      ctx.fillStyle = p.messageText;
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.state.title, menuX + 16, y + 17, menuW - 32);
      y += 34;
    }

    for (let i = 0; i < this.state.actions.length; i += 1) {
      const action = this.state.actions[i];
      if (i > 0 || this.state.title) {
        ctx.strokeStyle = p.divider;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(menuX + 12, y);
        ctx.lineTo(menuX + menuW - 12, y);
        ctx.stroke();
      }

      const active = this.pressedActionId === action.id || this.hoveredActionId === action.id;
      if (active) {
        ctx.fillStyle = p.menuHoverBg;
        traceRoundedRect(ctx, menuX + 6, y + 3, menuW - 12, rowH - 6, 10);
        ctx.fill();
      }

      ctx.fillStyle =
        action.role === 'destructive' ? '#f87171' : action.role === 'cancel' ? p.messageText : p.titleText;
      ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(action.title, menuX + 16, y + rowH / 2, menuW - 50);

      // Right chevron/symbol indicator
      ctx.fillStyle = action.role === 'destructive' ? '#f87171' : p.messageText;
      ctx.textAlign = 'right';
      ctx.fillText(action.role === 'destructive' ? '!' : '›', menuX + menuW - 16, y + rowH / 2);

      this.hitRegions.push({ action, x: menuX, y, width: menuW, height: rowH });
      y += rowH;
    }
  }

  private drawAlert(ctx: CanvasRenderingContext2D, w: number, h: number, p: ThemePalette): void {
    const alertW = Math.min(310, w - 32);
    const innerW = alertW - 36;
    const actions = this.state.actions;
    const sideBySide = actions.length === 2;

    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const msgLines = wrapLines(ctx, this.state.message, innerW, 4);
    const bodyH = 26 + (this.state.badge ? 22 : 0) + (this.state.title ? 24 : 0) + msgLines.length * 18 + 16;
    const footerH = sideBySide ? 46 : actions.length * 44;
    const alertH = Math.min(h - 24, bodyH + footerH);
    const alertX = (w - alertW) / 2;
    const alertY = (h - alertH) / 2;

    this.drawCardShell(ctx, alertX, alertY, alertW, alertH, 18, p);

    let y = alertY + 18;
    if (this.state.badge) {
      ctx.fillStyle = p.badgeText;
      ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.state.badge.toUpperCase(), alertX + alertW / 2, y, innerW);
      y += 20;
    }
    if (this.state.title) {
      ctx.fillStyle = p.titleText;
      ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(this.state.title, alertX + alertW / 2, y, innerW);
      y += 24;
    }
    if (msgLines.length > 0) {
      ctx.fillStyle = p.messageText;
      ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const line of msgLines) {
        ctx.fillText(line, alertX + alertW / 2, y, innerW);
        y += 18;
      }
    }

    const footerY = alertY + alertH - footerH;
    ctx.strokeStyle = p.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(alertX, footerY);
    ctx.lineTo(alertX + alertW, footerY);
    ctx.stroke();

    if (sideBySide) {
      const halfW = alertW / 2;
      ctx.beginPath();
      ctx.moveTo(alertX + halfW, footerY);
      ctx.lineTo(alertX + halfW, alertY + alertH);
      ctx.stroke();

      for (let i = 0; i < 2; i += 1) {
        const action = actions[i];
        const bx = alertX + i * halfW;
        const active = this.pressedActionId === action.id || this.hoveredActionId === action.id;
        if (active) {
          ctx.fillStyle = p.menuHoverBg;
          ctx.fillRect(bx + 1, footerY + 1, halfW - 2, footerH - 2);
        }
        ctx.fillStyle =
          action.role === 'destructive' ? '#f87171' : action.role === 'cancel' ? p.messageText : p.badgeText;
        ctx.font =
          action.role === 'cancel'
            ? '500 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
            : '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(action.title, bx + halfW / 2, footerY + footerH / 2, halfW - 14);
        this.hitRegions.push({ action, x: bx, y: footerY, width: halfW, height: footerH });
      }
    } else {
      let rowY = footerY;
      for (let i = 0; i < actions.length; i += 1) {
        const action = actions[i];
        if (i > 0) {
          ctx.strokeStyle = p.divider;
          ctx.beginPath();
          ctx.moveTo(alertX, rowY);
          ctx.lineTo(alertX + alertW, rowY);
          ctx.stroke();
        }
        const active = this.pressedActionId === action.id || this.hoveredActionId === action.id;
        if (active) {
          ctx.fillStyle = p.menuHoverBg;
          ctx.fillRect(alertX + 1, rowY + 1, alertW - 2, 42);
        }
        ctx.fillStyle =
          action.role === 'destructive' ? '#f87171' : action.role === 'cancel' ? p.messageText : p.badgeText;
        ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(action.title, alertX + alertW / 2, rowY + 22, alertW - 24);
        this.hitRegions.push({ action, x: alertX, y: rowY, width: alertW, height: 44 });
        rowY += 44;
      }
    }
  }

  private drawCardShell(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    p: ThemePalette,
  ): void {
    ctx.save();
    ctx.shadowColor = p.shadow;
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    traceRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = p.cardBg;
    ctx.fill();
    ctx.restore();

    // Subtle top specular highlight for glass feel
    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, radius);
    ctx.clip();
    const grad = ctx.createLinearGradient(x, y, x, y + h * 0.45);
    grad.addColorStop(0, p.cardHighlight);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h * 0.45);
    ctx.restore();

    traceRoundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
    ctx.strokeStyle = p.cardBorder;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  private drawBadge(ctx: CanvasRenderingContext2D, centerX: number, y: number, text: string, p: ThemePalette): number {
    const label = text.toUpperCase();
    ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const textW = ctx.measureText(label).width;
    const pillW = textW + 18;
    const pillH = 20;

    traceRoundedRect(ctx, centerX - pillW / 2, y, pillW, pillH, 10);
    ctx.fillStyle = p.badgeBg;
    ctx.fill();

    ctx.fillStyle = p.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, centerX, y + pillH / 2);
    return y + pillH + 10;
  }

  private drawPillButton(
    ctx: CanvasRenderingContext2D,
    action: NativePopupAction,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    p: ThemePalette,
  ): void {
    const active = this.pressedActionId === action.id;
    const hovered = this.hoveredActionId === action.id;
    let bg = active ? p.defaultBtnBgActive : p.defaultBtnBg;
    let fg = p.defaultBtnText;

    if (action.role === 'destructive') {
      bg = active ? p.destructiveBtnBgActive : p.destructiveBtnBg;
      fg = p.destructiveBtnText;
    } else if (action.role === 'cancel') {
      bg = active ? p.cancelBtnBgActive : p.cancelBtnBg;
      fg = p.cancelBtnText;
    }

    traceRoundedRect(ctx, x, y, width, height, radius);
    ctx.fillStyle = bg;
    ctx.fill();

    if (hovered && !active) {
      traceRoundedRect(ctx, x, y, width, height, radius);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
    }

    ctx.fillStyle = fg;
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(action.title, x + width / 2, y + height / 2, width - 20);

    this.hitRegions.push({ action, x, y, width, height });
  }

  private findHitAction(e: PointerEvent): NativePopupAction | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const region of this.hitRegions) {
      if (x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height) {
        return region.action;
      }
    }
    return null;
  }

  private attachPointerListeners(): void {
    const onDown = (e: PointerEvent): void => {
      const hit = this.findHitAction(e);
      this.pressedActionId = hit ? hit.id : null;
      this.render();
    };

    const onMove = (e: PointerEvent): void => {
      const hit = this.findHitAction(e);
      const nextHover = hit ? hit.id : null;
      if (nextHover !== this.hoveredActionId) {
        this.hoveredActionId = nextHover;
        this.canvas.style.cursor = nextHover ? 'pointer' : 'default';
        this.render();
      }
    };

    const onUp = (e: PointerEvent): void => {
      const hit = this.findHitAction(e);
      const wasPressed = this.pressedActionId;
      this.pressedActionId = null;
      this.render();
      if (hit?.id === wasPressed) {
        const event: PopupActionEvent = {
          surfaceId: this.surfaceId,
          actionId: hit.id,
          title: hit.title,
        };
        this.onAction?.(event);
        emitWebPopupAction(event);
      }
    };

    const onCancel = (): void => {
      if (this.pressedActionId !== null || this.hoveredActionId !== null) {
        this.pressedActionId = null;
        this.hoveredActionId = null;
        this.canvas.style.cursor = 'default';
        this.render();
      }
    };

    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onCancel);
    this.canvas.addEventListener('pointerleave', onCancel);

    this.cleanupListeners = () => {
      this.canvas.removeEventListener('pointerdown', onDown);
      this.canvas.removeEventListener('pointermove', onMove);
      this.canvas.removeEventListener('pointerup', onUp);
      this.canvas.removeEventListener('pointercancel', onCancel);
      this.canvas.removeEventListener('pointerleave', onCancel);
    };
  }
}
