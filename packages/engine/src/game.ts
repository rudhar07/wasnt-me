import { activeCategories, categoryOfCard, evenDealExtras, findCard, gameCase, getCase, sortCards, spareCards } from './case';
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
/**
 * Leaker mode: every "couldn't disprove" (honest or a lie) and every automatic single-card show
 * goes public 1.5–20 s after the player is asked, mostly early (see leakerPassDelay).
 */
export const LEAKER_PASS_MAX_MS = 20_000;
/**
 * Leaker mode: how long the Leaker may pretend after being asked. Long enough to read the theory
 * and decide, even in a first game, and still inside the time an honest pass can take.
 */
export const LEAKER_LIE_MS = 15_000;

/**
 * A Leaker-mode pass delay: 1.5–20 s (times ctx.timeScale), skewed short so honest passes stay
 * quick (median under 3 s, mean about 5 s), with a tail long enough that a slow lie still looks
 * like an honest pass (about one honest pass in eight takes 12 s or more). With `atLeastMs`, the
 * same draw limited to times from then on, so it is exactly how an honest pass that ran that
 * long ends.
 */
export function leakerPassDelay(ctx: ActionContext, atLeastMs = 0): number {
  const span = LEAKER_PASS_MAX_MS - AUTO_SHOW_MIN_MS;
  const u0 = Math.max(0, Math.min(1, (atLeastMs - AUTO_SHOW_MIN_MS) / span)) ** (1 / 4);
  const u = u0 + ((1 - u0) * ctx.rng.int(1001)) / 1000;
  return Math.round((AUTO_SHOW_MIN_MS + span * u ** 4) * (ctx.timeScale ?? 1));
}
export const PIP_TURNS = 2;
export const MAX_WRONG_ACCUSATIONS = 3;
/** Each player may run the logs this many times per game. */
export const LOGS_PER_GAME = 2;
/** Leaker mode needs at least this many players. */
export const LEAKER_MIN_PLAYERS = 4;
/** How many times the Leaker may pretend they can't disprove. */
export const LEAKER_LIES = 2;
/** How long the post-game vote stays open. */
export const VOTE_SECONDS = 60;
export const POINTS = { solved: 3, rightVote: 1, leakerFooledTable: 2 } as const;

/** Actor id for actions the server applies on its own (timeouts, players leaving). */
export const SYSTEM: PlayerId = '@system';

export const DEFAULT_SETTINGS: Settings = {
  caseId: 'postmortem',
  includeOptional: true,
  notebookMode: 'rookie',
  turnSeconds: 45,
  leakerMode: false,
  evenDeal: true,
  tipLevel: 'medium',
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

  // Even deal: put in the fewest spare cards (one per category, categories picked at random) that
  // share the cards out with none left over. Before the answer is drawn, so a spare can be it.
  const extras: CardId[] = [];
  const need = settings.evenDeal ? evenDealExtras(c, settings, players.length) : 0;
  if (need > 0) {
    const active = new Set(activeCategories(c, settings).map((cat) => cat.id));
    const spares = spareCards(c).filter((k) => active.has(categoryOfCard(c, k.id) ?? ''));
    extras.push(...sortCards(c, shuffle(spares, rng).slice(0, need).map((k) => k.id)));
  }
  const played = gameCase({ caseId: c.id, extras });
  const cats = activeCategories(played, settings);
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
  const leakerMode = settings.leakerMode && players.length >= LEAKER_MIN_PLAYERS;
  const state: GameState = {
    id: randomId(rng, 10),
    caseId: c.id,
    settings: { ...settings, leakerMode },
    categories: cats.map((cat) => cat.id),
    phase: 'TURN',
    players: players.map((p, i) => ({
      id: p.id,
      name: p.name,
      avatar: { ...p.avatar },
      bot: p.bot ?? null,
      hand: sortCards(c, hands[i]!),
      clues: [],
      logsUsed: 0,
      pipTurns: 0,
      wrongAccusations: 0,
      left: false,
    })),
    faceUp,
    extras,
    answer,
    turn: { playerId: players[firstIndex]!.id, number: 0, deadline: null },
    pending: null,
    lastTheory: null,
    log: [],
    result: null,
    seq: 0,
    leaker: null,
    leaksLeft: 0,
    vote: null,
    scores: null,
  };
  dealClues(state, played, rng);
  if (leakerMode) {
    state.leaker = players[rng.int(players.length)]!.id;
    state.leaksLeft = LEAKER_LIES;
  }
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
    case 'GAME_OVER':
      return state.vote?.open ? state.vote.deadline : null;
    default:
      return null;
  }
}

