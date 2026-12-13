'use client';

import type { ClientMessage, RoomView } from '@wasnt-me/server/protocol';
import { useEffect, useRef } from 'react';

/** Set by the landing page when a player picks "Play vs bots". */
export const SOLO_KEY = 'wm:solo';
/** The room whose bots were added for a solo game: its lobby stays a solo one for this tab. */
const SOLO_ROOM_KEY = 'wm:solo-room';

// The landing page hands over to the room with a client-side navigation, so this copy survives
// the trip even when sessionStorage is blocked (private mode, storage turned off).
let memoryFlag: string | null = null;
let memoryRoom: string | null = null;

function rememberSoloRoom(code: string): void {
  memoryRoom = code;
  try {
    sessionStorage.setItem(SOLO_ROOM_KEY, code);
  } catch {
    // Storage blocked: the copy in memory lasts as long as the page.
  }
}

/** Is this the room "Play vs bots" made (bots on their way, or already added)? */
export function isSoloRoom(code: string): boolean {
  if (readSolo() === code) return true;
  try {
    return (sessionStorage.getItem(SOLO_ROOM_KEY) ?? memoryRoom) === code;
  } catch {
    return memoryRoom === code;
  }
}

/** Remember the code of the room made for a solo game (or forget it, with null). */
export function setSoloFlag(code: string | null): void {
  memoryFlag = code;
  try {
    if (code) sessionStorage.setItem(SOLO_KEY, code);
    else sessionStorage.removeItem(SOLO_KEY);
  } catch {
    // Storage blocked: the copy in memory still carries it to the room.
  }
}

/** The code of the room "Play vs bots" made, if any. */
function readSolo(): string | null {
  try {
    return sessionStorage.getItem(SOLO_KEY) ?? memoryFlag;
  } catch {
    return memoryFlag;
  }
}

function clearSolo(): void {
  setSoloFlag(null);
}

/**
 * Came here to play against bots? Once the room the flag was set for says you're the host and
 * you're on your own, add two easy bots and turn the timer off, so a first game is a gentle one
 * you can start straight away (the host can still change any of it). The flag is only cleared
 * once the requests went out: a dropped socket leaves it set, and the next room update tries
 * again. A ref guards against React running the effect twice.
 */
export function useSoloBots(room: RoomView, send: (m: ClientMessage) => boolean | void): void {
  const done = useRef(false);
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
    if (send({ type: 'addBot', level: 'easy' }) === false) return;
    done.current = true;
    rememberSoloRoom(room.code);
    clearSolo();
    send({ type: 'addBot', level: 'easy' });
    send({ type: 'updateSettings', settings: { turnSeconds: 0 } });
  }, [room, known, isHost, alone, send]);
}
