'use client';

import { ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import { useEffect, useState } from 'react';
import { loadProfile } from '@/lib/identity';
import { readJson } from '@/lib/storage';

/**
 * The mark useRoom writes when you leave a room (see LEFT_KEY in lib/useRoom.ts), and clears
 * once you rejoin it by choice.
 */
const LEFT_KEY = 'wm:left';
/** A room with nobody doing anything closes after 30 minutes (ROOM_TTL_MS on the server). */
const ROOM_OPEN_MS = 30 * 60_000;

export interface Returning {
  name: string;
  /** The room you left, while it may still be open. */
  room: { code: string; leftAt: number } | null;
}

/**
 * A player who has been here before: their saved name and, if they left a room in the last
 * half hour, that room. Read after the page is live (it's from this browser's storage, which the
 * server-rendered page can't see), so the first paint is the same for everyone.
 */
export function useReturning(): Returning | null {
  const [returning, setReturning] = useState<Returning | null>(null);
  useEffect(() => {
    const profile = loadProfile();
    if (!profile) return;
    const left = readJson<{ code?: unknown; at?: unknown }>(LEFT_KEY);
    const recent =
      left && typeof left.code === 'string' && ROOM_CODE_RE.test(left.code) && typeof left.at === 'number' && Date.now() - left.at < ROOM_OPEN_MS && Date.now() >= left.at
        ? { code: left.code, leftAt: left.at }
        : null;
    setReturning({ name: profile.name, room: recent });
  }, []);
  return returning;
}

/** "just now", "6 min ago". */
export function agoText(at: number, now = Date.now()): string {
  const min = Math.floor((now - at) / 60_000);
  return min < 1 ? 'just now' : `${min} min ago`;
}
