import type { PlayerView } from '@wasnt-me/engine';
import { describe, expect, it } from 'vitest';
import { newlyShown } from './follow';

const shown = (seq: number, card: string, to = 'me') => ({ seq, event: { type: 'disproved', by: 'p2', to, card } });
const view = (log: unknown[], gameId = 'g1', me: string | null = 'me') => ({ gameId, me: me ? { id: me } : null, log }) as unknown as PlayerView;

describe('newlyShown', () => {
  const at = (seq: number) => ({ gameId: 'g1', connection: 1, seq });
  it('says nothing on the first look at a game', () => {
    expect(newlyShown(null, view([shown(3, 'chai')]), 1)).toEqual([]);
  });
  it('gives the cards shown to me since the last look, oldest first', () => {
    expect(newlyShown(at(3), view([shown(3, 'chai'), shown(5, 'dog'), shown(8, 'pantry')]), 1)).toEqual(['dog', 'pantry']);
  });
  it('ignores cards shown to others (hidden, or not mine)', () => {
    expect(newlyShown(at(3), view([shown(4, 'dog', 'p3'), { seq: 5, event: { type: 'disproved', by: 'p2', to: 'me' } }]), 1)).toEqual([]);
  });
  it('says nothing about what a reconnect or a new game brings with it', () => {
    expect(newlyShown(at(3), view([shown(5, 'dog')]), 2)).toEqual([]);
    expect(newlyShown(at(3), view([shown(5, 'dog')], 'g2'), 1)).toEqual([]);
  });
  it('has nothing for a spectator', () => {
    expect(newlyShown(at(3), view([shown(5, 'dog')], 'g1', null), 1)).toEqual([]);
  });
});
