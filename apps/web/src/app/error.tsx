'use client';

import { motion } from 'motion/react';
import { useEffect } from 'react';
import { Alibi } from '@/components/Mascot';
import { reportError } from '@/lib/report';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError('react', error, error.digest), [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      {/* Alibi panics: a nervous wobble in bursts, with a little jitter in between. */}
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1, rotate: [0, -10, 9, -7, 5, -2, 0], x: [0, -3, 3, -2, 2, 0, 0] }}
        transition={{
          scale: { type: 'spring', bounce: 0.5, duration: 0.5 },
          opacity: { duration: 0.2 },
          rotate: { duration: 0.7, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' },
          x: { duration: 0.7, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' },
        }}
      >
        <Alibi size={110} mood="panic" animated title={null} />
      </motion.div>
      <motion.h1
        className="text-2xl font-bold"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1, ease: 'easeOut' }}
      >
        Something broke. Wasn’t us.{' '}
        {/* The confession lands a beat later, sheepishly. */}
        <motion.span
          className="inline-block text-accent"
          initial={{ opacity: 0, scale: 0.6, rotate: -12 }}
          animate={{ opacity: 1, scale: 1, rotate: -3 }}
          transition={{ type: 'spring', bounce: 0.55, duration: 0.5, delay: 0.9 }}
        >
          (It was us.)
        </motion.span>
      </motion.h1>
      <motion.p
        className="text-muted"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.25, ease: 'easeOut' }}
      >
        We’ve logged it. Your seat and hand are safe on the server: try again and you’ll rejoin.
      </motion.p>
      <motion.div
        className="flex gap-2"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0.4, duration: 0.45, delay: 0.4 }}
      >
        <button className="btn-primary" onClick={() => reset()}>
          Try again
        </button>
        <button className="btn-ghost" onClick={() => window.location.reload()}>
          Reload
        </button>
      </motion.div>
    </main>
  );
}
