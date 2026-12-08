'use client';

import type { RoomView, ScoreEntry } from '@wasnt-me/server/protocol';
import { useEffect, useMemo, useState } from 'react';
import { loadSnap, saveSnap, snapOf, type BoardSnap } from './memory';

/** Points each player picked up in the game just finished, one number per reason (e.g. [3, 1]). */
export type Gains = Record<string, number[]>;

const sum = (xs: number[] | undefined) => (xs ?? []).reduce((a, b) => a + b, 0);

/** A first look with nothing remembered: take this game's points back off, so they can be added on again. */
function derive(board: ScoreEntry[], games: number, gains: Gains | undefined): BoardSnap {
  const snap = snapOf(board, games);
  for (const [id, row] of Object.entries(snap.rows)) row.points = Math.max(0, row.points - sum(gains?.[id]));
  return snap;
}

function same(a: BoardSnap, b: BoardSnap) {
  if (a.games !== b.games) return false;
  const ids = Object.keys(b.rows);
  if (ids.length !== Object.keys(a.rows).length) return false;
  return ids.every((id) => {
    const x = a.rows[id];
    const y = b.rows[id];
    return !!x && !!y && x.points === y.points && x.wins === y.wins && x.rank === y.rank;
  });
}

/**
 * Keeps the scoreboard on what this tab last showed until `start`, then moves it to the room's
 * current totals in one step (so everything that changed can animate together), and remembers that.
 */
export function useTally(room: RoomView, { start = true, gains }: { start?: boolean; gains?: Gains } = {}) {
  const { code, scoreboard, gamesPlayed } = room;
  const [remembered] = useState(() => loadSnap(code));
  const [shown, setShown] = useState<BoardSnap>(() => remembered ?? derive(scoreboard, gamesPlayed, gains));
  const current = useMemo(() => snapOf(scoreboard, gamesPlayed), [scoreboard, gamesPlayed]);

  useEffect(() => {
    if (!start) return;
    saveSnap(code, current);
    if (!same(shown, current)) setShown(current);
  }, [start, code, current, shown]);

  /** A row's numbers as currently shown (a row that's new to this tab shows as it is). */
  const view = (e: ScoreEntry) => shown.rows[e.id] ?? { points: e.points, wins: e.wins, rank: 0 };
  // Nothing remembered: the totals count up from zero the first time, as they always have.
  return { view, fresh: !remembered };
}
