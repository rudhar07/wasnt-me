'use client';

import { useEffect } from 'react';
import { reportError } from '@/lib/report';

// Last-resort boundary (the root layout itself failed), so no app styles: keep it plain.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => reportError('react-root', error, error.digest), [error]);
  return (
    <html lang="en">
      <body style={{ background: '#0a0e13', color: '#e6edf3', fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '20vh 16px' }}>
        <div style={{ fontSize: 56 }}>🧯</div>
        <h1>Something broke.</h1>
        <p style={{ color: '#8fa1b3' }}>We’ve logged it. Reload to rejoin your room.</p>
        <button
          onClick={() => window.location.reload()}
          style={{ marginTop: 16, minHeight: 44, padding: '0 20px', borderRadius: 8, border: 0, background: '#ff5a36', fontWeight: 700 }}
        >
          Reload
        </button>
      </body>
    </html>
  );
}
