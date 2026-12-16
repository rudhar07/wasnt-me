import {
  findCard,
  gameCase,
  type CardId,
  type CategoryId,
  type GameOverReason,
  type HindsightResult,
  type PlayerId,
  type PlayerView,
  type Selection,
} from '@wasnt-me/engine';
import { fenceName } from './events';

// "How it was solved": the whole case, step by step, once every secret is out. Built only from the
// end-of-game PlayerView, which (once the case is closed and any Leaker vote is in) carries every
// hand, every card that was shown and every log question. Older servers don't send those: the
// replay then says "a card" / "ran the logs" instead of guessing.

/** One player's answer to a theory, in the order they were asked. */
export type ReplayAnswer =
  | { player: PlayerId; did: 'pass' }
  /** Leaker mode: said they couldn't, but could. `held`: the theory's cards in their hand (empty if hands aren't known). */
  | { player: PlayerId; did: 'lie'; held: CardId[] }
  /** `card` is null when this server didn't send it. `picked`: chosen for them (timer ran out, or they left). */
  | { player: PlayerId; did: 'showed'; card: CardId | null; picked: 'timedOut' | 'left' | null };

interface StepBase {
  turn: number;
  /** Players who, by Hindsight, first had enough to prove the answer as of this step. */
  solvable: PlayerId[];
}

export interface ReplayOpen extends StepBase {
  kind: 'open';
  faceUp: CardId[];
  first: PlayerId | null;
}
export interface ReplayTheory extends StepBase {
  kind: 'theory';
  player: PlayerId;
  theory: Selection;
  answers: ReplayAnswer[];
  /** Nobody showed a card (lies included). */
  unanswered: boolean;
  /** Never finished going round: the theorist left, or the game ended, first. */
  cut: 'left' | 'ended' | null;
  /** How many of its cards were the answer. */
  right: number;
  /** Answer cards that no theory or accusation had named before this one. */
  firstNamed: CardId[];
}
export interface ReplayLogs extends StepBase {
  kind: 'logs';
  player: PlayerId;
  /** Missing when this server didn't send the question. */
  category: CategoryId | null;
  attr: string | null;
  answer: boolean | null;
}
export interface ReplayAccusation extends StepBase {
  kind: 'accusation';
  player: PlayerId;
  accusation: Selection;
  correct: boolean;
  right: number;
  firstNamed: CardId[];
  penalty: 'pip' | 'lockedOut' | null;
  /** On a PIP: how many turns it had to sit out. */
  pipTurns: number | null;
}
export interface ReplayLeft extends StepBase {
  kind: 'left';
  player: PlayerId;
  cards: CardId[];
}
export interface ReplayEnd extends StepBase {
  kind: 'end';
  reason: GameOverReason;
  winner: PlayerId | null;
  answer: Selection;
  /** Per answer card: the turn and player of the first theory or accusation that named it (null: never named). */
  named: Array<{ category: CategoryId; card: CardId; turn: number | null; player: PlayerId | null; times: number }>;
}

export type ReplayStep = ReplayOpen | ReplayTheory | ReplayLogs | ReplayAccusation | ReplayLeft | ReplayEnd;

/** Where a card spent the game. */
export type Holder = { kind: 'answer' } | { kind: 'table' } | { kind: 'hand'; player: PlayerId };

export interface Replay {
  /** The case is closed and every secret is out (in Leaker mode, the vote has closed). */
  ready: boolean;
  steps: ReplayStep[];
  /** Every player's hand, in seat order. `cards` is null when this server didn't send it. */
  hands: Array<{ player: PlayerId; cards: CardId[] | null }>;
  faceUp: CardId[];
  answer: Selection;
  /** Where each card was all game, for every card we know about. */
  holders: Record<CardId, Holder>;
}

/** The replay is only honest once the case is closed and any Leaker vote is in. */
export function replayReady(game: PlayerView): boolean {
  return game.phase === 'GAME_OVER' && !!game.answer && !game.vote?.open;
}

/** A player's whole hand, if this view has it: everyone's at the end, a leaver's, or your own. */
function handOf(game: PlayerView, id: PlayerId): CardId[] | null {
  const p = game.players.find((x) => x.id === id);
  if (p?.finalHand) return p.finalHand;
  if (p?.revealedHand) return p.revealedHand;
  if (game.me?.id === id) return game.me.hand;
  return null;
}

