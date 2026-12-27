import type { GameEvent, LogEntry, PlayerView } from '@wasnt-me/engine';
import type { RoomView } from '@wasnt-me/server/protocol';
import { AnimatePresence, motion, useAnimate } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Baton } from './turn/Baton';
import { CountdownRing } from './turn/CountdownRing';
import { MyTurnPulse } from './turn/MyTurnPulse';
import { Pop, useSettled } from './turn/Pop';
import { SkipTag } from './turn/SkipTag';
import { ThinkingDots, useQuietFor } from './turn/ThinkingDots';
import { WaitingGlow } from './turn/WaitingGlow';
import { WaveOut } from './turn/WaveOut';
import { useBatonHolder } from './turn/useBatonHolder';
import { useKeepInView } from './turn/useKeepInView';
import { useSkips } from './turn/useSkips';
import { useFewerAnimations } from '@/lib/motionPref';
import { AvatarBadge } from './ui';
import { avatarTint } from './avatar/AvatarGlyph';
import { Ink } from './icons/Ink';
import { InterrogationLamp, LampOff, useInterrogationLamp } from './strip/InterrogationLamp';
import { useStripMotion } from './strip/slide';
import { CardSlide } from './strip/CardSlide';
import { type Handover, handoverAt } from './strip/handover';
import { ReactionNote } from './reactions/ReactionNote';

