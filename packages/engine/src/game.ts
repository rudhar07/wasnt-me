import { activeCategories, findCard, getCase, sortCards } from './case';
import { dealClues } from './clues';
import { clone, randomId, shuffle } from './rng';
import type {
  Action,
  ActionContext,
  ApplyResult,
  CardId,
  EngineError,
  EngineErrorCode,
  GameEvent,
  GameOverReason,
  GamePlayer,
  GameState,
  LogEntry,
  PlayerId,
  PlayerInit,
  Rng,
  Selection,
  Settings,
} from './types';

// ---------------------------------------------------------------------------
// Rules constants
// ---------------------------------------------------------------------------

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
/** How long the disprover has to pick a card. */
export const DISPROVE_SECONDS = 30;
/** With exactly one valid card the card is shown automatically after a random 1.5–4 s pause. */
export const AUTO_SHOW_MIN_MS = 1500;
export const AUTO_SHOW_JITTER_MS = 2500;
export const PIP_TURNS = 2;
export const MAX_WRONG_ACCUSATIONS = 3;
/** Each player may run the logs this many times per game. */
export const LOGS_PER_GAME = 2;

/** Actor id for actions the server applies on its own (timeouts, players leaving). */
export const SYSTEM: PlayerId = '@system';

export const DEFAULT_SETTINGS: Settings = {
  caseId: 'postmortem',
  includeOptional: true,
  notebookMode: 'rookie',
  turnSeconds: 45,
  leakerMode: false,
};

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

/**
 * Deal a new game. `rng` must be cryptographically secure for real games.
 * The first player is random; turns go clockwise in the order `players` is given.
 */
export function createGame(settings: Settings, players: PlayerInit[], rng: Rng, now = 0): GameState {
  const c = getCase(settings.caseId);
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new Error(`Need ${MIN_PLAYERS}–${MAX_PLAYERS} players, got ${players.length}`);
  }
  if (new Set(players.map((p) => p.id)).size !== players.length) throw new Error('Duplicate player ids');

  const cats = activeCategories(c, settings);
  const answer: Selection = {};
  const deck: CardId[] = [];
  for (const cat of cats) {
    const chosen = cat.cards[rng.int(cat.cards.length)]!;
    answer[cat.id] = chosen.id;
    for (const card of cat.cards) if (card.id !== chosen.id) deck.push(card.id);
  }
  shuffle(deck, rng);

  const handSize = Math.floor(deck.length / players.length);
  const dealt = handSize * players.length;
  const hands: CardId[][] = players.map(() => []);
  for (let i = 0; i < dealt; i++) hands[i % players.length]!.push(deck[i]!);
  const faceUp = sortCards(c, deck.slice(dealt));

  const firstIndex = rng.int(players.length);
  const state: GameState = {
    id: randomId(rng, 10),
    caseId: c.id,
    settings: { ...settings },
    categories: cats.map((cat) => cat.id),
    phase: 'TURN',
    players: players.map((p, i) => ({
      id: p.id,
      name: p.name,
      avatar: { ...p.avatar },
      hand: sortCards(c, hands[i]!),
      clues: [],
      logsUsed: 0,
      pipTurns: 0,
      wrongAccusations: 0,
      left: false,
    })),
    faceUp,
    answer,
    turn: { playerId: players[firstIndex]!.id, number: 0, deadline: null },
    pending: null,
    lastTheory: null,
    log: [],
    result: null,
    seq: 0,
  };
  dealClues(state, c, rng);
  const out: LogEntry[] = [];
  log(state, out, { type: 'gameStarted', firstPlayer: state.turn.playerId, faceUp: [...faceUp] });
  startTurn(state, out, state.turn.playerId, now);
  return state;
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function isLockedOut(p: GamePlayer): boolean {
  return p.wrongAccusations >= MAX_WRONG_ACCUSATIONS;
}

export function findPlayer(state: GameState, id: PlayerId): GamePlayer | undefined {
  return state.players.find((p) => p.id === id);
}

