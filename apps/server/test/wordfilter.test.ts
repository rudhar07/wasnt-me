import { describe, expect, it } from 'vitest';
import { isBadWord, maskProfanity } from '../src/wordfilter';

describe('maskProfanity', () => {
  it('masks listed words with one bullet per letter, leaving the rest of the line', () => {
    expect(maskProfanity('what the fuck Priya')).toBe('what the •••• Priya');
    expect(maskProfanity('you absolute bastard!')).toBe('you absolute •••••••!');
    expect(maskProfanity('Shit, it was the Butler')).toBe('••••, it was the Butler');
  });

  it('catches capitals, stretched letters, look-alike digits and symbols, and accents', () => {
    for (const w of ['FUCK', 'Fuuuuuck', 'f4g', 'a$$', '5h1t', 'sh1tty', 'b1tch', 'fück', 'FuCkInG', 'a$$h0le', 'motherfucker', 'n1gga', 'f4cking', 'f4ck'])
      expect(isBadWord(w), w).toBe(true);
  });

  it('catches the common Hindi and Hinglish abuse written in Latin letters', () => {
    for (const w of ['chutiya', 'chootiya', 'Chutiye', 'madarchod', 'MC-free behenchod', 'bhenchod', 'bhosdike', 'gaandu', 'lauda', 'randi', 'harami', 'haramzada', 'bsdk', 'bkl'])
      expect(maskProfanity(w)).not.toBe(w);
    expect(maskProfanity('arre bhenchod yaar')).toBe('arre •••••••• yaar');
  });

  it('leaves innocent words that only contain or start like a listed one (the Scunthorpe problem)', () => {
    const fine = [
      'class', 'assassin', 'assess', 'Assam', 'bass', 'passing', 'Scunthorpe', 'shiitake', 'shitake', 'Shital',
      'cocktail', 'Hancock', 'cockpit', 'Gandhi', 'chutney', 'Fukuoka', 'Fuki', 'facade', 'fact', 'spicy', 'flame retardant',
      'skills', 'analysis', 'mc', 'bc', 'chod do', 'Dick', 'a chink in the armour', 'hello 1000 times',
    ];
    for (const text of fine) expect(maskProfanity(text), text).toBe(text);
  });

  it('keeps the length in characters, emoji and other scripts untouched', () => {
    const out = maskProfanity('fuuuck 🙂 नमस्ते');
    expect(out).toBe('•••••• 🙂 नमस्ते');
    expect(Array.from(out)).toHaveLength(Array.from('fuuuck 🙂 नमस्ते').length);
  });

  it('masks plurals but not other endings of whole-word roots', () => {
    expect(maskProfanity('asses')).toBe('•••••');
    expect(maskProfanity('pakis')).toBe('•••••');
    expect(maskProfanity('pakistan')).toBe('pakistan');
  });
});
