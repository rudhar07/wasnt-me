'use client';

import { activeCategories, availableActions, gameCase, type Selection } from '@wasnt-me/engine';
import type { ClientMessage } from '@wasnt-me/server/protocol';
import { HandPalm, Notebook as NotebookIcon, PushPin, Scroll, type Icon } from '@/components/icons/Phosphor';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type SetStateAction } from 'react';
import { myLogResults } from '@/lib/clues';
import { describe, type EventLine } from '@/lib/events';
import { useGameSounds, useSoundSetting } from '@/lib/sound';
import { readJson, readStorage, removeStorage, writeJson, writeStorage } from '@/lib/storage';
import { ANSWER_COL, autoMarks, caseProgress, cellKey, displayMark, loadNotebook, notebookKey, saveNotebook, type Mark, type NotebookData } from '@/lib/notebook';
import type { Snapshot } from '@/lib/useRoom';
import { guidedNotebook } from '@/lib/guided';
import { guidePref } from '@/lib/guidePref';
import { ActionBar, pick, TURN_MOVES } from './ActionBar';
import { useBottomBarHeight } from './useBottomBarHeight';
import { YourTurnBanner } from './YourTurnBanner';
import { Board } from './Board';
import { leftIn } from './board/SuspectMeter';
import { useHeldEnter } from './board/useHeldEnter';
import { useLowDesk } from './board/useLowDesk';
import { Companion } from './companion/Companion';
import { FirstRunTour } from './onboarding/FirstRunTour';
import { EventLog } from './EventLog';
import { FeedbackSheet } from './feedback/FeedbackSheet';
import { HandPanel } from './HandPanel';
import { HandPeek } from './gestures/HandPeek';
import { LogDrawer } from './gestures/LogDrawer';
import { AccuseModal, DisproveModal, InboxModal, LogResultModal, RunLogsModal, ShownModal } from './modals';
import { Notebook } from './Notebook';
import { useNotebookFollow } from './notebook/follow';
import { PlayersStrip } from './PlayersStrip';
import { TableMoments } from './overlays/TableMoments';
import { Reveal } from './Reveal';
import { LeaveButton, nextHostAfter } from './LeaveButton';
import { LogGrip } from './log/LogGrip';
import { logDefault, logExpanded, logMax, STRIP_H, useLogSize } from './log/useLogSize';
import { useFewerAnimations } from '@/lib/motionPref';
import { useTextSize } from './settings/textSize';
import { TopBar } from './TopBar';
import { TurnNote } from './turn/TurnNote';
import { focusActionArea } from './ui';
import { Ink } from './icons/Ink';
import { ReactionAnnouncer } from './reactions/ReactionAnnouncer';

/**
 * "Tips seen" flags are kept for the last few games only, newest first: one key per game used
 * to pile up in localStorage forever (the notebook prunes its own keys the same way).
 */
const INBOX_RECENT = 'wm:inbox-games';
const INBOX_KEEP = 20;
function forgetOldInboxes(gameId: string): void {
  const list = readJson<string[]>(INBOX_RECENT);
  const before = Array.isArray(list) ? list.filter((g) => typeof g === 'string') : [];
  if (before[0] === gameId) return;
  const keep = [gameId, ...before.filter((g) => g !== gameId)].slice(0, INBOX_KEEP);
  writeJson(INBOX_RECENT, keep);
  // Only once the list is full: until then a flag missing from it may belong to a game still
  // running in another tab that was dismissed before this list existed.
  if (keep.length < INBOX_KEEP) return;
  const keepSet = new Set(keep);
  try {
    const stale: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith('wm:inbox:') && !keepSet.has(key.slice('wm:inbox:'.length))) stale.push(key);
    }
    stale.forEach(removeStorage);
  } catch {
    // Storage blocked: nothing stored to clear.
  }
}

/** The disprove clock left when the sheet takes over from the tips briefing (see briefingFirst). */
const BRIEFING_HOLD_MS = 12_000;

type Tab = 'board' | 'notebook' | 'log' | 'hand';
const TABS: Array<[Tab, Icon, string]> = [
  ['board', PushPin, 'Board'],
  ['notebook', NotebookIcon, 'Notebook'],
  ['log', Scroll, 'Log'],
  ['hand', HandPalm, 'Hand & tips'],
];

function loadPicks(key: string): Selection {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(key) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Selection) : {};
  } catch {
    return {};
  }
}

function readSession<T>(key: string): T | null {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(key) ?? 'null');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as T) : null;
  } catch {
    return null;
  }
}

function writeSession(key: string, value: Record<string, unknown>) {
  try {
    if (Object.keys(value).length) window.sessionStorage.setItem(key, JSON.stringify(value));
    else window.sessionStorage.removeItem(key);
  } catch {
    // Storage blocked: it just won't survive a reload.
  }
}

function savePicks(key: string, sel: Selection) {
  try {
    if (Object.keys(sel).length) window.sessionStorage.setItem(key, JSON.stringify(sel));
    else window.sessionStorage.removeItem(key);
  } catch {
    // Storage blocked: picks just won't survive a reload.
  }
}

