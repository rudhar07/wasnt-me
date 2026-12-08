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
  // Another tab flipped it: follow along here too.
  const onStorage = (e: StorageEvent) => {
    if (e.key === MOTION_PREF_KEY || e.key === null) onChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

/** Mark <html> so CSS can cut its own animations too: data-motion="reduced" when fewer is on. */
export function applyMotionPref(pref: MotionPref): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (pref === 'fewer') root.dataset.motion = 'reduced';
  else delete root.dataset.motion;
}

/** The animations setting, remembered per browser. "system" until the player picks. */
export function useMotionPref(): [MotionPref, (next: MotionPref) => void] {
  const pref = useSyncExternalStore(subscribe, readMotionPref, () => 'system' as const);
  return [pref, writeMotionPref];
}
