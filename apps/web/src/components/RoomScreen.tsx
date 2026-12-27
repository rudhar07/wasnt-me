'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { gameCase, MAX_PLAYERS, MIN_PLAYERS } from '@wasnt-me/engine';
import { AnimatePresence } from 'motion/react';
import { useEffect, useLayoutEffect, useState } from 'react';
import { alreadyOpened, shouldOpenCase } from '@/lib/caseOpening';
import { loadProfile, saveProfile, type Profile } from '@/lib/identity';
import { useFewerAnimations } from '@/lib/motionPref';
import { sendVisit } from '@/lib/track';
import { useRoom } from '@/lib/useRoom';
import type { Game as GameComponent } from './Game';
import type { Lobby as LobbyComponent } from './Lobby';
import { isSoloRoom } from './lobby/useSoloBots';
import { ProfileForm } from './ProfileForm';
import { CaseOpens } from './screens/CaseOpens';
import { Reshuffle } from './screens/Reshuffle';
import { ConnectionBanner } from './screens/ConnectionBanner';
import { ScreenTransition, type ScreenKey } from './screens/ScreenTransition';
import { StatusScreen } from './screens/StatusScreen';
import { CaseLoader } from './screens/CaseLoader';
import { Toasts } from './ui';

/** How long the loader waits before admitting the room is slow to answer. */
const SLOW_MS = 8000;

/**
 * A screen's code, fetched on its own and kept once it's here. A failed fetch (offline, or a
 * deploy swapped the files) is forgotten so the next try fetches it again.
 */
function lazyScreen<T>(load: () => Promise<T>) {
  const view: { current: T | null } = { current: null };
  let pending: Promise<T> | null = null;
  const fetch = () =>
    (pending ??= load().then(
      (v) => (view.current = v),
      (err) => {
        pending = null;
        throw err;
      },
    ));
  return { view, fetch };
}

/**
 * The game table is most of the room page's code: it's fetched on its own, not with the lobby or
 * the profile form, once the lobby has enough players to start (or straight away when you land in
 * a game already). By the time the host taps Start it's usually here, so the lobby goes straight
 * to the table with nothing in between.
 */
const gameScreen = lazyScreen<typeof GameComponent>(() => import('./Game').then((m) => m.Game));

/**
 * The lobby (scoreboard, invite QR, rules) isn't needed to fill in the profile form that a new
 * visitor sees first, so it's fetched on its own too: straight away when you already have a
 * profile (alongside joining the room), otherwise a little after the form is up, once the page
 * is quiet. If the room answers before it's here, the "Joining room…" loader stays a moment longer.
 */
const lobbyScreen = lazyScreen<typeof LobbyComponent>(() => import('./Lobby').then((m) => m.Lobby));

/** How long the profile form is up before the lobby's code is fetched behind it. */
const IDLE_AFTER_MS = 2500;

/** Fetches a screen's code while `want`, retrying every few seconds if the network drops it. */
function useScreen<T>(screen: ReturnType<typeof lazyScreen<T>>, want: boolean, idle = false): T | null {
  const [view, setView] = useState(() => screen.view.current);
  useEffect(() => {
    if (!want || view) return;
    let alive = true;
    let retry = 0;
    let idleId = 0;
    const go = () =>
      screen.fetch().then(
        (v) => alive && setView(() => v),
        () => {
          if (alive) retry = window.setTimeout(go, 3000);
        },
      );
    // Not ahead of what's on screen: a couple of seconds after it's up, once the page is quiet.
    if (!idle) go();
    else
      retry = window.setTimeout(() => {
        if ('requestIdleCallback' in window) idleId = window.requestIdleCallback(go, { timeout: 3000 });
        else go();
      }, IDLE_AFTER_MS);
    return () => {
      alive = false;
      window.clearTimeout(retry);
      if (idleId) window.cancelIdleCallback(idleId);
    };
  }, [screen, want, idle, view]);
  return view;
}

/** Each screen opens at the top: the page keeps whatever scroll the screen before left it at. */
function ScrollTop() {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return null;
}

