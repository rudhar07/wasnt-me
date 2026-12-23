// Wire protocol between the web client and the room server.
// Pure types + validators: safe to import from the browser.
import {
  NOTEBOOK_MODES,
  TIP_LEVELS,
  TURN_SECONDS_OPTIONS,
  type Avatar,
  type BotLevel,
  type CardId,
  type EngineErrorCode,
  type HindsightResult,
  type PlayerId,
  type PlayerView,
  type Selection,
  type Settings,
  type TipLevel,
} from '@wasnt-me/engine';

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;
export const NAME_MIN = 2;
export const NAME_MAX = 16;
export const MAX_MESSAGE_BYTES = 4096;
/** Longest room chat message, in characters. */
export const CHAT_MAX_CHARS = 280;
/** Chat messages a room keeps (and sends to someone joining). */
export const CHAT_KEEP = 80;
/** Party name used in the websocket URL (/parties/room/<CODE>), derived from the `Room` binding. */
export const PARTY = 'room';

export const AVATAR_EMOJIS = [
  '🦊', '🐼', '🐸', '🦉', '🐙', '🦄', '🐯', '🐨',
  '🐧', '🦁', '🐵', '🐲', '🦖', '🐳', '🦩', '🌵',
] as const;
export const AVATAR_COLORS = [
  '#FF5A36', '#FFB020', '#3DDC97', '#38BDF8', '#A78BFA', '#F472B6', '#FACC15', '#94A3B8',
] as const;

/**
 * Drawings for computer players, sent as `avatar.glyph` (their `emoji` stays the robot, so an
 * older page still draws a robot). Each bot in a room gets a different one.
 */
export const BOT_GLYPHS = ['robot', 'cpu', 'gear', 'circuitry', 'lightning', 'monitor'] as const;
export type BotGlyph = (typeof BOT_GLYPHS)[number];

/**
 * Quick reactions a seated player can flash over their mugshot (a paper note for a couple of
 * seconds). A fixed set, so nothing anyone types ever reaches the table this way.
 */
export const REACTIONS = ['suspicious', 'wasntMe', 'slowClap', 'gasp', 'hmm', 'calledIt'] as const;
export type ReactionId = (typeof REACTIONS)[number];
export const isReaction = (v: unknown): v is ReactionId => (REACTIONS as readonly unknown[]).includes(v);

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

/**
 * How a player reached the room, for the admin's usage stats: they made it, opened an invite link
 * (the room's URL loaded straight in), typed or pasted its code, came back for a rematch, or the
 * page couldn't tell. A join without one (an older page, or a browser asking not to be tracked)
 * isn't counted at all.
 */
export const ARRIVALS = ['created', 'invite_link', 'code', 'rematch', 'unknown'] as const;
export type Arrival = (typeof ARRIVALS)[number];
export const isArrival = (v: unknown): v is Arrival => (ARRIVALS as readonly unknown[]).includes(v);

export type ClientMessage =
  | { type: 'join'; token: string; name: string; avatar: Avatar; via?: Arrival }
  | { type: 'updateSettings'; settings: Partial<Settings> }
  | { type: 'kick'; playerId: PlayerId }
  | { type: 'start' }
  | { type: 'makeTheory'; theory: Selection }
  | { type: 'disprove'; card: CardId }
  | { type: 'runLogs'; category: string; attr: string }
  | { type: 'accuse'; accusation: Selection }
  | { type: 'endTurn' }
  | { type: 'vote'; playerId: PlayerId }
  | { type: 'rematch' }
  /** Host, lobby only: fill a seat with a computer player. */
  | { type: 'addBot'; level: BotLevel }
  /** Leaker only, when asked to disprove: pretend you can't. */
  | { type: 'lie' }
  | { type: 'leave' }
  /** A quick reaction (seated players only): shown to the table for a moment, never stored. */
  | { type: 'react'; reaction: ReactionId }
  /** "Are you still there?": answered with a pong, so a page can tell a silently dead socket. */
  | { type: 'ping' }
  /** A message in the room's chat (anyone in the room, players and spectators). */
  | { type: 'chat'; text: string }
  /** Host only: hand the host role to someone else in the room. */
  | { type: 'makeHost'; playerId: PlayerId };

