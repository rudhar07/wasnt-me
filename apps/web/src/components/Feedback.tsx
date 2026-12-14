'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { CATEGORIES } from './FeedbackForm';
import { PathIcon } from './screens/PathIcon';

/** Phosphor's ChatCircle, bold. */
const CHAT_ICON = 'M128,20A108,108,0,0,0,31.85,177.23L21,209.66A20,20,0,0,0,46.34,235l32.43-10.81A108,108,0,1,0,128,20Zm0,192a84,84,0,0,1-42.06-11.27,12,12,0,0,0-6-1.62,12.1,12.1,0,0,0-3.8.62l-29.79,9.93,9.93-29.79a12,12,0,0,0-1-9.81A84,84,0,1,1,128,212Z';

// The form (and its icons) only download when it's first opened, or once the page is idle.
const loadForm = () => import('./FeedbackForm');
const FeedbackForm = dynamic(loadForm, { ssr: false });

/**
 * A "Send feedback" button plus its form. Feedback goes to the admin dashboard; nothing personal is sent.
 * `notice` shows at the top of the open form: in a game, the clock the form's backdrop now covers.
 */
export function FeedbackButton({
  room,
  className = 'btn-ghost',
  label = (
    <>
      <PathIcon d={CHAT_ICON} className="inline-block size-[1.15em] shrink-0 align-[-0.18em]" /> Feedback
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
  // Fetch the form in the background once the page has settled, so opening it is instant.
  useEffect(() => {
    const t = window.setTimeout(() => void loadForm().catch(() => {}), 4000);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} aria-label="Send feedback">
        {label}
      </button>
      {open && <FeedbackForm room={room} notice={notice} draft={draft} onClose={() => setOpen(false)} />}
    </>
  );
}

export type Draft = { category: (typeof CATEGORIES)[number][0]; rating: number | null; message: string };
export const EMPTY_DRAFT: Draft = { category: 'bug', rating: null, message: '' };

