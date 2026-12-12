'use client';

import { findCase, LEAKER_MIN_PLAYERS, listCases, MAX_PLAYERS, MIN_PLAYERS, TURN_SECONDS_OPTIONS, type Settings } from '@wasnt-me/engine';
import type { ClientMessage, RoomView } from '@wasnt-me/server/protocol';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { useCallback, useId, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { FeedbackButton } from './Feedback';
import { Boot, BootFlicker, BootScan, BotLabel, JoinGlow, useArrivals } from './lobby/BotBoot';
import { ChangeFlash, useChangeFlash } from './lobby/ChangeFlash';
import { InvitePanel } from './lobby/InvitePanel';
import { useLonelyNudge } from './lobby/InviteNudge';
import { LobbyAlibi } from './lobby/LobbyAlibi';
import { SeatMeter } from './lobby/SeatMeter';
import { WaveHello } from './lobby/WaveHello';
import { LobbyHero, startStatus } from './lobby/LobbyHero';
import { StartPill } from './lobby/StartPill';
import { useOutOfView } from './lobby/useOutOfView';
import { useSoloBots } from './lobby/useSoloBots';
import { Scoreboard } from './Scoreboard';
import { FewerAnimationsButton } from './settings/FewerAnimationsButton';
import { LeaveButton, nextHostAfter } from './LeaveButton';
import { AvatarBadge } from './ui';

export function Lobby({ room, send, onEditProfile }: { room: RoomView; send: (m: ClientMessage) => boolean | void; onEditProfile: () => void }) {
  const isHost = !!room.you?.isHost;
  const players = room.members.filter((m) => m.role === 'player');
  const spectators = room.members.filter((m) => m.role === 'spectator');
  const host = room.members.find((m) => m.isHost);
  const c = findCase(room.settings.caseId);
  const update = (s: Partial<Settings>) => send({ type: 'updateSettings', settings: s });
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
  const startLabel =
    need > 0
      ? `Need ${need} more player${need > 1 ? 's' : ''}${away > 0 ? ' here' : ''}`
      : room.gamesPlayed > 0
        ? '🔁 Start rematch'
        : '🚨 Start the investigation';
  const alone = room.members.length === 1;
  const nudge = useLonelyNudge(alone);
  const isArrival = useArrivals(room.members.map((m) => m.id));
  const fewer = useFewerAnimations();
  const humans = room.members.filter((m) => !m.bot).length;
  const inviteUp = humans < 3;
  const shown = c ?? listCases()[0]!;
  // One start per tap burst: a second tap before the game screen arrives would get "Only in
  // the lobby." back from the server.
  const startedAt = useRef(0);
  const start = () => {
    if (Date.now() - startedAt.current < 1200) return;
    if (send({ type: 'start' }) !== false) startedAt.current = Date.now();
  };
  // When the big Start button scrolls away (the host is down in the settings), a floating
  // pill offers Start right where they are.
  const [startRef, startOut] = useOutOfView<HTMLDivElement>();
  // Came in through "Play vs bots": two sharp bots join so you can start right away.
  const soloBots = useSoloBots(room, send);
  // The room code takes focus once per visit here (arriving, back from a game or the profile
  // form), not each time the invite panel remounts in its new spot.
  const focusClaimed = useRef(false);
  const claimFocus = useCallback(() => !focusClaimed.current && (focusClaimed.current = true), []);
  const invite = <InvitePanel code={room.code} nudge={nudge} alone={alone} claimFocus={claimFocus} />;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pt-6 pb-28 md:max-w-3xl">
      <LobbyHero
        c={shown}
        settings={room.settings}
        isHost={isHost}
        hostName={host?.name ?? 'the host'}
        spectating={room.you?.role === 'spectator'}
        players={here}
        away={away}
        ready={ready}
        startLabel={startLabel}
        onStart={start}
        startRef={startRef}
      >
        {soloBots && room.members.some((m) => m.bot) && (
          <motion.p
            role="status"
            className="text-center text-xs font-semibold text-ok"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            🤖 Bots added: start whenever you’re ready
          </motion.p>
        )}
      </LobbyHero>

      {/* Still short on people: the invite sits right under the hero. Once the crew is here it
          moves down below the settings, out of the way but still there for latecomers. */}
      {inviteUp && invite}

      <section className="panel p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="panel-title">
            Players{' '}
            {/* The count ticks up (or down) with a big springy pop as people come and go. */}
            <motion.span
              key={players.length}
              className={`inline-block ${ready ? 'text-ok' : ''}`}
              initial={{ scale: 2.4, y: -8, rotate: -20 }}
              animate={{ scale: 1, y: 0, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 10 }}
            >
              {players.length}
            </motion.span>
            /{MAX_PLAYERS}
          </h2>
          <button className="btn-ghost px-3 text-xs" onClick={onEditProfile}>
            ✏️ Edit me
          </button>
        </div>
        <SeatMeter seats={MAX_PLAYERS} min={MIN_PLAYERS} leakerMin={room.settings.leakerMode ? LEAKER_MIN_PLAYERS : undefined} players={players} />
        {/* relative: popLayout pins a leaving row in place here while it spins away. */}
        <ul className="relative flex flex-col gap-2" data-testid="player-list">
          {/* New players drop in from above and land with a squash, leavers spin away, and the rest
              slide to close the gap. popLayout lifts a leaver out of the flow at once, so the others
              start moving while it's still twirling. With fewer animations, rows just appear and go. */}
          <AnimatePresence initial={false} mode="popLayout">
            {players.map((m) => (
              <motion.li
                key={m.id}
                layout="position"
                variants={ROW}
                initial={fewer ? false : 'drop'}
                animate="land"
                exit={fewer ? SNAP_OUT : 'gone'}
                transition={{ layout: fewer ? { duration: 0 } : ROW_SLIDE }}
                className={`relative flex min-h-12 origin-bottom items-center gap-3 rounded-lg px-3 py-2 ${
                  m.connected ? 'bg-panel-2' : 'border border-dashed border-line bg-panel-2/40'
                }`}
              >
                {/* A bot added just now boots up: scanline, flickering eyes, "booting…", then its level. */}
                <Boot boot={!!m.bot && isArrival(m.id)}>
                  {(booting) => (
                    <>
                      {booting && <BootScan />}
                      {!m.bot && m.id !== room.you?.id && isArrival(m.id) && <JoinGlow />}
                      <BootFlicker booting={booting}>
                        <AvatarBadge avatar={m.avatar} dim={!m.connected} />
                      </BootFlicker>
                      <span className="flex min-w-0 flex-1 flex-col">
                        {/* Someone away fades back, so the row reads as an empty-ish seat at a glance. */}
                        {/* Only the name gets cut short, so a long one never hides "(you)". */}
                        <span className={`flex min-w-0 font-medium ${m.connected ? '' : 'text-muted'}`}>
                          <span className="truncate">{m.name}</span>
                          {m.id === room.you?.id && <span className="shrink-0 whitespace-pre text-muted"> (you)</span>}
                        </span>
                        {m.bot && (
                          <BotLabel booting={booting} title={m.bot === 'sharp' ? 'Uses full deduction' : 'Only uses cards it has seen'}>
                            🤖 {m.bot} bot
                          </BotLabel>
                        )}
                      </span>
                      {/* Someone who just walked in waves hello. */}
                      <WaveHello show={!m.bot && isArrival(m.id)} />
                    </>
                  )}
                </Boot>
                <AnimatePresence initial={false}>
                  {m.isHost && (
                    <motion.span key="host" {...chipPop} className="chip border-warn/50 text-warn" title="Host">
                      👑 host
                    </motion.span>
                  )}
                  {!m.connected && (
                    <motion.span key="away" {...chipPop} className="chip border-line text-muted">
                      📵 away
                    </motion.span>
                  )}
                </AnimatePresence>
                {isHost && m.id !== room.you?.id && (
                  // Quiet until you point at it: a red outline button on every row drowned out Start.
                  <button
                    className="btn min-w-0 shrink-0 border border-line/70 px-3 text-xs font-semibold text-bad/90 hover:border-bad/60 hover:bg-bad/10"
                    onClick={() => send({ type: 'kick', playerId: m.id })}
                    aria-label={`${m.bot ? 'Remove' : 'Kick'} ${m.name}`}
                  >
                    {m.bot ? 'Remove' : 'Kick'}
                  </button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {/* The bot buttons fold away once the table is full, and unfold if a seat frees up. */}
        <AnimatePresence initial={false}>
          {isHost && players.length < MAX_PLAYERS && (
            <motion.div
              key="add-bots"
              className="overflow-hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0, pointerEvents: 'none' }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {/* The question on its own line, then two equal buttons, so nothing wraps on a phone. */}
              <div className="flex flex-col gap-2 pt-3 pb-1 sm:flex-row sm:items-center" data-testid="add-bots">
                <span className="text-xs text-muted sm:mr-auto">Short on detectives?</span>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <button className="btn-ghost px-3 text-xs" onClick={() => send({ type: 'addBot', level: 'easy' })}>
                    + 🤖 Easy bot
                  </button>
                  <button className="btn-ghost px-3 text-xs" onClick={() => send({ type: 'addBot', level: 'sharp' })}>
                    + 🤖 Sharp bot
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence initial={false}>
          {spectators.length > 0 && (
            <motion.div
              key="spectators"
              className="overflow-hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              <h3 className="panel-title mt-4 mb-2">Spectators</h3>
              <ul className="flex flex-wrap gap-2">
                {/* Watchers pop in as chips and pop out when they go. */}
                <AnimatePresence initial={false}>
                  {spectators.map((m) => (
                    <motion.li key={m.id} layout="position" {...chipPop} className="chip border-line text-muted">
                      {m.avatar.emoji} {m.name}
                      {/* Someone watching can be just as unwelcome as someone seated. */}
                      {isHost && m.id !== room.you?.id && (
                        <button
                          className="-my-1 -mr-1.5 flex size-7 items-center justify-center rounded text-bad/90 hover:bg-bad/10"
                          onClick={() => send({ type: 'kick', playerId: m.id })}
                          aria-label={`Kick ${m.name}`}
                          title="Kick"
                        >
                          ✕
                        </button>
                      )}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Alibi hangs about, hopping and chatting, unless he's already up in the invite panel
            or, for everyone but the host, already waiting in the hero. */}
        {isHost && !(nudge && alone) && <LobbyAlibi need={need} isHost={isHost} />}
      </section>

      <section className="panel p-4">
        <h2 className="panel-title mb-3">Settings {!isHost && <span className="normal-case">· host only</span>}</h2>
        {/* Thin rules between settings, and every control lines up on the right, even when it
            drops under a long hint. */}
        <div className="flex flex-col divide-y divide-line/60">
          <Setting flash={!isHost} watch={room.settings.caseId} label="Case">
            {/* appearance-none: iOS Safari ignores min-height on a natively drawn select. */}
            <div className="relative">
              <select
                className="min-h-11 w-full appearance-none rounded-lg border border-line bg-panel-2 py-2 pr-9 pl-3"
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
              <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted">
                ▾
              </span>
            </div>
          </Setting>
          {c?.categories.some((cat) => cat.optional) && (
            <Setting flash={!isHost} watch={room.settings.includeOptional} label={`Include ${c.categories.filter((cat) => cat.optional).map((cat) => cat.label).join(' & ')}`}>
              <Toggle
                label={`Include ${c.categories.filter((cat) => cat.optional).map((cat) => cat.label).join(' & ')}`}
                checked={room.settings.includeOptional}
                disabled={!isHost}
                onChange={(v) => update({ includeOptional: v })}
              />
            </Setting>
          )}
          <Setting flash={!isHost} watch={room.settings.notebookMode} label="Notebook" hint={room.settings.notebookMode === 'rookie' ? 'Auto-marks your hand, face-up cards and cards shown to you.' : 'Auto-marks only your own hand.'}>
            <Segmented
              label="Notebook"
              value={room.settings.notebookMode}
              disabled={!isHost}
              options={[
                ['rookie', 'Rookie'],
                ['detective', 'Detective'],
              ]}
              onChange={(v) => update({ notebookMode: v })}
            />
          </Setting>
          <Setting flash={!isHost} watch={room.settings.turnSeconds} label="Turn timer">
            <Segmented
              label="Turn timer"
              value={room.settings.turnSeconds}
              disabled={!isHost}
              options={TURN_SECONDS_OPTIONS.map((s) => [s, s ? `${s}s` : 'Off'] as const)}
              onChange={(v) => update({ turnSeconds: v })}
            />
          </Setting>
          <Setting flash={!isHost} watch={room.settings.leakerMode}
            label="Leaker mode"
            hint={
              players.length < LEAKER_MIN_PLAYERS
                ? `Needs ${LEAKER_MIN_PLAYERS}+ players. One secret player may lie twice.`
                : 'One secret player may pretend they can’t disprove, twice. Vote them out at the end.'
            }
          >
            <Toggle label="Leaker mode" checked={room.settings.leakerMode} disabled={!isHost} onChange={(v) => update({ leakerMode: v })} />
          </Setting>
        </div>
      </section>

      {!inviteUp && invite}

      {room.gamesPlayed > 0 && <Scoreboard room={room} />}

      <div className="flex flex-wrap justify-center gap-2">
        <FeedbackButton room={room.code} className="btn-ghost px-3 text-xs" label="💬 Send feedback" />
        <FewerAnimationsButton />
        <LeaveButton send={send} isHost={isHost} inGame={false} nextHost={nextHostAfter(room)} />
      </div>

      {isHost && <StartPill show={startOut} c={shown} ready={ready} status={startStatus(here, away)} onStart={start} />}
    </main>
  );
}

/**
 * A player's row: drops from above, hits the floor with a squash, bounces once and settles.
 * Keyframes run only for rows that arrive while you watch (the list skips its first render).
 */
/** How the other rows glide up or down when someone joins or leaves. */
const ROW_SLIDE = { type: 'spring', stiffness: 520, damping: 40 } as const;
/** A leaving row with fewer animations: gone at once. */
const SNAP_OUT = { opacity: 0, transition: { duration: 0 } };

const ROW: Variants = {
  drop: { opacity: 0, y: -56, scaleX: 0.8, scaleY: 1.25 },
  land: {
    opacity: [0, 1, 1, 1, 1],
    y: [-56, 0, -12, 0, 0],
    scaleX: [0.8, 1.12, 0.96, 1.03, 1],
    scaleY: [1.25, 0.78, 1.06, 0.98, 1],
    transition: { duration: 0.7, times: [0, 0.38, 0.6, 0.82, 1], ease: 'easeOut' },
  },
  // Leaving: a little puff up, then it spins away to nothing. Centred, so it twirls on the spot.
  gone: {
    opacity: [1, 1, 0],
    scale: [1, 1.08, 0],
    rotate: [0, -8, 200],
    originY: 0.5,
    transition: { duration: 0.42, times: [0, 0.25, 1], ease: 'easeIn' },
  },
};

/** A status chip that pops in when it appears and fades away when it goes. */
const chipPop = {
  initial: { opacity: 0, scale: 0, rotate: -25 },
  animate: { opacity: 1, scale: 1, rotate: 0 },
  exit: { opacity: 0, scale: 0, rotate: 20 },
  transition: { type: 'spring', stiffness: 560, damping: 12 },
} as const;

function Setting({
  label,
  hint,
  watch,
  flash = false,
  children,
}: {
  label: string;
  hint?: string;
  /** The value this row controls; when it changes and `flash` is set, the row lights up. */
  watch?: unknown;
  flash?: boolean;
  children: React.ReactNode;
}) {
  const changed = useChangeFlash(watch, flash);
  return (
    <div className="relative isolate flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0 [&>*:last-child]:ml-auto">
      <ChangeFlash n={changed} />
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        {/* When the hint's wording changes (Rookie to Detective, Leaker unlocking), the new one fades in. */}
        {hint && (
          <motion.div
            key={hint}
            className="text-xs text-muted"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            {hint}
          </motion.div>
        )}
      </div>
      {children}
    </div>
  );
}

function Toggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`btn min-w-20 border font-mono text-xs ${checked ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-panel-2 text-muted'}`}
    >
      {/* A little track whose knob springs across when the switch flips. */}
      <span aria-hidden className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent/40' : 'bg-line'}`}>
        <motion.span
          className={`absolute top-0.5 left-0.5 size-3 rounded-full ${checked ? 'bg-accent' : 'bg-muted'}`}
          initial={false}
          animate={{ x: checked ? 12 : 0 }}
          // Loose enough that the knob overshoots the end of the track and springs back.
          transition={{ type: 'spring', stiffness: 600, damping: 13 }}
        />
      </span>
      <motion.span
        key={checked ? 'on' : 'off'}
        aria-hidden
        className="inline-block"
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 600, damping: 11, opacity: { duration: 0.1 } }}
      >
        {checked ? 'ON' : 'OFF'}
      </motion.span>
    </button>
  );
}

function Segmented<T extends string | number>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  disabled?: boolean;
  onChange: (v: T) => void;
}) {
  const group = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  // One Tab stop for the whole group (the picked option); arrows, Home and End move and pick,
  // like a native radio group.
  const current = Math.max(
    0,
    options.findIndex(([v]) => v === value),
  );
  const onKeyDown = (e: React.KeyboardEvent) => {
    const n = options.length;
    // Step from the focused option: the server's answer to the last press may not be back yet.
    const focused = buttons.current.findIndex((b) => b === document.activeElement);
    const from = focused >= 0 ? focused : current;
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? (from + 1) % n
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? (from - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null;
    if (next === null || disabled) return;
    e.preventDefault();
    buttons.current[next]?.focus();
    if (next !== from) onChange(options[next]![0]);
  };
  return (
    <div role="radiogroup" aria-label={label} className="flex overflow-hidden rounded-lg border border-line bg-panel-2" onKeyDown={onKeyDown}>
      {options.map(([v, label], i) => (
        <button
          key={String(v)}
          ref={(el) => {
            buttons.current[i] = el;
          }}
          role="radio"
          aria-checked={v === value}
          tabIndex={i === current ? 0 : -1}
          disabled={disabled}
          onClick={() => onChange(v)}
          className={`relative min-h-11 min-w-12 px-3 font-mono text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
            v === value ? 'text-accent-ink' : 'text-muted'
          } ${disabled && v !== value ? 'opacity-50' : ''}`}
        >
          {/* The highlight slides from the old choice to the new one. */}
          {v === value && (
            <motion.span
              layoutId={`seg-${group}`}
              transition={{ type: 'spring', stiffness: 520, damping: 18 }}
              className="absolute inset-0 bg-accent"
              aria-hidden
            />
          )}
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  );
}
