'use client';

import { motion } from 'motion/react';
import { useState } from 'react';

/**
 * A thick marker stroke that whooshes left-to-right across its (relative) parent when a card
 * is ruled out (a bright streak races ahead of it), and wipes back when it's reinstated.
 * Already-ruled-out rows start struck, without drawing.
 */
export function StrikeLine({ out }: { out: boolean }) {
  const [was, setWas] = useState(out);
  const [whoosh, setWhoosh] = useState(0);
  if (out !== was) {
    setWas(out);
    if (out) setWhoosh((n) => n + 1);
  }
  return (
    <>
      <motion.span
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-[-3px] left-[-3px] -mt-[1.5px] h-[3px] origin-left rounded-full bg-accent-text"
        initial={false}
        animate={out ? { scaleX: [0, 1.08, 1], opacity: 1 } : { scaleX: 0, opacity: 0 }}
        transition={out ? { duration: 0.34, times: [0, 0.75, 1], ease: [0.2, 0.9, 0.3, 1] } : { duration: 0.18, ease: [0.65, 0, 0.35, 1] }}
      />
      {whoosh > 0 && (
        <motion.span
          key={whoosh}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-0 -mt-[3px] h-1.5 w-full rounded-full"
          style={{ background: 'linear-gradient(90deg, transparent, rgb(207 194 165 / 0.5) 70%, transparent)' }}
          initial={{ x: '-100%', opacity: 0 }}
          animate={{ x: ['-100%', '60%'], opacity: [0, 1, 0] }}
          transition={{ duration: 0.36, ease: 'easeOut' }}
        />
      )}
    </>
  );
}
