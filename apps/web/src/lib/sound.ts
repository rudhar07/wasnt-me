'use client';

// Tiny synthesized sound effects (Web Audio, no files). Muted by default.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { PlayerView } from '@wasnt-me/engine';
import { accusationBeats, STAMP_FALL } from '@/components/overlays/accusationTiming';
import { revealTimeline } from '@/components/reveal/useRevealSequence';
import { buzz } from './haptics';
import { prefersFewerAnimations } from './motionPref';
import { readStorage, writeStorage } from './storage';
import { storedPref } from './storedPref';

export type Sfx = 'yourTurn' | 'mustShow' | 'shown' | 'wrong' | 'win' | 'lose' | 'tick' | 'whoosh' | 'slide' | 'drumroll' | 'stamp' | 'slam'
  | 'clack' | 'rustle' | 'flip' | 'string' | 'ding';

const KEY = 'wm:sound';
let ctx: AudioContext | null = null;
/** Every sound goes through this one gain on its way out, so the volume has one place to act. */
let master: GainNode | null = null;

/** The slider's 0 to 100. 100 is each sound at its own level, as they were before there was a slider. */
const MAX_VOLUME = 100;

/** Loudness is heard on a curve: squared, so halfway along the slider sounds about half as loud. */
export function volumeGain(volume: number): number {
  return (volume / MAX_VOLUME) ** 2;
}

/** "wm:volume" as stored, or full volume when there's nothing usable there. */
export function parseVolume(raw: string | null): number {
  const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
  return Number.isFinite(n) ? Math.min(MAX_VOLUME, Math.max(0, Math.round(n))) : MAX_VOLUME;
}

const volumePref = storedPref<number>({
  key: 'wm:volume',
  fallback: MAX_VOLUME,
  parse: parseVolume,
  format: String,
  // Sounds already playing follow the slider too.
  onChange: (v) => {
    if (master) master.gain.value = volumeGain(v);
  },
});

/** The volume (0 to 100), remembered per browser. Separate from on/off: muting keeps it. */
export const useVolume = volumePref.use;

interface Activation {
  hasBeenActive: boolean;
  isActive: boolean;
}
const activation = (): Activation | undefined => (navigator as Navigator & { userActivation?: Activation }).userActivation;

/**
 * The shared audio context, or null when nothing should play right now: in a background tab
 * (timers that fire there, or come due as it returns, stay quiet), before the first tap or key
 * on the page (browsers refuse to start audio then, and say so in the console), and while the
 * phone has it paused, unless this is a tap that can wake it (a stalled context would otherwise
 * save every sound up and play them all at once on the next tap).
 */
function audio(): AudioContext | null {
  if (typeof window === 'undefined' || document.visibilityState === 'hidden') return null;
  const user = activation();
  if (!ctx) {
    if (user && !user.hasBeenActive) return null;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volumeGain(volumePref.read());
    master.connect(ctx.destination);
  }
  if (ctx.state === 'closed') return null;
  if (ctx.state !== 'running') {
    // "suspended", or iOS's "interrupted" after a call or a trip to the home screen.
    ctx.resume().catch(() => {});
    if (user && !user.isActive) return null;
  }
  return ctx;
}

/**
 * iOS Safari only lets audio start inside a tap. Sound may already be on from last time, so the
 * first sound of a visit would come from a game update, not a tap, and never play: wake the
 * context on every tap or key (a no-op once it runs), with a silent blip older iPhones need.
 */
function unlock(): void {
  if (readStorage(KEY) !== '1' || ctx?.state === 'running') return;
  const a = audio();
  if (!a) return;
  const blip = a.createBufferSource();
  blip.buffer = a.createBuffer(1, 1, a.sampleRate);
  blip.connect(master ?? a.destination);
  blip.start();
}

if (typeof window !== 'undefined') {
  for (const type of ['pointerup', 'touchend', 'keydown'] as const) {
    window.addEventListener(type, unlock, { capture: true, passive: true });
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.12): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master ?? a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A burst of filtered white noise, swept from one frequency to another (whooshes, slides, drums). */
function noise(start: number, dur: number, from: number, to: number, gain = 0.1, q = 1, attack = 0.4): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const frames = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, frames, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + Math.max(0.002, dur * attack));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master ?? a.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

