import type { GameEvent, LogEntry } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { lampOffAfter, passesAfter } from './InterrogationLamp';

const log = (...events: GameEvent[]): LogEntry[] => events.map((event, i) => ({ seq: i + 1, event }) as LogEntry);
const theory = { player: 'a', theory: {} } as unknown as GameEvent;

describe('lampOffAfter', () => {
  it('clicks off over whoever showed a card, with a flash', () => {
    const l = log({ ...theory, type: 'theory' } as GameEvent, { type: 'couldNotDisprove', player: 'b' }, { type: 'disproved', by: 'c', to: 'a' });
    expect(lampOffAfter(l, 0)).toEqual({ player: 'c', seq: 3, flash: true });
  });

  it('clicks off over the last player to pass when nobody could, without a flash', () => {
    const l = log(
      { ...theory, type: 'theory' } as GameEvent,
      { type: 'couldNotDisprove', player: 'b' },
      { type: 'couldNotDisprove', player: 'c' },
      { type: 'nobodyDisproved', player: 'a' },
    );
    expect(lampOffAfter(l, 0)).toEqual({ player: 'c', seq: 4, flash: false });
  });

  it('ignores anything at or before the seq it already saw', () => {
    const l = log({ ...theory, type: 'theory' } as GameEvent, { type: 'disproved', by: 'c', to: 'a' }, { type: 'turnEnded', player: 'a', reason: 'done' });
    expect(lampOffAfter(l, 2)).toBeNull();
  });

  it('remembers a pass logged before the seq it saw when nobody disproves after it', () => {
    const l = log({ ...theory, type: 'theory' } as GameEvent, { type: 'couldNotDisprove', player: 'b' }, { type: 'nobodyDisproved', player: 'a' });
    expect(lampOffAfter(l, 2)).toEqual({ player: 'b', seq: 3, flash: false });
  });
});

describe('passesAfter', () => {
  const l = log(
    { ...theory, type: 'theory' } as GameEvent,
    { type: 'couldNotDisprove', player: 'b' },
    { type: 'couldNotDisprove', player: 'c' },
    { type: 'disproved', by: 'd', to: 'a' },
  );

  it('lists the players who passed, in order, so the lamp swings over each', () => {
    expect(passesAfter(l, 0, null)).toEqual(['b', 'c']);
  });

  it('leaves out whoever the lamp was already over and anything it already saw', () => {
    expect(passesAfter(l, 0, 'b')).toEqual(['c']);
    expect(passesAfter(l, 2, null)).toEqual(['c']);
  });
});
