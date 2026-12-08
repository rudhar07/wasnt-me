'use client';

// "Fewer animations": an in-app override on top of the phone's own reduced-motion setting.
import { useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from './storage';

/** "system" follows the phone; "fewer" always cuts motion down. */
export type MotionPref = 'system' | 'fewer';

export const MOTION_PREF_KEY = 'wm:motion';

function parse(raw: string | null): MotionPref {
  return raw === 'fewer' ? 'fewer' : 'system';
}

export function readMotionPref(): MotionPref {
  if (typeof window === 'undefined') return 'system';
  return parse(readStorage(MOTION_PREF_KEY));
}

// Everyone using the hook in this tab hears about a change straight away.
const listeners = new Set<() => void>();

export function writeMotionPref(pref: MotionPref): void {
  writeStorage(MOTION_PREF_KEY, pref);
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** The animations setting, remembered per browser. "system" until the player picks. */
export function useMotionPref(): [MotionPref, (next: MotionPref) => void] {
  const pref = useSyncExternalStore(subscribe, readMotionPref, () => 'system' as const);
  return [pref, writeMotionPref];
}
