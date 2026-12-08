'use client';

import type { Avatar } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';

/**
 * Six seats round the table. Each one fills with a player's colour as they join,
 * so you can see at a glance how close the room is to a full game.
 */
export function SeatMeter({ seats, players }: { seats: number; players: ReadonlyArray<{ id: string; avatar: Avatar }> }) {
  return (
    <div aria-hidden className="mb-3 flex items-center gap-1.5">
      {Array.from({ length: seats }, (_, i) => {
        const p = players[i];
        return (
          <span key={i} className="relative h-3 flex-1 rounded-full bg-panel-2 shadow-[inset_0_0_0_1px_var(--color-line)]">
            <AnimatePresence initial={false}>
              {p && (
                <motion.span
                  key={p.id}
                  className="absolute inset-0 rounded-full"
                  style={{ background: p.avatar.color }}
                  initial={{ scaleX: 0.2, scaleY: 1.8, opacity: 0 }}
                  animate={{ scaleX: 1, scaleY: 1, opacity: 1 }}
                  exit={{ scaleX: 0.2, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                />
              )}
            </AnimatePresence>
          </span>
        );
      })}
    </div>
  );
}
