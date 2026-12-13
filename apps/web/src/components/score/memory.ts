import type { ScoreEntry } from '@wasnt-me/server/protocol';

/** What this tab last showed for one row of the room scoreboard. */
export interface RowSnap {
  points: number;
  wins: number;
  rank: number;
  /** Games won in a row, up to and including the latest one. */
  streak: number;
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

/**
 * The scoreboard as it stands, with each player's win streak worked out from how their wins moved
 * since `prev` (the last one this tab saw). Each finished game adds one to `games`; whoever's wins
 * went up with it extends their streak, everyone else's resets.
 */
export function snapOf(board: ScoreEntry[], games: number, prev?: BoardSnap | null): BoardSnap {
  const played = prev ? games - prev.games : -1;
  const streakOf = (e: ScoreEntry) => {
    const before = prev?.rows[e.id];
    if (played === 0 && before) return before.streak ?? 0;
    if (played > 0 && before) return e.wins - before.wins === played ? (before.streak ?? 0) + played : 0;
    // Nothing to go on: only a clean sweep of every game so far is certainly a streak.
    return games > 0 && e.wins === games ? games : 0;
  };
  return {
    games,
    rows: Object.fromEntries(board.map((e, rank) => [e.id, { points: e.points, wins: e.wins, rank, streak: streakOf(e) }])),
  };
}

/** One finished case in this room, as this tab saw it end. */
export interface CaseRecord {
  /** Which case of the room it was (1 for the first). */
  n: number;
  /** Who cracked it, or null if nobody did. */
  winner: string | null;
  /** Their name then, in case they've left the room since. */
  name: string | null;
}

const casesKey = (code: string) => `wasnt-me:cases:${code}`;
/** Enough for a long evening; older cases drop off the front. */
const MAX_CASES = 20;

/** The cases this tab has seen end in the room, oldest first. */
export function loadCases(code: string): CaseRecord[] {
  try {
    const raw = window.sessionStorage.getItem(casesKey(code));
    const list = raw ? (JSON.parse(raw) as CaseRecord[]) : [];
    return Array.isArray(list) ? list.filter((r) => r && typeof r.n === 'number') : [];
  } catch {
    return [];
  }
}

/** Remember how a case ended (once per case: seeing the same reveal again changes nothing). */
export function noteCase(code: string, record: CaseRecord): CaseRecord[] {
  const list = [...loadCases(code).filter((r) => r.n !== record.n), record].sort((a, b) => a.n - b.n).slice(-MAX_CASES);
  try {
    window.sessionStorage.setItem(casesKey(code), JSON.stringify(list));
  } catch {
    // Not remembered: the history just starts again next time.
  }
  return list;
}
