'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { loadProfile, saveProfile, type Profile } from '@/lib/identity';
import { useRoom } from '@/lib/useRoom';
import { Game } from './Game';
import { Lobby } from './Lobby';
import { ProfileForm } from './ProfileForm';
import { CaseWipe } from './screens/CaseWipe';
import { ConnectionBanner } from './screens/ConnectionBanner';
import { ScreenTransition, type ScreenKey } from './screens/ScreenTransition';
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

  const [screen, body] = pickScreen();
  const inRoom = screen !== 'profile' && screen !== 'gone' && mounted;

  // A quick case-file wipe when the game starts, and back the other way when a rematch
  // returns everyone to the lobby.
  const [prevScreen, setPrevScreen] = useState<ScreenKey>(screen);
  const [wipe, setWipe] = useState<{ id: number; label: string; reverse: boolean } | null>(null);
  if (screen !== prevScreen) {
    setPrevScreen(screen);
    const id = (wipe?.id ?? 0) + 1;
    if (prevScreen === 'lobby' && screen === 'game') setWipe({ id, label: 'Case open', reverse: false });
    if (prevScreen === 'game' && screen === 'lobby') setWipe({ id, label: 'New case', reverse: true });
  }

  return (
    <>
      {inRoom && <ConnectionBanner lost={status === 'reconnecting'} />}
      <ScreenTransition screen={screen}>{body}</ScreenTransition>
      {inRoom && <Toasts toasts={toasts} onDismiss={dismissToast} />}
      {wipe && <CaseWipe key={wipe.id} label={wipe.label} reverse={wipe.reverse} onDone={() => setWipe(null)} />}
    </>
  );

  function pickScreen(): [ScreenKey, React.ReactNode] {
    if (!mounted) return ['splash', <Splash text="Loading…" />];
    if (status === 'not-found' || status === 'kicked' || status === 'full') {
      const copy = {
        'not-found': ['🕳️', 'Room not found', "That room doesn't exist, or it expired after 30 quiet minutes."],
        kicked: ['🥾', 'You were removed', 'The host removed you from this room.'],
        full: ['🚪', 'Room is full', 'This room has no space left.'],
      }[status];
      return [
        'gone',
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
          <div className="text-6xl" aria-hidden>
            {copy[0]}
          </div>
          <h1 className="text-2xl font-bold">{copy[1]}</h1>
          <p className="text-muted">{copy[2]}</p>
          <Link href="/" className="btn-primary mt-2">
            Back to start
          </Link>
        </main>,
      ];
    }

    if (!profile || editing) {
      return [
        'profile',
        <ProfileForm
          code={code}
          initial={profile}
          onCancel={profile ? () => setEditing(false) : undefined}
          onSubmit={(p) => {
            saveProfile(p);
            setProfile(p);
            setEditing(false);
          }}
        />,
      ];
    }

    const you = snapshot?.room.you;
    if (!snapshot || !you) return ['splash', <Splash text={status === 'open' ? 'Joining room…' : 'Connecting…'} />];
    if (snapshot.room.stage === 'lobby' || !snapshot.game) {
      return ['lobby', <Lobby room={snapshot.room} send={send} onEditProfile={() => setEditing(true)} />];
    }
    return ['game', <Game code={code} snapshot={snapshot} send={send} />];
  }
}
