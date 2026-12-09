'use client';

import { findCase, LEAKER_MIN_PLAYERS, listCases, MAX_PLAYERS, MIN_PLAYERS, TURN_SECONDS_OPTIONS, type Settings } from '@wasnt-me/engine';
import type { ClientMessage, RoomView } from '@wasnt-me/server/protocol';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { FeedbackButton } from './Feedback';
import { HowToPlayButton } from './HowToPlay';
import { Boot, BootFlicker, BootScan, BotLabel, JoinGlow, useArrivals } from './lobby/BotBoot';
import { ChangeFlash, useChangeFlash } from './lobby/ChangeFlash';
import { LonelyHint, useLonelyNudge, Wiggle } from './lobby/InviteNudge';
import { LobbyAlibi } from './lobby/LobbyAlibi';
import { SeatMeter } from './lobby/SeatMeter';
import { TypingDots } from './lobby/TypingDots';
import { WaveHello } from './lobby/WaveHello';
import { SplitFlapCode } from './lobby/SplitFlapCode';
import { StartGlow, StartShine } from './lobby/StartFx';
import { Scoreboard } from './Scoreboard';
import { FewerAnimationsButton } from './settings/FewerAnimationsButton';
import { AvatarBadge } from './ui';

export function Lobby({ room, send, onEditProfile }: { room: RoomView; send: (m: ClientMessage) => void; onEditProfile: () => void }) {
  const isHost = !!room.you?.isHost;
  const players = room.members.filter((m) => m.role === 'player');
  const spectators = room.members.filter((m) => m.role === 'spectator');
  const host = room.members.find((m) => m.isHost);
  const c = findCase(room.settings.caseId);
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [copies, setCopies] = useState(0);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setLink(`${window.location.origin}/${room.code}`);
    setCanShare(typeof navigator.share === 'function');
  }, [room.code]);

  const inviteText = `Someone took down prod. Help me find out who: join my "Wasn't Me" room ${room.code} → ${link}`;
  const update = (s: Partial<Settings>) => send({ type: 'updateSettings', settings: s });
  const need = Math.max(0, MIN_PLAYERS - players.length);
  const ready = players.length >= MIN_PLAYERS && players.length <= MAX_PLAYERS;
  const startLabel = need > 0 ? `Need ${need} more player${need > 1 ? 's' : ''}` : room.gamesPlayed > 0 ? '🔁 Start rematch' : '🚨 Start the investigation';
  const alone = room.members.length === 1;
  const nudge = useLonelyNudge(alone);
  const isArrival = useArrivals(room.members.map((m) => m.id));
  const codeLabel = useId();
  const codePanel = useRef<HTMLElement>(null);

  // Coming in from the profile form or a rematch, the button you pressed is gone and focus
  // has fallen back to the page. Pick it up at the room code, without scrolling anywhere.
  useEffect(() => {
    const a = document.activeElement;
    if (!a || a === document.body) codePanel.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pt-6 pb-28">
      <section ref={codePanel} tabIndex={-1} aria-labelledby={codeLabel} className="panel p-4 text-center">
        <p id={codeLabel} className="panel-title">
          Room code
        </p>
        <SplitFlapCode code={room.code} bump={copies} className="mt-2 font-mono text-5xl font-black whitespace-nowrap text-accent min-[360px]:text-6xl" data-testid="room-code" />
        {/* Alone for a while? The invite buttons give one little wiggle to point the way.
            min-w-0 all the way down keeps each button inside its third of the row. */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Wiggle on={nudge} index={0}>
            <button
              className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                  setCopies((n) => n + 1);
                  window.setTimeout(() => setCopied(false), 1500);
                } catch {
                  setCopied(false);
                }
              }}
            >
              <motion.span
                key={copied ? 'copied' : 'copy'}
                initial={copied ? { scale: 0.6, opacity: 0 } : false}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 600, damping: 18 }}
              >
                {copied ? '✅ Copied' : '🔗 Copy'}
              </motion.span>
            </button>
          </Wiggle>
          <Wiggle on={nudge} index={1}>
            <button
              className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
              disabled={!canShare}
              onClick={() => navigator.share?.({ title: "Wasn't Me", text: inviteText, url: link }).catch(() => undefined)}
            >
              📤 Share
            </button>
          </Wiggle>
          <Wiggle on={nudge} index={2}>
            <a
              className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
              href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {/* On narrow phones the emoji is for screen readers only, so the label fits its third. */}
              <span>
                <span className="sr-only sm:not-sr-only">💬 </span>WhatsApp
              </span>
            </a>
          </Wiggle>
        </div>
        <LonelyHint show={nudge && alone} />
      </section>

      {/* Picking a different case flips the file over to the new one. */}
      <AnimatePresence mode="wait" initial={false}>
        {c && (
          <motion.section
            key={c.id}
            className="panel p-4"
            style={{ transformPerspective: 900 }}
            initial={{ rotateY: -90, opacity: 0.4 }}
            animate={{ rotateY: 0, opacity: 1, transition: { duration: 0.22, ease: 'easeOut' } }}
            exit={{ rotateY: 90, opacity: 0.4, transition: { duration: 0.16, ease: 'easeIn' } }}
          >
            <p className="panel-title">Case file</p>
            <h2 className="mt-1 text-lg font-bold">{c.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">{c.story}</p>
            <HowToPlayButton className="btn-ghost mt-3 w-full text-sm" label="📖 New here? How to play" />
          </motion.section>
        )}
      </AnimatePresence>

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
        <ul className="flex flex-col gap-2" data-testid="player-list">
          {/* New players drop in from above and land with a squash, leavers spin away, and the rest slide to close the gap. */}
          <AnimatePresence initial={false}>
            {players.map((m) => (
              <motion.li
                key={m.id}
                layout="position"
                variants={ROW}
                initial="drop"
                animate="land"
                exit="gone"
                className="relative flex min-h-12 origin-bottom items-center gap-3 rounded-lg bg-panel-2 px-3 py-2"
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
                        <span className="truncate font-medium">
                          {m.name}
                          {m.id === room.you?.id && <span className="text-muted"> (you)</span>}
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
                  <button
                    className="btn-danger px-3 text-xs"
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
              <div className="flex flex-wrap items-center gap-2 pt-3 pb-1" data-testid="add-bots">
                <span className="text-xs text-muted">Short on detectives?</span>
                <button className="btn-ghost px-3 text-xs" onClick={() => send({ type: 'addBot', level: 'easy' })}>
                  + 🤖 Easy bot
                </button>
                <button className="btn-ghost px-3 text-xs" onClick={() => send({ type: 'addBot', level: 'sharp' })}>
                  + 🤖 Sharp bot
                </button>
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
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Alibi hangs about, hopping and chatting, unless he's already up in the invite panel. */}
        {!(nudge && alone) && <LobbyAlibi need={need} isHost={isHost} />}
      </section>

      <section className="panel p-4">
        <h2 className="panel-title mb-3">Settings {!isHost && <span className="normal-case">· host only</span>}</h2>
        <div className="flex flex-col gap-4">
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

      {room.gamesPlayed > 0 && <Scoreboard room={room} />}

      <div className="flex flex-wrap justify-center gap-2">
        <FeedbackButton room={room.code} className="btn-ghost px-3 text-xs" label="💬 Send feedback" />
        <FewerAnimationsButton />
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto max-w-2xl">
          {isHost ? (
            // A big springy pop the moment enough players are in, then a glow that keeps breathing
            // behind it. The wrapper moves only once, so the button keeps its own press-down transform.
            <motion.div
              className="relative isolate"
              initial={false}
              animate={ready ? { scale: [1, 1.14, 0.94, 1.05, 1], rotate: [0, -2, 1.5, 0, 0] } : { scale: 1, rotate: 0 }}
              transition={{ duration: 0.6, times: [0, 0.3, 0.55, 0.8, 1], ease: 'easeOut' }}
            >
              <StartGlow on={ready} />
              <button className="btn-primary relative w-full overflow-hidden text-base" disabled={!ready} onClick={() => send({ type: 'start' })}>
                <StartShine on={ready} />
                {/* The label bounces up to its new wording as the count changes. */}
                <motion.span
                  key={startLabel}
                  className="relative inline-block"
                  initial={{ y: 22, scale: 0.6, opacity: 0 }}
                  animate={{ y: 0, scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 480, damping: 12, opacity: { duration: 0.12 } }}
                >
                  {startLabel}
                </motion.span>
              </button>
            </motion.div>
          ) : (
            <p className="py-3 text-center font-mono text-sm text-muted">
              {room.you?.role === 'spectator' ? '👀 Spectating. ' : ''}Waiting for {host?.name ?? 'the host'} to start
              <TypingDots />
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

/**
 * A player's row: drops from above, hits the floor with a squash, bounces once and settles.
 * Keyframes run only for rows that arrive while you watch (the list skips its first render).
 */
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
    <div className="relative isolate flex flex-wrap items-center justify-between gap-2">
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
  return (
    <div role="radiogroup" aria-label={label} className="flex overflow-hidden rounded-lg border border-line bg-panel-2">
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          role="radio"
          aria-checked={v === value}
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