export type ClientMessageType = ClientMessage['type'];

export type ErrorCode =
  | EngineErrorCode
  | 'BAD_MESSAGE'
  | 'MESSAGE_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'NOT_JOINED'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  /** Too many open sockets in the room right now (not a seat problem; try again). */
  | 'TOO_MANY_CONNECTIONS'
  | 'KICKED'
  | 'LEFT'
  | 'NOT_HOST'
  | 'BAD_NAME'
  | 'NOT_IN_LOBBY'
  | 'NEED_PLAYERS'
  | 'NO_GAME'
  /** The server hit a bug handling this message; nothing was done (try again). */
  | 'SERVER_ERROR';

export interface RoomMember {
  id: PlayerId;
  name: string;
  avatar: Avatar;
  role: 'player' | 'spectator';
  /** False once they have been gone a few seconds (AWAY_SHOW_MS in room.ts), so a quick reconnect never shows as away. */
  connected: boolean;
  isHost: boolean;
  bot: BotLevel | null;
}

export interface ScoreEntry {
  id: PlayerId;
  name: string;
  avatar: Avatar;
  wins: number;
  /** Solving +3; in Leaker mode also +1 per correct vote and +2 for a Leaker who fools the table. */
  points: number;
  bot: BotLevel | null;
}

/** One message in the room chat. The name and avatar are as they were when it was sent. */
export interface ChatLine {
  id: number;
  from: PlayerId;
  name: string;
  avatar: Avatar;
  text: string;
  at: number;
}

export interface RoomView {
  code: string;
  stage: 'lobby' | 'game';
  you: { id: PlayerId; role: 'player' | 'spectator'; isHost: boolean } | null;
  hostId: PlayerId | null;
  /** Seated players in seat order, then spectators. */
  members: RoomMember[];
  settings: Settings;
  scoreboard: ScoreEntry[];
  gamesPlayed: number;
  /** Hindsight for the finished game (computed after the game, null until ready). */
  hindsight: HindsightResult[] | null;
}

export type ServerMessage =
  | { type: 'view'; serverNow: number; room: RoomView; game: PlayerView | null }
  /**
   * `for`: the type of the message being refused, when the refusal answers one this socket sent
   * (so a page can take back just that move). Missing when the frame couldn't be read, or the
   * error isn't an answer to this socket's own message (KICKED, LEFT, ROOM_NOT_FOUND on expiry).
   */
  | { type: 'error'; code: ErrorCode; message: string; for?: ClientMessageType }
  | { type: 'toast'; message: string; tone: 'info' | 'warn' | 'good' }
  /** Someone at the table reacted (passed straight on, not part of the room or game). */
  | { type: 'react'; from: PlayerId; reaction: ReactionId }
  /** Room chat: new lines, or (`reset`) the whole history, sent on joining. */
  | { type: 'chat'; lines: ChatLine[]; reset?: boolean }
  /** `serverNow` lets a page that just woke correct its clock from a timed round trip. */
  | { type: 'pong'; serverNow?: number };

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

type Parsed = { ok: true; msg: ClientMessage } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v: unknown, max = 64): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;

function isSelection(v: unknown): v is Selection {
  if (!isObj(v)) return false;
  const entries = Object.entries(v);
  return entries.length > 0 && entries.length <= 8 && entries.every(([k, c]) => isStr(k, 32) && isStr(c, 32));
}

export function isAvatar(v: unknown): v is Avatar {
  return (
    isObj(v) &&
    (AVATAR_EMOJIS as readonly string[]).includes(v.emoji as string) &&
    (AVATAR_COLORS as readonly string[]).includes(v.color as string)
  );
}

