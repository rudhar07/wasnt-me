'use client';

import { activeCategories, availableActions, gameCase, type CardId, type LogEntry, type PlayerId, type PlayerView } from '@wasnt-me/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { nameOf } from '@/lib/events';
import { useFewerAnimations } from '@/lib/motionPref';
import type { AlibiMood } from '../Mascot';
import { useTurnClock } from '../turn/useTurnClock';
import { isBigFind } from './bigFind';
import { pickLine, type Situation } from './lines';

/** A one-off body move. */
export type CompanionMove = 'jump' | 'spin' | 'slump' | 'gasp' | 'hop' | 'squash' | 'pump' | 'wince';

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
/** An idle fidget comes every FIDGET_MIN_MS to FIDGET_MIN_MS + FIDGET_SPREAD_MS. */
const FIDGET_MIN_MS = 12_000;
const FIDGET_SPREAD_MS = 8_000;
/** The eyes' path when Alibi looks around. */
const LOOK_AROUND = [
  { x: -3, y: 0.5 },
  { x: 3, y: -1 },
  { x: 0, y: -2 },
];
/** Commentary on other players' turns: at most this often. */
const COMMENT_EVERY_MS = 25_000;
/** Nothing has happened at the table for this long while I wait: "Kaun hoga?" */
const WAITING_MS = 30_000;
/** While my notes look solved on my turn, Alibi reminds me to accuse this often. */
const SOLVED_EVERY_MS = 20_000;
/** The "your notes point to one answer" nudge stays up longer than chatter: it's the one line that wins games. */
const SOLVED_BUBBLE_MS = 4500;
/** A new line never cuts in sooner than this after the last one; it waits its turn instead. */
const MIN_GAP_MS = 1200;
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
  /** How long the bubble stays up, if not the usual BUBBLE_MS. */
  hold?: number;
}

interface Reaction extends Say {
  situation: Situation;
  /** Higher wins when several entries arrive at once. */
  rank: number;
}

/** The cards of each category in play this game, by card. */
function categoryLookup(game: PlayerView): (card: CardId) => readonly CardId[] | undefined {
  const byCard = new Map<CardId, CardId[]>();
  for (const cat of activeCategories(gameCase(game), game.settings)) {
    const ids = cat.cards.map((k) => k.id);
    for (const id of ids) byCard.set(id, ids);
  }
  return (card) => byCard.get(card);
}

/**
 * How Alibi reacts to one new log entry, if at all. Mine come first; others get a comment now and
 * then. `notesOut`: the cards my notes cross out, so a card shown to me that nearly cracks a row
 * gets a fist-pump.
 */
