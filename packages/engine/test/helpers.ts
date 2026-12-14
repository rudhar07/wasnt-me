import { expect } from 'vitest';
import {
  applyAction,
  createGame,
  DEFAULT_SETTINGS,
  gameCase,
  clone,
  activeCategories,
  seededRng,
  SYSTEM,
  type Action,
  type ActionContext,
  type CardId,
  type GameState,
  type PlayerId,
  type PlayerInit,
  type Rng,
  type Selection,
  type Settings,
} from '../src/index';

export const NAMES = ['Arjun', 'Priya', 'Rahul', 'Meera', 'Kabir', 'Zoya'];

export function makePlayers(n: number): PlayerInit[] {
  return NAMES.slice(0, n).map((name, i) => ({
    id: `p${i + 1}`,
    name,
    avatar: { emoji: '🦊', color: '#ff5a36' },
  }));
}

/** The classic deal (Even deal off) unless a test asks for it: most tests rig or count hands. */
export function settings(over: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, evenDeal: false, ...over };
}

export function ctx(now = 0, rng: Rng = seededRng(1)): ActionContext {
  return { now, rng };
}

export function newGame(n = 4, over: Partial<Settings> = {}, seed = 1, now = 0): GameState {
  return createGame(settings(over), makePlayers(n), seededRng(seed), now);
}

/** Apply an action and fail the test if the engine rejects it. */
export function act(state: GameState, actor: PlayerId, action: Action, now = 0, rng: Rng = seededRng(7)): GameState {
  const r = applyAction(state, actor, action, { now, rng });
  if ('error' in r) throw new Error(`Unexpected engine error ${r.error.code}: ${r.error.message}`);
  return r.state;
}

/** Leaker mode: let honest "can't" steps and sent lies go public, up to the next real decision. */
export function skipPasses(state: GameState): GameState {
  let s = state;
  while (s.phase === 'AWAITING_DISPROVE' && s.pending && (s.pending.validCards.length === 0 || s.pending.lied)) {
    s = act(s, SYSTEM, { type: 'timeout' }, s.pending.deadline);
  }
  return s;
}

export function expectError(state: GameState, actor: PlayerId, action: Action, code: string, now = 0): void {
  const r = applyAction(state, actor, action, ctx(now));
  expect('error' in r ? r.error.code : 'ok').toBe(code);
}

/**
 * Overwrite a game with a hand-built deal so tests can reason about exact cards.
 * Starts at the given player's turn (turn 1).
 */
export function rig(
  state: GameState,
  opts: { hands: Record<PlayerId, CardId[]>; answer: Selection; faceUp?: CardId[]; turn: PlayerId; now?: number },
): GameState {
  const s = clone(state);
  for (const p of s.players) {
    p.hand = [...(opts.hands[p.id] ?? [])];
    // Clues were generated for the original answer; drop them (tests add their own if needed).
    p.clues = [];
    p.logsUsed = 0;
  }
  s.answer = { ...opts.answer };
  s.faceUp = [...(opts.faceUp ?? [])];
  s.turn = {
    playerId: opts.turn,
    number: 1,
    deadline: s.settings.turnSeconds ? (opts.now ?? 0) + s.settings.turnSeconds * 1000 : null,
  };
  s.phase = 'TURN';
  s.pending = null;
  s.lastTheory = null;
  return s;
}

export function allActiveCards(state: GameState): CardId[] {
  const c = gameCase(state);
  return activeCategories(c, state.settings).flatMap((cat) => cat.cards.map((k) => k.id));
}

export function eventsOf(state: GameState, sinceSeq = 0) {
  return state.log.filter((e) => e.seq > sinceSeq).map((e) => e.event);
}

/**
 * A rigged 4-player Postmortem game without When (15 cards dealt, 3 each, 3 face-up).
 * Answer: intern / force_push / server_room.
 */
export function riggedFour(over: Partial<Settings> = {}): GameState {
  const base = newGame(4, { includeOptional: false, ...over });
  return rig(base, {
    answer: { who: 'intern', how: 'force_push', where: 'server_room' },
    hands: {
      p1: ['founder', 'rm_rf', 'pantry'],
      p2: ['tenx', 'friday_deploy', 'pingpong'],
      p3: ['pm', 'unpaid_bill', 'rooftop'],
      p4: ['designer', 'chai', 'boardroom'],
    },
    faceUp: ['dog', 'cable', 'nap_pod'],
    turn: 'p1',
  });
}
