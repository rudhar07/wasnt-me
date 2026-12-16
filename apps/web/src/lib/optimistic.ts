// Optimistic updates: the screen reacts the moment you act, and the server's next word settles it.
//
// Every move you send becomes an *intent* until a server view shows it took effect (confirmed),
// shows the moment for it has passed (moot), or something says it failed: an error, the socket
// closing, or no word for a few seconds. What's on screen is the server's last view with the
// pending intents applied on top.
//
// Only what this client can know for sure is predicted: your own settings, a kick, the card you
// show, your vote, whose turn comes after you end yours (seat order, PIPs and lock-outs are public). A bot you add isn't drawn (its name and look are the server's pick), but it is
// counted, so the lobby can hold its seat meanwhile (see `count`). Anything that hangs on hidden cards or the server's dice (who disproves, a
// log answer, whether an accusation is right, bots) is never faked; those intents change nothing
// on screen and only keep their buttons locked while they're in flight.
//
// Pure functions only, so it can be tested without a socket or React.
import { PIP_TURNS, type PlayerId, type PlayerView } from '@wasnt-me/engine';
import type { ClientMessage, ClientMessageType, RoomView } from '@wasnt-me/server/protocol';

export interface ServerState {
  room: RoomView;
  game: PlayerView | null;
}

/** Where the room was when an intent went out: a view that has moved past it settles the intent. */
interface Base {
  gameId: string | null;
  turn: number | null;
  phase: PlayerView['phase'] | null;
  /** addBot only: the bots already seated, and how many more were already on their way. */
  bots: { known: PlayerId[]; ahead: number } | null;
}

export interface Intent {
  id: number;
  msg: TrackedMessage;
  /** Local clock (Date.now()) when it was sent. */
  sentAt: number;
  base: Base;
}

/** Messages that become intents. join, leave and ping don't: they have nothing to show or lock. */
const TRACKED = [
  'updateSettings',
  'kick',
  'addBot',
  'disprove',
  'lie',
  'vote',
  'makeTheory',
  'runLogs',
  'endTurn',
  'accuse',
  'start',
  'rematch',
] as const satisfies readonly ClientMessageType[];
export type TrackedType = (typeof TRACKED)[number];
export type TrackedMessage = Extract<ClientMessage, { type: TrackedType }>;

/** How long an intent waits for the server before it's given up on and the screen snaps back. */
export const INTENT_TTL_MS = 4000;

export function isTracked(msg: ClientMessage): msg is TrackedMessage {
  return (TRACKED as readonly string[]).includes(msg.type);
}

/**
 * `pending`: the intents already in flight. Only an addBot looks at them: two quick taps are two
 * bots, and the second is done only once both have arrived.
 */
export function makeIntent(id: number, msg: TrackedMessage, server: ServerState, sentAt: number, pending: readonly Intent[] = []): Intent {
  const g = server.game;
  const bots =
    msg.type === 'addBot'
      ? { known: server.room.members.filter((m) => m.bot).map((m) => m.id), ahead: count(pending, 'addBot') }
      : null;
  return { id, msg, sentAt, base: { gameId: g?.gameId ?? null, turn: g?.turn.number ?? null, phase: g?.phase ?? null, bots } };
}

/** The game has moved on from where the intent was sent (another turn, phase or game, or none). */
function stepMoved(i: Intent, v: ServerState): boolean {
  const g = v.game;
  return !g || g.gameId !== i.base.gameId || g.turn.number !== i.base.turn || g.phase !== i.base.phase;
}

/** I'm still the one being asked to show a card for this turn. */
function askedMe(i: Intent, v: ServerState): boolean {
  const g = v.game;
  return !!g && !!g.me && !stepMoved(i, v) && g.pending?.disprover === g.me.id;
}

