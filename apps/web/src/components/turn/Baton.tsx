'use client';

import { motion } from 'motion/react';

/**
 * The turn token. Only one is ever rendered, inside whichever chip holds it; the strip slides it
 * from the old chip to the new one when the turn passes, overshooting a touch and swinging back
 * (useStripMotion, as `data-travel="baton"`). Centred with a negative margin rather than a
 * translate, because the slide owns `transform`.
 * `hop`: it's only passing over this chip (a skipped player), so it bounces up and moves on.
 */
export function Baton({ hop = false }: { hop?: boolean }) {
  return (
    <span data-travel="baton" aria-hidden className="pointer-events-none absolute -bottom-[5px] left-1/2 z-10 -ml-3 h-2 w-6 origin-top-left">
      {/* While the slide runs, the token arcs up and over, stretches in the air, then lands
          with a big squash and a bounce. Kept on an inner span so it never fights the layout
          slide for the transform. */}
      <motion.span
        className="block size-full rounded-full bg-accent shadow-[0_0_8px_2px_color-mix(in_srgb,var(--color-red)_50%,transparent)]"
        initial={{ scaleX: 1, scaleY: 1, y: 0 }}
        animate={
          hop
            ? { scaleX: [1, 0.75, 1.3, 1], scaleY: [1, 1.3, 0.7, 1], y: [0, -10, 0, 0] }
            : { scaleX: [1, 0.8, 1.6, 0.85, 1.1, 1], scaleY: [1, 1.35, 0.5, 1.3, 0.92, 1], y: [0, -14, 0, -4, 0, 0] }
        }
        transition={hop ? { duration: 0.28, ease: 'easeOut' } : { duration: 0.7, ease: 'easeOut', times: [0, 0.3, 0.5, 0.68, 0.85, 1] }}
      />
    </span>
  );
}
