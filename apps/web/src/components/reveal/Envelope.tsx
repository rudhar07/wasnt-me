'use client';

import { AnimatePresence, motion } from 'motion/react';

const MANILA = '#D9B77E';
const MANILA_LO = '#B48F55';
const INK = '#1b0f0b';

/** The sealed case file that sits over the answer cards before they come out. Purely decorative. */
export function Envelope({ show }: { show: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <AnimatePresence>
        {show && (
          <motion.div
            key="envelope"
            className="relative h-36 w-56"
            initial={{ scale: 0.5, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            transition={{ type: 'spring', stiffness: 380, damping: 18 }}
          >
            {/* Something's rattling around in there. */}
            <motion.div
              className="absolute inset-0"
              animate={{ rotate: [0, -7, 6, -4, 3, 0], x: [0, -3, 3, -2, 1, 0] }}
              transition={{ delay: 0.15, duration: 0.42, ease: 'easeInOut' }}
            >
              <div
                className="absolute inset-0 rounded-lg border-2 shadow-[0_6px_0_rgba(0,0,0,0.25)]"
                style={{ background: MANILA, borderColor: MANILA_LO }}
              />
              <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1 pt-6">
                <span className="font-mono text-[10px] font-bold tracking-[0.3em]" style={{ color: INK }}>
                  CASE FILE
                </span>
                <span className="rounded-sm border px-1.5 font-mono text-[9px] tracking-widest text-[#b4231b]" style={{ borderColor: '#b4231b' }}>
                  CONFIDENTIAL
                </span>
              </div>
              <svg viewBox="0 0 224 80" className="absolute inset-x-0 top-0 h-20 w-full" preserveAspectRatio="none">
                <path d="M2 2 L112 74 L222 2 Z" fill={MANILA_LO} stroke={MANILA_LO} strokeWidth="2" strokeLinejoin="round" />
              </svg>
              <span className="absolute top-[3.6rem] left-1/2 size-7 -translate-x-1/2 rounded-full border-2 border-[#7a1410] bg-[#b4231b] shadow" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
