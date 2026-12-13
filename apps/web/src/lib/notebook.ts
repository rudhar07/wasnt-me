// Detective notebook: pure helpers (no React). The notebook only ever lives in this browser.
import type { CardId, NotebookMode, PlayerId, PlayerView } from '@wasnt-me/engine';
import { readJson, removeStorage, writeJson } from './storage';
import { theoriesIn } from './theories';

export type Mark = '' | 'x' | 'check' | 'maybe';
/** Tap order: blank → ✗ → ✓ → ? → blank */
export const MARK_CYCLE: readonly Mark[] = ['', 'x', 'check', 'maybe'];
export const ANSWER_COL = '__answer';

export type Marks = Record<string, Mark>;

export const cellKey = (card: CardId, col: PlayerId | typeof ANSWER_COL): string => `${card}|${col}`;

export function nextMark(m: Mark): Mark {
  return MARK_CYCLE[(MARK_CYCLE.indexOf(m) + 1) % MARK_CYCLE.length]!;
}

export const MARK_LABEL: Record<Mark, string> = { '': 'blank', x: "doesn't have it", check: 'has it', maybe: 'suspect' };

/**
 * Marks filled in automatically. Only things the player has been shown directly:
 * - both modes: your own hand
 * - Rookie also: face-up cards (incl. hands of players who left) and every card shown to you
 * Never conclusions (e.g. "couldn't disprove" ✗s) — working those out is the game.
 */
export function autoMarks(game: PlayerView, mode: NotebookMode): Marks {
  const marks: Marks = {};
  const me = game.me;
  if (!me) return marks;
  for (const c of me.hand) {
    marks[cellKey(c, me.id)] = 'check';
    marks[cellKey(c, ANSWER_COL)] = 'x';
  }
  if (mode === 'detective') return marks;
  for (const c of game.faceUp) marks[cellKey(c, ANSWER_COL)] = 'x';
  for (const p of game.players) {
    for (const c of p.revealedHand ?? []) {
      marks[cellKey(c, p.id)] = 'check';
      marks[cellKey(c, ANSWER_COL)] = 'x';
    }
  }
  for (const { event: e } of game.log) {
    if (e.type === 'disproved' && e.to === me.id && e.card) {
      marks[cellKey(e.card, e.by)] = 'check';
      marks[cellKey(e.card, ANSWER_COL)] = 'x';
    }
  }
  return marks;
}

/** Where we learned about a card, for the little tag next to the row. */
export function rowSource(game: PlayerView, card: CardId): { kind: 'hand' | 'faceup' | 'shown' | 'left'; by?: PlayerId } | null {
  const me = game.me;
  if (me?.hand.includes(card)) return { kind: 'hand' };
  if (game.faceUp.includes(card)) return { kind: 'faceup' };
  const leaver = game.players.find((p) => p.revealedHand?.includes(card));
  if (leaver) return { kind: 'left', by: leaver.id };
  if (me) {
    const shown = game.log.find((l) => l.event.type === 'disproved' && l.event.to === me.id && l.event.card === card);
    if (shown && shown.event.type === 'disproved') return { kind: 'shown', by: shown.event.by };
  }
  return null;
}

/**
 * The cards of the theory on the table right now (being asked about, or just answered this
 * turn). Public: everyone saw it made.
 */
export function theoryOnTable(game: PlayerView): Set<CardId> {
  const t = game.pending?.theory ?? game.lastTheory?.theory;
  return new Set(t ? Object.values(t) : []);
}

/**
 * Cells where that player passed on a theory naming the card: "couldn't disprove" means they
 * hold none of its cards. Read from the public log, so everyone at the table knows it too.
 * Your own column is left out (you know your hand). In Leaker mode a pass can be a lie, so
 * these are hints, never marks.
 */
export function passHints(game: PlayerView): Set<string> {
  const me = game.me?.id;
  const out = new Set<string>();
  for (const t of theoriesIn(game)) {
    for (const p of t.passed) {
      if (p === me) continue;
      for (const card of Object.values(t.theory)) out.add(cellKey(card, p));
    }
  }
  return out;
}

export function notebookKey(code: string, gameId: string): string {
  return `wm:notebook:${code}:${gameId}`;
}

export interface NotebookData {
  marks: Marks;
  hideRuledOut: boolean;
}

export function loadNotebook(code: string, gameId: string): NotebookData {
  const data = readJson<NotebookData>(notebookKey(code, gameId));
  return { marks: data?.marks ?? {}, hideRuledOut: data?.hideRuledOut ?? false };
}

export function saveNotebook(code: string, gameId: string, data: NotebookData): void {
  writeJson(notebookKey(code, gameId), data);
}

/**
 * The automatic marks this browser last showed for a game. A card shown to you while the page
 * was closed only turns up as a difference against this, so a reload can still let that fact
 * replace the guess you'd pencilled into the cell.
 */
const autoSeenKey = (gameId: string): string => `wm:notebook-auto:${gameId}`;

export function loadAutoSeen(gameId: string): Marks | null {
  return readJson<Marks>(autoSeenKey(gameId));
}

export function saveAutoSeen(gameId: string, auto: Marks): void {
  writeJson(autoSeenKey(gameId), auto);
}

/**
 * Notebooks are kept for the last few games this browser played, newest first. Without this, two
 * keys per game piled up in localStorage forever, until it was full and new notes silently stopped
 * surviving a reload.
 */
const RECENT_KEY = 'wm:notebook-games';
const KEEP_GAMES = 20;
const NOTEBOOK_KEY = /^wm:notebook(?:-auto)?:(?:[^:]*:)?([^:]+)$/;

/** Note that this game's notebook is in use, and clear out notebooks of games long gone. */
export function rememberNotebookGame(gameId: string): void {
  const list = readJson<string[]>(RECENT_KEY);
  const before = Array.isArray(list) ? list.filter((g) => typeof g === 'string') : [];
  if (before[0] === gameId) return;
  const keep = [gameId, ...before.filter((g) => g !== gameId)].slice(0, KEEP_GAMES);
  writeJson(RECENT_KEY, keep);
  // Only once the list is full: until then, a notebook missing from it may be a game still
  // running in a tab that loaded before this list existed.
  if (keep.length < KEEP_GAMES) return;
  const keepSet = new Set(keep);
  try {
    const stale: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      const id = key?.match(NOTEBOOK_KEY)?.[1];
      if (key && id && !keepSet.has(id)) stale.push(key);
    }
    stale.forEach(removeStorage);
  } catch {
    // Storage blocked: nothing stored to clear.
  }
}

/** Displayed mark: the player's own mark wins over an automatic one. */
export function displayMark(user: Marks, auto: Marks, key: string): Mark {
  return key in user ? user[key]! : (auto[key] ?? '');
}

/** A card is ruled out once its Answer? cell (user's or automatic) reads ✗. */
export function isRuledOut(user: Marks, auto: Marks, card: CardId): boolean {
  return displayMark(user, auto, cellKey(card, ANSWER_COL)) === 'x';
}

/** The cards of one category that could still be the answer, in their original order. */
export function stillInPlay(cards: readonly CardId[], user: Marks, auto: Marks): CardId[] {
  return cards.filter((c) => !isRuledOut(user, auto, c));
}

/** True when every category is narrowed to exactly one card — time to accuse. */
export function allNarrowed(leftPerCategory: readonly number[]): boolean {
  return leftPerCategory.length > 0 && leftPerCategory.every((n) => n === 1);
}
