'use client';

import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { serverConfig } from '@/lib/config';
import { Ink, type InkName } from './icons/Ink';
import { Modal } from './modal';

const CATEGORIES = [
  ['bug', 'bug', 'Bug'],
  ['idea', 'idea', 'Idea'],
  ['other', 'chat', 'Other'],
] as const satisfies readonly (readonly [string, InkName, string])[];

/**
 * A "Send feedback" button plus its form. Feedback goes to the admin dashboard; nothing personal is sent.
 * `notice` shows at the top of the open form: in a game, the clock the form's backdrop now covers.
 */
export function FeedbackButton({
  room,
  className = 'btn-ghost',
  label = (
    <>
      <Ink name="chat" /> Feedback
    </>
  ),
  notice,
}: {
  room?: string;
  className?: string;
  label?: React.ReactNode;
  notice?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // What was typed survives closing the form (Escape, the backdrop, ✕) until it's sent.
  const draft = useRef<Draft>(EMPTY_DRAFT);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} aria-label="Send feedback">
        {label}
      </button>
      {open && <FeedbackForm room={room} notice={notice} draft={draft} onClose={() => setOpen(false)} />}
    </>
  );
}

type Draft = { category: (typeof CATEGORIES)[number][0]; rating: number | null; message: string };
const EMPTY_DRAFT: Draft = { category: 'bug', rating: null, message: '' };

function FeedbackForm({
  room,
  notice,
  draft,
  onClose,
}: {
  room?: string | undefined;
  notice?: React.ReactNode;
  draft: React.RefObject<Draft>;
  onClose: () => void;
}) {
  const [category, setCategory] = useState(draft.current.category);
  const [rating, setRating] = useState(draft.current.rating);
  const [message, setMessage] = useState(draft.current.message);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');
  useEffect(() => {
    draft.current = state === 'sent' ? EMPTY_DRAFT : { category, rating, message };
  }, [draft, category, rating, message, state]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('sending');
    try {
      const res = await fetch(`${serverConfig().httpOrigin}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, rating, message, room, path: window.location.pathname }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? 'Could not send feedback.');
      }
      setState('sent');
    } catch (err) {
      setError(err instanceof Error && err.message !== 'Failed to fetch' ? err.message : 'Can’t reach the server right now.');
      setState('error');
    }
  }

  return (
    <Modal open title={
        <>
          <Ink name="chat" className="mr-1.5" /> Send feedback
        </>
      } labelledBy="feedback-title" onClose={onClose}>
      {notice}
      {state === 'sent' ? (
        <motion.div
          className="flex flex-col items-center gap-4 text-center"
          data-testid="feedback-sent"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 26 }}
        >
          <motion.span
            aria-hidden
            className="flex size-14 items-center justify-center rounded-full bg-ok/15 text-ok"
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 600, damping: 15, delay: 0.05 }}
          >
            <Ink name="check" size={34} />
          </motion.span>
          <p className="text-lg font-semibold">Thanks! Alibi has filed it.</p>
          <button className="btn-primary self-stretch" onClick={onClose} autoFocus>
            Back to the game
          </button>
        </motion.div>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={submit} data-testid="feedback-form">
          <div role="radiogroup" aria-label="Type" className="grid grid-cols-3 gap-2">
            {CATEGORIES.map(([id, icon, label], i) => (
              <button
                type="button"
                key={id}
                role="radio"
                aria-checked={category === id}
                tabIndex={category === id ? 0 : -1}
                onKeyDown={(e) => radioKey(e, i, CATEGORIES.length, (j) => setCategory(CATEGORIES[j]![0]))}
                onClick={() => setCategory(id)}
                className={`press min-h-11 rounded-lg border text-sm ${category === id ? 'border-accent bg-accent/15' : 'border-line bg-panel-2'}`}
              >
                <Pop on={category === id}>
                  <span className="inline-flex items-center gap-1.5">
                    <Ink name={icon} /> {label}
                  </span>
                </Pop>
              </button>
            ))}
          </div>
          <div>
            <div className="panel-title mb-1.5">How’s the game? (optional)</div>
            <div role="radiogroup" aria-label="Rating" className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} out of 5`}
                  // Roving focus: only the chosen star (or the first, before any) is a Tab stop.
                  tabIndex={(rating ?? 1) === n ? 0 : -1}
                  onKeyDown={(e) => radioKey(e, n - 1, 5, (j) => setRating(j + 1))}
                  // A radio stays chosen when tapped again (it used to clear the rating).
                  onClick={() => setRating(n)}
                  className={`press size-11 rounded-lg border text-lg ${rating !== null && n <= rating ? 'border-warn bg-warn/15 text-warn' : 'border-line bg-panel-2 text-muted'}`}
                >
                  <Pop on={rating !== null && n <= rating} delay={(n - 1) * 0.03}>
                    <Ink name="star" size={20} weight={rating !== null && n <= rating ? 'fill' : 'regular'} />
                  </Pop>
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="panel-title">What happened? What would make it better?</span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={2000}
              rows={4}
              required
              autoFocus
              className="rounded-lg border border-line bg-panel-2 p-3 text-base"
              placeholder="e.g. The timer froze after someone left…"
            />
          </label>
          <p className="font-ui text-xs text-muted">We don’t send your name. {room ? `Room ${room} is attached so we can find the game.` : ''}</p>
          {state === 'error' && (
            <p role="alert" className="text-sm text-bad">
              <Ink name="warning" className="mr-1" />
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary" disabled={message.trim().length < 3 || state === 'sending'}>
            {state === 'sending' ? 'Sending…' : 'Send feedback'}
          </button>
        </form>
      )}
    </Modal>
  );
}

/**
 * Arrow keys, Home and End inside a radio group: move to the next option and choose it, as
 * native radios do. The group's options must be its direct children.
 */
function radioKey(e: React.KeyboardEvent<HTMLElement>, i: number, count: number, choose: (j: number) => void) {
  let j: number;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % count;
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + count) % count;
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = count - 1;
  else return;
  e.preventDefault();
  choose(j);
  e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]')[j]?.focus();
}

/** Gives its content a quick bounce when it becomes selected. Lives inside the button so the button's own squish still works. */
function Pop({ on, delay = 0, children }: { on: boolean; delay?: number; children: React.ReactNode }) {
  return (
    <motion.span
      className="inline-block"
      initial={false}
      animate={on ? { scale: [1, 1.2, 1] } : { scale: 1 }}
      transition={{ duration: 0.25, delay: on ? delay : 0, ease: 'easeOut' }}
    >
      {children}
    </motion.span>
  );
}
