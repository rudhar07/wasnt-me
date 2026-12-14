'use client';

import { AnimatePresence, motion } from 'motion/react';

const MANILA = '#4A3C29';
const MANILA_LO = '#2E251A';
const INK = 'var(--color-cream)';

/** The sealed case file that sits over the answer cards, wobbles, then breaks open. Purely decorative. */
export function Envelope({ show, open, instant = false }: { show: boolean; open: boolean; instant?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <AnimatePresence>
        {show && (
          <motion.div
            key="envelope"
            className="relative h-36 w-56"
            // Drops onto the table with a thump…
            initial={{ scale: 0.3, opacity: 0, y: -80, rotate: -12 }}
            animate={{ scale: 1, opacity: 1, y: 0, rotate: 0 }}
            // …and, once emptied, is tossed off the table, spinning.
            exit={instant ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 140, x: -40, scale: 0.7, rotate: -28, transition: { duration: 0.4, ease: 'easeIn' } }}
            transition={{ type: 'spring', stiffness: 420, damping: 13 }}
          >
            {/* Something's rattling around in there. */}
            <motion.div
              className="absolute inset-0"
              animate={{ rotate: [0, -12, 11, -9, 7, -4, 2, 0], x: [0, -6, 6, -5, 4, -2, 1, 0], scale: [1, 1.06, 0.97, 1.05, 0.98, 1.03, 1, 1] }}
              transition={{ delay: 0.12, duration: 0.42, ease: 'easeInOut' }}
            >
              <div
                className="absolute inset-0 rounded-sm border-2 shadow-[0_10px_22px_rgba(0,0,0,0.35)]"
                style={{ background: MANILA, borderColor: MANILA_LO }}
              />
              <div className="absolute inset-x-0 bottom-4 flex flex-col items-center gap-1">
                <span className="font-display text-base tracking-[0.25em]" style={{ color: INK }}>
                  CASE FILE
                </span>
                <span className="rounded-sm border px-1.5 font-mono text-[9px] tracking-widest text-red-light" style={{ borderColor: 'var(--color-red-light)' }}>
                  CONFIDENTIAL
                </span>
              </div>
              {/* The flap swings up and back once the seal breaks. */}
              <motion.div
                className="absolute inset-x-0 top-0 h-20"
                style={{ transformOrigin: 'top', transformPerspective: 500 }}
                animate={open ? { rotateX: 180 } : { rotateX: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 16, delay: open ? 0.06 : 0 }}
              >
                <svg viewBox="0 0 224 80" className="h-full w-full" preserveAspectRatio="none">
                  <path d="M2 2 L112 74 L222 2 Z" fill={MANILA_LO} stroke={MANILA_LO} strokeWidth="2" strokeLinejoin="round" />
                </svg>
              </motion.div>
              {/* The tear strip along the top rips off sideways as the file opens. */}
              <motion.span
                className="absolute inset-x-0 top-1 z-10 h-2.5 border-y border-dashed"
                style={{ background: MANILA, borderColor: MANILA_LO }}
                animate={open ? { x: [0, 30, 260], y: [0, -6, -40], rotate: [0, 6, 24], opacity: [1, 1, 0] } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.32, ease: 'easeIn' }}
              />
              <motion.span
                className="absolute top-[3.6rem] left-1/2 -ml-3.5 size-7 rounded-full border-2 border-[var(--red-shadow)] bg-red shadow"
                animate={open ? { scale: [1, 1.8, 0], rotate: 120, y: -40, opacity: [1, 1, 0] } : { scale: 1 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
