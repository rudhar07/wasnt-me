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
  /** Yes/no attributes (keys must match the category's attribute ids). */
  attrs: Record<string, boolean>;
}

export interface AttributeDef {
  id: string;
  /** "Run the logs" question, e.g. "Was the culprit technical?" */
  question: string;
  /** In-world clue copy for when the answer has this attribute (yes) or not (no). */
  clue: { yes: string; no: string };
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
  clueForms: { is: string; isNot: string };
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
  };
  /** In-world chat handles used for clues (Phase 2). */
  clueSenders: string[];
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export type NotebookMode = 'rookie' | 'detective';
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
}

// ---------------------------------------------------------------------------
// Players
// ---------------------------------------------------------------------------

export interface Avatar {
  emoji: string;
  color: string;
}

export interface PlayerInit {
  id: PlayerId;
  name: string;
  avatar: Avatar;
}

// ---------------------------------------------------------------------------
// Clues (true statements about the answer, delivered as in-world chat messages)
// ---------------------------------------------------------------------------

export interface CardRef {
  category: CategoryId;
  card: CardId;
}

export type ClueType = 'ATTRIBUTE' | 'DOUBLE_NO' | 'PAIR_NOT' | 'IF_THEN';

export type ClueLogic =
  /** answer[category] has attrs[attr] === value */
  | { type: 'ATTRIBUTE'; category: CategoryId; attr: string; value: boolean }
  /** answer[category] is neither of two cards */
  | { type: 'DOUBLE_NO'; category: CategoryId; cards: [CardId, CardId] }
  /** not (answer[a.category] == a.card and answer[b.category] == b.card) */
  | { type: 'PAIR_NOT'; a: CardRef; b: CardRef }
  /** answer[a.category] != a.card or answer[b.category] == b.card */
  | { type: 'IF_THEN'; a: CardRef; b: CardRef };

export type Clue = ClueLogic & { sender: string };

export interface GamePlayer extends PlayerInit {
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
  /** Real deadline. For a single valid card this is a short random delay (see DECISIONS.md). */
  deadline: number;
  /** True when the card will be chosen automatically (exactly one valid card). Secret. */
  auto: boolean;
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
  | { type: 'turnEnded'; player: PlayerId; reason: 'done' | 'timeout' | 'away' }
  | { type: 'theory'; player: PlayerId; theory: Selection }
  | { type: 'couldNotDisprove'; player: PlayerId }
  /** `card` is secret to `by` and `to`. `timedOut` is public: the disprover didn't answer in time. */
  | { type: 'disproved'; by: PlayerId; to: PlayerId; card?: CardId; timedOut?: boolean }
  | { type: 'nobodyDisproved'; player: PlayerId }
  /** `category`, `attr` and `answer` are secret to `player`. Everyone else sees "X ran the logs." */
  | { type: 'ranLogs'; player: PlayerId; category?: CategoryId; attr?: string; answer?: boolean }
  | { type: 'accused'; player: PlayerId; accusation: Selection; correct: boolean }
  | { type: 'pip'; player: PlayerId; turns: number }
  | { type: 'lockedOut'; player: PlayerId }
  | { type: 'playerLeft'; player: PlayerId; cards: CardId[] }
  | { type: 'gameOver'; reason: GameOverReason; winner: PlayerId | null; answer: Selection };

export type GameEventType = GameEvent['type'];

export interface LogEntry {
  seq: number;
  /** Turn number the event happened in. */
  turn: number;
  event: GameEvent;
  /** Fields of `event` that only the listed players may see. */
  secret?: { for: PlayerId[]; fields: string[] };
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
  answer: Selection;
  turn: TurnState;
  pending: PendingDisprove | null;
  lastTheory: LastTheory | null;
  log: LogEntry[];
  result: GameResult | null;
  seq: number;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type PlayerAction =
  | { type: 'makeTheory'; theory: Selection }
  | { type: 'disprove'; card: CardId }
  | { type: 'accuse'; accusation: Selection }
  | { type: 'endTurn' }
  | { type: 'runLogs'; category: CategoryId; attr: string };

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
  /** Only present when the player has left (their hand is face-up for everyone). */
  revealedHand: CardId[] | null;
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
}

export interface PlayerView {
  gameId: string;
  caseId: string;
  settings: Settings;
  categories: CategoryId[];
  phase: Phase;
  /** null for spectators. */
  me: { id: PlayerId; hand: CardId[]; left: boolean; clues: Clue[] } | null;
  players: ViewPlayer[];
  faceUp: CardId[];
  turn: TurnState;
  pending: ViewPending | null;
  lastTheory: LastTheory | null;
  log: LogEntry[];
  /** Only once the phase is GAME_OVER. */
  answer: Selection | null;
  result: GameResult | null;
}
