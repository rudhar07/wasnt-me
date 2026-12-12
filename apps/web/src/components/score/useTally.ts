'use client';

import type { RoomView, ScoreEntry } from '@wasnt-me/server/protocol';
import { useFewerAnimations } from '@/lib/motionPref';
import { useEffect, useMemo, useState } from 'react';
import { leaderOf } from './Crown';
import { loadSnap, saveSnap, snapOf, type BoardSnap } from './memory';

/** Points each player picked up in the game just finished, one number per reason (e.g. [3, 1]). */
export type Gains = Record<string, number[]>;

/** Seconds after the totals start moving that the rows re-sort: once the count-up has landed. */
export const REORDER_AFTER = 1.1;

const sum = (xs: number[] | undefined) => (xs ?? []).reduce((a, b) => a + b, 0);

/** The game that just ended and is already counted in the room's totals. */
export interface JustPlayed {
  winner: string | null;
}

/**
 * A first look with nothing remembered: take this game's points (and its win, when we know which
 * game it was) back off, so the board starts where it stood before and they can be added on again.
 */
function derive(board: ScoreEntry[], games: number, gains: Gains | undefined, played?: JustPlayed): BoardSnap {
  const snap = snapOf(board, games);
  for (const [id, row] of Object.entries(snap.rows)) row.points = Math.max(0, row.points - sum(gains?.[id]));
  if (played && games > 0) {
    // As it stood a game ago: the winner one win down, and streaks worked out the same way snapOf does.
    snap.games = games - 1;
    for (const [id, row] of Object.entries(snap.rows)) {
      if (id === played.winner) row.wins = Math.max(0, row.wins - 1);
      row.streak = snap.games > 0 && row.wins === snap.games ? snap.games : 0;
    }
  }
  // Re-rank on those totals the way the room does (points, then wins), so rows that scored can climb
  // past others. The room's order already has this game in it, so on a tie whoever scored this game
  // goes below whoever didn't, rather than starting out where the points will take them.
  const scored = (id: string) => (sum(gains?.[id]) > 0 || (!!played && id === played.winner) ? 1 : 0);
  Object.entries(snap.rows)
    .sort(([ia, a], [ib, b]) => b.points - a.points || b.wins - a.wins || scored(ia) - scored(ib) || a.rank - b.rank)
    .forEach(([, row], rank) => (row.rank = rank));
  return snap;
}

function same(a: BoardSnap, b: BoardSnap) {
  if (a.games !== b.games) return false;
  const ids = Object.keys(b.rows);
  if (ids.length !== Object.keys(a.rows).length) return false;
  return ids.every((id) => {
    const x = a.rows[id];
    const y = b.rows[id];
    return !!x && !!y && x.points === y.points && x.wins === y.wins && x.rank === y.rank && x.streak === y.streak;
  });
}

/** The one-off flourishes for a step from one scoreboard to the next. */
export interface Burst {
  key: number;
  /** "+3", "+1"… chips to float up from each row that scored. */
  chips: Gains;
  /** Players whose win streak just went up, or just ended after at least two. */
  streaks: Record<string, 'grew' | 'ended'>;
  /** Places each player moved up (positive) or down (negative). */
  moved: Record<string, number>;
  /** Whoever just took the crown from someone else (or from nobody). */
  tookLead: string | null;
  /** Players who won a case since the last scoreboard, so every win gets its own celebration. */
  won: string[];
}

function leaderOfSnap(snap: BoardSnap) {
  const rows = Object.entries(snap.rows)
    .map(([id, r]) => ({ ...r, id }))
    .sort((a, b) => a.rank - b.rank);
  return leaderOf(rows);
}

