import { describe, expect, it, vi } from 'vitest';

// Record every view the room hands a bot's brain.
const calls = vi.hoisted(() => [] as Array<{ view: unknown; level: string }>);
vi.mock('@wasnt-me/engine', async (orig) => {
  const real = await orig<typeof import('@wasnt-me/engine')>();
  return {
    ...real,
    botAction: (...args: Parameters<typeof real.botAction>) => {
      calls.push({ view: structuredClone(args[0]), level: args[1] });
      return real.botAction(...args);
    },
  };
});

const { getCase, seededRng, viewFor } = await import('@wasnt-me/engine');
const { RoomCore } = await import('../src/room');
import type { GameState } from '@wasnt-me/engine';
import type { Transport } from '../src/room';

describe('bots in a room', () => {
  it("decide from that bot's own PlayerView, exactly what a human in its seat would be sent", () => {
    const t: Transport = { send: () => undefined, close: () => undefined, defer: () => undefined };
    const room = RoomCore.create('KXRT', 0, t, seededRng(3));
    const send = (msg: object, at: number) => room.receive('c1', JSON.stringify(msg), at);
    room.connect('c1', 0);
    send({ type: 'join', token: 'token-arjun-0123456789abcdef', name: 'Arjun', avatar: { emoji: '🦊', color: '#FF5A36' } }, 0);
    send({ type: 'addBot', level: 'sharp' }, 0);
    send({ type: 'addBot', level: 'easy' }, 0);
    send({ type: 'addBot', level: 'sharp' }, 0);
    send({ type: 'updateSettings', settings: { turnSeconds: 0, leakerMode: true } }, 0);
    send({ type: 'start' }, 0);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const state = () => (room as any).s.game as GameState;
    const me = state().players[0]!.id;
    let now = 0;
    let checked = 0;
    // A bot may think as soon as the game reaches its move, or when its move is due: either way it
    // must be handed the view of the game as it stood then.
    const step = (fn: () => void) => {
      const before = calls.length;
      const was = state();
      fn();
      const is = state();
      for (const c of calls.slice(before)) {
        const v = c.view as ReturnType<typeof viewFor>;
        const bot = was.players.find((p) => p.id === v.me?.id);
        expect(bot?.bot).toBe(c.level);
        expect([viewFor(was, bot!.id), viewFor(is, bot!.id)]).toContainEqual(v);
        checked++;
      }
    };
    const pick = (g: GameState) => Object.fromEntries(g.categories.map((k) => [k, getCase(g.caseId).categories.find((c) => c.id === k)!.cards[0]!.id]));
    for (let i = 0; i < 400 && state().phase !== 'GAME_OVER'; i++) {
      const g = state();
      if (g.pending?.disprover === me && g.pending.validCards.length) step(() => send({ type: 'disprove', card: g.pending!.validCards[0] }, now));
      else if (g.turn.playerId === me && g.phase === 'TURN') step(() => send({ type: 'makeTheory', theory: pick(g) }, now));
      else if (g.turn.playerId === me && g.phase === 'POST_THEORY') step(() => send({ type: 'endTurn' }, now));
      else {
        now = room.nextWakeAt()!;
        step(() => room.tick(now));
      }
      now += 1;
    }
    expect(checked).toBeGreaterThan(5);
  });
});
