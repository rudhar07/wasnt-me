'use client';

// Keyboard shortcuts on/off. The game screen's key handler reads "wm:keys" itself ('0' is off,
// anything else on) and listens for the window event of the same name to follow a change live.
import { storedPref } from '@/lib/storedPref';

const KEY = 'wm:keys';

const keysPref = storedPref<boolean>({
  key: KEY,
  fallback: true,
  parse: (raw) => raw !== '0',
  format: (on) => (on ? '1' : '0'),
  onChange: () => window.dispatchEvent(new Event(KEY)),
});

export const useKeysSetting = keysPref.use;
