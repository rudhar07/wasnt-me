'use client';

// "Fewer animations": an in-app override on top of the phone's own reduced-motion setting.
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

export function writeMotionPref(pref: MotionPref): void {
  writeStorage(MOTION_PREF_KEY, pref);
}
