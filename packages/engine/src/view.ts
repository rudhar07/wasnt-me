import { DISPROVE_SECONDS, isLockedOut, LOGS_PER_GAME, MAX_WRONG_ACCUSATIONS, secretsRevealed } from './game';
import { clone } from './rng';
import type { GameEvent, GameState, LogEntry, PlayerId, PlayerView, ViewPending, ViewVote } from './types';

/**
 * The per-viewer projection of a game. This is the ONLY game data ever sent to a client.
 *
 * A viewer sees: their own hand, the face-up cards, hands of players who left,
 * the public log, the secret parts of log entries addressed to them, and the
 * answer only once the game is over. Once secrets are revealed (see secretsRevealed) everyone
 * also sees every hand and every secret log field, for the end-of-game case replay. Spectators (or unknown ids) get the public view.
 */
export function viewFor(state: GameState, viewerId: PlayerId | null): PlayerView {
  const me = viewerId ? state.players.find((p) => p.id === viewerId) : undefined;
  const isMe = (id: PlayerId | null | undefined): boolean => !!me && id === me.id;
  const over = state.phase === 'GAME_OVER';
  const revealed = secretsRevealed(state);
  const isLeaker = !!me && state.leaker === me.id;

  let pending: ViewPending | null = null;
  if (state.pending) {
    const p = state.pending;
    const isDisprover = isMe(p.disprover);
    pending = {
      theorist: p.theorist,
      theory: { ...p.theory },
      disprover: p.disprover,
      // Everyone else sees the nominal window so they can't tell an automatic (single-card) reveal apart.
      deadline: isDisprover ? p.deadline : p.startedAt + (p.window ?? DISPROVE_SECONDS * 1000),
      validCards: isDisprover ? [...p.validCards] : null,
      auto: isDisprover ? p.auto : null,
      canLie: isDisprover ? p.canLie : null,
      lieUntil: isDisprover ? (p.lieUntil ?? null) : null,
      lied: isDisprover ? !!p.lied : null,
    };
  }

  const lt = state.lastTheory;
  const lastTheory = lt
    ? {
        theorist: lt.theorist,
        theory: { ...lt.theory },
        disprover: lt.disprover,
        card: isMe(lt.theorist) || isMe(lt.disprover) ? lt.card : null,
      }
    : null;

  let vote: ViewVote | null = null;
  if (state.vote) {
    const v = state.vote;
    vote = {
      open: v.open,
      deadline: v.deadline,
      voted: Object.keys(v.votes),
      mine: me ? (v.votes[me.id] ?? null) : null,
      votes: v.open ? null : { ...v.votes },
      gone: [...(v.gone ?? [])],
    };
  }

  return {
    gameId: state.id,
    caseId: state.caseId,
    settings: { ...state.settings },
    categories: [...state.categories],
    phase: state.phase,
    me: me
      ? {
          id: me.id,
          hand: [...me.hand],
          left: me.left,
          clues: clone(me.clues),
          isLeaker,
          leaksLeft: isLeaker ? state.leaksLeft : 0,
        }
      : null,
    players: state.players.map((p, seat) => ({
      id: p.id,
      name: p.name,
      avatar: { ...p.avatar },
      seat,
      handCount: p.hand.length,
      pipTurns: p.pipTurns,
      wrongAccusations: p.wrongAccusations,
      lockedOut: isLockedOut(p),
      left: p.left,
      logsUsed: p.logsUsed,
      bot: p.bot,
      revealedHand: p.left ? [...p.hand] : null,
      finalHand: p.left || revealed ? [...p.hand] : null,
    })),
    faceUp: [...state.faceUp],
    extras: [...(state.extras ?? [])],
    turn: { ...state.turn },
    pending,
    lastTheory,
    log: state.log.map((entry) => redact(entry, me?.id ?? null, revealed)),
    answer: over ? { ...state.answer } : null,
    result: state.result ? { ...state.result } : null,
    leakerMode: state.settings.leakerMode,
    leaker: revealed ? state.leaker : null,
    vote,
    scores: state.scores ? { ...state.scores } : null,
  };
}

/**
 * Once secrets are revealed (game over and, in Leaker mode, voting closed) every secret field
 * goes public: who showed which card, what each log run asked and got, and the Leaker's lies.
 * That's what the "How it was solved" replay walks through. Before then, only the listed players.
 */
function redact(entry: LogEntry, viewer: PlayerId | null, revealed: boolean): LogEntry {
  const event = clone(entry.event);
  const entitled = (viewer && entry.secret?.for.includes(viewer)) || revealed;
  if (entry.secret && !entitled) {
    const e = event as unknown as Record<string, unknown>;
    for (const field of entry.secret.fields) delete e[field];
  }
  // The `secret` marker itself is server bookkeeping and never leaves the engine.
  return { seq: entry.seq, turn: entry.turn, event: event as GameEvent };
}

export interface AvailableActions {
  makeTheory: boolean;
  accuse: boolean;
  endTurn: boolean;
  disprove: boolean;
  /** Leaker mode: you're the disprover and may pretend you can't. */
  lie: boolean;
  /** Leaker mode: the post-game vote is open and you can vote. */
  vote: boolean;
  runLogs: boolean;
  /** Log runs this viewer has left. */
  logsLeft: number;
  /** Accusations this viewer has left (0 for spectators). */
  accusationsLeft: number;
}

/** What the viewer may do right now. UI gating only; the server re-validates everything. */
export function availableActions(view: PlayerView): AvailableActions {
  const me = view.me;
  const p = me ? view.players.find((x) => x.id === me.id) : undefined;
  const myTurn = !!me && !!p && !p.left && view.turn.playerId === me.id;
  const canAccuse = !!p && !p.lockedOut && p.pipTurns === 0;
  return {
    makeTheory: myTurn && view.phase === 'TURN',
    accuse: myTurn && canAccuse && (view.phase === 'TURN' || view.phase === 'POST_THEORY'),
    endTurn: myTurn && view.phase === 'POST_THEORY',
    // (A Leaker-mode "pass" step has no valid cards: there's nothing to do but wait.)
    disprove: !!me && view.phase === 'AWAITING_DISPROVE' && view.pending?.disprover === me.id && !!view.pending.validCards?.length && !view.pending.lied,
    lie: !!me && view.phase === 'AWAITING_DISPROVE' && view.pending?.disprover === me.id && !!view.pending.canLie,
    vote: !!me && !!p && !p.left && view.phase === 'GAME_OVER' && !!view.vote?.open && !view.vote.gone?.includes(me.id),
    runLogs: myTurn && view.phase === 'TURN' && !!p && p.logsUsed < LOGS_PER_GAME,
    logsLeft: p ? Math.max(0, LOGS_PER_GAME - p.logsUsed) : 0,
    accusationsLeft: p ? Math.max(0, MAX_WRONG_ACCUSATIONS - p.wrongAccusations) : 0,
  };
}
