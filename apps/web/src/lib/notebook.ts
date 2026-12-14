// Detective notebook: pure helpers (no React). The notebook only ever lives in this browser.
import { clueCategories, getCase, holds, type CardId, type Clue, type NotebookMode, type PlayerId, type PlayerView, type Selection } from '@wasnt-me/engine';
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
 * Marks filled in automatically. Only things the player has been shown or told, or that follow
 * from them for certain:
 * - both modes: your own hand
 * - Rookie also: face-up cards (incl. hands of players who left), every card shown to you, the
 *   cards your own tips and log runs plainly rule out, and what follows from those and the public
 *   log for certain (deduceMarks): a pass means none of the theory's cards, a hand whose cards are
 *   all found holds nothing else, the last card left in a category is the answer, and so on.
 * Detective mode leaves every conclusion to you — working those out is the game.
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
  for (const tip of tipRuledOut(game)) for (const c of tip.cards) marks[cellKey(c, ANSWER_COL)] = 'x';
  for (const c of logsRuledOut(game)) marks[cellKey(c, ANSWER_COL)] = 'x';
  return { ...deduceMarks(game), ...marks };
}

/**
 * The cards your own log runs rule out: "was it someone senior? No" crosses out every senior
 * card of that category. Only your own runs carry an answer in your view.
 */
export function logsRuledOut(game: PlayerView): CardId[] {
  const me = game.me?.id;
  if (!me) return [];
  const c = getCase(game.caseId);
  const out = new Set<CardId>();
  for (const { event: e } of game.log) {
    if (e.type !== 'ranLogs' || e.player !== me || e.category === undefined || e.attr === undefined || e.answer === undefined) continue;
    if (!game.categories.includes(e.category)) continue;
    const cat = c.categories.find((k) => k.id === e.category);
    for (const card of cat?.cards ?? []) if (card.attrs[e.attr] !== e.answer) out.add(card.id);
  }
  return [...out];
}

/**
 * Everything that follows for certain from what this player knows, worked out like a careful
 * player would with a pencil. Facts: your hand, the face-up cards, hands laid open by players who
 * left, cards shown to you, what your tips and log runs rule out, and the public log. From those,
 * over and over until nothing changes:
 * - a card is in exactly one place (one player's hand, or the answer), unless it's face-up;
 * - a player who passed on a theory holds none of its cards (not in Leaker mode, where a pass
 *   may be a lie — unless you're the Leaker, the only one who can lie);
 * - a player who showed someone else a card holds at least one of that theory's cards;
 * - each player holds exactly as many cards as their hand count (public): once all are found
 *   they hold nothing else, and when only that many could be theirs, they hold them all;
 * - each category has exactly one answer: the last card not crossed out is it;
 * - a wrong accusation rules out its combination: with all but one of its cards known to be the
 *   answer, the last one isn't.
 * Your own column only gets its ✓s (a ✗ by every card you don't hold says nothing new). Computed
 * from the game each time, never stored, and never from your own pencilled marks. If the facts
 * ever disagree (they shouldn't), nothing extra is filled in.
 */