/** The next moment the server must apply a `timeout` action, or null if nothing is ticking. */
export function nextDeadline(state: GameState): number | null {
  switch (state.phase) {
    case 'TURN':
    case 'POST_THEORY':
      return state.turn.deadline;
    case 'AWAITING_DISPROVE':
      return state.pending?.deadline ?? null;
    default:
      return null;
  }
}

/** Players who would be asked to disprove a theory by `theorist`, in order (clockwise, starting after them). */
export function disproveOrder(state: GameState, theorist: PlayerId): GamePlayer[] {
  const n = state.players.length;
  const start = state.players.findIndex((p) => p.id === theorist);
  const order: GamePlayer[] = [];
  for (let k = 1; k < n; k++) {
    const p = state.players[(start + k) % n]!;
    if (!p.left) order.push(p);
  }
  return order;
}

export function matchingCards(p: GamePlayer, sel: Selection): CardId[] {
  const named = new Set(Object.values(sel));
  return p.hand.filter((c) => named.has(c));
}

// ---------------------------------------------------------------------------
// applyAction: the whole state machine
// ---------------------------------------------------------------------------

/**
 * Pure and deterministic: the input state is never mutated, and the same
 * (state, actor, action, ctx.now, rng sequence) always gives the same result.
 */
export function applyAction(state: GameState, actor: PlayerId, action: Action, ctx: ActionContext): ApplyResult {
  if (!action || typeof action !== 'object' || typeof (action as { type?: unknown }).type !== 'string') {
    return fail('UNKNOWN_ACTION', 'Unknown action.');
  }
  if (state.phase === 'GAME_OVER') return fail('GAME_OVER', 'The game is over.');

  const s = clone(state);
  const out: LogEntry[] = [];
  let err: EngineError | null;

  switch (action.type) {
    case 'makeTheory':
      err = makeTheory(s, out, actor, action.theory, ctx);
      break;
    case 'disprove':
      err = disprove(s, out, actor, action.card, ctx);
      break;
    case 'accuse':
      err = accuse(s, out, actor, action.accusation, ctx);
      break;
    case 'endTurn':
      err = endTurn(s, out, actor, ctx);
      break;
    case 'runLogs':
      err = runLogs(s, out, actor, action.category, action.attr, ctx);
      break;
    case 'timeout':
      err = timeout(s, out, actor, ctx);
      break;
    case 'skipTurn':
      err = skipTurn(s, out, actor, ctx);
      break;
    case 'playerLeft':
      err = playerLeft(s, out, actor, action.playerId, ctx);
      break;
    default:
      err = { code: 'UNKNOWN_ACTION', message: 'Unknown action.' };
  }
  if (err) return { error: err };
  return { state: s, events: out };
}

// ---------------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------------

function makeTheory(s: GameState, out: LogEntry[], actor: PlayerId, theory: unknown, ctx: ActionContext): EngineError | null {
  const e = requireActiveTurn(s, actor, ['TURN']);
  if (e) return e;
  const sel = validateSelection(s, theory);
  if (!sel) return err('INVALID_SELECTION', 'Pick exactly one card from each category.');

  log(s, out, { type: 'theory', player: actor, theory: sel });

  for (const p of disproveOrder(s, actor)) {
    const valid = matchingCards(p, sel);
    if (valid.length === 0) {
      log(s, out, { type: 'couldNotDisprove', player: p.id });
      continue;
    }
    const auto = valid.length === 1;
    s.pending = {
      theorist: actor,
      theory: sel,
      disprover: p.id,
      validCards: valid,
      startedAt: ctx.now,
      deadline: auto
        ? ctx.now + AUTO_SHOW_MIN_MS + ctx.rng.int(AUTO_SHOW_JITTER_MS + 1)
        : ctx.now + DISPROVE_SECONDS * 1000,
      auto,
    };
    s.phase = 'AWAITING_DISPROVE';
    s.turn.deadline = null; // the turn clock pauses while someone else is deciding
    return null;
  }

  log(s, out, { type: 'nobodyDisproved', player: actor });
  s.lastTheory = { theorist: actor, theory: sel, disprover: null, card: null };
  enterPostTheory(s, ctx.now);
  return null;
}

