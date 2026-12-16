'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Where the notebook had got to: which game, over which connection, up to which log line. */
export interface Place {
  gameId: string;
  connection: number;
  seq: number;
}

/**
 * The cards shown to me since `was`, oldest first. None on the first look at a game, or in the
 * first view after a reconnect: those catch the page up on the past, they aren't news.
 */
export function newlyShown(was: Place | null, game: PlayerView, connection: number): string[] {
  const me = game.me?.id;
  if (!me || !was || was.gameId !== game.gameId || was.connection !== connection) return [];
  const cards: string[] = [];
  for (const { seq, event: e } of game.log) {
    if (seq > was.seq && e.type === 'disproved' && e.to === me && e.card) cards.push(e.card);
  }
  return cards;
}

/**
 * Cards whose notebook rows have something new to look at, waiting for the notebook to be in
 * sight: one just shown to me, or one I just crossed out on the board. It only says where to
 * look; what's marked there is the notebook's (and the player's) business, never this hook's.
 */
export function useNotebookFollow(game: PlayerView, connection: number) {
  const [waiting, setWaiting] = useState<readonly string[]>([]);
  const was = useRef<Place | null>(null);
  const point = useCallback((card: string) => setWaiting((w) => [...w.filter((c) => c !== card), card]), []);
  const seen = useCallback(() => setWaiting((w) => (w.length ? [] : w)), []);
  useEffect(() => {
    const prev = was.current;
    was.current = { gameId: game.gameId, connection, seq: game.log.at(-1)?.seq ?? 0 };
    if (prev && prev.gameId !== game.gameId) seen();
    newlyShown(prev, game, connection).forEach(point);
  }, [game, connection, point, seen]);
  return { waiting, point, seen };
}