export function reactionTo(game: PlayerView, entry: LogEntry, meId: PlayerId | null, notesOut?: ReadonlySet<CardId>): Reaction | null {
  const e = entry.event;
  switch (e.type) {
    case 'accused':
      if (e.correct) return null;
      // Wrong: mine is a full slump; anyone else's a quick wince (a grimace and a shudder).
      if (meId && e.player === meId) return { situation: 'wrong', mood: 'slump', move: 'slump', rank: 40 };
      return { situation: 'othersWrong', name: nameOf(game, e.player), mood: 'nervous', move: 'wince', chatter: true, rank: 10 };
    case 'couldNotDisprove':
      // Public only: a pass looks the same whether it was honest or the Leaker's lie (that's
      // secret), so the smirk is for every pass alike and never reads `e.lie`.
      if (!meId || e.player === meId) return null;
      return { situation: game.leakerMode ? 'bluff' : 'pass', name: nameOf(game, e.player), mood: 'smug', chatter: true, rank: 8 };
    case 'ranLogs':
      if (!meId || e.player === meId) return null;
      return { situation: 'sly', name: nameOf(game, e.player), mood: 'sideeye', chatter: true, rank: 6 };
    case 'disproved':
      if (meId && e.to === meId) {
        // Only the card shown to me, which I can see: a card shown to anyone else never gets this.
        if (isBigFind(game, entry, meId, categoryLookup(game), notesOut)) return { situation: 'bigClue', mood: 'fistpump', move: 'pump', rank: 31 };
        return { situation: 'clue', mood: 'triumph', move: 'spin', rank: 30 };
      }
      // I showed someone a card (not one sent for me when my clock ran out): a conspiratorial wink.
      if (meId && e.by === meId && !e.timedOut && !e.left) return { situation: 'shown', mood: 'smug', move: 'hop', rank: 25 };
      return null;
    case 'turnSkipped':
      if (meId && e.player === meId && e.reason === 'timeout') return { situation: 'timedOut', mood: 'caught', move: 'slump', rank: 35 };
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
  /** Eyes pointed somewhere for an idle look-around, or null to follow the pointer. */
  lookAt: { x: number; y: number } | null;
  /** Mid hat-tip. */
  tipHat: boolean;
  /** Tapping a foot (waiting on someone else). */
  tapFoot: boolean;
  /** Peering through the magnifier (waiting on someone else). */
  peer: boolean;
  /** Sweat drops flying: my clock nearly out, or the accusation stamp inking up. */
  sweating: boolean;
}

/** The accusation's hold-to-stamp button (mouse, touch, pen and keys all ink it by holding). */
const STAMP = '[data-testid="confirm-accuse"]';

/** Whether the accusation stamp is being held down right now. Watched from outside, so the stamp itself needs no hook. */
function useStampInking(active: boolean): boolean {
  const [inking, setInking] = useState(false);
  useEffect(() => {
    if (!active) {
      setInking(false);
      return;
    }
    const onStamp = (t: EventTarget | null) => t instanceof Element && !!t.closest(STAMP);
    const down = (e: PointerEvent) => {
      if (onStamp(e.target)) setInking(true);
    };
    const key = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && onStamp(e.target)) setInking(e.type === 'keydown');
    };
    const up = () => setInking(false);
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    document.addEventListener('keydown', key, true);
    document.addEventListener('keyup', key, true);
    window.addEventListener('blur', up);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', up, true);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('keyup', key, true);
      window.removeEventListener('blur', up);
    };
  }, [active]);
  return inking;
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
export function useCompanion(
  game: PlayerView,
  clockOffset: number,
  notesSolved: boolean,
  /** The Accuse dialog is open. */
  accusing = false,
  /** Alibi can't be seen or heard right now (a splash has the stage, or he's stepped away): hold the solved nudge until he can. */
  quiet = false,
  /** The cards my notes cross out right now. */
  notesOut?: ReadonlySet<CardId>,
): CompanionState & { poke: () => void } {
  const notesOutRef = useRef(notesOut);
  useEffect(() => {
    notesOutRef.current = notesOut;
  }, [notesOut]);
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [reaction, setReaction] = useState<AlibiMood | null>(null);
  const [move, setMove] = useState<CompanionState['move']>(null);
  const nextId = useRef(1);
  const lastBubbleAt = useRef(0);
  const lastCommentAt = useRef(0);
  const bubbleTimer = useRef<number | undefined>(undefined);
  const moodTimer = useRef<number | undefined>(undefined);
  const waitTimer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      window.clearTimeout(bubbleTimer.current);
      window.clearTimeout(moodTimer.current);
      window.clearTimeout(waitTimer.current);
    },
    [],
  );

  const say = useCallback((situation: Situation, o: Say = {}) => {
    const now = Date.now();
    if (o.chatter && now - lastBubbleAt.current < QUIET_MS) return;
    if (o.comment && now - lastCommentAt.current < COMMENT_EVERY_MS) return;
    // Two reactions back to back: let the first one be read, then show only the latest.
    window.clearTimeout(waitTimer.current);
    const wait = lastBubbleAt.current + MIN_GAP_MS - now;
    if (wait > 0 && situation !== 'tap') {
      waitTimer.current = window.setTimeout(() => say(situation, o), wait);
      return;
    }
    if (o.comment) lastCommentAt.current = now;
    lastBubbleAt.current = now;
    const id = nextId.current++;
    setBubble({ id, text: pickLine(situation, o.name) });
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), o.hold ?? BUBBLE_MS);
    if (o.mood) {
      setReaction(o.mood);
      window.clearTimeout(moodTimer.current);
      moodTimer.current = window.setTimeout(() => setReaction(null), MOOD_MS);
    }
    if (o.move) setMove({ id, kind: o.move });
  }, []);

  // Idle fidgets every 12–20s: a hop, a look around or a hat tip. With Fewer animations only
  // the eyes move. Skipped while Alibi is busy reacting.
  const still = useFewerAnimations();
  const [lookAt, setLookAt] = useState<{ x: number; y: number } | null>(null);
  const [tipHat, setTipHat] = useState(false);
  const [tapFoot, setTapFoot] = useState(false);
  const [peer, setPeer] = useState(false);
  const meIdNow = game.me?.id ?? null;
  const othersTurn = !!meIdNow && game.turn.playerId !== meIdNow && game.phase !== 'GAME_OVER';
  const waitingOnOthers = useRef(othersTurn);
  useEffect(() => {
    waitingOnOthers.current = othersTurn;
  }, [othersTurn]);
  useEffect(() => {
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    const schedule = () => later(fidget, FIDGET_MIN_MS + Math.random() * FIDGET_SPREAD_MS);
    function fidget() {
      schedule();
      if (Date.now() - lastBubbleAt.current < BUBBLE_MS + 500) return;
      // Waiting on someone else's turn: tap a foot or study the table through the glass too.
      const kinds = still ? ['look'] : waitingOnOthers.current ? ['hop', 'look', 'tip', 'tap', 'peer', 'peer'] : ['hop', 'look', 'tip'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      if (kind === 'hop') setMove({ id: nextId.current++, kind: 'hop' });
      else if (kind === 'tip') {
        setTipHat(true);
        later(() => setTipHat(false), 1200);
      } else if (kind === 'tap') {
        setTapFoot(true);
        later(() => setTapFoot(false), 1600);
      } else if (kind === 'peer') {
        setPeer(true);
        LOOK_AROUND.forEach((at, i) => later(() => setLookAt(at), 300 + i * 600));
        later(() => {
          setPeer(false);
          setLookAt(null);
        }, 300 + LOOK_AROUND.length * 600);
      } else {
        LOOK_AROUND.forEach((at, i) => later(() => setLookAt(at), i * 650));
        later(() => setLookAt(null), LOOK_AROUND.length * 650);
      }
    }
    schedule();
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      setTapFoot(false);
      setPeer(false);
    };
  }, [still]);

  // Tapped: a squashy jump and a random line, always (the player asked for it).
  const poke = useCallback(() => {
    say('tap', { mood: Math.random() < 0.5 ? 'smug' : 'triumph', move: 'squash' });
  }, [say]);

  const meId = game.me?.id ?? null;
  const myTurn = !!meId && game.turn.playerId === meId && (game.phase === 'TURN' || game.phase === 'POST_THEORY');

  // Notes down to one card per category, on my turn with an accusation to make: pop up and say
  // so (once per turn, held until nothing else has the stage), then a gentle reminder every ~20s
  // until I accuse or the turn ends. Never on someone else's turn, when it can't be acted on; a
  // turn that starts with the notes solved gets this instead of the usual "your move".
  const accuseNow = availableActions(game).accuse;
  // (Not while the Accuse dialog is already open: he's gulping along with me there.)
  const solvedNow = notesSolved && myTurn && accuseNow && !accusing;
  const turnKey = `${game.gameId}:${game.turn.number}`;
  const nudgedTurn = useRef<string | null>(null);
  useEffect(() => {
    if (!notesSolved) nudgedTurn.current = null;
  }, [notesSolved]);
  useEffect(() => {
    if (!solvedNow || quiet) return;
    if (nudgedTurn.current !== turnKey) {
      nudgedTurn.current = turnKey;
      say('solved', { mood: 'triumph', move: 'jump', hold: SOLVED_BUBBLE_MS });
    }
    const id = window.setInterval(() => say('solved', { mood: 'triumph', move: 'hop', chatter: true, hold: SOLVED_BUBBLE_MS }), SOLVED_EVERY_MS);
    return () => window.clearInterval(id);
  }, [solvedNow, quiet, turnKey, say]);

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
    let best: Reaction | null = null;
    for (const entry of fresh) {
      const r = reactionTo(game, entry, meId, notesOutRef.current);
      if (r && (!best || r.rank >= best.rank)) best = r;
    }
    // My turn with the notes solved: the solved nudge speaks instead.
    if (best && !(best.situation === 'myTurn' && solvedNow)) say(best.situation, best);
  }, [game, meId, say, solvedNow]);

  // My clock running low: panic, once per deadline.
  const deadline = myDeadline(game);
  const secs = useTurnClock(deadline, clockOffset);
  const hurry = secs !== null && secs > 0 && secs < HURRY_SECS;
  const hurried = useRef<number | null>(null);
  useEffect(() => {
    if (!hurry || deadline === null || hurried.current === deadline) return;
    hurried.current = deadline;
    say('hurry', { mood: 'panic', move: 'gasp' });
  }, [hurry, deadline, say]);

  // About to accuse: a gulp as the dialog opens, then a sweaty grimace while it's up and
  // full panic while the stamp inks.
  const inking = useStampInking(accusing);
  useEffect(() => {
    if (accusing) say('accuse', { mood: 'nervous', move: 'gasp' });
  }, [accusing, say]);
  useEffect(() => {
    if (inking) say('stamping', { mood: 'panic' });
  }, [inking, say]);

  const base: AlibiMood = inking || hurry ? 'panic' : accusing ? 'nervous' : myTurn ? 'smug' : 'shrug';
  // While accusing the dialog's mood wins over any leftover reaction.
  const mood = inking ? 'panic' : accusing ? (reaction === 'panic' ? 'panic' : 'nervous') : (reaction ?? base);

  return { mood, bubble, move, hurry: hurry || inking, sweating: hurry || inking || accusing, lookAt, tipHat, tapFoot, peer, poke };
}
