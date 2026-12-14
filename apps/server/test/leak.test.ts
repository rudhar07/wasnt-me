import { describe, expect, it } from 'vitest';
import {
  availableActions,
  clueCards,
  gameCase,
  fullCase,
  listCases,
  secretsRevealed,
  seededRng,
  type GameState,
  type PlayerId,
  type PlayerView,
  type Rng,
} from '@wasnt-me/engine';
import { RoomCore, type RoomSnapshot, type Transport } from '../src/room';
import { REACTIONS, type ServerMessage } from '../src/protocol';

/**
 * Whole rooms, played at random by several sockets (players, extra tabs, spectators, people who
 * left, anonymous lookers, bots), with drops, rejoins, restarts from a snapshot and rematches.
 * Every message the room sends (views, toasts, errors, reactions) is checked against what its
 * socket may know at that moment: no other hand, no card shown to someone else, no answer, no
 * Leaker, lie or vote until the game is over and the vote has closed.
 */

const AV = { emoji: '🦊', color: '#FF5A36' };

interface Peek {
  game: GameState | null;
  memberOf(connId: string): PlayerId | null;
}

/** Card ids `viewer` may see right now. */
function allowed(g: GameState, viewer: PlayerId | null): Set<string> {
  const ok = new Set<string>([...g.faceUp, ...(g.extras ?? [])]);
  const me = g.players.find((p) => p.id === viewer);
  me?.hand.forEach((c) => ok.add(c));
  me?.clues.forEach((clue) => clueCards(clue).forEach((c) => ok.add(c)));
  const revealed = secretsRevealed(g);
  for (const p of g.players) if (p.left || revealed) p.hand.forEach((c) => ok.add(c));
  for (const { event: e } of g.log) {
    if (e.type === 'theory') Object.values(e.theory).forEach((c) => ok.add(c));
    if (e.type === 'accused') Object.values(e.accusation).forEach((c) => ok.add(c));
    if (e.type === 'disproved' && e.card && ((me && (e.to === me.id || e.by === me.id)) || revealed)) ok.add(e.card);
  }
  if (g.phase === 'GAME_OVER') Object.values(g.answer).forEach((c) => ok.add(c));
  return ok;
}

function check(peek: Peek, connId: string, msg: ServerMessage): void {
  const g = peek.game;
  if (!g) return;
  const viewer = peek.memberOf(connId);
  const json = JSON.stringify(msg);
  const ok = allowed(g, viewer);
  const ids = fullCase(g.caseId).categories.flatMap((cat) => cat.cards.map((k) => k.id));
  for (const id of ids) {
    if (!ok.has(id) && json.includes(`"${id}"`)) throw new Error(`card ${id} reached ${viewer ?? 'anonymous'} (${msg.type}): ${json.slice(0, 400)}`);
  }
  if (secretsRevealed(g)) return;
  const isLeaker = !!viewer && viewer === g.leaker;
  if (!isLeaker && /"lie":true|"isLeaker":true|"lied":true/.test(json)) throw new Error(`a lie or the Leaker reached ${viewer}: ${json.slice(0, 400)}`);
  if (msg.type === 'view' && msg.game) {
    const v: PlayerView = msg.game;
    expect(v.leaker).toBeNull();
    expect(v.vote?.votes ?? null).toBeNull();
    for (const p of v.players) if (!p.left) expect(p.finalHand ?? null).toBeNull();
    if (!isLeaker) expect(v.me?.leaksLeft ?? 0).toBe(0);
    if (g.vote?.open) expect(msg.room.hindsight).toBeNull();
  }
}

class CheckingTransport implements Transport {
  peek: Peek | null = null;
  views = new Map<string, { game: PlayerView | null; you: PlayerId | null; isHost: boolean }>();
  sent = 0;
  closed = new Set<string>();
  deferred: Array<() => void> = [];
  send(id: string, msg: ServerMessage): void {
    this.sent++;
    if (this.peek) check(this.peek, id, msg);
    if (msg.type === 'view') this.views.set(id, { game: msg.game, you: msg.room.you?.id ?? null, isHost: !!msg.room.you?.isHost });
  }
  close(id: string): void {
    this.closed.add(id);
  }
  defer(fn: () => void): void {
    this.deferred.push(fn);
  }
}

