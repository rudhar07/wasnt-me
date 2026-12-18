import {
  applyAction,
  categoryOfCard,
  createGame,
  DEFAULT_SETTINGS,
  getCase,
  seededRng,
  SYSTEM,
  viewFor,
  type GameState,
  type PlayerAction,
  type PlayerId,
  type Selection,
  type Settings,
} from '@wasnt-me/engine';
import type { RoomMember, RoomView } from '@wasnt-me/server/protocol';
import { describe, expect, it } from 'vitest';
import { applyIntents, confirmLate, count, expire, lapse, LATE_CONFIRM_MS, inFlight, INTENT_TTL_MS, isTracked, lateRefusal, makeIntent, nextExpiry, refuse, settle, settleReport, shownAnyway, type Intent, type ServerState, type TrackedMessage } from './optimistic';

const ids = ['p1', 'p2', 'p3', 'p4'];

function member(id: string, isHost = false): RoomMember {
  return { id, name: `N${id}`, avatar: { emoji: '🦊', color: '#FF5A36' }, role: 'player', connected: true, isHost, bot: null };
}

function room(over: Partial<RoomView> = {}): RoomView {
  return {
    code: 'ABCD',
    stage: 'lobby',
    you: { id: 'p1', role: 'player', isHost: true },
    hostId: 'p1',
    members: ids.map((id) => member(id, id === 'p1')),
    settings: { ...DEFAULT_SETTINGS },
    scoreboard: [],
    gamesPlayed: 0,
    hindsight: null,
    ...over,
  };
}

const lobby = (over: Partial<RoomView> = {}): ServerState => ({ room: room(over), game: null });

function newGame(over: Partial<Settings> = {}): GameState {
  return createGame(
    { ...DEFAULT_SETTINGS, ...over },
    ids.map((id) => ({ id, name: `N${id}`, avatar: { emoji: '🦊', color: '#FF5A36' } })),
    seededRng(3),
    1000,
  );
}

function act(s: GameState, actor: PlayerId, action: PlayerAction, now = 2000): GameState {
  const r = applyAction(s, actor, action, { now, rng: seededRng(9) });
  if ('error' in r) throw new Error(r.error.message);
  return r.state;
}

/** The game as `viewer` sees it, wrapped as a server view. */
const seen = (s: GameState, viewer: PlayerId): ServerState => ({ room: room({ stage: 'game', you: { id: viewer, role: 'player', isHost: viewer === 'p1' } }), game: viewFor(s, viewer) });

/** A theory only the next player can disprove, with one of their cards. */
function askNext(s: GameState): { theory: Selection; disprover: PlayerId; card: string } {
  const c = getCase(s.caseId);
  const at = s.players.findIndex((p) => p.id === s.turn.playerId);
  const next = s.players[(at + 1) % s.players.length]!;
  const card = next.hand.find((id) => s.categories.includes(categoryOfCard(c, id)!))!;
  return { theory: { ...s.answer, [categoryOfCard(c, card)!]: card }, disprover: next.id, card };
}

let seq = 0;
const intent = (msg: TrackedMessage, server: ServerState, at = 0): Intent => makeIntent(++seq, msg, server, at);

describe('lobby predictions', () => {
  it('merges settings at once and holds them until the server agrees', () => {
    const base = lobby();
    const i = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base);
    expect(applyIntents(base, [i], 0).room.settings.turnSeconds).toBe(30);
    // A view the server sent before reading the message still has the old value: keep it.
    expect(settle([i], base)).toEqual([i]);
    const after = lobby({ settings: { ...DEFAULT_SETTINGS, turnSeconds: 30 } });
    expect(settle([i], after)).toEqual([]);
  });

  it('never lets a stale view settle a later intent before an earlier one', () => {
    // 45 → 30 → back to 45. The old view (45) already "matches" the last tap.
    const base = lobby({ settings: { ...DEFAULT_SETTINGS, turnSeconds: 45 } });
    const a = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base);
    const b = intent({ type: 'updateSettings', settings: { turnSeconds: 45 } }, base);
    expect(settle([a, b], base)).toEqual([a, b]);
    expect(applyIntents(base, [a, b], 0).room.settings.turnSeconds).toBe(45);
    // The server's answer to the first: the second still shows on top of it.
    const mid = lobby({ settings: { ...DEFAULT_SETTINGS, turnSeconds: 30 } });
    const left = settle([a, b], mid);
    expect(left).toEqual([b]);
    expect(applyIntents(mid, left, 0).room.settings.turnSeconds).toBe(45);
    expect(settle(left, base)).toEqual([]);
  });

  it('takes a kicked player off the list', () => {
    const base = lobby();
    const i = intent({ type: 'kick', playerId: 'p3' }, base);
    expect(applyIntents(base, [i], 0).room.members.map((m) => m.id)).toEqual(['p1', 'p2', 'p4']);
    expect(settle([i], base)).toEqual([i]);
    expect(settle([i], lobby({ members: room().members.filter((m) => m.id !== 'p3') }))).toEqual([]);
  });

  it('drops lobby intents once the game has started or the host has changed', () => {
    const base = lobby();
    const i = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base);
    expect(settle([i], lobby({ stage: 'game' }))).toEqual([]);
    expect(settle([i], lobby({ you: { id: 'p1', role: 'player', isHost: false } }))).toEqual([]);
  });

  it('fakes nothing for start, only waits for the game', () => {
    const base = lobby();
    const i = intent({ type: 'start' }, base);
    expect(applyIntents(base, [i], 0)).toBe(base);
    expect(inFlight([i])).toEqual(['start']);
    expect(settle([i], base)).toEqual([i]);
    expect(settle([i], lobby({ stage: 'game' }))).toEqual([]);
  });
});