/**
 * Turn the end-of-game view into a list of steps: the deal, each theory with everyone it went
 * round, each log run, accusation and departure, and the verdict. `hindsight` (from the room)
 * marks the step where each player first had enough to prove the answer.
 */
export function buildReplay(game: PlayerView, hindsight: readonly HindsightResult[] | null = null): Replay {
  const answer: Selection = game.answer ?? {};
  const answerCards = new Set(Object.values(answer));
  const hands = game.players.map((p) => ({ player: p.id, cards: handOf(game, p.id) }));
  const holders: Record<CardId, Holder> = {};
  for (const id of game.faceUp) holders[id] = { kind: 'table' };
  for (const h of hands) for (const id of h.cards ?? []) holders[id] = { kind: 'hand', player: h.player };
  for (const id of answerCards) holders[id] = { kind: 'answer' };

  const rightOf = (sel: Selection) => game.categories.filter((cat) => answer[cat] && sel[cat] === answer[cat]).length;
  const named = new Map<CardId, { turn: number; player: PlayerId; times: number }>();
  const markNamed = (sel: Selection, turn: number, player: PlayerId): CardId[] => {
    const first: CardId[] = [];
    for (const cat of game.categories) {
      const id = sel[cat];
      if (!id || !answerCards.has(id)) continue;
      const seen = named.get(id);
      if (seen) seen.times += 1;
      else {
        named.set(id, { turn, player, times: 1 });
        first.push(id);
      }
    }
    return first;
  };

  const steps: ReplayStep[] = [];
  let theory: ReplayTheory | null = null;
  let firstPlayer: PlayerId | null = null;
  for (const { event: e, turn } of game.log) {
    switch (e.type) {
      case 'gameStarted':
        firstPlayer = e.firstPlayer;
        break;
      case 'turnStarted':
        // A theory can't outlive its turn.
        theory = null;
        break;
      case 'theory':
        theory = {
          kind: 'theory',
          turn,
          solvable: [],
          player: e.player,
          theory: { ...e.theory },
          answers: [],
          unanswered: false,
          cut: null,
          right: rightOf(e.theory),
          firstNamed: markNamed(e.theory, turn, e.player),
        };
        steps.push(theory);
        break;
      case 'couldNotDisprove':
        if (!theory) break;
        if (e.lie) {
          const hand = handOf(game, e.player) ?? [];
          const named = new Set(Object.values(theory.theory));
          theory.answers.push({ player: e.player, did: 'lie', held: hand.filter((id) => named.has(id)) });
        } else theory.answers.push({ player: e.player, did: 'pass' });
        break;
      case 'disproved':
        if (!theory) break;
        theory.answers.push({ player: e.by, did: 'showed', card: e.card ?? null, picked: e.left ? 'left' : e.timedOut ? 'timedOut' : null });
        theory = null;
        break;
      case 'nobodyDisproved':
        if (!theory) break;
        theory.unanswered = true;
        theory = null;
        break;
      case 'ranLogs':
        steps.push({
          kind: 'logs',
          turn,
          solvable: [],
          player: e.player,
          category: e.category ?? null,
          attr: e.attr ?? null,
          answer: e.answer ?? null,
        });
        break;
      case 'accused':
        steps.push({
          kind: 'accusation',
          turn,
          solvable: [],
          player: e.player,
          accusation: { ...e.accusation },
          correct: e.correct,
          right: rightOf(e.accusation),
          firstNamed: markNamed(e.accusation, turn, e.player),
          penalty: null,
          pipTurns: null,
        });
        break;
      case 'pip':
      case 'lockedOut': {
        for (let i = steps.length - 1; i >= 0; i--) {
          const s = steps[i]!;
          if (s.kind === 'accusation' && s.player === e.player) {
            s.penalty = e.type;
            if (e.type === 'pip') s.pipTurns = e.turns;
            break;
          }
        }
        break;
      }
      case 'playerLeft':
        // The theorist walking out mid-question drops the question: nobody else is asked.
        if (theory && theory.player === e.player) {
          theory.cut = 'left';
          theory = null;
        }
        steps.push({ kind: 'left', turn, solvable: [], player: e.player, cards: [...e.cards] });
        break;
      case 'gameOver':
        if (theory) theory.cut = 'ended';
        theory = null;
        steps.push({
          kind: 'end',
          turn,
          solvable: [],
          reason: e.reason,
          winner: e.winner,
          answer: { ...e.answer },
          named: game.categories.flatMap((cat) => {
            const card = e.answer[cat];
            if (!card) return [];
            const n = named.get(card);
            return [{ category: cat, card, turn: n?.turn ?? null, player: n?.player ?? null, times: n?.times ?? 0 }];
          }),
        });
        break;
      default:
        break;
    }
  }
  steps.unshift({ kind: 'open', turn: 0, solvable: [], faceUp: [...game.faceUp], first: firstPlayer });

  // Hindsight: the last step of the turn in which it became provable. The right accusation and the
  // verdict never count: they teach nobody anything (Hindsight stops before them too).
  for (const h of hindsight ?? []) {
    if (h.solvableTurn === null) continue;
    let at = 0;
    for (let i = 1; i < steps.length; i++) {
      const s = steps[i]!;
      if (s.kind !== 'end' && !(s.kind === 'accusation' && s.correct) && s.turn <= h.solvableTurn) at = i;
    }
    steps[at]!.solvable.push(h.player);
  }

  return { ready: replayReady(game), steps, hands, faceUp: [...game.faceUp], answer: { ...answer }, holders };
}