/** A low hit whose pitch drops fast, like something heavy landing on a desk. */
function thud(freq: number, start: number, dur: number, gain = 0.25): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.35, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master ?? a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A plucked, taut string: a bright twang that tightens a touch in pitch and dulls as it rings. */
function pluck(freq: number, start: number, dur: number, gain = 0.07): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq * 0.94, t0);
  osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.04);
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 4;
  filter.frequency.setValueAtTime(4200, t0);
  filter.frequency.exponentialRampToValueAtTime(500, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(filter).connect(g).connect(master ?? a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A little wobble so repeated sounds (typing, rustles) don't sound machine-made. */
const jitter = (amount: number) => 1 + (Math.random() * 2 - 1) * amount;

export function play(sfx: Sfx): void {
  switch (sfx) {
    case 'yourTurn':
      tone(660, 0, 0.18);
      tone(990, 0.12, 0.25);
      break;
    case 'mustShow':
      tone(880, 0, 0.12, 'square', 0.06);
      tone(880, 0.18, 0.12, 'square', 0.06);
      break;
    case 'shown':
      tone(520, 0, 0.08, 'triangle');
      tone(780, 0.06, 0.2, 'triangle');
      break;
    case 'wrong':
      tone(196, 0, 0.35, 'sawtooth', 0.08);
      tone(147, 0.18, 0.45, 'sawtooth', 0.08);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle'));
      break;
    case 'lose':
      [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.35, 'sine', 0.08));
      break;
    case 'tick':
      tone(1200, 0, 0.04, 'square', 0.03);
      break;
    case 'whoosh':
      // The case file snapping shut and flying off.
      noise(0, 0.45, 400, 2400, 0.12, 0.8);
      break;
    case 'slide':
      // A card pushed across the felt: soft, low and short.
      noise(0, 0.32, 900, 500, 0.07, 0.6);
      break;
    case 'drumroll':
      // A quick snare roll that swells, done just as the first accused card lands.
      for (let i = 0; i < 10; i++) noise(i * 0.045, 0.06, 1800, 1400, 0.03 + i * 0.0072, 0.9);
      break;
    case 'stamp':
      // Rubber stamp on paper: a heavy low thud into the desk, a papery slap and a small bounce.
      thud(120, 0, 0.45, 0.3);
      thud(62, 0, 0.55, 0.2);
      noise(0, 0.1, 2200, 700, 0.11, 0.6, 0.1);
      noise(0, 0.24, 420, 150, 0.08, 0.7, 0.1);
      thud(95, 0.12, 0.12, 0.05);
      break;
    case 'slam':
      // One accused card slapped onto the table.
      thud(220, 0, 0.14, 0.14);
      noise(0, 0.05, 3000, 1500, 0.06, 0.8);
      break;
    case 'clack': {
      // One typewriter key: a sharp click and a tiny wooden knock, a bit different each time.
      const p = jitter(0.08);
      noise(0, 0.025, 3800 * p, 2600 * p, 0.045, 1.4, 0.05);
      thud(380 * p, 0, 0.05, 0.05);
      noise(0.035, 0.02, 1500 * p, 1200 * p, 0.012, 1, 0.1);
      break;
    }
    case 'rustle':
      // A sheet of paper handled: a few soft, scratchy brushes.
      for (let i = 0; i < 5; i++) {
        noise(i * 0.05 * jitter(0.3), 0.08 * jitter(0.4), 3500 * jitter(0.3), 2200 * jitter(0.3), 0.032 * jitter(0.3), 0.7);
      }
      break;
    case 'flip':
      // A card turned over: a quick rising swish, then it snaps flat.
      noise(0, 0.11, 700, 3800, 0.05, 0.8);
      noise(0.1, 0.025, 5000, 3000, 0.035, 1, 0.1);
      thud(300, 0.1, 0.05, 0.04);
      break;
    case 'ding':
      // The typewriter's bell at the end of a line: a small, bright strike that rings away softly.
      tone(2093, 0, 0.7, 'sine', 0.05);
      tone(3136, 0, 0.35, 'sine', 0.018);
      tone(4186, 0.005, 0.18, 'triangle', 0.008);
      break;
    case 'string':
      // Red string pulled taut across the board: a short zip, then a twang.
      noise(0, 0.13, 1400, 5200, 0.03, 1.5);
      pluck(196, 0.1, 0.6, 0.06);
      pluck(294, 0.105, 0.4, 0.025);
      break;
  }
}

/** play(), but only while sound is switched on. Safe to call from anywhere (and from timers). */
export function playIfOn(sfx: Sfx): void {
  if (typeof window !== 'undefined' && readSound()) play(sfx);
}

/** One typewriter key clack (for typed-out text). Silent while sound is off. */
export function playClack(): void {
  playIfOn('clack');
}

// Every useSoundSetting() in this tab (Game, Reveal…) hears about a change straight away.
const soundListeners = new Set<() => void>();

function subscribeSound(onChange: () => void): () => void {
  soundListeners.add(onChange);
  // Another tab flipped it: follow along here too.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) onChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    soundListeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

function readSound(): boolean {
  return readStorage(KEY) === '1';
}

/**
 * Sound on/off, remembered per browser. Off by default. Read straight from storage on the first
 * client render (so a panel that mounts later, like the reveal, doesn't start muted) and kept in
 * step across every copy of the hook and every open tab.
 */
export function useSoundSetting(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribeSound, readSound, () => false);
  return [
    on,
    (next: boolean) => {
      writeStorage(KEY, next ? '1' : '0');
      soundListeners.forEach((l) => l());
      if (next) play('shown'); // also unlocks audio on iOS (needs a user gesture)
    },
  ];
}

/**
 * Play effects for new log entries. Two layers: small table sounds everyone hears (paper and
 * string, on top of the overlay cues in TableMoments, which already stamp nobody-had-one and
 * accusations), then at most one cue that matters to this player (a card for you…). The your-turn
 * ping isn't here: YourTurnBanner plays it as it shows.
 */
export function useGameSounds(game: PlayerView, enabled: boolean): void {
  const seen = useRef<{ gameId: string; seq: number } | null>(null);
  useEffect(() => {
    const last = game.log.at(-1)?.seq ?? 0;
    const prev = seen.current;
    seen.current = { gameId: game.gameId, seq: last };
    if (!enabled || !prev || prev.gameId !== game.gameId) return;
    const me = game.me?.id;
    const fresh = game.log.filter((e) => e.seq > prev.seq);
    const table = new Set<Sfx>();
    let sfx: Sfx | null = null;
    for (const { event: e } of fresh) {
      if (e.type === 'theory') table.add('string');
      if (e.type === 'disproved') {
        table.add('rustle');
        // The theorist turns the card over.
        if (e.to === me) table.add('flip');
      }
      // `me &&`: a spectator's undefined id matched an empty pending (nobody could disprove).
      if (e.type === 'theory' && me && game.pending?.disprover === me) sfx = 'mustShow';
      if (e.type === 'disproved' && e.to === me) sfx = 'shown';
      // Your own theory and nobody could answer it: the table's stamp for that is skipped for you
      // (you get the dialog instead), so the dialog gets it.
      if (e.type === 'nobodyDisproved' && e.player === me) sfx = 'stamp';
      if (e.type === 'ranLogs' && e.player === me) sfx = 'shown';
      if (e.type === 'accused' && !e.correct && e.player === me) sfx = 'wrong';
      // A spectator didn't lose: the win tune if someone cracked it (with the confetti), else nothing.
      if (e.type === 'gameOver') sfx = !me ? (e.winner ? 'win' : null) : e.winner === me ? 'win' : 'lose';
    }
    table.forEach((t) => play(t));
    if (!sfx) return;
    // Android phones also feel it (lib/haptics: off with sound off or Fewer animations).
    if (sfx === 'mustShow' || sfx === 'shown') buzz(sfx);
    // Accusation results and the final verdict wait for their animation, so they land with it.
    // Not cancelled by the next update (bots move fast and would swallow it), so they check the
    // sound switch again when they go off.
    const later = sfx;
    const still = prefersFewerAnimations();
    if (sfx === 'win' || sfx === 'lose') {
      // Just after the reveal's verdict stamp hits, so the thud and the tune don't land on top of
      // each other (the reveal doesn't play out with Fewer animations: straight away then).
      window.setTimeout(() => playIfOn(later), still ? 0 : (revealTimeline(game.categories.length).verdict + 0.3) * 1000);
      return;
    }
    if (sfx === 'wrong') {
      // Just after the table's verdict stamp hits (the still version stamps straight away).
      const b = accusationBeats(false, game.categories.length);
      window.setTimeout(() => playIfOn(later), still ? 300 : (b.stamp + STAMP_FALL) * 1000 + 250);
      return;
    }
    // Just after the table sound, so the two don't land on top of each other.
    if (table.size) window.setTimeout(() => playIfOn(later), 200);
    else play(later);
  }, [game, enabled]);
}
