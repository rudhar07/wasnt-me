// Plain-data types shared by the engine, the server and the web client.
// Everything here must be JSON-serialisable.

export type CardId = string;
export type CategoryId = string;
export type PlayerId = string;

/** One card per category, keyed by category id. Used for theories, accusations and the answer. */
export type Selection = Record<CategoryId, CardId>;

// ---------------------------------------------------------------------------
// Case data (themes are data, not code)
// ---------------------------------------------------------------------------

export interface Card {
  id: CardId;
  /** Full display name, e.g. "The Intern". */
  name: string;
  /** Short name used in one-line theory text, e.g. "Intern". */
  short: string;
  emoji: string;
  /** Fragment used in the reveal sentence and clues, e.g. "force-pushed to main" or "in the Server Room". */
  phrase: string;
  /** Noun phrase for use mid-sentence, e.g. "the Intern", "the Friday deploy". */
  ref: string;
  /**
   * A short in-world riddle that stands in for `ref` in dealt tips, e.g. "the one on a three-month
   * stipend" for the Intern. A noun phrase like `ref` (no commas, no closing full stop) that fits
   * no other card in its row.
   */
  riddle?: string;
  /** Yes/no attributes (keys must match the category's attribute ids). */
  attrs: Record<string, boolean>;
  /**
   * A spare card, only in play when Even deal needs it to share the cards out evenly
   * (see `gameCase`). Each category has at most one.
   */
  extra?: boolean;
}

export interface AttributeDef {
  id: string;
  /** "Run the logs" question, e.g. "Was the culprit technical?" */
  question: string;
  /** Short name of the trait, shown with the cards a YES covers in the logs dialog, e.g. "had prod access". */
  label?: string;
  /** In-world clue copy for when the answer has this attribute (yes) or not (no). */
  clue: { yes: string; no: string };
  /**
   * Short clauses for tips that tie two traits together ("either … or …"), e.g.
   * { yes: 'the culprit had prod access', no: 'the culprit had no prod access' }.
   */
  fact?: { yes: string; no: string };
}

export interface Category {
  id: CategoryId;
  label: string;
  /** Optional categories can be switched off in the lobby (e.g. When). */
  optional: boolean;
  cards: Card[];
  attributes: AttributeDef[];
  /**
   * How clues talk about one card of this category. Tokens: {ref}, {phrase}.
   * `is` = "the answer is this card" (e.g. "it was {ref}"), `isNot` = the negation (e.g. "it wasn't {ref}").
   */
  clueForms: {
    is: string;
    isNot: string;
    /** "it was one of these" shortlists. Token: {list} (card refs joined with commas and "or"). Default "it was {list}". */
    oneOf?: string;
    /**
     * `is` / `isNot` for a card named by its riddle (token {ref}). Default: `is` / `isNot` above when
     * they use {ref}, else "it was {ref}" / "it wasn't {ref}".
     */
    riddle?: { is: string; isNot: string };
  };
  /** The cards are listed in time order (When), so tips can say "it happened before Lunch". */
  ordered?: boolean;
}