function parseSettings(v: unknown): Partial<Settings> | null {
  if (!isObj(v)) return null;
  const out: Partial<Settings> = {};
  for (const [k, val] of Object.entries(v)) {
    switch (k) {
      case 'caseId':
        if (!isStr(val, 32)) return null;
        out.caseId = val;
        break;
      case 'includeOptional':
        if (typeof val !== 'boolean') return null;
        out.includeOptional = val;
        break;
      case 'notebookMode':
        if (!(NOTEBOOK_MODES as readonly unknown[]).includes(val)) return null;
        out.notebookMode = val as Settings['notebookMode'];
        break;
      case 'turnSeconds':
        if (!(TURN_SECONDS_OPTIONS as readonly unknown[]).includes(val)) return null;
        out.turnSeconds = val as Settings['turnSeconds'];
        break;
      case 'leakerMode':
        if (typeof val !== 'boolean') return null;
        out.leakerMode = val;
        break;
      case 'evenDeal':
        if (typeof val !== 'boolean') return null;
        out.evenDeal = val;
        break;
      case 'tipLevel':
        if (!(TIP_LEVELS as readonly unknown[]).includes(val)) return null;
        out.tipLevel = val as TipLevel;
        break;
      default:
        return null;
    }
  }
  return out;
}

/** Strict structural validation of an incoming message (already JSON-parsed). */
export function parseClientMessage(raw: unknown): Parsed {
  const bad = (error = 'Malformed message.'): Parsed => ({ ok: false, error });
  if (!isObj(raw) || typeof raw.type !== 'string') return bad();
  switch (raw.type) {
    case 'join':
      if (!isStr(raw.token, 64) || !/^[A-Za-z0-9-]{16,64}$/.test(raw.token)) return bad('Bad player token.');
      if (typeof raw.name !== 'string' || raw.name.length > 64) return bad('Bad nickname.');
      if (!isAvatar(raw.avatar)) return bad('Bad avatar.');
      return {
        ok: true,
        msg: {
          type: 'join',
          token: raw.token,
          name: raw.name,
          avatar: { emoji: raw.avatar.emoji, color: raw.avatar.color },
          // Only stats ride on this: a value this server doesn't know never costs anyone their seat.
          ...(raw.via !== undefined ? { via: isArrival(raw.via) ? raw.via : 'unknown' } : {}),
        },
      };
    case 'updateSettings': {
      const settings = parseSettings(raw.settings);
      return settings ? { ok: true, msg: { type: 'updateSettings', settings } } : bad('Bad settings.');
    }
    case 'chat':
      return typeof raw.text === 'string' && raw.text.length <= CHAT_MAX_CHARS * 4 ? { ok: true, msg: { type: 'chat', text: raw.text } } : bad('Bad chat message.');
    case 'kick':
    case 'vote':
    case 'makeHost':
      return isStr(raw.playerId, 32) ? { ok: true, msg: { type: raw.type, playerId: raw.playerId } } : bad();
    case 'start':
    case 'endTurn':
    case 'rematch':
    case 'lie':
    case 'leave':
    case 'ping':
      return { ok: true, msg: { type: raw.type } };
    case 'react':
      return isReaction(raw.reaction) ? { ok: true, msg: { type: 'react', reaction: raw.reaction } } : bad('Unknown reaction.');
    case 'addBot':
      return raw.level === 'easy' || raw.level === 'sharp' ? { ok: true, msg: { type: 'addBot', level: raw.level } } : bad('Bad bot level.');
    case 'makeTheory':
      return isSelection(raw.theory) ? { ok: true, msg: { type: 'makeTheory', theory: { ...raw.theory } } } : bad();
    case 'accuse':
      return isSelection(raw.accusation) ? { ok: true, msg: { type: 'accuse', accusation: { ...raw.accusation } } } : bad();
    case 'disprove':
      return isStr(raw.card, 32) ? { ok: true, msg: { type: 'disprove', card: raw.card } } : bad();
    case 'runLogs':
      return isStr(raw.category, 32) && isStr(raw.attr, 32)
        ? { ok: true, msg: { type: 'runLogs', category: raw.category, attr: raw.attr } }
        : bad();
    default:
      return bad('Unknown message type.');
  }
}

