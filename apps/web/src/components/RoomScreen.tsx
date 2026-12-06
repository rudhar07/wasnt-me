'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { loadProfile, saveProfile, type Profile } from '@/lib/identity';
import { useRoom } from '@/lib/useRoom';
import { Game } from './Game';
import { Lobby } from './Lobby';
import { ProfileForm } from './ProfileForm';
import { Splash, Toasts } from './ui';

export function RoomScreen({ code }: { code: string }) {
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setProfile(loadProfile());
    setMounted(true);
    // Keep this tab in step when the profile is edited in another tab.
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'wm:profile') {
        const p = loadProfile();
        if (p) setProfile(p);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const { snapshot, status, send, toasts, dismissToast } = useRoom(code, mounted ? profile : null);

  if (!mounted) return <Splash text="Loading…" />;
  if (status === 'not-found' || status === 'kicked' || status === 'full') {
    const copy = {
      'not-found': ['🕳️', 'Room not found', "That room doesn't exist, or it expired after 30 quiet minutes."],
      kicked: ['🥾', 'You were removed', 'The host removed you from this room.'],
      full: ['🚪', 'Room is full', 'This room has no space left.'],
    }[status];
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
        <div className="text-6xl" aria-hidden>
          {copy[0]}
        </div>
        <h1 className="text-2xl font-bold">{copy[1]}</h1>
        <p className="text-muted">{copy[2]}</p>
        <Link href="/" className="btn-primary mt-2">
          Back to start
        </Link>
      </main>
    );
  }

  if (!profile || editing) {
    return (
      <ProfileForm
        code={code}
        initial={profile}
        onCancel={profile ? () => setEditing(false) : undefined}
        onSubmit={(p) => {
          saveProfile(p);
          setProfile(p);
          setEditing(false);
        }}
      />
    );
  }

  const you = snapshot?.room.you;
  return (
    <>
      {status === 'reconnecting' && (
        <div role="status" className="fixed inset-x-0 top-0 z-[55] bg-warn pt-[env(safe-area-inset-top)] px-4 py-1 text-center font-mono text-xs font-semibold text-black">
          ⚡ Connection lost. Reconnecting…
        </div>
      )}
      {!snapshot || !you ? (
        <Splash text={status === 'open' ? 'Joining room…' : 'Connecting…'} />
      ) : snapshot.room.stage === 'lobby' || !snapshot.game ? (
        <Lobby room={snapshot.room} send={send} onEditProfile={() => setEditing(true)} />
      ) : (
        <Game code={code} snapshot={snapshot} send={send} />
      )}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