export function RoomScreen({ code }: { code: string }) {
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);

  // A room link opened is a visit too (once per tab; see lib/track).
  useEffect(() => sendVisit('room'), []);

  // A link typed in lowercase opens the same room: show its real address, keeping the rest of the link.
  // The browser's own replaceState, not Next's wrapped one: that one tells the analytics it's a new
  // page, and the visit would count twice.
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    if (pathname !== `/${code}`) History.prototype.replaceState.call(window.history, window.history.state, '', `/${code}${search}${hash}`);
  }, [code]);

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

  // Fetch the table ahead of the Start tap (see gameScreen), and the lobby ahead of joining.
  const wantGame = !!snapshot && (snapshot.room.stage !== 'lobby' || snapshot.room.members.length >= MIN_PLAYERS);
  const Game = useScreen(gameScreen, wantGame);
  const Lobby = useScreen(lobbyScreen, mounted, !profile);

  // Left the room (from this tab or another one of yours): back to the start page.
  const router = useRouter();
  useEffect(() => {
    if (status === 'left') router.replace('/');
  }, [status, router]);

  // The host can start while you're editing your profile in the lobby. Names are fixed once a
  // game is on, so close the editor and take you to the table instead of leaving you on the
  // form while your turns time out.
  const stage = snapshot?.room.you ? snapshot.room.stage : null;
  const [prevStage, setPrevStage] = useState(stage);
  if (stage !== prevStage) {
    setPrevStage(stage);
    if (editing && prevStage === 'lobby' && stage === 'game') setEditing(false);
  }

  // Stuck on the loader (server down, or a very slow network): after a while say so, and offer
  // a way out, instead of dusting for prints forever.
  const waiting = mounted && status !== 'left' && !!profile && !editing && !snapshot?.room.you;
  const [waitSeq, setWaitSeq] = useState(0);
  const [wasWaiting, setWasWaiting] = useState(waiting);
  if (waiting !== wasWaiting) {
    setWasWaiting(waiting);
    if (waiting) setWaitSeq((n) => n + 1);
  }
  const [slowSeq, setSlowSeq] = useState(-1);
  useEffect(() => {
    if (!waiting) return;
    const t = window.setTimeout(() => setSlowSeq(waitSeq), SLOW_MS);
    return () => window.clearTimeout(t);
  }, [waiting, waitSeq]);
  const slow = waiting && slowSeq === waitSeq;

  const [screen, body] = pickScreen();
  // Arriving at a full table, the server says "All 6 seats are taken..." as a toast; the lobby's
  // own strip already says the same while you're observing there, so don't say it twice.
  const observing = screen === 'lobby' && snapshot?.room.you?.role === 'spectator';
  const shownToasts = observing ? toasts.filter((t) => !t.message.startsWith(`All ${MAX_PLAYERS} seats are taken.`)) : toasts;
  // Editing your profile from the lobby you're still in the room: keep its toasts ("You're
  // now the host", someone leaving) and the connection strip, or they're gone before you're back.
  const inRoom = mounted && screen !== 'gone' && (screen !== 'profile' || (editing && !!snapshot?.room.you));

  // When the game starts, the case folder is stamped 3 · 2 · 1 and flips open onto the board
  // (once per game, only for a tab that watched it start from the lobby: not on a reload, nor
  // for someone arriving mid-game). A rematch back to the lobby gathers the old cards up and
  // reshuffles them over the lobby as it fades in.
  const fewer = useFewerAnimations();
  const [prevScreen, setPrevScreen] = useState<ScreenKey>(screen);
  const [fromLobby, setFromLobby] = useState(screen === 'lobby');
  const [reshuffle, setReshuffle] = useState<{ id: number; on: boolean }>({ id: 0, on: false });
  const [opening, setOpening] = useState<{ gameId: string; title: string } | null>(null);
  if (screen !== prevScreen) {
    setPrevScreen(screen);
    // The loader can sit between the two while the table's code arrives: still a start seen from the lobby.
    if (screen === 'lobby') setFromLobby(true);
    else if (screen === 'game') {
      setFromLobby(false);
      const game = snapshot?.game ?? null;
      const gameId = game?.gameId ?? null;
      if (game && gameId && shouldOpenCase({ fromLobby, gameId, opened: alreadyOpened(gameId), fewer })) {
        setOpening({ gameId, title: gameCase(game).title });
      }
    } else if (screen === 'gone') setFromLobby(false);
    // Left the table before the countdown finished: don't let it replay on coming back.
    if (screen !== 'game' && opening) setOpening(null);
    if (prevScreen === 'game' && screen === 'lobby' && !fewer) setReshuffle({ id: reshuffle.id + 1, on: true });
  }

  return (
    <>
      {inRoom && <ConnectionBanner lost={status === 'reconnecting'} />}
      <ScreenTransition screen={screen}>
        <ScrollTop />
        {body}
      </ScreenTransition>
      {inRoom && <Toasts toasts={shownToasts} onDismiss={dismissToast} />}
      {reshuffle.on && <Reshuffle key={reshuffle.id} onDone={() => setReshuffle((r) => ({ ...r, on: false }))} />}
      <AnimatePresence>
        {opening && screen === 'game' && (
          <CaseOpens key={opening.gameId} gameId={opening.gameId} title={opening.title} onDone={() => setOpening(null)} />
        )}
      </AnimatePresence>
    </>
  );

  function pickScreen(): [ScreenKey, React.ReactNode] {
    if (!mounted) return ['splash', <CaseLoader text="Loading…" />];
    if (status === 'left') return ['gone', <CaseLoader text="Leaving…" />];
    if (status === 'not-found' || status === 'kicked' || status === 'full') {
      const [icon, title, text, mood] = (
        {
          'not-found': ['missing', 'Room not found', "That room doesn't exist, or it expired after 30 quiet minutes.", 'shrug'],
          kicked: ['removed', 'You were removed', 'The host removed you from this room.', 'caught'],
          full: ['full', 'Room is full', 'This room has no space left.', 'shrug'],
        } as const
      )[status];
      return ['gone', <StatusScreen icon={icon} title={title} body={text} mood={mood} action="Back to start" />];
    }

    if (!profile || editing) {
      return [
        'profile',
        <ProfileForm
          code={code}
          initial={profile}
          taken={snapshot?.room.members.filter((m) => m.id !== snapshot.room.you?.id && !m.bot).map((m) => m.avatar)}
          takenNames={snapshot?.room.members.filter((m) => m.id !== snapshot.room.you?.id).map((m) => m.name)}
          onCancel={profile ? () => setEditing(false) : undefined}
          // Joining a "Play vs bots" room goes straight on to the case, bots and all.
          joinLabel={isSoloRoom(code) ? 'Open the case' : 'Join room'}
          onSubmit={(p) => {
            saveProfile(p);
            setProfile(p);
            setEditing(false);
          }}
        />,
      ];
    }

    const you = snapshot?.room.you;
    if (!snapshot || !you) {
      return [
        'splash',
        <CaseLoader text={status === 'open' ? 'Joining room…' : 'Connecting…'}>
          {slow && (
            <div className="flex max-w-xs flex-col items-center gap-3">
              <p className="font-ui text-sm text-ink">
                {status === 'open' ? 'This is taking longer than usual.' : 'Can’t reach the game server yet. Still trying…'}
              </p>
              <Link href="/" className="btn-ghost px-4">
                Back to start
              </Link>
            </div>
          )}
        </CaseLoader>,
      ];
    }
    if (snapshot.room.stage === 'lobby' || !snapshot.game) {
      // Its code is still on the way: the joining loader holds the spot (same screen, no flash).
      if (!Lobby) return ['splash', <CaseLoader text="Joining room…" />];
      return ['lobby', <Lobby room={snapshot.room} send={send} sending={snapshot.sending} addingBots={snapshot.addingBots} askedName={profile.name} onEditProfile={() => setEditing(true)} />];
    }
    // Only when the table's code hasn't arrived yet (landing straight in a game, or a very slow
    // network): the case loader holds the spot until it does.
    if (!Game) return ['splash', <CaseLoader text="Opening the case file…" />];
    return ['game', <Game code={code} snapshot={snapshot} send={send} />];
  }
}
