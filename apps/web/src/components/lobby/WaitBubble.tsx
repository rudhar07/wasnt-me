'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi } from '../Mascot';

/**
 * For everyone but the host: Alibi leans on the hero card with a sticker speech bubble,
 * telling you the host will press start soon. Decorative; the plain status line under it
 * says the same thing for screen readers.
 */
export function WaitBubble({ host }: { host: string }) {
  const fewer = useFewerAnimations();
  return (
    <div aria-hidden className="flex items-end gap-2">
      <motion.span
        className="inline-flex shrink-0 origin-bottom"
        style={{ rotate: '-6deg' }}
        animate={fewer ? { y: 0 } : { y: [0, -5, 0] }}
        transition={fewer ? { duration: 0 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Alibi size={56} mood="shrug" animated title={null} />
      </motion.span>
      <motion.p
        className="relative mb-3 min-w-0 rounded-2xl border-2 border-bg bg-ink px-3 py-1.5 font-marker text-base leading-tight [overflow-wrap:anywhere] text-bg shadow-[3px_4px_0_#000]"
        style={{ rotate: '-2deg' }}
        initial={fewer ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 14, delay: 0.2 }}
      >
        {/* The bubble's little tail, pointing down at Alibi. */}
        <span className="absolute -bottom-2 left-3 size-3 rotate-45 border-r-2 border-b-2 border-bg bg-ink" />
        {host} ka wait karo… start dabayega abhi
      </motion.p>
    </div>
  );
}
