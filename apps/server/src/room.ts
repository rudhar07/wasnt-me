// Transport-agnostic room: lobby, identity, seats, reconnects, host handover,
// timers and the game. Adapters (Durable Object, Node `ws`) feed it connection
// events and wall-clock time, and deliver what it sends.
import {
  applyAction,
  botAction,
  botThinkMs,
  BOT_THINK_MS,
  clone,
  createGame,
  DEFAULT_SETTINGS,
  findCase,
  hindsightFor,
  MAX_PLAYERS,
  MIN_PLAYERS,
  nextDeadline,
  randomId,
  SYSTEM,
  viewFor,
  type Action,
  type Avatar,
  type BotLevel,
  type GameState,
  type HindsightResult,
  type PlayerId,
  type Rng,
  type Settings,
} from '@wasnt-me/engine';
import {
  AVATAR_COLORS,
  BOT_GLYPHS,
  MAX_MESSAGE_BYTES,
  parseClientMessage,
  sanitizeName,
  NAME_MAX,
  trimGraphemes,
  type Arrival,
  type ClientMessage,
  type ErrorCode,
  type ReactionId,
  type RoomMember,
  type RoomView,
  type ScoreEntry,
  type ServerMessage,
  CHAT_KEEP,
  sanitizeChat,
  type ChatLine,
} from './protocol';
import { maskProfanity } from './wordfilter';
import type { AnalyticsEvent } from './admin';

export const RECONNECT_GRACE_MS = 5 * 60_000;
export const HOST_HANDOVER_MS = 30_000;
/** When the active player is disconnected, their turn is skipped after this long (even with the timer off). */
export const AWAY_SKIP_MS = 30_000;
/**
 * Others see someone as away only once they've been gone this long. A reconnect (a network blip,
 * a phone waking, a socket redialled with the same id) is over in a second or two, and showing
 * "away" for it just makes their chip flicker. Presentation only: the away rules (skip, host
 * handover, start) still go by the real connection.
 */
export const AWAY_SHOW_MS = 4_000;
export const ROOM_TTL_MS = 30 * 60_000;
/**
 * Extra time on the game's first turn clock (timed games only): everyone opens the case to a
 * briefing (their clues, the Leaker's secret), so whoever goes first isn't half out of time
 * before they've read it. A disprove asked for in this opening stretch (a bot's quick first
 * theory) gets its clock started from the end of it too (GameState.briefingUntil).
 */
export const FIRST_TURN_GRACE_MS = 15_000;
export const MAX_MEMBERS = 16;
/** Open sockets per room (members, their extra tabs, people looking before they join). */
export const MAX_CONNECTIONS = 64;
const RATE_CAPACITY = 20;
const RATE_REFILL_PER_SEC = 10;
const RATE_STRIKES_BEFORE_CLOSE = 50;
/**
 * Strikes wear off at this rate, so a page that trips the limit now and then over a long
 * evening isn't cut off for good. A real flood still reaches the cap in well under a second.
 */
const RATE_STRIKE_DECAY_PER_SEC = 1;
/** Quick reactions: a burst of this many, then one per REACT_REFILL_MS (per player, across their tabs). */
export const REACT_BURST = 3;
export const REACT_REFILL_MS = 1_500;
/** Room chat: a burst of this many messages, then one per CHAT_REFILL_MS (per member, across their tabs). */
export const CHAT_BURST = 5;
export const CHAT_REFILL_MS = 1_200;
/** A bot moves at least this long before its own clock (turn, disprove or vote) runs out. */
const BOT_SPARE_MS = 1_000;
const BOT_NAMES = ['Beep', 'Boop', 'Sprocket', 'Nibble', 'Pixel', 'Bolt'];

export interface Transport {
  send(connId: string, msg: ServerMessage): void;
  close(connId: string, code: number, reason: string): void;
  /** Run `fn` soon, outside the current event, so heavy work never blocks the room. */
  defer(fn: () => void): void;
  /** Usage events for the admin dashboard (optional; nothing personal). */
  analytics?(e: AnalyticsEvent): void;
}

export interface Member {
  id: PlayerId;
  /** Secret identity from the player's localStorage. Never sent to other clients. */
  token: string;
  name: string;
  avatar: Avatar;
  role: 'player' | 'spectator';
  joinedAt: number;
  /** null while at least one connection is open. */
  disconnectedAt: number | null;
  /** Computer player. Bots are always "connected" and never host. */
  bot?: BotLevel | null;
}

export interface RoomSnapshot {
  v: 1;
  code: string;
  createdAt: number;
  lastActivity: number;
  hostId: PlayerId | null;
  members: Member[];
  settings: Settings;
  game: GameState | null;
  /** When the current turn number started (for the away-skip rule). */
  turnSeen: { number: number; at: number } | null;
  scoreboard: ScoreEntry[];
  gamesPlayed: number;
  kicked: string[];
  expired: boolean;
  /** Hindsight for the finished game, computed one player at a time after GAME_OVER. */
  hindsight: { gameId: string; results: HindsightResult[]; pending: PlayerId[] } | null;
  /** When the current game was dealt (for game-length stats). */
  gameStartedAt?: number | null;
  /** Humans removed after the reconnect grace, so coming back later keeps their id (and scoreboard row). */
  departed?: Array<{ token: string; id: PlayerId }>;
  /** The room chat's latest messages (at most CHAT_KEEP), and the id the next one gets. */
  chat?: ChatLine[];
  chatSeq?: number;
}

/** Kicked tokens remembered per room. */
const MAX_KICKED = 100;

/** Departed players remembered per room (see RoomSnapshot.departed). */
const MAX_DEPARTED = 50;

/** New identities one socket may take after its first (see join). */
const MAX_IDENTITY_SWITCHES = 2;

interface Conn {
  memberId: PlayerId | null;
  tokens: number;
  lastRefill: number;
  strikes: number;
  /** When `strikes` was last brought up to date (they wear off over time). */
  lastStrike: number;
  /** Times this socket has switched to a different identity (see join). */
  switches: number;
}

export class RoomCore {
  /** Multiplier for bots' thinking time. 1 in production; tests/CI set it lower (BOT_DELAY_SCALE). */
  static botDelayScale = 1;

  private s: RoomSnapshot;
  private readonly conns = new Map<string, Conn>();
  private dirty = true;
  /** The message being handled right now, so its errors can say which one they refuse. */
  private answering: { connId: string; type: ClientMessage['type'] } | null = null;
  /** The next bot move (in memory only; recomputed after a restart). */
  private botPlan: { key: string; bot: PlayerId; at: number; action: Action | null } | null = null;
  /** A decision point a bot had nothing to do at (so we don't keep asking). */
  private botSkipKey: string | null = null;
  /** A disprove where a Leaker bot was too late to pretend (the room was down): it shows a card instead. */
  private botShowKey: string | null = null;
  /** Member id -> the `disconnectedAt` everyone has been shown as away (see AWAY_SHOW_MS). */
  private readonly awayShown = new Map<PlayerId, number>();
  /** Each player's reaction allowance (in memory only: reactions are never saved). */
  private readonly reactTokens = new Map<PlayerId, { tokens: number; at: number }>();
  /** Each member's chat allowance (in memory only). */
  private readonly chatTokens = new Map<PlayerId, { tokens: number; at: number }>();