export function PlayersStrip({
  game,
  room,
  clockOffset = 0,
}: {
  game: PlayerView;
  room: RoomView;
  /** Server minus local clock (from useRoom), so the turn ring lines up with the top bar's timer. */
  clockOffset?: number;
}) {
  const meId = game.me?.id;
  const fewer = useFewerAnimations();
  const connected = new Map(room.members.map((m) => [m.id, m.connected]));
  const over = game.phase === 'GAME_OVER';
  const list = useRef<HTMLUListElement>(null);
  // The turn clock pauses (deadline null) while someone else is picking a card to show.
  const turnClock = !over && game.settings.turnSeconds > 0 && game.turn.deadline !== null ? game.turn.deadline : null;
  // Only celebrate turns that start while you're watching, not the one you reload into.
  // The opening turn counts too while the table is brand new (nothing logged past the deal).
  const firstTurn = useRef(game.turn.number === 1 && game.log.length <= 2 ? 0 : game.turn.number);
  const freshTurn = game.turn.number !== firstTurn.current;
  const skips = useSkips(game.log);
  const acted = useActed(game.log);
  // Theories each player has filed: public, everyone saw them in the log.
  const theories = useMemo(() => {
    const n: Record<string, number> = {};
    for (const l of game.log) if (l.event.type === 'theory') n[l.event.player] = (n[l.event.player] ?? 0) + 1;
    return n;
  }, [game.log]);
  // Players who'd look alike (two bots both get the robot): each gets a short tag on the mugshot.
  const tags = useMemo(() => twinTags(game.players), [game.players]);
  const settled = useSettled();
  // Someone else's turn and nothing has happened for a few seconds: they're thinking.
  const newestSeq = game.log.length ? game.log[game.log.length - 1]!.seq : 0;
  const deciding = game.phase === 'TURN' || game.phase === 'POST_THEORY';
  const quiet = useQuietFor(`${game.turn.playerId}:${game.phase}:${newestSeq}`, 4000);
  const thinking = deciding && quiet && game.turn.playerId !== meId;
  // Wave goodbye only to people who leave while you're watching.
  const leftAtMount = useRef(new Set(game.players.filter((p) => p.left).map((p) => p.id)));
  // Usually the active chip; for a moment after skips, each skipped chip on the way there.
  const baton = useBatonHolder(over ? null : game.turn.playerId, game.log);
  // The interrogation lamp hangs over whoever is being asked to show a card (swinging over anyone
  // who passed on the way), and clicks off over whoever showed one.
  const lamp = useInterrogationLamp(game.log, over ? null : (game.pending?.disprover ?? null), fewer);
  // As the lamp clicks off over whoever showed a card, a face-down card slides along to whoever asked.
  const slide = useCardHandover(lamp.off?.flash ? handoverAt(game.log, lamp.off.seq) : null);
  const stage = useRef<HTMLDivElement>(null);
  // On a phone only a few chips fit; follow the turn so whoever holds it is on screen. While a
  // theory is out, follow the lamp instead (keeping the theorist in view too when both fit), so
  // you can see who's being asked.
  useKeepInView(list, lamp.holder ? ASKED_THEN_TURN : TURN, over ? null : `${game.turn.playerId}:${lamp.holder ?? ''}`);
  const scrolls = useScrollsSideways(list);
  // Everything that can change a chip's size or which chip holds the turn, the baton or the lamp.
  // The strip is measured (and anything that moved slides) only when this changes; most game
  // updates (log lines, clock ticks, notes) change none of it, so they don't pay for a measure.
  const stripLayout = game.players
    .map((p) =>
      [
        p.id,
        p.name,
        p.wrongAccusations,
        p.id === game.turn.playerId && !over,
        game.pending?.disprover === p.id,
        game.pending?.disprover === p.id && p.id === meId && (game.pending?.validCards?.length === 0 || game.pending?.lied),
        p.handCount,
        p.pipTurns,
        p.lockedOut,
        p.logsUsed,
        theories[p.id] ?? 0,
        p.left,
        connected.get(p.id) ?? false,
      ].join(','),
    )
    .join('|');
  useStripMotion(list, `${stripLayout}|${baton.holder}|${lamp.holder}`, fewer);
  // The baton keeps its element between renders, so only a new holder (or hop) re-renders it.
  const batonEl = useMemo(() => <Baton hop={baton.hopping} />, [baton.hopping]);
  return (
    <div ref={stage} className="relative">
      {!fewer && slide.now && <CardSlide key={slide.now.seq} stage={stage} list={list} from={slide.now.from} to={slide.now.to} onDone={slide.done} />}
      {/* When the chips run off the edge (a phone, a full table), the strip takes keyboard focus
          so the arrow keys can scroll it: Safari never focuses a scroller by itself. When they all
          fit it's no stop at all. Its ring is drawn inside, as the strip runs edge to edge.
          It only scrolls sideways: the turn light and the baton poke a few px past its bottom
          (more on a short screen), which would otherwise let it jiggle up and down under a thumb. */}
      <ul
        ref={list}
        tabIndex={scrolls ? 0 : undefined}
        className="relative flex gap-3 overflow-x-auto overflow-y-hidden pl-[max(0.75rem,env(safe-area-inset-left))] pr-3 pt-3 pb-2 -outline-offset-4! short:pt-1.5 short:pb-1 lg:gap-5 lg:px-5 lg:pt-2"
        aria-label="Players"
      >
        {game.players.map((p, i) => {
          // Out of the game (left, or locked out by wrong accusations): taped over as suspended.
          const suspended = p.left || p.lockedOut;
          const active = p.id === game.turn.playerId && !over;
          const disproving = game.pending?.disprover === p.id;
          const online = connected.get(p.id) ?? false;
          const skip = skips.findLast((s) => s.player === p.id);
          return (
            <motion.li
              key={`${p.id}:${p.wrongAccusations}`}
              // The player whose turn it is stands taller.
              initial={false}
              // Neighbours slide along when a chip grows or shrinks ("showing…" appears): useStripMotion.
              data-chip={`${p.id}:${p.wrongAccusations}`}
              // Someone who left drains to grey rather than just blinking out.
              animate={{ scale: active ? 1.1 : 1, rotate: active ? 0 : TILTS[i % TILTS.length], opacity: p.left ? 0.6 : 1, filter: p.left ? 'grayscale(1)' : 'grayscale(0)' }}
              // A loose spring, so the chip overshoots as it grows and wobbles back.
              transition={{
                type: 'spring',
                stiffness: 520,
                damping: 11,
                opacity: { duration: 0.8, ease: 'easeOut' },
                filter: { duration: 0.8, ease: 'easeOut' },
              }}
              data-player={p.id}
              data-testid={`player-${p.name}`}
              data-turn-active={active || undefined}
              data-asked={lamp.holder === p.id || undefined}
              // isolate: the turn pill sits under the chip's content but over its background.
              // A small mugshot polaroid: the avatar against a height chart, a number plate with the name.
              // On a wide screen the polaroids share out the row (up to a size) instead of huddling left.
              className={`relative isolate flex min-h-11 shrink-0 items-center gap-2 rounded-sm bg-panel p-1 pr-2 shadow-[0_2px_4px_rgb(28_26_23/0.25)] short:min-h-9 short:py-0.5 lg:max-w-72 lg:min-w-36 lg:flex-1 lg:shrink lg:basis-0 lg:@container/chip ${p.wrongAccusations ? 'animate-shake' : ''} ${
                disproving && !active ? 'ring-2 ring-warn' : ''
              }`}
            >
              {active && <TurnPill />}
              {baton.holder === p.id && batonEl}
              {active && p.id === meId && freshTurn && <MyTurnPulse key={game.turn.number} />}
              {p.left && !leftAtMount.current.has(p.id) && <WaveOut />}
              <AnimatePresence>{disproving && <WaitingGlow key="waiting" />}</AnimatePresence>
              {lamp.holder === p.id && <InterrogationLamp who={p.id} fewer={fewer} />}
              {!fewer && lamp.holder !== p.id && lamp.off?.player === p.id && <LampOff key={lamp.off.seq} flash={lamp.off.flash} />}
              <AnimatePresence>{skip ? <SkipTag key={skip.key} /> : active && thinking && <ThinkingDots key="thinking" />}</AnimatePresence>
              {/* The badge dims when someone drops off; ease it rather than snapping. */}
              <span className="mugshot relative inline-flex shrink-0 rounded-sm p-1 *:transition-[opacity,filter] *:duration-500 short:p-0.5" style={HEIGHT_CHART}>
                {active && <TurnRing fewer={fewer} />}
                {/* When the turn lands on someone, their avatar leaps up, squashes on landing and bounces.
                    Someone who just made a theory, showed a card, ran the logs or accused does a quick hop. */}
                <AvatarMoves jump={active && freshTurn ? game.turn.number : 0} hop={acted[p.id] ?? 0} fewer={fewer}>
                  <AvatarBadge avatar={p.avatar} size="sm" dim={p.left || !online} />
                </AvatarMoves>
                {tags[p.id] && (
                  <span
                    aria-hidden
                    // A paper evidence tag, edged in their colour, so look-alikes still read apart at a glance.
                    className="pointer-events-none absolute -right-1.5 -bottom-1 z-10 rounded-sm border-l-[3px] bg-paper px-0.5 font-mono text-[9px] leading-[11px] font-bold text-paper-ink shadow-[0_1px_1px_rgb(28_26_23/0.35)]"
                    style={{ borderColor: avatarTint(p.avatar.color) }}
                  >
                    {tags[p.id]}
                  </span>
                )}
                {active && turnClock !== null && <CountdownRing deadline={turnClock} totalSeconds={game.settings.turnSeconds} clockOffset={clockOffset} />}
              </span>
              {suspended && <SuspendedTape />}
              {/* A quick reaction they just sent, slapped over the mugshot for a moment. */}
              <ReactionNote player={p.id} fewer={fewer} />
              {/* On a wide screen the name sits left and the tally runs down the right, like an index card. */}
              <div className="flex min-w-0 flex-col leading-tight short:flex-row short:items-center short:gap-1.5 lg:flex-1 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
                {/* Only the name gets cut short, so a long one never hides "(you)" or the bot mark. */}
                <span className="flex max-w-[10.18em] min-w-0 self-start rounded-sm bg-paper px-1 py-px font-mono text-[11px] text-paper-ink lg:max-w-full lg:text-xs">
                  {active && (
                    <span className="shrink-0 whitespace-pre" aria-label="Current turn">
                      ▶{' '}
                    </span>
                  )}
                  <span className="truncate">{p.name}</span>
                  {p.id === meId && <span className="shrink-0 whitespace-pre text-accent-text"> (you)</span>}
                  {p.bot && (
                    <span className="shrink-0 whitespace-pre" title={`${p.bot} bot`}>
                      {' '}
                      <Ink name="robot" size={13} />
                      <span className="hidden @[16rem]/chip:inline"> {p.bot}</span>
                    </span>
                  )}
                </span>
                <span className="mt-0.5 flex gap-1.5 font-mono text-[10px] text-muted short:mt-0 lg:mt-0 lg:grid lg:grid-flow-col lg:grid-rows-[repeat(3,auto)] lg:justify-end lg:justify-items-end lg:gap-x-3 lg:gap-y-0 lg:text-[11px] lg:leading-3 lg:whitespace-nowrap">
                  {/* Phones and a crowded row get the bare counts, so names aren't cut to a letter;
                      a roomy polaroid says what they are. */}
                  <span title="Cards in hand" className="inline-flex items-center gap-0.5">
                    <Ink name="card" size={11} />
                    {p.handCount}
                    <span className="hidden @[15rem]/chip:inline">{p.handCount === 1 ? ' card' : ' cards'}</span>
                  </span>
                  {!!theories[p.id] && (
                    <span title="Theories filed" className="hidden items-center gap-0.5 lg:inline-flex">
                      <Ink name="search" size={11} />
                      {theories[p.id]}
                      <span className="hidden @[15rem]/chip:inline">{theories[p.id] === 1 ? ' theory' : ' theories'}</span>
                    </span>
                  )}
                  {/* Others always see "showing…" so an honest pass still looks like a lie to them. */}
                  {disproving && (
                    <span className="text-warn">
                      {p.id === meId && (game.pending?.validCards?.length === 0 || game.pending?.lied) ? 'passing…' : 'showing…'}
                    </span>
                  )}
                  {p.pipTurns > 0 && (
                    <Pop key={`pip${p.pipTurns}`} settled={settled} className="text-bad">
                      <Ink name="pip" size={11} /> PIP {p.pipTurns}
                    </Pop>
                  )}
                  {p.lockedOut && (
                    <Pop settled={settled} className="text-bad">
                      <Ink name="lock" size={11} /> out
                    </Pop>
                  )}
                  {p.wrongAccusations > 0 && !p.lockedOut && (
                    <Pop settled={settled} title="Wrong accusations">
                      <Ink name="wrong" size={11} />
                      {p.wrongAccusations}
                      <span className="hidden @[15rem]/chip:inline"> wrong</span>
                    </Pop>
                  )}
                  {p.logsUsed > 0 && (
                    <Pop key={`logs${p.logsUsed}`} settled={settled} title="Times they ran the logs">
                      <Ink name="logs" size={11} />
                      {p.logsUsed}
                      <span className="hidden @[15rem]/chip:inline">{p.logsUsed === 1 ? ' log' : ' logs'}</span>
                    </Pop>
                  )}
                  {p.left ? (
                    <Pop settled={settled}>
                      <Ink name="door" size={11} /> left
                    </Pop>
                  ) : (
                    !online &&
                    !p.bot && (
                      <Pop key="away" settled={settled}>
                        <Ink name="away" size={11} /> away
                      </Pop>
                    )
                  )}
                </span>
              </div>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * The card hand-over playing now: each new one (by log seq) plays once, until its slide finishes.
 * `next` comes from the lamp's click-off, which already ignores anything logged before the strip
 * appeared, so a reload doesn't replay one.
 */
function useCardHandover(next: Handover | null): { now: Handover | null; done: () => void } {
  const [now, setNow] = useState<Handover | null>(null);
  const [last, setLast] = useState(0);
  let current = now;
  if (next && next.seq !== last) {
    setLast(next.seq);
    setNow(next);
    current = next;
  }
  const done = useRef(() => setNow(null)).current;
  return { now: current, done };
}

/** Whether the strip is wider than its box, so there's something to scroll to. */
function useScrollsSideways(ref: React.RefObject<HTMLElement | null>) {
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1);
    // The box itself resizes with the window; its chips grow and shrink inside it.
    const observer = new ResizeObserver(check);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    const added = new MutationObserver(() => {
      for (const child of el.children) observer.observe(child);
      check();
    });
    added.observe(el, { childList: true });
    check();
    return () => {
      observer.disconnect();
      added.disconnect();
    };
  }, [ref]);
  return scrolls;
}

const TURN = ['[data-turn-active]'] as const;
const ASKED_THEN_TURN = ['[data-asked]', '[data-turn-active]'] as const;

/** Each polaroid sits a little crooked on the desk; whoever's up is straightened under the lamp. */
const TILTS = [-2, 1.5, -1, 2.5, -2.5, 1];

/** Height-chart lines behind a mugshot. */
const HEIGHT_CHART: React.CSSProperties = {
  backgroundColor: 'var(--color-photo)',
  backgroundImage: 'repeating-linear-gradient(to bottom, color-mix(in srgb, var(--color-cream) 10%, transparent) 0 1px, transparent 1px 6px)',
};

/** A strip of tape across the polaroid: this player is out of the case. */
function SuspendedTape() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 -rotate-12 bg-sticky/90 px-2 py-px font-mono text-[10px] font-bold tracking-[0.2em] whitespace-nowrap text-paper-ink shadow-sm"
    >
      SUSPENDED
    </span>
  );
}

/** The leap an avatar makes when the turn passes to it: up, squash, a smaller bounce, settle. */
const TURN_JUMP = {
  y: [0, -12, 0, -5, 0, 0],
  scaleX: [1, 0.85, 1.25, 0.95, 1.05, 1],
  scaleY: [1, 1.2, 0.72, 1.08, 0.96, 1],
  rotate: [0, -10, 0, 6, 0, 0],
};
/** A smaller hop with a wiggle, for having just done something. */
const ACT_HOP = { y: [0, -9, 0, 0], rotate: [0, -12, 10, 0], scaleY: [1, 1.1, 0.85, 1] };

/**
 * Wraps an avatar so it can leap (when `jump` changes to a new turn) and hop (when `hop`
 * changes to a new move), each on its own layer so the two can overlap. Nothing plays for
 * the values it mounts with, and nothing at all with fewer animations.
 */
function AvatarMoves({ jump, hop, fewer, children }: { jump: number; hop: number; fewer: boolean; children: React.ReactNode }) {
  const [outer, animateOuter] = useAnimate<HTMLSpanElement>();
  const [inner, animateInner] = useAnimate<HTMLSpanElement>();
  const seen = useRef({ jump, hop });
  useEffect(() => {
    const was = seen.current;
    seen.current = { jump, hop };
    if (fewer) return;
    if (jump && jump !== was.jump && outer.current) {
      animateOuter(outer.current, TURN_JUMP, { duration: 0.75, times: [0, 0.3, 0.52, 0.72, 0.88, 1], ease: 'easeOut' });
    }
    if (hop && hop !== was.hop && inner.current) {
      animateInner(inner.current, ACT_HOP, { duration: 0.5, times: [0, 0.35, 0.7, 1], ease: 'easeOut' });
    }
  }, [jump, hop, fewer, outer, inner, animateOuter, animateInner]);
  return (
    <span ref={outer} className="inline-flex origin-bottom">
      <span ref={inner} className="inline-flex origin-bottom *:transition-[opacity,filter] *:duration-500">
        {children}
      </span>
    </span>
  );
}

/**
 * The warm pool of light on whoever's turn it is. Only one exists, and it springs from the last
 * player's chip to the next (useStripMotion), so the whole table sees the turn pass. It's
 * decoration only: it never takes taps and never moves the chips themselves.
 */
function TurnPill() {
  return (
    <span
      data-travel="pill"
      aria-hidden
      // The desk lamp's warm pool of light falls on whoever's turn it is.
      className="pointer-events-none absolute -inset-2 -z-10 origin-top-left rounded-full bg-[radial-gradient(ellipse_at_center,rgb(207_194_165/0.22),rgb(207_194_165/0.07)_55%,transparent_75%)]"
    />
  );
}

/**
 * A fat ring that keeps pulsing out of whoever's turn it is, so the eye always finds them.
 * The pulse is CSS (turn-ring in globals.css): a fixed shadow that swells and fades by transform
 * and opacity only, so it runs on the compositor instead of repainting a shadow every frame.
 * With fewer animations it's a steady ring.
 */
function TurnRing({ fewer }: { fewer: boolean }) {
  return <span aria-hidden className={`pointer-events-none absolute inset-0 rounded-full ${fewer ? 'turn-ring-still' : 'turn-ring'}`} />;
}

/** Who did the thing in a log entry, for the moves worth a hop (not turn starts or skips). */
function actorOf(e: GameEvent): string | null {
  switch (e.type) {
    case 'theory':
    case 'couldNotDisprove':
    case 'ranLogs':
    case 'accused':
      return e.player;
    case 'disproved':
      return e.by;
    default:
      return null;
  }
}

/**
 * For each player who did something since the strip appeared, the seq of their latest move.
 * Keyed on that, their avatar hops once per move. Anything already in the log at mount is ignored.
 */
function useActed(log: LogEntry[]): Record<string, number> {
  const newest = log.length ? log[log.length - 1]!.seq : 0;
  const [track, setTrack] = useState<{ seq: number; acted: Record<string, number> }>({ seq: newest, acted: {} });
  // Adjust during render so the hop starts with the update that caused it.
  if (newest !== track.seq) {
    const acted = { ...track.acted };
    for (const l of log) {
      if (l.seq <= track.seq) continue;
      const who = actorOf(l.event);
      if (who) acted[who] = l.seq;
    }
    setTrack({ seq: newest, acted });
    return acted;
  }
  return track.acted;
}

/**
 * A short tag for each player whose avatar drawing someone else also has (every bot is a robot):
 * the fewest leading letters of their name that no look-alike's name starts with ("Priya" and
 * "Priyanka" get PRIYA and PRIYN, not PRI twice). A tag that would run past five letters keeps
 * its first four and the letter that tells it apart (Priyanka's PRIYAN is PRIYN), so it still fits
 * on the mugshot. Any tags still alike (two players with the same name) get a number.
 */
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter() : null;
function graphemes(s: string): string[] {
  return segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s);
}

