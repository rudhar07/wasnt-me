'use client';

import { REACTIONS, type ReactionId } from '@wasnt-me/server/protocol';
import { useSyncExternalStore } from 'react';

/** What each reaction says on its note (and to a screen reader), in the order the picker lays them out. */
export const REACTION_WORDS: Record<ReactionId, string> = {
  suspicious: 'Suspicious',
  wasntMe: 'Wasn’t me!',
  slowClap: 'Slow clap',
  gasp: 'Arre!',
  hmm: 'Hmm…',
  calledIt: 'Called it',
};
export const REACTION_ORDER: readonly ReactionId[] = REACTIONS;

/** How long a note stays on someone's mugshot. */
export const REACTION_SHOW_MS = 2_500;

/**
 * Mirrors the room server's allowance (REACT_BURST, REACT_REFILL_MS in apps/server/src/room.ts), so
 * a page doesn't send what the server would only drop.
 */
export const REACT_BURST = 3;
export const REACT_REFILL_MS = 1_500;

export interface Bucket {
  tokens: number;
  at: number;
}

/** Spend one reaction from the allowance if there's one to spend (refilling for the time since). */
export function takeReactToken(b: Bucket, now: number): boolean {
  b.tokens = Math.min(REACT_BURST, b.tokens + Math.max(0, now - b.at) / REACT_REFILL_MS);
  b.at = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}

/**
 * This page's one allowance, shared by every react button (top bar, report, lobby) and kept across
 * their remounts, as the server keeps one per player. With one per button, a button that had just
 * appeared (the report closed onto the top bar, say) thought it had a full burst to spend, and
 * its taps went out only to be dropped, the slip closing as if they'd landed.
 */
export const pageBucket: Bucket = { tokens: REACT_BURST, at: 0 };

export interface ShownReaction {
  /** New for every reaction, so the same one sent twice still shows again. */
  key: number;
  from: string;
  reaction: ReactionId;
}

// Reactions are passed straight through the room (never part of a view), so they live here
// rather than in the room snapshot: useRoom drops them in, the strip and the announcer read them.
let seq = 0;
let latest = new Map<string, ShownReaction>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** A reaction from the room: shown on `from`'s mugshot (replacing their last one) for REACTION_SHOW_MS. */
export function receiveReaction(from: string, reaction: ReactionId): void {
  const shown = { key: ++seq, from, reaction };
  latest = new Map(latest).set(from, shown);
  emit();
  setTimeout(() => {
    if (latest.get(from) !== shown) return;
    latest = new Map(latest);
    latest.delete(from);
    emit();
  }, REACTION_SHOW_MS);
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const none = () => undefined;

/** The reaction showing on one player's mugshot right now, if any. Only that chip re-renders. */
export function useReactionOf(player: string): ShownReaction | undefined {
  return useSyncExternalStore(subscribe, () => latest.get(player), none);
}

const noneAll = () => EMPTY;
const EMPTY = new Map<string, ShownReaction>();

/** Every reaction showing right now, by player. */
export function useShownReactions(): ReadonlyMap<string, ShownReaction> {
  return useSyncExternalStore(subscribe, () => latest, noneAll);
}

/** The reaction showing on a player right now (outside React). */
export function peekReaction(player: string): ShownReaction | undefined {
  return latest.get(player);
}

/** For tests: forget everything shown. */
export function resetReactions(): void {
  latest = new Map();
  emit();
}

