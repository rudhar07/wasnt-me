import { describe, expect, it } from 'vitest';
import { seededRng, type PlayerView } from '@wasnt-me/engine';
import { RoomCore, type Transport } from '../src/room';
import { parseClientMessage, type RoomView, type ServerMessage } from '../src/protocol';

const AV = { emoji: '🦊', color: '#FF5A36' };

function setup(n: number) {
  const sent = new Map<string, ServerMessage[]>();
  const t: Transport = {
    send: (id, msg) => void (sent.get(id) ?? sent.set(id, []).get(id)!).push(msg),
    close: () => undefined,
    defer: (fn) => fn(),
  };
  const room = RoomCore.create('KXRT', 0, t, seededRng(42));
  const send = (conn: string, msg: object) => room.receive(conn, JSON.stringify(msg), 0);
  for (let i = 1; i <= n; i++) {
    room.connect(`c${i}`, 0);
    send(`c${i}`, { type: 'join', token: `token-p${i}-0123456789abcdef`, name: `P${i}`, avatar: AV });
  }
  const last = (conn: string): { room: RoomView; game: PlayerView | null } => {
    const v = (sent.get(conn) ?? []).filter((m) => m.type === 'view').at(-1);
    if (!v || v.type !== 'view') throw new Error(`no view for ${conn}`);
    return v;
  };
  const errors = (conn: string) => (sent.get(conn) ?? []).flatMap((m) => (m.type === 'error' ? [m.code] : []));
  return { room, send, last, errors };
}

describe('Even deal', () => {
  it('is on in a new room, and only a boolean is accepted', () => {
    const { send, last, errors } = setup(3);
    expect(last('c1').room.settings.evenDeal).toBe(true);
    send('c1', { type: 'updateSettings', settings: { evenDeal: false } });
    expect(last('c2').room.settings.evenDeal).toBe(false);
    send('c1', { type: 'updateSettings', settings: { evenDeal: 'yes' } });
    expect(errors('c1')).toEqual(['BAD_MESSAGE']);
    expect(parseClientMessage({ type: 'updateSettings', settings: { evenDeal: 1 } }).ok).toBe(false);
    expect(parseClientMessage({ type: 'updateSettings', settings: { evenDeal: true } }).ok).toBe(true);
  });

  it('deals 4 players the same number of cards with nothing face-up, and tells everyone the spares', () => {
    const { send, last } = setup(4);
    send('c1', { type: 'updateSettings', settings: { includeOptional: false } });
    send('c1', { type: 'start' });
    const views = ['c1', 'c2', 'c3', 'c4'].map((c) => last(c).game!);
    for (const v of views) {
      expect(v.faceUp).toEqual([]);
      expect(v.me!.hand).toHaveLength(4);
      expect(v.extras).toHaveLength(1);
      expect(v.extras).toEqual(views[0]!.extras);
    }
  });

  it('keeps the old uneven deal when the host turns it off', () => {
    const { send, last } = setup(4);
    send('c1', { type: 'updateSettings', settings: { includeOptional: false, evenDeal: false } });
    send('c1', { type: 'start' });
    const v = last('c1').game!;
    expect(v.faceUp).toHaveLength(3);
    expect(v.extras).toEqual([]);
  });

  it('turns it on for a room saved before it existed', () => {
    const { room } = setup(3);
    const snap = JSON.parse(JSON.stringify(room.snapshot()));
    delete snap.settings.evenDeal;
    const back = RoomCore.restore(snap, 10, { send: () => undefined, close: () => undefined, defer: (fn) => fn() }, seededRng(7));
    expect(back.snapshot().settings.evenDeal).toBe(true);
  });
});