  private constructor(
    snapshot: RoomSnapshot,
    private readonly transport: Transport,
    private readonly rng: Rng,
  ) {
    this.s = snapshot;
  }

  static create(code: string, now: number, transport: Transport, rng: Rng): RoomCore {
    return new RoomCore(
      {
        v: 1,
        code,
        createdAt: now,
        lastActivity: now,
        hostId: null,
        members: [],
        settings: { ...DEFAULT_SETTINGS },
        game: null,
        turnSeen: null,
        scoreboard: [],
        gamesPlayed: 0,
        kicked: [],
        expired: false,
        hindsight: null,
        gameStartedAt: null,
      },
      transport,
      rng,
    );
  }

  /**
   * Rebuild after the process was evicted. All connections are gone, so every human starts
   * disconnected. Bots have no socket and are always here: marking them away would get them
   * removed after the grace period (gone from the rematch, or "left" mid-game).
   */
  static restore(snapshot: RoomSnapshot, now: number, transport: Transport, rng: Rng): RoomCore {
    const s = clone(snapshot);
    for (const m of s.members) m.disconnectedAt = m.bot ? null : (m.disconnectedAt ?? now);
    s.hindsight ??= null;
    // Rooms saved before Even deal existed get it on, like a new room.
    s.settings.evenDeal ??= DEFAULT_SETTINGS.evenDeal;
    const room = new RoomCore(s, transport, rng);
    // Whoever was already away before the restart was shown so; everyone else gets the usual moment to reconnect.
    for (const m of s.members) if (m.disconnectedAt !== null && m.disconnectedAt < now) room.awayShown.set(m.id, m.disconnectedAt);
    if (s.hindsight?.pending.length) room.scheduleHindsight();
    return room;
  }

  get code(): string {
    return this.s.code;
  }

  get expired(): boolean {
    return this.s.expired;
  }

  snapshot(): RoomSnapshot {
    return clone(this.s);
  }

  /** A save failed: report the state as changed again so the next save writes it. */
  markDirty(): void {
    this.dirty = true;
  }

  /** True if state changed since the last call (adapters persist on true). */
  takeDirty(): boolean {
    const d = this.dirty;
    this.dirty = false;
    return d;
  }

  // -------------------------------------------------------------------------
  // Connection events
  // -------------------------------------------------------------------------

  connect(connId: string, now: number): void {
    // Overdue (its wake-up hadn't run yet): expire it now, rather than show the dead room first.
    if (!this.s.expired && now - this.s.lastActivity >= ROOM_TTL_MS) this.expire();
    if (this.s.expired) {
      this.sendError(connId, 'ROOM_NOT_FOUND', 'This room has expired.');
      this.transport.close(connId, 4004, 'Room expired');
      return;
    }
    if (!this.conns.has(connId) && this.conns.size >= MAX_CONNECTIONS) {
      // Make room by dropping the longest-open socket that never joined: otherwise a pile of idle
      // ones (anyone with the link can open them) keeps a seated player from getting back in.
      for (const [id, c] of this.conns) {
        if (c.memberId) continue;
        this.conns.delete(id);
        this.sendError(id, 'TOO_MANY_CONNECTIONS', 'Too many open connections to this room. Retrying…');
        this.transport.close(id, 4009, 'Too many connections');
        break;
      }
    }
    if (!this.conns.has(connId) && this.conns.size >= MAX_CONNECTIONS) {
      // Every update is rendered and sent once per socket; a flood of idle ones would multiply that.
      // Not ROOM_FULL: the page treats that as final, and a seated player refused here still has their seat.
      this.sendError(connId, 'TOO_MANY_CONNECTIONS', 'Too many open connections to this room. Retrying…');
      this.transport.close(connId, 4009, 'Too many connections');
      return;
    }
    // A reconnect can reuse the connection id. Let go of whoever the old socket was first, or a
    // new socket that drops before its join would leave them "connected" for good: never
    // skipped as away, never removed, and still host.
    if (this.conns.get(connId)?.memberId) this.disconnect(connId, now);
    this.conns.set(connId, { memberId: null, tokens: RATE_CAPACITY, lastRefill: now, strikes: 0, lastStrike: now, switches: 0 });
    // Not activity: a tab left open on a flaky line redials (and rejoins) every so often, and
    // anyone with the link can open it, so neither may keep a dead room from expiring.
    // Anonymous connections get the public view so the page can show the room before joining.
    this.sendView(connId, now);
    this.tick(now);
  }

  disconnect(connId: string, now: number): void {
    const conn = this.conns.get(connId);
    if (!conn) return;
    this.conns.delete(connId);
    const m = conn.memberId ? this.member(conn.memberId) : undefined;
    if (m && !this.isConnected(m.id)) {
      // No broadcast yet: nobody is shown as away until AWAY_SHOW_MS has passed (tick says so then).
      m.disconnectedAt = now;
      this.dirty = true;
    }
    this.tick(now);
  }

  /** Handle one websocket frame. `raw` is null for a binary frame, which still counts against the rate limit. */
  receive(connId: string, raw: string | null, now: number): void {
    const conn = this.conns.get(connId);
    if (!conn || this.s.expired) return;

    if (!this.takeToken(conn, now)) {
      conn.strikes = Math.max(0, conn.strikes - (Math.max(0, now - conn.lastStrike) / 1000) * RATE_STRIKE_DECAY_PER_SEC) + 1;
      conn.lastStrike = now;
      if (conn.strikes >= RATE_STRIKES_BEFORE_CLOSE) {
        this.transport.close(connId, 4008, 'Too many messages');
        return;
      }
      // Every dropped frame is answered, so a page that showed a move early knows to take it back.
      // Strikes close the socket, so a flood gets at most that many replies.
      this.sendError(connId, 'RATE_LIMITED', 'Slow down a little.');
      return;
    }

    // Checked after the rate limit so oversized frames count against it too.
    if (raw !== null && raw.length > MAX_MESSAGE_BYTES) {
      this.sendError(connId, 'MESSAGE_TOO_LARGE', 'Message too large.');
      return;
    }
    if (raw === null) {
      this.sendError(connId, 'BAD_MESSAGE', 'Text messages only.');
      return;
    }
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      this.sendError(connId, 'BAD_MESSAGE', 'Malformed message.');
      return;
    }
    const parsed = parseClientMessage(data);
    if (!parsed.ok) {
      this.sendError(connId, 'BAD_MESSAGE', parsed.error);
      return;
    }
    const msg = parsed.msg;
    // A liveness check, from anyone (joined or not). It isn't activity: an idle tab left open
    // mustn't keep a dead room from expiring.
    if (msg.type === 'ping') {
      this.transport.send(connId, { type: 'pong', serverNow: now });
      return;
    }
    if (msg.type !== 'join' && !conn.memberId) {
      this.sendError(connId, 'NOT_JOINED', 'Join the room first.');
      return;
    }
    // Passed straight on to the table: not room state, so nothing to save and no view to send.
    if (msg.type === 'react') {
      this.react(conn.memberId!, msg.reaction, now);
      return;
    }
    // Chat goes out as its own message, not in the room view: no view to send everyone.
    if (msg.type === 'chat') {
      this.answering = { connId, type: msg.type };
      try {
        this.chat(connId, conn.memberId!, msg.text, now);
      } finally {
        this.answering = null;
      }
      return;
    }

