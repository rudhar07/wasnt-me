'use client';

import { useEffect } from 'react';
import { Alibi } from '@/components/Mascot';
import { reportError } from '@/lib/report';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError('react', error, error.digest), [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Alibi size={110} mood="panic" animated title={null} />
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