function playRoom(seed: number): { games: number; revealed: number; lies: number; votes: number } {
  const rng: Rng = seededRng(seed);
  const pick = <T,>(xs: readonly T[]): T => xs[rng.int(xs.length)]!;
  const t = new CheckingTransport();
  let room = RoomCore.create('KXRT', 0, t, seededRng(seed + 1));
  const attach = (r: RoomCore) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const inner = r as any;
    t.peek = {
      get game() {
        return inner.s.game as GameState | null;
      },
      memberOf: (connId) => (inner.conns.get(connId)?.memberId as PlayerId | null | undefined) ?? null,
    };
  };
  attach(room);
  let now = 0;
  const people = ['Arjun', 'Priya', 'Rahul', 'Meera', 'Kabir', 'Zoya', 'Dev', 'Isha'];
  const token = (name: string) => `token-${name}-0123456789abcdef`;
  /** Open sockets: conn id -> whose token (null for an anonymous looker). */
  const open = new Map<string, string | null>();
  let nextConn = 0;
  const connect = (name: string | null) => {
    const id = `k${nextConn++}`;
    open.set(id, name);
    room.connect(id, now);
    if (name) room.receive(id, JSON.stringify({ type: 'join', token: token(name), name, avatar: AV }), now);
    return id;
  };
  const send = (id: string, msg: object) => room.receive(id, JSON.stringify(msg), now);
  const humans = 3 + rng.int(4);
  for (let i = 0; i < humans; i++) connect(people[i]!);
  const host = () => [...open.keys()].find((c) => t.views.get(c)?.isHost && !t.closed.has(c));
  const h = host()!;
  const cases = listCases();
  send(h, {
    type: 'updateSettings',
    settings: {
      caseId: pick(cases).id,
      leakerMode: rng.int(3) > 0,
      evenDeal: rng.int(4) > 0,
      includeOptional: rng.int(2) === 0,
      turnSeconds: pick([0, 45, 60, 90] as const),
    },
  });
  for (let b = rng.int(3); b > 0; b--) send(h, { type: 'addBot', level: pick(['easy', 'sharp'] as const) });
  send(h, { type: 'start' });

  let games = 0;
  let revealed = 0;
  let lies = 0;
  let votes = 0;
  let seenGame: string | null = null;
  for (let step = 0; step < 900; step++) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = (room as any).s.game as GameState | null;
    if (g && g.id !== seenGame) {
      seenGame = g.id;
      games++;
    }
    if (g && secretsRevealed(g)) revealed++;
    if (g?.pending?.lied) lies++;
    if (g?.vote?.open) votes++;
    const conns = [...open.keys()].filter((c) => !t.closed.has(c));
    const roll = rng.int(100);
    if (roll < 12) {
      now += rng.int(25_000);
      room.tick(now);
    } else if (roll < 14 && conns.length) {
      const c = pick(conns);
      open.delete(c);
      room.disconnect(c, now);
    } else if (roll < 17) {
      connect(pick(people));
    } else if (roll < 18) {
      connect(null);
    } else if (roll < 19 && conns.length) {
      send(pick(conns), { type: 'leave' });
    } else if (roll < 20) {
      // The Durable Object is evicted and comes back from its last save: every socket is gone.
      const snap: RoomSnapshot = room.snapshot();
      t.deferred = [];
      room = RoomCore.restore(JSON.parse(JSON.stringify(snap)), now, t, seededRng(seed + step));
      attach(room);
      open.clear();
    } else if (roll < 24 && conns.length) {
      send(pick(conns), { type: 'react', reaction: pick(REACTIONS) });
    } else if (roll < 26 && t.deferred.length) {
      t.deferred.shift()!();
    } else if (conns.length) {
      const c = pick(conns);
      const v = t.views.get(c);
      const gv = v?.game;
      if (!gv) {
        if (v?.isHost) send(c, { type: 'start' });
        continue;
      }
      if (gv.phase === 'GAME_OVER' && v.isHost && !gv.vote?.open && rng.int(3) === 0) {
        send(c, { type: 'rematch' });
        continue;
      }
      const can = availableActions(gv);
      const gc = gameCase(gv);
      const sel = () => Object.fromEntries(gv.categories.map((cat) => [cat, pick(gc.categories.find((k) => k.id === cat)!.cards).id]));
      const options: object[] = [];
      if (can.makeTheory) options.push({ type: 'makeTheory', theory: sel() }, { type: 'makeTheory', theory: sel() });
      if (can.accuse && rng.int(4) === 0) options.push({ type: 'accuse', accusation: sel() });
      if (can.endTurn) options.push({ type: 'endTurn' });
      if (can.disprove) options.push({ type: 'disprove', card: pick(gv.pending!.validCards!) });
      if (can.lie) options.push({ type: 'lie' });
      if (can.runLogs) {
        const catId = pick(gv.categories);
        const cat = gc.categories.find((k) => k.id === catId)!;
        options.push({ type: 'runLogs', category: cat.id, attr: pick(cat.attributes).id });
      }
      if (can.vote) options.push({ type: 'vote', playerId: pick(gv.players.filter((p) => p.id !== gv.me?.id)).id });
      // Junk and out-of-turn moves must be refused without giving anything away either.
      options.push({ type: pick(['lie', 'disprove', 'endTurn', 'vote']), card: 'x', playerId: 'nobody' });
      send(c, pick(options));
    }
  }
  return { games, revealed, lies, votes };
}

describe('hidden information through whole rooms (randomised)', () => {
  it('the check itself catches a hand sent to the wrong socket', () => {
    const t = new CheckingTransport();
    const room = RoomCore.create('KXRT', 0, t, seededRng(3));
    for (const [i, name] of ['Arjun', 'Priya', 'Rahul'].entries()) {
      room.connect(`c${i}`, 0);
      room.receive(`c${i}`, JSON.stringify({ type: 'join', token: `token-${name}-0123456789abcdef`, name, avatar: AV }), 0);
    }
    room.receive('c0', JSON.stringify({ type: 'start' }), 0);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const inner = room as any;
    const g = inner.s.game as GameState;
    const peek: Peek = { game: g, memberOf: (c) => inner.conns.get(c)?.memberId ?? null };
    const mine = allowed(g, peek.memberOf('c0'));
    const secret = g.players.flatMap((p) => p.hand).find((c) => !mine.has(c))!;
    expect(secret).toBeDefined();
    expect(() => check(peek, 'c0', { type: 'react', from: secret, reaction: 'gasp' })).toThrow(/reached/);
    expect(() => check(peek, 'c0', { type: 'toast', message: 'Hello', tone: 'info' })).not.toThrow();
  });

  it('no message to any socket carries a secret it may not see yet', () => {
    const total = { games: 0, revealed: 0, lies: 0, votes: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const r = playRoom(seed);
      for (const k of Object.keys(total) as Array<keyof typeof total>) total[k] += r[k];
    }
    // The walk really does reach rematches, hidden lies, open votes and reveals, not just openings.
    expect(total.games).toBeGreaterThan(100);
    expect(total.lies).toBeGreaterThan(0);
    expect(total.votes).toBeGreaterThan(0);
    expect(total.revealed).toBeGreaterThan(0);
  }, 120_000);
});
