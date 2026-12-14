import { describe, expect, it } from 'vitest';
import { flashStep } from './ChangeFlash';

describe('flashStep', () => {
  const idle = { n: 0, before: undefined };

  it('lights up for a change', () => {
    expect(flashStep(idle, 30, 0)).toEqual({ n: 1, before: 30 });
  });

  it('clears when the value goes straight back while the note is up (a late confirmation)', () => {
    // Host picked Off (0): it never got an answer, so the screen put 30 back with "didn't save"...
    const snapped = flashStep(idle, 0, 30);
    expect(snapped.n).toBe(1);
    // ...then the server's late "it did go through" brings Off back: no note.
    expect(flashStep(snapped, 30, 0).n).toBe(0);
  });

  it('flashes again for a different change while the note is up', () => {
    const shown = flashStep(idle, 30, 0);
    expect(flashStep(shown, 0, 60)).toEqual({ n: 2, before: 0 });
  });

  it('flashes a change back once the first flash is over', () => {
    expect(flashStep(idle, 0, 30).n).toBe(1);
  });
});
