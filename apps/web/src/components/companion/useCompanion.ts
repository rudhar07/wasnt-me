'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AlibiMood } from '../Mascot';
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

interface Say {
  /** Mood to hold for a moment. */
  mood?: AlibiMood;
  move?: CompanionMove;
  /** Low-priority lines are dropped if Alibi spoke recently. */
  chatter?: boolean;
  name?: string;
}

export interface CompanionState {
  mood: AlibiMood;
  bubble: Bubble | null;
  move: { id: number; kind: CompanionMove } | null;
}

/**
 * Everything Alibi does on the game screen: what mood it's in, what it's saying, and which
 * one-off move to play next. Presentation only.
 */
export function useCompanion(game: PlayerView): CompanionState & { poke: () => void } {
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [reaction, setReaction] = useState<AlibiMood | null>(null);
  const [move, setMove] = useState<CompanionState['move']>(null);
  const nextId = useRef(1);
  const lastBubbleAt = useRef(0);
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
  const base: AlibiMood = myTurn ? 'smug' : 'shrug';

  return { mood: reaction ?? base, bubble, move, poke };
}
