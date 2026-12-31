'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { PARTY, type ClientMessage, type RoomView, type ServerMessage } from '@wasnt-me/server/protocol';
import PartySocket from 'partysocket';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { serverConfig } from './config';
import { getToken, loadProfile, type Profile } from './identity';
import { clearInRoom, LEFT_KEY, noteInRoom } from './lastRoom';
import { applyIntents, confirmLate, count, expire, lapse, INTENT_TTL_MS, inFlight, isTracked, lateRefusal, makeIntent, nextExpiry, refuse, settle, settleReport, shownAnyway, type Intent, type TrackedType } from './optimistic';
import { readJson, readStorage, removeStorage, writeJson } from './storage';
import { arrivalFor, trackingAllowed } from './track';
import { receiveReaction } from '@/components/reactions/store';
import { isMuted } from '@/components/chat/mute';
import { chatRefused, clearChat, receiveChat } from '@/components/chat/store';

/**
 * What LEFT_KEY holds. The server tells every tab of yours that is connected that you left, but
 * one whose socket was down at the time (a phone asleep, a blip) would rejoin on reconnect and
 * put you straight back in the room. This lets it see you left and go home instead.
 *
 * `id` is random, so each leave writes a mark no earlier page can have seen (clocks aside).
 */
type LeftMark = { code: string; at: number; id: string };

/** A leave of this room written since the page opened (when the mark was `atOpen`). */
function leftSince(code: string, atOpen: string | null): boolean {
  const raw = readStorage(LEFT_KEY);
  if (!raw || raw === atOpen) return false;
  return readJson<LeftMark>(LEFT_KEY)?.code === code;
}

