import { describe, expect, it } from 'vitest';
import { seededRng } from '@wasnt-me/engine';
import { RoomCore, type RoomSnapshot, type Transport } from '../src/room';

const quiet: Transport = { send: () => undefined, close: () => undefined, defer: () => undefined };

/** A room saved just as a bot Leaker holding several of a theory's cards was asked to show one. */
function askedSnapshot(): RoomSnapshot {
  for (let seed = 1; seed < 500; seed++) {
    const room = RoomCore.create('KXRT', 0, quiet, seededRng(seed));
    const send = (msg: object, at = 0) => room.receive('c1', JSON.stringify(msg), at);
    room.connect('c1', 0);
    send({ type: 'join', token: 'token-arjun-0123456789abcdef', name: 'Arjun', avatar: { emoji: '🦊', color: '#FF5A36' } });
    for (let i = 0; i < 3; i++) send({ type: 'addBot', level: 'sharp' });
    send({ type: 'updateSettings', settings: { leakerMode: true, turnSeconds: 0 } });
    send({ type: 'start' });
    const g = room.snapshot().game!;
    const leaker = g.players.find((p) => p.id === g.leaker)!;
    const human = g.players.find((p) => !p.bot)!;
    const next = g.players[(g.players.indexOf(human) + 1) % g.players.length]!;
    if (g.turn.playerId !== human.id || next !== leaker) continue;
    const theory = { who: 'pm', how: 'chai', where: 'pantry', when: 'lunch', ...Object.fromEntries(leaker.hand.map((id) => [categoryOf(id), id])) };
    send({ type: 'makeTheory', theory }, 1_000);
    const snap = room.snapshot();
    if (snap.game!.pending?.canLie && snap.game!.pending.validCards.length > 1) return snap;
  }
  throw new Error('no such deal');
}

const CARDS: Record<string, string[]> = {
  who: ['founder', 'intern', 'tenx', 'pm', 'designer', 'dog', 'freelancer'],
  how: ['rm_rf', 'force_push', 'friday_deploy', 'unpaid_bill', 'chai', 'cable', 'expired_cert'],
  where: ['pantry', 'server_room', 'pingpong', 'rooftop', 'boardroom', 'nap_pod', 'phone_booth'],
  when: ['standup', 'lunch', 'chai_break', 'rehearsal', 'deploy_2am'],
};
const categoryOf = (id: string) => Object.keys(CARDS).find((k) => CARDS[k]!.includes(id))!;

describe('a bot asked to disprove while the room was restarting', () => {
  it.each([10_000, 17_000, 25_000])('picks a card itself instead of running out of time (back after %i ms)', (downMs) => {
    const snap = askedSnapshot();
    for (let seed = 1; seed <= 40; seed++) {
      let now = 1_000 + downMs;
      const room = RoomCore.restore(snap, now, quiet, seededRng(seed));
      room.tick(now);
      const from = snap.game!.log.length;
      const outcome = () => room.snapshot().game!.log.slice(from).find((l) => l.event.type === 'disproved' || l.event.type === 'couldNotDisprove')?.event;
      for (let i = 0; i < 20 && !outcome(); i++) {
        now = Math.max(now + 5, room.nextWakeAt()! + 5); // alarms land a little late
        room.tick(now);
      }
      const e = outcome()!;
      expect(e.type === 'disproved' && e.timedOut, `seed ${seed}`).toBeFalsy();
    }
  });
});

/** A timed room saved just as a bot's turn started. */
function botTurnSnapshot(): { snap: RoomSnapshot; at: number } {
  for (let seed = 1; seed < 100; seed++) {
    const room = RoomCore.create('KXRT', 0, quiet, seededRng(seed));
    const send = (msg: object, at = 0) => room.receive('c1', JSON.stringify(msg), at);
    room.connect('c1', 0);
    send({ type: 'join', token: 'token-arjun-0123456789abcdef', name: 'Arjun', avatar: { emoji: '🦊', color: '#FF5A36' } });
    for (let i = 0; i < 2; i++) send({ type: 'addBot', level: 'sharp' });
    send({ type: 'updateSettings', settings: { turnSeconds: 30 } });
    send({ type: 'start' });
    const g = room.snapshot().game!;
    const human = g.players.find((p) => !p.bot)!;
    if (g.turn.playerId !== human.id) continue;
    send({ type: 'runLogs', category: 'who', attr: 'technical' }, 1_000);
    return { snap: room.snapshot(), at: 1_000 };
  }
  throw new Error('no such deal');
}

describe("a bot's turn while the room was restarting", () => {
  it.each([20_000, 26_000, 28_500])('is played, not lost to the 30 s timer (back after %i ms)', (downMs) => {
    const { snap, at } = botTurnSnapshot();
    const bot = snap.game!.turn.playerId;
    expect(snap.game!.players.find((p) => p.id === bot)!.bot).toBe('sharp');
    for (let seed = 1; seed <= 40; seed++) {
      let now = at + downMs;
      const room = RoomCore.restore(snap, now, quiet, seededRng(seed));
      room.tick(now);
      const from = snap.game!.log.length;
      const first = () => room.snapshot().game!.log.slice(from)[0]?.event;
      for (let i = 0; i < 20 && !first(); i++) {
        now = Math.max(now + 5, room.nextWakeAt()! + 5);
        room.tick(now);
      }
      expect(first()!.type, `seed ${seed}`).not.toBe('turnSkipped');
    }
  });
});
