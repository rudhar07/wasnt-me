'use client';

import { useEffect, useState } from 'react';
import { loadProfile } from '@/lib/identity';
import { lastRoom, type LastRoom } from '@/lib/lastRoom';

export interface Returning {
  name: string;
  /** The room you left or slipped out of, while it may still be open. */
  room: LastRoom | null;
}

/**
 * A player who has been here before: their saved name and, if they were in a room in the last
 * half hour, that room. Read after the page is live (it's from this browser's storage, which the
 * server-rendered page can't see), so the first paint is the same for everyone.
 */
export function useReturning(): Returning | null {
  const [returning, setReturning] = useState<Returning | null>(null);
  useEffect(() => {
    const read = () => {
      const profile = loadProfile();
      if (profile) setReturning({ name: profile.name, room: lastRoom() });
    };
    read();
    // Swiping back can bring this page back as it was, without starting it again.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) read();
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);
  return returning;
}

/** "just now", "6 min ago". */
export function agoText(at: number, now = Date.now()): string {
  const min = Math.floor((now - at) / 60_000);
  return min < 1 ? 'just now' : `${min} min ago`;
}