function leftMarkId(): string {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting' | 'not-found' | 'kicked' | 'full' | 'left';

export interface Toast {
  id: number;
  message: string;
  tone: 'info' | 'warn' | 'good' | 'error';
}

export interface Snapshot {
  room: RoomView;
  game: PlayerView | null;
  /** serverNow - Date.now() when the snapshot arrived; add to Date.now() to get server time. */
  clockOffset: number;
  /** Bumps on every (re)connect, so UI waiting on a reply can tell a message may have been lost. */
  connection: number;
  /** Moves sent and not yet settled by the server: their buttons stay locked meanwhile. */
  sending: TrackedType[];
  /** Bots asked for that haven't been seated yet: each one will take a seat. */
  addingBots: number;
}

type ServerSnapshot = Omit<Snapshot, 'sending' | 'addingBots'>;

let intentSeq = 0;

let toastSeq = 0;

/**
 * A socket can die without closing (Wi-Fi to mobile data, a dead zone, a sleeping router): it
 * stays "open", sends vanish, and nothing says so. After this long with no word from the
 * server, or straight after sending something, the page asks "still there?"...
 */
const QUIET_MS = 15_000;
/** ...and reconnects if no answer comes back within this long. */
const PONG_WAIT_MS = 6_000;

/**
 * One websocket per room page. The server sends full snapshots; we keep the latest, with the
 * moves we've sent and it hasn't settled yet applied on top (see optimistic.ts).
 */
export function useRoom(code: string, profile: Profile | null) {
  const [server, setServer] = useState<ServerSnapshot | null>(null);
  // Another room's chat never shows here, even for a moment.
  useEffect(() => clearChat(), [code]);
  /** The latest server snapshot, for the base of a move sent before React re-renders. */
  const serverRef = useRef<ServerSnapshot | null>(null);
  const [intents, setIntents] = useState<Intent[]>([]);
  /** The same intents, current between renders: every change goes through `updateIntents`. */
  const intentsRef = useRef<Intent[]>([]);
  const updateIntents = useCallback((fn: (prev: Intent[]) => Intent[]) => {
    const next = fn(intentsRef.current);
    if (next === intentsRef.current) return;
    intentsRef.current = next;
    setIntents(next);
  }, []);
  /** Turn moves a view settled only by the game moving on: a refusal may still follow (see lateRefusal). */
  const overtakenRef = useRef<Intent[]>([]);
  /** Lobby changes given up on (no answer in time, or the socket dropped): a later view may show they went through. */
  const lapsedRef = useRef<Intent[]>([]);
  /**
   * Kinds of change a view has just shown went through after all, counted as still sending for
   * that one render: the screen flips forward again, and that isn't the server undoing anything
   * (so the lobby doesn't scribble "didn't save" on it).
   */
  const [late, setLate] = useState<TrackedType[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const socketRef = useRef<PartySocket | null>(null);
  /** Asks the server for a pong now (unless already waiting for one). */
  const probeRef = useRef<() => void>(() => {});
  /** A move went out and the server hasn't said anything since: if the socket drops now, it may be lost. */
  const unackedRef = useRef(false);
  /** Leave was sent on this page: if the socket drops before LEFT comes back, go home, don't rejoin. */
  const leavingRef = useRef(false);
  /** When this page last sent a reaction (see the error handler: an older server refuses them). */
  const reactedAtRef = useRef(0);
  const profileRef = useRef<Profile | null>(profile);
  profileRef.current = profile;

  const pushToast = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    const id = ++toastSeq;
    setToasts((t) => [...t.slice(-3), { id, message, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 5000 : 4000);
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const sendJoin = useCallback(() => {
    const ws = socketRef.current;
    // Another tab may have renamed us since this one loaded; rejoin with the saved profile.
    const p = profileRef.current ? (loadProfile() ?? profileRef.current) : null;
    if (!ws || ws.readyState !== WebSocket.OPEN || !p) return;
    const msg: ClientMessage = { type: 'join', token: getToken(), name: p.name, avatar: p.avatar };
    // For the admin's player counts only (the server counts a device once per room, by a hash).
    if (trackingAllowed()) msg.via = arrivalFor(code);
    ws.send(JSON.stringify(msg));
  }, [code]);

  useEffect(() => {
    const cfg = serverConfig();
    const dial = (id?: string) =>
      new PartySocket({
        host: cfg.host,
        protocol: cfg.wsProtocol,
        party: PARTY,
        room: code,
        id,
        // Retry quickly after a blip, back off if the server is really gone.
        minReconnectionDelay: 400,
        maxReconnectionDelay: 8000,
        reconnectionDelayGrowFactor: 1.6,
      });
    let ws = dial();
    socketRef.current = ws;
    // Anything you left before this page opened (coming back by code) doesn't count. Compared by
    // the mark itself, not by time, so a clock change between tabs can't misjudge it.
    const markAtOpen = readStorage(LEFT_KEY);
    let terminal = false;
    leavingRef.current = false;
    // Once a view names us, we're in: a later ROOM_FULL can only be a refused bot, not our seat.
    let joined = false;
    // We've been seated on some socket before: the anonymous view a new socket gets before our
    // rejoin lands would flash the splash screen and remount the game, so it's skipped.
    let wasIn = false;
    // A late-delivered message only ever makes the offset sample too small, so keep the
    // largest recent sample. It expires after a minute so a real clock change still lands.
    let best: { offset: number; at: number } | null = null;
    let connection = 0;
    // When the server last said anything, and when we asked "still there?" (null: not waiting).
    let heardAt = Date.now();
    let pingAt: number | null = null;
    // When the last ping went out, for timing its pong. Only a pong clears it: views queued while
    // the phone slept can arrive before the pong.
    let clockAskedAt: number | null = null;
    const probe = () => {
      if (terminal || pingAt !== null || ws.readyState !== WebSocket.OPEN) return;
      pingAt = Date.now();
      // Time the first ping still waiting for its pong, not a later one that overtook it.
      clockAskedAt ??= pingAt;
      ws.send(JSON.stringify({ type: 'ping' } satisfies ClientMessage));
    };
    probeRef.current = probe;
    const heartbeat = window.setInterval(() => {
      if (terminal || ws.readyState !== WebSocket.OPEN) return;
      if (pingAt !== null && Date.now() - pingAt > PONG_WAIT_MS) {
        // Silent for too long: drop this socket and dial again (the banner shows meanwhile).
        pingAt = null;
        ws.reconnect();
      } else if (Date.now() - heardAt > QUIET_MS) {
        probe();
      }
    }, 2000);

    const goneHome = () => {
      terminal = true;
      clearInRoom(code);
      setStatus('left');
      ws.close();
    };

    const onOpen = () => {
      // You left from another tab while this one was offline: don't rejoin.
      if (leftSince(code, markAtOpen)) return goneHome();
      // Redialled while our Leave was unanswered: we meant to go, so go.
      if (leavingRef.current) return goneHome();
      connection++;
      heardAt = Date.now();
      pingAt = clockAskedAt = null;
      // A fresh socket hasn't rejoined yet: ROOM_FULL on this join would mean our seat is gone.
      joined = false;
      setStatus('open');
      sendJoin();
    };
    const onClose = () => {
      // Whatever was in flight may never have arrived: show only what the server last said.
      lapsedRef.current = [...lapsedRef.current, ...lapse(intentsRef.current)];
      updateIntents(() => []);
      if (terminal) return;
      if (leavingRef.current) {
        // The answer to our Leave got lost with the socket. Rejoining would put us back in the room
        // we just left (as a new member if the leave did land), so take it as done.
        writeJson(LEFT_KEY, { code, at: Date.now(), id: leftMarkId() } satisfies LeftMark);
        return goneHome();
      }
      setStatus('reconnecting');
      if (unackedRef.current) {
        unackedRef.current = false;
        pushToast('The connection dropped just after your move. Once you’re back, check it went through.', 'warn');
      }
    };
    const onMessage = (e: MessageEvent) => {
      // Anything at all from the server proves the socket is alive.
      const waiting = pingAt !== null;
      heardAt = Date.now();
      pingAt = null;
      unackedRef.current = false;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(e.data)) as ServerMessage;
      } catch {
        return;
      }
      if (msg.type === 'pong') {
        // A quick round trip resets the clock offset, overriding views that were queued while
        // the phone slept: those arrive late all at once, so they'd set the countdowns too high.
        const at = Date.now();
        const askedAt = clockAskedAt;
        clockAskedAt = null;
        if (askedAt !== null && typeof msg.serverNow === 'number' && at - askedAt < 2_000) {
          // serverNow - at, not the round trip's midpoint: like a view's sample it can only be too
          // low, never too high, so a later, larger view sample still wins.
          best = { offset: msg.serverNow - at, at };
          const cur = serverRef.current;
          if (cur && Math.abs(cur.clockOffset - best.offset) > 250) {
            const next = { ...cur, clockOffset: best.offset };
            serverRef.current = next;
            setServer(next);
          }
        }
        return;
      }
      // Someone's quick reaction: shown for a moment, never part of the room or the game.
      if (msg.type === 'react') {
        // Not from someone you've muted in this room.
        if (!isMuted(code, msg.from)) receiveReaction(msg.from, msg.reaction);
        return;
      }
      if (msg.type === 'chat') {
        receiveChat(msg.lines, msg.reset);
        return;
      }
      // A reaction refused as unknown (a server from before reactions, or a newer page's one): it's
      // a flourish, not worth an error toast, and it never touched a move.
      if (
        msg.type === 'error' &&
        msg.code === 'BAD_MESSAGE' &&
        !msg.for &&
        Date.now() - reactedAtRef.current < 5_000 &&
        (msg.message === 'Unknown message type.' || msg.message === 'Unknown reaction.')
      ) {
        return;
      }
      // A server from before pings existed answers one with "Unknown message type": that's
      // still an answer, and not something to show the player.
      if (waiting && msg.type === 'error' && msg.code === 'BAD_MESSAGE' && msg.message === 'Unknown message type.') return;
      if (msg.type === 'view') {
        const at = Date.now();
        const sample = msg.serverNow - at;
        if (!best || sample > best.offset || at - best.at > 60_000) best = { offset: sample, at };
        if (msg.room.you) {
          if (!joined) {
            // Back in by choice after leaving: let your other tabs of this room rejoin too.
            if (markAtOpen !== null && readStorage(LEFT_KEY) === markAtOpen && readJson<LeftMark>(LEFT_KEY)?.code === code) {
              removeStorage(LEFT_KEY);
            }
            noteInRoom(code);
          }
          joined = wasIn = true;
        } else if (wasIn) return;
        const next = { room: msg.room, game: msg.game, clockOffset: best.offset, connection };
        serverRef.current = next;
        setServer(next);
        const { kept, overtaken } = settleReport(intentsRef.current, next);
        updateIntents(() => kept);
        const now = Date.now();
        if (lapsedRef.current.length) {
          const report = confirmLate(lapsedRef.current, next, now);
          lapsedRef.current = report.lapsed;
          if (report.late.length) setLate(inFlight(report.late));
        }
        overtakenRef.current = [...overtakenRef.current.filter((i) => now - i.sentAt < INTENT_TTL_MS), ...overtaken];
      } else if (msg.type === 'toast') {
        pushToast(msg.message, msg.tone);
      } else if (msg.type === 'error') {
        // Refused: take back the move it answers (the toast below says why). Anything already
        // done by the last view is settled first, so an older move of the same kind isn't blamed.
        const last = serverRef.current;
        const pending = last ? settle(intentsRef.current, last) : intentsRef.current;
        const late = lateRefusal(pending, overtakenRef.current, msg.for, msg.code, Date.now());
        updateIntents(() => (late ? pending : refuse(pending, msg.for)));
        if (msg.for === 'chat') chatRefused();
        if (msg.code === 'ROOM_NOT_FOUND' || msg.code === 'KICKED' || msg.code === 'LEFT' || (msg.code === 'ROOM_FULL' && !joined)) {
          // The room is gone: the start page mustn't go on offering a way back to it.
          if (msg.code === 'ROOM_NOT_FOUND' && readJson<LeftMark>(LEFT_KEY)?.code === code) removeStorage(LEFT_KEY);
          if (msg.code === 'LEFT') writeJson(LEFT_KEY, { code, at: Date.now(), id: leftMarkId() } satisfies LeftMark);
          clearInRoom(code);
          terminal = true;
          setStatus(msg.code === 'KICKED' ? 'kicked' : msg.code === 'LEFT' ? 'left' : msg.code === 'ROOM_FULL' ? 'full' : 'not-found');
          ws.close();
          return;
        }
        if (late) {
          // Not "It's not your turn": the move was fine, the clock just beat it there.
          overtakenRef.current = overtakenRef.current.filter((i) => i !== late);
          if (last && shownAnyway(late, last)) return;
          pushToast('Too late: time ran out just before your move got there.', 'warn');
          return;
        }
        pushToast(msg.message, 'error');
      }
    };
    const listen = () => {
      ws.addEventListener('open', onOpen);
      ws.addEventListener('close', onClose);
      ws.addEventListener('message', onMessage);
    };
    listen();

    // Phones drop sockets when the screen locks; reconnect the moment the page is back
    // instead of waiting for the backoff timer.
    const wake = () => {
      if (terminal || document.visibilityState !== 'visible') return;
      if (ws.readyState === WebSocket.CLOSING) ws.reconnect();
      else if (ws.readyState === WebSocket.CLOSED) {
        // A new socket, not ws.reconnect(): between tries that one only sits out the wait it's
        // already in (up to 8 s). Same id, so the server swaps it in for the one that dropped.
        ws.close();
        ws = dial(ws.id);
        socketRef.current = ws;
        listen();
      }
      // Still "open" after a sleep can mean dead without a close: make sure.
      else if (ws.readyState === WebSocket.OPEN) probe();
    };
    // On the way out (swiped back, tab closed, phone locked): the start page offers the way back,
    // and counts from now. Not after leaving for good: that has cleared the note already.
    const stillIn = () => {
      if (wasIn && !terminal) noteInRoom(code);
    };
    const hidden = () => {
      if (document.visibilityState === 'hidden') stillIn();
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', stillIn);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);

    return () => {
      stillIn();
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', stillIn);
      terminal = true;
      window.clearInterval(heartbeat);
      probeRef.current = () => {};
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      ws.close();
      socketRef.current = null;
    };
  }, [code, pushToast, sendJoin, updateIntents]);

  // (Re)join whenever the profile is set or edited.
  useEffect(() => {
    if (profile) sendJoin();
  }, [profile, sendJoin]);

  /** Returns false (and tells the player) when the socket isn't open and the message was dropped. */
  const send = useCallback(
    (msg: ClientMessage): boolean => {
      const ws = socketRef.current;
      // A reaction is a flourish: while offline it's simply dropped, and it's never a move to
      // keep an eye on (no "did it go through?" check, nothing shown ahead of the server).
      if (msg.type === 'react') {
        if (!ws || ws.readyState !== WebSocket.OPEN) return false;
        reactedAtRef.current = Date.now();
        ws.send(JSON.stringify(msg));
        return true;
      }
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        pushToast('Reconnecting… try again in a second.', 'warn');
        return false;
      }
      ws.send(JSON.stringify(msg));
      if (msg.type === 'leave') leavingRef.current = true;
      unackedRef.current = true;
      // Show it straight away; the server's next views confirm it or take it back.
      const base = serverRef.current;
      if (base && isTracked(msg)) {
        const intent = makeIntent(++intentSeq, msg, base, Date.now(), intentsRef.current);
        updateIntents((prev) => [...prev, intent]);
      }
      // If the socket died quietly, this would vanish: check now rather than in a while.
      probeRef.current();
      return true;
    },
    [pushToast, updateIntents],
  );

  // A move the server never answered (no view, no error) is given up on after a few seconds.
  useEffect(() => {
    const at = nextExpiry(intents);
    if (at === null) return;
    const t = window.setTimeout(
      () =>
        updateIntents((prev) => {
          // Never judged before `at`: a timer that fires a hair early (or a clock nudged back) would
          // expire nothing, leave `intents` unchanged, and so never be set again.
          const kept = expire(prev, Math.max(Date.now(), at));
          lapsedRef.current = [...lapsedRef.current, ...lapse(prev.filter((i) => !kept.includes(i)))];
          return kept;
        }),
      Math.max(0, at - Date.now()),
    );
    return () => window.clearTimeout(t);
  }, [intents, updateIntents]);

  // A late confirmation only needs to ride along with the view that brought it.
  useEffect(() => {
    if (late.length) setLate([]);
  }, [late]);

  const snapshot = useMemo<Snapshot | null>(() => {
    if (!server) return null;
    const shown = intents.length ? applyIntents(server, intents, Date.now() + server.clockOffset) : server;
    const sending = inFlight(intents);
    for (const t of late) if (!sending.includes(t)) sending.push(t);
    return { ...server, room: shown.room, game: shown.game, sending, addingBots: count(intents, 'addBot') };
  }, [server, intents, late]);

  return { snapshot, status, send, toasts, pushToast, dismissToast };
}