// ---------------------------------------------------------------------------
// The words for each step: what's on screen, and what a screen reader reads.
// ---------------------------------------------------------------------------

export interface StepText {
  /** Typed heading, e.g. "Turn 3 · Priya's theory". */
  heading: string;
  /** Plain sentences, in reading order. */
  lines: string[];
}

function list(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * `holders` (from buildReplay) adds a line saying where each card a theory or accusation named
 * was all game: the case file, someone's hand, or face-up on the table.
 */
export function stepText(
  game: PlayerView,
  step: ReplayStep,
  meId: PlayerId | null = game.me?.id ?? null,
  holders: Record<CardId, Holder> | null = null,
): StepText {
  const c = gameCase(game);
  const name = (id: PlayerId | null) => {
    if (id && id === meId) return 'You';
    return fenceName(game.players.find((p) => p.id === id)?.name ?? 'Someone');
  };
  const whose = (id: PlayerId) => (id === meId ? 'Your' : `${name(id)}’s`);
  const card = (id: CardId) => findCard(c, id)?.name ?? id;
  const sel = (s: Selection) => list(game.categories.map((cat) => (s[cat] ? card(s[cat]!) : '?')));
  const total = game.categories.length;
  const where = (s: Selection): string[] => {
    if (!holders) return [];
    const parts = game.categories.flatMap((cat) => {
      const id = s[cat];
      const h = id ? holders[id] : undefined;
      if (!id || !h) return [];
      // A hand whose player left the game went face-up for everyone then: say so, or it reads as hidden all game.
      if (h.kind !== 'hand') return [`${card(id)} ${h.kind === 'answer' ? 'in the case file (the answer)' : 'face-up on the table'}`];
      const you = h.player === meId;
      const gone = game.players.some((p) => p.id === h.player && p.left) ? `, face-up once ${you ? 'you' : name(h.player)} left` : '';
      const at = `${you ? 'in your hand' : `in ${name(h.player)}’s hand`}${gone}`;
      return [`${card(id)} ${at}`];
    });
    return parts.length ? [`Where they were: ${list(parts)}.`] : [];
  };
  const solvableLines = step.solvable.map((p) => `From here, ${p === meId ? 'you' : name(p)} had enough to prove the answer (Hindsight).`);

  switch (step.kind) {
    case 'open': {
      const lines = [
        step.faceUp.length ? `Face-up on the table for everyone: ${list(step.faceUp.map(card))}.` : 'No cards were face-up on the table.',
        'The answer went into the sealed case file. It was never in anyone’s hand, so nobody could ever show it.',
      ];
      // Even deal: say which spare cards were in play, so a seventh suspect isn't a surprise.
      if (game.extras?.length) lines.splice(1, 0, `Even deal added ${list(game.extras.map(card))}, so everyone held the same number of cards.`);
      if (step.first) lines.push(`${name(step.first)} went first.`);
      return { heading: 'The deal', lines: [...lines, ...solvableLines] };
    }
    case 'theory': {
      const lines = [`${name(step.player)} asked: ${sel(step.theory)}.`];
      for (const a of step.answers) {
        const who = name(a.player);
        const you = a.player === meId;
        if (a.did === 'pass') lines.push(`${who} couldn’t disprove it.`);
        else if (a.did === 'lie') {
          const held = a.held.length ? ` ${you ? 'You' : 'They'} had ${list(a.held.map(card))}.` : '';
          lines.push(`${who} said ${you ? 'you' : 'they'} couldn’t disprove it. A lie: ${you ? 'you were' : `${who} was`} the Leaker.${held}`);
        } else {
          const late = a.picked === 'left' ? ' (picked at random: they left)' : a.picked === 'timedOut' ? ' (picked at random: time ran out)' : '';
          lines.push(a.card ? `${who} showed ${card(a.card)}.${late}` : `${who} showed a card.${late}`);
        }
      }
      if (step.unanswered) lines.push(step.answers.some((a) => a.did === 'lie') ? 'Nobody showed a card.' : 'Nobody could disprove it.');
      // Cut short: say so, or the round reads as if the rest of the table was never there.
      else if (step.cut === 'left') lines.push(`${name(step.player)} left before anyone ${step.answers.length ? 'else ' : ''}answered it.`);
      else if (step.cut === 'ended') lines.push('The game ended before anyone answered it.');
      lines.push(`${step.right} of ${total} right.`, ...where(step.theory));
      if (step.firstNamed.length) lines.push(`First time anyone named ${list(step.firstNamed.map(card))}, the answer.`);
      return { heading: `Turn ${step.turn} · ${whose(step.player)} theory`, lines: [...lines, ...solvableLines] };
    }
    case 'logs': {
      const q = step.category && step.attr ? c.categories.find((k) => k.id === step.category)?.attributes.find((a) => a.id === step.attr)?.question : undefined;
      const line = q && step.answer !== null ? `${name(step.player)} ran the logs: “${q}” ${step.answer ? 'YES' : 'NO'}.` : `${name(step.player)} ran the logs.`;
      return { heading: `Turn ${step.turn} · Logs`, lines: [line, ...solvableLines] };
    }
    case 'accusation': {
      const lines = [`${name(step.player)} accused: ${sel(step.accusation)}.`];
      if (step.correct) lines.push('Right. Case closed.');
      else {
        const skip = step.pipTurns ? `the next ${step.pipTurns === 1 ? 'turn' : `${step.pipTurns} turns`}` : 'the next turns';
        const penalty = step.penalty === 'lockedOut' ? ' Out of accusations.' : step.penalty === 'pip' ? ` Had to sit out ${skip}.` : '';
        lines.push(`Wrong: ${step.right} of ${total} right.${penalty}`, ...where(step.accusation));
      }
      if (step.firstNamed.length) lines.push(`First time anyone named ${list(step.firstNamed.map(card))}, the answer.`);
      return { heading: `Turn ${step.turn} · Accusation`, lines: [...lines, ...solvableLines] };
    }
    case 'left':
      return {
        heading: `Turn ${step.turn} · ${name(step.player)} left`,
        lines: [`${name(step.player)} left the game. ${step.player === meId ? 'Your' : 'Their'} cards went face-up: ${list(step.cards.map(card))}.`, ...solvableLines],
      };
    case 'end': {
      const verdict =
        step.reason === 'solved'
          ? `${name(step.winner)} cracked it on turn ${step.turn}.`
          : step.reason === 'cold'
            ? 'Everyone ran out of accusations. The case went cold.'
            : 'Not enough people were left to investigate.';
      const lines = [verdict, `The answer: ${sel(step.answer)}. All game it sat in the sealed case file.`];
      for (const n of step.named) {
        lines.push(
          n.turn === null
            ? `Nobody ever named ${card(n.card)} in a theory or accusation.`
            : `${card(n.card)}: first named on turn ${n.turn} by ${n.player === meId ? 'you' : name(n.player)}, ${n.times} time${n.times === 1 ? '' : 's'} in all.`,
        );
      }
      return { heading: 'The verdict', lines };
    }
  }
}
