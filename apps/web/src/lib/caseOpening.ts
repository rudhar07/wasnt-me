'use client';

import { useSyncExternalStore } from 'react';

/**
 * The "case opens" countdown that plays as a game starts: a case folder slaps onto the desk,
 * 3 · 2 · 1 is stamped on it and it flips open onto the board. This file decides when it plays
 * and tells the hand to hold its deal until it's done.
 */

/** The whole countdown. The first turn has a 15s grace on the server, so this costs nobody time. */
export const CASE_OPEN_MS = 2000;

/**
 * Play it only for a game this tab watched start: it was on the lobby, then the game began. Not
 * on a reload or reconnect mid-game, not for someone arriving at a table already playing (they
 * never saw the lobby), not twice for the same game, and not with fewer animations on.
 */
export function shouldOpenCase({
  fromLobby,
  gameId,
  opened,
  fewer,
}: {
  fromLobby: boolean;
  gameId: string | null;
  opened: boolean;
  fewer: boolean;
}): boolean {
  return fromLobby && !!gameId && !opened && !fewer;
}

// Once per game per tab: sessionStorage covers a reload, the Set covers browsers where it throws.
const openedGames = new Set<string>();
const openedKey = (gameId: string) => `opened:${gameId}`;

export function alreadyOpened(gameId: string): boolean {
  if (openedGames.has(gameId)) return true;
  try {
    return window.sessionStorage.getItem(openedKey(gameId)) === '1';
  } catch {
    return false;
  }
}

export function markOpened(gameId: string): void {
  openedGames.add(gameId);
  try {
    window.sessionStorage.setItem(openedKey(gameId), '1');
  } catch {
    // The in-memory Set still holds it for this page.
  }
}

// Which game's countdown is on screen right now, if any.
let opening: string | null = null;
const listeners = new Set<() => void>();

export function beginCaseOpening(gameId: string): void {
  opening = gameId;
  listeners.forEach((l) => l());
}

export function endCaseOpening(gameId: string): void {
  if (opening !== gameId) return;
  opening = null;
  listeners.forEach((l) => l());
}

export function caseOpeningNow(): string | null {
  return opening;
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** True while this game's countdown covers the table: the hand holds its deal until it lifts. */
export function useCaseOpening(gameId: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => opening === gameId,
    () => false,
  );
}
