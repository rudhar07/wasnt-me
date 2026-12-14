'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { AvatarBadge } from '../ui';
import { ReactionGlyph } from './ReactionGlyph';
import { REACTION_WORDS, useShownReactions } from './store';

type Who = { id: string; name: string; avatar: Parameters<typeof AvatarBadge>[0]['avatar'] };

/**
 * Reactions for a screen with no mugshot strip to slap them on (the incident report covers the
 * table): each one a paper slip with the sender's badge and name, stacked in the bottom-left corner
 * for as long as it shows. Never takes taps; screen readers hear it from ReactionAnnouncer.
 */
export function ReactionFeed({ players, meId }: { players: readonly Who[]; meId: string | null | undefined }) {
  const shown = useShownReactions();
  const fewer = useFewerAnimations();
  const notes = [...shown.values()].sort((a, b) => a.key - b.key);
  return (
    <ul
      aria-hidden
      className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 z-[60] flex max-w-[calc(100vw-1.5rem)] flex-col items-start gap-1.5"
      data-testid="reaction-feed"
    >
      <AnimatePresence initial={false}>
        {notes.map((r) => {
          const p = players.find((x) => x.id === r.from);
          if (!p) return null;
          return (
            <motion.li
              key={r.key}
              layout={fewer ? false : 'position'}
              data-testid={`reaction-feed-${r.from}`}
              data-reaction={r.reaction}
              initial={fewer ? { opacity: 0 } : { opacity: 0, x: -24, rotate: -8 }}
              animate={{ opacity: 1, x: 0, rotate: -2 }}
              exit={{ opacity: 0, transition: { duration: fewer ? 0.2 : 0.3 } }}
              transition={fewer ? { duration: 0.2 } : { type: 'spring', stiffness: 600, damping: 20 }}
              className="paper-slip flex max-w-full items-center gap-1.5 border-l-[3px] border-accent py-1 pr-2 pl-1 font-mono text-xs leading-none font-bold whitespace-nowrap shadow-[0_3px_8px_rgb(28_26_23/0.35)]"
            >
              <AvatarBadge avatar={p.avatar} size="sm" />
              <span className="min-w-0 truncate">{p.id === meId ? 'You' : p.name}</span>
              <ReactionGlyph id={r.reaction} className="size-4" />
              {REACTION_WORDS[r.reaction]}
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}
