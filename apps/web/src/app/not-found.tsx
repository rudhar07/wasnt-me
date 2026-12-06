import { Alibi } from '@/components/Mascot';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Alibi size={110} mood="caught" animated className="animate-wiggle" title={null} />
      <h1 className="text-2xl font-bold">404: nothing to see here</h1>
      <p className="text-muted">Wasn’t us. That page doesn’t exist.</p>
      <Link href="/" className="btn-primary">
        Back to the lobby
      </Link>
    </main>
  );
}
