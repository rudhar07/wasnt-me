'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/** How long the photo takes to come up, from blank to full colour (seconds). */
export const DEVELOP_FOR = 1.1;

/**
 * An instant photo coming up: the picture starts as a blank, dark print, comes through in warm
 * sepia, then settles into full colour. Its children are the finished picture; the stages are
 * layers over it that fade away (opacity only, the sepia is a fixed filter on a copy), so it
 * stays smooth on a phone. `delay` waits for whatever brings the photo in. With Fewer animations
 * the photo is simply developed.
 */
export function DevelopingPolaroid({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  const fewer = useFewerAnimations();
  return (
    <span aria-hidden className={`polaroid relative flex shrink-0 rotate-[-3deg] p-1.5 pb-4 ${className}`}>
      <span className="relative flex overflow-hidden rounded-[2px]">
        {children}
        {!fewer && (
          <>
            {/* Coming through: the same picture in faded brown. */}
            <motion.span
              className="absolute inset-0 flex [filter:sepia(1)_saturate(1.4)_brightness(0.8)_contrast(0.85)]"
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ duration: DEVELOP_FOR * 0.6, ease: 'easeInOut', delay: delay + DEVELOP_FOR * 0.4 }}
            >
              {children}
            </motion.span>
            {/* Blank: nothing on the print yet. */}
            <motion.span
              className="absolute inset-0 bg-photo"
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ duration: DEVELOP_FOR * 0.55, ease: 'easeOut', delay }}
            />
          </>
        )}
      </span>
    </span>
  );
}
