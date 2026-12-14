'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useMotionPref } from '@/lib/motionPref';
import { PathIcon } from '../screens/PathIcon';

/** Phosphor's FilmStrip, bold. */
const FILM_ICON = 'M216,36H40A20,20,0,0,0,20,56V200a20,20,0,0,0,20,20H216a20,20,0,0,0,20-20V56A20,20,0,0,0,216,36ZM44,100h72v56H44Zm96-24V60h24V76Zm-24,0H92V60h24Zm0,104v16H92V180Zm24,0h24v16H140Zm0-24V100h72v56Zm72-80H188V60h24ZM68,60V76H44V60ZM44,180H68v16H44Zm144,16V180h24v16Z';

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
      <PathIcon d={FILM_ICON} className="inline-block size-[1.15em] shrink-0 align-[-0.18em]" />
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
