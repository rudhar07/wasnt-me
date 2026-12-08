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
      <h1 className="text-2xl font-bold">Something broke. Wasn’t us. (It was us.)</h1>
      <p className="text-muted">We’ve logged it. Your seat and hand are safe on the server: try again and you’ll rejoin.</p>
      <div className="flex gap-2">
        <button className="btn-primary" onClick={() => reset()}>
          Try again
        </button>
        <button className="btn-ghost" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    </main>
  );
}
