'use client';

import type { LogEntry, PlayerId } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

/*
 * The interrogation lamp: while a theory is out, a little desk lamp hangs over the polaroid of
 * whoever is being asked to show a card, and swings on to the next player when someone passes.
 * When a card is shown it clicks off with a brief flash on the shower's polaroid. Everything it
 * shows is public (who is asked, who passed, that a card was shown), never which card.
 *
 * It's light, not paint: pointer-events none, translucent, and aimed at the mugshot only (the
 * name sits to its right), so it never hides a name or takes a tap. Absolutely placed in the
 * strip's top padding and over the chip, so nothing around it moves.
 */

/** Where the shade hangs: centred over the mugshot (chip padding 4px + half the 36px mugshot). */
const ANCHOR = 'left-[22px] short:left-[20px]';

/** The cone of light: narrow at the shade, widening over the mugshot, fading as it falls. */
const CONE: React.CSSProperties = {
  clipPath: 'polygon(38% 0, 62% 0, 100% 100%, 0 100%)',
  background: 'linear-gradient(to bottom, rgb(236 227 208 / 0.6), rgb(236 227 208 / 0.28) 55%, rgb(236 227 208 / 0.06))',
};

/** Where the light lands: a soft pool on the mugshot. */
const POOL: React.CSSProperties = {
  background: 'radial-gradient(ellipse at center, rgb(236 227 208 / 0.3), rgb(236 227 208 / 0) 70%)',
};

function Shade({ lit }: { lit: boolean }) {
  return (
    <>
      {/* The cone first, so the shade sits on top of where the light leaves it. */}
      {lit && <span aria-hidden className="absolute top-[5px] left-1/2 -ml-[22px] h-9 w-11 short:h-8" style={CONE} />}
      {lit && <span aria-hidden className="absolute top-[18px] left-1/2 -ml-[20px] h-7 w-10 short:top-[15px] short:h-6" style={POOL} />}
      {/* A small enamel shade in the evidence red, rimmed in paper, with the bulb under it. */}
      <span
        aria-hidden
        className="absolute top-0 left-1/2 -ml-[9px] h-[7px] w-[18px] rounded-t-full border border-b-0 border-paper/70 bg-accent shadow-[0_1px_2px_rgb(0_0_0/0.5)]"
      />
      <span
        aria-hidden
        className={`absolute top-[5px] left-1/2 -ml-[3px] h-[3px] w-[6px] rounded-b-full ${lit ? 'bg-ink shadow-[0_0_6px_2px_rgb(236_227_208/0.55)]' : 'bg-line'}`}
      />
    </>
  );
}

/**
 * The lamp, over whoever is being asked. Only one is ever rendered; the shared layoutId slides
 * it from chip to chip when someone passes, and the shade swings on its cord as it settles.
 * With fewer animations it simply hangs there: no slide, no swing.
 */
export function InterrogationLamp({ who, fewer }: { who: PlayerId; fewer: boolean }) {
  return (
    <motion.span
      layoutId="interrogation-lamp"
      // Position only: the lamp is the same size on every chip, so it should never stretch.
      layout="position"
      aria-hidden
      data-testid="interrogation-lamp"
      className={`pointer-events-none absolute -top-[9px] z-20 -ml-[22px] h-12 w-11 short:-top-[6px] short:h-10 lg:-top-[8px] ${ANCHOR}`}
      initial={fewer ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={fewer ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 24, opacity: { duration: 0.2 } }}
    >
      {/* Kept on an inner span so the swing never fights the layout slide for the transform.
          Keyed on the player, so it swings again each time it lands on someone new. */}
      <motion.span
        key={who}
        className="absolute inset-0 origin-top"
        initial={fewer ? false : { rotate: -16 }}
        animate={fewer ? { rotate: 0 } : { rotate: [-16, 10, -5, 2, 0] }}
        transition={fewer ? { duration: 0 } : { duration: 1.1, ease: 'easeOut', times: [0, 0.3, 0.55, 0.8, 1] }}
      >
        <Shade lit />
      </motion.span>
    </motion.span>
  );
}

/**
 * The lamp clicking off over the player who just showed a card (or, with `flash` false, the last
 * player to pass when nobody could): the light stutters out, and for a shown card the polaroid
 * gets one quick flashbulb pop. Plays once (useLampOff drops it soon after). Not used with fewer animations.
 */
