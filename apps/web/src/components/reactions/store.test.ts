import { REACTIONS } from '@wasnt-me/server/protocol';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { peekReaction, REACT_BURST, REACT_REFILL_MS, REACTION_SHOW_MS, REACTION_WORDS, receiveReaction, resetReactions, takeReactToken } from './store';

describe('reaction allowance', () => {
  it('lets a burst through, then one per refill', () => {
    const b = { tokens: REACT_BURST, at: 0 };
    for (let i = 0; i < REACT_BURST; i++) expect(takeReactToken(b, 0)).toBe(true);
    expect(takeReactToken(b, 0)).toBe(false);
    expect(takeReactToken(b, REACT_REFILL_MS - 1)).toBe(false);
    expect(takeReactToken(b, REACT_REFILL_MS)).toBe(true);
    expect(takeReactToken(b, REACT_REFILL_MS)).toBe(false);
    // Never saves up more than a burst.
    const idle = { tokens: 0, at: 0 };
    takeReactToken(idle, 100 * REACT_REFILL_MS);
    expect(idle.tokens).toBe(REACT_BURST - 1);
  });
});

describe('shown reactions', () => {
  afterEach(() => {
    vi.useRealTimers();
    resetReactions();
  });

  it('has a word for every reaction the server knows', () => {
    for (const r of REACTIONS) expect(REACTION_WORDS[r]).toBeTruthy();
  });

  it('shows the latest per player and drops it after the show time, unless a newer one replaced it', () => {
    vi.useFakeTimers();
    const seen: Array<string | undefined> = [];
    receiveReaction('p1', 'gasp');
    vi.advanceTimersByTime(REACTION_SHOW_MS - 500);
    receiveReaction('p1', 'hmm');
    receiveReaction('p2', 'calledIt');
    vi.advanceTimersByTime(500);
    seen.push(peekReaction('p1')?.reaction, peekReaction('p2')?.reaction);
    vi.advanceTimersByTime(REACTION_SHOW_MS);
    seen.push(peekReaction('p1')?.reaction, peekReaction('p2')?.reaction);
    expect(seen).toEqual(['hmm', 'calledIt', undefined, undefined]);
  });
});