function disprove(s: GameState, out: LogEntry[], actor: PlayerId, card: unknown, ctx: ActionContext): EngineError | null {
  if (s.phase !== 'AWAITING_DISPROVE' || !s.pending) return err('WRONG_PHASE', 'Nobody needs to disprove right now.');
  if (actor !== s.pending.disprover) return err('NOT_ALLOWED', "It's not you who has to show a card.");
  if (typeof card !== 'string' || !s.pending.validCards.includes(card)) {
    return err('INVALID_CARD', 'You can only show a card that matches the theory.');
  }
  resolveDisprove(s, out, card, false, ctx.now);
  return null;
}

function accuse(s: GameState, out: LogEntry[], actor: PlayerId, accusation: unknown, ctx: ActionContext): EngineError | null {
  const e = requireActiveTurn(s, actor, ['TURN', 'POST_THEORY']);
  if (e) return e;
  const p = findPlayer(s, actor)!;
  if (isLockedOut(p)) return err('LOCKED_OUT', "You've used all your accusations.");
  if (p.pipTurns > 0) return err('ON_PIP', "You're on a PIP and can't accuse yet.");
  const sel = validateSelection(s, accusation);
  if (!sel) return err('INVALID_SELECTION', 'Pick exactly one card from each category.');

  const correct = s.categories.every((cat) => s.answer[cat] === sel[cat]);
  log(s, out, { type: 'accused', player: actor, accusation: sel, correct });
  if (correct) {
    endGame(s, out, 'solved', actor);
    return null;
  }

  p.wrongAccusations += 1;
  if (isLockedOut(p)) {
    p.pipTurns = 0;
    log(s, out, { type: 'lockedOut', player: actor });
  } else {
    p.pipTurns = PIP_TURNS;
    log(s, out, { type: 'pip', player: actor, turns: PIP_TURNS });
  }

  if (checkColdCase(s, out)) return null;
  s.pending = null;
  advanceTurn(s, out, ctx.now);
  return null;
}

function runLogs(s: GameState, out: LogEntry[], actor: PlayerId, category: unknown, attr: unknown, ctx: ActionContext): EngineError | null {
  const e = requireActiveTurn(s, actor, ['TURN']);
  if (e) return e;
  const p = findPlayer(s, actor)!;
  if (p.logsUsed >= LOGS_PER_GAME) return err('NOT_ALLOWED', "You've already run the logs twice this game.");
  const c = getCase(s.caseId);
  const cat = typeof category === 'string' && s.categories.includes(category) ? c.categories.find((k) => k.id === category) : undefined;
  const question = cat && typeof attr === 'string' ? cat.attributes.find((a) => a.id === attr) : undefined;
  if (!cat || !question) return err('INVALID_SELECTION', 'Pick one of the log questions.');
  const answer = findCard(c, s.answer[cat.id]!)?.attrs[question.id] === true;
  p.logsUsed += 1;
  log(
    s,
    out,
    { type: 'ranLogs', player: actor, category: cat.id, attr: question.id, answer },
    { for: [actor], fields: ['category', 'attr', 'answer'] },
  );
  // Running the logs uses up the turn.
  advanceTurn(s, out, ctx.now);
  return null;
}

function endTurn(s: GameState, out: LogEntry[], actor: PlayerId, ctx: ActionContext): EngineError | null {
  const e = requireActiveTurn(s, actor, ['POST_THEORY']);
  if (e) return e;
  log(s, out, { type: 'turnEnded', player: actor, reason: 'done' });
  advanceTurn(s, out, ctx.now);
  return null;
}

// ---------------------------------------------------------------------------
// System actions
// ---------------------------------------------------------------------------

