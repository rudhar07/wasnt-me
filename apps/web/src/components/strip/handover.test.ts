import type { GameEvent, LogEntry } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { EDGE, handoverAt, slideKeyframes, slidePath } from './handover';

const log = (...events: GameEvent[]): LogEntry[] => events.map((event, i) => ({ seq: i + 1, event }) as LogEntry);

describe('handoverAt', () => {
  const l = log({ type: 'couldNotDisprove', player: 'b' }, { type: 'disproved', by: 'c', to: 'a', card: 'x' } as GameEvent);

  it('gives who showed and who asked, never the card', () => {
    const h = handoverAt(l, 2);
    expect(h).toEqual({ seq: 2, from: 'c', to: 'a' });
    expect(h && 'card' in h).toBe(false);
  });

  it('is null for any other line, a missing seq or none', () => {
    expect(handoverAt(l, 1)).toBeNull();
    expect(handoverAt(l, 9)).toBeNull();
    expect(handoverAt(l, undefined)).toBeNull();
  });
});

describe('slidePath', () => {
  it('runs between the two chips when both are in sight', () => {
    expect(slidePath({ x: 40, y: 10 }, { x: 200, y: 12 }, 300)).toEqual({ x0: 40, y0: 10, x1: 200, y1: 12, fromOff: false, toOff: false });
  });

  it('pins an end scrolled out of sight to its edge', () => {
    const p = slidePath({ x: 500, y: 10 }, { x: 60, y: 10 }, 300)!;
    expect(p.x0).toBe(300 - EDGE);
    expect(p.fromOff).toBe(true);
    expect(p.toOff).toBe(false);
    const q = slidePath({ x: 100, y: 10 }, { x: -80, y: 10 }, 300)!;
    expect(q.x1).toBe(EDGE);
    expect(q.toOff).toBe(true);
  });

  it('skips a slide that would happen entirely off one side', () => {
    expect(slidePath({ x: 400, y: 10 }, { x: 600, y: 10 }, 300)).toBeNull();
    expect(slidePath({ x: -400, y: 10 }, { x: -10, y: 10 }, 300)).toBeNull();
  });

  it('crosses from one hidden side to the other', () => {
    expect(slidePath({ x: -50, y: 0 }, { x: 900, y: 0 }, 300)).toMatchObject({ x0: EDGE, x1: 300 - EDGE });
  });
});

describe('slideKeyframes', () => {
  it('starts on the shower, ends faded on the asker', () => {
    const k = slideKeyframes({ x0: 10, y0: 5, x1: 110, y1: 5, fromOff: false, toOff: false });
    expect(k[0]!.translate).toBe('10px 5px');
    expect(k.at(-1)!.translate).toBe('110px 5px');
    expect(k.at(-1)!.opacity).toBe(0);
    expect(k.map((f) => f.offset)).toEqual([...k.map((f) => f.offset)].sort());
  });

  it('comes in invisible from an offscreen shower', () => {
    expect(slideKeyframes({ x0: 10, y0: 0, x1: 100, y1: 0, fromOff: true, toOff: false })[0]!.opacity).toBe(0);
  });
});
