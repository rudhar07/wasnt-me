'use client';

import { motion } from 'motion/react';
import { useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi, type AlibiMood } from '../Mascot';
import { Sunburst } from './Sunburst';

// Three hops for joy, each a crouch, a stretched leap and a squashed landing, smaller each time.
const HOP_TIMES = [0, 0.08, 0.25, 0.38, 0.45, 0.6, 0.72, 0.78, 0.9, 1];
const HOPS = {
  y: [0, 0, -56, 0, 0, -44, 0, 0, -32, 0],
  scaleY: [1, 0.76, 1.18, 0.8, 0.8, 1.14, 0.84, 0.84, 1.1, 1],
  scaleX: [1, 1.22, 0.88, 1.18, 1.18, 0.9, 1.14, 1.14, 0.94, 1],
  rotate: [0, 0, -10, 0, 0, 10, 0, 0, -6, 0],
};

/**
 * Alibi, big and centred at the top of the report: sweating while the file opens, then reacting
 * to the verdict. You won: it jumps for joy, then keeps bouncing happily. Purely decorative.
 */
export function Hero({ mood, landed, instant, win = false }: { mood: AlibiMood; landed: boolean; instant: boolean; win?: boolean }) {
  const still = useFewerAnimations();
  const snap = instant ? { duration: 0 } : undefined;
  // After the hops (or straight away when the reveal was skipped) it settles into a happy bob.
  const [hopped, setHopped] = useState(false);
  const bob = win && landed && !still && (hopped || instant);
  return (
    <div aria-hidden className="relative flex size-32 items-center justify-center sm:size-36">
      {/* You won: rays of glory turn slowly behind Alibi. */}
      {landed && win && <Sunburst instant={instant} />}
      {win && landed && !instant && !still ? (
        <motion.div
          key="hops"
          className="relative origin-bottom"
          animate={hopped ? { y: [0, -10, 0], scaleY: [1, 1.05, 1], scaleX: [1, 0.97, 1], rotate: 0 } : HOPS}
          transition={
            hopped
              ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
              : { delay: 0.1, duration: 1.5, times: HOP_TIMES, ease: 'easeInOut' }
          }
          onAnimationComplete={() => setHopped(true)}
        >
          <Alibi size={112} mood={mood} animated title={null} />
        </motion.div>
      ) : (
        <motion.div
          key="still"
          className="relative origin-bottom"
          animate={bob ? { y: [0, -10, 0], scaleY: [1, 1.05, 1], scaleX: [1, 0.97, 1] } : landed && !win ? { scale: [1, 1.3, 0.92, 1], y: [0, -14, 0, 0], rotate: [0, -8, 4, 0] } : undefined}
          transition={bob ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } : (snap ?? { delay: 0.08, duration: 0.5, ease: 'easeOut' })}
        >
          <Alibi size={112} mood={landed ? mood : 'panic'} animated title={null} />
        </motion.div>
      )}
    </div>
  );
}