/** True once everything secret may be shown: the game is over and (in Leaker mode) the vote has closed. */
export function secretsRevealed(state: GameState): boolean {
  return state.phase === 'GAME_OVER' && !state.vote?.open;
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
  // After the game only the Leaker vote (and its timeout) can happen.
  if (
    state.phase === 'GAME_OVER' &&
    !(state.vote?.open && (action.type === 'vote' || action.type === 'timeout' || action.type === 'playerLeft'))
  ) {
    return fail('GAME_OVER', 'The game is over.');
  }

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
    case 'lie':
      err = lie(s, out, actor, ctx);
      break;
    case 'vote':
      err = vote(s, out, actor, action.playerId, ctx);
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
  askAround(s, out, actor, sel, disproveOrder(s, actor), ctx);
  return null;
}

/**
 * How long a disprove asked for now may take to pick a card: the usual 30 s, counted from the end
 * of the opening briefing if it's still up. Depends only on the time, never on anyone's cards,
 * so the longer clock others see gives nothing away.
 */
function disproveWindow(s: GameState, now: number): number {
  return DISPROVE_SECONDS * 1000 + Math.max(0, (s.briefingUntil ?? now) - now);
}

/** Ask each player in `order` until one has a matching card; otherwise nobody could disprove. */
function askAround(s: GameState, out: LogEntry[], theorist: PlayerId, sel: Selection, order: GamePlayer[], ctx: ActionContext): void {
  for (const p of order) {
    const valid = matchingCards(p, sel);
    if (valid.length === 0 && s.leaker === null) {
      log(s, out, { type: 'couldNotDisprove', player: p.id });
      continue;
    }
    if (valid.length === 0) {
      // Leaker mode: an honest "can't" goes through the same public "deciding" step as a
      // lie, and ends at a time drawn exactly like a lie's, so neither its shape nor its
      // timing gives a lie away.
      const passAt = ctx.now + leakerPassDelay(ctx);
      const windowMs = disproveWindow(s, ctx.now);
      s.pending = {
        theorist,
        theory: sel,
        disprover: p.id,
        validCards: [],
        startedAt: ctx.now,
        ...(windowMs !== DISPROVE_SECONDS * 1000 ? { window: windowMs } : {}),
        deadline: passAt,
        auto: true,
        canLie: false,
        passAt,
      };
      s.phase = 'AWAITING_DISPROVE';
      s.turn.deadline = null;
      return;
    }
    const canLie = p.id === s.leaker && s.leaksLeft > 0;
    // A single match is shown automatically, for the Leaker too: if theirs waited for the full
    // 30 s clock when anyone else's would have shown itself, the timing would out them. In
    // Leaker mode every single match lands in the same 1.5–20 s spread as a pass. A Leaker who
    // may still pretend gets the whole lie window to decide (showing or pretending sooner is
    // up to them); if they don't, their card goes at a time drawn the way an honest automatic
    // show that ran past the window would end, never on the dot.
    const auto = valid.length === 1;
    const lieUntil = ctx.now + Math.round(LEAKER_LIE_MS * (ctx.timeScale ?? 1));
    const windowMs = disproveWindow(s, ctx.now);
    const deadline = !auto
      ? ctx.now + windowMs
      : canLie
        ? ctx.now + leakerPassDelay(ctx, LEAKER_LIE_MS)
        : s.leaker !== null
          ? ctx.now + leakerPassDelay(ctx)
          : ctx.now + AUTO_SHOW_MIN_MS + ctx.rng.int(AUTO_SHOW_JITTER_MS + 1);
    s.pending = {
      theorist,
      theory: sel,
      disprover: p.id,
      validCards: valid,
      startedAt: ctx.now,
      ...(windowMs !== DISPROVE_SECONDS * 1000 ? { window: windowMs } : {}),
      deadline,
      auto,
      canLie,
      ...(canLie
        ? {
            passAt: ctx.now + leakerPassDelay(ctx),
            lieUntil,
          }
        : {}),
    };
    s.phase = 'AWAITING_DISPROVE';
    s.turn.deadline = null; // the turn clock pauses while someone else is deciding
    return;
  }

  log(s, out, { type: 'nobodyDisproved', player: theorist });
  s.lastTheory = { theorist, theory: sel, disprover: null, card: null };
  enterPostTheory(s, ctx.now);
}

