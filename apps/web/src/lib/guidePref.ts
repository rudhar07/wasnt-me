'use client';

// Guided notebook on or off, for this browser: a game set to Guided starts with it on, and a
// player who'd rather work it out themselves switches it off (it stays off for later games too).
import { storedPref } from './storedPref';

export const guidePref = storedPref<boolean>({
  key: 'wm:guide',
  fallback: true,
  parse: (raw) => raw !== 'off',
  format: (on) => (on ? 'on' : 'off'),
});
