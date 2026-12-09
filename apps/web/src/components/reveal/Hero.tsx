'use client';

import { motion } from 'motion/react';
import { Alibi, type AlibiMood } from '../Mascot';
import { Sunburst } from './Sunburst';

/**
 * Alibi, big and centred at the top of the report: sweating while the file opens, then reacting
 * to the verdict. Purely decorative.
 */
export function Hero({ mood, landed, instant, win = false }: { mood: AlibiMood; landed: boolean; instant: boolean; win?: boolean }) {
  const snap = instant ? { duration: 0 } : undefined;
  return (
    <div aria-hidden className="relative flex size-32 items-center justify-center sm:size-36">
      {/* You won: rays of glory turn slowly behind Alibi. */}
      {landed && win && <Sunburst instant={instant} />}
      <motion.div
        className="relative"
        animate={landed ? { scale: [1, 1.3, 0.92, 1], y: [0, -14, 0, 0], rotate: [0, -8, 4, 0] } : undefined}
        transition={snap ?? { delay: 0.08, duration: 0.5, ease: 'easeOut' }}
      >
        <Alibi size={112} mood={landed ? mood : 'panic'} animated title={null} />
      </motion.div>
    </div>
  );
}