export function deduceMarks(game: PlayerView): Marks {
  const me = game.me;
  if (!me) return {};
  const c = getCase(game.caseId);
  const cats = c.categories.filter((k) => game.categories.includes(k.id));
  const cards = cats.flatMap((k) => k.cards.map((x) => x.id));
  const players = game.players.map((p) => p.id);
  const places: string[] = [...players, ANSWER_COL];
  // known[card][place]: true (it's there), false (it isn't), absent (don't know).
  const known = new Map<CardId, Map<string, boolean>>(cards.map((id) => [id, new Map()]));
  let changed = false;
  let broken = false;
  const set = (card: CardId, place: string, v: boolean) => {
    const row = known.get(card);
    if (!row) return;
    const was = row.get(place);
    if (was === v) return;
    if (was !== undefined) {
      broken = true;
      return;
    }
    row.set(place, v);
    changed = true;
  };
  const get = (card: CardId, place: string) => known.get(card)?.get(place);
  const holdsCard = (p: PlayerId, card: CardId) => set(card, p, true);

  // Facts.
  for (const id of me.hand) holdsCard(me.id, id);
  for (const id of cards) if (!me.hand.includes(id)) set(id, me.id, false);
  for (const id of game.faceUp) for (const place of places) set(id, place, false);
  for (const p of game.players) for (const id of p.revealedHand ?? []) holdsCard(p.id, id);
  for (const { event: e } of game.log) if (e.type === 'disproved' && e.to === me.id && e.card) holdsCard(e.by, e.card);
  for (const tip of tipRuledOut(game)) for (const id of tip.cards) set(id, ANSWER_COL, false);
  for (const id of logsRuledOut(game)) set(id, ANSWER_COL, false);
  const trustPasses = !game.leakerMode || me.isLeaker;
  const oneOf: Array<{ player: PlayerId; cards: CardId[] }> = [];
  for (const t of theoriesIn(game)) {
    const named = Object.values(t.theory);
    if (trustPasses) for (const p of t.passed) if (p !== me.id) for (const id of named) set(id, p, false);
    // A card shown to you is already in; one shown to someone else is hidden (at least one of the
    // theory's cards), unless the game is over and it's been turned up for all to see.
    if (t.outcome.kind === 'shown' && t.outcome.by !== me.id) {
      if (t.outcome.card) holdsCard(t.outcome.by, t.outcome.card);
      else oneOf.push({ player: t.outcome.by, cards: named });
    }
  }
  const wrong: Selection[] = [];
  for (const { event: e } of game.log) if (e.type === 'accused' && !e.correct) wrong.push(e.accusation);
  const handSize = new Map(game.players.map((p) => [p.id, p.handCount]));
  if (broken) return {};

  // Consequences, until nothing new turns up.
  for (let round = 0; round < 50; round++) {
    changed = false;
    for (const id of cards) {
      const at = places.find((place) => get(id, place) === true);
      // In one place: nowhere else.
      if (at) for (const place of places) if (place !== at) set(id, place, false);
      // Nowhere else it could be (and not face-up): it's in the last place left.
      const open = places.filter((place) => get(id, place) !== false);
      if (!at && open.length === 1 && !game.faceUp.includes(id)) set(id, open[0]!, true);
    }
    for (const p of players) {
      const size = handSize.get(p) ?? 0;
      const has = cards.filter((id) => get(id, p) === true);
      const could = cards.filter((id) => get(id, p) !== false);
      if (has.length === size) for (const id of could) if (get(id, p) === undefined) set(id, p, false);
      if (could.length === size) for (const id of could) set(id, p, true);
    }
    for (const cat of cats) {
      const ids = cat.cards.map((k) => k.id);
      const answer = ids.find((id) => get(id, ANSWER_COL) === true);
      if (answer) for (const id of ids) if (id !== answer) set(id, ANSWER_COL, false);
      const left = ids.filter((id) => get(id, ANSWER_COL) !== false);
      if (!answer && left.length === 1) set(left[0]!, ANSWER_COL, true);
    }
    for (const { player, cards: named } of oneOf) {
      if (named.some((id) => get(id, player) === true)) continue;
      const could = named.filter((id) => get(id, player) !== false);
      if (could.length === 1) set(could[0]!, player, true);
    }
    for (const acc of wrong) {
      const ids = game.categories.map((cat) => acc[cat]).filter((id): id is CardId => !!id);
      const open = ids.filter((id) => get(id, ANSWER_COL) !== true);
      if (open.length === 1) set(open[0]!, ANSWER_COL, false);
    }
    if (broken) return {};
    if (!changed) break;
  }

  const marks: Marks = {};
  for (const id of cards) {
    for (const place of places) {
      const v = get(id, place);
      if (v === undefined || (place === me.id && !v)) continue;
      marks[cellKey(id, place)] = v ? 'check' : 'x';
    }
  }
  return marks;
}

/** One of your private tips that rules cards out for certain, and the cards it rules out. */
export interface TipFact {
  clue: Clue;
  cards: CardId[];
}

/**
 * What your own tips prove outright: "it wasn't X, and it wasn't Y" rules out X and Y, "it was
 * someone senior" or "it was one of X, Y or Z" rules out every card of that category that isn't,
 * and "it happened before Lunch" rules out Lunch and everything after it. Tips are always true.
 * The kinds that tie two categories ("if … then …", "either … or …") never rule out one card alone,
 * so they're left to you. Only your tips (game.me.clues): nobody else's are ever in your view.
 */
export function tipRuledOut(game: PlayerView): TipFact[] {
  const clues = game.me?.clues ?? [];
  if (!clues.length) return [];
  const c = getCase(game.caseId);
  const out: TipFact[] = [];
  for (const clue of clues) {
    const only = clueCategories(clue);
    if (only.length !== 1 || !game.categories.includes(only[0]!)) continue;
    const category = only[0]!;
    const cat = c.categories.find((k) => k.id === category);
    // A card is out when the tip can't hold with it as the answer (the engine's own truth test).
    const cards = (cat?.cards ?? []).filter((k) => !holds(clue, { [category]: k.id }, c)).map((k) => k.id);
    if (cards.length) out.push({ clue, cards });
  }
  return out;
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

/**
 * Cells where that player passed on a theory naming the card: "couldn't disprove" means they
 * hold none of its cards. Read from the public log, so everyone at the table knows it too.
 * Your own column is left out (you know your hand). In Leaker mode a pass can be a lie, so
 * there these stay hints; otherwise a Rookie notebook crosses the cells out (deduceMarks), and a
 * hint only shows on a cell that's still blank.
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