function timeout(s: GameState, out: LogEntry[], actor: PlayerId, ctx: ActionContext): EngineError | null {
  if (actor !== SYSTEM) return err('NOT_ALLOWED', 'Only the server can do that.');
  const due = nextDeadline(s);
  if (due === null || ctx.now < due) return err('NOT_DUE', 'Nothing has timed out yet.');

  switch (s.phase) {
    case 'TURN':
      log(s, out, { type: 'turnSkipped', player: s.turn.playerId, reason: 'timeout' });
      advanceTurn(s, out, ctx.now);
      return null;
    case 'AWAITING_DISPROVE': {
      const pending = s.pending!;
      const card = pending.auto
        ? pending.validCards[0]!
        : pending.validCards[ctx.rng.int(pending.validCards.length)]!;
      resolveDisprove(s, out, card, !pending.auto, ctx.now);
      return null;
    }
    case 'POST_THEORY':
      log(s, out, { type: 'turnEnded', player: s.turn.playerId, reason: 'timeout' });
      advanceTurn(s, out, ctx.now);
      return null;
    default:
      return err('NOT_DUE', 'Nothing has timed out yet.');
  }
}

function skipTurn(s: GameState, out: LogEntry[], actor: PlayerId, ctx: ActionContext): EngineError | null {
  if (actor !== SYSTEM) return err('NOT_ALLOWED', 'Only the server can do that.');
  if (s.phase === 'TURN') {
    log(s, out, { type: 'turnSkipped', player: s.turn.playerId, reason: 'away' });
  } else if (s.phase === 'POST_THEORY') {
    log(s, out, { type: 'turnEnded', player: s.turn.playerId, reason: 'away' });
  } else {
    return err('WRONG_PHASE', 'Can only skip a turn while the active player is deciding.');
  }
  advanceTurn(s, out, ctx.now);
  return null;
}

