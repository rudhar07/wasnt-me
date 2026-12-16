import { ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import { readJson, removeStorage, writeJson } from './storage';

/** The last room you left with Leave, and when. Written by useRoom, which also reads it to tell your other tabs. */
export const LEFT_KEY = 'wm:left';
/**
 * The room you're in, and when you were last seen in it. Cleared when you leave with Leave, are
 * removed, or the room is gone: still here on the start page, it means you swiped back, closed
 * the tab or followed a link out, and the room is holding your seat.
 */
const IN_KEY = 'wm:in';

/** A room with nobody doing anything closes after 30 minutes (ROOM_TTL_MS on the server). */
const ROOM_OPEN_MS = 30 * 60_000;
/** Someone who drops off keeps their seat this long (RECONNECT_GRACE_MS on the server). */
const SEAT_HELD_MS = 5 * 60_000;

export interface LastRoom {
  code: string;
  /** When you left, or were last in it. */
  at: number;
  /** `left`: you pressed Leave. `held`: you slipped out, and your seat is still yours. `lapsed`: you slipped out too long ago for that. */
  how: 'left' | 'held' | 'lapsed';
}

export function noteInRoom(code: string, now = Date.now()): void {
  writeJson(IN_KEY, { code, at: now });
}

/** You're no longer in this room. (Another tab may be in a different one: that note stays.) */
export function clearInRoom(code: string): void {
  if (readJson<{ code?: unknown }>(IN_KEY)?.code === code) removeStorage(IN_KEY);
}

function recent(key: string, now: number): { code: string; at: number } | null {
  const mark = readJson<{ code?: unknown; at?: unknown }>(key);
  if (!mark || typeof mark.code !== 'string' || !ROOM_CODE_RE.test(mark.code) || typeof mark.at !== 'number') return null;
  return now >= mark.at && now - mark.at < ROOM_OPEN_MS ? { code: mark.code, at: mark.at } : null;
}

/** The room to offer a way back to, while it may still be open: the one you were in most recently. */
export function lastRoom(now = Date.now()): LastRoom | null {
  const left = recent(LEFT_KEY, now);
  const inside = recent(IN_KEY, now);
  if (inside && (!left || inside.at >= left.at)) return { ...inside, how: now - inside.at < SEAT_HELD_MS ? 'held' : 'lapsed' };
  return left && { ...left, how: 'left' };
}
