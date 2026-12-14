'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { Burst, Sparkles } from './Burst';
import { CardBack } from './CardBack';

/** When the flip starts, after the wobble (seconds). */
export const FLIP_AT = 0.32;
/** When the face is fully up (seconds). */
export const LANDED_AT = FLIP_AT + 0.4;

/** Full-strength wobble (degrees) and swell; a phone-width sheet gets a gentler version. */
const WOBBLE = [0, -12, 12, -9, 6, 0, 0, 7, -5, 3, 0];
const SWELL = 1.28;
/**
 * On a phone the frame spans the sheet, with only the dialog's padding either side: a full
 * swell or a 12 degree tilt runs it off the screen edge, so it shivers and swells a third as much.
 */
const NARROW_WOBBLE = WOBBLE.map((d) => d / 3);
const NARROW_SWELL = 1.08;

function isNarrow(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches;
}

/**
 * A card that arrives face-down and flips face-up. The face (children) sits in normal flow so
 * the layout never changes size; the back is layered on top of it, turned away.
 */
export function FlipReveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const [narrow] = useState(isNarrow);
  return (
    // Clipped sideways (with room into the dialog's padding) so the swell never flashes a scrollbar.
    <div className="-mx-4 overflow-x-clip px-4">
      {/* A nervous wobble while face-down, the flip, then a jelly wobble as it lands. */}
      <motion.div
        className="relative [perspective:900px]"
        initial={{ rotate: 0 }}
        // Face-down it shivers hard, then after landing it wobbles like jelly to a stop.
        animate={{ rotate: narrow ? NARROW_WOBBLE : WOBBLE, scale: [1, 1.04, 0.97, 1.04, 0.98, 1, 1, 1.04, 0.98, 1.01, 1] }}
        transition={{ duration: LANDED_AT + 0.45, times: [0, 0.07, 0.15, 0.22, 0.3, 0.36, 0.62, 0.72, 0.82, 0.92, 1], ease: 'easeInOut', delay: 0.04 }}
      >
        {/* Behind the card: a ring bursts out as it lands face-up. */}
        <Burst delay={LANDED_AT - 0.12} reach={2.6} />
        <motion.div
          className="relative [transform-style:preserve-3d]"
          initial={{ rotateY: 180, scale: 1 }}
          // Swells toward you mid-turn (the whoosh), then settles flat.
          animate={{ rotateY: 0, scale: [1, narrow ? NARROW_SWELL : SWELL, 1] }}
          transition={{
            rotateY: { duration: 0.4, ease: [0.3, 0.7, 0.2, 1], delay: FLIP_AT },
            scale: { duration: 0.4, times: [0, 0.45, 1], ease: 'easeOut', delay: FLIP_AT },
          }}
        >
          <div className={`relative overflow-hidden [backface-visibility:hidden] ${className}`}>
            {children}
            {/* A glint of light slides across the face once it's up. */}
            {!reduce && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                initial={{ x: '-120%' }}
                animate={{ x: '420%' }}
                transition={{ duration: 0.5, ease: 'easeInOut', delay: LANDED_AT - 0.05 }}
              />
            )}
          </div>
          <CardBack className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]" />
        </motion.div>
        {/* In front: a handful of sparks fly off the card as it lands. */}
        <Sparkles delay={LANDED_AT - 0.1} reach={190} />
      </motion.div>
    </div>
  );
}
