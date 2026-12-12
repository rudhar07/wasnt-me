'use client';

import type { Card } from '@wasnt-me/engine';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { HyperText } from '../fx/HyperText';
import { Alibi } from '../Mascot';
import { CardIcon } from '@/lib/cardIcons';

/** Beat timings (seconds): the spotlight sweeps, then the cards shiver, then the text. */
const SWEEP_AT = 0.2;
const SHIVER_AT = SWEEP_AT + 0.4;
const TEXT_AT = SHIVER_AT + 0.25;
const HEADLINE_AT = SHIVER_AT + 0.1;

/**
 * The "nobody could disprove it" beat: the named cards lined up under a spotlight, then the
 * explanation. Everything here is decorative timing; layout is fixed from the first frame so
 * the buttons below never move.
 */
export function NobodyMoment({ cards, children }: { cards: Card[]; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  // Alibi shrugs at first, then gasps as the cards start to shiver.
  const [gasp, setGasp] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setGasp(true), reduce ? 0 : SHIVER_AT * 1000);
    return () => window.clearTimeout(id);
  }, [reduce]);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <motion.span
          className="shrink-0"
          initial={{ scale: 1, y: 0 }}
          animate={gasp ? { scale: [1, 1.4, 0.92, 1.08, 1], y: [0, -18, 0, -4, 0], rotate: [0, -10, 6, -2, 0] } : { scale: 1, y: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        >
          <Alibi size={60} mood={gasp ? 'panic' : 'shrug'} title={null} />
        </motion.span>
        <motion.ul
          aria-hidden
          className="relative flex flex-1 flex-wrap justify-center gap-2 overflow-hidden rounded-xl border border-line bg-panel-2 p-3"
          // One warning pulse of the frame as the cards start to shake.
          initial={{ boxShadow: '0 0 0 0 rgb(255 176 32 / 0)' }}
          animate={{ boxShadow: ['0 0 0 0 rgb(255 176 32 / 0)', '0 0 0 4px rgb(255 176 32 / 0.45)', '0 0 0 10px rgb(255 176 32 / 0)'] }}
          transition={{ duration: 0.5, ease: 'easeOut', delay: SHIVER_AT }}
        >
          {cards.map((card, i) => (
            <motion.li
              key={card.id}
              className="flex items-center gap-1.5 rounded-lg border border-warn/60 bg-panel px-2.5 py-1.5 text-sm font-semibold"
              initial={{ opacity: 0, y: 24, scale: 0.4, x: 0, rotate: 0 }}
              // Pop in, then shiver nervously once the spotlight has passed over them.
              animate={{ opacity: 1, y: 0, scale: 1, x: [0, -6, 6, -5, 4, -2, 0], rotate: [0, -6, 6, -4, 3, -1, 0] }}
              transition={{
                default: { type: 'spring', stiffness: 520, damping: 12, delay: 0.05 + i * 0.08 },
                x: { duration: 0.5, ease: 'easeInOut', delay: SHIVER_AT + i * 0.05 },
                rotate: { duration: 0.5, ease: 'easeInOut', delay: SHIVER_AT + i * 0.05 },
              }}
            >
              <CardIcon cardId={card.id} size={18} />
              {card.short}
            </motion.li>
          ))}
          {/* A spotlight sweeps across the suspects, left to right. */}
          {!reduce && (
            <motion.span
              className="pointer-events-none absolute inset-y-0 w-1/3"
              style={{ background: 'radial-gradient(closest-side, rgb(255 236 200 / 0.35), transparent)' }}
              initial={{ left: '-35%' }}
              animate={{ left: '102%' }}
              transition={{ duration: 0.5, ease: 'easeInOut', delay: SWEEP_AT }}
            />
          )}
        </motion.ul>
      </div>
      {/* The verdict scrambles in once the spotlight has passed, then settles. Monospace, so it never changes width. */}
      <motion.div
        className="text-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15, delay: reduce ? 0 : HEADLINE_AT }}
      >
        <HyperText
          as="p"
          animateOnHover={false}
          delay={HEADLINE_AT * 1000}
          duration={700}
          className="font-mono text-sm font-black tracking-[0.2em] text-warn uppercase"
        >
          No one showed a card
        </HyperText>
      </motion.div>
      {/* The explanation lands last, once the drama is over. It's in the layout from the start. */}
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut', delay: reduce ? 0 : TEXT_AT }}
      >
        {children}
      </motion.div>
    </div>
  );
}