// U+200D (zero-width joiner) is kept here so emoji like 👨‍👩‍👧 or 🧑‍💻 survive; stray ones go below.
// So is a whole subdivision flag (🏴 + tag letters + cancel tag, e.g. Scotland): its tags are Cf too,
// and without them it shows as a plain black flag. Tag letters anywhere else are removed.
const CONTROL_OR_INVISIBLE = /(\u{1F3F4}[\u{E0020}-\u{E007E}]{1,12}\u{E007F})|(?!\u200D)[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;
/** A ZWJ that doesn't sit between two pictographs (allowing a VS16 or skin tone before it). */
const STRAY_ZWJ = /(?<!\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]?)\u200D|\u200D(?!\p{Extended_Pictographic})/gu;

/** Letters and symbols that draw as blank space but aren't whitespace (Hangul fillers, Braille blank, CGJ). */
const BLANK_LOOKING = /[ᅟᅠㅤﾠ⠀͏]/gu;
/**
 * Selectors and marks that change nothing on screen, so "Arjun" plus one would pass as a different name.
 * A variation selector stays after an emoji (❤️ vs ❤) or a keycap's base (1️⃣); elsewhere it goes.
 */
const INVISIBLE_MARKS = /[\u{E0100}-\u{E01EF}\u180B-\u180D\u180F\u17B4\u17B5]|(?<!\p{Extended_Pictographic}|[0-9#*])[\uFE00-\uFE0F]/gu;
/** Something that actually shows up: a letter, digit, punctuation mark or symbol (not just accents or selectors). */
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u;

/**
 * Trim, strip control/invisible characters and angle brackets, collapse whitespace.
 * Returns null if the result isn't 2–16 characters long or has nothing visible in it.
 */
export function sanitizeName(raw: string): string | null {
  const cleaned = raw
    .normalize('NFC')
    .replace(CONTROL_OR_INVISIBLE, (_, flag: string | undefined) => flag ?? '')
    .replace(STRAY_ZWJ, '')
    .replace(BLANK_LOOKING, '')
    .replace(INVISIBLE_MARKS, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const len = Array.from(cleaned).length;
  if (len < NAME_MIN || len > NAME_MAX || !VISIBLE.test(cleaned)) return null;
  return cleaned;
}

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase();
}

/**
 * Tidy a chat message: control and invisible characters and angle brackets out, runs of spaces
 * and line breaks made one space, at most CHAT_MAX_CHARS. Null if nothing visible is left.
 */
export function sanitizeChat(raw: string): string | null {
  const cleaned = trimGraphemes(
    raw
      .normalize('NFC')
      // Line breaks and tabs become spaces before control characters go, so words stay apart.
      .replace(/\s+/g, ' ')
      .replace(CONTROL_OR_INVISIBLE, (_, flag: string | undefined) => flag ?? '')
      .replace(STRAY_ZWJ, '')
      .replace(BLANK_LOOKING, '')
      .replace(/[<>]/g, '')
      .replace(/ {2,}/g, ' ')
      .trim(),
    CHAT_MAX_CHARS,
  ).trim();
  return cleaned && VISIBLE.test(cleaned) ? cleaned : null;
}

/** Cut to at most `max` code points without splitting a flag or emoji in half. */
export function trimGraphemes(text: string, max: number): string {
  let out = '';
  let len = 0;
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) {
    const l = Array.from(segment).length;
    if (len + l > max) break;
    out += segment;
    len += l;
  }
  return out;
}
