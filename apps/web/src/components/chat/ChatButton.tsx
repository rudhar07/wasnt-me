'use client';

import { CHAT_MAX_CHARS, type ClientMessage } from '@wasnt-me/server/protocol';
import { motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChatsCircle, PaperPlaneRight, X } from '@/components/icons/Phosphor';
import { useFewerAnimations } from '@/lib/motionPref';
import { readStorage, writeStorage } from '@/lib/storage';
import { anyDialogOpen } from '../modal';
import { AvatarGlyph, avatarTint } from '../avatar/AvatarGlyph';
import { chatDraft, chatNewsAfter, chatPanelOpen, noteChatSent, setChatDraft, setChatPanelOpen, takeRefusedText, useChat, useChatRefusals } from './store';

const seenKey = (code: string) => `wm:chat-seen:${code}`;

/**
 * The room chat: a button with a count of unread messages, and a panel that slides in from the
 * side (from the bottom on a phone). The panel doesn't block the table, so you can keep playing
 * while it's open. Everyone in the room can read and write, players and spectators alike.
 */
export function ChatButton({
  code,
  meId,
  send,
  className,
  label,
}: {
  code: string;
  meId: string | null | undefined;
  send: (m: ClientMessage) => boolean | void;
  className: string;
  /** Text beside the icon (lobby); none in the game's top bar. */
  label?: string;
}) {
  const lines = useChat();
  // From the store: the other screen's button may have had it open (see store.ts).
  const [open, setOpenState] = useState(chatPanelOpen);
  const setOpen = (next: boolean | ((o: boolean) => boolean)) =>
    setOpenState((o) => {
      const v = typeof next === 'function' ? next(o) : next;
      setChatPanelOpen(v);
      return v;
    });
  const [stored, setSeen] = useState(() => Number(readStorage(seenKey(code)) ?? 0) || 0);
  const latest = lines.at(-1)?.id ?? 0;
  // Ids only grow within a room, so a mark past the newest message is from an older room that had
  // this code (codes are handed out again once a room expires): nothing here has been read yet.
  // Dropped for good (not just while it's ahead), so it can't come back once this room's ids pass it.
  if (lines.length && latest < stored) setSeen(0);
  const seen = lines.length && latest < stored ? 0 : stored;
  // Read in another tab of this room: the badge here goes too.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === seenKey(code)) setSeen((s) => Math.max(s, Number(e.newValue ?? 0) || 0));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [code]);
  // Read while open: everything that arrives counts as seen.
  useEffect(() => {
    if (!open || latest <= seen) return;
    setSeen(latest);
    writeStorage(seenKey(code), String(latest));
  }, [open, latest, seen, code]);
  const unread = lines.filter((l) => l.id > seen && l.from !== meId).length;
  const button = useRef<HTMLButtonElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const fewer = useFewerAnimations();
  // A new message from someone else, arriving while the panel's shut, makes the button wobble and
  // the count pop. Not for the history sent on joining, what was here when the button appeared
  // (the lobby's and the game's buttons swap over), or your own messages.
  const mountedWith = useRef(latest);
  const newsAfter = chatNewsAfter(mountedWith.current);
  const latestOther = lines.findLast((l) => l.from !== meId)?.id ?? 0;
  const nudged = useRef(0);
  useEffect(() => {
    if (latestOther <= Math.max(nudged.current, newsAfter)) return;
    nudged.current = latestOther;
    if (fewer || open || latestOther <= seen) return;
    button.current?.animate?.(WOBBLE, { duration: 560, easing: 'ease-out' });
    badge.current?.animate?.(BADGE_POP, { duration: 420, easing: 'ease-out' });
  }, [latestOther, newsAfter, fewer, open, seen]);
  return (
    <>
      <button
        ref={button}
        type="button"
        className={`relative ${className}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={unread ? `Room chat, ${unread} unread` : 'Room chat'}
        data-testid="chat-button"
      >
        <ChatsCircle aria-hidden weight="bold" className={label ? 'size-[1.3em] shrink-0' : 'size-6'} />
        {label}
        {unread > 0 && (
          <span
            ref={badge}
            aria-hidden
            className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 font-ui text-[11px] leading-5 font-bold text-accent-ink"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <ChatPanel
          meId={meId}
          send={send}
          onClose={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      )}
    </>
  );
}

/** The chat button's shake when a message comes in: a quick rock on its base, settling. */
const WOBBLE: Keyframe[] = [
  { rotate: '0deg' },
  { rotate: '-14deg', offset: 0.15 },
  { rotate: '11deg', offset: 0.35 },
  { rotate: '-7deg', offset: 0.55 },
  { rotate: '3deg', offset: 0.75 },
  { rotate: '0deg' },
];
/** The unread count bursting up and settling back. */
const BADGE_POP: Keyframe[] = [{ scale: '0.4' }, { scale: '1.45', offset: 0.45 }, { scale: '0.9', offset: 0.75 }, { scale: '1' }];

/**
 * How far up the chat must sit to leave the bar pinned along the bottom (the phone's action bar in
 * a game, Start in the lobby) in sight: over it, the chat hid Make theory and Accuse on your turn.
 */
function useClearOfBars(): number {
  const [lift, setLift] = useState(0);
  useEffect(() => {
    const ro = new ResizeObserver(() => measure());
    const watched = new Set<Element>();
    function measure() {
      let most = 0;
      for (const el of document.querySelectorAll<HTMLElement>('[data-chat-clears]')) {
        if (!watched.has(el)) {
          ro.observe(el);
          watched.add(el);
        }
        const r = el.getBoundingClientRect();
        // Only a bar that's actually resting on the bottom edge (and showing) is in the way.
        if (r.height > 0 && r.bottom >= window.innerHeight - 1) most = Math.max(most, Math.round(window.innerHeight - r.top));
      }
      setLift(most);
    }
    measure();
    const tick = window.setInterval(measure, 1000);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      ro.disconnect();
    };
  }, []);
  return lift;
}

function ChatPanel({ meId, send, onClose }: { meId: string | null | undefined; send: (m: ClientMessage) => boolean | void; onClose: () => void }) {
  const lines = useChat();
  const fewer = useFewerAnimations();
  // Lines that arrive while the panel's open slide in from their sender's side; the ones it opens
  // with (and the history sent on joining) are just there.
  const openedWith = useRef(lines.at(-1)?.id ?? 0);
  const newsAfter = chatNewsAfter(openedWith.current);
  const [text, setTextState] = useState(chatDraft);
  const setText = (next: string | ((now: string) => string)) =>
    setTextState((now) => {
      const v = typeof next === 'function' ? next(now) : next;
      setChatDraft(v);
      return v;
    });
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const titleId = useId();
  useEffect(() => input.current?.focus(), []);
  // Keep the newest message in view.
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);
  // Listening once, from the panel's start: re-added on every render (onClose is new each time),
  // it ran after a dialog's own Escape had already shut that dialog, and closed the chat too.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A dialog that opened over the chat (the Disprove sheet) takes its own Escape.
      if (e.key === 'Escape' && !anyDialogOpen()) closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // Turned down (sent too fast): the message comes back into an empty box to send again.
  const refusals = useChatRefusals();
  useEffect(() => {
    if (!refusals) return;
    const back = takeRefusedText();
    if (back) setText((now) => now || back);
  }, [refusals]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    if (send({ type: 'chat', text: t }) !== false) {
      noteChatSent(t);
      setText('');
    }
  };
  // On the page itself, not inside the bar that opened it: the top bar is a layer of its own, and
  // the panel drew under the phone's action bar. Above that bar (z-30), but under the log drawer
  // and hand (z-40) and any dialog (a card to show comes first).
  const lift = useClearOfBars();
  return createPortal(
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-testid="chat-panel"
      style={lift ? { bottom: lift, maxHeight: `calc(100dvh - ${lift}px - 3.5rem)` } : undefined}
      className="paper fixed inset-x-0 bottom-0 z-[35] flex h-[min(70dvh,32rem)] flex-col shadow-[0_-6px_20px_rgb(0_0_0/0.45)] sm:inset-x-auto sm:right-3 sm:bottom-3 sm:h-[min(26rem,60dvh)] sm:w-80 sm:rounded-md"
    >
      <header className="flex items-center justify-between border-b-2 border-ink/30 px-3 py-1.5">
        <h2 id={titleId} className="font-display text-lg tracking-wide text-ink uppercase">
          Room chat
        </h2>
        <button type="button" className="flex size-11 items-center justify-center rounded-md text-ink hover:bg-ink/10" onClick={onClose} aria-label="Close chat">
          <X aria-hidden weight="bold" className="size-5" />
        </button>
      </header>
      <ol ref={list} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-2 font-ui text-[15px] text-ink" aria-live="polite" aria-relevant="additions">
        {lines.length === 0 && <li className="m-auto text-center text-sm text-muted">No messages yet. Say hi, or argue about who did it.</li>}
        {lines.map((l) => {
          const mine = l.from === meId;
          const fresh = !fewer && l.id > newsAfter;
          return (
            <motion.li
              key={l.id}
              initial={fresh ? { opacity: 0, x: mine ? 32 : -32 } : false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 30, opacity: { duration: 0.18 } }}
              className={`flex max-w-[85%] items-start gap-2 ${mine ? 'self-end flex-row-reverse' : ''}`}
            >
              <span
                aria-hidden
                className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full"
                style={{ background: avatarTint(l.avatar.color), color: '#1B1612' }}
              >
                <AvatarGlyph emoji={l.avatar.emoji} glyph={l.avatar.glyph} className="size-4" />
              </span>
              <span className={`min-w-0 rounded-md px-2.5 py-1.5 ${mine ? 'bg-accent/20' : 'bg-ink/[0.07]'}`}>
                <span dir="auto" className="block text-[12px] font-bold text-muted">{mine ? 'You' : l.name}</span>
                <span dir="auto" className="block break-words whitespace-pre-wrap">{l.text}</span>
              </span>
            </motion.li>
          );
        })}
      </ol>
      <form onSubmit={submit} className="flex items-center gap-2 border-t-2 border-ink/30 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <input
          ref={input}
          className="field min-w-0 flex-1 font-ui"
          value={text}
          maxLength={CHAT_MAX_CHARS}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message the room…"
          aria-label="Message"
          enterKeyHint="send"
          autoComplete="off"
          data-testid="chat-input"
        />
        <button type="submit" className="btn-primary min-w-11 px-3" disabled={!text.trim()} aria-label="Send message">
          <PaperPlaneRight aria-hidden weight="bold" className="size-5" />
        </button>
      </form>
    </section>,
    document.body,
  );
}