export function LampOff({ flash }: { flash: boolean }) {
  return (
    <>
      <motion.span
        aria-hidden
        className={`pointer-events-none absolute -top-[9px] z-20 -ml-[22px] h-12 w-11 short:-top-[6px] short:h-10 lg:-top-[8px] ${ANCHOR}`}
        initial={{ opacity: 1 }}
        animate={{ opacity: [1, 1, 0] }}
        transition={{ duration: 0.75, times: [0, 0.6, 1], ease: 'easeIn' }}
      >
        {/* The click: the light blinks out, catches once, and goes. */}
        <motion.span className="absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: [1, 0, 0.7, 0] }} transition={{ duration: 0.35, times: [0, 0.3, 0.5, 1] }}>
          <Shade lit />
        </motion.span>
        <span className="absolute inset-0 opacity-100">
          <Shade lit={false} />
        </span>
      </motion.span>
      {flash && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20 rounded-[2px] bg-ink mix-blend-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.55, 0] }}
          transition={{ duration: 0.5, times: [0, 0.15, 1], ease: 'easeOut' }}
        />
      )}
    </>
  );
}

export type LampOffAt = { player: PlayerId; seq: number; flash: boolean };

/**
 * The newest place the lamp clicked off after log seq `after`: over whoever showed a card (with
 * a flash), or over the last player to pass when nobody could (no flash). Only public events.
 */
export function lampOffAfter(log: LogEntry[], after: number): LampOffAt | null {
  let off: LampOffAt | null = null;
  let lastPass: PlayerId | null = null;
  for (const l of log) {
    if (l.event.type === 'couldNotDisprove') lastPass = l.event.player;
    if (l.seq <= after) continue;
    if (l.event.type === 'disproved') off = { player: l.event.by, seq: l.seq, flash: true };
    else if (l.event.type === 'nobodyDisproved' && lastPass) off = { player: lastPass, seq: l.seq, flash: false };
  }
  return off;
}

/**
 * Players who passed after log seq `after`, in order, leaving out `asked` (the lamp was already
 * hanging over them while they decided, so there's nothing to hop over).
 */
export function passesAfter(log: LogEntry[], after: number, asked: PlayerId | null): PlayerId[] {
  const out: PlayerId[] = [];
  for (const l of log) if (l.seq > after && l.event.type === 'couldNotDisprove' && l.event.player !== asked) out.push(l.event.player);
  return out;
}

/** How long the lamp hangs over each player who passed on its way round the table. */
const HOP_MS = 420;
/** How long a click-off stays on its chip: long enough for the flicker and the flash. */
const OFF_MS = 900;

interface LampTrack {
  /** Newest log seq seen. */
  seq: number;
  /** Who was being asked at that point. */
  asked: PlayerId | null;
  /** Players who passed that the lamp still has to swing over, in order. */
  stops: PlayerId[];
  /** The click-off still to play (or playing). */
  off: LampOffAt | null;
}

/**
 * Where the lamp is right now and where it last clicked off. Normally it hangs over `asked` (the
 * player being asked to show a card). Players with nothing to show pass in the same instant the
 * theory goes out, so the lamp first swings over each of them in turn (from the public
 * couldNotDisprove lines) before it settles. A click-off waits until those hops are done, then
 * plays once and is dropped, so a chip that remounts later never replays it. Anything already in
 * the log when the strip mounts is ignored, so a reload doesn't replay it. With fewer animations
 * there are no hops.
 */
export function useInterrogationLamp(log: LogEntry[], asked: PlayerId | null, fewer: boolean): { holder: PlayerId | null; off: LampOffAt | null } {
  const newest = log.length ? log[log.length - 1]!.seq : 0;
  const [track, setTrack] = useState<LampTrack>({ seq: newest, asked, stops: [], off: null });
  // Adjust during render so the lamp never starts towards the wrong chip.
  let current = track;
  if (newest !== track.seq || asked !== track.asked) {
    const stops = fewer ? [] : [...track.stops, ...passesAfter(log, track.seq, track.asked)];
    current = { seq: newest, asked, stops, off: lampOffAfter(log, track.seq) ?? track.off };
    setTrack(current);
  }
  const hopping = current.stops.length > 0;
  const playing = hopping ? undefined : current.off?.seq;
  useEffect(() => {
    if (!track.stops.length) return;
    const id = window.setTimeout(() => setTrack((t) => ({ ...t, stops: t.stops.slice(1) })), HOP_MS);
    return () => window.clearTimeout(id);
  }, [track.stops]);
  useEffect(() => {
    if (playing === undefined) return;
    const id = window.setTimeout(() => setTrack((t) => (t.off?.seq === playing ? { ...t, off: null } : t)), OFF_MS);
    return () => window.clearTimeout(id);
  }, [playing]);
  return { holder: hopping ? current.stops[0]! : asked, off: hopping ? null : current.off };
}
