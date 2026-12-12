'use client';

import { motion } from 'motion/react';

/**
 * A manila case file that keeps getting checked: the sheet slides out, turns out to be blank,
 * a question mark pops up, and it slides back in. Decorative only.
 */
export function MissingCaseFile({ size = 64 }: { size?: number }) {
  const loop = { duration: 3, repeat: Infinity, repeatDelay: 0.6, ease: 'easeInOut' } as const;
  return (
    <svg aria-hidden viewBox="0 0 64 64" width={size} height={size} className="overflow-visible">
      {/* Back of the folder, with its tab. */}
      <path d="M6 18 h18 l4 -5 h18 a3 3 0 0 1 3 3 v2 h3 a3 3 0 0 1 3 3 v31 a3 3 0 0 1 -3 3 H9 a3 3 0 0 1 -3 -3 Z" fill="#b8924f" />
      {/* The (blank) sheet that peeks out. */}
      <motion.g
        initial={{ y: 0 }}
        animate={{ y: [0, -14, -14, 0] }}
        transition={{ ...loop, times: [0, 0.25, 0.75, 1] }}
      >
        <rect x="14" y="20" width="36" height="30" rx="2" fill="#f4efe3" />
        <rect x="18" y="25" width="18" height="2.4" rx="1.2" fill="#d8d0bd" />
        <rect x="18" y="30" width="26" height="2.4" rx="1.2" fill="#e6dfcd" />
      </motion.g>
      {/* Front of the folder, which lifts a little as the sheet is pulled. */}
      <motion.path
        d="M4 28 h56 l-3 25 a3 3 0 0 1 -3 3 H10 a3 3 0 0 1 -3 -3 Z"
        fill="#d9b36c"
        style={{ transformOrigin: '32px 56px', transformBox: 'view-box' }}
        animate={{ rotate: [0, -3, -3, 0] }}
        transition={{ ...loop, times: [0, 0.25, 0.75, 1] }}
      />
      <motion.text
        x="46"
        y="8"
        fontSize="16"
        fontWeight="900"
        fill="var(--color-accent-text)"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        style={{ transformOrigin: '50px 4px', transformBox: 'view-box' }}
        animate={{ opacity: [0, 0, 1, 1, 0], scale: [0.4, 0.4, 1.15, 1, 0.8], y: [4, 4, 0, -2, -6] }}
        transition={{ ...loop, times: [0, 0.3, 0.42, 0.7, 0.8] }}
      >
        ?
      </motion.text>
    </svg>
  );
}