describe('adding bots', () => {
  const bot = (id: string): RoomMember => ({ ...member(id), name: `Bot ${id}`, bot: 'easy' });
  const withBots = (...extra: string[]) => lobby({ members: [...room().members, ...extra.map(bot)] });

  it('draws nothing but counts each bot on its way until it is seated', () => {
    const base = lobby();
    const a = intent({ type: 'addBot', level: 'easy' }, base);
    const b = makeIntent(++seq, { type: 'addBot', level: 'sharp' }, base, 0, [a]);
    expect(applyIntents(base, [a, b], 0)).toBe(base);
    expect(count([a, b], 'addBot')).toBe(2);
    expect(settle([a, b], base)).toEqual([a, b]);
    // The first arrives: one still on its way.
    expect(settle([a, b], withBots('b1'))).toEqual([b]);
    expect(settle([a, b], withBots('b1', 'b2'))).toEqual([]);
  });

  it('is not fooled by a bot kicked while another is arriving', () => {
    const before = withBots('b1');
    const a = intent({ type: 'addBot', level: 'easy' }, before);
    // b1 kicked and b2 seated: same total as before, but the new one is here.
    expect(settle([a], withBots('b2'))).toEqual([]);
    // b1 kicked, nothing new yet.
    expect(settle([a], lobby())).toEqual([a]);
  });

  it('a refused bot frees its seat without undoing anything else', () => {
    const base = lobby();
    const s = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base);
    const a = intent({ type: 'addBot', level: 'easy' }, base);
    const left = refuse([s, a], 'addBot');
    expect(left).toEqual([s]);
    expect(count(left, 'addBot')).toBe(0);
  });

  it('stops waiting once the game has started', () => {
    const a = intent({ type: 'addBot', level: 'easy' }, lobby());
    expect(settle([a], lobby({ stage: 'game' }))).toEqual([]);
  });
});

describe('disprove', () => {
  const s0 = newGame({ turnSeconds: 60 });
  const ask = askNext(s0);
  const asked = act(s0, s0.turn.playerId, { type: 'makeTheory', theory: ask.theory });

  it('shows exactly what the server will: the card shown and the theorist wrapping up', () => {
    const view = seen(asked, ask.disprover);
    expect(view.game!.pending?.disprover).toBe(ask.disprover);
    const i = intent({ type: 'disprove', card: ask.card }, view);
    const predicted = applyIntents(view, [i], 2000).game!;
    const real = viewFor(act(asked, ask.disprover, { type: 'disprove', card: ask.card }, 2000), ask.disprover);
    expect(predicted.phase).toBe(real.phase);
    expect(predicted.pending).toBeNull();
    expect(predicted.lastTheory).toEqual(real.lastTheory);
    expect(predicted.turn).toEqual(real.turn);
  });

  it('is settled by the view that closes the request, not by an older one', () => {
    const view = seen(asked, ask.disprover);
    const i = intent({ type: 'disprove', card: ask.card }, view);
    expect(settle([i], view)).toEqual([i]);
    expect(settle([i], seen(act(asked, ask.disprover, { type: 'disprove', card: ask.card }), ask.disprover))).toEqual([]);
  });

  it('never guesses a card the server would refuse', () => {
    const view = seen(asked, ask.disprover);
    const notMine = view.game!.me!.hand.find((c) => c !== ask.card) ?? 'nope';
    expect(applyIntents(view, [intent({ type: 'disprove', card: notMine }, view)], 0)).toBe(view);
    // Nor for someone who isn't being asked.
    const other = seen(asked, s0.turn.playerId);
    expect(applyIntents(other, [intent({ type: 'disprove', card: ask.card }, other)], 0)).toBe(other);
  });
});

