'use client';

import type { ClientMessage, RoomView } from '@wasnt-me/server/protocol';
import { useEffect, useRef, useState } from 'react';

/** Set by the landing page when a player picks "Play vs bots". */
export const SOLO_KEY = 'wm:solo';

function readSolo(): boolean {
  try {
    return sessionStorage.getItem(SOLO_KEY) === '1';
  } catch {
    return false;
  }
}

function clearSolo(): void {
  try {
    sessionStorage.removeItem(SOLO_KEY);
  } catch {
    // Storage blocked: nothing to clear.
  }
}

/**
 * Came here to play against bots? Once the room says you're the host and you're on your own,
 * add two sharp bots so you can start straight away. Runs at most once: the flag is cleared
 * before anything is sent, and a ref guards against React running the effect twice.
 * Returns true once the bots have been asked for.
 */
export function useSoloBots(room: RoomView, send: (m: ClientMessage) => void): boolean {
  const done = useRef(false);
  const [added, setAdded] = useState(false);
  const known = !!room.you;
  const isHost = !!room.you?.isHost;
  const alone = room.members.length === 1;
  useEffect(() => {
    // Wait for a snapshot that includes me before deciding anything.
    if (done.current || !known || !readSolo()) return;
    done.current = true;
    clearSolo();
    // Someone else's room, or friends already here: the flag is stale, just drop it.
    if (!isHost || !alone) return;
    send({ type: 'addBot', level: 'sharp' });
    send({ type: 'addBot', level: 'sharp' });
    setAdded(true);
  }, [known, isHost, alone, send]);
  return added;
}
