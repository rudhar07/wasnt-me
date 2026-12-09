'use client';

import { motion } from 'motion/react';

const EMOJI = ['🎉', '🧯', '🃏', '🔎', '✨', '🎊', '☕', '💾'];
const COLORS = ['#ff5a36', '#3ddc97', '#ffb020', '#7dd3fc', '#f472b6', '#e6edf3'];

/** A cheap, repeatable "random" in [0, 1) so every render throws the same confetti. */
const rnd = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const CANNON = 26;
const RAIN = 30;

/** One scrap of confetti: a coloured ribbon, or now and then one of the case's emoji. */
function Bit({ i }: { i: number }) {
  if (i % 4 === 0) return <span className="block text-2xl leading-none">{EMOJI[i % EMOJI.length]}</span>;
  const color = COLORS[i % COLORS.length];
  const wide = i % 3 === 0;
  return <span className={`block rounded-[2px] ${wide ? 'h-2.5 w-4' : 'h-4 w-2'}`} style={{ background: color }} />;
}

/**
 * Big win confetti: two cannons fire from the bottom corners, then a shower rains down over the
 * whole screen. Purely decorative (no pointer events, hidden from screen readers), and every piece
 * ends up faded out, so nothing is left lying over the report.
 */
export function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[51] overflow-hidden">
      {[-1, 1].map((side) =>
        Array.from({ length: CANNON }, (_, i) => {
          const n = i + (side > 0 ? CANNON : 0);
          // Up and across toward the middle, each piece a little further or higher than the last.
          const dx = (25 + rnd(n, 1) * 55) * -side;
          const peak = 45 + rnd(n, 2) * 45;
          const spin = (rnd(n, 3) > 0.5 ? 1 : -1) * (360 + rnd(n, 4) * 540);
          return (
            <motion.span
              key={`${side}-${i}`}
              className={`absolute bottom-0 ${side < 0 ? 'left-0' : 'right-0'}`}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{
                x: ['0vw', `${dx * 0.75}vw`, `${dx}vw`],
                y: ['0vh', `${-peak}vh`, `${-peak + 70}vh`],
                opacity: [1, 1, 1, 0],
                rotate: spin,
                scale: [0.4, 1.2, 1],
              }}
              transition={{
                duration: 2.4 + rnd(n, 5) * 0.8,
                delay: rnd(n, 6) * 0.25,
                ease: 'easeOut',
                y: { duration: 2.4 + rnd(n, 5) * 0.8, delay: rnd(n, 6) * 0.25, times: [0, 0.3, 1], ease: ['easeOut', 'easeIn'] },
                opacity: { duration: 2.4 + rnd(n, 5) * 0.8, delay: rnd(n, 6) * 0.25, times: [0, 0.2, 0.8, 1] },
              }}
            >
              <Bit i={n} />
            </motion.span>
          );
        }),
      )}
      {Array.from({ length: RAIN }, (_, i) => (
        <motion.span
          key={`rain-${i}`}
          className="absolute top-0"
          style={{ left: `${(i * 37 + rnd(i, 7) * 10) % 100}%` }}
          initial={{ y: '-10vh', opacity: 0, rotate: 0 }}
          animate={{ y: '110vh', opacity: [0, 1, 1, 0.3], rotate: (i % 2 ? 1 : -1) * 600, x: [0, 18, -14, 8] }}
          transition={{ duration: 2.6 + rnd(i, 8) * 1.2, delay: 0.5 + (i % 9) * 0.14, ease: 'easeIn' }}
        >
          <Bit i={i + 3} />
        </motion.span>
      ))}
    </div>
  );
}
