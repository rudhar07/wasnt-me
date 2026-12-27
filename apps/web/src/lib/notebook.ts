// Detective notebook: pure helpers (no React). The notebook only ever lives in this browser.
import { type CardId, type NotebookMode, type PlayerId, type PlayerView } from '@wasnt-me/engine';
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
 * Marks filled in automatically, and only two kinds, because working the rest out is the game:
 * - every mode: your own hand
 * - Rookie (and Guided) also: every card another player shows you.
 * Tips, log runs, passes and what follows from them are left to the player to mark, except in
 * Guided mode, which adds its deductions on top (see lib/guided.ts).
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
 * turn). Public: everyone saw it made. None once the game is over: the last theory stays in the
 * view then, but nothing is on the table any more.
 */
export function theoryOnTable(game: PlayerView): Set<CardId> {
  if (game.phase === 'GAME_OVER') return new Set();
  const t = game.pending?.theory ?? game.lastTheory?.theory;
  return new Set(t ? Object.values(t) : []);
}

export function notebookKey(code: string, gameId: string): string {
  return `wm:notebook:${code}:${gameId}`;
}

export interface NotebookData {
  marks: Marks;
  hideRuledOut: boolean;
  /**
   * Cards whose Answer? ✗ the notebook put in for you when you ticked a player as holding them.
   * Untick them and that ✗ goes again; change the Answer? box yourself and it's yours to keep.
   */
  linkedOut?: CardId[];
}

export function loadNotebook(code: string, gameId: string): NotebookData {
  const data = readJson<NotebookData>(notebookKey(code, gameId));
  return {
    marks: data?.marks ?? {},
    hideRuledOut: data?.hideRuledOut ?? false,
    linkedOut: Array.isArray(data?.linkedOut) ? data.linkedOut : [],
  };
}

/**
 * Put `next` in one cell, as the player. Ticking a player as holding a card also crosses it out of
 * Answer? (a card in someone's hand can't be the answer), unless the player has marked that box
 * themselves. Unticking it takes that cross back out, as long as nobody else is ticked for it.
 */
export function applyMark(data: NotebookData, auto: Marks, card: CardId, col: string, next: Mark, players: readonly PlayerId[]): NotebookData {
  const key = cellKey(card, col);
  const marks = { ...data.marks };
  let linked = (data.linkedOut ?? []).filter((c) => c !== card || col !== ANSWER_COL);
  // Back to blank on a cell with no automatic mark: forget the cell rather than store a blank,
  // or that blank would hide an automatic mark that arrives later (a card shown to you).
  if (next === '' && !auto[key]) delete marks[key];
  else marks[key] = next;
  if (col !== ANSWER_COL) {
    const answerKey = cellKey(card, ANSWER_COL);
    const ticked = players.some((p) => displayMark(marks, auto, cellKey(card, p)) === 'check');
    if (ticked && !(answerKey in data.marks) && displayMark(marks, auto, answerKey) !== 'x') {
      marks[answerKey] = 'x';
      linked = [...linked.filter((c) => c !== card), card];
    } else if (!ticked && linked.includes(card)) {
      if (marks[answerKey] === 'x') delete marks[answerKey];
      linked = linked.filter((c) => c !== card);
    }
  }
  return { ...data, marks, linkedOut: linked };
}

/**
 * The cells one tap of the player's changed on screen, with the mark each now shows: the cell
 * tapped, and the Answer? box ticking a holder crosses out (or unticking takes back).
 */
export function inkedBy(before: Marks, after: Marks, auto: Marks, card: CardId, col: string): Record<string, Mark> {
  const out: Record<string, Mark> = {};
  for (const key of new Set([cellKey(card, col), cellKey(card, ANSWER_COL)])) {
    const now = displayMark(after, auto, key);
    if (now !== displayMark(before, auto, key)) out[key] = now;
  }
  return out;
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

/**
 * Categories that just came down to one card still in play: down from more than one last time to
 * exactly one now, and not celebrated already this game (`fired`, keyed by crackKey). Nothing on
 * the first look (`before` null: a notebook that opens or reconnects already narrowed stays calm).
 * When this same change cracks the whole case and the "Looks cracked" banner will show
 * (`bannerLeads`), the banner leads and no row celebrates on top of it.
 */
export function rowsJustCracked(
  before: Readonly<Record<string, number>> | null,
  now: Readonly<Record<string, number>>,
  fired: ReadonlySet<string>,
  gameId: string,
  bannerLeads: boolean,
): string[] {
  if (!before) return [];
  const caseCracked = allNarrowed(Object.values(now)) && !allNarrowed(Object.values(before));
  if (caseCracked && bannerLeads) return [];
  return Object.keys(now).filter((cat) => now[cat] === 1 && (before[cat] ?? 0) > 1 && !fired.has(crackKey(gameId, cat)));
}

/** Which row of which game has had its "cracked" moment. */
export const crackKey = (gameId: string, cat: string): string => `${gameId}:${cat}`;

export interface CaseProgress {
  /** Cards ruled out, counting each category only up to all but one of its cards. */
  crossed: number;
  /** The most that can be ruled out: every card but the one answer per category. */
  total: number;
  /** Categories down to exactly one card still in play. */
  narrowed: string[];
  /** Every category is down to exactly one card (none ruled out entirely). */
  solved: boolean;
}

/**
 * How far the player's own notes have got: the cards crossed out of Answer?, measured against
 * the most that can be. Each category counts only up to its own cap, so an extra cross in one (a
 * category ruled out entirely, a contradiction) can't make up for a card missing in another.
 */
export function caseProgress(cats: readonly { id: string; cards: readonly { id: CardId }[] }[], user: Marks, auto: Marks): CaseProgress {
  let crossed = 0;
  let total = 0;
  const narrowed: string[] = [];
  for (const cat of cats) {
    const cap = Math.max(0, cat.cards.length - 1);
    const left = stillInPlay(
      cat.cards.map((k) => k.id),
      user,
      auto,
    ).length;
    crossed += Math.min(cat.cards.length - left, cap);
    total += cap;
    if (left === 1) narrowed.push(cat.id);
  }
  return { crossed, total, narrowed, solved: cats.length > 0 && narrowed.length === cats.length };
}

/** Categories narrowed to one card now that weren't last time (none on the first look). */
export function newlyNarrowed(before: readonly string[] | null, now: readonly string[]): string[] {
  if (!before) return [];
  return now.filter((id) => !before.includes(id));
}
