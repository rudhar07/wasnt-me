'use client';

import { activeCategories, findCase, LEAKER_MIN_PLAYERS, listCases, MAX_PLAYERS, MIN_PLAYERS, TURN_SECONDS_OPTIONS, type Case, type NotebookMode, type Settings, type TipLevel } from '@wasnt-me/engine';
import type { ClientMessage, RoomView } from '@wasnt-me/server/protocol';
import { AnimatePresence, motion, type TargetAndTransition } from 'motion/react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import type { TrackedType } from '@/lib/optimistic';
import { FeedbackButton } from './Feedback';
import { ChatButton } from './chat/ChatButton';
import { HowToPlayButton } from './HowToPlay';
import { CaseSheet } from './lobby/CaseSheet';
import { evenDealNote } from './lobby/evenDeal';
import { ReactButton } from './reactions/ReactButton';
import { ReactionAnnouncer } from './reactions/ReactionAnnouncer';
import { ReactionNote } from './reactions/ReactionNote';
import { CircleOne, FormRow, TickBox } from './lobby/FormControls';
import { InvitePanel } from './lobby/InvitePanel';
import { useLonelyNudge } from './lobby/InviteNudge';
import { LobbyAlibi } from './lobby/LobbyAlibi';
import { SoloCrew } from './lobby/SoloCrew';
import { isSoloRoom, useSoloBots } from './lobby/useSoloBots';
import { Scoreboard } from './Scoreboard';
import { SettingsButton } from './settings/SettingsButton';
import { LeaveButton, nextHostAfter } from './LeaveButton';
import { Ink } from './icons/Ink';
import { AvatarGlyph, avatarTint } from './avatar/AvatarGlyph';

/**
 * What the sign-off strip says next to Start: why you can't start yet, or who's in. `here`
 * counts players who are connected (and bots); the `away` ones sit the game out, as the server
 * deals them no cards.
 */
function startStatus(here: number, away = 0): string {
  if (here < MIN_PLAYERS) {
    return away > 0
      ? `${away} away: needs ${MIN_PLAYERS}+ players here to start`
      : `Needs ${MIN_PLAYERS}+ players: invite friends or add a bot`;
  }
  return away > 0 ? `${here} ready · ${away} away sits out` : `${here} ready · ${MIN_PLAYERS}–${MAX_PLAYERS} players`;
}

const NOTEBOOK_HINTS: Record<NotebookMode, string> = {
  guided: 'For first games: the notebook marks everything you can work out, and says why under each card. Anyone can switch it off in their notebook.',
  rookie: 'Auto-marks your hand and the cards other players show you. Everything else is yours to mark.',
  detective: 'Auto-marks only your own hand.',
};

/** What each tip level reads like, with the picked case's own cards as the example. */
function tipHint(level: TipLevel, c: Case): string {
  const [a, b] = c.categories[0]?.cards ?? [];
  if (!a || !b) return '';
  if (level === 'easy') return `Plain facts that name the cards, like “it wasn’t ${a.ref} or ${b.ref}.” A gentle start.`;
  if (level === 'medium') return `Tips to think through, naming the cards, like “if it was ${a.ref}, then …”`;
  return `Tips to think through, with cards hidden behind riddles: “${a.riddle ?? a.ref}” means ${a.ref}.`;
}

// Each polaroid lies at its own slight angle, the same one every time.
const TILTS = [-3, 2, -1.5, 3, -2.5, 1.5];

/** A new player's polaroid falling onto the folder: a quick fall that lands past its spot and
 * bounces back (an underdamped spring), while it swings to its tilt and wobbles once. Springs on
 * plain targets, not keyframes, so a later change of tilt (someone leaving) only eases it round. */
const DROP_IN = {
  default: { type: 'spring', stiffness: 380, damping: 24 },
  y: { type: 'spring', stiffness: 560, damping: 13, mass: 0.8 },
  rotate: { type: 'spring', stiffness: 260, damping: 9 },
  scale: { type: 'spring', stiffness: 520, damping: 16 },
} as const;

/** The tape pressed down over a photo that has just landed: it slaps on from above and sticks. */
const TAPE_ON = { delay: 0.32, type: 'spring', stiffness: 700, damping: 18 } as const;

/** A leaver's polaroid peeling off: it swings loose from the tape, then drops and fades. */
function peelOff(tilt: number): TargetAndTransition {
  return {
    opacity: [1, 1, 0],
    y: [0, 4, 40],
    rotate: [tilt, tilt + 9, tilt + 18],
    scale: [1, 1, 0.96],
    transition: { duration: 0.34, times: [0, 0.35, 1], ease: ['easeOut', 'easeIn'] },
  };
}

