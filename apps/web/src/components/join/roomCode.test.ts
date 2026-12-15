import { describe, expect, it } from 'vitest';
import { codeFromInput, codeFromPaste } from './roomCode';

describe('a code from pasted text', () => {
  it('reads links, invite messages and bare codes', () => {
    expect(codeFromPaste('https://wasnt-me-game.vercel.app/kxrt?utm_source=wa')).toBe('KXRT');
    expect(codeFromPaste('join my "Wasn\'t Me" room KXRT')).toBe('KXRT');
    expect(codeFromPaste('kxrt.')).toBe('KXRT');
    expect(codeFromPaste('Some text')).toBeNull();
  });
});

describe('the code box', () => {
  it('takes letters as they are typed, and ignores a fifth', () => {
    expect(codeFromInput('kx', 'K')).toBe('KX');
    expect(codeFromInput('KXR1', 'KXR')).toBe('KXR');
    expect(codeFromInput('KXRTA', 'KXRT')).toBe('KXRT');
    expect(codeFromInput('KXRT ', 'KX')).toBe('KXRT');
    expect(codeFromInput('k x r t', '')).toBe('KXRT');
  });
  it('finds the code in a link a phone keyboard typed in', () => {
    expect(codeFromInput('https://wasnt-me-game.vercel.app/KXRT', '')).toBe('KXRT');
    expect(codeFromInput('ABhttps://wasnt-me-game.vercel.app/KXRT', 'AB')).toBe('KXRT');
  });
  it('makes no code out of a link or text without one', () => {
    expect(codeFromInput('https://wasnt-me-game.vercel.app', '')).toBeNull();
    expect(codeFromInput('Some text', '')).toBeNull();
  });
});