/** The Leaker pretends they can't disprove. Looks exactly like a real "couldn't disprove" to everyone else. */
function lie(s: GameState, out: LogEntry[], actor: PlayerId, ctx: ActionContext): EngineError | null {
  if (s.phase !== 'AWAITING_DISPROVE' || !s.pending) return err('WRONG_PHASE', 'Nobody needs to disprove right now.');
  if (actor !== s.pending.disprover) return err('NOT_ALLOWED', "It's not you who has to show a card.");
  if (!s.pending.canLie || actor !== s.leaker || s.leaksLeft <= 0) return err('NOT_ALLOWED', "You can't do that.");
  if (s.pending.lieUntil !== undefined && ctx.now > s.pending.lieUntil) return err('NOT_ALLOWED', 'Too late to pretend now.');
  s.leaksLeft -= 1;
  // The lie goes public when an honest pass drawn at the start would have, or now if that's passed.
  s.pending.lied = true;
  s.pending.canLie = false;
  s.pending.deadline = Math.max(ctx.now, s.pending.passAt ?? ctx.now);
  if (ctx.now >= s.pending.deadline) finishLie(s, out, ctx);
  return null;
}

function finishLie(s: GameState, out: LogEntry[], ctx: ActionContext): void {
  const { theorist, theory, disprover } = s.pending!;
  s.pending = null;
  log(s, out, { type: 'couldNotDisprove', player: disprover, lie: true }, { for: [disprover], fields: ['lie'], revealAtEnd: true });
  askAfter(s, out, theorist, theory, disprover, ctx);
}

/** Leaker mode: the pending player honestly has none of the cards. */
function pass(s: GameState, out: LogEntry[], ctx: ActionContext): void {
  const { theorist, theory, disprover } = s.pending!;
  s.pending = null;
  log(s, out, { type: 'couldNotDisprove', player: disprover });
  askAfter(s, out, theorist, theory, disprover, ctx);
}

/** Carry on round the table after `after` (who may have just left, so go by seat). */
function askAfter(s: GameState, out: LogEntry[], theorist: PlayerId, theory: Selection, after: PlayerId, ctx: ActionContext): void {
  const n = s.players.length;
  const start = s.players.findIndex((p) => p.id === theorist);
  const offset = (s.players.findIndex((p) => p.id === after) - start + n) % n;
  const rest: GamePlayer[] = [];
  for (let k = offset + 1; k < n; k++) {
    const p = s.players[(start + k) % n]!;
    if (!p.left) rest.push(p);
  }
  askAround(s, out, theorist, theory, rest, ctx);
}

function vote(s: GameState, out: LogEntry[], actor: PlayerId, suspect: unknown, ctx: ActionContext): EngineError | null {
  if (s.phase !== 'GAME_OVER' || !s.vote?.open) return err('WRONG_PHASE', 'There is no vote right now.');
  const e = requirePlayer(s, actor);
  if (e) return e;
  if (s.vote.gone?.includes(actor)) return err('NOT_A_PLAYER', "You've left this game.");
  if (typeof suspect !== 'string' || suspect === actor || !findPlayer(s, suspect)) {
    return err('INVALID_SELECTION', 'Vote for another player.');
  }
  s.vote.votes[actor] = suspect;
  closeVoteIfAllIn(s, out);
  void ctx;
  return null;
}

