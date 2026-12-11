'use client';

import { useEffect } from 'react';
import { celebrate, reset } from '@/lib/confetti';

/**
 * Big win confetti: two cannons fire from the bottom corners, then the case's emoji scatter over
 * the screen. Drawn on one shared canvas (no pointer events, hidden from screen readers), fired the
 * moment this mounts, and cleared away if the reveal closes before it has settled.
 * Nothing at all with Fewer animations.
 */
export function Confetti() {
  useEffect(() => {
    celebrate();
    return reset;
  }, []);
  return null;
}
