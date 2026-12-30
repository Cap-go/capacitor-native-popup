import type { NativePopupConfig, PopupActionEvent, UpdatePopupOptions } from './definitions';

export interface WebPopupSurfaceHandle {
  applyUpdate(options: Omit<UpdatePopupOptions, 'surfaceId'>): void;
}

let defaultConfig: NativePopupConfig = {
  style: 'glass-card',
  title: 'Native Popup',
  message: 'Rendered with stacked alpha transparency and interactive hit-tested actions.',
  badge: 'NATIVE POPUP',
  theme: 'dark',
  actions: [
    { id: 'confirm', title: 'Confirm', role: 'default' },
    { id: 'cancel', title: 'Cancel', role: 'cancel' },
  ],
};

const activeSurfaces = new Map<string, WebPopupSurfaceHandle>();
let actionEmitter: ((event: PopupActionEvent) => void) | null = null;

export function getDefaultPopupConfig(): NativePopupConfig {
  return {
    ...defaultConfig,
    actions: defaultConfig.actions ? defaultConfig.actions.map((a) => ({ ...a })) : undefined,
  };
}

export function mergeDefaultPopupConfig(config: NativePopupConfig): void {
  defaultConfig = {
    ...defaultConfig,
    ...config,
    actions: config.actions ? config.actions.map((a) => ({ ...a })) : defaultConfig.actions,
  };
}

export function registerWebPopupSurface(surfaceId: string, handle: WebPopupSurfaceHandle): void {
  activeSurfaces.set(surfaceId, handle);
}

export function unregisterWebPopupSurface(surfaceId: string): void {
  activeSurfaces.delete(surfaceId);
}

export function getWebPopupSurface(surfaceId: string): WebPopupSurfaceHandle | undefined {
  return activeSurfaces.get(surfaceId);
}

export function setWebPopupActionEmitter(emitter: (event: PopupActionEvent) => void): void {
  actionEmitter = emitter;
}

export function emitWebPopupAction(event: PopupActionEvent): void {
  actionEmitter?.(event);
}