/** Close the vote once everyone still here has voted. */
function closeVoteIfAllIn(s: GameState, out: LogEntry[]): void {
  const gone = new Set(s.vote!.gone ?? []);
  const voters = s.players.filter((p) => !p.left && !gone.has(p.id));
  if (voters.every((p) => s.vote!.votes[p.id])) closeVote(s, out);
}

function closeVote(s: GameState, out: LogEntry[]): void {
  const v = s.vote!;
  v.open = false;
  v.deadline = null;
  const scores = baseScores(s);
  const leaker = s.leaker!;
  let right = 0;
  let cast = 0;
  for (const [voter, suspect] of Object.entries(v.votes)) {
    if (voter === leaker) continue;
    cast += 1;
    if (suspect === leaker) {
      right += 1;
      scores[voter] = (scores[voter] ?? 0) + POINTS.rightVote;
    }
  }
  // The Leaker scores if most of the table guessed wrong.
  if (cast > 0 && right * 2 < cast) scores[leaker] = (scores[leaker] ?? 0) + POINTS.leakerFooledTable;
  s.scores = scores;
  log(s, out, { type: 'voteClosed', leaker, votes: { ...v.votes }, scores: { ...scores } });
}

function baseScores(s: GameState): Record<PlayerId, number> {
  const scores: Record<PlayerId, number> = Object.fromEntries(s.players.map((p) => [p.id, 0]));
  if (s.result?.winner) scores[s.result.winner] = (scores[s.result.winner] ?? 0) + POINTS.solved;
  return scores;
}

function disprove(s: GameState, out: LogEntry[], actor: PlayerId, card: unknown, ctx: ActionContext): EngineError | null {
  if (s.phase !== 'AWAITING_DISPROVE' || !s.pending) return err('WRONG_PHASE', 'Nobody needs to disprove right now.');
  if (actor !== s.pending.disprover) return err('NOT_ALLOWED', "It's not you who has to show a card.");
  if (s.pending.lied) return err('NOT_ALLOWED', 'You already said you can’t.');
  if (typeof card !== 'string' || !s.pending.validCards.includes(card)) {
    return err('INVALID_CARD', 'You can only show a card that matches the theory.');
  }
  resolveDisprove(s, out, card, null, ctx.now);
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
    endGame(s, out, 'solved', actor, ctx.now);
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

  if (checkColdCase(s, out, ctx.now)) return null;
  s.pending = null;
  advanceTurn(s, out, ctx.now);
  return null;
}

