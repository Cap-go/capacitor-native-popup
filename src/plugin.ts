import { registerPlugin } from '@capacitor/core';

import type { NativePopupPlugin } from './definitions';

export const NativePopup = registerPlugin<NativePopupPlugin>('NativePopup', {
  web: () => import('./web').then((m) => new m.NativePopupWeb()),
});