/** The server has done what the intent asked. */
function confirmed(i: Intent, v: ServerState): boolean {
  const m = i.msg;
  switch (m.type) {
    case 'updateSettings':
      return Object.entries(m.settings).every(([k, val]) => v.room.settings[k as keyof typeof m.settings] === val);
    case 'kick':
      return !v.room.members.some((x) => x.id === m.playerId);
    case 'addBot': {
      // Counted by new faces, not the total, so a bot kicked meanwhile can't hide one arriving.
      const b = i.base.bots;
      return !!b && v.room.members.filter((x) => x.bot && !b.known.includes(x.id)).length > b.ahead;
    }
    case 'disprove':
      return !askedMe(i, v);
    case 'lie':
      return !askedMe(i, v) || !!v.game?.pending?.lied;
    case 'vote':
      return v.game?.vote?.mine === m.playerId;
    case 'start':
      return v.room.stage === 'game';
    case 'rematch':
      return !v.game || v.game.gameId !== i.base.gameId;
    case 'makeTheory':
    case 'runLogs':
    case 'endTurn':
    case 'accuse':
      return stepMoved(i, v);
  }
}

/** The server can no longer do it (or has no reason to answer): drop it whatever came before it. */
function moot(i: Intent, v: ServerState): boolean {
  switch (i.msg.type) {
    case 'updateSettings':
    case 'kick':
    case 'addBot':
    case 'start':
      return v.room.stage !== 'lobby' || !v.room.you?.isHost;
    case 'vote':
      return !v.game || v.game.gameId !== i.base.gameId || !v.game.vote?.open;
    case 'rematch':
      return !v.room.you?.isHost;
    default:
      // Turn moves: moving on is what confirms them, so there's nothing extra to check.
      return false;
  }
}

/**
 * A new server view arrived: drop the intents it settles.
 *
 * Confirmation goes in order, oldest first, and stops at the first one still waiting. A view can
 * be one the server sent before it read your newest message, and it may already happen to match
 * a later intent (settings toggled back, a vote changed back): that must not drop the later one
 * while an earlier one is still on screen above it.
 */
export function settle(intents: readonly Intent[], view: ServerState): Intent[] {
  return settleReport(intents, view).kept;
}

/**
 * Moves whose only sign of success is the game moving on (or the vote closing). A clock running
 * out moves it on just the same, so one of these "settled" may still be refused a moment later.
 */
const MOVED_ON: ReadonlySet<TrackedType> = new Set<TrackedType>(['makeTheory', 'runLogs', 'endTurn', 'accuse', 'disprove', 'lie', 'vote']);

/**
 * `settle`, also returning the moves it let go of that it can't be sure went through (`overtaken`):
 * keep those for a few seconds, so a refusal that follows can be told apart (see `lateRefusal`).
 */
export function settleReport(intents: readonly Intent[], view: ServerState): { kept: Intent[]; overtaken: Intent[] } {
  const live = intents.filter((i) => !moot(i, view));
  let k = 0;
  while (k < live.length && confirmed(live[k]!, view)) k++;
  if (k === 0 && live.length === intents.length) return { kept: intents as Intent[], overtaken: [] };
  const kept = live.slice(k);
  const overtaken = intents.filter((i) => !kept.includes(i) && MOVED_ON.has(i.msg.type));
  return { kept, overtaken };
}

/** What the server says to a move that arrives after the game has moved on without it. */
const LATE_CODES: ReadonlySet<string> = new Set(['NOT_YOUR_TURN', 'WRONG_PHASE', 'NOT_ALLOWED', 'GAME_OVER']);

/**
 * A refusal of a move sent at the last instant: the server's clock ran out first, the timeout's
 * view settled the move as if it had gone through, and then the move itself arrived too late.
 * Returns that move (from `overtaken`, still recent at `now`) or null when the refusal is a real one,
 * including when a move of that kind is still `pending` (then it's that one being refused).
 */
export function lateRefusal(
  pending: readonly Intent[],
  overtaken: readonly Intent[],
  forType: ClientMessageType | undefined,
  code: string,
  now: number,
): Intent | null {
  if (!LATE_CODES.has(code)) return null;
  const match = (i: Intent) => (forType === undefined ? MOVED_ON.has(i.msg.type) : i.msg.type === forType);
  if (pending.some(match)) return null;
  return overtaken.find((i) => match(i) && now - i.sentAt < INTENT_TTL_MS) ?? null;
}

