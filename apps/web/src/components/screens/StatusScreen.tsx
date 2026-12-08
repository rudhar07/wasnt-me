'use client';

import { motion } from 'motion/react';
import Link from 'next/link';
import { Alibi, type AlibiMood } from '../Mascot';

/**
 * A dead-end screen (room gone, removed, full, unknown page): Alibi bobbing in a fitting mood,
 * the explanation, and a way back.
 */
export function StatusScreen({
  emoji,
  title,
  body,
  mood = 'shrug',
  href = '/',
  action,
}: {
  emoji: string;
  title: string;
  body: string;
  mood?: AlibiMood;
  href?: string;
  action: string;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <div className="relative">
        <motion.div
          animate={{ y: [0, -6, 0], rotate: [-2, 2, -2] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Alibi size={104} mood={mood} animated title={null} />
        </motion.div>
        <motion.span
          aria-hidden
          className="absolute -right-3 -bottom-1 text-4xl"
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', bounce: 0.55, duration: 0.5, delay: 0.2 }}
        >
          {emoji}
        </motion.span>
      </div>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-muted">{body}</p>
      <Link href={href} className="btn-primary mt-2">
        {action}
      </Link>
    </main>
  );
}
