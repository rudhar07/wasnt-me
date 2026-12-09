'use client';

import { availableActions, type LogEntry, type PlayerId, type PlayerView } from '@wasnt-me/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { nameOf } from '@/lib/events';
import type { AlibiMood } from '../Mascot';
import { useCountdown } from '../ui';
import { pickLine, type Situation } from './lines';

/** A one-off body move. */
export type CompanionMove = 'jump' | 'spin' | 'slump' | 'gasp' | 'hop' | 'squash';

export interface Bubble {
  id: number;
  text: string;
}

/** How long a speech bubble stays up. */
const BUBBLE_MS = 2500;
/** How long a reaction's mood holds before Alibi settles back. */
const MOOD_MS = 2800;
/** Chatter (not a reaction to you) waits this long after any bubble. */
const QUIET_MS = 8000;
/** Commentary on other players' turns: at most this often. */
const COMMENT_EVERY_MS = 25_000;
/** Nothing has happened at the table for this long while I wait: "Kaun hoga?" */
const WAITING_MS = 30_000;
/** While my notes look solved, Alibi reminds me to accuse this often. */
const SOLVED_EVERY_MS = 20_000;
/** My clock is "almost out" below this many seconds, as on the top bar. */
const HURRY_SECS = 10;

interface Say {
  /** Mood to hold for a moment. */
  mood?: AlibiMood;
  move?: CompanionMove;
  /** Low-priority lines are dropped if Alibi spoke recently. */
  chatter?: boolean;
  /** Idle commentary: also limited to one every COMMENT_EVERY_MS. */
  comment?: boolean;
  name?: string;
}

interface Reaction extends Say {
  situation: Situation;
  /** Higher wins when several entries arrive at once. */
  rank: number;
}

/** How Alibi reacts to one new log entry, if at all. Mine come first; others get a comment now and then. */
function reactionTo(game: PlayerView, entry: LogEntry, meId: PlayerId | null): Reaction | null {
  const e = entry.event;
  switch (e.type) {
    case 'accused':
      if (e.correct) return null;
      if (meId && e.player === meId) return { situation: 'wrong', mood: 'caught', move: 'slump', rank: 40 };
      return { situation: 'othersWrong', mood: 'smug', move: 'hop', chatter: true, rank: 10 };
    case 'disproved':
      if (meId && e.to === meId) return { situation: 'clue', mood: 'triumph', move: 'spin', rank: 30 };
      return null;
    case 'nobodyDisproved':
      if (meId && e.player === meId) return { situation: 'nobody', mood: 'panic', move: 'gasp', rank: 30 };
      return null;
    case 'turnStarted':
      if (meId && e.player === meId) return { situation: 'myTurn', mood: 'triumph', move: 'jump', rank: 20 };
      return { situation: 'othersTurn', name: nameOf(game, e.player), move: 'hop', chatter: true, comment: true, rank: 5 };
    default:
      return null;
  }
}

export interface CompanionState {
  mood: AlibiMood;
  bubble: Bubble | null;
  move: { id: number; kind: CompanionMove } | null;
  /** My own clock is nearly out: sweat and shake. */
  hurry: boolean;
}

/** The deadline on my own clock right now (my turn, or a card I have to pick), if any. */
function myDeadline(game: PlayerView): number | null {
  const meId = game.me?.id;
  if (!meId) return null;
  if (game.phase === 'AWAITING_DISPROVE') {
    const p = game.pending;
    // A single matching card goes by itself after a short pause: nothing to panic about.
    return p && availableActions(game).disprove && !p.auto ? p.deadline : null;
  }
  if ((game.phase === 'TURN' || game.phase === 'POST_THEORY') && game.turn.playerId === meId) return game.turn.deadline;
  return null;
}

/**
 * Everything Alibi does on the game screen: what mood it's in, what it's saying, and which
 * one-off move to play next. Presentation only.
 */