    // A join counts only when it changes something (see joinAs): a redial rejoining as before isn't activity.
    if (msg.type !== 'join') this.touch(now);
    this.answering = { connId, type: msg.type };
    let changed: boolean;
    try {
      changed = this.handle(connId, conn, msg, now);
    } finally {
      this.answering = null;
    }
    if (changed) {
      this.dirty = true;
      this.broadcast(now);
    }
    this.tick(now);
  }

  /** Send everyone the room as it is now and mark it for saving (after an adapter error). */
  resync(now: number): void {
    if (this.s.expired) return;
    this.dirty = true;
    this.broadcast(now);
  }

  // -------------------------------------------------------------------------
  // Timers
  // -------------------------------------------------------------------------

  /** Process everything that is due at `now`. Safe to call at any time. */
  tick(now: number): void {
    if (this.s.expired) return;
    if (now - this.s.lastActivity >= ROOM_TTL_MS) {
      this.expire();
      return;
    }
    let changed = false;
    for (let i = 0; i < 50; i++) {
      const step =
        this.processAwayShown(now) ||
        this.processDepartures(now) ||
        this.processHostHandover(now) ||
        this.processAwaySkip(now) ||
        this.processGameDeadline(now) ||
        this.processVoteOfLeavers(now) ||
        this.processBot(now);
      if (!step) break;
      changed = true;
    }
    this.planBot(now);
    if (changed) {
      this.dirty = true;
      this.broadcast(now);
    }
  }

  /** The next time `tick` has something to do, or null. Never returns a time that can't be acted on. */
  nextWakeAt(): number | null {
    if (this.s.expired) return null;
    const times: number[] = [this.s.lastActivity + ROOM_TTL_MS];
    for (const m of this.s.members) {
      if (m.disconnectedAt === null) continue;
      times.push(m.disconnectedAt + RECONNECT_GRACE_MS);
      if (this.awayShown.get(m.id) !== m.disconnectedAt) times.push(m.disconnectedAt + AWAY_SHOW_MS);
    }
    const host = this.s.hostId ? this.member(this.s.hostId) : undefined;
    if (host?.disconnectedAt != null && this.nextHostCandidate()) times.push(host.disconnectedAt + HOST_HANDOVER_MS);
    const away = this.awaySkipAt();
    if (away !== null) times.push(away);
    const g = this.s.game;
    if (g) {
      const d = nextDeadline(g);
      if (d !== null) times.push(d);
    }
    if (this.botPlan) times.push(this.botPlan.at);
    return Math.min(...times);
  }

  // -------------------------------------------------------------------------
  // Message handling
  // -------------------------------------------------------------------------

  /** Returns true if room state changed. */
  private handle(connId: string, conn: Conn, msg: ClientMessage, now: number): boolean {
    if (msg.type === 'join') return this.join(connId, conn, msg.token, msg.name, msg.avatar, now, msg.via);
    const me = this.member(conn.memberId!);
    if (!me) {
      this.sendError(connId, 'NOT_JOINED', 'Join the room first.');
      return false;
    }
    const isHost = this.s.hostId === me.id;
    const hostOnly = (): boolean => {
      if (!isHost) this.sendError(connId, 'NOT_HOST', 'Only the host can do that.');
      return isHost;
    };
    const lobbyOnly = (): boolean => {
      if (this.s.game) this.sendError(connId, 'NOT_IN_LOBBY', 'Only in the lobby.');
      return !this.s.game;
    };

    switch (msg.type) {
      case 'updateSettings': {
        if (!hostOnly() || !lobbyOnly()) return false;
        const next = { ...this.s.settings, ...msg.settings };
        if (!findCase(next.caseId)) {
          this.sendError(connId, 'BAD_MESSAGE', 'Unknown case.');
          return false;
        }
        this.s.settings = next;
        return true;
      }
      case 'leave': {
        // Every tab of theirs is told, so none of them quietly rejoins.
        for (const [id, c] of this.conns) {
          if (c.memberId === me.id) {
            this.sendError(id, 'LEFT', 'You left the room.');
            c.memberId = null;
            this.transport.close(id, 4005, 'Left');
          }
        }
        this.depart(me, now);
        return true;
      }
      case 'kick': {
        if (!hostOnly() || !lobbyOnly()) return false;
        const target = this.member(msg.playerId);
        if (!target || target.id === me.id) {
          this.sendError(connId, 'BAD_MESSAGE', "Can't kick that player.");
          return false;
        }
        if (!target.bot) {
          this.s.kicked.push(target.token);
          // Kept bounded so the stored room can't grow without end; the oldest kicks go first.
          if (this.s.kicked.length > MAX_KICKED) this.s.kicked.splice(0, this.s.kicked.length - MAX_KICKED);
        }
        this.removeMember(target.id);
        // A removed bot that never scored leaves no trace on the scoreboard. One with points or
        // wins keeps its row, and addBot won't reuse its name, so two rows never look the same.
        if (target.bot) this.s.scoreboard = this.s.scoreboard.filter((e) => e.id !== target.id || e.points > 0 || e.wins > 0);
        for (const [id, c] of this.conns) {
          if (c.memberId === target.id) {
            this.sendError(id, 'KICKED', 'The host removed you from this room.');
            c.memberId = null;
            this.transport.close(id, 4003, 'Kicked');
          }
        }
        this.fillSeats();
        return true;
      }
      case 'start': {
        if (!hostOnly() || !lobbyOnly()) return false;
        // Someone who's away (tab closed, phone asleep) sits this game out: dealt in, every turn
        // and every disprove of theirs would stall the table until the timers ran out.
        const here = (m: Member): boolean => !!m.bot || this.isConnected(m.id);
        const seated = this.players();
        // Their seats go to spectators who are here and waiting (in the order they arrived).
        const away = seated.filter((p) => !here(p));
        const waiting = this.s.members.filter((m) => m.role === 'spectator' && here(m)).slice(0, away.length);
        const players = this.s.members.filter((m) => (m.role === 'player' && here(m)) || waiting.includes(m));
        if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
          const missing = away.length - waiting.length;
          this.sendError(
            connId,
            'NEED_PLAYERS',
            missing > 0
              ? `You need ${MIN_PLAYERS}–${MAX_PLAYERS} players here to start (${missing} away).`
              : `You need ${MIN_PLAYERS}–${MAX_PLAYERS} players to start.`,
          );
          return false;
        }
        // Those who gave up a seat are first in line for one at the rematch (fillSeats goes by arrival).
        away.slice(0, waiting.length).forEach((m) => (m.role = 'spectator'));
        waiting.forEach((m) => (m.role = 'player'));
        this.s.game = createGame(
          this.s.settings,
          players.map((p) => ({ id: p.id, name: p.name, avatar: { ...p.avatar }, bot: p.bot ?? null })),
          this.rng,
          now,
        );
        const first = this.s.game.turn;
        if (first.deadline !== null) first.deadline += FIRST_TURN_GRACE_MS;
        this.s.game.briefingUntil = now + FIRST_TURN_GRACE_MS;
        this.noteTurn(now);
        this.s.gameStartedAt = now;
        const g = this.s.game;
        this.transport.analytics?.({
          type: 'game_started',
          room: this.s.code,
          gameId: g.id,
          caseId: g.caseId,
          players: g.players.length,
          bots: g.players.filter((p) => p.bot).length,
          leaker: g.settings.leakerMode,
          includeOptional: g.settings.includeOptional,
        });
        return true;
      }
      case 'rematch': {
        if (!hostOnly()) return false;
        if (!this.s.game || this.s.game.phase !== 'GAME_OVER') {
          this.sendError(connId, 'WRONG_PHASE', 'You can rematch once the case is closed.');
          return false;
        }
        if (this.s.game.vote?.open) {
          this.sendError(connId, 'WRONG_PHASE', 'Wait for the Leaker vote to finish.');
          return false;
        }
        this.s.game = null;
        this.s.turnSeen = null;
        this.s.hindsight = null;
        if (this.reclaimIds()) {
          // Lines someone said while watching now carry their old id: pages already open get the
          // history again, or theirs went on showing under their name instead of "You".
          for (const [cid, c] of this.conns) if (c.memberId) this.sendChatHistory(cid);
        }
        this.fillSeats();
        return true;
      }
      case 'vote':
        return this.gameAction(connId, me.id, { type: 'vote', playerId: msg.playerId }, now);
      case 'lie': {
        if (!this.gameAction(connId, me.id, { type: 'lie' }, now)) return false;
        if (this.lieStillHidden()) {
          // Until it lands, only the Leaker's own screens may hear about it: a view arriving
          // for everyone mid-"deciding" (with nothing visibly changed) would give the lie away.
          this.dirty = true;
          for (const [id, c] of this.conns) if (c.memberId === me.id) this.sendView(id, now);
          return false;
        }
        return true;
      }
      case 'addBot': {
        if (!hostOnly() || !lobbyOnly()) return false;
        if (this.players().length >= MAX_PLAYERS) {
          this.sendError(connId, 'ROOM_FULL', 'All 6 seats are taken.');
          return false;
        }
        if (this.s.members.length >= MAX_MEMBERS) {
          this.sendError(connId, 'ROOM_FULL', 'This room is full.');
          return false;
        }
        const id = this.newMemberId();
        // Names of removed bots still on the scoreboard are taken too, or the board would show
        // two identical "Beep 🤖" rows.
        const onBoard = this.s.scoreboard.filter((e) => !this.member(e.id)).map((e) => e.name);
        const taken = new Set([...this.s.members.map((m) => m.name), ...onBoard].map((n) => n.toLowerCase()));
        const base = BOT_NAMES.find((n) => !taken.has(n.toLowerCase())) ?? 'Bot';
        this.s.members.push({
          id,
          token: `bot:${id}`,
          name: this.uniqueName(base, null, onBoard),
          avatar: { emoji: '🤖', color: this.freeColor(), glyph: this.freeBotGlyph() },
          role: 'player',
          joinedAt: now,
          disconnectedAt: null,
          bot: msg.level,
        });
        return true;
      }
      case 'ping':
      case 'react':
      case 'chat':
        // Answered in receive() before it gets here.
        return false;
      case 'makeHost': {
        if (!hostOnly()) return false;
        const target = this.member(msg.playerId);
        if (!target || target.id === me.id || target.bot) {
          this.sendError(connId, 'BAD_MESSAGE', 'Only another person in the room can be host.');
          return false;
        }
        // Someone away can't run the room: hosting would sit with them until the handover passes it on.
        if (target.disconnectedAt !== null) {
          this.sendError(connId, 'BAD_MESSAGE', `${target.name} is away right now.`);
          return false;
        }
        this.s.hostId = target.id;
        this.announceHost(target);
        return true;
      }
      case 'makeTheory':
        return this.gameAction(connId, me.id, { type: 'makeTheory', theory: msg.theory }, now);
      case 'disprove':
        return this.gameAction(connId, me.id, { type: 'disprove', card: msg.card }, now);
      case 'accuse':
        return this.gameAction(connId, me.id, { type: 'accuse', accusation: msg.accusation }, now);
      case 'endTurn':
        return this.gameAction(connId, me.id, { type: 'endTurn' }, now);
      case 'runLogs':
        return this.gameAction(connId, me.id, { type: 'runLogs', category: msg.category, attr: msg.attr }, now);
    }
  }

  /**
   * Show a quick reaction over a seated player's mugshot, on every screen in the room. Only
   * players with a chip on the table can react (spectators and anyone who left the game can't),
   * and too many too fast are dropped without a word: it's a flourish, never worth an error toast.
   */
  private react(memberId: PlayerId, reaction: ReactionId, now: number): void {
    const me = this.member(memberId);
    if (!me || me.bot || me.role !== 'player') return;
    const g = this.s.game;
    if (g && !g.players.some((p) => p.id === me.id && !p.left)) return;
    const bucket = this.reactTokens.get(me.id) ?? { tokens: REACT_BURST, at: now };
    bucket.tokens = Math.min(REACT_BURST, bucket.tokens + Math.max(0, now - bucket.at) / REACT_REFILL_MS);
    bucket.at = now;
    this.reactTokens.set(me.id, bucket);
    if (bucket.tokens < 1) return;
    bucket.tokens -= 1;
    for (const id of this.conns.keys()) this.transport.send(id, { type: 'react', from: me.id, reaction });
  }

  /** Post a chat message from `memberId` to everyone in the room (and keep it for latecomers). */
  private chat(connId: string, memberId: PlayerId, raw: string, now: number): void {
    const me = this.member(memberId);
    if (!me || me.bot) return;
    // Strong swearing and slurs go out as bullets: what's stored and sent is already masked.
    const clean = sanitizeChat(raw);
    const text = clean && maskProfanity(clean);
    if (!text) {
      this.sendError(connId, 'BAD_MESSAGE', 'Type something to send.');
      return;
    }
    const bucket = this.chatTokens.get(me.id) ?? { tokens: CHAT_BURST, at: now };
    bucket.tokens = Math.min(CHAT_BURST, bucket.tokens + Math.max(0, now - bucket.at) / CHAT_REFILL_MS);
    bucket.at = now;
    this.chatTokens.set(me.id, bucket);
    if (bucket.tokens < 1) {
      this.sendError(connId, 'RATE_LIMITED', 'Slow down a little.');
      return;
    }
    bucket.tokens -= 1;
    const id = this.s.chatSeq ?? 1;
    this.s.chatSeq = id + 1;
    const line: ChatLine = { id, from: me.id, name: me.name, avatar: { ...me.avatar }, text, at: now };
    this.s.chat = [...(this.s.chat ?? []), line].slice(-CHAT_KEEP);
    this.touch(now);
    // Only to pages in the room: a socket that never joined could read along unseen (and unkickable).
    for (const [cid, c] of this.conns) if (c.memberId) this.transport.send(cid, { type: 'chat', lines: [line] });
  }

  private join(connId: string, conn: Conn, token: string, rawName: string, avatar: Avatar, now: number, via?: Arrival): boolean {
    const prev = conn.memberId;
    // One socket, many tokens: each new identity is a new member, so a script could fill every
    // seat from one connection (and dodge kicks). A real page keeps one token; allow a couple.
    if (prev && this.member(prev)?.token !== token) {
      if (conn.switches >= MAX_IDENTITY_SWITCHES) {
        this.sendError(connId, 'BAD_MESSAGE', 'Too many identity changes on one connection.');
        return false;
      }
      conn.switches += 1;
    }
    const ok = this.joinAs(connId, conn, token, rawName, avatar, now, via);
    // A socket that switches identity lets go of the old one, or that member would stay
    // "connected" forever and the game would wait on their turns.
    if (prev && prev !== conn.memberId && !this.isConnected(prev)) {
      const pm = this.member(prev);
      if (pm && pm.disconnectedAt === null) {
        pm.disconnectedAt = now;
        this.dirty = true;
      }
    }
    // The chat so far, for a page that's just arrived (or come back).
    if (ok && conn.memberId) this.sendChatHistory(connId);
    return ok;
  }

  private joinAs(connId: string, conn: Conn, token: string, rawName: string, avatar: Avatar, now: number, via?: Arrival): boolean {
    if (this.s.kicked.includes(token)) {
      this.sendError(connId, 'KICKED', 'The host removed you from this room.');
      this.transport.close(connId, 4003, 'Kicked');
      return false;
    }
    const clean = sanitizeName(rawName);
    const name = clean && maskProfanity(clean);
    let m = this.s.members.find((x) => x.token === token);

    if (m) {
      // Reconnect (or a second tab): same member, same seat, same hand.
      if (!this.s.game && name) {
        const renamed = this.uniqueName(name, m.id, this.boardNamesOfOthers(m.id, token));
        if (renamed !== m.name || avatar.emoji !== m.avatar.emoji || avatar.color !== m.avatar.color) this.touch(now);
        m.name = renamed;
        m.avatar = { ...avatar };
        // Their row on the room's scoreboard goes by the new name too, not the old one till the next game ends.
        const entry = this.s.scoreboard.find((e) => e.id === m!.id);
        if (entry) {
          entry.name = renamed;
          entry.avatar = { ...avatar };
        }
      }
      m.disconnectedAt = null;
      conn.memberId = m.id;
      if (!this.s.hostId || !this.member(this.s.hostId)) this.s.hostId = m.id;
      return true;
    }

    if (!name) {
      this.sendError(connId, 'BAD_NAME', 'Nicknames need 2–16 characters.');
      return false;
    }
    if (this.s.members.length >= MAX_MEMBERS) {
      // Full, but someone only watching has already gone (tab closed): they'd be let go once their
      // grace ran out anyway, so make room now rather than turn a friend away for five minutes.
      const gone = this.s.members
        .filter((x) => x.role === 'spectator' && !x.bot && x.disconnectedAt !== null && !this.isConnected(x.id))
        .sort((a, b) => a.disconnectedAt! - b.disconnectedAt!)[0];
      if (gone) this.depart(gone, now);
    }
    if (this.s.members.length >= MAX_MEMBERS) {
      this.sendError(connId, 'ROOM_FULL', 'This room is full.');
      return false;
    }
    const seated = !this.s.game && this.players().length < MAX_PLAYERS;
    // Asked before returningId, which forgets them once they have their old id back.
    const beenHere = !!this.s.departed?.some((d) => d.token === token);
    const back = this.returningId(token);
    m = {
      id: back ?? this.newMemberId(),
      token,
      name: this.uniqueName(name, null, this.boardNamesOfOthers(back, token)),
      avatar: { ...avatar },
      role: seated ? 'player' : 'spectator',
      joinedAt: now,
      disconnectedAt: null,
    };
    this.s.members.push(m);
    // Back under their old id: their scoreboard row goes by the name they came back with.
    const row = back ? this.s.scoreboard.find((e) => e.id === back) : undefined;
    if (row) {
      row.name = m.name;
      row.avatar = { ...m.avatar };
    }
    this.touch(now);
    conn.memberId = m.id;
    // Counted once per device per room: not on a reconnect (above), nor on coming back after they'd
    // left (even to watch the game they left, under a new id). No `via` (an older page, or Do Not
    // Track) means not counted at all.
    if (via && !beenHere) this.transport.analytics?.({ type: 'player_joined', room: this.s.code, device: token, creator: via === 'created', via });
    if (!this.s.hostId || !this.member(this.s.hostId)) this.s.hostId = m.id;
    // A full lobby needs no toast: its status strip already says all the seats are taken and that
    // they're watching until one frees (and it isn't ROOM_FULL: that's only when there's no room to
    // watch either, MAX_MEMBERS). Mid-game there is no such strip, so say it.
    if (!seated && this.s.game) {
      const over = this.s.game.phase === 'GAME_OVER';
      this.toastTo(
        connId,
        over
          ? "This game just ended. You're watching and get a seat at the next rematch if one is free."
          : "A game is in progress. You're spectating and get a seat at the next rematch if one is free.",
        'info',
      );
    }
    return true;
  }

  private gameAction(connId: string, actor: PlayerId, action: Action, now: number): boolean {
    const g = this.s.game;
    if (!g) {
      this.sendError(connId, 'NO_GAME', 'No game is running.');
      return false;
    }
    if (!g.players.some((p) => p.id === actor)) {
      this.sendError(connId, 'NOT_A_PLAYER', "You're spectating this game.");
      return false;
    }
    const r = applyAction(g, actor, action, { now, rng: this.rng, timeScale: RoomCore.botDelayScale });
    if ('error' in r) {
      this.sendError(connId, r.error.code, r.error.message);
      return false;
    }
    this.setGame(r.state, now);
    return true;
  }

  /** Apply a server-side action. Returns true if it changed anything. */
  private systemAction(action: Action, now: number): boolean {
    const g = this.s.game;
    if (!g) return false;
    const r = applyAction(g, SYSTEM, action, { now, rng: this.rng, timeScale: RoomCore.botDelayScale });
    if ('error' in r) return false;
    this.setGame(r.state, now);
    return true;
  }

  private setGame(next: GameState, now: number): void {
    const prev = this.s.game;
    const wasOver = prev?.phase === 'GAME_OVER';
    const hadScores = !!prev?.scores && prev.id === next.id;
    this.s.game = next;
    this.noteTurn(now);
    if (!wasOver && next.phase === 'GAME_OVER') {
      this.recordResult(next);
      const winner = next.players.find((p) => p.id === next.result?.winner);
      this.transport.analytics?.({
        type: 'game_over',
        room: this.s.code,
        gameId: next.id,
        caseId: next.caseId,
        players: next.players.length,
        bots: next.players.filter((p) => p.bot).length,
        leaker: next.settings.leakerMode,
        reason: next.result?.reason ?? 'abandoned',
        winnerBot: !!winner?.bot,
        turns: next.turn.number,
        durationMs: this.s.gameStartedAt ? now - this.s.gameStartedAt : 0,
      });
    }
    if (!hadScores && next.scores) this.recordPoints(next);
  }

  private scoreEntry(p: { id: PlayerId; name: string; avatar: Avatar; bot: BotLevel | null }): ScoreEntry {
    let entry = this.s.scoreboard.find((e) => e.id === p.id);
    if (!entry) {
      entry = { id: p.id, name: p.name, avatar: { ...p.avatar }, wins: 0, points: 0, bot: p.bot };
      this.s.scoreboard.push(entry);
    }
    entry.name = p.name;
    entry.avatar = { ...p.avatar };
    entry.points ??= 0;
    entry.bot ??= p.bot;
    return entry;
  }

  private recordPoints(g: GameState): void {
    for (const p of g.players) this.scoreEntry(p).points += g.scores?.[p.id] ?? 0;
    this.s.scoreboard.sort((a, b) => b.points - a.points || b.wins - a.wins);
  }

  private noteTurn(now: number): void {
    const g = this.s.game;
    if (g && this.s.turnSeen?.number !== g.turn.number) this.s.turnSeen = { number: g.turn.number, at: now };
  }

  private recordResult(g: GameState): void {
    this.s.gamesPlayed += 1;
    for (const p of g.players) {
      const entry = this.scoreEntry(p);
      if (g.result?.winner === p.id) entry.wins += 1;
    }
    this.s.scoreboard.sort((a, b) => b.points - a.points || b.wins - a.wins);
    this.s.hindsight = { gameId: g.id, results: [], pending: g.players.map((p) => p.id) };
    this.scheduleHindsight();
  }

  /** Work through Hindsight one player per deferred step, then broadcast. */
  private scheduleHindsight(): void {
    this.transport.defer(() => {
      const h = this.s.hindsight;
      const g = this.s.game;
      if (this.s.expired || !h || !g || g.id !== h.gameId || h.pending.length === 0) return;
      const next = h.pending.shift()!;
      try {
        h.results.push(hindsightFor(g, next));
      } catch {
        // A solver failure must never take the room down; that player just gets no line.
      }
      this.dirty = true;
      if (h.pending.length) this.scheduleHindsight();
      else this.broadcast(Date.now());
    });
  }

  // -------------------------------------------------------------------------
  // Timer steps (each returns true if it changed something)
  // -------------------------------------------------------------------------

  /** Someone has been gone long enough that it isn't a reconnect: show them as away. */
  private processAwayShown(now: number): boolean {
    const m = this.s.members.find((x) => x.disconnectedAt !== null && now - x.disconnectedAt >= AWAY_SHOW_MS && this.awayShown.get(x.id) !== x.disconnectedAt);
    if (!m) return false;
    this.awayShown.set(m.id, m.disconnectedAt!);
    return true;
  }

  private processDepartures(now: number): boolean {
    const gone = this.s.members.find((m) => m.disconnectedAt !== null && now - m.disconnectedAt >= RECONNECT_GRACE_MS);
    if (!gone) return false;
    this.depart(gone, now);
    return true;
  }

  /** Take someone out of the room for good: their cards go face-up mid-game, and host passes on at once. */
  private depart(gone: Member, now: number): void {
    const g = this.s.game;
    const inLiveGame = g && g.phase !== 'GAME_OVER' && g.players.some((p) => p.id === gone.id && !p.left);
    if (inLiveGame) {
      this.systemAction({ type: 'playerLeft', playerId: gone.id }, now);
      this.toastAll(`${gone.name} left. Their cards are now face-up.`, 'warn');
    }
    this.removeMember(gone.id);
    if (!gone.bot) {
      // Someone who came back to watch the game they'd left keeps the id that game (and the scoreboard) knows.
      const prior = this.s.departed?.find((d) => d.token === gone.token && !this.member(d.id));
      const departed = (this.s.departed ?? []).filter((d) => d.token !== gone.token);
      departed.push({ token: gone.token, id: prior?.id ?? gone.id });
      this.s.departed = departed.slice(-MAX_DEPARTED);
    }
    if (!this.s.game) this.fillSeats();
  }

  private processHostHandover(now: number): boolean {
    const host = this.s.hostId ? this.member(this.s.hostId) : undefined;
    const due = !host || (host.disconnectedAt !== null && now - host.disconnectedAt >= HOST_HANDOVER_MS);
    if (!due) return false;
    const next = this.nextHostCandidate();
    if (!next || next.id === this.s.hostId) return false;
    this.s.hostId = next.id;
    this.announceHost(next);
    return true;
  }

  private processAwaySkip(now: number): boolean {
    const at = this.awaySkipAt();
    if (at === null || now < at) return false;
    return this.systemAction({ type: 'skipTurn' }, now);
  }

  private processGameDeadline(now: number): boolean {
    const g = this.s.game;
    if (!g) return false;
    const d = nextDeadline(g);
    if (d === null || now < d) return false;
    return this.systemAction({ type: 'timeout' }, now);
  }

  /**
   * Close the Leaker vote once the only ones yet to vote have left the room. Someone who leaves
   * after the game ends isn't marked as left in it (their hand going face-up mid-vote could give
   * the Leaker away), so the vote would otherwise hold the rematch until its full minute ran out.
   */
  private processVoteOfLeavers(now: number): boolean {
    const g = this.s.game;
    const v = g?.vote;
    if (!g || g.phase !== 'GAME_OVER' || !v?.open) return false;
    const owing = g.players.filter((p) => !p.left && !v.votes[p.id]);
    if (owing.length === 0 || owing.some((p) => this.member(p.id))) return false;
    const due = clone(g);
    due.vote!.deadline = now;
    const r = applyAction(due, SYSTEM, { type: 'timeout' }, { now, rng: this.rng, timeScale: RoomCore.botDelayScale });
    if ('error' in r) return false;
    this.setGame(r.state, now);
    return true;
  }

  /** Which bot (if any) has to move now, and what kind of move it is. */
  private botToAct(): { bot: Member; kind: 'disprove' | 'turn' | 'post' | 'vote' } | null {
    const g = this.s.game;
    if (!g) return null;
    const botMember = (id: PlayerId | undefined) => {
      const m = id ? this.member(id) : undefined;
      return m?.bot && g.players.some((p) => p.id === m.id && !p.left) ? m : undefined;
    };
    if (g.phase === 'AWAITING_DISPROVE') {
      const m = botMember(g.pending?.disprover);
      return m ? { bot: m, kind: 'disprove' } : null;
    }
    if (g.phase === 'TURN' || g.phase === 'POST_THEORY') {
      const m = botMember(g.turn.playerId);
      return m ? { bot: m, kind: g.phase === 'TURN' ? 'turn' : 'post' } : null;
    }
    if (g.phase === 'GAME_OVER' && g.vote?.open) {
      const p = g.players.find((x) => !x.left && !g.vote!.votes[x.id] && botMember(x.id));
      const m = p ? this.member(p.id) : undefined;
      return m ? { bot: m, kind: 'vote' } : null;
    }
    return null;
  }

  /**
   * Decide the next bot move as soon as the game reaches it (once per decision point), and give
   * it the time a person would take over that particular decision.
   */
  private planBot(now: number): void {
    const next = this.botToAct();
    const g = this.s.game;
    if (!next || !g) {
      this.botPlan = null;
      return;
    }
    const key = `${g.id}:${g.seq}:${next.bot.id}:${next.kind}`;
    if (key === this.botSkipKey) {
      this.botPlan = null;
      return;
    }
    if (this.botPlan?.key === key) return;
    let action: Action | null = null;
    let think: number = BOT_THINK_MS.min;
    try {
      const view = viewFor(g, next.bot.id);
      if (view.pending && key === this.botShowKey) view.pending.canLie = false;
      action = botAction(view, next.bot.bot!, this.rng);
      if (action) think = botThinkMs(view, next.bot.bot!, action, this.rng);
    } catch {
      // A bot that can't think must not take the room's timers down with it (handled in processBot).
      action = null;
    }
    let at = now + Math.round(think * RoomCore.botDelayScale);
    const passAt = next.kind === 'disprove' && g.pending?.canLie ? g.pending.passAt : undefined;
    // A bot Leaker's lie is told by the drawn pass time, so it goes public exactly when an honest
    // pass would have. Showing a card instead still takes the bot's own time.
    if (action?.type === 'lie' && passAt !== undefined) at = Math.max(now, Math.min(at, passAt));
    // A bot's only card goes when the game's own automatic show draws it, like anyone else's: from
    // the bot's own clock it could land early, and so tell the table that card was its only one.
    // (A Leaker bot that could pretend and doesn't keeps its own draw: the game's waits out the lie window.)
    const p = g.pending;
    if (action?.type === 'disprove' && next.kind === 'disprove' && p?.auto && !p.canLie) at = Math.max(now, p.deadline);
    // Planned afresh after a restart, a bot may have little of its 30 s left: it still picks a card
    // itself, rather than the log telling everyone it ran out of time.
    if (action?.type === 'disprove' && next.kind === 'disprove' && p && !p.auto) at = Math.max(now, Math.min(at, p.deadline - BOT_SPARE_MS));
    // Likewise its turn (or vote): with a few seconds left on the clock it thinks faster, instead of
    // the log saying a bot ran out of time.
    const due = next.kind === 'disprove' ? null : nextDeadline(g);
    if (action && due !== null) at = Math.max(now, Math.min(at, due - BOT_SPARE_MS));
    this.botPlan = { key, bot: next.bot.id, at, action };
  }

  private processBot(now: number): boolean {
    this.planBot(now);
    const plan = this.botPlan;
    const g = this.s.game;
    if (!plan || !g || now < plan.at) return false;
    this.botPlan = null;
    const action = plan.action;
    const r = action ? applyAction(g, plan.bot, action, { now, rng: this.rng, timeScale: RoomCore.botDelayScale }) : null;
    if (action?.type === 'lie' && r && 'error' in r) {
      this.botShowKey = plan.key; // the chance to pretend has gone (planBot picks a card to show)
      return false;
    }
    if (!r || 'error' in r) {
      this.botSkipKey = plan.key; // nothing sensible to do here; wait for the state to change
      // On its own turn nothing else moves the game on when the turn timer is off (a bot is
      // never "away"), so pass its turn rather than leave the table stuck. A disprove or vote
      // always has a deadline that ends it.
      if ((g.phase === 'TURN' || g.phase === 'POST_THEORY') && g.turn.playerId === plan.bot) return this.systemAction({ type: 'skipTurn' }, now);
      return false;
    }
    this.setGame(r.state, now);
    if (action?.type === 'lie' && this.lieStillHidden()) {
      // A bot has no screen to update, and a broadcast now would give the lie away.
      this.dirty = true;
      return false;
    }
    return true;
  }

  /** A lie has been told but hasn't gone public yet. */
  private lieStillHidden(): boolean {
    const g = this.s.game;
    return g?.phase === 'AWAITING_DISPROVE' && !!g.pending?.lied;
  }

  /** When the active player's turn should be skipped because they're disconnected. */
  private awaySkipAt(): number | null {
    const g = this.s.game;
    if (!g || (g.phase !== 'TURN' && g.phase !== 'POST_THEORY')) return null;
    const m = this.member(g.turn.playerId);
    if (!m || m.disconnectedAt === null) return null;
    const turnStart = this.s.turnSeen?.number === g.turn.number ? this.s.turnSeen.at : m.disconnectedAt;
    return Math.max(m.disconnectedAt, turnStart) + AWAY_SKIP_MS;
  }

  private nextHostCandidate(): Member | undefined {
    const players = this.players().filter((m) => !m.bot);
    const n = players.length;
    // Start just after the current host's seat (or at seat 0 if the host is gone).
    const start = players.findIndex((p) => p.id === this.s.hostId);
    for (let k = 1; k <= n; k++) {
      const p = players[(((start + k) % n) + n) % n]!;
      if (p.disconnectedAt === null && p.id !== this.s.hostId) return p;
    }
    return this.s.members.find((m) => m.role === 'spectator' && m.disconnectedAt === null && !m.bot && m.id !== this.s.hostId);
  }

  private expire(): void {
    this.s.expired = true;
    this.dirty = true;
    for (const id of this.conns.keys()) {
      this.transport.send(id, { type: 'toast', message: 'This room expired after 30 minutes of quiet.', tone: 'warn' });
      this.sendError(id, 'ROOM_NOT_FOUND', 'This room has expired.');
      this.transport.close(id, 4004, 'Room expired');
    }
    this.conns.clear();
  }

  // -------------------------------------------------------------------------
  // Views
  // -------------------------------------------------------------------------

  private broadcast(now: number): void {
    for (const id of this.conns.keys()) this.sendView(id, now);
  }

  private sendView(connId: string, now: number): void {
    const conn = this.conns.get(connId);
    if (!conn) return;
    const me = conn.memberId ? this.member(conn.memberId) : undefined;
    this.transport.send(connId, {
      type: 'view',
      serverNow: now,
      room: this.roomView(me, now),
      game: this.s.game ? viewFor(this.s.game, me?.id ?? null) : null,
    });
  }

  /** Shown as here until they've been gone AWAY_SHOW_MS (or already announced away). */
  private shownConnected(m: Member, now: number): boolean {
    if (m.disconnectedAt === null) return true;
    return this.awayShown.get(m.id) !== m.disconnectedAt && now - m.disconnectedAt < AWAY_SHOW_MS;
  }

  private roomView(me: Member | undefined, now: number): RoomView {
    const order = [...this.players(), ...this.s.members.filter((m) => m.role === 'spectator')];
    const members: RoomMember[] = order.map((m) => ({
      id: m.id,
      name: m.name,
      avatar: { ...m.avatar },
      role: m.role,
      connected: this.shownConnected(m, now),
      isHost: m.id === this.s.hostId,
      bot: m.bot ?? null,
    }));
    return {
      code: this.s.code,
      stage: this.s.game ? 'game' : 'lobby',
      you: me ? { id: me.id, role: me.role, isHost: me.id === this.s.hostId } : null,
      hostId: this.s.hostId,
      members,
      settings: { ...this.s.settings },
      scoreboard: this.s.scoreboard.map((e) => ({ ...e, points: e.points ?? 0, bot: e.bot ?? null, avatar: { ...e.avatar } })),
      gamesPlayed: this.s.gamesPlayed,
      hindsight:
        // Held back until the Leaker vote closes: the Leaker's replay trusts every "can't",
        // so their line would stand out and give them away.
        this.s.game && !this.s.game.vote?.open && this.s.hindsight?.gameId === this.s.game.id && this.s.hindsight.pending.length === 0
          ? this.s.hindsight.results.map((r) => ({ ...r }))
          : null,
    };
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  private member(id: PlayerId): Member | undefined {
    return this.s.members.find((m) => m.id === id);
  }

  private players(): Member[] {
    return this.s.members.filter((m) => m.role === 'player');
  }

  private isConnected(memberId: PlayerId): boolean {
    for (const c of this.conns.values()) if (c.memberId === memberId) return true;
    return false;
  }

  private removeMember(id: PlayerId): void {
    // Picked while the host still has a seat, so it's the seat after theirs (not seat one).
    const next = this.s.hostId === id ? this.nextHostCandidate() : undefined;
    this.s.members = this.s.members.filter((m) => m.id !== id);
    this.awayShown.delete(id);
    this.reactTokens.delete(id);
    this.chatTokens.delete(id);
    if (this.s.hostId === id) {
      this.s.hostId = null;
      // Only someone who's here can take over. With nobody here, whoever arrives next becomes host on join.
      if (next) {
        this.s.hostId = next.id;
        this.announceHost(next);
      }
    }
  }

  /** In the lobby, give free seats to spectators in the order they arrived. */
  private fillSeats(): void {
    let free = MAX_PLAYERS - this.players().length;
    for (const m of this.s.members) {
      if (free <= 0) break;
      if (m.role === 'spectator') {
        m.role = 'player';
        free -= 1;
      }
    }
  }

  /**
   * Names of people no longer in the room who have (or will have) a scoreboard row: taken too, or
   * the board would show two identical rows. That's rows that stay after someone goes, and players
   * who left the game on now (their row is only written when it ends). `self` and the id this
   * `token` left behind are theirs: someone coming back doesn't clash with their own old name.
   */
  private boardNamesOfOthers(self: PlayerId | null, token: string): string[] {
    const past = this.s.departed?.find((d) => d.token === token)?.id;
    const others = (id: PlayerId) => id !== self && id !== past && !this.member(id);
    return [
      ...this.s.scoreboard.filter((e) => others(e.id)).map((e) => e.name),
      ...(this.s.game?.players ?? []).filter((p) => others(p.id)).map((p) => p.name),
    ];
  }

  private uniqueName(base: string, selfId: PlayerId | null, alsoTaken: readonly string[] = []): string {
    const taken = new Set([...this.s.members.filter((m) => m.id !== selfId).map((m) => m.name), ...alsoTaken].map((n) => n.toLowerCase()));
    if (!taken.has(base.toLowerCase())) return base;
    for (let n = 2; ; n++) {
      const suffix = ` ${n}`;
      const room = NAME_MAX - suffix.length;
      // A single grapheme longer than the room left (a letter piled with accents) is cut through
      // rather than dropped, or the name would be just " 2".
      const trimmed = (trimGraphemes(base, room) || Array.from(base).slice(0, room).join('')).trimEnd();
      const candidate = `${trimmed}${suffix}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  /**
   * Someone removed after the grace period is back: give them their old id so their scoreboard
   * row (and a finished game they were in) is theirs again, instead of a second row with their name.
   * Not while a live game has them as a player who left: that seat is gone for this game, so
   * they watch under a new id and get the old one back at the rematch (see reclaimIds).
   */
  private returningId(token: string): PlayerId | null {
    const back = this.s.departed?.find((d) => d.token === token);
    if (!back) return null;
    if (this.s.game?.players.some((p) => p.id === back.id && p.left)) return null;
    this.s.departed = this.s.departed!.filter((d) => d !== back);
    if (this.member(back.id)) return null;
    return back.id;
  }

  /** Back in the lobby: anyone who came back while the game they left was running takes their old id again. */
  /** True if any chat line changed hands. */
  private reclaimIds(): boolean {
    let chatMoved = false;
    for (const m of this.s.members) {
      const back = this.s.departed?.find((d) => d.token === m.token);
      if (!back) continue;
      this.s.departed = this.s.departed!.filter((d) => d !== back);
      if (this.member(back.id)) continue;
      const old = m.id;
      m.id = back.id;
      if (this.s.hostId === old) this.s.hostId = back.id;
      for (const c of this.conns.values()) if (c.memberId === old) c.memberId = back.id;
      // What they said while watching is theirs too (pages match "You" by id).
      for (const l of this.s.chat ?? []) {
        if (l.from !== old) continue;
        l.from = back.id;
        chatMoved = true;
      }
      // They only watched under the new id, so it has no scoreboard row worth keeping.
      this.s.scoreboard = this.s.scoreboard.filter((e) => e.id !== old);
      // Their old row goes by the name they came back with, as a rename would.
      const entry = this.s.scoreboard.find((e) => e.id === back.id);
      if (entry) {
        entry.name = m.name;
        entry.avatar = { ...m.avatar };
      }
    }
    return chatMoved;
  }

  private sendChatHistory(connId: string): void {
    this.transport.send(connId, { type: 'chat', lines: (this.s.chat ?? []).map((l) => ({ ...l, avatar: { ...l.avatar } })), reset: true });
  }

  /** A colour nobody in the room has yet (else one the fewest have), so a bot never looks like someone else. */
  private freeColor(): string {
    const uses = new Map<string, number>(AVATAR_COLORS.map((c) => [c, 0]));
    for (const m of this.s.members) {
      const c = m.avatar.color.toUpperCase();
      if (uses.has(c)) uses.set(c, uses.get(c)! + 1);
    }
    const fewest = Math.min(...uses.values());
    const pool = AVATAR_COLORS.filter((c) => uses.get(c) === fewest);
    return pool[this.rng.int(pool.length)]!;
  }

  /** The first robot drawing no other bot here has. */
  private freeBotGlyph(): string {
    const taken = new Set(this.s.members.map((m) => m.avatar.glyph));
    return BOT_GLYPHS.find((g) => !taken.has(g)) ?? BOT_GLYPHS[this.s.members.filter((m) => m.bot).length % BOT_GLYPHS.length]!;
  }

  private newMemberId(): PlayerId {
    for (;;) {
      const id = randomId(this.rng, 8);
      if (!this.member(id)) return id;
    }
  }

  private takeToken(conn: Conn, now: number): boolean {
    const elapsed = Math.max(0, now - conn.lastRefill) / 1000;
    conn.tokens = Math.min(RATE_CAPACITY, conn.tokens + elapsed * RATE_REFILL_PER_SEC);
    conn.lastRefill = now;
    if (conn.tokens < 1) return false;
    conn.tokens -= 1;
    return true;
  }

  private touch(now: number): void {
    this.s.lastActivity = now;
    this.dirty = true;
  }

  private sendError(connId: string, code: ErrorCode, message: string): void {
    const a = this.answering;
    // Only the socket whose message is being handled gets told which one it was: an error sent to
    // someone else meanwhile (a kick, a leave) isn't an answer to anything they sent.
    this.transport.send(connId, a && a.connId === connId ? { type: 'error', code, message, for: a.type } : { type: 'error', code, message });
  }

  private toastTo(connId: string, message: string, tone: 'info' | 'warn' | 'good'): void {
    this.transport.send(connId, { type: 'toast', message, tone });
  }

  private toastAll(message: string, tone: 'info' | 'warn' | 'good'): void {
    for (const id of this.conns.keys()) this.toastTo(id, message, tone);
  }

  /** The new host hears it addressed to them, not their own name in the third person. */
  private announceHost(host: Member): void {
    for (const [id, c] of this.conns) this.toastTo(id, c.memberId === host.id ? "You're now the host." : `${host.name} is now the host.`, 'info');
  }
}

