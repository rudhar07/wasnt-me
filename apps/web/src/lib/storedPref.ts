'use client';

// One small setting kept in this browser (volume, vibration, text size…): read once and cached,
// shared by every copy of the hook on the page, and followed across open tabs.
import { useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from './storage';

export interface StoredPref<T extends string | number | boolean> {
  read: () => T;
  write: (next: T) => void;
  /** The live value and its setter. The server render (and hydration) uses the fallback. */
  use: () => [T, (next: T) => void];
}

export function storedPref<T extends string | number | boolean>({
  key,
  fallback,
  parse,
  format,
  onChange,
}: {
  key: string;
  fallback: T;
  parse: (raw: string | null) => T;
  format: (value: T) => string;
  /** Runs whenever the value changes, here or in another tab: where it takes effect outside React. */
  onChange?: (value: T) => void;
}): StoredPref<T> {
  let cached: T | null = null;
  const listeners = new Set<() => void>();
  const read = (): T => {
    if (typeof window === 'undefined') return fallback;
    if (cached === null) cached = parse(readStorage(key));
    return cached;
  };
  const changed = () => {
    onChange?.(read());
    listeners.forEach((l) => l());
  };
  const write = (next: T) => {
    writeStorage(key, format(next));
    cached = next;
    changed();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== key && e.key !== null) return;
      cached = null;
      changed();
    });
  }
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  };
  return { read, write, use: () => [useSyncExternalStore(subscribe, read, () => fallback), write] };
}