describe('turn moves', () => {
  const s0 = newGame();
  const me = s0.turn.playerId;
  const ask = askNext(s0);

  it('fake nothing and wait for the turn to move on', () => {
    const view = seen(s0, me);
    for (const msg of [
      { type: 'makeTheory', theory: ask.theory },
      { type: 'accuse', accusation: ask.theory },
      { type: 'runLogs', category: 'who', attr: 'technical' },
    ] as TrackedMessage[]) {
      const i = intent(msg, view);
      expect(applyIntents(view, [i], 0)).toBe(view);
      expect(settle([i], view)).toEqual([i]);
    }
    const i = intent({ type: 'makeTheory', theory: ask.theory }, view);
    expect(settle([i], seen(act(s0, me, { type: 'makeTheory', theory: ask.theory }), me))).toEqual([]);
  });

  it('endTurn passes the turn on at once, exactly as the server will', () => {
    let s = act(s0, me, { type: 'makeTheory', theory: ask.theory });
    s = act(s, ask.disprover, { type: 'disprove', card: ask.card });
    // Someone after me is sitting out a PIP: they're passed and have one fewer turn to wait.
    const at = s.players.findIndex((p) => p.id === me);
    const next = s.players[(at + 1) % s.players.length]!;
    s = { ...s, players: s.players.map((p) => (p.id === next.id ? { ...p, pipTurns: 2 } : p)) };
    const view = seen(s, me);
    const predicted = applyIntents(view, [intent({ type: 'endTurn' }, view)], 5000).game!;
    const real = viewFor(act(s, me, { type: 'endTurn' }, 5000), me);
    expect(predicted.turn).toEqual(real.turn);
    expect(predicted.phase).toBe(real.phase);
    expect(predicted.players).toEqual(real.players);
    expect(predicted.pending).toEqual(real.pending);
    expect(predicted.lastTheory).toEqual(real.lastTheory);
    expect(predicted.turn.playerId).not.toBe(next.id);
    // Not my turn to end: nothing changes.
    const other = seen(s, ask.disprover);
    expect(applyIntents(other, [intent({ type: 'endTurn' }, other)], 5000)).toBe(other);
  });

  it('endTurn hands the turn straight back when nobody else can play', () => {
    let s = act(s0, me, { type: 'makeTheory', theory: ask.theory });
    s = act(s, ask.disprover, { type: 'disprove', card: ask.card });
    s = { ...s, players: s.players.map((p) => (p.id === me ? p : { ...p, wrongAccusations: 3 })) };
    // Only I am left who can play: the turn comes straight back to me (the engine does the same).
    const view = seen(s, me);
    const predicted = applyIntents(view, [intent({ type: 'endTurn' }, view)], 5000).game!;
    expect(predicted.turn).toEqual(viewFor(act(s, me, { type: 'endTurn' }, 5000), me).turn);
  });

  it('endTurn is settled when the next turn starts', () => {
    let s = act(s0, me, { type: 'makeTheory', theory: ask.theory });
    s = act(s, ask.disprover, { type: 'disprove', card: ask.card });
    const view = seen(s, me);
    const i = intent({ type: 'endTurn' }, view);
    expect(settle([i], view)).toEqual([i]);
    expect(settle([i], seen(act(s, me, { type: 'endTurn' }), me))).toEqual([]);
  });
});