/**
 * The lobby: the case folder lying open on the desk. The cover sheet shows the case and the
 * host's form; the players are polaroids clipped along the other side; the room code is a
 * torn slip; and a sign-off strip along the bottom holds Start.
 */
export function Lobby({
  room,
  send,
  sending = [],
  addingBots = 0,
  askedName,
  onEditProfile,
}: {
  room: RoomView;
  send: (m: ClientMessage) => boolean | void;
  /** Moves sent that the server hasn't settled yet (from useRoom). */
  sending?: TrackedType[];
  /** Bots asked for that the server hasn't seated yet (from useRoom). */
  addingBots?: number;
  /** The name you joined with: the server numbers it if someone here already has it. */
  askedName?: string;
  onEditProfile: () => void;
}) {
  const isHost = !!room.you?.isHost;
  const players = room.members.filter((m) => m.role === 'player');
  const spectators = room.members.filter((m) => m.role === 'spectator');
  const host = room.members.find((m) => m.isHost);
  const hostName = host?.name ?? 'the host';
  const c = findCase(room.settings.caseId);
  const update = (s: Partial<Settings>) => send({ type: 'updateSettings', settings: s });
  // A row lights up when its value changes by someone else's hand: for a guest, the host; for
  // the host, the server putting back a change of theirs it never took (no answer, or refused),
  // which otherwise just quietly flips back. Their own taps, still in flight, don't light it.
  const flashRow = isHost ? { flash: !sending.includes('updateSettings'), note: 'didn’t save' } : { flash: true };
  // The server leaves anyone who's away out of the game, so only players who are here (and
  // bots) count towards starting. Otherwise Start lights up and the server just refuses it.
  // A spectator who's here takes an away player's seat at start, as the server does.
  const seatedHere = players.filter((m) => m.bot || m.connected).length;
  const awaySeats = players.length - seatedHere;
  const stepIn = Math.min(awaySeats, room.members.filter((m) => m.role === 'spectator' && (m.bot || m.connected)).length);
  const here = seatedHere + stepIn;
  const away = awaySeats - stepIn;
  const need = Math.max(0, MIN_PLAYERS - here);
  const ready = here >= MIN_PLAYERS && here <= MAX_PLAYERS;
  // The game only deals a Leaker with enough players: below that the switch can be ticked but
  // stays off, so it says so instead of reading "Yes" and quietly doing nothing.
  const leakerShort = Math.max(0, LEAKER_MIN_PLAYERS - here);
  const startLabel =
    need > 0
      ? `Need ${need} more player${need > 1 ? 's' : ''}${away > 0 ? ' here' : ''}`
      : room.gamesPlayed > 0
        ? 'Start rematch'
        : 'Start the investigation';
  const alone = room.members.length === 1;
  const nudge = useLonelyNudge(alone);
  const fewer = useFewerAnimations();
  // Who was already pinned up when this lobby drew: only photos added after that get the tape
  // pressed on. (The photos themselves sit still on the first draw thanks to initial={false}.)
  const [pinnedAtStart] = useState(() => new Set(players.map((m) => m.id)));
  const humans = room.members.filter((m) => !m.bot).length;
  // Reactions are for a table with someone else at it to see them.
  const canReact = room.you?.role === 'player' && humans > 1;
  // Came in through "Play vs bots" and still the only person here: a game to start, not a party
  // to gather. The lobby is a short sheet then (case, bots, timer, Start), with the invite slip
  // and the big-table settings folded away under "Invite a friend instead".
  const solo = isHost && humans === 1 && isSoloRoom(room.code);
  const [inviteOpen, setInviteOpen] = useState(false);
  const foldId = useId();
  const bots = room.members.filter((m) => m.bot).length;
  // A full table has no seat to invite anyone to: the slip goes below the folder then too.
  const inviteUp = !solo && humans < 3 && players.length < MAX_PLAYERS;
  const shown = c ?? listCases()[0]!;
  // One start at a time: Start stays pressed until the game screen arrives (a second tap would
  // get "Only in the lobby." back), and lets go at once if the server refuses.
  const starting = sending.includes('start');
  const [stamped, setStamped] = useState(0);
  const start = () => {
    if (starting) return;
    if (send({ type: 'start' }) !== false) setStamped((n) => n + 1);
  };
  // Arrive at the top, where the room code is. The page keeps whatever scroll the screen before
  // left it at: on a sideways phone, scrolling down to Join room on the profile form used to drop
  // you into the lobby with the code and invite buttons pushed off the top.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  // Keyboard focus scrolled into view stops above the sign-off strip, not under it: the page's
  // scroll padding at the bottom follows the strip's height (it grows when it wraps on a phone).
  const signOff = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = signOff.current;
    if (!el) return;
    const root = document.documentElement;
    const fit = () => (root.style.scrollPaddingBottom = `${el.offsetHeight + 8}px`);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.scrollPaddingBottom = '';
    };
  }, []);
  // Came in through "Play vs bots": two easy bots join, with no timer, so you can start right away.
  useSoloBots(room, send);
  // The room code takes focus once per visit here (arriving, back from a game or the profile
  // form), and only the slip's first mount gets it.
  // Not in a solo game: the slip starts folded away there, and the case is what you came for.
  const focusClaimed = useRef(false);
  const soloRef = useRef(solo);
  soloRef.current = solo;
  const claimFocus = useCallback(() => !soloRef.current && !focusClaimed.current && (focusClaimed.current = true), []);
  const invite = <InvitePanel code={room.code} nudge={nudge} alone={alone} claimFocus={claimFocus} />;
  // Kicking a person takes two taps (the button sits right under their name, easy to brush on a
  // phone); a bot goes on the first.
  const [armedKick, setArmedKick] = useState<string | null>(null);
  useEffect(() => {
    if (!armedKick) return;
    const t = window.setTimeout(() => setArmedKick(null), 3000);
    return () => window.clearTimeout(t);
  }, [armedKick]);
  const kick = (id: string, bot: boolean) => {
    if (bot || armedKick === id) {
      setArmedKick(null);
      send({ type: 'kick', playerId: id });
    } else setArmedKick(id);
  };
  // Handing over host can't be taken back, so it takes two taps as well.
  const [armedHost, setArmedHost] = useState<string | null>(null);
  useEffect(() => {
    if (!armedHost) return;
    const t = window.setTimeout(() => setArmedHost(null), 3000);
    return () => window.clearTimeout(t);
  }, [armedHost]);
  const makeHost = (id: string) => {
    if (armedHost === id) {
      setArmedHost(null);
      send({ type: 'makeHost', playerId: id });
    } else setArmedHost(id);
  };
  // Bots asked for that haven't shown up yet (from useRoom): each holds a seat (drawn as on its
  // way), so quick taps can't ask for more than the free seats and get "All 6 seats are taken" back.
  const botsAsked = addingBots;
  const seatsFree = MAX_PLAYERS - players.length - botsAsked;
  const addBot = (level: 'easy' | 'sharp') => {
    if (seatsFree <= 0) return;
    send({ type: 'addBot', level });
  };
  // Short of players with nobody away: the bot buttons go in the sign-off strip, right above
  // Start, so a host on a phone fills the table without scrolling down to the folder for them.
  // (The solo sheet is short enough to keep them with the bots.)
  const botsInStrip = !solo && isHost && here < MIN_PLAYERS && away === 0 && seatsFree > 0;
  // Someone here already had your name, so the server numbered yours ("Arjun 2"): say so rather
  // than let it look like a typo. Only a number added to the name you asked for counts, so an
  // edit still on its way to the server doesn't read as a rename.
  const youName = room.members.find((m) => m.id === room.you?.id)?.name ?? '';
  const numbered = /^(.*) \d+$/.exec(youName);
  const renamed = !!askedName && !!numbered && youName !== askedName && askedName.toLowerCase().startsWith(numbered[1]!.toLowerCase());
  const optional = c?.categories.filter((cat) => cat.optional) ?? [];
  const optionalLabel = `Include ${optional.map((cat) => cat.label).join(' & ')}`;

  const leakerRow = (
    <FormRow
      {...flashRow}
      watch={room.settings.leakerMode}
      label="Leaker mode"
      hint={
        !leakerShort
          ? 'One secret player may pretend they can’t disprove, twice. Vote them out at the end.'
          : room.settings.leakerMode
            ? `Off for now: needs ${LEAKER_MIN_PLAYERS}+ players, ${here} here. Comes on when ${leakerShort} more join${leakerShort > 1 ? '' : 's'}.`
            : `Needs ${LEAKER_MIN_PLAYERS}+ players. One secret player may lie twice.`
      }
    >
      <TickBox
        label="Leaker mode"
        checked={room.settings.leakerMode}
        disabled={!isHost}
        held={leakerShort ? `Off till ${LEAKER_MIN_PLAYERS}` : undefined}
        heldWhy={`Off for now: needs ${LEAKER_MIN_PLAYERS} or more players.`}
        onChange={(v) => update({ leakerMode: v })}
      />
    </FormRow>
  );

  return (
    <main className="desk flex min-h-dvh w-full flex-col overflow-x-clip">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-4 pb-8 sm:max-w-2xl lg:max-w-5xl">
        <nav aria-label="Room" className="flex flex-wrap items-center justify-between gap-2">
          {/* Too long to sit beside the three buttons on a 360px phone (cut off, then squeezed under
              Chat): the buttons drop to their own line instead. */}
          <span className="font-mono text-xs leading-snug tracking-widest whitespace-nowrap text-muted uppercase">
            {solo ? 'You vs the bots' : `Room ${room.code}`} · briefing
          </span>
          <span className="ml-auto flex shrink-0 gap-2">
            <ChatButton code={room.code} meId={room.you?.id} send={send} className="btn-ghost px-3 text-xs" label="Chat" />
            <button className="btn-ghost px-3 text-xs" onClick={onEditProfile}>
              Edit me
            </button>
            <HowToPlayButton className="btn-ghost px-3 text-xs" label="Full manual" groups={c ? activeCategories(c, room.settings).map((k) => k.label) : undefined} />
          </span>
        </nav>
        <ReactionAnnouncer players={room.members} meId={room.you?.id} />
        {renamed && (
          <p role="status" className="-mt-4 font-mono text-xs text-warn">
            Someone here is already {askedName}, so you’re <span className="text-ink">{youName}</span> in this room. Edit me to pick another name.
          </p>
        )}

        {/* Still short on people: the invite slip sits on top. Once the crew is here it moves
            down below the folder, out of the way but still there for latecomers. Both are keyed
            items of one list, so React moves the slip rather than building a new one (no room
            code typed out again), and each glides to its new place instead of jumping. */}
        {(inviteUp ? ['invite', 'folder'] : ['folder', 'invite']).map((k) =>
          k === 'invite' ? (
            <motion.div key="invite" layout={fewer ? false : 'position'} transition={{ layout: { type: 'spring', stiffness: 420, damping: 40 } }} className="flex flex-col gap-4">
              {/* Playing the bots: the slip (and the settings only a bigger table needs) wait
                  folded under here. Hidden rather than taken away, so it's the same slip if a
                  friend does come in and the lobby opens up. */}
              {solo && (
                <button type="button" className="btn-ghost self-center px-4 text-sm" aria-expanded={inviteOpen} aria-controls={foldId} onClick={() => setInviteOpen((o) => !o)}>
                  <Ink name="users" />
                  <span>Invite a friend instead</span>
                  <span aria-hidden className={`transition-transform ${inviteOpen ? 'rotate-180' : ''}`}>
                    ▾
                  </span>
                </button>
              )}
              <div id={foldId} className={solo && !inviteOpen ? 'hidden' : 'flex flex-col gap-4'}>
                {invite}
                {solo && (
                  <div className="paper px-4 py-1 sm:px-5" style={{ rotate: '-0.4deg' }}>
                    {leakerRow}
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
        /* Room above for the folder's tab, and for Alibi where he peeks over its top edge. */
        <motion.div key="folder" layout={fewer ? false : 'position'} transition={{ layout: { type: 'spring', stiffness: 420, damping: 40 } }} className="relative pt-20 xl:pt-5">
          {/* Alibi peeks over the folder's top edge, sticking notes on it. On a laptop-wide screen he
              leans out from behind its side instead, in the desk margin, so the space he'd need
              above it goes to the case settings (on a 1366x768 laptop they'd start under the fold). */}
          <div className="absolute top-0 right-3 z-0 sm:right-8 xl:top-24 xl:right-auto xl:left-[calc(100%-1.75rem)] xl:w-40">
            <LobbyAlibi need={need} isHost={isHost} />
          </div>
          <div className="folder relative z-10 grid gap-5 p-3 pt-5 sm:p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <span className="folder-tab font-mono text-[11px] tracking-widest uppercase">Case open{solo ? '' : ` · ${room.code}`}</span>

            <CaseSheet c={shown} settings={room.settings} assignedBy={isHost ? 'you' : hostName}>
              <fieldset className="mt-1 border-t border-dashed border-line pt-1">
                <legend className="sr-only">Settings</legend>
                <p aria-hidden className="pt-2 font-mono text-[11px] tracking-widest text-muted uppercase">
                  Particulars {!isHost && <span className="normal-case">· filled in by the host</span>}
                </p>
                <div className="flex flex-col divide-y divide-dashed divide-line">
                  <FormRow {...flashRow} watch={room.settings.caseId} label="Case">
                    {/* appearance-none: iOS Safari ignores min-height on a natively drawn select. text-base:
                        under 16px, iOS zooms the whole page in when the select is tapped. */}
                    <div className="relative">
                      <select
                        className="field min-h-11 w-full max-w-60 appearance-none py-1 pr-7 pl-1 font-mono text-base disabled:opacity-100"
                        aria-label="Case"
                        value={room.settings.caseId}
                        disabled={!isHost}
                        onChange={(e) => update({ caseId: e.target.value })}
                      >
                        {listCases().map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.title}
                          </option>
                        ))}
                      </select>
                      {isHost && (
                        <span aria-hidden className="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 text-muted">
                          ▾
                        </span>
                      )}
                    </div>
                  </FormRow>
                  {optional.length > 0 && (
                    <FormRow {...flashRow} watch={room.settings.includeOptional} label={optionalLabel}>
                      <TickBox label={optionalLabel} checked={room.settings.includeOptional} disabled={!isHost} onChange={(v) => update({ includeOptional: v })} />
                    </FormRow>
                  )}
                  <FormRow {...flashRow} watch={room.settings.evenDeal} label="Even deal" hint={evenDealNote(shown, { ...room.settings, evenDeal: room.settings.evenDeal ?? true }, here)}>
                    <TickBox label="Even deal" checked={room.settings.evenDeal ?? true} disabled={!isHost} onChange={(v) => update({ evenDeal: v })} />
                  </FormRow>
                  <FormRow
                    {...flashRow}
                    watch={room.settings.notebookMode}
                    label="Notebook"
                    hint={NOTEBOOK_HINTS[room.settings.notebookMode]}
                  >
                    <CircleOne
                      label="Notebook"
                      value={room.settings.notebookMode}
                      disabled={!isHost}
                      options={[
                        ['guided', 'Guided'],
                        ['rookie', 'Rookie'],
                        ['detective', 'Detective'],
                      ]}
                      onChange={(v) => update({ notebookMode: v })}
                    />
                  </FormRow>
                  <FormRow {...flashRow} watch={room.settings.tipLevel ?? 'hard'} label="Tips" hint={tipHint(room.settings.tipLevel ?? 'hard', shown)}>
                    <CircleOne
                      label="Tips"
                      value={room.settings.tipLevel ?? 'hard'}
                      disabled={!isHost}
                      options={[
                        ['easy', 'Easy'],
                        ['medium', 'Medium'],
                        ['hard', 'Hard'],
                      ]}
                      onChange={(v) => update({ tipLevel: v })}
                    />
                  </FormRow>
                  <FormRow {...flashRow} watch={room.settings.turnSeconds} label="Turn timer">
                    <CircleOne
                      label="Turn timer"
                      value={room.settings.turnSeconds}
                      disabled={!isHost}
                      options={TURN_SECONDS_OPTIONS.map((s) => [s, s ? `${s}s` : 'Off'] as const)}
                      onChange={(v) => update({ turnSeconds: v })}
                    />
                  </FormRow>
                  {!solo && leakerRow}
                </div>
              </fieldset>
            </CaseSheet>

            {solo ? (
              <SoloCrew players={players} youId={room.you?.id} botsAsked={botsAsked} seatsFree={seatsFree} onRemove={(id) => kick(id, true)} onAdd={addBot} />
            ) : (
            <section aria-labelledby="personnel" className="flex min-w-0 flex-col gap-3 px-1 pb-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="personnel" className="font-display text-xl tracking-wide uppercase">
                  Detectives{' '}
                  <motion.span
                    key={players.length}
                    className={`inline-block ${ready ? 'text-ok' : 'text-accent-text'}`}
                    initial={fewer ? false : { scale: 1.8, rotate: -12 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                  >
                    {players.length}
                  </motion.span>
                  /{MAX_PLAYERS}
                </h2>
                <Headcount filled={players.length} />
              </div>
              {/* relative: popLayout pins a leaving polaroid in place while it goes. The list
                  sits in the grid with the empty seats after it, so those line up with the photos. */}
              <div className="relative grid grid-cols-2 gap-x-3 gap-y-4 min-[480px]:grid-cols-3">
              <ul role="list" className="contents" data-testid="player-list">
                {/* A new player's photo drops onto the folder like a polaroid being put up: it
                    falls in from above at a slant, lands with a little bounce and the tape is
                    pressed down over it. A leaver's photo peels off: it swings loose from the tape,
                    drops and fades. Only real arrivals and departures move: initial={false} keeps
                    everyone already here still when the lobby first draws (or comes back after a
                    reconnect), and keys are member ids, so a fresh server view moves nothing. With
                    fewer animations they just appear and go. */}
                <AnimatePresence initial={false} mode="popLayout">
                  {players.map((m, i) => {
                    const tilt = TILTS[i % TILTS.length]!;
                    return (
                      <motion.li
                        key={m.id}
                        layout="position"
                        // Pivot near the tape, so the photo hangs and swings from where it's stuck.
                        style={{ originX: 0.5, originY: 0.05 }}
                        initial={fewer ? false : { opacity: 0, y: -56, scale: 1.1, rotate: tilt - 12 }}
                        animate={{ opacity: 1, y: 0, scale: 1, rotate: tilt }}
                        exit={fewer ? { opacity: 0, transition: { duration: 0 } } : peelOff(tilt)}
                        transition={fewer ? { duration: 0 } : { ...DROP_IN, layout: { type: 'spring', stiffness: 520, damping: 40 } }}
                        className="polaroid relative flex min-w-0 flex-col p-2 pb-1.5"
                      >
                        <motion.span
                          aria-hidden
                          className="tape absolute -top-2.5 left-1/2 h-5 w-14 -translate-x-1/2 rotate-2"
                          initial={fewer || pinnedAtStart.has(m.id) ? false : { opacity: 0, scale: 1.7 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={fewer ? { duration: 0 } : TAPE_ON}
                        />
                        <span
                          aria-hidden
                          className={`relative grid aspect-[5/4] place-items-center overflow-hidden text-5xl leading-none ${m.connected ? '' : 'opacity-50 grayscale'}`}
                          style={{ background: avatarTint(m.avatar.color), color: '#1B1612' }}
                        >
                          <AvatarGlyph emoji={m.avatar.emoji} glyph={m.avatar.glyph} weight="regular" className="size-1/2" />
                          {m.bot && <PhotoStamp text="Robot" />}
                          {!m.connected && <PhotoStamp text="Away" />}
                          {/* A quick reaction they just sent, slapped over the photo for a moment. */}
                          <ReactionNote player={m.id} fewer={fewer} />
                        </span>
                        <span className={`mt-1 flex min-w-0 items-baseline font-hand text-xl leading-tight ${m.connected ? '' : 'text-muted'}`}>
                          {/* Room on the right for the slanted pen hand: its last letter leans out past the text box, and the clipping would cut it ("Rahul" read as "Rahu"). */}
                          <span className="truncate pr-[0.2em]">{m.name}</span>
                          {m.id === room.you?.id && <span className="shrink-0 whitespace-pre text-muted"> (you)</span>}
                        </span>
                        <span className="flex min-h-5 flex-wrap items-center gap-x-2 font-mono text-[11px] text-muted">
                          {m.bot && <span title={m.bot === 'sharp' ? 'Uses full deduction' : 'Only uses cards it has seen'} className="inline-flex items-center gap-1">
                              <Ink name="robot" size={12} /> {m.bot} bot
                            </span>}
                          {m.isHost && (
                            <span className="text-accent-text" title="Host">
                              ★ host
                            </span>
                          )}
                          {!m.connected && <span className="sr-only">away</span>}
                        </span>
                        {/* Your own photo has the react button where the others' have Kick (a spectator has no photo
                            here, and the server drops their reactions anyway). */}
                        {canReact && m.id === room.you?.id && (
                          <ReactButton
                            onReact={(reaction) => send({ type: 'react', reaction })}
                            label="React"
                            className="-mx-1 -mb-1 flex min-h-11 min-w-11 items-center gap-1 self-start px-1 font-mono text-xs text-ink underline decoration-dotted underline-offset-4 hover:decoration-solid"
                          />
                        )}
                        {isHost && m.id !== room.you?.id && (
                          <button
                            className="-mx-1 -mb-1 min-h-11 min-w-11 self-start px-1 text-left font-mono text-xs text-bad underline decoration-dotted underline-offset-4 hover:decoration-solid"
                            onClick={() => kick(m.id, !!m.bot)}
                            aria-label={m.bot ? `Remove ${m.name}` : armedKick === m.id ? `Tap again to kick ${m.name}` : `Kick ${m.name}`}
                          >
                            {m.bot ? 'Remove' : armedKick === m.id ? 'Tap again to kick' : 'Kick'}
                          </button>
                        )}
                        {isHost && m.id !== room.you?.id && !m.bot && m.connected && (
                          <button
                            className="-mx-1 -mb-1 min-h-11 min-w-11 self-start px-1 text-left font-mono text-xs text-ink underline decoration-dotted underline-offset-4 hover:decoration-solid"
                            onClick={() => makeHost(m.id)}
                            aria-label={armedHost === m.id ? `Tap again to make ${m.name} the host` : `Make ${m.name} the host`}
                          >
                            {armedHost === m.id ? 'Tap again to make host' : 'Make host'}
                          </button>
                        )}
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
              {/* The seats still to fill before the game can start, drawn as empty photo corners. */}
              {Array.from({ length: Math.max(need, botsAsked) }, (_, i) => (
                <EmptySeat
                  key={`open-${i}`}
                  tilt={TILTS[(players.length + i) % TILTS.length]!}
                  label={i < botsAsked ? 'Bot on its way' : i === botsAsked ? 'Seat open' : 'And one more'}
                />
              ))}
              </div>
              {/* The bot tags go away once the table is full, and come back if a seat frees up. While
                  the table is still short they sit in the sign-off strip instead, by Start. */}
              {isHost && seatsFree > 0 && !botsInStrip && (
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center" data-testid="add-bots">
                  <span className="font-hand text-lg leading-none text-pen sm:mr-auto">short on detectives?</span>
                  <div className="grid grid-cols-2 gap-2 sm:flex">
                    <button className="btn-ghost px-3 text-xs" onClick={() => addBot('easy')}>
                      + Easy bot
                    </button>
                    <button className="btn-ghost px-3 text-xs" onClick={() => addBot('sharp')}>
                      + Sharp bot
                    </button>
                  </div>
                </div>
              )}
              {spectators.length > 0 && (
                <div className="pt-1">
                  <h3 className="font-mono text-[11px] tracking-widest text-muted uppercase">Observers</h3>
                  <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    {spectators.map((m) => (
                      <li key={m.id} className="flex items-center gap-1 font-hand text-lg leading-tight">
                        <span aria-hidden className="grid size-7 shrink-0 place-items-center" style={{ background: avatarTint(m.avatar.color), color: '#1B1612' }}>
                          <AvatarGlyph emoji={m.avatar.emoji} glyph={m.avatar.glyph} className="size-5" />
                        </span>{' '}
                        <span className={m.connected ? '' : 'text-muted'}>{m.name}</span>
                        {m.id === room.you?.id && <span className="whitespace-pre text-muted"> (you)</span>}
                        {!m.connected && <span className="font-mono text-[11px] text-muted"> away</span>}
                        {/* Someone watching can be just as unwelcome as someone seated. */}
                        {/* Your own photo has the react button where the others' have Kick (a spectator has no photo
                            here, and the server drops their reactions anyway). */}
                        {canReact && m.id === room.you?.id && (
                          <ReactButton
                            onReact={(reaction) => send({ type: 'react', reaction })}
                            label="React"
                            className="-mx-1 -mb-1 flex min-h-11 min-w-11 items-center gap-1 self-start px-1 font-mono text-xs text-ink underline decoration-dotted underline-offset-4 hover:decoration-solid"
                          />
                        )}
                        {isHost && m.id !== room.you?.id && (
                          <button
                            className="-my-2 flex h-11 min-w-11 items-center justify-center font-mono text-sm text-bad"
                            onClick={() => kick(m.id, !!m.bot)}
                            aria-label={armedKick === m.id ? `Tap again to kick ${m.name}` : `Kick ${m.name}`}
                            title="Kick"
                          >
                            {armedKick === m.id ? 'Kick?' : '✕'}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
            )}
          </div>
        </motion.div>
          ),
        )}

        {room.gamesPlayed > 0 && <Scoreboard room={room} />}

        <div className="flex flex-wrap justify-center gap-2">
          <FeedbackButton room={room.code} className="btn-ghost px-3 text-xs" />
          <SettingsButton label="Settings" />
          <LeaveButton send={send} isHost={isHost} inGame={false} nextHost={nextHostAfter(room)} />
        </div>
      </div>

      {/* The sign-off strip, held along the bottom edge so Start is always in reach. */}
      <div ref={signOff} data-chat-clears className="sticky bottom-0 z-30 mt-auto">
        <div className="paper torn px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {/* Side by side when the status gets a fair width next to Start; on a narrow phone it
            goes on its own line above a full-width Start instead of a column a word wide. */}
        <div className="mx-auto flex w-full max-w-md flex-wrap items-center gap-x-3 gap-y-2 sm:max-w-2xl lg:max-w-5xl">
          {isHost ? (
            <>
              <p role="status" className={`min-w-0 grow-[999] basis-36 font-mono text-xs leading-snug ${ready ? 'text-ok' : 'text-muted'}`}>
                {solo && ready && !away
                  ? `You vs ${bots} bot${bots > 1 ? 's' : ''} · ${room.settings.turnSeconds ? `${room.settings.turnSeconds}s a turn` : 'no timer'} · start when you’re ready`
                  : startStatus(here, away)}
              </p>
              {botsInStrip && (
                <div className="grid shrink-0 grow grid-cols-2 gap-2 sm:grow-0" data-testid="add-bots">
                  <button className="btn-ghost px-3 text-xs" onClick={() => addBot('easy')}>
                    + Easy bot
                  </button>
                  <button className="btn-ghost px-3 text-xs" onClick={() => addBot('sharp')}>
                    + Sharp bot
                  </button>
                </div>
              )}
              <div className="relative shrink-0 grow">
                <button
                  className="btn-primary min-h-12 w-full px-5 text-base"
                  disabled={!ready}
                  aria-disabled={starting || undefined}
                  aria-busy={starting || undefined}
                  onClick={start}
                >
                  {startLabel}
                </button>
                {/* Pressing Start slams a CASE OPEN stamp onto the strip. */}
                <AnimatePresence>
                  {stamped > 0 && !fewer && (
                    <motion.span
                      key={stamped}
                      aria-hidden
                      className="stamp pointer-events-none absolute -top-8 right-2 border-4 border-accent px-2 font-display text-2xl tracking-wide text-accent-text uppercase"
                      initial={{ scale: 2.4, opacity: 0, rotate: -18 }}
                      animate={{ scale: 1, opacity: 0.9, rotate: -8 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16, ease: [0.3, 1.4, 0.6, 1] }}
                    >
                      Case open
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <p className="min-w-0 flex-1 font-mono text-sm text-ink">
              {room.you?.role === 'spectator'
                ? players.length >= MAX_PLAYERS
                  ? `All ${MAX_PLAYERS} seats are taken: you're observing, and get a seat if one frees up. `
                  : 'Observing. '
                : ''}
              {/* The host's tab is closed or their phone asleep: nobody can start until they're back,
                  and if they aren't, the server hands the room to someone here after a short wait. */}
              {host && !host.connected
                ? `${hostName} (host) is away. If they’re not back soon, someone here takes over as host`
                : need > 0
                  ? `Waiting for ${need} more player${need > 1 ? 's' : ''}, then ${hostName} starts`
                  : `Waiting for ${hostName} to start`}
              <span aria-hidden className="typing-dots">
                …
              </span>
            </p>
          )}
        </div>
        </div>
      </div>
    </main>
  );
}

/** A seat nobody has taken yet: the photo corners are stuck on, the photo isn't. */
function EmptySeat({ tilt, label }: { tilt: number; label: string }) {
  return (
    <div aria-hidden className="relative flex min-w-0 flex-col p-2 pb-1.5" style={{ rotate: `${tilt / 2}deg` }}>
      <span className="grid aspect-[5/4] place-items-center border-2 border-dashed border-pen/40 font-mono text-3xl text-pen/40">?</span>
      <span className="mt-1 font-hand text-xl leading-tight text-pen">{label}</span>
      <span className="min-h-5 font-mono text-[11px] text-pen">
        waiting
        <span className="typing-dots">…</span>
      </span>
    </div>
  );
}

/** A rubber stamp inked across a polaroid's photo, on a solid ground so its red reads on any backdrop. */
function PhotoStamp({ text }: { text: string }) {
  return (
    <span className="stamp absolute right-1 bottom-2 border-2 border-accent bg-panel px-1 font-display text-sm leading-tight tracking-wider text-accent-text uppercase" style={{ rotate: '-12deg' }}>
      {text}
    </span>
  );
}

/** Six printed boxes, one per seat, ticked in pen as detectives arrive; a mark at the minimum. */
function Headcount({ filled }: { filled: number }) {
  return (
    <span aria-hidden className="flex shrink-0 items-center gap-1">
      {Array.from({ length: MAX_PLAYERS }, (_, i) => (
        <span key={i} className="flex items-center gap-1">
          {i === MIN_PLAYERS && <span className="h-5 w-px bg-accent" title={`${MIN_PLAYERS} min`} />}
          <span className="relative grid size-4 place-items-center border border-ink/60 bg-panel font-hand text-base leading-none text-pen">
            {i < filled ? '✓' : ''}
          </span>
        </span>
      ))}
    </span>
  );
}
