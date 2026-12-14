'use client';

// "Fewer animations": an in-app override on top of the phone's own reduced-motion setting.
import { hasReducedMotionListener, initPrefersReducedMotion, prefersReducedMotion } from 'motion/react';
import { useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from './storage';

/** "system" follows the phone; "fewer" always cuts motion down. */
export type MotionPref = 'system' | 'fewer';

export const MOTION_PREF_KEY = 'wm:motion';

function parse(raw: string | null): MotionPref {
  return raw === 'fewer' ? 'fewer' : 'system';
}

// The stored setting, read once and then kept here: every animated thing on the game screen asks
// for it on every render (hundreds of cards), and each read went out to localStorage. Forgotten
// whenever it changes, here or in another tab.
let cached: MotionPref | null = null;

export function readMotionPref(): MotionPref {
  if (typeof window === 'undefined') return 'system';
  if (cached === null) cached = parse(readStorage(MOTION_PREF_KEY));
  return cached;
}

// Everyone using the hook in this tab hears about a change straight away.
const listeners = new Set<() => void>();

export function writeMotionPref(pref: MotionPref): void {
  writeStorage(MOTION_PREF_KEY, pref);
  cached = pref;
  listeners.forEach((l) => l());
}

// One window listener for every subscriber (there are hundreds on the game screen, one per card).
// Always on, so the cached setting never goes stale while nothing on screen is listening.
function onStorage(e: StorageEvent) {
  // Another tab flipped it: follow along here too.
  if (e.key !== MOTION_PREF_KEY && e.key !== null) return;
  cached = null;
  listeners.forEach((l) => l());
}
if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** Mark <html> so CSS can cut its own animations too: data-motion="reduced" when fewer is on. */
export function applyMotionPref(pref: MotionPref): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (pref === 'fewer') root.dataset.motion = 'reduced';
  else delete root.dataset.motion;
}

// The same query object for every read and for the one change listener: matchMedia() builds a
// new one each call, and this is read on every render of every animated thing on screen.
let osQuery: MediaQueryList | null | undefined;

function getOsQuery(): MediaQueryList | null {
  if (osQuery === undefined) {
    try {
      osQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
    } catch {
      osQuery = null;
    }
  }
  return osQuery;
}

function osPrefersLess(): boolean {
  return !!getOsQuery()?.matches;
}

/**
 * motion's useReducedMotion() only reads the phone setting (and ignores MotionConfig), from a
 * shared flag. Point that flag at our setting so components that mount from now on follow it.
 */
export function syncMotionLibrary(pref: MotionPref): void {
  if (typeof window === 'undefined') return;
  if (!hasReducedMotionListener.current) initPrefersReducedMotion();
  prefersReducedMotion.current = pref === 'fewer' || osPrefersLess();
}

// Before anything renders, so the very first useReducedMotion() calls already see it.
syncMotionLibrary(readMotionPref());

const osListeners = new Set<() => void>();
const onOsChange = () => osListeners.forEach((l) => l());

function subscribeOs(onChange: () => void): () => void {
  const query = getOsQuery();
  if (!osListeners.size) query?.addEventListener('change', onOsChange);
  osListeners.add(onChange);
  return () => {
    osListeners.delete(onChange);
    if (!osListeners.size) query?.removeEventListener('change', onOsChange);
  };
}

/** Outside React: true when "Fewer animations" is on or the phone asks for reduced motion. */
export function prefersFewerAnimations(): boolean {
  if (typeof window === 'undefined') return false;
  return readMotionPref() === 'fewer' || osPrefersLess();
}

/**
 * Should this component hold back on movement? True when the player picked "Fewer animations"
 * or the phone asks for reduced motion. Unlike motion's useReducedMotion, it updates live.
 */
export function useFewerAnimations(): boolean {
  const [pref] = useMotionPref();
  const os = useSyncExternalStore(subscribeOs, osPrefersLess, () => false);
  return pref === 'fewer' || os;
}

/** The animations setting, remembered per browser. "system" until the player picks. */
export function useMotionPref(): [MotionPref, (next: MotionPref) => void] {
  const pref = useSyncExternalStore(subscribe, readMotionPref, () => 'system' as const);
  return [pref, writeMotionPref];
}