export function Game({ code, snapshot, send }: { code: string; snapshot: Snapshot; send: (m: ClientMessage) => boolean }) {
  const game = snapshot.game!;
  const { room, clockOffset } = snapshot;
  const c = gameCase(game);
  const actions = availableActions(game);
  const phoneBar = useBottomBarHeight();
  const lowDesk = useLowDesk();
  useHeldEnter();
  const me = game.me;

  const [tab, setTab] = useState<Tab>('board');
  // Phones: each section keeps its own place on the page. Sharing the window's one scroll, a board
  // scrolled to its last row opened the log or the tips part-way down (or clamped to the bottom of
  // a shorter one), and coming back lost the place on the board.
  const tabScroll = useRef<Partial<Record<Tab, number>>>({});
  const gridRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const switchTab = (t: Tab) => {
    if (t === tab) return;
    tabScroll.current[tab] = window.scrollY;
    setTab(t);
  };
  useLayoutEffect(() => {
    const grid = gridRef.current;
    const nav = navRef.current;
    const pinned = nav && (getComputedStyle(nav).position === 'sticky' ? nav : nav.parentElement);
    const pinnedH = pinned?.offsetHeight ?? 0;
    const saved = tabScroll.current[tab];
    if (saved !== undefined) window.scrollTo(0, saved);
    else if (grid && nav) {
      // First visit: from the top of the section, just under the pinned tabs, if the page was
      // already scrolled past that point (scrolled less, leave it be).
      const top = grid.getBoundingClientRect().top + window.scrollY - pinnedH;
      if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
    }
    // Phones: the notebook opened with its grid half under the action bar, below the players,
    // the title and the how-to. Bring the whole grid box (sized to fit between the tabs and the
    // action bar) into view, keeping as much of the title above it as still fits.
    if (tab !== 'notebook' || phoneBar === null || !grid) return;
    const box = grid.querySelector('[data-testid="notebook"] table')?.parentElement;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const by = Math.min(rect.bottom - (window.innerHeight - phoneBar - 88), rect.top - pinnedH);
    if (by > 1) window.scrollBy(0, by);
  }, [tab]);
  // The cards picked on the board, kept for this tab so a reload or reconnect mid-turn
  // doesn't throw them away (sessionStorage: gone once the tab is closed).
  const picksKey = `wm:picks:${code}:${game.gameId}`;
  const [selection, setPicked] = useState<Selection>(() => loadPicks(picksKey));
  const setSelection = useCallback(
    (u: SetStateAction<Selection>) =>
      setPicked((prev) => {
        const next = typeof u === 'function' ? u(prev) : u;
        savePicks(picksKey, next);
        return next;
      }),
    [picksKey],
  );
  // Loaded on the first render, not in an effect: a reload must not look like every saved mark
  // just happened (each one would set off its +1, strike, poof and the cracked banner).
  const [notebook, setNotebook] = useState<NotebookData>(() => loadNotebook(code, game.gameId));
  // A new game straight in (a reconnect that missed the lobby): swap in its notebook during this
  // render, so the old case's marks never show (or announce "solved") against the new one.
  const [notebookFor, setNotebookFor] = useState(`${code}:${game.gameId}`);
  if (notebookFor !== `${code}:${game.gameId}`) {
    setNotebookFor(`${code}:${game.gameId}`);
    setNotebook(loadNotebook(code, game.gameId));
  }
  const [accuseOpen, setAccuseOpen] = useState(false);
  const [disproveHidden, setDisproveHidden] = useState(false);
  const [shownDismissed, setShownDismissed] = useState<string | null>(null);
  const [revealOpen, setRevealOpen] = useState(true);
  // Lines already there when the page opened (a reload, a spectator arriving mid-game) aren't
  // news: only what lands after counts towards the LOG tab's unread badge. Kept per game, so a
  // new game reached without a remount counts from its start. By seq, the last entry seen.
  const lastSeq = game.log.at(-1)?.seq ?? 0;
  const [seen, setSeen] = useState(() => ({ gameId: game.gameId, seq: lastSeq }));
  const seenSeq = seen.gameId === game.gameId ? seen.seq : 0;
  const markLogSeen = useCallback(() => setSeen({ gameId: game.gameId, seq: lastSeq }), [game.gameId, lastSeq]);
  const [logsOpen, setLogsOpen] = useState(false);
  // The turn ran out (or passed) with Accuse or Run logs open: forget it, or it would reopen
  // by itself next turn and hold back feedback the whole round.
  const canAccuseNow = actions.accuse;
  const canRunLogsNow = actions.runLogs;
  useEffect(() => {
    if (!canAccuseNow) setAccuseOpen(false);
  }, [canAccuseNow]);
  useEffect(() => {
    if (!canRunLogsNow) setLogsOpen(false);
  }, [canRunLogsNow]);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useSoundSetting();
  useGameSounds(game, soundOn);

  // Log results: pop up only ones that arrive while this page is open.
  const logResults = myLogResults(game);
  const latestLog = logResults.at(-1) ?? null;
  // Kept per game: log numbers start again in a new one, and a reconnect straight into it would
  // otherwise keep its results quiet until they passed the old game's count.
  const [seenLog, setSeenLog] = useState<{ gameId: string; seq: number } | null>(null);
  const seenLogSeq = seenLog?.gameId === game.gameId ? seenLog.seq : null;
  useEffect(() => {
    if (seenLogSeq === null) setSeenLog({ gameId: game.gameId, seq: latestLog?.seq ?? 0 });
  }, [seenLogSeq, latestLog, game.gameId]);
  // Not once the case is closed: the report takes over, not an old answer on top of its opening.
  const freshLogResult = game.phase !== 'GAME_OVER' && latestLog && seenLogSeq !== null && latestLog.seq > seenLogSeq ? latestLog : null;

  // Tips inbox: once per game, remembered across refreshes.
  useEffect(() => {
    const key = `wm:inbox:${game.gameId}`;
    if (me && (me.clues.length || game.leakerMode) && game.phase !== 'GAME_OVER' && !readStorage(key)) setInboxOpen(true);
  }, [game.gameId, me, game.phase]);
  // Another tab of the same player dismissed the tips or the shown card: follow it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === `wm:inbox:${game.gameId}` && e.newValue) setInboxOpen(false);
      if (e.key === 'wm:shown' && e.newValue) setShownDismissed(e.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [game.gameId]);
  const closeInbox = () => {
    writeStorage(`wm:inbox:${game.gameId}`, '1');
    forgetOldInboxes(game.gameId);
    setInboxOpen(false);
  };

  // When an action swaps out the button that had focus (Make theory, End turn, View board),
  // focus would fall to the page and a keyboard user has to Tab through everything again.
  const focusKey = `${game.phase}:${game.turn.number}:${revealOpen}`;
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const lost = !document.activeElement || document.activeElement === document.body;
      if (lost && !document.querySelector('[role="dialog"][aria-modal="true"]')) focusActionArea();
    });
    return () => window.cancelAnimationFrame(id);
  }, [focusKey]);

  // "Your turn" banner. It waits for a table moment on screen (the card just shown, the last
  // theory's case file) to finish instead of landing on top of it.
  const myTurnNow = !!me && game.turn.playerId === me.id && game.phase === 'TURN';
  // The "Your turn" live region starts out empty and is filled a moment later: a live region
  // only speaks changes, so going first (or reloading on my turn) it was mounted already holding
  // the words and said nothing.
  const [turnLive, setTurnLive] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setTurnLive(true), 400);
    return () => window.clearTimeout(t);
  }, []);
  const [moment, setMoment] = useState<'theory' | 'shown' | 'nobody' | 'accused' | null>(null);
  const momentOn = moment !== null;
  // Keyed by game as well as turn: turn numbers start again in a new game, and a reconnect
  // straight into one would otherwise skip the splash on any turn number already done.
  const turnKey = `${game.gameId}:${game.turn.number}`;
  const [bannerDue, setBannerDue] = useState<string | null>(null);
  useEffect(() => {
    if (!myTurnNow) return;
    setBannerDue(turnKey);
    // A quick Make theory or Accuse ends the turn inside the 1.3s: take the banner down with it,
    // or it would hang over everyone else's turns until mine comes round again.
    return () => setBannerDue(null);
  }, [myTurnNow, turnKey]);
  // Which turn's banner has run, kept for this tab: a reload mid-turn must not play it again.
  const bannerKey = `wm:turn-banner:${code}`;
  const [bannerDone, setBannerShown] = useState<string | null>(() => {
    try {
      return window.sessionStorage.getItem(bannerKey);
    } catch {
      return null;
    }
  });
  const setBannerDone = (done: string) => {
    setBannerShown(done);
    try {
      window.sessionStorage.setItem(bannerKey, done);
    } catch {
      // Storage blocked: a reload just shows it once more.
    }
  };
  // The tips dialog holds it back too: it hides the banner, and the turn's one splash would
  // otherwise run out unseen behind it on the first turn.
  useEffect(() => {
    if (bannerDue === null || momentOn || inboxOpen || bannerDone === bannerDue) return;
    setBanner(bannerDue);
    const t = window.setTimeout(() => {
      setBanner(null);
      setBannerDone(bannerDue);
    }, 1300);
    return () => {
      window.clearTimeout(t);
      setBanner(null);
    };
  }, [bannerDue, bannerDone, momentOn, inboxOpen]);
  // Alibi keeps his chatter in while the banner is due or up: it has its own Alibi.
  const bannerPending = myTurnNow && bannerDone !== turnKey && !inboxOpen;

  // New game (rematch) → that game's picks, none yet (the notebook is swapped above).
  useEffect(() => {
    setPicked(loadPicks(picksKey));
    setRevealOpen(true);
    // The lobby (or the last game's report) was scrolled down to its Start button: without this,
    // a phone in landscape opens the game with the header and timer already scrolled away.
    window.scrollTo(0, 0);
    tabScroll.current = {};
  }, [code, game.gameId]);

  // Two tabs of the same player share one notebook: apply only what this tab changed on
  // top of the stored copy, and pick up the other tab's changes as they're saved.
  const updateNotebook = (next: NotebookData) => {
    const stored = loadNotebook(code, game.gameId);
    const marks = { ...stored.marks };
    for (const key of new Set([...Object.keys(notebook.marks), ...Object.keys(next.marks)])) {
      if (next.marks[key] === notebook.marks[key]) continue;
      if (key in next.marks) marks[key] = next.marks[key]!;
      else delete marks[key];
    }
    const merged = { marks, hideRuledOut: next.hideRuledOut, linkedOut: next.linkedOut ?? [] };
    setNotebook(merged);
    saveNotebook(code, game.gameId, merged);
  };
  const follow = useNotebookFollow(game, snapshot.connection);
  // Right-click a card on the board: the notebook's ✗ in its Answer? column, on or off. A ✓ or ?
  // the player put there goes under the ✗, not away: a second right-click brings it back (kept
  // for this tab). A card the notebook crossed out by itself (yours, face-up, shown to you) stays
  // crossed out.
  const underKey = `wm:crossed:${code}:${game.gameId}`;
  const crossOut = (card: string) => {
    const key = cellKey(card, ANSWER_COL);
    const marks = { ...notebook.marks };
    const under = readSession<Record<string, Mark | null>>(underKey) ?? {};
    if (displayMark(notebook.marks, auto, key) !== 'x') {
      under[key] = key in marks ? marks[key]! : null;
      marks[key] = 'x';
      follow.point(card);
    } else if (auto[key] === 'x') {
      // Crossed out by a fact since (shown to you, face-up): what was kept under it is stale.
      if (!(key in under) && !(key in marks)) return;
      delete under[key];
      delete marks[key];
    } else if (key in under) {
      const was = under[key];
      if (was) marks[key] = was;
      else delete marks[key];
      delete under[key];
    } else delete marks[key];
    writeSession(underKey, under);
    // The Answer? cell is now the player's own doing: unticking a holder later mustn't take it away.
    updateNotebook({ ...notebook, marks, linkedOut: (notebook.linkedOut ?? []).filter((c) => c !== card) });
  };
  // A change made in the notebook itself: any mark the board's cross was keeping under a cell
  // that changed is forgotten, or a later right-click brought back a stale ✓ or ? over the
  // player's own newer mark.
  const editNotebook = (next: NotebookData) => {
    const under = readSession<Record<string, Mark | null>>(underKey);
    if (under) {
      let dropped = false;
      for (const key of Object.keys(under)) {
        if (next.marks[key] === notebook.marks[key]) continue;
        delete under[key];
        dropped = true;
      }
      if (dropped) writeSession(underKey, under);
    }
    updateNotebook(next);
  };
  const notebookNow = useRef(notebook);
  useEffect(() => {
    notebookNow.current = notebook;
  }, [notebook]);
  useEffect(() => {
    const key = notebookKey(code, game.gameId);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      // Removed, not changed: another tab tidying up old games' notebooks counted this one as
      // old. Put it back rather than wiping the marks on screen (and the next save would only
      // have written this tab's latest change on top of nothing).
      if (e.newValue === null) saveNotebook(code, game.gameId, notebookNow.current);
      else setNotebook(loadNotebook(code, game.gameId));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [code, game.gameId]);

  // Guided games: the notebook works out everything that follows, unless this player switched it off.
  const [guideOn, setGuideOn] = guidePref.use();
  const guidedGame = game.settings.notebookMode === 'guided' && !!game.me;
  const guided = useMemo(() => (guidedGame && guideOn ? guidedNotebook(game) : null), [game, guidedGame, guideOn]);
  const auto = useMemo(() => (guided ? { ...autoMarks(game, 'rookie'), ...guided.marks } : autoMarks(game, game.settings.notebookMode)), [game, guided]);
  // How far my own notes have got, for the tape along the top bar. Spectators keep no notes.
  const progress = useMemo(
    () => (game.me ? caseProgress(activeCategories(c, game.settings), notebook.marks, auto) : undefined),
    [game.me, c, game.settings, notebook.marks, auto],
  );
  const ruledOut = useMemo(() => {
    const set = new Set<string>();
    for (const cat of c.categories) {
      for (const card of cat.cards) {
        if (displayMark(notebook.marks, auto, cellKey(card.id, ANSWER_COL)) === 'x') set.add(card.id);
      }
    }
    return set;
  }, [c, notebook.marks, auto]);
  // What the game itself has shown can't be the answer: the notebook's own crosses (in Detective
  // mode just my hand) and every card shown to me. Never a mark of mine, which can be wrong.
  const provenOut = useMemo(() => {
    const set = new Set<string>();
    for (const cat of c.categories) for (const card of cat.cards) if (auto[cellKey(card.id, ANSWER_COL)] === 'x') set.add(card.id);
    for (const { event: e } of game.log) if (e.type === 'disproved' && e.to === me?.id && e.card) set.add(e.card);
    return set;
  }, [c, auto, game.log, me?.id]);
  // Every category down to one card. Announced from here, not from the board, so phone users on
  // another tab (where the board is hidden) still hear it.
  // My turn comes round with my last theory still picked on the board, and Make theory lit to
  // ask the very same thing again. At the start of the turn, picks left exactly as that theory
  // lose the cards now ruled out (the one I was shown, my own): the rest stay, so a new theory is
  // a pick or two away, and the turn starts unlit. Left whole (nobody could disprove, none mine),
  // they stay as they are: that's the theory worth accusing, and Accuse opens with it filled in.
  // Picks changed since (made while waiting for my turn) are the player's plan, left alone.
  // Once a turn, kept for this tab: a reload mid-turn must not take back a card picked again since.
  const tidiedKey = `wm:picks-tidied:${code}`;
  const tidiedTurn = useRef<string | null>(null);
  useEffect(() => {
    if (!myTurnNow || !me || tidiedTurn.current === turnKey) return;
    tidiedTurn.current = turnKey;
    try {
      if (window.sessionStorage.getItem(tidiedKey) === turnKey) return;
      window.sessionStorage.setItem(tidiedKey, turnKey);
    } catch {
      // Storage blocked: the picks don't survive a reload either.
    }
    let last: Selection | null = null;
    // The card shown to me for it counts even in Detective mode, where the notebook leaves the
    // crossing out to me: I've seen it, and asking about it again tells me nothing.
    const shown = new Set<string>();
    for (let i = game.log.length - 1; i >= 0 && !last; i--) {
      const e = game.log[i]!.event;
      if (e.type === 'theory' && e.player === me.id) last = e.theory;
      else if (e.type === 'disproved' && e.to === me.id && e.card) shown.add(e.card);
    }
    if (!last) return;
    const filed = last;
    setSelection((prev) => {
      const cats = Object.keys(prev);
      if (cats.length !== Object.keys(filed).length || cats.some((cat) => prev[cat] !== filed[cat])) return prev;
      const kept = Object.fromEntries(Object.entries(prev).filter(([, card]) => !ruledOut.has(card) && !shown.has(card)));
      return Object.keys(kept).length === cats.length ? prev : kept;
    });
  }, [myTurnNow, turnKey, tidiedKey, me, game.log, ruledOut, setSelection]);
  const notesSolved = game.phase !== 'GAME_OVER' && activeCategories(c, game.settings).every((cat) => leftIn(cat, ruledOut) === 1);
  // Accuse opens with the board's picks; a row with no pick (or a pick the notes have since
  // crossed out) takes the one card the notebook still has in play there, if it's down to one.
  // Only a starting point from the player's own marks: they still check it and confirm.
  const accuseInitial = useMemo(() => {
    const out: Selection = { ...selection };
    for (const cat of activeCategories(c, game.settings)) {
      const pick = out[cat.id];
      if (pick && !ruledOut.has(pick)) continue;
      const left = cat.cards.filter((k) => !ruledOut.has(k.id));
      if (left.length === 1) out[cat.id] = left[0]!.id;
    }
    return out;
  }, [selection, c, game.settings, ruledOut]);

  // Re-open the disprove sheet for every new request.
  const pendingKey = game.pending ? `${game.gameId}:${game.turn.number}:${game.pending.theorist}` : null;
  useEffect(() => setDisproveHidden(false), [pendingKey]);
  // A bot can open the game with a theory a second in, while the tips briefing is still being
  // read: the briefing stays up and the disprove sheet comes straight after it, rather than
  // landing on top of it. Its clock is the server's and keeps running meanwhile, so the briefing
  // only holds it off while there's time to spare: with BRIEFING_HOLD_MS left (or a Leaker's
  // chance to pretend about to close) the sheet takes over, and the briefing comes back after.
  const pending = actions.disprove ? game.pending : null;
  const disproveBy = pending ? Math.min(pending.deadline, pending.canLie && pending.lieUntil ? pending.lieUntil : Infinity) : null;
  const [, setHoldEnded] = useState(0);
  // A single matching card goes by itself in a second or two with nothing to choose (unless a
  // Leaker may still pretend): the briefing stays put rather than being swapped out for a sheet
  // that only says so and then swapped straight back. The "Sent!" note says which card went.
  const nothingToDecide = !!pending?.auto && !pending.canLie;
  const briefingFirst = inboxOpen && disproveBy !== null && (nothingToDecide || disproveBy - (Date.now() + clockOffset) > BRIEFING_HOLD_MS);
  useEffect(() => {
    if (!briefingFirst || disproveBy === null || nothingToDecide) return;
    const t = window.setTimeout(() => setHoldEnded((n) => n + 1), disproveBy - (Date.now() + clockOffset) - BRIEFING_HOLD_MS + 50);
    return () => window.clearTimeout(t);
  }, [briefingFirst, disproveBy, clockOffset, nothingToDecide]);
  const disproveUp = actions.disprove && !disproveHidden && !briefingFirst;

  const shownKey = game.lastTheory && game.phase === 'POST_THEORY' ? `${game.gameId}:${game.turn.number}` : null;
  // Remember the dismissal (one key, overwritten each time) so a reload or a second tab doesn't reopen it.
  const showShown =
    !!shownKey && game.lastTheory?.theorist === me?.id && shownDismissed !== shownKey && readStorage('wm:shown') !== shownKey;

  // The Log tab's badge: what's new since you last looked, and never from before your own last
  // turn (you were at the board for that, and its theory and answers came to you as they
  // happened). Counted from the last look alone it piled up to "54 new" over a game spent on the
  // board, which said nothing. The "Turn 6 · Beep" breaks aren't news either.
  const unread = useMemo(() => {
    // Case closed: the incident report tells the whole story, and the vote, the rematch talk and
    // the players drifting off only ran the badge up to "9+" over a game that was already done.
    if (game.phase === 'GAME_OVER') return 0;
    const meId = me?.id;
    let since = seenSeq;
    if (meId) {
      let next: number | null = null;
      for (let i = game.log.length - 1; i >= 0; i--) {
        const e = game.log[i]!;
        if (e.event.type !== 'turnStarted') continue;
        if (e.event.player === meId) {
          since = Math.max(since, next === null ? lastSeq : next - 1);
          break;
        }
        next = e.seq;
      }
    }
    let n = 0;
    for (let i = game.log.length - 1; i >= 0 && game.log[i]!.seq > since; i--) {
      const line = describe(game, game.log[i]!);
      if (line && line.icon !== 'turn') n++;
    }
    return n;
  }, [game, seenSeq, me?.id, lastSeq]);
  // Phones: the log's own live region is on the Log tab, and a hidden tab says nothing, so other
  // players' moves went unheard on every other tab. While the log isn't on screen its new lines
  // are said here instead (never both: on a laptop, or on the Log tab, the log says them itself).
  const logShowing = phoneBar === null || tab === 'log';
  const heardSeq = useRef({ gameId: game.gameId, seq: lastSeq });
  const [news, setNews] = useState<EventLine[]>([]);
  useEffect(() => {
    const heard = heardSeq.current;
    // A new game reached without a remount starts from its own history, not the old game's count.
    const sameGame = heard.gameId === game.gameId;
    const from = sameGame ? heard.seq : lastSeq;
    heardSeq.current = { gameId: game.gameId, seq: lastSeq };
    if (logShowing || !sameGame) {
      setNews((n) => (n.length ? [] : n));
      return;
    }
    const fresh = game.log
      .filter((e) => e.seq > from)
      .map((e) => describe(game, e))
      // Not the "Turn 6 · Beep" breaks: the turn note says whose turn it is, and my own was said
      // twice ("Your turn. Turn 6." below, then "Turn 6 · You").
      .filter((l): l is EventLine => !!l && l.icon !== 'turn');
    // Each line its own node, added to the end: a screen reader queues the additions in turn
    // rather than cutting one line off with the next. The last few only, so it never grows.
    if (fresh.length) setNews((n) => [...n, ...fresh].slice(-6));
  }, [game, lastSeq, logShowing]);
  useEffect(() => {
    if (tab === 'log') markLogSeen();
  }, [tab, markLogSeen]);

  const over = game.phase === 'GAME_OVER';

  // Held while a dialog covers the bottom of the screen; it shows once that closes.
  const feedbackHeld =
    showShown || !!freshLogResult || disproveUp || (accuseOpen && actions.accuse) || (logsOpen && actions.runLogs) || inboxOpen;
  // Whether the sheet is up, as the sheet itself reports it, so Alibi steps aside while the sheet's
  // own Alibi has the bottom of the screen (it covers his spot) and comes back as soon as it's gone.
  const [feedbackUp, setFeedbackUp] = useState(false);

  // Desktop: the incident log can be dragged taller from its top edge (remembered per browser).
  const [logH, setLogH] = useLogSize();
  const [logDrag, setLogDrag] = useState(false);
  const logRef = useRef<HTMLElement>(null);
  const logNow = () => logRef.current?.getBoundingClientRect().height ?? logDefault();
  // Opened up past the layout's own height (by Expand or by hand). Measured against the window
  // as it is: on a short one Expand only has a little room to give, and must still read Shrink
  // (a 1280x720 screen less the browser's bars leaves under 24px past the default: tallest counts).
  const logOpen = logH !== null && (logH > logDefault() + 24 || logH >= logMax());
  // A short laptop window (1280x800, 1366x768) can't fit the whole board above the log at its
  // default height: the log folds down to a one-line strip and the board gets the room, until the
  // window grows (or the player opens the log again, or drags it to a size of their own).
  const boardRef = useRef<HTMLElement>(null);
  const [squeezed, setSqueezed] = useState<{ gameId: string; w: number; h: number } | null>(null);
  const logSlim = logH === null && squeezed?.gameId === game.gameId;
  const gameId = game.gameId;
  // Bigger type makes the same board taller: measure it again, from the log at its own height.
  const [textSize] = useTextSize();
  const [fittedFor, setFittedFor] = useState(textSize);
  if (fittedFor !== textSize) {
    setFittedFor(textSize);
    setSqueezed(null);
  }
  useEffect(() => {
    const section = boardRef.current;
    if (!section || logH !== null || logSlim) return;
    let raf = 0;
    // After the board has picked its card size for the room it has (useCardCap, on the same
    // resize), so only a board that really can't fit counts.
    const check = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          if (!window.matchMedia('(min-width: 64rem)').matches || !section.clientHeight) return;
          const rows = section.querySelector<HTMLElement>('[data-fit]');
          if (!rows) return;
          const bar = section.querySelector<HTMLElement>(':scope > [data-board-actions]');
          const top = section.getBoundingClientRect().top - section.scrollTop;
          const cut = rows.getBoundingClientRect().bottom - top > section.clientHeight - (bar?.offsetHeight ?? 0) + 1;
          if (cut) setSqueezed({ gameId, w: window.innerWidth, h: window.innerHeight });
        });
      });
    };
    const ro = new ResizeObserver(check);
    ro.observe(section);
    check();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [logH, logSlim, gameId, textSize]);
  // A bigger window may have room for the whole log again: try it at its own height once the
  // resize settles (the check above folds it straight back if not).
  useEffect(() => {
    if (!squeezed) return;
    let t = 0;
    const onResize = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        if (window.innerHeight > squeezed.h || window.innerWidth > squeezed.w) setSqueezed(null);
      }, 200);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', onResize);
    };
  }, [squeezed]);
  const fewer = useFewerAnimations();
  // The pinned turn note's height (two or three lines on a narrow phone) as --turn-note-h on the
  // panels, for anything sized to the window that has to clear it as well as the tabs. On phones
  // it sits inside the action bar, so --bar-h already counts it.
  const [noteH, setNoteH] = useState(0);
  const gridStyle = {
    // Clear of the action bar, plus Alibi's spot above it (a sideways phone has no Alibi, and
    // the extra room there only let the page scroll the notebook up under the tabs).
    ...(phoneBar ? { '--bar-h': `${phoneBar}px` } : {}),
    '--turn-note-h': `${over ? 0 : noteH}px`,
    // Never squeezes the board out, even if the window gets shorter after resizing (the same
    // 580px of room for the turn note, board header and a row of cards as useLogSize keeps).
    ...(logH ? { '--log-h': `clamp(96px, ${logH}px, calc(100dvh - 580px))` } : logSlim ? { '--log-h': `${STRIP_H}px` } : {}),
  } as React.CSSProperties;

  // The pinned turn note: one copy only (its test id is unique), above the phone action bar or
  // at the top of the board on wide screens. The board glows warm while it's my move.
  const picked = game.categories.filter((cat) => selection[cat]).length;
  const turnNote = (className: string) => (
    <TurnNote game={game} clockOffset={clockOffset} picked={picked} rows={game.categories.length} className={className} onHeight={setNoteH} />
  );
  const myMove = !!me && game.turn.playerId === me.id && (game.phase === 'TURN' || game.phase === 'POST_THEORY');
  // Nothing of mine on the action bar to see (not my move, no PIP, accusations left): the turn
  // note says it all, and on a short laptop it's the bar's one line.
  const meP = game.players.find((p) => p.id === me?.id);
  const barQuiet =
    !!meP && !meP.left && meP.pipTurns === 0 && !meP.lockedOut && !actions.makeTheory && !actions.endTurn && !actions.accuse && !actions.disprove;

  // Back to the report after closing it to look at the board.
  const incidentReport = (className: string) => (
    <button data-focus-fallback className={`btn-primary ${className}`} onClick={() => setRevealOpen(true)}>
      <Ink name="files" /> Incident report
    </button>
  );

  // Keyboard play: live while Make theory is mine to press. Enter does just what the button does;
  // accusing has no shortcut, its stamp is always held down.
  const picking = actions.makeTheory && !over && !TURN_MOVES.some((t) => snapshot.sending.includes(t));
  const theoryByKey = () => {
    if (!picking || !game.categories.every((cat) => selection[cat])) return;
    send({ type: 'makeTheory', theory: pick(selection, game.categories) });
  };

  const panel = (t: Tab, extra = '') => `${tab === t ? 'flex' : 'hidden'} lg:flex flex-col min-h-0 min-w-0 ${extra}`;
  // The page's one main landmark, headed with the case's name: the board, except on a phone,
  // where the section on screen is it. Kept on the board there, the Notebook, Log and Hand tabs had
  // no main landmark and no heading at all (the board was hidden, and its heading with it).
  const mainTab: Tab = phoneBar !== null ? tab : 'board';
  const mainOf = (t: Tab) => (mainTab === t ? ({ role: 'main' } as const) : {});
  const heading = (t: Tab) => mainTab === t && <h1 className="sr-only">{c.title}</h1>;

  return (
    <div className="desk flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <TopBar
        code={code}
        game={game}
        clockOffset={clockOffset}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn(!soundOn)}
        send={send}
        youId={snapshot.room.you?.id}
        progress={progress}
        // The incident report covers this bar and has its own React button: one at a time, or the
        // page had two (the hidden one under the report answering to the same name and test id).
        onReact={meP && !meP.left && !(over && revealOpen) ? (reaction) => send({ type: 'react', reaction }) : undefined}
      />
      <AnimatePresence>
        {banner !== null && !inboxOpen && <YourTurnBanner key={banner} />}
      </AnimatePresence>
      {/* A sideways phone has height for little more than a row of cards: the players and the
          section tabs share one row there, pinned as the page scrolls (whose turn it is and its
          clock ring stay in sight with the tabs). Elsewhere this wrapper isn't there at all. */}
      <div className="contents max-lg:short:sticky max-lg:short:top-0 max-lg:short:z-20 max-lg:short:flex max-lg:short:items-end max-lg:short:border-b-2 max-lg:short:border-manila-dark-2 max-lg:short:bg-bg/95 max-lg:short:backdrop-blur">
        <div className="max-lg:short:min-w-0 max-lg:short:flex-1">
          <PlayersStrip game={game} room={room} clockOffset={clockOffset} />
        </div>
        {/* Mobile tabs */}
        <nav ref={navRef} className="sticky top-0 z-20 grid grid-cols-4 gap-1 border-b-2 border-manila-dark-2 bg-bg/95 px-2 pt-1 backdrop-blur lg:hidden short:static short:flex short:shrink-0 short:border-b-0 short:bg-transparent short:pt-1.5 short:pr-[max(0.5rem,env(safe-area-inset-right))] short:backdrop-blur-none" aria-label="Game sections">
          {TABS.map(([t, TabIcon, label]) => (
            <button
              key={t}
              onClick={() => switchTab(t)}
              aria-current={tab === t ? 'page' : undefined}
              className={`press relative flex min-h-12 flex-col items-center justify-center rounded-t-md font-mono text-xs short:min-h-11 short:min-w-12 short:gap-0.5 short:px-2 short:text-[10px] short:leading-none ${
                tab === t ? 'bg-manila-dark-2 text-ink' : 'bg-panel-2 text-muted'
              }`}
            >
              <motion.span
                aria-hidden
                initial={false}
                animate={tab === t ? { y: [0, -10, 0, -3, 0], scale: [1, 1.45, 0.9, 1.12, 1], rotate: [0, -12, 8, -3, 0] } : { y: 0, scale: 1, rotate: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                className="inline-block text-lg"
              >
                <TabIcon aria-hidden size={20} weight={tab === t ? 'bold' : 'regular'} />
              </motion.span>
              {/* Below 640px wide a sideways phone shows the icons alone, so the players keep room. */}
              <span className="text-center short:whitespace-nowrap max-sm:short:sr-only">{label}</span>
              {/* The badge is drawn only: its bare number ran into the name ("Log6"). */}
              {t === 'log' && unread > 0 && tab !== 'log' && <span className="sr-only">({unread} new)</span>}
              {t === 'log' && unread > 0 && tab !== 'log' && (
                <motion.span
                  aria-hidden
                  key={unread}
                  initial={{ scale: 0.2, y: -8 }}
                  animate={{ scale: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 700, damping: 9 }}
                  className="absolute top-1 right-[22%] rounded-full short:top-0.5 short:right-0.5 bg-accent px-1.5 font-mono text-[10px] text-accent-ink"
                >
                  {unread > 9 ? '9+' : unread}
                </motion.span>
              )}
              {/* Each tab has its own underline, grown out from the middle when it opens: a plain
                  CSS transform, where a shared motion layoutId had motion measure it on every game
                  update. */}
              <span
                aria-hidden
                className={`absolute inset-x-3 bottom-0 h-1 origin-center rounded-t-full bg-accent ${tab === t ? 'scale-x-100' : 'scale-x-0'} ${fewer ? '' : 'transition-transform duration-200 ease-out'}`}
              />
            </button>
          ))}
        </nav>
      </div>
      {/* The banner is visual only, and on phones the log (the other live region) is usually on
          another tab: say it here so a screen-reader player knows their turn has started. */}
      <span className="sr-only" aria-live="polite">
        {myTurnNow && turnLive ? `Your turn. Turn ${game.turn.number}.` : ''}
      </span>
      <span className="sr-only" aria-live="polite">
        {notesSolved
          ? !me || game.players.find((p) => p.id === me.id)?.lockedOut
            ? 'Your notes are down to one card in every category.'
            : 'Your notes are down to one card in every category. Looks solved, accuse?'
          : ''}
      </span>
      <ReactionAnnouncer players={game.players} meId={me?.id} />
      <div className="sr-only" aria-live="polite" data-testid="log-news">
        {news.map((l) => (
          <p key={l.seq}>{l.tone === 'private' ? `Private: ${l.text}` : l.text}</p>
        ))}
      </div>
      <TableMoments game={game} soundOn={soundOn} onPlaying={setMoment} />
      {/* Held while the Your turn banner plays, so the two never show at once. */}
      <FeedbackSheet game={game} soundOn={soundOn} held={feedbackHeld || banner !== null} onShowing={setFeedbackUp} />
      <Companion game={game} clockOffset={clockOffset} notesSolved={notesSolved} hush={momentOn || bannerPending} away={feedbackUp || moment === 'accused'} accusing={accuseOpen && actions.accuse} notesOut={ruledOut} />
      <FirstRunTour
        game={game}
        held={feedbackHeld || feedbackUp || bannerPending || banner !== null || momentOn || (over && revealOpen)}
        onTab={phoneBar !== null ? switchTab : undefined}
      />

      {/* Phones: the LOG tab hanging off the top of the table pulls out the incident drawer. */}
      {/* Over the board only: hanging at the top right of any other tab it covered something
          (the notebook's last player and Answer? heads, the "only you" chip on Hand & tips). */}
      {tab === 'board' && <LogDrawer game={game} unread={unread} onSeen={markLogSeen} />}

      {/* On phones the content scrolls clear of the action bar and Alibi floating above it.
          Short desktop windows (a 1280x800 laptop) give the log less height, or the board above
          it shows barely one row of cards and the hand column runs out after three. The gaps close
          up a little there too. */}
      <div
        ref={gridRef}
        style={gridStyle}
        className={`grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-3 p-3 short:pt-2 short:pr-[max(0.5rem,env(safe-area-inset-right))] short:pl-[max(0.5rem,env(safe-area-inset-left))] ${phoneBar ? 'pb-[calc(var(--bar-h)+88px)] short:pb-[calc(var(--bar-h)+4px)]' : 'pb-44'} lg:grid-cols-[var(--hand-w)_minmax(0,1fr)_var(--nb-w)] lg:grid-rows-[minmax(0,1fr)_var(--log-h)] lg:pb-3 lg:[--log-h:200px] lg:[@media(max-height:900px)]:[--log-h:132px] lg:[@media(max-height:900px)]:gap-2 lg:[@media(max-height:900px)]:py-2 ${logDrag ? 'cursor-row-resize select-none' : fewer ? '' : 'lg:transition-[grid-template-rows] lg:duration-300 lg:ease-out'}`}>
        <aside aria-label="Hand and tips" {...mainOf('hand')} className={panel('hand', 'lg:row-span-1 lg:overflow-y-auto min-[87.5rem]:row-span-2')}>
          {heading('hand')}
          <HandPanel game={game} />
          {/* On wide screens it sits at the column's foot, not hard under the last card. (Fewer
              animations is in Settings, behind the top bar's gear.) */}
          <div className="mt-3 flex flex-wrap justify-center gap-2 lg:mt-auto lg:pt-3">
            <LeaveButton
              send={send}
              isHost={!!snapshot.room.you?.isHost}
              inGame={!!game.me && game.phase !== 'GAME_OVER'}
              nextHost={nextHostAfter(snapshot.room)}
              lockedOut={!!game.players.find((p) => p.id === game.me?.id)?.lockedOut}
            />
          </div>
        </aside>

        {/* The game's one main landmark, with the case's name as the page heading, so a screen
            reader can jump straight to the cards past the top bar, players and tabs. */}
        <section ref={boardRef} aria-label="Case board" {...mainOf('board')} className={panel('board', `gap-3 lg:overflow-y-auto lg:[@media(max-height:900px)]:gap-2 ${myMove ? 'turn-glow' : ''}`)}>
          {heading('board')}
          {phoneBar === null && !over && !lowDesk && turnNote('sticky top-0 z-10 shrink-0 [&>[data-pin]]:top-0 shadow-[0_4px_10px_rgb(0_0_0/0.35)]')}
          <Board game={game} selection={selection} onSelect={setSelection} ruledOut={ruledOut} onCrossOut={crossOut} picking={picking} onTheory={theoryByKey} />
          {/* A short laptop window (1280x800, 1366x768) has no height for the turn note on a line
              of its own above the board: it moves into the action bar, as on a phone. Waiting on
              someone else it's the bar's one line (the bar has nothing of mine to add then); asked
              to show a card, the button says so with the clock on it, and the note stays out; on
              my own move it sits over the buttons (beside them, in a column this narrow, it wraps
              to four lines and squeezes Accuse off the end). */}
          <div
            data-board-actions
            className={`sticky bottom-0 z-10 hidden border-t-4 border-frame bg-panel-2/95 px-2 pt-2 pb-1 shadow-[0_-4px_12px_rgb(28_26_23/0.15)] backdrop-blur ${lowDesk ? 'lg:flex lg:flex-col lg:gap-2 lg:pt-2.5' : 'lg:block'}`}>
            {lowDesk && phoneBar === null && !over && !actions.disprove && turnNote(barQuiet ? 'mb-1' : '')}
            <div className={lowDesk && !barQuiet ? 'min-w-0' : 'contents'}>
            <ActionBar
              game={game}
              actions={actions}
              selection={selection}
              send={send}
              onAccuse={() => setAccuseOpen(true)}
              onRunLogs={() => setLogsOpen(true)}
              onShowDisprove={() => setDisproveHidden(false)}
              clockOffset={clockOffset}
              sending={snapshot.sending}
              alibiAway={feedbackUp || moment === 'accused'}
              notesSolved={notesSolved}
            />
            </div>
          </div>
        </section>

        <aside aria-label="Notebook" {...mainOf('notebook')} className={panel('notebook', 'lg:row-span-2 lg:overflow-hidden')}>
          {heading('notebook')}
          <Notebook
            game={game}
            auto={auto}
            data={notebook}
            onChange={editNotebook}
            picks={selection}
            follow={follow.waiting}
            // On a phone's other tab, or behind a dialog, the feedback sheet or a table moment: lit up once it's in sight.
            followHeld={(phoneBar !== null && tab !== 'notebook') || feedbackHeld || feedbackUp || momentOn || over}
            onFollowed={follow.seen}
            why={guided?.why}
            guide={guidedGame ? { on: guideOn, set: setGuideOn } : undefined}
          />
        </aside>

        {/* On wide screens the log stops short of the notebook, leaving Alibi a strip of his own
            (he used to float over the bottom of the hand column and hide its last card). From
            1400px it sits under the board alone: the hand column runs the full height beside it,
            so the last cards and Leave room aren't cut off above the log, and
            the log lines up with the board instead of starting under the hand. */}
        <section ref={logRef} aria-label="Incident log" {...mainOf('log')} className={panel('log', 'lg:relative lg:col-span-2 lg:overflow-visible lg:pr-[76px] min-[87.5rem]:col-span-1 min-[87.5rem]:col-start-2')}>
          {heading('log')}
          <LogGrip height={logH} current={logNow} onResize={setLogH} onDragging={setLogDrag} />
          <EventLog
            game={game}
            compact={logSlim}
            expand={{ open: logOpen, onToggle: () => setLogH(logOpen ? null : logExpanded()) }}
            action={over && !revealOpen ? incidentReport('px-3 text-xs') : undefined}
          />
        </section>
      </div>

      {/* Mobile: action bar pinned to the bottom */}
      <div data-phone-action-bar data-chat-clears className="fixed inset-x-0 bottom-0 z-30 border-t-4 border-frame bg-panel-2/95 shadow-[0_-4px_12px_rgb(28_26_23/0.18)] p-3 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] backdrop-blur lg:hidden short:min-[760px]:flex short:min-[760px]:items-center short:min-[760px]:gap-3 short:py-2 short:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {/* A sideways phone has height for little more than a row of cards: when it's wide enough
            the turn note sits beside the buttons instead of on a line of its own above them
            (narrower, it would wrap to four lines and take back what it saved). */}
        {/* Asked to show a card, the button already says "Show Arjun a card" with the clock on it:
            sideways, the note saying the same again only cost the board a line. */}
        {phoneBar !== null &&
          !over &&
          turnNote(
            `mb-2.5 short:mb-1.5 short:min-[760px]:mb-0 short:min-[760px]:min-w-0 short:min-[760px]:basis-[42%] short:min-[760px]:self-stretch ${actions.disprove ? 'short:hidden' : ''}`,
          )}
        <div className="short:min-[760px]:min-w-0 short:min-[760px]:flex-1">
        <ActionBar
          game={game}
          actions={actions}
          selection={selection}
          send={send}
          onAccuse={() => setAccuseOpen(true)}
          onRunLogs={() => setLogsOpen(true)}
          onShowDisprove={() => setDisproveHidden(false)}
          clockOffset={clockOffset}
          sending={snapshot.sending}
          alibiAway={feedbackUp || moment === 'accused'}
          notesSolved={notesSolved}
        />
        </div>
        {/* Back to the report from the board. It used to float over the board above this bar,
            on top of a column of cards (and most of a row on a sideways phone). */}
        {over && !revealOpen && incidentReport('mt-2 w-full justify-center short:min-[760px]:mt-0 short:min-[760px]:w-auto short:min-[760px]:shrink-0')}
      </div>

      {/* Phones: drag the handle above the action bar to peek at your cards. */}
      <HandPeek game={game} bottom={phoneBar} hidden={tab === 'hand' || over} />

      <DisproveModal
        open={disproveUp}
        game={game}
        clockOffset={clockOffset}
        onPick={(card) => send({ type: 'disprove', card })}
        onLie={() => send({ type: 'lie' })}
        onHide={() => setDisproveHidden(true)}
      />
      <ShownModal
        open={showShown}
        game={game}
        onClose={() => {
          if (shownKey) writeStorage('wm:shown', shownKey);
          setShownDismissed(shownKey);
        }}
      />
      <AccuseModal
        open={accuseOpen && actions.accuse}
        game={game}
        initial={accuseInitial}
        accusationsLeft={actions.accusationsLeft}
        clockOffset={clockOffset}
        ruledOut={ruledOut}
        onClose={() => setAccuseOpen(false)}
        onConfirm={(accusation) => {
          // Socket down: keep the accusation open (its picks and all) so it can go once the
          // connection is back, as Run the logs and Disprove do.
          if (send({ type: 'accuse', accusation }) === false) return false;
          setAccuseOpen(false);
          return true;
        }}
      />

      <RunLogsModal
        open={logsOpen && actions.runLogs}
        game={game}
        logsLeft={actions.logsLeft}
        ruledOut={ruledOut}
        provenOut={provenOut}
        onClose={() => setLogsOpen(false)}
        onRun={(category, attr) => {
          // Socket down: keep the question open so it can go once the connection is back.
          if (send({ type: 'runLogs', category, attr }) !== false) setLogsOpen(false);
        }}
      />
      <LogResultModal result={freshLogResult} onClose={() => setSeenLog({ gameId: game.gameId, seq: latestLog?.seq ?? 0 })} />
      {/* The tips wait while a shown card or a disprove request with little time left needs attention. */}
      <InboxModal open={inboxOpen && !disproveUp && !showShown} game={game} onClose={closeInbox} />

      {over && revealOpen && (
        <Reveal code={code} game={game} room={room} send={send} sending={snapshot.sending} clockOffset={clockOffset} onClose={() => setRevealOpen(false)} />
      )}
    </div>
  );
}
