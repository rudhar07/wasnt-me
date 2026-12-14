'use client';

import { AnimatePresence, motion } from 'motion/react';
import { ReactionGlyph } from './ReactionGlyph';
import { REACTION_WORDS, useReactionOf } from './store';

/**
 * A slip of paper slapped over a player's mugshot for a moment when they react. It stays inside
 * the chip (the strip scrolls sideways and clips anything poking out above or below it) and never
 * takes taps. Screen readers hear it from ReactionAnnouncer instead. With fewer animations it just
 * shows and fades: no slap, no tilt in motion.
 */
export function ReactionNote({ player, fewer }: { player: string; fewer: boolean }) {
  const shown = useReactionOf(player);
  return (
    <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0.5 z-20 flex items-center">
      {/* A second reaction before the first is gone takes its place; the old one fades out underneath. */}
      <AnimatePresence mode="popLayout">
        {shown && (
          <motion.span
            key={shown.key}
            data-testid={`reaction-${player}`}
            data-reaction={shown.reaction}
            initial={fewer ? { opacity: 0, rotate: -4 } : { opacity: 0, scale: 0.5, rotate: -16, y: 6 }}
            animate={{ opacity: 1, scale: 1, rotate: -4, y: 0 }}
            exit={fewer ? { opacity: 0, transition: { duration: 0.3 } } : { opacity: 0, y: -4, transition: { duration: 0.35, ease: 'easeIn' } }}
            transition={fewer ? { duration: 0.2 } : { type: 'spring', stiffness: 600, damping: 16 }}
            // An aged paper slip, edged in evidence red like the tags on the board.
            className="paper-slip flex items-center gap-1 border-l-[3px] border-accent py-0.5 pr-1.5 pl-1 font-mono text-[11px] leading-none font-bold whitespace-nowrap"
          >
            <ReactionGlyph id={shown.reaction} className="size-3.5" />
            {REACTION_WORDS[shown.reaction]}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
