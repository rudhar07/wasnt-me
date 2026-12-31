import { describe, expect, it } from 'vitest';
import { seededRng } from '@wasnt-me/engine';
import { CHAT_BURST, RoomCore, type Transport } from '../src/room';
import { CHAT_KEEP, CHAT_MAX_CHARS, parseClientMessage, sanitizeChat, type ChatLine, type RoomView, type ServerMessage } from '../src/protocol';

class FakeTransport implements Transport {
  sent = new Map<string, ServerMessage[]>();
  send(id: string, msg: ServerMessage): void {
    if (!this.sent.has(id)) this.sent.set(id, []);
    this.sent.get(id)!.push(msg);
  }
  close(): void {}
  defer(fn: () => void): void {
    fn();
  }
  room(id: string): RoomView {
    const v = (this.sent.get(id) ?? []).filter((m) => m.type === 'view').at(-1);
    if (!v || v.type !== 'view') throw new Error(`no view for ${id}`);
    return v.room;
  }
  chat(id: string): { lines: ChatLine[]; reset?: boolean }[] {
    return (this.sent.get(id) ?? []).flatMap((m) => (m.type === 'chat' ? [m] : []));
  }
  errors(id: string): string[] {
    return (this.sent.get(id) ?? []).flatMap((m) => (m.type === 'error' ? [m.code] : []));
  }
  toasts(id: string): string[] {
    return (this.sent.get(id) ?? []).flatMap((m) => (m.type === 'toast' ? [m.message] : []));
  }
}

const AV = { emoji: '🦊', color: '#FF5A36' };
const tok = (name: string) => `token-${name}-0123456789abcdef`;

function setup(names = ['Arjun', 'Priya', 'Rahul'], now = 1_000) {
  const t = new FakeTransport();
  const room = RoomCore.create('KXRT', now, t, seededRng(7));
  const send = (conn: string, msg: object, at = now) => room.receive(conn, JSON.stringify(msg), at);
  const join = (conn: string, name: string, at = now) => {
    room.connect(conn, at);
    send(conn, { type: 'join', token: tok(name), name, avatar: AV }, at);
  };
  names.forEach((n, i) => join(`c${i + 1}`, n));
  const id = (conn: string) => t.room(conn).you!.id;
  return { t, room, send, join, id };
}

