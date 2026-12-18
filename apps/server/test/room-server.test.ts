import { describe, expect, it, vi } from 'vitest';

// The Durable Object class extends partyserver's Server (Workers runtime only); a bare class stands in.
vi.mock('partyserver', () => ({
  Server: class {},
  getServerByName: vi.fn(),
  routePartykitRequest: vi.fn(async () => null),
}));

const { RoomServer } = await import('../src/index');
const { RoomCore } = await import('../src/room');

interface FakeConn {
  id: string;
  sent: string[];
  send(s: string): void;
  close(): void;
}

function conn(id: string): FakeConn {
  return {
    id,
    sent: [],
    send(s) {
      this.sent.push(s);
    },
    close() {},
  };
}

function fakeStorage() {
  const data = new Map<string, unknown>();
  return {
    data,
    alarm: null as number | null,
    failPut: false,
    async get(k: string) {
      return data.get(k);
    },
    async put(k: string, v: unknown) {
      if (this.failPut) throw new Error('storage write failed');
      data.set(k, v);
    },
    async setAlarm(at: number) {
      this.alarm = at;
    },
    async deleteAlarm() {
      this.alarm = null;
    },
    async deleteAll() {
      data.clear();
    },
  };
}

async function server() {
  const storage = fakeStorage();
  const s = new (RoomServer as unknown as new () => InstanceType<typeof RoomServer>)();
  Object.assign(s, { ctx: { storage, waitUntil: () => undefined }, env: {} });
  await s.claim('KXRT');
  return { s, storage };
}

const AV = { emoji: '🦊', color: '#FF5A36' };

describe('room server', () => {
  it('a socket to a code nobody made is turned away and leaves nothing stored', async () => {
    const storage = fakeStorage();
    const s = new (RoomServer as unknown as new () => InstanceType<typeof RoomServer>)();
    Object.assign(s, { ctx: { storage, waitUntil: () => undefined }, env: {} });
    storage.data.set('__ps_name', 'ZZZZ');
    const c = conn('a');
    await s.onConnect(c as never);
    expect(c.sent.map((m) => JSON.parse(m).code)).toEqual(['ROOM_NOT_FOUND']);
    expect(storage.data.size).toBe(0);
  });

  it('tells the sender when handling their message throws, and still answers the next one', async () => {
    const { s } = await server();
    const c = conn('a');
    await s.onConnect(c as never);
    await s.onMessage(c as never, JSON.stringify({ type: 'join', token: 'token-a-0123456789abcdef', name: 'Arjun', avatar: AV }));
    const spy = vi.spyOn(RoomCore.prototype, 'receive').mockImplementationOnce(() => {
      throw new Error('boom');
    });
    c.sent.length = 0;
    await s.onMessage(c as never, JSON.stringify({ type: 'addBot', level: 'easy' }));
    const replies = c.sent.map((m) => JSON.parse(m));
    expect(replies.some((m) => m.type === 'error' && m.code === 'SERVER_ERROR')).toBe(true);
    // Everyone is sent the room as it really is.
    expect(replies.some((m) => m.type === 'view')).toBe(true);
    spy.mockRestore();
    c.sent.length = 0;
    await s.onMessage(c as never, JSON.stringify({ type: 'addBot', level: 'easy' }));
    const view = c.sent.map((m) => JSON.parse(m)).filter((m) => m.type === 'view').at(-1);
    expect(view.room.members).toHaveLength(2);
  });

  it('keeps the next alarm set when storing the room fails, and stores it on the next save', async () => {
    const { s, storage } = await server();
    const c = conn('a');
    await s.onConnect(c as never);
    storage.alarm = null;
    storage.failPut = true;
    await s.onMessage(c as never, JSON.stringify({ type: 'join', token: 'token-a-0123456789abcdef', name: 'Arjun', avatar: AV }));
    expect(storage.alarm).not.toBeNull();
    storage.failPut = false;
    await s.onMessage(c as never, JSON.stringify({ type: 'ping' }));
    const stored = storage.data.get('room') as { members: Array<{ name: string }> };
    expect(stored.members.map((m) => m.name)).toEqual(['Arjun']);
  });
});