export interface Case {
  id: string;
  title: string;
  /** One-paragraph story shown in the lobby and on the board. */
  story: string;
  categories: Category[];
  reveal: {
    /** Sentence template with {categoryId} tokens, e.g. "{who} {how} {where} {when}." */
    template: string;
    /** Headline shown on the reveal screen when the case is solved. */
    headline: string;
    /** Title of the fake report on the reveal screen, e.g. "Incident report". */
    reportTitle: string;
    /** Label before the reveal sentence, e.g. "Root cause". */
    causeLabel: string;
    /** One jokey closing line for the report. */
    footnote: string;
  };
  /** In-world chat channel the clues arrive in, e.g. "#incident-2am". */
  chatChannel: string;
  /** In-world chat handles used for clues. */
  clueSenders: string[];
  /**
   * How each sender talks: a few openers and sign-offs, one of each picked per tip ('' = none).
   * Bodies start lower-case, so an opener ends with ", " or ": ". A sign-off starts with a space.
   */
  senderVoices?: Record<string, { open: string[]; close: string[] }>;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

/**
 * How much the notebook fills in by itself. `guided` (for first games) also writes in everything
 * that follows from what you've seen, with the reason beside it; `rookie` marks your hand and the
 * cards shown to you; `detective` only your hand.
 */
export type NotebookMode = 'guided' | 'rookie' | 'detective';
export const NOTEBOOK_MODES: readonly NotebookMode[] = ['guided', 'rookie', 'detective'];
/**
 * How hard the dealt tips are to read. `easy`: direct cross-offs (a trait, two cards, a shortlist)
 * that name the cards outright and rule out a bit more. `medium`: tips to work out, but naming the
 * cards outright. `hard`: tips to work out, naming cards by riddles.
 */
export type TipLevel = 'easy' | 'medium' | 'hard';
export const TIP_LEVELS: readonly TipLevel[] = ['easy', 'medium', 'hard'];
export const TURN_SECONDS_OPTIONS = [30, 45, 60, 0] as const;
export type TurnSeconds = (typeof TURN_SECONDS_OPTIONS)[number];

export interface Settings {
  caseId: string;
  /** Include the case's optional categories (Postmortem: When). */
  includeOptional: boolean;
  notebookMode: NotebookMode;
  /** 0 means the turn timer is off. */
  turnSeconds: TurnSeconds;
  /** Phase 3. Always false for now. */
  leakerMode: boolean;
  /**
   * Add spare cards (at most one per category) so every hand is the same size and no card is
   * left face-up. Older rooms without the field are treated as on.
   */
  evenDeal: boolean;
  /** How hard the tips are to read. Older rooms without the field deal hard tips (as they always did). */
  tipLevel?: TipLevel;
}

// ---------------------------------------------------------------------------
// Players
// ---------------------------------------------------------------------------

export interface Avatar {
  emoji: string;
  color: string;
  /** Computer players only: which robot drawing to show (see BOT_GLYPHS in the server protocol). */
  glyph?: string;
}

export type BotLevel = 'easy' | 'sharp';

export interface PlayerInit {
  id: PlayerId;
  name: string;
  avatar: Avatar;
  /** Set for computer players. */
  bot?: BotLevel | null;
}

// ---------------------------------------------------------------------------
// Clues (true statements about the answer, delivered as in-world chat messages)
// ---------------------------------------------------------------------------

export interface CardRef {
  category: CategoryId;
  card: CardId;
}

export type ClueType = 'ATTRIBUTE' | 'DOUBLE_NO' | 'PAIR_NOT' | 'IF_THEN' | 'ONE_OF' | 'TIME_ORDER' | 'EITHER';

/** One trait of one category's answer card, e.g. { category: 'who', attr: 'senior', value: true }. */
export interface TraitRef {
  category: CategoryId;
  attr: string;
  value: boolean;
}

export type ClueLogic =
  /** answer[category] has attrs[attr] === value */
  | { type: 'ATTRIBUTE'; category: CategoryId; attr: string; value: boolean }
  /** answer[category] is neither of two cards */
  | { type: 'DOUBLE_NO'; category: CategoryId; cards: [CardId, CardId] }
  /** not (answer[a.category] == a.card and answer[b.category] == b.card) */
  | { type: 'PAIR_NOT'; a: CardRef; b: CardRef }
  /** answer[a.category] != a.card or answer[b.category] == b.card */
  | { type: 'IF_THEN'; a: CardRef; b: CardRef }
  /** answer[category] is one of these cards (a shortlist, never the whole category) */
  | { type: 'ONE_OF'; category: CategoryId; cards: CardId[] }
  /** answer[category] comes before (or after) `card` in the category's time order */
  | { type: 'TIME_ORDER'; category: CategoryId; card: CardId; before: boolean }
  /** at least one of two traits (of two different categories) holds */
  | { type: 'EITHER'; a: TraitRef; b: TraitRef };

/** `v` picks the wording (see clueText); clues without it read the plain way. */
export type Clue = ClueLogic & {
  sender: string;
  v?: number;
  /** Names its cards outright rather than by their riddles (easy and medium tips). */
  plain?: boolean;
};

export interface GamePlayer extends PlayerInit {
  bot: BotLevel | null;
  hand: CardId[];
  /** Private clues dealt at setup. Secret to this player. */
  clues: Clue[];
  /** How many times this player has run the logs. */
  logsUsed: number;
  /** Turns still to skip because of a wrong accusation. */
  pipTurns: number;
  wrongAccusations: number;
  /** Gone for good: hand is face-up and they are out of the turn order. */
  left: boolean;
}

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

export type Phase = 'LOBBY' | 'TURN' | 'AWAITING_DISPROVE' | 'POST_THEORY' | 'GAME_OVER';

export interface TurnState {
  playerId: PlayerId;
  /** 1-based count of turns actually started (PIP skips don't count). */
  number: number;
  /** Epoch ms when the active player's time runs out, or null if no timer applies. */
  deadline: number | null;
}

export interface PendingDisprove {
  theorist: PlayerId;
  theory: Selection;
  disprover: PlayerId;
  /** The disprover's cards that match the theory. Secret to the disprover. */
  validCards: CardId[];
  startedAt: number;
  /**
   * The full disprove window in ms, as everyone else sees it (startedAt + window). Longer than
   * DISPROVE_SECONDS while the opening briefing is up (see GameState.briefingUntil). Absent = the plain window.
   */
  window?: number;
  /** Real deadline. For a single valid card this is a short random delay (see DECISIONS.md). */
  deadline: number;
  /** True when the card will be chosen automatically (exactly one valid card). Secret. */
  auto: boolean;
  /** Leaker mode: the disprover is the Leaker and may pretend they can't. Secret. */
  canLie: boolean;
  /**
   * Leaker mode: when a "couldn't disprove" from this player would go public, drawn the same
   * way for an honest pass and for the Leaker, so a lie can't be told apart by its timing. Secret.
   */
  passAt?: number;
  /** Leaker mode: the Leaker may pretend until this time (no honest pass ever ends later). Secret. */
  lieUntil?: number;
  /** The Leaker has pretended; the lie goes public at `deadline`. Secret. */
  lied?: boolean;
}

export interface LastTheory {
  theorist: PlayerId;
  theory: Selection;
  disprover: PlayerId | null;
  /** Secret to the theorist and the disprover. */
  card: CardId | null;
}

export type GameOverReason = 'solved' | 'cold' | 'abandoned';

export interface GameResult {
  reason: GameOverReason;
  winner: PlayerId | null;
}

export type GameEvent =
  | { type: 'gameStarted'; firstPlayer: PlayerId; faceUp: CardId[] }
  | { type: 'turnStarted'; player: PlayerId; turn: number }
  | { type: 'turnSkipped'; player: PlayerId; reason: 'timeout' | 'pip' | 'away'; pipLeft?: number }
  /**
   * `left`: the active player left the game (always right after their `playerLeft`), so there's
   * nothing more to say. Older clients ignore reasons they don't know, so it shows no line.
   */
  | { type: 'turnEnded'; player: PlayerId; reason: 'done' | 'timeout' | 'away' | 'left' }
  | { type: 'theory'; player: PlayerId; theory: Selection }
  /** `lie` is secret to the Leaker until voting closes. */
  | { type: 'couldNotDisprove'; player: PlayerId; lie?: boolean }
  /**
   * `card` is secret to `by` and `to`. `timedOut` is public: the disprover didn't answer in time.
   * `left` is public: the disprover left the game, so a card was picked for them.
   */
  | { type: 'disproved'; by: PlayerId; to: PlayerId; card?: CardId; timedOut?: boolean; left?: boolean }
  | { type: 'nobodyDisproved'; player: PlayerId }
  /** `category`, `attr` and `answer` are secret to `player`. Everyone else sees "X ran the logs." */
  | { type: 'ranLogs'; player: PlayerId; category?: CategoryId; attr?: string; answer?: boolean }
  | { type: 'accused'; player: PlayerId; accusation: Selection; correct: boolean }
  | { type: 'pip'; player: PlayerId; turns: number }
  | { type: 'lockedOut'; player: PlayerId }
  | { type: 'playerLeft'; player: PlayerId; cards: CardId[] }
  | { type: 'gameOver'; reason: GameOverReason; winner: PlayerId | null; answer: Selection }
  /** Leaker mode: votes are in, the Leaker is revealed and points are final. */
  | { type: 'voteClosed'; leaker: PlayerId; votes: Record<PlayerId, PlayerId>; scores: Record<PlayerId, number> };

export type GameEventType = GameEvent['type'];

export interface LogEntry {
  seq: number;
  /** Turn number the event happened in. */
  turn: number;
  event: GameEvent;
  /**
   * Fields of `event` that only the listed players may see. Everyone sees them once secrets are
   * revealed (game over, and the Leaker vote closed). `revealAtEnd` is kept for older saved games
   * and changes nothing now: every secret is revealed at the end.
   */
  secret?: { for: PlayerId[]; fields: string[]; revealAtEnd?: boolean };
}

export interface VoteState {
  open: boolean;
  deadline: number | null;
  /** voter -> suspect */
  votes: Record<PlayerId, PlayerId>;
  /**
   * Players who left while the vote was open: no longer waited for. They aren't marked `left`,
   * so their hand stays hidden (it could out the Leaker before the vote closes).
   */
  gone?: PlayerId[];
}

export interface GameState {
  id: string;
  caseId: string;
  settings: Settings;
  /** Active category ids, in case order. */
  categories: CategoryId[];
  phase: Phase;
  /** Seat order (clockwise). */
  players: GamePlayer[];
  faceUp: CardId[];
  /** Spare cards Even deal put in play this game (public). Missing in games dealt before Even deal. */
  extras?: CardId[];
  answer: Selection;
  turn: TurnState;
  pending: PendingDisprove | null;
  lastTheory: LastTheory | null;
  log: LogEntry[];
  result: GameResult | null;
  seq: number;
  /** Leaker mode: the secret Leaker (null when the mode is off). */
  leaker: PlayerId | null;
  /** Lies the Leaker has left. */
  leaksLeft: number;
  /** Leaker mode: the vote that follows the reveal. */
  vote: VoteState | null;
  /** Points earned this game, once final (at game over, or when voting closes in Leaker mode). */
  scores: Record<PlayerId, number> | null;
  /**
   * Everyone opens the game to a briefing (their tips, the Leaker's secret). A disprove asked for
   * before this time gets its 30 s clock started from here instead, so a bot's opening theory
   * doesn't eat a newcomer's whole clock while they read. Set by the room; absent = no grace.
   */
  briefingUntil?: number | null;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type PlayerAction =
  | { type: 'makeTheory'; theory: Selection }
  | { type: 'disprove'; card: CardId }
  | { type: 'accuse'; accusation: Selection }
  | { type: 'endTurn' }
  | { type: 'runLogs'; category: CategoryId; attr: string }
  /** Leaker only: pretend you can't disprove. */
  | { type: 'lie' }
  /** Leaker mode, after the reveal: who was the Leaker? */
  | { type: 'vote'; playerId: PlayerId };

/** Actions only the server (SYSTEM actor) may apply. */
export type SystemAction =
  /** A deadline (turn or disprove) has passed. */
  | { type: 'timeout' }
  /** The active player is away; skip their turn. */
  | { type: 'skipTurn' }
  /** A seated player has been gone too long: turn their hand face-up and drop them from the turn order. */
  | { type: 'playerLeft'; playerId: PlayerId };

export type Action = PlayerAction | SystemAction;

export type EngineErrorCode =
  | 'UNKNOWN_ACTION'
  | 'NOT_A_PLAYER'
  | 'NOT_ALLOWED'
  | 'GAME_OVER'
  | 'WRONG_PHASE'
  | 'NOT_YOUR_TURN'
  | 'INVALID_SELECTION'
  | 'INVALID_CARD'
  | 'LOCKED_OUT'
  | 'ON_PIP'
  | 'NOT_DUE'
  | 'NOT_IMPLEMENTED';

export interface EngineError {
  code: EngineErrorCode;
  message: string;
}

export type ApplyResult = { state: GameState; events: LogEntry[] } | { error: EngineError };

/** Randomness source. The server passes a crypto-backed one; tests pass a seeded one. */
export interface Rng {
  /** Uniform integer in [0, maxExclusive). */
  int(maxExclusive: number): number;
}

export interface ActionContext {
  now: number;
  rng: Rng;
  /**
   * Speeds up Leaker-mode pass pauses (honest and lie alike, so they stay identical).
   * 1 in real games; tests and CI set it lower so bot games finish quickly.
   */
  timeScale?: number;
}

// ---------------------------------------------------------------------------
// The per-viewer projection. This is the only game data ever sent to a client.
// ---------------------------------------------------------------------------

export interface ViewPlayer {
  id: PlayerId;
  name: string;
  avatar: Avatar;
  seat: number;
  handCount: number;
  pipTurns: number;
  wrongAccusations: number;
  lockedOut: boolean;
  left: boolean;
  logsUsed: number;
  bot: BotLevel | null;
  /** Only present when the player has left (their hand is face-up for everyone). */
  revealedHand: CardId[] | null;
  /**
   * This player's hand for everyone: once they've left, or once secrets are revealed (game over and,
   * in Leaker mode, voting closed) for the case replay. null before then. Optional: older servers don't send it.
   */
  finalHand?: CardId[] | null;
}

export interface ViewPending {
  theorist: PlayerId;
  theory: Selection;
  disprover: PlayerId;
  /** For everyone except the disprover this is always startedAt + the full disprove window. */
  deadline: number;
  /** Only for the disprover. */
  validCards: CardId[] | null;
  /** Only for the disprover. */
  auto: boolean | null;
  /** Only for the disprover: they're the Leaker and may pretend they can't. */
  canLie: boolean | null;
  /** Only for the disprover: when the pretend option closes. */
  lieUntil: number | null;
  /** Only for the disprover: they've pretended and it's about to go public. */
  lied: boolean | null;
}

export interface ViewVote {
  open: boolean;
  deadline: number | null;
  /** Who has voted so far (not for whom). */
  voted: PlayerId[];
  /** The viewer's own vote. */
  mine: PlayerId | null;
  /** Everyone's votes, once voting has closed. */
  votes: Record<PlayerId, PlayerId> | null;
  /**
   * Who left while the vote was open (no longer waited for, and can't vote now). Optional: a page
   * can be newer than the server it talks to.
   */
  gone?: PlayerId[];
}

export interface PlayerView {
  gameId: string;
  caseId: string;
  settings: Settings;
  categories: CategoryId[];
  phase: Phase;
  /** null for spectators. */
  me: { id: PlayerId; hand: CardId[]; left: boolean; clues: Clue[]; isLeaker: boolean; leaksLeft: number } | null;
  players: ViewPlayer[];
  faceUp: CardId[];
  /** Spare cards in play this game (Even deal). Missing from older servers. */
  extras?: CardId[];
  turn: TurnState;
  pending: ViewPending | null;
  lastTheory: LastTheory | null;
  log: LogEntry[];
  /** Only once the phase is GAME_OVER. */
  answer: Selection | null;
  result: GameResult | null;
  /** Leaker mode is on for this game. */
  leakerMode: boolean;
  /** The Leaker, once voting has closed. */
  leaker: PlayerId | null;
  vote: ViewVote | null;
  scores: Record<PlayerId, number> | null;
}