describe('vote and lie (Leaker mode)', () => {
  it('marks my vote as cast, and keeps a changed-back vote on screen', () => {
    const base = seen(newGame(), 'p1');
    const g = base.game!;
    const open: ServerState = { ...base, game: { ...g, phase: 'GAME_OVER', vote: { open: true, deadline: null, voted: [], mine: null, votes: null, gone: [] } } };
    const a = intent({ type: 'vote', playerId: 'p2' }, open);
    expect(applyIntents(open, [a], 0).game!.vote).toMatchObject({ mine: 'p2', voted: ['p1'] });
    const votedP2: ServerState = { ...open, game: { ...open.game!, vote: { ...open.game!.vote!, voted: ['p1'], mine: 'p2' } } };
    // Changed my mind back to p3 before p2 came back.
    const b = intent({ type: 'vote', playerId: 'p3' }, open);
    expect(settle([a, b], open)).toEqual([a, b]);
    expect(applyIntents(votedP2, settle([a, b], votedP2), 0).game!.vote!.mine).toBe('p3');
    // The vote closed (everyone was in): nothing left to show.
    const closed: ServerState = { ...open, game: { ...open.game!, vote: { ...open.game!.vote!, open: false } } };
    expect(settle([b], closed)).toEqual([]);
  });

  it('a lie marks the request as passing without touching its secret deadline', () => {
    const base = seen(newGame(), 'p2');
    const g = base.game!;
    const pending = { theorist: 'p1', theory: {}, disprover: 'p2', deadline: 9999, validCards: ['x'], auto: false, canLie: true, lieUntil: 5000, lied: false };
    const v: ServerState = { ...base, game: { ...g, phase: 'AWAITING_DISPROVE', pending, me: { ...g.me!, isLeaker: true, leaksLeft: 2 } } };
    const i = intent({ type: 'lie' }, v);
    const out = applyIntents(v, [i], 0).game!;
    expect(out.pending).toMatchObject({ lied: true, canLie: false, deadline: 9999 });
    expect(out.me!.leaksLeft).toBe(1);
    expect(settle([i], v)).toEqual([i]);
    expect(settle([i], { ...v, game: { ...v.game!, pending: { ...pending, lied: true, canLie: false } } })).toEqual([]);
  });
});

describe('refusals', () => {
  it('take back only the move refused, not an unrelated one in flight', () => {
    const base = lobby();
    const setting = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base);
    const kick = intent({ type: 'kick', playerId: 'p3' }, base);
    // "Can't kick that player": the new turn timer stays on screen.
    const left = refuse([setting, kick], 'kick');
    expect(left).toEqual([setting]);
    expect(applyIntents(base, left, 0).room.settings.turnSeconds).toBe(30);
  });

  it('blame the oldest move of that kind', () => {
    const base = lobby();
    const a = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base);
    const b = intent({ type: 'updateSettings', settings: { turnSeconds: 60 } }, base);
    expect(refuse([a, b], 'updateSettings')).toEqual([b]);
  });

  it('leave everything when the refused message is not one that is tracked', () => {
    const base = lobby();
    const a = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base);
    const list = [a];
    expect(refuse(list, 'join')).toBe(list);
    expect(refuse(list, 'kick')).toBe(list);
  });

  it('take back everything when the server does not say what it refused', () => {
    const base = lobby();
    const a = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base);
    const b = intent({ type: 'kick', playerId: 'p3' }, base);
    expect(refuse([a, b], undefined)).toEqual([]);
  });
});

describe('a move that loses to the clock', () => {
  const s0 = newGame({ turnSeconds: 30 });
  const me = s0.turn.playerId;
  const view = seen(s0, me);
  // The server's clock ran out before the move arrived: the turn moved on without it.
  const timedOut = applyAction(s0, SYSTEM, { type: 'timeout' }, { now: 40_000, rng: seededRng(9) });
  if ('error' in timedOut) throw new Error(timedOut.error.message);
  const after = seen(timedOut.state, me);

  it('really is refused by the server once the clock has run out', () => {
    const r = applyAction(timedOut.state, me, { type: 'endTurn' }, { now: 40_001, rng: seededRng(9) });
    expect('error' in r && r.error.code).toBe('NOT_YOUR_TURN');
  });

  it('is let go of by the timeout view, but remembered as not sure', () => {
    expect(after.game!.turn.number).not.toBe(view.game!.turn.number);
    const i = intent({ type: 'endTurn' }, view, 1000);
    const r = settleReport([i], after);
    expect(r.kept).toEqual([]);
    expect(r.overtaken).toEqual([i]);
  });

  it('so its "not your turn" refusal is told apart as late', () => {
    const i = intent({ type: 'endTurn' }, view, 1000);
    expect(lateRefusal([], [i], 'endTurn', 'NOT_YOUR_TURN', 2000)).toBe(i);
    // Old servers don't say which message: any recent turn move will do.
    expect(lateRefusal([], [i], undefined, 'NOT_YOUR_TURN', 2000)).toBe(i);
  });

  it('but not when it is a different move, a different error, too long ago, or one still pending', () => {
    const i = intent({ type: 'endTurn' }, view, 1000);
    expect(lateRefusal([], [i], 'accuse', 'NOT_YOUR_TURN', 2000)).toBeNull();
    expect(lateRefusal([], [i], 'endTurn', 'INVALID_SELECTION', 2000)).toBeNull();
    expect(lateRefusal([], [i], 'endTurn', 'NOT_YOUR_TURN', 1000 + INTENT_TTL_MS)).toBeNull();
    const again = intent({ type: 'endTurn' }, after, 1500);
    expect(lateRefusal([again], [i], 'endTurn', 'NOT_YOUR_TURN', 2000)).toBeNull();
  });

  it('lobby moves are never in doubt', () => {
    const base = lobby();
    const i = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base);
    expect(settleReport([i], lobby({ settings: { ...DEFAULT_SETTINGS, turnSeconds: 30 } })).overtaken).toEqual([]);
  });
});

