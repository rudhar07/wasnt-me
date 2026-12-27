import { describe, expect, it } from 'vitest';
import { alreadyOpened, beginCaseOpening, caseOpeningNow, endCaseOpening, markOpened, shouldOpenCase } from './caseOpening';

describe('shouldOpenCase', () => {
  const base = { fromLobby: true, gameId: 'g1', opened: false, fewer: false };

  it('plays for a game this tab watched start from the lobby', () => {
    expect(shouldOpenCase(base)).toBe(true);
  });

  it('skips a reload, a late arrival, a repeat and fewer animations', () => {
    expect(shouldOpenCase({ ...base, fromLobby: false })).toBe(false);
    expect(shouldOpenCase({ ...base, gameId: null })).toBe(false);
    expect(shouldOpenCase({ ...base, opened: true })).toBe(false);
    expect(shouldOpenCase({ ...base, fewer: true })).toBe(false);
  });
});

describe('once per game', () => {
  it('remembers a game it opened', () => {
    expect(alreadyOpened('g2')).toBe(false);
    markOpened('g2');
    expect(alreadyOpened('g2')).toBe(true);
    expect(alreadyOpened('g3')).toBe(false);
  });

  it('only the countdown that started can end itself', () => {
    beginCaseOpening('g4');
    endCaseOpening('old');
    expect(caseOpeningNow()).toBe('g4');
    endCaseOpening('g4');
    expect(caseOpeningNow()).toBeNull();
  });
});