function runLogs(s: GameState, out: LogEntry[], actor: PlayerId, category: unknown, attr: unknown, ctx: ActionContext): EngineError | null {
  const e = requireActiveTurn(s, actor, ['TURN']);
  if (e) return e;
  const p = findPlayer(s, actor)!;
  if (p.logsUsed >= LOGS_PER_GAME) return err('NOT_ALLOWED', "You've already run the logs twice this game.");
  const c = gameCase(s);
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
      if (pending.lied) {
        finishLie(s, out, ctx);
        return null;
      }
      if (pending.validCards.length === 0) {
        pass(s, out, ctx);
        return null;
      }
      const card = pending.auto
        ? pending.validCards[0]!
        : pending.validCards[ctx.rng.int(pending.validCards.length)]!;
      resolveDisprove(s, out, card, pending.auto ? null : 'timedOut', ctx.now);
      return null;
    }
    case 'POST_THEORY':
      log(s, out, { type: 'turnEnded', player: s.turn.playerId, reason: 'timeout' });
      advanceTurn(s, out, ctx.now);
      return null;
    case 'GAME_OVER':
      if (!s.vote?.open) return err('NOT_DUE', 'Nothing has timed out yet.');
      closeVote(s, out);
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

  if (s.phase === 'GAME_OVER') {
    // Leaker vote: stop waiting for them, but keep their hand hidden until the reveal. With no
    // vote open (any other finished game) there is nothing left for them to leave.
    const v = s.vote;
    if (!v?.open) return err('GAME_OVER', 'The game is over.');
    if (v.gone?.includes(p.id)) return err('NOT_ALLOWED', 'That player has already left.');
    v.gone = [...(v.gone ?? []), p.id];
    closeVoteIfAllIn(s, out);
    return null;
  }

  p.left = true;
  p.pipTurns = 0;
  log(s, out, { type: 'playerLeft', player: p.id, cards: [...p.hand] });

  const remaining = s.players.filter((x) => !x.left);
  // Fewer than 2 players, or only bots left: nobody to play for.
  if (remaining.length < 2 || remaining.every((x) => x.bot)) {
    endGame(s, out, 'abandoned', null, ctx.now);
    return null;
  }
  if (checkColdCase(s, out, ctx.now)) return null;

  if (s.phase === 'AWAITING_DISPROVE' && s.pending) {
    if (s.pending.theorist === p.id) {
      // A lie still waiting to land is never told now: give the Leaker it back.
      if (s.pending.lied) s.leaksLeft += 1;
      s.pending = null;
      log(s, out, { type: 'turnEnded', player: p.id, reason: 'left' });
      advanceTurn(s, out, ctx.now);
    } else if (s.pending.disprover === p.id) {
      const valid = s.pending.validCards;
      if (s.pending.lied) {
        // The lie hasn't gone public, and their hand just went face-up: telling it now would
        // out them as the Leaker. Drop it (and give it back) and show a real card instead.
        s.leaksLeft += 1;
        s.pending.lied = false;
      }
      if (valid.length === 0) {
        pass(s, out, ctx);
        return null;
      }
      resolveDisprove(s, out, valid[ctx.rng.int(valid.length)]!, 'left', ctx.now);
    }
    return null;
  }
  if ((s.phase === 'TURN' || s.phase === 'POST_THEORY') && s.turn.playerId === p.id) {
    // `playerLeft` already says why; 'left' (not 'away') so the log doesn't add "X is away".
    log(s, out, { type: 'turnEnded', player: p.id, reason: 'left' });
    advanceTurn(s, out, ctx.now);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** `picked`: the card was chosen for the disprover because they ran out of time, or left. */
function resolveDisprove(s: GameState, out: LogEntry[], card: CardId, picked: 'timedOut' | 'left' | null, now: number): void {
  const pending = s.pending!;
  const event: GameEvent = { type: 'disproved', by: pending.disprover, to: pending.theorist, card };
  if (picked) event[picked] = true;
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
  endGame(s, out, 'cold', null, now);
}

/** Ends the game if every remaining player is locked out. */
function checkColdCase(s: GameState, out: LogEntry[], now: number): boolean {
  const remaining = s.players.filter((p) => !p.left);
  if (remaining.length > 0 && remaining.every(isLockedOut)) {
    endGame(s, out, 'cold', null, now);
    return true;
  }
  return false;
}

function endGame(s: GameState, out: LogEntry[], reason: GameOverReason, winner: PlayerId | null, now: number): void {
  s.phase = 'GAME_OVER';
  s.pending = null;
  s.turn.deadline = null;
  s.result = { reason, winner };
  log(s, out, { type: 'gameOver', reason, winner, answer: { ...s.answer } });
  // A Leaker who left mid-game had their hand put face-up, which gives them away (it holds a card
  // from a theory they "couldn't disprove"): a vote then would be decided before it opened.
  const leakerGone = s.players.some((p) => p.id === s.leaker && p.left);
  if (s.leaker && reason !== 'abandoned' && !leakerGone) {
    // Leaker mode: everyone votes before the Leaker (and their lies) are revealed.
    s.vote = { open: true, deadline: now + VOTE_SECONDS * 1000, votes: {} };
  } else {
    s.scores = baseScores(s);
    if (s.leaker) {
      s.vote = { open: false, deadline: null, votes: {} };
    }
  }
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
export function validateSelection(s: Pick<GameState, 'caseId' | 'categories' | 'extras'>, raw: unknown): Selection | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const keys = Object.keys(input);
  if (keys.length !== s.categories.length) return null;
  const c = gameCase(s);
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
