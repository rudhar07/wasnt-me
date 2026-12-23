import { describe, expect, it } from 'vitest';
import { AUTO_SHOW_MIN_MS, BOT_THINK_MS, clueCards, getCase, LEAKER_PASS_MAX_MS, seededRng, type GameState, type PlayerView } from '@wasnt-me/engine';
import {
  AWAY_SHOW_MS,
  AWAY_SKIP_MS,
  FIRST_TURN_GRACE_MS,
  HOST_HANDOVER_MS,
  REACT_BURST,
  REACT_REFILL_MS,
  RECONNECT_GRACE_MS,
  ROOM_TTL_MS,
  RoomCore,
  type Transport,
} from '../src/room';
import type { RoomView, ServerMessage } from '../src/protocol';
import { generateRoomCode, isBlockedCode } from '../src/codes';
import { parseClientMessage, sanitizeName } from '../src/protocol';
import type { AnalyticsEvent } from '../src/admin';

class FakeTransport implements Transport {
  sent = new Map<string, ServerMessage[]>();
  closed = new Map<string, number>();
  deferred: Array<() => void> = [];
  events: AnalyticsEvent[] = [];
  analytics(e: AnalyticsEvent): void {
    this.events.push(e);
  }
  defer(fn: () => void): void {
    this.deferred.push(fn);
  }
  flush(): number {
    let n = 0;
    while (this.deferred.length) {
      this.deferred.shift()!();
      n++;
    }
    return n;
  }
  send(id: string, msg: ServerMessage): void {
    if (!this.sent.has(id)) this.sent.set(id, []);
    this.sent.get(id)!.push(msg);
  }
  close(id: string, code: number): void {
    this.closed.set(id, code);
  }
  last(id: string): { room: RoomView; game: PlayerView | null } {
    const views = (this.sent.get(id) ?? []).filter((m) => m.type === 'view');
    const v = views.at(-1);
    if (!v || v.type !== 'view') throw new Error(`no view for ${id}`);
    return v;
  }
  errors(id: string): string[] {
    return (this.sent.get(id) ?? []).flatMap((m) => (m.type === 'error' ? [m.code] : []));
  }
  toasts(id: string): string[] {
    return (this.sent.get(id) ?? []).flatMap((m) => (m.type === 'toast' ? [m.message] : []));
  }
}

const AV = { emoji: '🦊', color: '#FF5A36' };
const tok = (name: string) => `token-${name.replace(/[^A-Za-z0-9]/g, '')}-0123456789abcdef`;

function setup(names = ['Arjun', 'Priya', 'Rahul'], now = 1_000) {
  const t = new FakeTransport();
  const room = RoomCore.create('KXRT', now, t, seededRng(42));
  const send = (conn: string, msg: object, at = now) => room.receive(conn, JSON.stringify(msg), at);
  const join = (conn: string, name: string, at = now, token = tok(name)) => {
    room.connect(conn, at);
    send(conn, { type: 'join', token, name, avatar: AV }, at);
  };
  names.forEach((n, i) => join(`c${i + 1}`, n));
  const id = (conn: string) => t.last(conn).room.you!.id;
  return { t, room, send, join, id };
}

describe('lobby', () => {
  it('first player is host; names are sanitized and de-duplicated', () => {
    const { t, join } = setup(['Arjun']);
    join('c2', '  priya  ');
    join('c3', 'ARJUN', 1_000, tok('arjun-two'));
    join('c4', 'x');
    const room = t.last('c1').room;
    expect(room.members.map((m) => [m.name, m.isHost])).toEqual([
      ['Arjun', true],
      ['priya', false],
      ['ARJUN 2', false],
    ]);
    expect(t.errors('c4')).toEqual(['BAD_NAME']);
    expect(JSON.stringify(room)).not.toContain('token-');
  });

  it('shortening a duplicate name never splits a flag in half', () => {
    const flags = 'A' + '🇮🇳'.repeat(7) + 'X'; // 16 code points
    const { t, join } = setup([flags]);
    join('c2', flags, 1_000, tok('flags-two'));
    expect(t.last('c1').room.members[1]!.name).toBe('A' + '🇮🇳'.repeat(6) + ' 2');
  });

  it('a duplicate name made of one long accented letter keeps its letter, not just a number', () => {
    const zalgo = 'a' + '\u0300\u0301\u0302\u0303'.repeat(4); // one grapheme, 17 code points before NFC
    const { t, join } = setup([zalgo]);
    join('c2', zalgo, 1_000, tok('zalgo-two'));
    const second = t.last('c1').room.members[1]!.name;
    expect(second.endsWith(' 2')).toBe(true);
    expect(second.startsWith('\u00E0')).toBe(true); // NFC folds the first accent in
    expect(Array.from(second).length).toBeLessThanOrEqual(16);
  });

  it('only the host can change settings and start; start needs 3 players', () => {
    const { t, send, join } = setup(['Arjun', 'Priya']);
    send('c2', { type: 'updateSettings', settings: { turnSeconds: 30 } });
    expect(t.errors('c2')).toEqual(['NOT_HOST']);
    send('c1', { type: 'updateSettings', settings: { turnSeconds: 30, includeOptional: false, notebookMode: 'detective' } });
    expect(t.last('c2').room.settings).toMatchObject({ turnSeconds: 30, includeOptional: false, notebookMode: 'detective' });
    send('c1', { type: 'updateSettings', settings: { turnSeconds: 31 } });
    expect(t.errors('c1')).toEqual(['BAD_MESSAGE']);
    send('c1', { type: 'start' });
    expect(t.errors('c1')).toContain('NEED_PLAYERS');
    join('c3', 'Rahul');
    send('c1', { type: 'start' });
    expect(t.last('c3').game?.phase).toBe('TURN');
    expect(t.last('c3').game?.categories).toEqual(['who', 'how', 'where']);
  });

  it('the host can kick in the lobby and the kicked player cannot come back', () => {
    const { t, send, join, id } = setup();
    send('c1', { type: 'kick', playerId: id('c3') });
    expect(t.closed.get('c3')).toBe(4003);
    expect(t.last('c1').room.members.map((m) => m.name)).toEqual(['Arjun', 'Priya']);
    join('c9', 'Rahul');
    expect(t.errors('c9')).toContain('KICKED');
  });

  it('a host who leaves hands host to the next player at once, and is gone from the room', () => {
    const { t, send, join, id } = setup();
    send('c1', { type: 'leave' });
    expect(t.errors('c1')).toContain('LEFT');
    expect(t.closed.get('c1')).toBe(4005);
    const room2 = t.last('c2').room;
    expect(room2.members.map((m) => m.name)).toEqual(['Priya', 'Rahul']);
    expect(room2.hostId).toBe(id('c2'));
    expect(t.toasts('c3')).toContain('Priya is now the host.');
    expect(t.toasts('c2')).toContain("You're now the host.");
    expect(t.toasts('c2')).not.toContain('Priya is now the host.');
    // Not kicked: they can come back, as an ordinary player.
    join('c9', 'Arjun');
    expect(t.errors('c9')).not.toContain('KICKED');
    expect(t.last('c9').room.you?.isHost).toBe(false);
  });

  it('a host who leaves hands host to the next seat after theirs, not back to the first seat', () => {
    const { t, send, room, id } = setup(['Arjun', 'Priya', 'Rahul', 'Meera'], 0);
    // Arjun steps away; hosting passes to Priya (the seat after his).
    room.disconnect('c1', 0);
    room.tick(HOST_HANDOVER_MS);
    room.connect('c1b', HOST_HANDOVER_MS);
    send('c1b', { type: 'join', token: tok('Arjun'), name: 'Arjun', avatar: AV }, HOST_HANDOVER_MS);
    expect(t.last('c2').room.hostId).toBe(id('c2'));
    // Priya leaves: Rahul sits next, not Arjun back in seat one.
    send('c2', { type: 'leave' }, HOST_HANDOVER_MS);
    expect(t.last('c3').room.hostId).toBe(id('c3'));
  });

  it('when the last one here leaves, whoever joins next is host straight away', () => {
    const { t, send, room, join } = setup();
    room.disconnect('c2', 1_000);
    room.disconnect('c3', 1_000);
    send('c1', { type: 'leave' }, 2_000);
    join('c9', 'Meera', 3_000);
    expect(t.last('c9').room.you?.isHost).toBe(true);
  });

  it('leaving mid-game puts your cards face-up and the game goes on', () => {
    const { t, send, id } = setup(['Arjun', 'Priya', 'Rahul', 'Meera']);
    send('c1', { type: 'start' });
    const meera = id('c4');
    send('c4', { type: 'leave' });
    const g = t.last('c1').game!;
    expect(g.players.find((p) => p.id === meera)?.left).toBe(true);
    expect(t.last('c1').room.members.map((m) => m.name)).not.toContain('Meera');
  });

  it('starting deals in a waiting spectator in place of a seated player who is away', () => {
    const { t, send, room, join, id } = setup(['A1', 'A2', 'A3', 'A4', 'A5', 'A6']);
    join('c7', 'Late');
    expect(t.last('c7').room.you!.role).toBe('spectator');
    room.disconnect('c5', 1_000);
    send('c1', { type: 'start' });
    const g = t.last('c7').game!;
    expect(g.players.map((p) => p.id)).not.toContain(id('c5'));
    expect(g.me?.id).toBe(id('c7'));
    expect(g.players).toHaveLength(6);
    // The one who was away watches this game and is first in line for a seat at the rematch.
    expect(t.last('c1').room.members.find((m) => m.id === id('c5'))?.role).toBe('spectator');
  });

  it('seats at most 6; the rest spectate and get a seat when one frees up', () => {
    const { t, send, id } = setup(['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7']);
    expect(t.last('c7').room.you?.role).toBe('spectator');
    send('c1', { type: 'kick', playerId: id('c2') });
    expect(t.last('c7').room.you?.role).toBe('player');
  });
});