/**
 * A late refusal that changes nothing: the card I tapped is the very one the server had just shown
 * for me (my only match shows itself after a moment, and I was quicker to tap than to wait). Not
 * when the log says I ran out of time: then it's worth telling me so.
 */
export function shownAnyway(i: Intent, view: ServerState): boolean {
  const m = i.msg;
  const g = view.game;
  if (m.type !== 'disprove' || !g || g.gameId !== i.base.gameId) return false;
  return g.log.some(({ turn, event: e }) => turn === i.base.turn && e.type === 'disproved' && e.by === g.me?.id && e.card === m.card && !e.timedOut);
}

/**
 * The server refused a message: take that one move back and leave the rest on screen.
 *
 * `forType` is the kind of message refused (servers that say so). Refusals come back in the order
 * the messages went out, and anything earlier of the same kind that went through has been settled
 * by its view already, so it's the oldest intent of that kind. A refusal of something not tracked
 * (a join, a ping) takes nothing back. With no `forType` there's no telling which move failed, so
 * all of them go: the next view puts back whatever did go through.
 */
export function refuse(intents: readonly Intent[], forType: ClientMessageType | undefined): Intent[] {
  if (forType === undefined) return intents.length ? [] : (intents as Intent[]);
  const at = intents.findIndex((i) => i.msg.type === forType);
  return at < 0 ? (intents as Intent[]) : [...intents.slice(0, at), ...intents.slice(at + 1)];
}

/** Drops intents that have waited longer than INTENT_TTL_MS. */
export function expire(intents: readonly Intent[], now: number): Intent[] {
  const kept = intents.filter((i) => now - i.sentAt < INTENT_TTL_MS);
  return kept.length === intents.length ? (intents as Intent[]) : kept;
}

/** How long a lobby change given up on (or cut off by a dropped socket) can still be confirmed late. */
export const LATE_CONFIRM_MS = 30_000;

/** Lobby changes: undone on screen when they lapse, so a late "it did go through" is worth telling apart. */
const LATE_KINDS: ReadonlySet<TrackedType> = new Set<TrackedType>(['updateSettings', 'kick', 'addBot']);

/**
 * The lobby changes among `dropped` (intents just given up on, or lost with the socket) worth
 * keeping an eye on: a view may still show they went through.
 */
export function lapse(dropped: readonly Intent[]): Intent[] {
  return dropped.filter((i) => LATE_KINDS.has(i.msg.type));
}

/**
 * A new view against the changes given up on: which it shows went through after all (`late`:
 * the screen flips forward again, and that isn't a change that "didn't save"), and which are still
 * worth watching (`lapsed`). Moot ones and ones older than LATE_CONFIRM_MS at `now` are let go.
 */
export function confirmLate(lapsed: readonly Intent[], view: ServerState, now: number): { late: Intent[]; lapsed: Intent[] } {
  const late: Intent[] = [];
  const keep: Intent[] = [];
  for (const i of lapsed) {
    if (now - i.sentAt >= LATE_CONFIRM_MS || moot(i, view)) continue;
    (confirmed(i, view) ? late : keep).push(i);
  }
  return { late, lapsed: keep };
}

/** When the next intent runs out, or null if none are waiting. */
export function nextExpiry(intents: readonly Intent[]): number | null {
  return intents.length ? Math.min(...intents.map((i) => i.sentAt + INTENT_TTL_MS)) : null;
}

/** How many moves of one kind are in flight (bots on their way, say). */
export function count(intents: readonly Intent[], type: TrackedType): number {
  return intents.filter((i) => i.msg.type === type).length;
}

/** The kinds of move still in flight, for locking their buttons. */
export function inFlight(intents: readonly Intent[]): TrackedType[] {
  return [...new Set(intents.map((i) => i.msg.type))];
}

