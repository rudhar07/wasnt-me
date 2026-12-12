import { describe, expect, it, vi } from 'vitest';

// Make the bots' brain fail on demand, to check the room copes when a bot can't move.
const mode = vi.hoisted(() => ({ value: 'ok' as 'ok' | 'throw' | 'bad' }));
vi.mock('@wasnt-me/engine', async (orig) => {
  const real = await orig<typeof import('@wasnt-me/engine')>();
  return {
    ...real,
    botAction: (...args: Parameters<typeof real.botAction>) => {
      if (mode.value === 'throw') throw new Error('bot brain crashed');
      if (mode.value === 'bad') return { type: 'endTurn' } as const; // not legal at the start of a turn
      return real.botAction(...args);
    },
  };
});

const { seededRng } = await import('@wasnt-me/engine');
const { RoomCore } = await import('../src/room');
import type { Transport } from '../src/room';
import type { ServerMessage } from '../src/protocol';

function botGame() {
  const views: ServerMessage[] = [];
  const t: Transport = { send: (_id, m) => void views.push(m), close: () => undefined, defer: () => undefined };
  const room = RoomCore.create('KXRT', 0, t, seededRng(7));
  const send = (msg: object, at: number) => room.receive('c1', JSON.stringify(msg), at);
  room.connect('c1', 0);
  send({ type: 'join', token: 'token-arjun-0123456789abcdef', name: 'Arjun', avatar: { emoji: '🦊', color: '#FF5A36' } }, 0);
  send({ type: 'addBot', level: 'easy' }, 0);
  send({ type: 'addBot', level: 'easy' }, 0);
  send({ type: 'updateSettings', settings: { turnSeconds: 0, includeOptional: false } }, 0);
  send({ type: 'start' }, 0);
  const last = () => {
    const v = views.filter((m) => m.type === 'view').at(-1);
    if (!v || v.type !== 'view') throw new Error('no view');
    return v;
  };
  return { room, last };
}

describe.each(['throw', 'bad'] as const)('a bot that cannot move (%s)', (m) => {
  it('has its turn skipped instead of stalling the table (timer off)', () => {
    mode.value = 'ok';
    const { room, last } = botGame();
    const me = last().room.you!.id;
    mode.value = m;
    let now = 1;
    let botTurns = 0;
    for (let i = 0; i < 20; i++) {
      const g = last().game!;
      if (g.turn.playerId === me) {
        // Hand the turn on: theory, then (once any disprove is done) end it.
        if (g.phase === 'TURN') room.receive('c1', JSON.stringify({ type: 'makeTheory', theory: { who: 'dog', how: 'chai', where: 'pantry' } }), now);
        else if (g.phase === 'POST_THEORY') room.receive('c1', JSON.stringify({ type: 'endTurn' }), now);
      } else if (g.phase === 'TURN') botTurns += 1;
      const wake = room.nextWakeAt()!;
      // Nothing but the 30-minute room expiry left to wait for would mean the game is stuck.
      expect(wake - now).toBeLessThan(10 * 60_000);
      now = Math.max(now + 1, wake);
      room.tick(now);
    }
    expect(botTurns).toBeGreaterThan(1);
    mode.value = 'ok';
  });
});