export function twinTags(players: { id: string; name: string; avatar: { emoji: string; glyph?: string } }[]): Record<string, string> {
  const tags: Record<string, string> = {};
  const look = (p: (typeof players)[number]) => `${p.avatar.emoji}\u0000${p.avatar.glyph ?? ''}`;
  const groups = new Map<string, typeof players>();
  for (const p of players) groups.set(look(p), [...(groups.get(look(p)) ?? []), p]);
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const names = group.map((p) => p.name.trim().toUpperCase().replace(/\s+/g, ''));
    const short = names.map((name, i) => {
      // Players with this very name can't be told apart by letters: the numbers below do it.
      const others = names.filter((o, j) => j !== i && o !== name);
      // Cut by what's seen as one character, so an emoji in a name is never split in half.
      const chars = graphemes(name);
      let len = 1;
      while (len < chars.length && others.some((o) => o.startsWith(chars.slice(0, len).join('')))) len++;
      const tag = chars.slice(0, len);
      return (tag.length > 5 ? [...tag.slice(0, 4), tag.at(-1)!] : tag).join('') || '?';
    });
    group.forEach((p, i) => {
      const same = short.filter((t) => t === short[i]).length;
      const nth = short.slice(0, i).filter((t) => t === short[i]).length + 1;
      tags[p.id] = same > 1 ? `${graphemes(short[i]!).slice(0, 3).join('')}${nth}` : short[i]!;
    });
  }
  return tags;
}
