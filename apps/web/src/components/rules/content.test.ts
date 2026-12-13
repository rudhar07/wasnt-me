import { describe, expect, it } from 'vitest';
import { guessLine } from './content';

describe('guessLine', () => {
  it('names only the room’s groups', () => {
    expect(guessLine(['Who', 'How', 'Where'])).toBe('Guess Who, How, Where');
    expect(guessLine(['Who', 'How', 'Where', 'When'])).toBe('Guess Who, How, Where, When');
  });
  it('falls back to the full set without a room', () => {
    expect(guessLine()).toBe('Guess Who, How, Where, When');
  });
});
