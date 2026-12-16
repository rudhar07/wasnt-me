'use client';

// Text size, remembered per browser. The sizes themselves are CSS ("Text size" in globals.css):
// this marks <html data-text="large"> (or "larger") and nothing at all for Normal.
import { storedPref } from '@/lib/storedPref';

export type TextSize = 'normal' | 'large' | 'larger';

const textSizePref = storedPref<TextSize>({
  // The same key is read by the script in layout.tsx's <head>, before the first paint.
  key: 'wm:text',
  fallback: 'normal',
  parse: (raw) => (raw === 'large' || raw === 'larger' ? raw : 'normal'),
  format: (size) => size,
  onChange: (size) => {
    const root = document.documentElement;
    if (size === 'normal') delete root.dataset.text;
    else root.dataset.text = size;
  },
});

export const useTextSize = textSizePref.use;