describe('room chat', () => {
  it('sends a message to everyone in the room, with who sent it', () => {
    const { t, send, id } = setup();
    send('c2', { type: 'chat', text: '  hello   detectives  ' });
    for (const c of ['c1', 'c2', 'c3']) {
      const last = t.chat(c).at(-1)!;
      expect(last.reset).toBeUndefined();
      expect(last.lines).toHaveLength(1);
      expect(last.lines[0]).toMatchObject({ from: id('c2'), name: 'Priya', text: 'hello detectives' });
    }
  });

  it("never reaches a socket that hasn't joined the room", () => {
    const { t, room, send } = setup();
    room.connect('lurker', 1_000);
    send('c2', { type: 'chat', text: 'secret plan' });
    expect(t.chat('lurker')).toEqual([]);
    expect(t.chat('c1').at(-1)!.lines[0]!.text).toBe('secret plan');
  });

  it('masks strong swearing in a line before it is kept or sent, and in a name', () => {
    const { t, send, join } = setup(['Arjun', 'Priya']);
    send('c2', { type: 'chat', text: 'kya bhenchod move tha, class act' });
    expect(t.chat('c1').at(-1)!.lines[0]!.text).toBe('kya •••••••• move tha, class act');
    join('c3', 'Fuck4ll');
    expect(t.room('c1').members.map((m) => m.name)).toContain('•••••••');
    join('c4', 'Dick');
    expect(t.room('c1').members.map((m) => m.name)).toContain('Dick');
    join('c5', 'late');
    expect(t.chat('c5').find((m) => m.reset)!.lines[0]!.text).toBe('kya •••••••• move tha, class act');
  });

  it('gives someone who joins later the chat so far', () => {
    const { t, send, join } = setup(['Arjun', 'Priya']);
    send('c1', { type: 'chat', text: 'first' });
    send('c2', { type: 'chat', text: 'second' });
    join('c3', 'Rahul');
    const history = t.chat('c3').find((m) => m.reset)!;
    expect(history.lines.map((l) => l.text)).toEqual(['first', 'second']);
  });

  it('keeps only the latest messages', () => {
    const { t, send, join } = setup(['Arjun']);
    for (let i = 0; i < CHAT_KEEP + 10; i++) send('c1', { type: 'chat', text: `m${i}` }, 1_000 + i * 2_000);
    join('c2', 'Priya', 1_000 + (CHAT_KEEP + 10) * 2_000);
    const history = t.chat('c2').find((m) => m.reset)!;
    expect(history.lines).toHaveLength(CHAT_KEEP);
    expect(history.lines.at(-1)!.text).toBe(`m${CHAT_KEEP + 9}`);
  });

  it('refuses blank messages and a flood, and cleans what it sends', () => {
    const { t, send } = setup();
    send('c1', { type: 'chat', text: '   ​  ' });
    expect(t.errors('c1')).toContain('BAD_MESSAGE');
    for (let i = 0; i < CHAT_BURST + 3; i++) send('c1', { type: 'chat', text: `spam ${i}` });
    expect(t.chat('c2').filter((m) => !m.reset)).toHaveLength(CHAT_BURST);
    expect(t.errors('c1')).toContain('RATE_LIMITED');
    expect(sanitizeChat('<b>hi</b>\nthere')).toBe('bhi/b there');
    expect(sanitizeChat('x'.repeat(CHAT_MAX_CHARS + 50))).toHaveLength(CHAT_MAX_CHARS);
  });

  it('works mid-game too', () => {
    const { t, send } = setup();
    send('c1', { type: 'start' });
    send('c3', { type: 'chat', text: 'gl' });
    expect(t.chat('c1').at(-1)!.lines[0]!.text).toBe('gl');
  });
});

describe('handing over host', () => {
  it('the host can make someone else host, in the lobby or mid-game', () => {
    const { t, send, id } = setup();
    send('c1', { type: 'makeHost', playerId: id('c2') });
    expect(t.room('c3').hostId).toBe(id('c2'));
    expect(t.toasts('c2')).toContain("You're now the host.");
    send('c2', { type: 'start' });
    send('c2', { type: 'makeHost', playerId: id('c3') });
    expect(t.room('c1').hostId).toBe(id('c3'));
  });

  it('only the host can, and never to a bot or themselves', () => {
    const { t, send, id } = setup();
    send('c2', { type: 'makeHost', playerId: id('c2') });
    expect(t.errors('c2')).toContain('NOT_HOST');
    send('c1', { type: 'addBot', level: 'easy' });
    const bot = t.room('c1').members.find((m) => m.bot)!;
    send('c1', { type: 'makeHost', playerId: bot.id });
    send('c1', { type: 'makeHost', playerId: id('c1') });
    expect(t.room('c1').hostId).toBe(id('c1'));
  });

  it('never to someone who is away', () => {
    const { t, room, send, id } = setup();
    const priya = id('c2');
    room.disconnect('c2', 2_000);
    send('c1', { type: 'makeHost', playerId: priya }, 2_000);
    expect(t.room('c1').hostId).toBe(id('c1'));
    expect(t.errors('c1')).toContain('BAD_MESSAGE');
  });

  it('validates the new messages', () => {
    expect(parseClientMessage({ type: 'makeHost', playerId: 'abc' }).ok).toBe(true);
    expect(parseClientMessage({ type: 'makeHost' }).ok).toBe(false);
    expect(parseClientMessage({ type: 'chat', text: 5 }).ok).toBe(false);
    expect(parseClientMessage({ type: 'updateSettings', settings: { tipLevel: 'easy', notebookMode: 'guided' } }).ok).toBe(true);
    expect(parseClientMessage({ type: 'updateSettings', settings: { tipLevel: 'impossible' } }).ok).toBe(false);
  });
});
