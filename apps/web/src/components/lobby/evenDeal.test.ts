import { describe, expect, it } from 'vitest';
import { getCase } from '@wasnt-me/engine';
import { evenDealNote } from './evenDeal';

describe('Even deal note', () => {
  const c = getCase('postmortem');
  it('says what it adds for the players here', () => {
    expect(evenDealNote(c, { includeOptional: false, evenDeal: true }, 4)).toBe('4 players: adds 1 spare card (Who, How or Where, at random) so everyone holds 4.');
    expect(evenDealNote(c, { includeOptional: false, evenDeal: true }, 6)).toBe('6 players: adds a spare Who, How and Where so everyone holds 3.');
    expect(evenDealNote(c, { includeOptional: true, evenDeal: true }, 5)).toBe('5 players: adds 2 spare cards (from Who, How, Where and When, at random) so everyone holds 4.');
    expect(evenDealNote(c, { includeOptional: true, evenDeal: true }, 3)).toBe('No spare cards needed for 3 players.');
  });
  it('says what happens with it off, and before the table is big enough', () => {
    expect(evenDealNote(c, { includeOptional: false, evenDeal: false }, 4)).toBe('Off: 3 cards left face-up for everyone with 4 players.');
    expect(evenDealNote(c, { includeOptional: false, evenDeal: false }, 5)).toBe('5 players: the cards already share out evenly.');
    expect(evenDealNote(c, { includeOptional: true, evenDeal: true }, 2)).toMatch(/same size/);
  });
});