/** Who scored between two scoreboards, split by reason when that adds up, else as one lump. */
function chipsFor(from: BoardSnap, to: BoardSnap, gains: Gains | undefined): Gains {
  const out: Gains = {};
  for (const [id, row] of Object.entries(to.rows)) {
    const gained = row.points - (from.rows[id]?.points ?? row.points);
    if (gained <= 0) continue;
    const split = gains?.[id]?.filter((n) => n > 0);
    out[id] = split && sum(split) === gained ? split : [gained];
  }
  return out;
}

function rankMoves(from: BoardSnap, to: BoardSnap): Record<string, number> {
  const out: Record<string, number> = {};
  // Before the first game everyone is level on nothing, ranked by seat: there were no places to
  // move from, so nobody went "down 2" just for not scoring in the room's first case.
  if (from.games === 0) return out;
  for (const [id, row] of Object.entries(to.rows)) {
    const was = from.rows[id];
    if (was && was.rank !== row.rank) out[id] = was.rank - row.rank;
  }
  return out;
}

function streakChanges(from: BoardSnap, to: BoardSnap): Burst['streaks'] {
  const out: Burst['streaks'] = {};
  for (const [id, row] of Object.entries(to.rows)) {
    const was = from.rows[id]?.streak ?? 0;
    if (row.streak > was) out[id] = 'grew';
    else if (was >= 2 && row.streak === 0) out[id] = 'ended';
  }
  return out;
}

/**
 * Keeps the scoreboard on what this tab last showed until `start`, then moves it to the room's
 * current totals in one step (so everything that changed can animate together), and remembers that.
 */
export function useTally(
  room: RoomView,
  { start = true, gains, played }: { start?: boolean; gains?: Gains; played?: JustPlayed } = {},
) {
  const { code, scoreboard, gamesPlayed } = room;
  const [remembered] = useState(() => loadSnap(code));
  const [shown, setShown] = useState<BoardSnap>(() => remembered ?? derive(scoreboard, gamesPlayed, gains, played));
  // Streaks build on what was shown before, so this follows `shown`; once caught up it settles.
  const current = useMemo(() => snapOf(scoreboard, gamesPlayed, shown), [scoreboard, gamesPlayed, shown]);
  // What changed in the last step, for the one-off flourishes (a new key each time).
  const [burst, setBurst] = useState<Burst | null>(null);

  useEffect(() => {
    if (!start) return;
    saveSnap(code, current);
    if (same(shown, current)) return;
    setBurst((b) => ({
      key: (b?.key ?? 0) + 1,
      chips: chipsFor(shown, current, gains),
      streaks: streakChanges(shown, current),
      moved: rankMoves(shown, current),
      tookLead: leaderOfSnap(current) !== leaderOfSnap(shown) ? leaderOfSnap(current) : null,
      won: Object.keys(current.rows).filter((id) => current.rows[id]!.wins > (shown.rows[id]?.wins ?? 0)),
    }));
    setShown(current);
  }, [start, code, current, shown, gains]);

  // Rows keep their old places while the totals count up, then glide into the new order.
  const reduce = useFewerAnimations();
  const [placed, setPlaced] = useState(shown);
  useEffect(() => {
    if (placed === shown) return;
    const id = window.setTimeout(() => setPlaced(shown), reduce ? 0 : REORDER_AFTER * 1000);
    return () => window.clearTimeout(id);
  }, [shown, placed, reduce]);
  const rows = useMemo(() => {
    const at = (e: ScoreEntry, i: number) => placed.rows[e.id]?.rank ?? scoreboard.length + i;
    return scoreboard
      .map((e, i) => ({ e, r: at(e, i) }))
      .sort((a, b) => a.r - b.r)
      .map(({ e }) => e);
  }, [scoreboard, placed]);

  /** A row's numbers as currently shown (a row that's new to this tab shows as it is). */
  const view = (e: ScoreEntry) => shown.rows[e.id] ?? { points: e.points, wins: e.wins, rank: 0, streak: 0 };
  // Nothing remembered: the totals count up from zero the first time, as they always have.
  return { rows, view, fresh: !remembered, burst };
}