/**
 * The server's view with the pending intents applied, oldest first. `serverNow` is the server's
 * clock, for the one deadline a prediction has to set. Returns `server` itself when nothing changes.
 */
export function applyIntents(server: ServerState, intents: readonly Intent[], serverNow: number): ServerState {
  let out = server;
  for (const i of intents) out = applyOne(out, i.msg, serverNow);
  return out;
}

function applyOne(s: ServerState, m: TrackedMessage, serverNow: number): ServerState {
  const { room, game } = s;
  switch (m.type) {
    case 'updateSettings':
      if (room.stage !== 'lobby') return s;
      return { ...s, room: { ...room, settings: { ...room.settings, ...m.settings } } };
    case 'kick':
      if (room.stage !== 'lobby' || !room.members.some((x) => x.id === m.playerId)) return s;
      return { ...s, room: { ...room, members: room.members.filter((x) => x.id !== m.playerId) } };
    case 'disprove': {
      const p = game?.pending;
      const me = game?.me;
      // Only a card the server will take: anything else is going to be refused.
      if (!game || !me || !p || game.phase !== 'AWAITING_DISPROVE' || p.disprover !== me.id || p.lied || !p.validCards?.includes(m.card)) return s;
      // Exactly what the server does: the card goes to the theorist (both of us know it) and
      // the theorist's turn moves on to wrapping up, with a fresh turn clock.
      const secs = game.settings.turnSeconds;
      return {
        ...s,
        game: {
          ...game,
          phase: 'POST_THEORY',
          pending: null,
          lastTheory: { theorist: p.theorist, theory: p.theory, disprover: me.id, card: m.card },
          turn: { ...game.turn, deadline: secs > 0 ? serverNow + secs * 1000 : null },
        },
      };
    }
    case 'lie': {
      const p = game?.pending;
      const me = game?.me;
      if (!game || !me || !p || game.phase !== 'AWAITING_DISPROVE' || p.disprover !== me.id || !p.canLie || p.lied) return s;
      // When the pretend pass goes public is the server's secret: the deadline stays as it is.
      return {
        ...s,
        game: { ...game, pending: { ...p, lied: true, canLie: false }, me: { ...me, leaksLeft: Math.max(0, me.leaksLeft - 1) } },
      };
    }
    case 'endTurn':
      return endTurn(s, serverNow);
    case 'vote': {
      const v = game?.vote;
      const meId = game?.me?.id;
      if (!game || !v || !v.open || !meId || m.playerId === meId) return s;
      return { ...s, game: { ...game, vote: { ...v, mine: m.playerId, voted: v.voted.includes(meId) ? v.voted : [...v.voted, meId] } } };
    }
    default:
      // Hidden outcomes: shown only once the server says what happened.
      return s;
  }
}

/**
 * Ending my turn: exactly the engine's advanceTurn on public facts. The turn goes clockwise past
 * anyone who left or is locked out; a player on a PIP is passed and has one fewer turn to sit out.
 * If nobody could go the case goes cold, and that ending is left to the server to tell.
 */
function endTurn(s: ServerState, serverNow: number): ServerState {
  const game = s.game;
  const me = game?.me;
  if (!game || !me || game.phase !== 'POST_THEORY' || game.turn.playerId !== me.id) return s;
  const players = game.players.map((p) => ({ ...p }));
  const n = players.length;
  let idx = players.findIndex((p) => p.id === me.id);
  if (idx < 0) return s;
  for (let step = 0; step < n * (PIP_TURNS + 1) + 1; step++) {
    idx = (idx + 1) % n;
    const p = players[idx]!;
    if (p.left || p.lockedOut) continue;
    if (p.pipTurns > 0) {
      p.pipTurns -= 1;
      continue;
    }
    const secs = game.settings.turnSeconds;
    return {
      ...s,
      game: {
        ...game,
        players,
        phase: 'TURN',
        pending: null,
        lastTheory: null,
        turn: { playerId: p.id, number: game.turn.number + 1, deadline: secs > 0 ? serverNow + secs * 1000 : null },
      },
    };
  }
  return s;
}