describe('game flow through the room', () => {
  it('each connection only gets its own hand', () => {
    const { t, send } = setup(['Arjun', 'Priya', 'Rahul', 'Meera']);
    send('c1', { type: 'start' });
    const views = ['c1', 'c2', 'c3', 'c4'].map((c) => t.last(c).game!);
    const c = getCase('postmortem');
    const all = c.categories.flatMap((cat) => cat.cards.map((k) => k.id));
    for (const v of views) {
      const json = JSON.stringify(v);
      const mine = new Set([...v.me!.hand, ...v.faceUp, ...v.me!.clues.flatMap(clueCards)]);
      for (const id of all) if (!mine.has(id)) expect(json).not.toContain(`"${id}"`);
      expect(v.answer).toBeNull();
    }
  });

  it('renaming in the lobby between games renames their scoreboard row too', () => {
    const { t, send } = setup();
    send('c1', { type: 'start' });
    for (let i = 0; i < 50 && t.last('c1').game!.phase !== 'GAME_OVER'; i++) {
      const g = t.last('c1').game!;
      const conn = ['c1', 'c2', 'c3'].find((c) => t.last(c).room.you!.id === g.turn.playerId)!;
      // Any accusation will do: right ends it, wrong ones soon run everyone out of tries (a cold case).
      const c = getCase(g.caseId);
      send(conn, { type: 'accuse', accusation: Object.fromEntries(g.categories.map((cat) => [cat, c.categories.find((x) => x.id === cat)!.cards[0]!.id])) });
    }
    expect(t.last('c1').game!.phase).toBe('GAME_OVER');
    send('c1', { type: 'rematch' });
    const panda = { emoji: '🐼', color: '#38BDF8' };
    send('c2', { type: 'join', token: tok('Priya'), name: 'Pree', avatar: panda });
    const room = t.last('c1').room;
    expect(room.members.map((m) => m.name)).toContain('Pree');
    const row = room.scoreboard.find((e) => e.id === room.members.find((m) => m.name === 'Pree')!.id)!;
    expect(row).toMatchObject({ name: 'Pree', avatar: panda });
  });

  it("a newcomer can't take the name of someone who left but still has a scoreboard row", () => {
    const { t, send, join } = setup();
    send('c1', { type: 'start' });
    for (let i = 0; i < 50 && t.last('c1').game!.phase !== 'GAME_OVER'; i++) {
      const g = t.last('c1').game!;
      const conn = ['c1', 'c2', 'c3'].find((c) => t.last(c).room.you!.id === g.turn.playerId)!;
      const c = getCase(g.caseId);
      send(conn, { type: 'accuse', accusation: Object.fromEntries(g.categories.map((cat) => [cat, c.categories.find((x) => x.id === cat)!.cards[0]!.id])) });
    }
    send('c1', { type: 'rematch' });
    send('c2', { type: 'leave' });
    join('c4', 'Priya', 1_000, tok('another-priya'));
    const room = t.last('c1').room;
    expect(room.members.map((m) => m.name)).toEqual(['Arjun', 'Rahul', 'Priya 2']);
    expect(room.scoreboard.filter((e) => e.name === 'Priya')).toHaveLength(1);
  });

  const nameOf = (t: ReturnType<typeof setup>['t'], conn: string) => {
    const r = t.last(conn).room;
    return r.members.find((m) => m.id === r.you!.id)?.name;
  };
  /** Everyone whose turn it is accuses the first card of each category until the game ends. */
  const playOut = (t: ReturnType<typeof setup>['t'], send: ReturnType<typeof setup>['send'], conns: string[]) => {
    for (let i = 0; i < 50 && t.last(conns[0]!).game!.phase !== 'GAME_OVER'; i++) {
      const g = t.last(conns[0]!).game!;
      const conn = conns.find((c) => t.last(c).room.you!.id === g.turn.playerId)!;
      const c = getCase(g.caseId);
      send(conn, { type: 'accuse', accusation: Object.fromEntries(g.categories.map((cat) => [cat, c.categories.find((x) => x.id === cat)!.cards[0]!.id])) });
    }
  };

  it("mid-game, a newcomer can't take the name of a player who left that game (their row comes when it ends)", () => {
    const { t, send, join } = setup();
    send('c1', { type: 'start' });
    send('c3', { type: 'leave' });
    join('c4', 'Rahul', 1_000, tok('another-rahul'));
    expect(nameOf(t, 'c4')).toBe('Rahul 2');
    playOut(t, send, ['c1', 'c2']);
    expect(t.last('c1').room.scoreboard.filter((e) => e.name === 'Rahul')).toHaveLength(1);
  });

  it('someone who left a game and comes back keeps their name, and their row goes by it at the rematch', () => {
    const { t, send, join } = setup();
    send('c1', { type: 'start' });
    send('c3', { type: 'leave' });
    playOut(t, send, ['c1', 'c2']);
    join('c5', 'Rahul J', 1_000, tok('Rahul'));
    expect(nameOf(t, 'c5')).toBe('Rahul J');
    send('c1', { type: 'rematch' });
    const room = t.last('c1').room;
    const me = t.last('c5').room.you!.id;
    expect(room.scoreboard.find((e) => e.id === me)?.name).toBe('Rahul J');
    // And nobody else can now take their old name and make a second "Rahul J" row.
    join('c2', 'Rahul J', 1_000, tok('Priya'));
    expect(nameOf(t, 'c2')).toBe('Rahul J 2');
  });

  it('what someone said while watching, after leaving a game, stays theirs once they get their old seat back', () => {
    const { t, send, join } = setup();
    send('c1', { type: 'start' });
    send('c3', { type: 'leave' });
    join('c5', 'Rahul', 1_000, tok('Rahul'));
    send('c5', { type: 'chat', text: 'gg' });
    playOut(t, send, ['c1', 'c2']);
    send('c1', { type: 'rematch' });
    const me = t.last('c5').room.you!.id;
    // The page already open gets the history again, under the id it now has.
    const open = (t.sent.get('c5') ?? []).filter((m) => m.type === 'chat').at(-1);
    expect(open?.type === 'chat' && open.reset && open.lines.find((l) => l.text === 'gg')?.from).toBe(me);
    join('c6', 'Rahul', 1_000, tok('Rahul'));
    const history = (t.sent.get('c6') ?? []).filter((m) => m.type === 'chat').at(-1);
    expect(history?.type === 'chat' && history.lines.find((l) => l.text === 'gg')?.from).toBe(me);
  });

  it('spectators who join mid-game see only the public view and get a seat at the rematch', () => {
    const { t, send, join, room } = setup();
    send('c1', { type: 'start' });
    join('c5', 'Late');
    expect(t.last('c5').room.you?.role).toBe('spectator');
    expect(t.last('c5').game?.me).toBeNull();
    send('c5', { type: 'endTurn' });
    expect(t.errors('c5')).toContain('NOT_A_PLAYER');

    // Play to the end: everyone accuses the same wrong-or-right thing until it's over.
    let guard = 0;
    while (t.last('c1').game!.phase !== 'GAME_OVER' && guard++ < 50) {
      const g = t.last('c1').game!;
      const conn = ['c1', 'c2', 'c3'].find((c) => t.last(c).room.you!.id === g.turn.playerId)!;
      send(conn, { type: 'accuse', accusation: { who: 'dog', how: 'cable', where: 'pantry', when: 'lunch' } });
    }
    const over = t.last('c5').game!;
    expect(over.phase).toBe('GAME_OVER');
    expect(over.answer).not.toBeNull();
    expect(t.last('c5').room.gamesPlayed).toBe(1);
    // Hindsight is computed after the game, one player per deferred step.
    expect(t.last('c1').room.hindsight).toBeNull();
    expect(t.flush()).toBe(3);
    const hs = t.last('c5').room.hindsight!;
    expect(hs.map((h) => h.player).sort()).toEqual(over.players.map((p) => p.id).sort());
    const sb = t.last('c1').room.scoreboard;
    expect(sb).toHaveLength(3);
    expect(sb.reduce((a, e) => a + e.wins, 0)).toBe(over.result?.winner ? 1 : 0);

    // Rematch: only the host, back to the lobby, the spectator is seated, settings can change.
    send('c2', { type: 'rematch' });
    expect(t.errors('c2')).toContain('NOT_HOST');
    send('c1', { type: 'rematch' });
    expect(t.last('c5').room.stage).toBe('lobby');
    expect(t.last('c5').room.you?.role).toBe('player');
    send('c1', { type: 'updateSettings', settings: { includeOptional: false } });
    send('c1', { type: 'start' });
    const g2 = t.last('c5').game!;
    expect(g2.players).toHaveLength(4);
    expect(g2.gameId).not.toBe(over.gameId);
    expect(t.last('c1').room.hindsight).toBeNull();
    expect(t.last('c1').room.scoreboard).toEqual(sb);
    expect(room.code).toBe('KXRT');
  });

  it('runs the turn timer on the server', () => {
    const { t, send, room } = setup();
    send('c1', { type: 'start' });
    const g = t.last('c1').game!;
    expect(room.nextWakeAt()).toBe(g.turn.deadline);
    room.tick(g.turn.deadline! - 1);
    expect(t.last('c1').game!.turn.number).toBe(1);
    room.tick(g.turn.deadline!);
    const g2 = t.last('c1').game!;
    expect(g2.turn.number).toBe(2);
    expect(g2.log.some((e) => e.event.type === 'turnSkipped' && e.event.reason === 'timeout')).toBe(true);
  });

  it("gives the first turn extra time to read the opening briefing; later turns get the plain clock", () => {
    const { t, send, room } = setup(['Arjun', 'Priya', 'Rahul'], 1_000);
    send('c1', { type: 'updateSettings', settings: { turnSeconds: 45 } });
    send('c1', { type: 'start' });
    const g = t.last('c1').game!;
    expect(g.turn.deadline).toBe(1_000 + 45_000 + FIRST_TURN_GRACE_MS);
    room.tick(1_000 + 45_000);
    expect(t.last('c1').game!.turn.number).toBe(1);
    room.tick(g.turn.deadline!);
    const g2 = t.last('c1').game!;
    expect(g2.turn.number).toBe(2);
    expect(g2.turn.deadline).toBe(g.turn.deadline! + 45_000);
  });

  it("starts the clock of a disprove a bot's opening theory asks for once the briefing is over", () => {
    let checked = 0;
    for (let seed = 1; seed <= 30 && checked < 3; seed++) {
      const t = new FakeTransport();
      const room = RoomCore.create('KXRT', 0, t, seededRng(seed));
      const send = (conn: string, msg: object, at: number) => room.receive(conn, JSON.stringify(msg), at);
      room.connect('c1', 0);
      send('c1', { type: 'join', token: tok('Arjun'), name: 'Arjun', avatar: AV }, 0);
      room.connect('c2', 0);
      send('c2', { type: 'join', token: tok('Priya'), name: 'Priya', avatar: AV }, 0);
      send('c1', { type: 'addBot', level: 'sharp' }, 0);
      send('c1', { type: 'start' }, 1_000);
      const humans = [t.last('c1').room.you!.id, t.last('c2').room.you!.id];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const game = () => (room as any).s.game as GameState;
      expect(game().briefingUntil).toBe(1_000 + FIRST_TURN_GRACE_MS);
      for (let now = 1_000; now < 1_000 + FIRST_TURN_GRACE_MS; now += 100) {
        room.tick(now);
        const p = game().pending;
        if (!p || !humans.includes(p.disprover) || p.validCards.length < 2) continue;
        // A real choice: the whole 30 s from the end of the briefing, and that's the clock everyone sees.
        expect(p.deadline).toBe(1_000 + FIRST_TURN_GRACE_MS + 30_000);
        expect(t.last('c1').game!.pending!.deadline).toBe(p.deadline);
        expect(t.last('c2').game!.pending!.deadline).toBe(p.deadline);
        checked++;
        break;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('leaves an untimed first turn untimed', () => {
    const { t, send, room } = setup(['Arjun', 'Priya', 'Rahul'], 1_000);
    send('c1', { type: 'updateSettings', settings: { turnSeconds: 0 } });
    send('c1', { type: 'start' });
    expect(t.last('c1').game!.turn.deadline).toBeNull();
    room.tick(1_000 + 10 * 60_000);
    expect(t.last('c1').game!.turn.number).toBe(1);
  });

  it('rejects game actions out of turn with an error, not a crash', () => {
    const { t, send } = setup();
    send('c1', { type: 'start' });
    const turn = t.last('c1').game!.turn.playerId;
    const other = ['c1', 'c2', 'c3'].find((c) => t.last(c).room.you!.id !== turn)!;
    send(other, { type: 'makeTheory', theory: { who: 'dog', how: 'cable', where: 'pantry', when: 'lunch' } });
    expect(t.errors(other)).toContain('NOT_YOUR_TURN');
  });
});

describe('reconnecting and leaving', () => {
  it('a player who refreshes gets the same seat and hand', () => {
    const { t, send, room, join, id } = setup();
    send('c1', { type: 'start' });
    const before = t.last('c2').game!.me!;
    const seat = id('c2');
    room.disconnect('c2', 2_000);
    room.tick(2_000 + AWAY_SHOW_MS);
    expect(t.last('c1').room.members.find((m) => m.id === seat)?.connected).toBe(false);
    join('c2b', 'Priya', 2_000 + RECONNECT_GRACE_MS - 1);
    expect(t.last('c2b').room.you?.id).toBe(seat);
    expect(t.last('c2b').game!.me!.hand).toEqual(before.hand);
  });

  it('after 5 minutes away mid-game the hand goes face-up and they leave the turn order', () => {
    const { t, send, room, id } = setup(['Arjun', 'Priya', 'Rahul', 'Meera'], 0);
    send('c1', { type: 'updateSettings', settings: { turnSeconds: 0 } }, 0);
    send('c1', { type: 'start' }, 0);
    const gone = id('c4');
    const hand = t.last('c4').game!.me!.hand;
    room.disconnect('c4', 10);
    // Keep the room active so it doesn't expire.
    room.tick(10 + RECONNECT_GRACE_MS);
    const v = t.last('c1');
    const p = v.game!.players.find((x) => x.id === gone)!;
    expect(p.left).toBe(true);
    expect(p.revealedHand).toEqual(hand);
    expect(v.room.members.some((m) => m.id === gone)).toBe(false);
    expect(t.toasts('c1').some((m) => m.includes('left'))).toBe(true);
    // Back before the game ends: they watch, their old seat stays gone.
    room.connect('c4b', 20 + RECONNECT_GRACE_MS);
    room.receive('c4b', JSON.stringify({ type: 'join', token: tok('Meera'), name: 'Meera', avatar: AV }), 20 + RECONNECT_GRACE_MS);
    expect(t.last('c4b').room.you!.id).not.toBe(gone);
    expect(t.last('c4b').room.you!.role).toBe('spectator');
    expect(t.last('c4b').game!.me).toBeNull();
  });

  it('skips the active player after 30 s away, even with the timer off', () => {
    const { t, send, room } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    send('c1', { type: 'updateSettings', settings: { turnSeconds: 0 } }, 0);
    send('c1', { type: 'start' }, 0);
    const active = t.last('c1').game!.turn.playerId;
    const conn = ['c1', 'c2', 'c3'].find((c) => t.last(c).room.you!.id === active)!;
    room.disconnect(conn, 100);
    const watcher = ['c1', 'c2', 'c3'].find((c) => c !== conn)!;
    expect(room.nextWakeAt()).toBe(100 + AWAY_SHOW_MS); // when the others are shown they're away
    room.tick(100 + AWAY_SHOW_MS);
    expect(room.nextWakeAt()).toBe(100 + AWAY_SKIP_MS);
    room.tick(100 + AWAY_SKIP_MS);
    const g = t.last(watcher).game!;
    expect(g.turn.playerId).not.toBe(active);
    expect(g.log.some((e) => e.event.type === 'turnSkipped' && e.event.reason === 'away')).toBe(true);
  });

  it("doesn't flash someone as away while they reconnect, and shows it once they've really gone", () => {
    const { t, send, room, join, id } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    send('c1', { type: 'start' }, 0);
    const seat = id('c2');
    const shown = () => t.last('c1').room.members.find((m) => m.id === seat)?.connected;
    const views = () => t.sent.get('c1')!.filter((m) => m.type === 'view').length;
    // A blip: the socket drops and the same tab is back a second later. Nobody sees "away".
    const before = views();
    room.disconnect('c2', 1_000);
    expect(views()).toBe(before);
    join('c2b', 'Priya', 2_000);
    expect(shown()).toBe(true);
    room.tick(1_000 + AWAY_SHOW_MS);
    expect(shown()).toBe(true);
    // A socket redialled under the same connection id lets go of its member first: same, no flicker.
    room.connect('c2b', 3_000);
    expect(shown()).toBe(true);
    send('c2b', { type: 'join', token: tok('Priya'), name: 'Priya', avatar: AV }, 3_200);
    expect(shown()).toBe(true);
    // Really gone: shown as away once AWAY_SHOW_MS has passed, at a wake-up the room asks for.
    room.disconnect('c2b', 10_000);
    expect(shown()).toBe(true);
    expect(room.nextWakeAt()).toBe(10_000 + AWAY_SHOW_MS);
    room.tick(10_000 + AWAY_SHOW_MS);
    expect(shown()).toBe(false);
    expect(room.nextWakeAt()).toBeGreaterThan(10_000 + AWAY_SHOW_MS);
  });

  it('a socket that joins as someone else lets go of its first identity', () => {
    const { t, send, id, room } = setup(['Arjun', 'Priya']);
    const first = id('c2');
    send('c2', { type: 'join', token: tok('Fill1'), name: 'Fill1', avatar: AV });
    room.tick(1_000 + AWAY_SHOW_MS);
    const members = t.last('c1').room.members;
    expect(members.find((m) => m.id === first)?.connected).toBe(false);
    expect(members.find((m) => m.name === 'Fill1')?.connected).toBe(true);
  });

  it('someone who was away long enough to be removed gets their scoreboard row back when they return', () => {
    const { t, send, room, join, id } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    const priya = id('c2');
    send('c1', { type: 'start' }, 0);
    // Priya solves it.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = (room as any).s.game as GameState;
    while (t.last('c1').game!.turn.playerId !== priya) {
      const conn = ['c1', 'c2', 'c3'].find((c) => id(c) === t.last('c1').game!.turn.playerId)!;
      send(conn, { type: 'runLogs', category: g.categories[0], attr: getCase(g.caseId).categories[0]!.attributes[0]!.id }, 0);
    }
    send('c2', { type: 'accuse', accusation: g.answer }, 0);
    expect(t.last('c1').game!.result?.winner).toBe(priya);
    send('c1', { type: 'rematch' }, 0);

    // Her phone sleeps in the lobby for longer than the grace period.
    room.disconnect('c2', 10);
    room.tick(10 + RECONNECT_GRACE_MS);
    expect(t.last('c1').room.members.some((m) => m.id === priya)).toBe(false);

    join('c2b', 'Priya', 20 + RECONNECT_GRACE_MS);
    const view = t.last('c2b').room;
    const rows = view.scoreboard.filter((e) => e.name.startsWith('Priya'));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.wins).toBe(1);
    expect(rows[0]!.id).toBe(view.you!.id);
    expect(view.you!.role).toBe('player');
  });

  it('someone removed after the grace period who returns under a new name takes their row with them', () => {
    const { t, send, room, join, id } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    const priya = id('c2');
    send('c1', { type: 'start' }, 0);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = (room as any).s.game as GameState;
    send(t.last('c1').game!.turn.playerId === id('c1') ? 'c1' : t.last('c1').game!.turn.playerId === priya ? 'c2' : 'c3', { type: 'accuse', accusation: g.answer }, 0);
    send('c1', { type: 'rematch' }, 0);
    room.disconnect('c2', 10);
    room.tick(10 + RECONNECT_GRACE_MS);

    join('c2b', 'Pree', 20 + RECONNECT_GRACE_MS, tok('Priya'));
    expect(t.last('c2b').room.you!.id).toBe(priya);
    join('c3', 'Priya', 30 + RECONNECT_GRACE_MS, tok('Rahul'));
    const board = t.last('c1').room.scoreboard;
    expect(board.find((e) => e.id === priya)?.name).toBe('Pree');
    // Rahul may take the name now she's Pree: one row by that name, and it's his.
    expect(board.filter((e) => e.name === 'Priya').map((e) => e.id)).toEqual([id('c3')]);
  });

  it('hands hosting to the next connected player after 30 s', () => {
    const { t, room, id } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    room.disconnect('c1', 0);
    room.tick(HOST_HANDOVER_MS - 1);
    expect(t.last('c2').room.hostId).toBe(id('c1'));
    room.tick(HOST_HANDOVER_MS);
    expect(t.last('c2').room.hostId).toBe(id('c2'));
    expect(t.toasts('c3')).toContain('Priya is now the host.');
    expect(t.toasts('c2')).toEqual(["You're now the host."]);
  });

  it('never schedules a wake-up in the past', () => {
    const { room, send } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    send('c1', { type: 'start' }, 0);
    room.disconnect('c1', 0);
    room.disconnect('c2', 0);
    room.disconnect('c3', 0);
    let now = 0;
    for (let i = 0; i < 200; i++) {
      const wake = room.nextWakeAt();
      if (wake === null) break;
      expect(wake).toBeGreaterThan(now);
      now = wake;
      room.tick(now);
    }
    expect(room.expired).toBe(true);
  });
});

describe('a full table', () => {
  it('a late human never takes a bot seat: they watch and get the first seat that frees', () => {
    const { t, send, join, id } = setup(['Arjun', 'Priya'], 0);
    for (let i = 0; i < 4; i++) send('c1', { type: 'addBot', level: 'easy' }, 0);
    join('c3', 'Rahul', 0);
    let room = t.last('c3').room;
    expect(room.you?.role).toBe('spectator');
    expect(room.members.filter((m) => m.role === 'player')).toHaveLength(6);
    expect(t.errors('c3')).toEqual([]);
    // The lobby's status strip tells them (from their role and the full table); a toast would say it twice.
    expect(t.toasts('c3')).toEqual([]);
    const bot = room.members.find((m) => m.bot)!;
    send('c1', { type: 'kick', playerId: bot.id }, 0);
    room = t.last('c3').room;
    expect(room.members.find((m) => m.id === id('c3'))?.role).toBe('player');
  });

  it('ROOM_FULL only once there is no room left to watch either', () => {
    const names = Array.from({ length: 16 }, (_, i) => `Player${i}`);
    const { t, join } = setup(names, 0);
    expect(t.last('c16').room.you?.role).toBe('spectator');
    join('c17', 'Latecomer', 0);
    expect(t.errors('c17')).toEqual(['ROOM_FULL']);
  });

  it('a full room makes way for a newcomer by letting go of a spectator who has already gone', () => {
    const names = Array.from({ length: 16 }, (_, i) => `Player${i}`);
    const { t, room, join } = setup(names, 0);
    // Two watchers close their tabs; seated players who drop keep their places.
    room.disconnect('c1', 1_000);
    room.disconnect('c10', 2_000);
    room.disconnect('c9', 3_000);
    join('c17', 'Latecomer', 4_000);
    expect(t.errors('c17')).toEqual([]);
    const members = t.last('c17').room.members.map((m) => m.name);
    expect(members).toContain('Latecomer');
    expect(members).not.toContain('Player9'); // the one gone longest
    expect(members).toContain('Player8');
    expect(members).toContain('Player0'); // a seated player, away, is never the one let go
    expect(members.length).toBe(16);
  });
});

describe('bots', () => {
  it('every bot gets its own name, drawing and a colour nobody else has, while colours last', () => {
    const { t, send } = setup(['Arjun', 'Priya'], 0);
    for (let i = 0; i < 4; i++) send('c1', { type: 'addBot', level: 'easy' }, 0);
    const members = t.last('c1').room.members;
    const bots = members.filter((m) => m.bot);
    expect(bots).toHaveLength(4);
    expect(new Set(bots.map((m) => m.name)).size).toBe(4);
    expect(new Set(bots.map((m) => m.avatar.glyph)).size).toBe(4);
    // Both humans picked #FF5A36 (AV): no bot shares it or another bot's colour.
    expect(new Set(bots.map((m) => m.avatar.color)).size).toBe(4);
    expect(bots.some((m) => m.avatar.color === '#FF5A36')).toBe(false);
    expect(bots.every((m) => m.avatar.emoji === '🤖')).toBe(true);
  });

  it('the host can add and remove bots; a human plus two bots play a whole game', () => {
    const { t, send, room, id } = setup(['Arjun'], 0);
    send('c1', { type: 'addBot', level: 'sharp' }, 0);
    send('c1', { type: 'addBot', level: 'easy' }, 0);
    send('c1', { type: 'addBot', level: 'easy' }, 0);
    let members = t.last('c1').room.members;
    expect(members.map((m) => m.bot)).toEqual([null, 'sharp', 'easy', 'easy']);
    expect(members.slice(1).every((m) => m.avatar.emoji === '🤖' && m.connected && !m.isHost)).toBe(true);
    send('c1', { type: 'kick', playerId: members[3]!.id }, 0);
    members = t.last('c1').room.members;
    expect(members).toHaveLength(3);
    send('c1', { type: 'updateSettings', settings: { turnSeconds: 0, includeOptional: false } }, 0);
    send('c1', { type: 'start' }, 0);

    const me = id('c1');
    let now = 0;
    for (let i = 0; i < 2000; i++) {
      const g = t.last('c1').game!;
      if (g.phase === 'GAME_OVER') break;
      if (g.pending?.disprover === me) send('c1', { type: 'disprove', card: g.pending.validCards![0] }, now);
      else if (g.turn.playerId === me && g.phase === 'TURN') {
        send('c1', { type: 'makeTheory', theory: { who: 'dog', how: 'chai', where: 'pantry' } }, now);
      } else if (g.turn.playerId === me && g.phase === 'POST_THEORY') send('c1', { type: 'endTurn' }, now);
      else {
        const wake = room.nextWakeAt()!;
        expect(wake).toBeGreaterThan(now);
        now = wake;
        room.tick(now);
      }
      now += 1;
    }
    const over = t.last('c1').game!;
    expect(over.phase).toBe('GAME_OVER');
    expect(over.result?.reason).toBe('solved');
    t.flush();
    const room2 = t.last('c1').room;
    expect(room2.hindsight).toHaveLength(3);
    expect(room2.scoreboard.reduce((a, e) => a + e.points, 0)).toBe(3);

    // Rematch, even after a long reveal: the bots are still seated in the lobby.
    room.tick(now + RECONNECT_GRACE_MS + 1);
    send('c1', { type: 'rematch' }, now + RECONNECT_GRACE_MS + 2);
    const lobby = t.last('c1');
    expect(lobby.game).toBeNull();
    expect(lobby.room.members.filter((m) => m.role === 'player').map((m) => m.bot)).toEqual([null, 'sharp', 'easy']);
  });

  it('bots stay in the room after a restart, so the rematch still has them', () => {
    const { t, send, room } = setup(['Arjun'], 0);
    send('c1', { type: 'addBot', level: 'easy' }, 0);
    send('c1', { type: 'addBot', level: 'sharp' }, 0);
    // An old snapshot may already have bots marked away; a restart must heal that too.
    const snap = room.snapshot();
    snap.members[2]!.disconnectedAt = 0;

    // The object is evicted (e.g. a deploy) and comes back; the human reconnects.
    const t2 = new FakeTransport();
    const back = RoomCore.restore(snap, 10, t2, seededRng(7));
    back.connect('c9', 10);
    back.receive('c9', JSON.stringify({ type: 'join', token: tok('Arjun'), name: 'Arjun', avatar: AV }), 10);
    const later = 10 + RECONNECT_GRACE_MS + 1;
    back.tick(later);
    back.connect('c10', later);
    back.receive('c10', JSON.stringify({ type: 'join', token: tok('Arjun'), name: 'Arjun', avatar: AV }), later);
    const members = t2.last('c10').room.members;
    expect(members.map((m) => m.bot)).toEqual([null, 'easy', 'sharp']);
    expect(members.every((m) => m.connected)).toBe(true);
    expect(t.last('c1').room.members).toHaveLength(3);
  });

  it('removing and re-adding bots never leaves two scoreboard rows with the same name', () => {
    const { t, send, room } = setup(['Arjun'], 0);
    send('c1', { type: 'addBot', level: 'sharp' }, 0);
    send('c1', { type: 'addBot', level: 'easy' }, 0);
    // After a game, Beep has scored and Boop finished with nothing.
    const snap = room.snapshot();
    const [human, beep, boop] = snap.members;
    expect([beep!.name, boop!.name]).toEqual(['Beep', 'Boop']);
    snap.scoreboard = [beep!, human!, boop!].map((m, i) => ({
      id: m.id,
      name: m.name,
      avatar: { ...m.avatar },
      wins: i === 0 ? 1 : 0,
      points: i === 0 ? 3 : 0,
      bot: m.bot ?? null,
    }));
    const t2 = new FakeTransport();
    const back = RoomCore.restore(snap, 10, t2, seededRng(7));
    const send2 = (msg: object) => back.receive('c9', JSON.stringify(msg), 10);
    back.connect('c9', 10);
    send2({ type: 'join', token: tok('Arjun'), name: 'Arjun', avatar: AV });

    send2({ type: 'kick', playerId: beep!.id });
    send2({ type: 'kick', playerId: boop!.id });
    send2({ type: 'addBot', level: 'sharp' });
    send2({ type: 'addBot', level: 'easy' });

    const view = t2.last('c9').room;
    // Beep keeps its points; the scoreless Boop row is gone, so its name is free again.
    expect(view.scoreboard.map((e) => [e.name, e.points])).toEqual([
      ['Beep', 3],
      ['Arjun', 0],
    ]);
    const bots = view.members.filter((m) => m.bot).map((m) => m.name);
    expect(bots).toEqual(['Boop', 'Sprocket']);
    expect(t.last('c1').room.members).toHaveLength(3);
  });

  it("in Leaker mode a bot's lie goes public exactly when an honest pass would", () => {
    let lies = 0;
    let passes = 0;
    // Sharp bots are slow to simulate (a whole game is ~1 s, far more on a busy machine), so play
    // only until enough lies and passes have been timed: about six games, never more than 40.
    for (let seed = 1; seed <= 40 && (lies < 8 || passes < 8); seed++) {
      const t = new FakeTransport();
      const room = RoomCore.create('KXRT', 0, t, seededRng(seed));
      const send = (msg: object, at: number) => room.receive('c1', JSON.stringify(msg), at);
      room.connect('c1', 0);
      send({ type: 'join', token: tok('Arjun'), name: 'Arjun', avatar: AV }, 0);
      for (let i = 0; i < 4; i++) send({ type: 'addBot', level: 'sharp' }, 0);
      send({ type: 'updateSettings', settings: { turnSeconds: 0, leakerMode: true } }, 0);
      send({ type: 'start' }, 0);
      const me = t.last('c1').room.you!.id;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const state = () => (room as any).s.game as GameState;
      let now = 0;
      for (let i = 0; i < 3000 && state().phase !== 'GAME_OVER'; i++) {
        const g = state();
        const pending = g.pending ? { ...g.pending } : null;
        const seen = g.log.length;
        if (pending?.disprover === me && pending.validCards.length) send({ type: 'disprove', card: pending.validCards[0] }, now);
        else if (g.turn.playerId === me && g.phase === 'TURN') {
          const c = getCase(g.caseId);
          const pick = (k: string) => {
            const cards = c.categories.find((x) => x.id === k)!.cards;
            return cards[i % cards.length]!.id;
          };
          send({ type: 'makeTheory', theory: Object.fromEntries(g.categories.map((k) => [k, pick(k)])) }, now);
        } else if (g.turn.playerId === me && g.phase === 'POST_THEORY') send({ type: 'endTurn' }, now);
        else {
          now = room.nextWakeAt()!;
          const msgs = t.sent.get('c1')!.length;
          room.tick(now);
          // A bot's lie that hasn't landed yet must not reach anyone (not even as an empty update).
          if (!pending?.lied && state().pending?.lied && state().log.length === seen) expect(t.sent.get('c1')!.length).toBe(msgs);
        }
        for (const e of state().log.slice(seen)) {
          if (e.event.type !== 'couldNotDisprove' || !pending || e.event.player !== pending.disprover) continue;
          const took = now - pending.startedAt;
          expect(took).toBeGreaterThanOrEqual(AUTO_SHOW_MIN_MS);
          expect(took).toBeLessThanOrEqual(LEAKER_PASS_MAX_MS);
          if (e.event.lie) {
            lies++;
            expect(now).toBe(pending.passAt);
          } else passes++;
        }
        now += 1;
      }
    }
    expect(passes).toBeGreaterThan(0);
    expect(lies).toBeGreaterThan(0);
  }, 60_000); // several whole games; slow CI machines need more than the default 5 s

  it('bots act with a human-like delay, not instantly', () => {
    const { t, send, room } = setup(['Arjun'], 0);
    send('c1', { type: 'addBot', level: 'easy' }, 0);
    send('c1', { type: 'addBot', level: 'easy' }, 0);
    send('c1', { type: 'start' }, 0);
    const g = t.last('c1').game!;
    const botTurn = g.players.find((p) => p.id === g.turn.playerId)!.bot;
    if (botTurn) {
      const wake = room.nextWakeAt()!;
      expect(wake).toBeGreaterThanOrEqual(1200);
      expect(wake).toBeLessThanOrEqual(5000);
    }
  });

  it('says which message an error refuses, only to the socket that sent it', () => {
    const { t, send, id } = setup(['A1', 'A2', 'A3', 'A4', 'A5', 'A6']);
    const last = (c: string) => (t.sent.get(c) ?? []).filter((m) => m.type === 'error').at(-1);
    send('c1', { type: 'addBot', level: 'easy' });
    expect(last('c1')).toMatchObject({ code: 'ROOM_FULL', for: 'addBot' });
    send('c2', { type: 'updateSettings', settings: { turnSeconds: 60 } });
    expect(last('c2')).toMatchObject({ code: 'NOT_HOST', for: 'updateSettings' });
    send('c1', { type: 'kick', playerId: id('c3') });
    // The kicked player's KICKED isn't an answer to anything they sent.
    expect(last('c3')).toEqual({ type: 'error', code: 'KICKED', message: expect.any(String) });
    // Nor is an error for a frame that couldn't be read.
    t.sent.set('c1', []);
    send('c1', { type: 'nope' });
    expect(last('c1')?.code).toBe('BAD_MESSAGE');
    expect(last('c1')).not.toHaveProperty('for');
  });

  it('bots take longer over harder moves: a quick "end turn", a longer theory, a long breath before accusing', () => {
    const { t, send, room } = setup(['Arjun'], 0);
    send('c1', { type: 'addBot', level: 'sharp' }, 0);
    send('c1', { type: 'addBot', level: 'easy' }, 0);
    send('c1', { type: 'addBot', level: 'easy' }, 0);
    send('c1', { type: 'updateSettings', settings: { turnSeconds: 0, includeOptional: false } }, 0);
    send('c1', { type: 'start' }, 0);
    const me = t.last('c1').room.you!.id;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const state = () => (room as any).s.game as GameState;
    const waits: Record<string, number[]> = {};
    let now = 0;
    for (let i = 0; i < 2000 && state().phase !== 'GAME_OVER'; i++) {
      const g = state();
      if (g.pending?.disprover === me) send('c1', { type: 'disprove', card: g.pending.validCards[0] }, now);
      else if (g.turn.playerId === me && g.phase === 'TURN') send('c1', { type: 'makeTheory', theory: { who: 'dog', how: 'chai', where: 'pantry' } }, now);
      else if (g.turn.playerId === me && g.phase === 'POST_THEORY') send('c1', { type: 'endTurn' }, now);
      else {
        const wake = room.nextWakeAt()!;
        const seen = g.log.length;
        room.tick(wake);
        const bot = g.phase === 'AWAITING_DISPROVE' ? g.pending!.disprover : g.turn.playerId;
        const first = state().log.slice(seen).find((e) => 'player' in e.event || e.event.type === 'disproved');
        if (first && bot !== me) {
          const kind = first.event.type === 'disproved' ? 'disprove' : first.event.type;
          (waits[kind] ??= []).push(wake - now);
        }
        now = wake;
      }
      now += 1;
    }
    const avg = (k: string) => waits[k]!.reduce((a, b) => a + b, 0) / waits[k]!.length;
    const all = Object.values(waits).flat();
    expect(Math.min(...all)).toBeGreaterThanOrEqual(BOT_THINK_MS.min - 1);
    expect(Math.max(...all)).toBeLessThanOrEqual(BOT_THINK_MS.max + 1);
    expect(avg('turnEnded')).toBeLessThan(avg('theory'));
    expect(avg('theory')).toBeLessThan(avg('accused'));
  });

  it("a bot shows a card in the same spread of time whether it held one match or several", () => {
    const waits: Record<'one' | 'more', number[]> = { one: [], more: [] };
    for (let seed = 1; seed <= 12; seed++) {
      const t = new FakeTransport();
      const room = RoomCore.create('KXRT', 0, t, seededRng(seed));
      room.connect('c1', 0);
      room.receive('c1', JSON.stringify({ type: 'join', token: tok('Arjun'), name: 'Arjun', avatar: AV }), 0);
      for (const level of ['easy', 'sharp', 'easy']) room.receive('c1', JSON.stringify({ type: 'addBot', level }), 0);
      room.receive('c1', JSON.stringify({ type: 'updateSettings', settings: { turnSeconds: 0 } }), 0);
      room.receive('c1', JSON.stringify({ type: 'start' }), 0);
      const me = t.last('c1').room.you!.id;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const state = () => (room as any).s.game as GameState;
      let now = 0;
      for (let i = 0; i < 3000 && state().phase !== 'GAME_OVER'; i++) {
        const g = state();
        const cards = getCase(g.caseId).categories.filter((c) => g.categories.includes(c.id));
        if (g.pending?.disprover === me) room.receive('c1', JSON.stringify({ type: 'disprove', card: g.pending.validCards[0] }), now);
        else if (g.turn.playerId === me && g.phase === 'TURN') {
          const theory = Object.fromEntries(cards.map((c) => [c.id, c.cards[(i + c.id.length) % c.cards.length]!.id]));
          room.receive('c1', JSON.stringify({ type: 'makeTheory', theory }), now);
        } else if (g.turn.playerId === me && g.phase === 'POST_THEORY') room.receive('c1', JSON.stringify({ type: 'endTurn' }), now);
        else {
          const asked = g.phase === 'AWAITING_DISPROVE' ? g.pending! : null;
          const wake = room.nextWakeAt()!;
          room.tick(wake);
          if (asked && state().log.some((l) => l.event.type === 'disproved' && l.seq > g.seq)) {
            waits[asked.validCards.length === 1 ? 'one' : 'more'].push(wake - asked.startedAt);
            if (asked.auto) expect(wake).toBe(asked.deadline);
          }
          now = wake;
        }
        now += 1;
      }
    }
    expect(waits.one.length).toBeGreaterThan(10);
    expect(waits.more.length).toBeGreaterThan(10);
    for (const w of [...waits.one, ...waits.more]) {
      expect(w).toBeGreaterThanOrEqual(AUTO_SHOW_MIN_MS);
      expect(w).toBeLessThanOrEqual(AUTO_SHOW_MIN_MS + 2_500);
    }
  });

  it('only the host adds bots, only in the lobby, and only into free seats', () => {
    const { t, send } = setup(['A1', 'A2', 'A3', 'A4', 'A5']);
    send('c2', { type: 'addBot', level: 'easy' });
    expect(t.errors('c2')).toContain('NOT_HOST');
    send('c1', { type: 'addBot', level: 'easy' });
    send('c1', { type: 'addBot', level: 'easy' });
    expect(t.errors('c1')).toContain('ROOM_FULL');
    send('c1', { type: 'start' });
    send('c1', { type: 'addBot', level: 'easy' });
    expect(t.errors('c1')).toContain('NOT_IN_LOBBY');
  });
});

describe('Leaker mode through the room', () => {
  it('votes go through the room, and the rematch waits for the vote', () => {
    const { t, send, room, id } = setup(['Arjun', 'Priya', 'Rahul', 'Meera'], 0);
    send('c1', { type: 'updateSettings', settings: { leakerMode: true, turnSeconds: 0 } }, 0);
    expect(t.last('c2').room.settings.leakerMode).toBe(true);
    send('c1', { type: 'start' }, 0);
    const views = ['c1', 'c2', 'c3', 'c4'].map((c) => t.last(c).game!);
    expect(views.filter((v) => v.me!.isLeaker)).toHaveLength(1);
    // Everyone accuses wrongly until the case goes cold.
    let guard = 0;
    while (t.last('c1').game!.phase !== 'GAME_OVER' && guard++ < 50) {
      const g = t.last('c1').game!;
      const conn = ['c1', 'c2', 'c3', 'c4'].find((c) => id(c) === g.turn.playerId)!;
      const a = { who: 'dog', how: 'cable', where: 'pantry', when: 'lunch' };
      send(conn, { type: 'accuse', accusation: a }, 1000 + guard);
    }
    expect(t.last('c1').game!.vote?.open).toBe(true);
    // Hindsight would give the Leaker away, so it waits for the vote.
    t.flush();
    expect(t.last('c1').room.hindsight).toBeNull();
    send('c1', { type: 'rematch' }, 2000);
    expect(t.errors('c1')).toContain('WRONG_PHASE');
    for (const c of ['c1', 'c2', 'c3', 'c4']) {
      const others = t.last(c).game!.players.filter((p) => p.id !== id(c));
      send(c, { type: 'vote', playerId: others[0]!.id }, 2000);
    }
    const g = t.last('c2').game!;
    expect(g.vote?.open).toBe(false);
    expect(t.last('c2').room.hindsight).toHaveLength(4);
    expect(g.leaker).not.toBeNull();
    expect(t.last('c2').room.scoreboard.every((e) => typeof e.points === 'number')).toBe(true);
    send('c1', { type: 'rematch' }, 3000);
    expect(t.last('c1').room.stage).toBe('lobby');
    expect(room.code).toBe('KXRT');
  });
});

describe('persistence', () => {
  it('restores from a snapshot after eviction: same seats and hands, everyone starts disconnected', () => {
    const { t, send, room, id } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    send('c1', { type: 'start' }, 0);
    const seat = id('c2');
    const hand = t.last('c2').game!.me!.hand;
    const snap = JSON.parse(JSON.stringify(room.snapshot()));

    const t2 = new FakeTransport();
    const restored = RoomCore.restore(snap, 5_000, t2, seededRng(3));
    expect(restored.nextWakeAt()).toBeLessThanOrEqual(5_000 + RECONNECT_GRACE_MS);
    // Everyone gets the usual moment to reconnect before they're shown as away.
    restored.connect('n0', 6_000);
    expect(t2.last('n0').room.members.every((m) => m.connected)).toBe(true);
    restored.tick(5_000 + AWAY_SHOW_MS);
    restored.connect('n1', 9_000);
    expect(t2.last('n1').room.members.every((m) => !m.connected)).toBe(true);
    restored.receive('n1', JSON.stringify({ type: 'join', token: tok('Priya'), name: 'Priya', avatar: AV }), 9_000);
    expect(t2.last('n1').room.you?.id).toBe(seat);
    expect(t2.last('n1').game!.me!.hand).toEqual(hand);
    expect(JSON.stringify(snap)).not.toContain('"expired":true');
  });
});

describe('expiry, limits and validation', () => {
  it('expires after 30 minutes without activity', () => {
    const { t, room } = setup(['Arjun'], 0);
    room.tick(ROOM_TTL_MS - 1);
    expect(room.expired).toBe(false);
    room.tick(ROOM_TTL_MS);
    expect(room.expired).toBe(true);
    expect(t.closed.get('c1')).toBe(4004);
  });

  it('answers a ping with a pong, joined or not, without keeping the room alive', () => {
    const { t, room } = setup(['Arjun'], 0);
    room.connect('x', 0);
    const viewsBefore = t.sent.get('c1')!.length;
    room.receive('x', JSON.stringify({ type: 'ping' }), 10);
    room.receive('c1', JSON.stringify({ type: 'ping' }), ROOM_TTL_MS - 10);
    expect(t.sent.get('x')!.at(-1)).toEqual({ type: 'pong', serverNow: 10 });
    expect(t.sent.get('c1')!.at(-1)).toEqual({ type: 'pong', serverNow: ROOM_TTL_MS - 10 });
    expect(t.sent.get('c1')!.length).toBe(viewsBefore + 1);
    expect(t.errors('x')).toEqual([]);
    room.tick(ROOM_TTL_MS);
    expect(room.expired).toBe(true);
  });

  it("sockets that only connect, or redial and rejoin as they were, don't keep a quiet room alive", () => {
    const { t, room, join } = setup(['Arjun', 'Priya'], 0);
    // An open tab on a flaky line redials (and rejoins, unchanged) every few minutes; someone with
    // the link keeps opening it without joining.
    for (let at = 60_000; at < ROOM_TTL_MS; at += 5 * 60_000) {
      room.disconnect('c1', at);
      join('c1', 'Arjun', at + 500);
      room.connect(`look${at}`, at + 1_000);
      room.disconnect(`look${at}`, at + 2_000);
    }
    expect(room.expired).toBe(false);
    expect(room.nextWakeAt()).toBe(ROOM_TTL_MS);
    room.tick(ROOM_TTL_MS);
    expect(room.expired).toBe(true);
    expect(t.closed.get('c1')).toBe(4004);
  });

  it('a page opening an overdue room is told it expired, not shown the dead room', () => {
    const { t, room } = setup(['Arjun'], 0);
    room.connect('late', ROOM_TTL_MS + 5);
    expect(room.expired).toBe(true);
    expect((t.sent.get('late') ?? []).map((m) => m.type)).toEqual(['error']);
    expect(t.errors('late')).toEqual(['ROOM_NOT_FOUND']);
    expect(t.closed.get('late')).toBe(4004);
  });

  it('a newcomer joining, or a rename in the lobby, still counts as activity', () => {
    const { room, join } = setup(['Arjun', 'Priya'], 0);
    join('c3', 'Rahul', 20 * 60_000);
    join('c1', 'Arjun B', 25 * 60_000, tok('Arjun'));
    expect(room.nextWakeAt()).toBe(25 * 60_000 + ROOM_TTL_MS);
  });

  it('caps message size and rate', () => {
    const { t, room } = setup(['Arjun'], 0);
    room.receive('c1', 'x'.repeat(5000), 0);
    expect(t.errors('c1')).toContain('MESSAGE_TOO_LARGE');
    for (let i = 0; i < 40; i++) room.receive('c1', JSON.stringify({ type: 'endTurn' }), 1);
    expect(t.errors('c1')).toContain('RATE_LIMITED');
    for (let i = 0; i < 60; i++) room.receive('c1', '{}', 2);
    expect(t.closed.get('c1')).toBe(4008);
  });

  it('caps open sockets per room, so idle connections cannot multiply every update', () => {
    const { t, room } = setup(['Arjun'], 0);
    for (let i = 0; i < 200; i++) room.connect(`x${i}`, 1);
    const refused = [...t.closed.entries()].filter(([, code]) => code === 4009).map(([id]) => id);
    expect(refused.length).toBeGreaterThan(100);
    // Not ROOM_FULL: the page takes that as "your seat is gone" and stops reconnecting, but a
    // seated player refused here still has their seat and should keep trying.
    expect(t.errors(refused[0]!)).toEqual(['TOO_MANY_CONNECTIONS']);
    // The dropped sockets get no updates afterwards; a known socket can still reconnect.
    const views = (id: string) => (t.sent.get(id) ?? []).filter((m) => m.type === 'view').length;
    const before = views(refused[0]!);
    room.receive('c1', JSON.stringify({ type: 'updateSettings', settings: { turnSeconds: 0 } }), 2);
    expect(views(refused[0]!)).toBe(before);
    room.connect('c1', 3);
    expect(t.closed.has('c1')).toBe(false);
  });

  it('a pile of sockets that never join cannot keep a seated player from getting back in', () => {
    const { t, room, send, id } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    send('c1', { type: 'start' }, 0);
    const priya = id('c2');
    room.disconnect('c2', 1);
    for (let i = 0; i < 100; i++) room.connect(`idle${i}`, 2);
    // Priya reloads: a new socket, her seat still hers. The longest-idle anonymous one makes way.
    room.connect('c2b', 5_000);
    send('c2b', { type: 'join', token: tok('Priya'), name: 'Priya', avatar: AV }, 5_000);
    expect(t.errors('c2b')).toEqual([]);
    expect(t.last('c2b').room.you!.id).toBe(priya);
    expect(t.closed.get('idle0')).toBe(4009);
    // Joined players are never the ones dropped.
    expect(t.closed.has('c1')).toBe(false);
    expect(t.closed.has('c3')).toBe(false);
  });

  it('answers every frame it drops for going too fast, so no move is lost without a word', () => {
    const { t, room } = setup(['Arjun'], 0);
    const before = t.errors('c1').length;
    for (let i = 0; i < 30; i++) room.receive('c1', JSON.stringify({ type: 'endTurn' }), 1);
    // The ones that fit the bucket are refused as "no game"; every one past it is told to slow down.
    expect(t.errors('c1').slice(before).filter((e) => e === 'RATE_LIMITED').length).toBeGreaterThanOrEqual(10);
    expect(t.errors('c1').length - before).toBe(30);
  });

  it('a page that trips the rate limit now and then over a long game is never cut off', () => {
    const { t, room } = setup(['Arjun'], 0);
    // Every minute for two hours, a burst a little past the bucket (a double-tap storm, a reconnect flurry).
    for (let minute = 0; minute < 120; minute++) {
      const at = minute * 60_000;
      for (let i = 0; i < 25; i++) room.receive('c1', JSON.stringify({ type: 'endTurn' }), at);
    }
    expect(t.errors('c1').filter((e) => e === 'RATE_LIMITED').length).toBeGreaterThan(50);
    expect(t.closed.has('c1')).toBe(false);
    // A flood is still closed, and quickly.
    for (let i = 0; i < 80; i++) room.receive('c1', JSON.stringify({ type: 'endTurn' }), 120 * 60_000 + i);
    expect(t.closed.get('c1')).toBe(4008);
  });

  it('binary frames count against the rate limit too', () => {
    const { t, room } = setup(['Arjun'], 0);
    for (let i = 0; i < 100; i++) room.receive('c1', null, 1);
    expect(t.closed.get('c1')).toBe(4008);
    expect(t.errors('c1').filter((e) => e === 'BAD_MESSAGE').length).toBeLessThan(40);
  });

  it('oversized frames count against the rate limit too', () => {
    const { t, room } = setup(['Arjun'], 0);
    for (let i = 0; i < 100; i++) room.receive('c1', 'x'.repeat(5000), 1);
    expect(t.closed.get('c1')).toBe(4008);
  });

  it('rejects junk and unjoined messages', () => {
    const t = new FakeTransport();
    const room = RoomCore.create('KXRT', 0, t, seededRng(1));
    room.connect('x', 0);
    room.receive('x', 'not json', 0);
    room.receive('x', JSON.stringify({ type: 'start' }), 0);
    room.receive('x', JSON.stringify({ type: 'nope' }), 0);
    expect(t.errors('x')).toEqual(['BAD_MESSAGE', 'NOT_JOINED', 'BAD_MESSAGE']);
  });

  it('validates messages strictly', () => {
    expect(parseClientMessage({ type: 'join', token: 'short', name: 'A', avatar: AV }).ok).toBe(false);
    expect(parseClientMessage({ type: 'join', token: tok('a'), name: 'Arjun', avatar: { emoji: '💩', color: '#FF5A36' } }).ok).toBe(false);
    expect(parseClientMessage({ type: 'updateSettings', settings: { evil: true } }).ok).toBe(false);
    expect(parseClientMessage({ type: 'makeTheory', theory: ['who'] }).ok).toBe(false);
    expect(parseClientMessage({ type: 'disprove', card: 'x'.repeat(100) }).ok).toBe(false);
    expect(parseClientMessage({ type: 'endTurn', extra: 1 }).ok).toBe(true);
  });

  it('sanitizes nicknames', () => {
    expect(sanitizeName('  Priya   K  ')).toBe('Priya K');
    expect(sanitizeName('<b>hi</b>')).toBe('bhi/b');
    expect(sanitizeName('a​b')).toBe('ab');
    expect(sanitizeName('x')).toBeNull();
    expect(sanitizeName('x'.repeat(17))).toBeNull();
    expect(sanitizeName('🕵️‍♀️🕵️‍♀️')).not.toBeNull();
    // Joiners inside emoji survive; stray ones are dropped.
    expect(sanitizeName('👨\u200D👩\u200D👧 Fam')).toBe('👨\u200D👩\u200D👧 Fam');
    expect(sanitizeName('Dev 🧑\u200D💻')).toBe('Dev 🧑\u200D💻');
    expect(sanitizeName('a\u200Db')).toBe('ab');
    // Characters that draw nothing can't make a name nobody can see.
    for (const blank of ['\u3164\u3164', '\u2800\u2800', '\u115F\u1160', '\uFFA0\uFFA0', '\u0300\u0301', '\uFE0F\uFE0F', '\u034F\u034F']) {
      expect(sanitizeName(blank)).toBeNull();
    }
    expect(sanitizeName('Jo\u3164\u3164')).toBe('Jo');
    // Selectors that look like nothing can't make a second "Arjun"; an emoji's own selector stays.
    for (const mark of ['\uFE0F', '\uFE00', '\u{E0100}', '\u180B', '\u17B4', '\u17B5']) expect(sanitizeName(`Arjun${mark}`)).toBe('Arjun');
    expect(sanitizeName('Love ❤\uFE0F')).toBe('Love ❤\uFE0F');
    expect(sanitizeName('No 1\uFE0F\u20E3')).toBe('No 1\uFE0F\u20E3');
    expect(sanitizeName('Zo\u00EB \u2764\uFE0F')).toBe('Zo\u00EB \u2764\uFE0F');
    expect(sanitizeName('Cafe\u0301')).toBe('Caf\u00E9');
    // Subdivision flags (Scotland, Wales, England) are a black flag plus invisible tag letters: keep them whole.
    const scotland = '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}';
    expect(sanitizeName(`Al ${scotland}`)).toBe(`Al ${scotland}`);
    // Stray tag letters anywhere else still go.
    expect(sanitizeName('Bo\u{E0020}b\u{E0041}')).toBe('Bob');
    expect(sanitizeName(`Al \u{E0067}\u{E0062}\u{E007F}`)).toBe('Al');
  });

  it('room codes avoid look-alike letters and the blocklist', () => {
    const rng = seededRng(9);
    for (let i = 0; i < 2000; i++) {
      const code = generateRoomCode(rng);
      expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
      expect(isBlockedCode(code)).toBe(false);
    }
    expect(isBlockedCode('FUCK')).toBe(true);
    expect(isBlockedCode('XASS')).toBe(true);
  });
});

describe('player counts for the admin', () => {
  const joins = (t: FakeTransport) => t.events.filter((e) => e.type === 'player_joined');

  it('reads how a player arrived, leniently: an unknown value is "unknown", never a refused join', () => {
    const base = { type: 'join', token: tok('a'), name: 'Arjun', avatar: AV };
    expect(parseClientMessage({ ...base, via: 'invite_link' })).toEqual({ ok: true, msg: { ...base, via: 'invite_link' } });
    expect(parseClientMessage({ ...base, via: 'carrier-pigeon' })).toEqual({ ok: true, msg: { ...base, via: 'unknown' } });
    expect(parseClientMessage(base)).toEqual({ ok: true, msg: base });
  });

  it('counts each device once per room, with how it got there, and not on reconnects', () => {
    const { t, room, send, join } = setup([]);
    room.connect('c1', 1_000);
    send('c1', { type: 'join', token: tok('Arjun'), name: 'Arjun', avatar: AV, via: 'created' });
    room.connect('c2', 1_000);
    send('c2', { type: 'join', token: tok('Priya'), name: 'Priya', avatar: AV, via: 'invite_link' });
    // A redial, and a second tab: the same member, not a new player.
    room.connect('c3', 1_000);
    send('c3', { type: 'join', token: tok('Priya'), name: 'Priya', avatar: AV, via: 'invite_link' });
    // A page that doesn't say (older, or Do Not Track): not counted.
    join('c4', 'Rahul');
    expect(joins(t)).toEqual([
      { type: 'player_joined', room: 'KXRT', device: tok('Arjun'), creator: true, via: 'created' },
      { type: 'player_joined', room: 'KXRT', device: tok('Priya'), creator: false, via: 'invite_link' },
    ]);
  });

  it("doesn't count someone again when they come back to watch the game they left", () => {
    const { t, room, send } = setup([]);
    const via = 'invite_link';
    const joinVia = (conn: string, name: string, at: number) => {
      room.connect(conn, at);
      send(conn, { type: 'join', token: tok(name), name, avatar: AV, via }, at);
    };
    ['Arjun', 'Priya', 'Rahul'].forEach((n, i) => joinVia(`c${i + 1}`, n, 1_000));
    send('c1', { type: 'start' });
    send('c3', { type: 'leave' }, 2_000);
    joinVia('c4', 'Rahul', 3_000);
    expect(t.last('c4').room.you!.role).toBe('spectator');
    send('c4', { type: 'leave' }, 4_000);
    joinVia('c5', 'Rahul', 5_000);
    expect(joins(t)).toHaveLength(3);
  });

  it("doesn't count bots", () => {
    const { t, room, send } = setup([]);
    room.connect('c1', 1_000);
    send('c1', { type: 'join', token: tok('Arjun'), name: 'Arjun', avatar: AV, via: 'created' });
    send('c1', { type: 'addBot', level: 'easy' });
    expect(joins(t)).toHaveLength(1);
  });
});

describe('quick reactions', () => {
  const reactsTo = (t: FakeTransport, conn: string) => (t.sent.get(conn) ?? []).filter((m) => m.type === 'react');

  it('only takes reactions from the fixed set', () => {
    expect(parseClientMessage({ type: 'react', reaction: 'gasp' })).toEqual({ ok: true, msg: { type: 'react', reaction: 'gasp' } });
    for (const reaction of ['nope', '', 'GASP', 7, null, { id: 'gasp' }, '<b>gasp</b>', 'constructor', 'toString']) {
      expect(parseClientMessage({ type: 'react', reaction }).ok).toBe(false);
    }
    expect(parseClientMessage({ type: 'react' }).ok).toBe(false);
  });

  it('passes a reaction to everyone in the room, with who sent it, without a new view or a save', () => {
    const { t, room, send, id } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    send('c1', { type: 'start' }, 0);
    room.connect('look', 0);
    room.takeDirty();
    const before = JSON.stringify(room.snapshot());
    const sentBefore = new Map([...t.sent].map(([c, m]) => [c, m.length]));
    send('c2', { type: 'react', reaction: 'suspicious' }, 10);
    for (const c of ['c1', 'c2', 'c3', 'look']) {
      expect(t.sent.get(c)!.slice(sentBefore.get(c) ?? 0)).toEqual([{ type: 'react', from: id('c2'), reaction: 'suspicious' }]);
    }
    expect(room.takeDirty()).toBe(false);
    expect(JSON.stringify(room.snapshot())).toBe(before);
    expect(JSON.stringify(t.last('c1').game)).not.toContain('suspicious');
  });

  it('works in the lobby too', () => {
    const { t, send, id } = setup(['Arjun', 'Priya'], 0);
    send('c1', { type: 'react', reaction: 'hmm' }, 0);
    expect(reactsTo(t, 'c2')).toEqual([{ type: 'react', from: id('c1'), reaction: 'hmm' }]);
  });

  it('drops reactions past the burst without an error, then lets one through per refill', () => {
    const { t, send } = setup(['Arjun', 'Priya'], 0);
    for (let i = 0; i < REACT_BURST + 4; i++) send('c1', { type: 'react', reaction: 'gasp' }, 100);
    expect(reactsTo(t, 'c2').length).toBe(REACT_BURST);
    expect(t.errors('c1')).toEqual([]);
    send('c1', { type: 'react', reaction: 'gasp' }, 100 + REACT_REFILL_MS - 50);
    expect(reactsTo(t, 'c2').length).toBe(REACT_BURST);
    send('c1', { type: 'react', reaction: 'gasp' }, 100 + REACT_REFILL_MS);
    expect(reactsTo(t, 'c2').length).toBe(REACT_BURST + 1);
    // The other player has their own allowance.
    send('c2', { type: 'react', reaction: 'gasp' }, 100 + REACT_REFILL_MS);
    expect(reactsTo(t, 'c1').length).toBe(REACT_BURST + 2);
  });

  it('shares one allowance between the tabs of one player', () => {
    const { t, send, join } = setup(['Arjun', 'Priya'], 0);
    join('c1b', 'Arjun', 0);
    for (let i = 0; i < REACT_BURST; i++) send('c1', { type: 'react', reaction: 'gasp' }, 0);
    send('c1b', { type: 'react', reaction: 'gasp' }, 0);
    expect(reactsTo(t, 'c2').length).toBe(REACT_BURST);
  });

  it('ignores spectators, unknown ids and anyone not joined', () => {
    const { t, room, send, join } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    send('c1', { type: 'start' }, 0);
    join('c5', 'Late', 0);
    expect(t.last('c5').room.you?.role).toBe('spectator');
    send('c5', { type: 'react', reaction: 'gasp' }, 0);
    expect(reactsTo(t, 'c1')).toEqual([]);
    expect(t.errors('c5')).toEqual([]);

    send('c1', { type: 'react', reaction: 'shrug' }, 0);
    expect(t.errors('c1')).toEqual(['BAD_MESSAGE']);
    expect(reactsTo(t, 'c2')).toEqual([]);

    room.connect('x', 0);
    send('x', { type: 'react', reaction: 'gasp' }, 0);
    expect(t.errors('x')).toEqual(['NOT_JOINED']);
    expect(reactsTo(t, 'c2')).toEqual([]);
  });

  it("a socket that only ever reacts doesn't keep a quiet room alive", () => {
    const { t, room, send } = setup(['Arjun', 'Priya'], 0);
    for (let at = 0; at < ROOM_TTL_MS; at += REACT_REFILL_MS * 4) send('c1', { type: 'react', reaction: 'hmm' }, at);
    expect(room.expired).toBe(false);
    expect(room.nextWakeAt()).toBe(ROOM_TTL_MS);
    room.tick(ROOM_TTL_MS);
    expect(room.expired).toBe(true);
    expect(t.closed.get('c1')).toBe(4004);
    // Nothing more goes out once it has expired, reactions included.
    const sent = t.sent.get('c2')!.length;
    send('c1', { type: 'react', reaction: 'hmm' }, ROOM_TTL_MS + 1);
    expect(t.sent.get('c2')!.length).toBe(sent);
  });

  it("doesn't touch the game: turn, clock and phase are as they were", () => {
    const { t, send } = setup(['Arjun', 'Priya', 'Rahul'], 0);
    send('c1', { type: 'start' }, 0);
    const g = t.last('c1').game!;
    send('c2', { type: 'react', reaction: 'calledIt' }, 50);
    const after = t.last('c1').game!;
    expect(after).toBe(g);
  });
});

describe('hidden information through the room', () => {
  it("a Leaker's lie sends nothing to anyone else until it goes public", () => {
    let checked = 0;
    for (let seed = 1; seed <= 30 && checked < 3; seed++) {
      const t = new FakeTransport();
      const room = RoomCore.create('KXRT', 0, t, seededRng(seed));
      const conns = ['c1', 'c2', 'c3', 'c4'];
      const names = ['Arjun', 'Priya', 'Rahul', 'Meera'];
      conns.forEach((c, i) => {
        room.connect(c, 0);
        room.receive(c, JSON.stringify({ type: 'join', token: tok(names[i]!), name: names[i], avatar: AV }), 0);
      });
      const send = (c: string, msg: object, at: number) => room.receive(c, JSON.stringify(msg), at);
      send('c1', { type: 'updateSettings', settings: { leakerMode: true, turnSeconds: 0 } }, 0);
      send('c1', { type: 'start' }, 0);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const state = () => (room as any).s.game as GameState;
      const g = state();
      const leaker = g.leaker!;
      if (g.turn.playerId === leaker) continue;
      const connOf = (pid: string) => conns.find((c) => t.last(c).room.you!.id === pid)!;
      const theorist = g.players.find((p) => p.id === g.turn.playerId)!;
      const lk = g.players.find((p) => p.id === leaker)!;
      const c = getCase(g.caseId);
      const theory: Record<string, string> = {};
      for (const cat of g.categories) {
        const inCat = (id: string) => c.categories.find((k) => k.id === cat)!.cards.some((x) => x.id === id);
        theory[cat] = lk.hand.find(inCat) ?? theorist.hand.find(inCat) ?? g.faceUp.find(inCat) ?? g.answer[cat]!;
      }
      send(connOf(theorist.id), { type: 'makeTheory', theory }, 10);
      const p = state().pending;
      if (p?.disprover !== leaker || !p.canLie || p.passAt === undefined || p.passAt <= 20) continue;
      const others = conns.filter((cn) => cn !== connOf(leaker));
      const before = others.map((cn) => t.sent.get(cn)!.length);
      send(connOf(leaker), { type: 'lie' }, 20);
      expect(state().pending?.lied).toBe(true);
      // The Leaker's own screen knows; nobody else gets so much as a message.
      expect(t.last(connOf(leaker)).game!.pending!.lied).toBe(true);
      expect(others.map((cn) => t.sent.get(cn)!.length)).toEqual(before);
      // At the drawn time it goes public like any honest pass.
      room.tick(p.passAt);
      expect(t.last(others[0]!).game!.log.some((e) => e.event.type === 'couldNotDisprove' && e.event.player === leaker)).toBe(true);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('leaving', () => {
  /** Four players in Leaker mode, everyone accusing wrongly until the case goes cold and the vote opens. */
  function toVote() {
    const r = setup(['Arjun', 'Priya', 'Rahul', 'Meera'], 0);
    const { t, send, id } = r;
    send('c1', { type: 'updateSettings', settings: { leakerMode: true, turnSeconds: 0 } }, 0);
    send('c1', { type: 'start' }, 0);
    let guard = 0;
    while (t.last('c1').game!.phase !== 'GAME_OVER' && guard++ < 50) {
      const g = t.last('c1').game!;
      const conn = ['c1', 'c2', 'c3', 'c4'].find((c) => id(c) === g.turn.playerId)!;
      send(conn, { type: 'accuse', accusation: { who: 'dog', how: 'cable', where: 'pantry', when: 'lunch' } }, 1000 + guard);
    }
    expect(t.last('c1').game!.vote?.open).toBe(true);
    return r;
  }

  it('the Leaker vote closes as soon as everyone still in the room has voted', () => {
    const { t, send, id } = toVote();
    send('c4', { type: 'leave' }, 2000);
    for (const c of ['c1', 'c2', 'c3']) {
      const other = t.last(c).game!.players.find((p) => p.id !== id(c))!;
      send(c, { type: 'vote', playerId: other.id }, 2000);
    }
    expect(t.last('c1').game!.vote?.open).toBe(false);
    send('c1', { type: 'rematch' }, 2001);
    expect(t.last('c1').room.stage).toBe('lobby');
  });

  it('the Leaker vote closes when the last one yet to vote leaves', () => {
    const { t, send, id } = toVote();
    for (const c of ['c1', 'c2', 'c3']) {
      const other = t.last(c).game!.players.find((p) => p.id !== id(c))!;
      send(c, { type: 'vote', playerId: other.id }, 2000);
    }
    expect(t.last('c1').game!.vote?.open).toBe(true);
    send('c4', { type: 'leave' }, 2100);
    expect(t.last('c1').game!.vote?.open).toBe(false);
  });

  it('leaving by mistake and coming straight back mid-game keeps one scoreboard row', () => {
    const { t, send, join, id } = setup(['Arjun', 'Priya', 'Rahul', 'Meera'], 0);
    send('c1', { type: 'updateSettings', settings: { turnSeconds: 0 } }, 0);
    send('c1', { type: 'start' }, 0);
    const meera = id('c4');
    send('c4', { type: 'leave' }, 10);
    join('c4b', 'Meera', 20);
    expect(t.last('c4b').room.you!.role).toBe('spectator');
    // The rest play it out (everyone accuses wrongly until the case goes cold).
    const play = (conns: string[], at: number) => {
      let guard = 0;
      while (t.last('c1').game!.phase !== 'GAME_OVER' && guard++ < 50) {
        const g = t.last('c1').game!;
        const conn = conns.find((c) => id(c) === g.turn.playerId)!;
        send(conn, { type: 'accuse', accusation: { who: 'dog', how: 'cable', where: 'pantry', when: 'lunch' } }, at + guard);
      }
    };
    play(['c1', 'c2', 'c3'], 100);
    send('c1', { type: 'rematch' }, 200);
    // Back at the table under the id the scoreboard already knows.
    expect(id('c4b')).toBe(meera);
    expect(t.last('c4b').room.you!.role).toBe('player');
    send('c1', { type: 'start' }, 300);
    play(['c1', 'c2', 'c3', 'c4b'], 400);
    const rows = t.last('c1').room.scoreboard.filter((e) => e.name === 'Meera');
    expect(rows).toHaveLength(1);
  });

  it('coming back to watch, then leaving again, still remembers the id from the game you left', () => {
    const { t, send, join, id } = setup(['Arjun', 'Priya', 'Rahul', 'Meera'], 0);
    send('c1', { type: 'start' }, 0);
    const meera = id('c4');
    send('c4', { type: 'leave' }, 10);
    join('c4b', 'Meera', 20);
    send('c4b', { type: 'leave' }, 30);
    join('c4c', 'Meera', 40);
    send('c4c', { type: 'leave' }, 50);
    // Once the game is over and the table is back in the lobby, the old id is theirs again.
    send('c2', { type: 'leave' }, 60);
    send('c3', { type: 'leave' }, 70);
    send('c1', { type: 'rematch' }, 80);
    join('c4d', 'Meera', 90);
    expect(id('c4d')).toBe(meera);
  });
});
