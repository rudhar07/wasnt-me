import { describe, expect, it } from 'vitest';
import type { ChatLine } from '@wasnt-me/server/protocol';
import { reportMessage } from './report';

const line = (id: number, from: string, name: string, text: string) =>
  ({ id, from, name, text, at: id, avatar: { emoji: 'x', color: 'red' } }) as ChatLine;

describe('a chat report', () => {
  it('names who is reported and carries the last ten lines, theirs marked', () => {
    const lines = Array.from({ length: 14 }, (_, i) => line(i + 1, i % 2 ? 'p2' : 'p1', i % 2 ? 'Ravi' : 'Asha', `line ${i + 1}`));
    const msg = reportMessage({ id: 'p2', name: 'Ravi' }, lines);
    expect(msg).toContain('Chat report: player "Ravi" (id p2)');
    expect(msg).toContain('5 of the last 10 chat lines are theirs');
    expect(msg).not.toContain('line 4\n');
    expect(msg).toContain('  Asha: line 5');
    expect(msg).toContain('> Ravi: line 14');
  });

  it('always fits what the feedback inbox keeps', () => {
    const lines = Array.from({ length: 10 }, (_, i) => line(i, 'p2', 'Ravi'.repeat(4), 'क'.repeat(280)));
    const msg = reportMessage({ id: 'p2', name: 'RaviRaviRaviRavi' }, lines);
    expect(Array.from(msg).length).toBeLessThanOrEqual(2000);
    expect(msg.split('\n').filter((l) => l.startsWith('>'))).toHaveLength(10);
  });
});