describe('tapping my only card just as it shows itself', () => {
  const s0 = newGame();
  const { theory, disprover, card } = askNext(s0);
  const asked = act(s0, s0.turn.playerId, { type: 'makeTheory', theory });
  const view = seen(asked, disprover);
  const due = applyAction(asked, SYSTEM, { type: 'timeout' }, { now: asked.pending!.deadline, rng: seededRng(9) });
  if ('error' in due) throw new Error(due.error.message);
  const after = seen(due.state, disprover);
  const tap = intent({ type: 'disprove', card }, view, 1000);

  it('is refused, but the card I tapped is the one everyone saw me show', () => {
    expect(asked.pending!.auto).toBe(true);
    expect(settleReport([tap], after).overtaken).toEqual([tap]);
    expect(shownAnyway(tap, after)).toBe(true);
    // Still so once the theorist has moved on.
    expect(shownAnyway(tap, seen(act(due.state, s0.turn.playerId, { type: 'endTurn' }), disprover))).toBe(true);
  });

  it('is worth a word when another card went, or my time ran out', () => {
    expect(shownAnyway(intent({ type: 'disprove', card: 'other' }, view), after)).toBe(false);
    const late = structuredClone(after);
    for (const l of late.game!.log) if (l.event.type === 'disproved') l.event.timedOut = true;
    expect(shownAnyway(tap, late)).toBe(false);
    expect(shownAnyway(intent({ type: 'endTurn' }, view), after)).toBe(false);
  });
});

describe('bookkeeping', () => {
  it('runs out after the TTL', () => {
    const base = lobby();
    const i = intent({ type: 'start' }, base, 100);
    expect(nextExpiry([i])).toBe(100 + INTENT_TTL_MS);
    expect(expire([i], 100 + INTENT_TTL_MS - 1)).toEqual([i]);
    expect(expire([i], 100 + INTENT_TTL_MS)).toEqual([]);
    expect(nextExpiry([])).toBeNull();
  });

  it('tracks only moves that have something to show or lock', () => {
    expect(isTracked({ type: 'ping' })).toBe(false);
    expect(isTracked({ type: 'leave' })).toBe(false);
    expect(isTracked({ type: 'addBot', level: 'easy' })).toBe(true);
    expect(isTracked({ type: 'endTurn' })).toBe(true);
  });
});

describe('a lobby change confirmed after it was given up on', () => {
  it('is told apart from one that really did not save', () => {
    const base = lobby();
    const i = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base, 0);
    // The 4s pass with no word: the screen flips back and the change is watched for a late answer.
    expect(expire([i], INTENT_TTL_MS)).toEqual([]);
    const lapsed = lapse([i]);
    expect(lapsed).toEqual([i]);
    // A view that still has the old value: still waiting.
    expect(confirmLate(lapsed, base, INTENT_TTL_MS + 100)).toEqual({ late: [], lapsed: [i] });
    // Then the server's view arrives with it: it went through after all.
    const done = lobby({ settings: { ...DEFAULT_SETTINGS, turnSeconds: 30 } });
    expect(confirmLate(lapsed, done, INTENT_TTL_MS + 500)).toEqual({ late: [i], lapsed: [] });
  });

  it('stops watching after a while, or once the change is moot', () => {
    const base = lobby();
    const i = intent({ type: 'updateSettings', settings: { turnSeconds: 30 } }, base, 0);
    const done = lobby({ settings: { ...DEFAULT_SETTINGS, turnSeconds: 30 } });
    expect(confirmLate([i], done, LATE_CONFIRM_MS)).toEqual({ late: [], lapsed: [] });
    expect(confirmLate([i], { ...done, room: { ...done.room, stage: 'game' } }, 1000)).toEqual({ late: [], lapsed: [] });
  });

  it('only watches lobby changes', () => {
    const base = lobby();
    const kick = intent({ type: 'kick', playerId: 'p2' }, base);
    const bot = intent({ type: 'addBot', level: 'easy' }, base);
    const start = intent({ type: 'start' }, base);
    const end = intent({ type: 'endTurn' }, base);
    expect(lapse([kick, bot, start, end])).toEqual([kick, bot]);
  });
});