function playerLeft(s: GameState, out: LogEntry[], actor: PlayerId, playerId: unknown, ctx: ActionContext): EngineError | null {
  if (actor !== SYSTEM) return err('NOT_ALLOWED', 'Only the server can do that.');
  const p = typeof playerId === 'string' ? findPlayer(s, playerId) : undefined;
  if (!p) return err('NOT_A_PLAYER', 'No such player.');
  if (p.left) return err('NOT_ALLOWED', 'That player has already left.');

  p.left = true;
  p.pipTurns = 0;
  log(s, out, { type: 'playerLeft', player: p.id, cards: [...p.hand] });

  if (s.players.filter((x) => !x.left).length < 2) {
    endGame(s, out, 'abandoned', null);
    return null;
  }
  if (checkColdCase(s, out)) return null;

  if (s.phase === 'AWAITING_DISPROVE' && s.pending) {
    if (s.pending.theorist === p.id) {
      s.pending = null;
      log(s, out, { type: 'turnEnded', player: p.id, reason: 'away' });
      advanceTurn(s, out, ctx.now);
    } else if (s.pending.disprover === p.id) {
      const valid = s.pending.validCards;
      resolveDisprove(s, out, valid[ctx.rng.int(valid.length)]!, true, ctx.now);
    }
    return null;
  }
  if ((s.phase === 'TURN' || s.phase === 'POST_THEORY') && s.turn.playerId === p.id) {
    if (s.phase === 'TURN') log(s, out, { type: 'turnSkipped', player: p.id, reason: 'away' });
    else log(s, out, { type: 'turnEnded', player: p.id, reason: 'away' });
    advanceTurn(s, out, ctx.now);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveDisprove(s: GameState, out: LogEntry[], card: CardId, timedOut: boolean, now: number): void {
  const pending = s.pending!;
  const event: GameEvent = { type: 'disproved', by: pending.disprover, to: pending.theorist, card };
  if (timedOut) event.timedOut = true;
  log(s, out, event, { for: [pending.disprover, pending.theorist], fields: ['card'] });
  s.lastTheory = { theorist: pending.theorist, theory: pending.theory, disprover: pending.disprover, card };
  s.pending = null;
  enterPostTheory(s, now);
}

function enterPostTheory(s: GameState, now: number): void {
  s.phase = 'POST_THEORY';
  s.turn.deadline = turnDeadline(s, now);
}

function turnDeadline(s: GameState, now: number): number | null {
  return s.settings.turnSeconds > 0 ? now + s.settings.turnSeconds * 1000 : null;
}

function startTurn(s: GameState, out: LogEntry[], playerId: PlayerId, now: number): void {
  s.phase = 'TURN';
  s.pending = null;
  s.lastTheory = null;
  s.turn = { playerId, number: s.turn.number + 1, deadline: turnDeadline(s, now) };
  log(s, out, { type: 'turnStarted', player: playerId, turn: s.turn.number });
}

/** Pass the turn clockwise, skipping players who left, are locked out, or are serving a PIP. */
function advanceTurn(s: GameState, out: LogEntry[], now: number): void {
  const n = s.players.length;
  let idx = s.players.findIndex((p) => p.id === s.turn.playerId);
  // Each PIP player can be passed at most PIP_TURNS times before they're eligible again.
  for (let step = 0; step < n * (PIP_TURNS + 1) + 1; step++) {
    idx = (idx + 1) % n;
    const p = s.players[idx]!;
    if (p.left || isLockedOut(p)) continue;
    if (p.pipTurns > 0) {
      p.pipTurns -= 1;
      log(s, out, { type: 'turnSkipped', player: p.id, reason: 'pip', pipLeft: p.pipTurns });
      continue;
    }
    startTurn(s, out, p.id, now);
    return;
  }
  endGame(s, out, 'cold', null);
}

/** Ends the game if every remaining player is locked out. */
function checkColdCase(s: GameState, out: LogEntry[]): boolean {
  const remaining = s.players.filter((p) => !p.left);
  if (remaining.length > 0 && remaining.every(isLockedOut)) {
    endGame(s, out, 'cold', null);
    return true;
  }
  return false;
}

function endGame(s: GameState, out: LogEntry[], reason: GameOverReason, winner: PlayerId | null): void {
  s.phase = 'GAME_OVER';
  s.pending = null;
  s.turn.deadline = null;
  s.result = { reason, winner };
  log(s, out, { type: 'gameOver', reason, winner, answer: { ...s.answer } });
}

function requirePlayer(s: GameState, actor: PlayerId): EngineError | null {
  const p = findPlayer(s, actor);
  if (!p) return err('NOT_A_PLAYER', "You're not playing in this game.");
  if (p.left) return err('NOT_A_PLAYER', "You've left this game.");
  return null;
}

function requireActiveTurn(s: GameState, actor: PlayerId, phases: GameState['phase'][]): EngineError | null {
  const e = requirePlayer(s, actor);
  if (e) return e;
  if (s.turn.playerId !== actor) return err('NOT_YOUR_TURN', "It's not your turn.");
  if (!phases.includes(s.phase)) return err('WRONG_PHASE', "You can't do that right now.");
  return null;
}

/** Exactly one card per active category, each from the right category. */
export function validateSelection(s: Pick<GameState, 'caseId' | 'categories'>, raw: unknown): Selection | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const keys = Object.keys(input);
  if (keys.length !== s.categories.length) return null;
  const c = getCase(s.caseId);
  const sel: Selection = {};
  for (const catId of s.categories) {
    const cardId = input[catId];
    if (typeof cardId !== 'string') return null;
    const cat = c.categories.find((k) => k.id === catId);
    if (!cat || !cat.cards.some((k) => k.id === cardId)) return null;
    sel[catId] = cardId;
  }
  return sel;
}

function log(s: GameState, out: LogEntry[], event: GameEvent, secret?: LogEntry['secret']): void {
  s.seq += 1;
  const entry: LogEntry = { seq: s.seq, turn: s.turn.number, event };
  if (secret) entry.secret = secret;
  s.log.push(entry);
  out.push(entry);
}

function err(code: EngineErrorCode, message: string): EngineError {
  return { code, message };
}

function fail(code: EngineErrorCode, message: string): ApplyResult {
  return { error: err(code, message) };
}
