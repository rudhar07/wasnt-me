import { describe, expect, it } from 'vitest';
import { parseVolume, volumeGain } from './sound';

describe('volume', () => {
  it('is full until a volume has been saved, so nothing gets quieter on its own', () => {
    expect(parseVolume(null)).toBe(100);
    expect(volumeGain(parseVolume(null))).toBe(1);
  });
  it('keeps a saved volume, silence included', () => {
    expect(parseVolume('35')).toBe(35);
    expect(parseVolume('0')).toBe(0);
    expect(volumeGain(0)).toBe(0);
  });
  it('clamps or ignores a broken value', () => {
    expect(parseVolume('900')).toBe(100);
    expect(parseVolume('-4')).toBe(0);
    expect(parseVolume('loud')).toBe(100);
    expect(parseVolume('')).toBe(100);
  });
});