export function useCompanion(game: PlayerView, clockOffset: number, notesSolved: boolean): CompanionState & { poke: () => void } {
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [reaction, setReaction] = useState<AlibiMood | null>(null);
  const [move, setMove] = useState<CompanionState['move']>(null);
  const nextId = useRef(1);
  const lastBubbleAt = useRef(0);
  const lastCommentAt = useRef(0);
  const bubbleTimer = useRef<number | undefined>(undefined);
  const moodTimer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      window.clearTimeout(bubbleTimer.current);
      window.clearTimeout(moodTimer.current);
    },
    [],
  );

  const say = useCallback((situation: Situation, o: Say = {}) => {
    const now = Date.now();
    if (o.chatter && now - lastBubbleAt.current < QUIET_MS) return;
    if (o.comment && now - lastCommentAt.current < COMMENT_EVERY_MS) return;
    if (o.comment) lastCommentAt.current = now;
    lastBubbleAt.current = now;
    const id = nextId.current++;
    setBubble({ id, text: pickLine(situation, o.name) });
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), BUBBLE_MS);
    if (o.mood) {
      setReaction(o.mood);
      window.clearTimeout(moodTimer.current);
      moodTimer.current = window.setTimeout(() => setReaction(null), MOOD_MS);
    }
    if (o.move) setMove({ id, kind: o.move });
  }, []);

  // Tapped: a squashy jump and a random line, always (the player asked for it).
  const poke = useCallback(() => {
    say('tap', { mood: Math.random() < 0.5 ? 'smug' : 'triumph', move: 'squash' });
  }, [say]);

  const meId = game.me?.id ?? null;
  const myTurn = !!meId && game.turn.playerId === meId && (game.phase === 'TURN' || game.phase === 'POST_THEORY');

  // Notes down to one card per category: cheer, then a gentle reminder every ~20s on my turn
  // until I accuse.
  const accused = useRef(false);
  const canAccuse = useRef(false);
  canAccuse.current = availableActions(game).accuse;
  useEffect(() => {
    if (!notesSolved) {
      accused.current = false;
      return;
    }
    say('solved', { mood: 'triumph', move: 'jump' });
    const id = window.setInterval(() => {
      if (!accused.current && canAccuse.current) say('solved', { mood: 'triumph', move: 'hop', chatter: true });
    }, SOLVED_EVERY_MS);
    return () => window.clearInterval(id);
  }, [notesSolved, say]);

  // A long quiet spell on someone else's turn: wonder out loud who did it.
  const lastActivity = useRef(Date.now());
  const waiting = !myTurn && game.phase !== 'GAME_OVER';
  useEffect(() => {
    if (!waiting) return;
    lastActivity.current = Date.now();
    const id = window.setInterval(() => {
      if (Date.now() - lastActivity.current < WAITING_MS) return;
      lastActivity.current = Date.now();
      say('waiting', { move: 'hop', chatter: true, comment: true });
    }, 5000);
    return () => window.clearInterval(id);
  }, [waiting, say]);

  // React to new log entries only: never to old ones on load or reload (same as table moments).
  const seen = useRef<{ gameId: string; seq: number } | null>(null);
  useEffect(() => {
    const last = game.log.at(-1)?.seq ?? 0;
    const prev = seen.current;
    seen.current = { gameId: game.gameId, seq: last };
    if (!prev || prev.gameId !== game.gameId) return;
    const fresh = game.log.filter((e) => e.seq > prev.seq);
    if (fresh.length) lastActivity.current = Date.now();
    if (fresh.some((e) => e.event.type === 'accused' && e.event.player === meId)) accused.current = true;
    let best: Reaction | null = null;
    for (const entry of fresh) {
      const r = reactionTo(game, entry, meId);
      if (r && (!best || r.rank >= best.rank)) best = r;
    }
    if (best) say(best.situation, best);
  }, [game, meId, say]);

  // My clock running low: panic, once per deadline.
  const deadline = myDeadline(game);
  const secs = useCountdown(deadline, clockOffset);
  const hurry = secs !== null && secs > 0 && secs < HURRY_SECS;
  const hurried = useRef<number | null>(null);
  useEffect(() => {
    if (!hurry || deadline === null || hurried.current === deadline) return;
    hurried.current = deadline;
    say('hurry', { mood: 'panic', move: 'gasp' });
  }, [hurry, deadline, say]);

  const base: AlibiMood = hurry ? 'panic' : myTurn ? 'smug' : 'shrug';

  return { mood: reaction ?? base, bubble, move, hurry, poke };
}
