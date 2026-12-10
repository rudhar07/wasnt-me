'use client';

import type { ClientMessage, RoomView } from '@wasnt-me/server/protocol';
import { useEffect, useRef, useState } from 'react';

/** Set by the landing page when a player picks "Play vs bots". */
export const SOLO_KEY = 'wm:solo';

/** The code of the room "Play vs bots" made, if any. */
function readSolo(): string | null {
  try {
    return sessionStorage.getItem(SOLO_KEY);
  } catch {
    return null;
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
 * Came here to play against bots? Once the room the flag was set for says you're the host and
 * you're on your own, add two sharp bots so you can start straight away. The flag is only
 * cleared once both requests went out: a dropped socket leaves it set, and the next room
 * update tries again. A ref guards against React running the effect twice.
 * Returns true once the bots have been asked for.
 */
export function useSoloBots(room: RoomView, send: (m: ClientMessage) => boolean | void): boolean {
  const done = useRef(false);
  const [added, setAdded] = useState(false);
  const known = !!room.you;
  const isHost = !!room.you?.isHost;
  const alone = room.members.length === 1;
  useEffect(() => {
    // Wait for a snapshot that includes me before deciding anything.
    if (done.current || !known) return;
    const flag = readSolo();
    if (!flag) return;
    // Made for another room, someone else's room, or friends already here: just drop it.
    if (flag !== room.code || !isHost || !alone) {
      done.current = true;
      clearSolo();
      return;
    }
    if (send({ type: 'addBot', level: 'sharp' }) === false) return;
    done.current = true;
    clearSolo();
    send({ type: 'addBot', level: 'sharp' });
    setAdded(true);
  }, [room, known, isHost, alone, send]);
  return added;
}
