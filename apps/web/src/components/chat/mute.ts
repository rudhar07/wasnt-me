'use client';

// Players you've muted in a room: their chat lines and reactions are hidden for you (nobody else
// is told). Kept per room for this tab (sessionStorage), so a reload keeps them muted but the next
// room starts fresh. Kept outside React so useRoom can drop a muted player's reactions as they come.
import { useSyncExternalStore } from 'react';

/** Muted player ids in one room, with the name each had when muted (for the Unmute list). */
export type Muted = Readonly<Record<string, string>>;

const key = (code: string) => `wm:muted:${code}`;
const EMPTY: Muted = Object.freeze({});
/** Per room, as read or last written (also the fallback when sessionStorage is blocked). */
const cache = new Map<string, Muted>();
const listeners = new Set<() => void>();

function read(code: string): Muted {
  const have = cache.get(code);
  if (have) return have;
  let got: Muted = EMPTY;
  try {
    const raw = window.sessionStorage.getItem(key(code));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const clean: Record<string, string> = {};
      for (const [id, name] of Object.entries(parsed)) if (typeof name === 'string') clean[id] = name;
      got = clean;
    }
  } catch {
    // Blocked or garbled: nobody muted.
  }
  cache.set(code, got);
  return got;
}

function write(code: string, next: Muted): void {
  cache.set(code, next);
  try {
    if (Object.keys(next).length) window.sessionStorage.setItem(key(code), JSON.stringify(next));
    else window.sessionStorage.removeItem(key(code));
  } catch {
    // Kept in memory for this page only.
  }
  listeners.forEach((l) => l());
}

export function mutedIn(code: string): Muted {
  return typeof window === 'undefined' ? EMPTY : read(code);
}

export function isMuted(code: string, id: string): boolean {
  return Object.hasOwn(mutedIn(code), id);
}

export function mute(code: string, id: string, name: string): void {
  if (isMuted(code, id)) return;
  write(code, { ...mutedIn(code), [id]: name });
}

export function unmute(code: string, id: string): void {
  if (!isMuted(code, id)) return;
  const next = { ...mutedIn(code) };
  delete next[id];
  write(code, next);
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useMuted(code: string): Muted {
  return useSyncExternalStore(
    subscribe,
    () => mutedIn(code),
    () => EMPTY,
  );
}

/** For tests: forget every room's mutes held in memory. */
export function resetMuteCache(): void {
  cache.clear();
}
