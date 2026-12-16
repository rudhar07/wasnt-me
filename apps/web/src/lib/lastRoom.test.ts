import { beforeEach, describe, expect, it } from 'vitest';
import { clearInRoom, lastRoom, LEFT_KEY, noteInRoom } from './lastRoom';
import { removeStorage, writeJson, writeStorage } from './storage';

const NOW = 1_800_000_000_000;
const MIN = 60_000;

describe('lastRoom', () => {
  beforeEach(() => {
    removeStorage(LEFT_KEY);
    removeStorage('wm:in');
  });

  it('offers the room you slipped out of, with the seat held for five minutes', () => {
    expect(lastRoom(NOW)).toBeNull();
    noteInRoom('KXRT', NOW - 4 * MIN);
    expect(lastRoom(NOW)).toEqual({ code: 'KXRT', at: NOW - 4 * MIN, how: 'held' });
    expect(lastRoom(NOW + 2 * MIN)?.how).toBe('lapsed');
    expect(lastRoom(NOW + 26 * MIN)).toBeNull();
  });

  it('forgets it once you are out of that room, but not for another room', () => {
    noteInRoom('KXRT', NOW);
    clearInRoom('BDFG');
    expect(lastRoom(NOW)?.code).toBe('KXRT');
    clearInRoom('KXRT');
    expect(lastRoom(NOW)).toBeNull();
  });

  it('takes the most recent of the room you left and the room you slipped out of', () => {
    writeJson(LEFT_KEY, { code: 'BDFG', at: NOW - 2 * MIN, id: 'x' });
    expect(lastRoom(NOW)?.how).toBe('left');
    noteInRoom('KXRT', NOW - 3 * MIN);
    expect(lastRoom(NOW)?.code).toBe('BDFG');
    noteInRoom('KXRT', NOW - MIN);
    expect(lastRoom(NOW)?.code).toBe('KXRT');
  });

  it('ignores a broken or future mark', () => {
    writeStorage('wm:in', '{"code":"../x","at":1}');
    expect(lastRoom(NOW)).toBeNull();
    noteInRoom('KXRT', NOW + MIN);
    expect(lastRoom(NOW)).toBeNull();
  });
});
