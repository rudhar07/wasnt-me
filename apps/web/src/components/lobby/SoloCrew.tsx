'use client';

import { MAX_PLAYERS } from '@wasnt-me/engine';
import type { RoomView } from '@wasnt-me/server/protocol';
import { AnimatePresence, motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { AvatarGlyph, avatarTint } from '../avatar/AvatarGlyph';
import { Ink } from '../icons/Ink';

/**
 * Who you're up against in a "Play vs bots" game: one short line per player (not the big
 * polaroids a room of friends gets), each bot with its Remove, and the buttons to add another.
 */
export function SoloCrew({
  players,
  youId,
  botsAsked,
  seatsFree,
  onRemove,
  onAdd,
}: {
  players: RoomView['members'];
  youId?: string;
  botsAsked: number;
  seatsFree: number;
  onRemove: (id: string) => void;
  onAdd: (level: 'easy' | 'sharp') => void;
}) {
  const fewer = useFewerAnimations();
  const bots = players.filter((m) => m.bot).length;
  return (
    <section aria-labelledby="personnel" className="flex min-w-0 flex-col gap-2 px-1 pb-2">
      <h2 id="personnel" className="font-display text-xl tracking-wide uppercase">
        You vs <span className={bots ? 'text-ok' : 'text-accent-text'}>{bots}</span> bot{bots === 1 ? '' : 's'}
        <span className="sr-only">
          , {players.length} of {MAX_PLAYERS} seats
        </span>
      </h2>
      <ul role="list" data-testid="player-list" className="flex flex-col divide-y divide-dashed divide-line border-y border-dashed border-line">
        <AnimatePresence initial={false}>
          {players.map((m) => (
            <motion.li
              key={m.id}
              initial={fewer ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={fewer ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: 12, transition: { duration: 0.15 } }}
              className="flex min-h-12 items-center gap-3 py-1"
            >
              <span aria-hidden className="grid size-9 shrink-0 place-items-center" style={{ background: avatarTint(m.avatar.color), color: '#1B1612' }}>
                <AvatarGlyph emoji={m.avatar.emoji} glyph={m.avatar.glyph} className="size-6" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex min-w-0 items-baseline font-hand text-xl leading-tight">
                  <span className="truncate pr-[0.2em]">{m.name}</span>
                  {m.id === youId && <span className="shrink-0 whitespace-pre text-muted"> (you)</span>}
                </span>
                <span className="font-mono text-[11px] text-muted">
                  {m.bot ? (
                    <span title={m.bot === 'sharp' ? 'Uses full deduction' : 'Only uses cards it has seen'} className="inline-flex items-center gap-1">
                      <Ink name="robot" size={12} /> {m.bot} bot
                    </span>
                  ) : (
                    <span className="text-accent-text">★ host</span>
                  )}
                </span>
              </span>
              {m.bot && (
                <button
                  className="min-h-11 min-w-11 shrink-0 px-1 font-mono text-xs text-bad underline decoration-dotted underline-offset-4 hover:decoration-solid"
                  onClick={() => onRemove(m.id)}
                  aria-label={`Remove ${m.name}`}
                >
                  Remove
                </button>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {botsAsked > 0 && (
        <p className="font-hand text-lg leading-none text-pen">
          {botsAsked > 1 ? `${botsAsked} bots on their way` : 'Bot on its way'}
          <span aria-hidden className="typing-dots">
            …
          </span>
        </p>
      )}
      {seatsFree > 0 && (
        <div className="grid grid-cols-2 gap-2 pt-1" data-testid="add-bots">
          <button className="btn-ghost px-3 text-xs" onClick={() => onAdd('easy')}>
            + Easy bot
          </button>
          <button className="btn-ghost px-3 text-xs" onClick={() => onAdd('sharp')}>
            + Sharp bot
          </button>
        </div>
      )}
    </section>
  );
}
