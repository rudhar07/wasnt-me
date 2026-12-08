import type { ScoreEntry } from '@wasnt-me/server/protocol';

/** What this tab last showed for one row of the room scoreboard. */
export interface RowSnap {
  points: number;
  wins: number;
  rank: number;
}

/** What this tab last showed for the whole scoreboard, so the next look can animate from it. */
export interface BoardSnap {
  games: number;
  rows: Record<string, RowSnap>;
}

const key = (code: string) => `wasnt-me:scoreboard:${code}`;

/** The last scoreboard this tab showed for the room (storage can throw in private mode). */
export function loadSnap(code: string): BoardSnap | null {
  try {
    const raw = window.sessionStorage.getItem(key(code));
    if (!raw) return null;
    const snap = JSON.parse(raw) as BoardSnap;
    return snap && typeof snap.games === 'number' && snap.rows ? snap : null;
  } catch {
    return null;
  }
}

export function saveSnap(code: string, snap: BoardSnap) {
  try {
    window.sessionStorage.setItem(key(code), JSON.stringify(snap));
  } catch {
    // Not remembered; next time just shows the totals as they are.
  }
}

export function snapOf(board: ScoreEntry[], games: number): BoardSnap {
  return {
    games,
    rows: Object.fromEntries(board.map((e, rank) => [e.id, { points: e.points, wins: e.wins, rank }])),
  };
}
