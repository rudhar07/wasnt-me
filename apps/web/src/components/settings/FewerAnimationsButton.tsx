'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useMotionPref } from '@/lib/motionPref';
import { FilmStrip } from '@phosphor-icons/react/ssr';

/**
 * "Fewer animations" on/off, remembered per browser. A plain pressed/unpressed button (not a
 * switch) so it never joins a page's list of switches. Off means "follow the phone".
 */
export function FewerAnimationsButton({ className = 'btn-ghost px-3 text-xs' }: { className?: string }) {
  const [pref, setPref] = useMotionPref();
  const fewer = pref === 'fewer';
  return (
    <button
      type="button"
      className={className}
      aria-pressed={fewer}
      title={fewer ? 'Animations cut down. Tap to follow your phone again.' : 'Animations follow your phone. Tap to cut them down.'}
      onClick={() => setPref(fewer ? 'system' : 'fewer')}
    >
      <FilmStrip size="1.15em" weight="bold" className="inline-block shrink-0 align-[-0.18em]" aria-hidden />
      <span>Fewer animations</span>
      {/* A tiny track whose dot slides over. Ironically, about the only thing left moving. */}
      <span
        aria-hidden
        className={`inline-flex h-3.5 w-6 items-center rounded-full border p-px transition-colors ${
          fewer ? 'justify-end border-accent/60 bg-accent/20' : 'justify-start border-line bg-panel'
        }`}
      >
        <motion.span
          layout
          // Only re-measure when the switch flips, not on every game update around it.
          layoutDependency={fewer}
          transition={{ type: 'spring', stiffness: 600, damping: 32 }}
          className={`size-2.5 rounded-full ${fewer ? 'bg-accent' : 'bg-muted'}`}
        />
      </span>
      <span aria-hidden className="relative inline-grid w-7 font-mono text-[10px] text-muted uppercase">
        <AnimatePresence initial={false}>
          <motion.span
            key={fewer ? 'on' : 'auto'}
            className="col-start-1 row-start-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {fewer ? 'On' : 'Auto'}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}
