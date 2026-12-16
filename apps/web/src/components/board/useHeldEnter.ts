'use client';

import { useEffect } from 'react';

/**
 * An Enter held a moment too long only ever presses what it was first pressed on. A button clicks
 * again on every repeat of the key, and here one press often swaps the button for the next one and
 * moves focus to it: Make theory became End turn under the same held key and gave the turn away.
 */
export function useHeldEnter() {
  useEffect(() => {
    let pressedOn: EventTarget | null = null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (!e.repeat) {
        pressedOn = e.target;
        return;
      }
      if (e.target === pressedOn) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}
