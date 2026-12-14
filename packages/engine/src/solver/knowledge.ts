// What one player knows, built ONLY from their own PlayerView (so it can never use secrets).
import type { CardId, CategoryId, ClueLogic, LogEntry, PlayerId, PlayerView, Selection } from '../types';

export interface Knowledge {
  caseId: string;
  /** Spare cards in play (Even deal). */
  extras?: CardId[];
  categories: CategoryId[];
  me: PlayerId;
  myHand: CardId[];
  faceUp: CardId[];
  /** Everyone at the table (seat order), including me. */
  players: PlayerId[];
  handSize: Record<PlayerId, number>;
  /** Cards known to be in a player's hand (shown to me, or turned face-up when they left). */
  has: Record<PlayerId, CardId[]>;
  /** Cards known NOT to be in a player's hand (they couldn't disprove a theory naming them). */
  hasNone: Record<PlayerId, CardId[]>;
  /** A player holds at least one of these (they disproved someone else's theory). */
  hasOneOf: Array<{ player: PlayerId; cards: CardId[] }>;
  /** Combinations ruled out by wrong accusations. */
  notAnswers: Selection[];
  /** My clues. */
  clues: ClueLogic[];
  /** My "Run the logs" answers. */
  facts: Array<{ category: CategoryId; attr: string; value: boolean }>;
  /** Replay bookkeeping: the theory currently being resolved. */
  theory: Selection | null;
  /**
   * Leaker mode: any "couldn't disprove" might be a lie, so (unless I am the Leaker and know
   * everyone else is honest) those claims are treated as unknown.
   */
  distrustCantDisprove: boolean;
}

/** Knowledge at the very start of the game (hand, face-up cards, clues). */
export function initialKnowledge(view: PlayerView): Knowledge {
  if (!view.me) throw new Error('Spectators have no knowledge to replay');
  const me = view.me.id;
  const k: Knowledge = {
    caseId: view.caseId,
    extras: [...(view.extras ?? [])],
    categories: [...view.categories],
    me,
    myHand: [...view.me.hand],
    faceUp: [...view.faceUp],
    players: view.players.map((p) => p.id),
    handSize: Object.fromEntries(view.players.map((p) => [p.id, p.handCount])),
    has: {},
    hasNone: {},
    hasOneOf: [],
    notAnswers: [],
    clues: view.me.clues.map(({ sender: _sender, ...logic }) => logic as ClueLogic),
    facts: [],
    theory: null,
    distrustCantDisprove: view.leakerMode && !view.me.isLeaker,
  };
  for (const p of k.players) {
    k.has[p] = [];
    k.hasNone[p] = [];
  }
  return k;
}

/**
 * Fold one (already redacted) log entry into the knowledge. Returns true if it added a constraint.
 * The entry must come from this player's own view so secret fields are only present when allowed.
 */
export function absorb(k: Knowledge, entry: LogEntry): boolean {
  const e = entry.event;
  const theoryCards = (): CardId[] => (k.theory ? Object.values(k.theory) : []);
  switch (e.type) {
    case 'theory':
      k.theory = { ...e.theory };
      return false;
    case 'couldNotDisprove':
      if (e.player === k.me || k.distrustCantDisprove) return false;
      k.hasNone[e.player] = [...new Set([...(k.hasNone[e.player] ?? []), ...theoryCards()])];
      return true;
    case 'disproved':
      if (e.by === k.me) return false;
      if (e.to === k.me && e.card) {
        k.has[e.by] = [...new Set([...(k.has[e.by] ?? []), e.card])];
        return true;
      }
      k.hasOneOf.push({ player: e.by, cards: theoryCards() });
      return true;
    case 'accused':
      if (e.correct) return false;
      k.notAnswers.push({ ...e.accusation });
      return true;
    case 'playerLeft':
      if (e.player === k.me) return false;
      k.has[e.player] = [...new Set([...(k.has[e.player] ?? []), ...e.cards])];
      return true;
    case 'ranLogs':
      if (e.player !== k.me || e.category === undefined || e.attr === undefined || e.answer === undefined) return false;
      k.facts.push({ category: e.category, attr: e.attr, value: e.answer });
      return true;
    default:
      return false;
  }
}
