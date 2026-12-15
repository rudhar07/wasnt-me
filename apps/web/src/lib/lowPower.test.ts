import { describe, expect, it } from 'vitest';
import { LOW_POWER_HEAD_SCRIPT, smallDevice } from './lowPower';

/** Run the inline head script against a fake phone; true when it marks <html> low-power. */
function headScript(nav: { deviceMemory?: number; hardwareConcurrency: number }, local: Record<string, string> = {}, session: Record<string, string> = {}): boolean {
  let marked = false;
  const store = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null });
  const document = { documentElement: { setAttribute: () => (marked = true) } };
  new Function('localStorage', 'sessionStorage', 'navigator', 'document', LOW_POWER_HEAD_SCRIPT)(store(local), store(session), nav, document);
  return marked;
}

describe('low-power mode', () => {
  it('counts 4 GB phones and quad-cores as small, not a big phone', () => {
    expect(smallDevice({ deviceMemory: 4, hardwareConcurrency: 8 })).toBe(true);
    expect(smallDevice({ deviceMemory: 2, hardwareConcurrency: 8 })).toBe(true);
    expect(smallDevice({ deviceMemory: 8, hardwareConcurrency: 4 })).toBe(true);
    expect(smallDevice({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe(false);
    // Safari tells neither memory nor (always) cores: never small on that alone.
    expect(smallDevice({ hardwareConcurrency: 0 })).toBe(false);
  });

  it('the head script decides the same, and follows the override', () => {
    expect(headScript({ deviceMemory: 4, hardwareConcurrency: 8 })).toBe(true);
    expect(headScript({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe(false);
    expect(headScript({ deviceMemory: 8, hardwareConcurrency: 8 }, { 'wm:low-power': 'on' })).toBe(true);
    expect(headScript({ deviceMemory: 2, hardwareConcurrency: 4 }, { 'wm:low-power': 'off' })).toBe(false);
    // Stalls seen earlier in this tab keep it on across a reload.
    expect(headScript({ deviceMemory: 8, hardwareConcurrency: 8 }, {}, { 'wm:low-power-seen': '1' })).toBe(true);
  });
});
