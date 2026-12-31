import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isMuted, mute, mutedIn, resetMuteCache, unmute } from './mute';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  resetMuteCache();
  (globalThis as { window?: unknown }).window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };
});
afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

describe('muting a player', () => {
  it('mutes per room, and keeps it across a reload of the tab', () => {
    mute('KXRT', 'p2', 'Ravi');
    expect(isMuted('KXRT', 'p2')).toBe(true);
    expect(isMuted('MNPQ', 'p2')).toBe(false);
    // A reload: memory gone, sessionStorage still there.
    resetMuteCache();
    expect(mutedIn('KXRT')).toEqual({ p2: 'Ravi' });
  });

  it('unmutes, clearing the room from storage once nobody is muted', () => {
    mute('KXRT', 'p2', 'Ravi');
    mute('KXRT', 'p3', 'Sana');
    unmute('KXRT', 'p2');
    expect(mutedIn('KXRT')).toEqual({ p3: 'Sana' });
    unmute('KXRT', 'p3');
    expect(store.has('wm:muted:KXRT')).toBe(false);
  });

  it('shrugs off garbled storage and storage that throws', () => {
    store.set('wm:muted:KXRT', '[1,2');
    expect(mutedIn('KXRT')).toEqual({});
    resetMuteCache();
    (globalThis as { window?: unknown }).window = {
      sessionStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('blocked');
        },
        removeItem: () => {},
      },
    };
    mute('KXRT', 'p2', 'Ravi');
    expect(isMuted('KXRT', 'p2')).toBe(true);
  });
});
