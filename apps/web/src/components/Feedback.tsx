'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { CATEGORIES } from './FeedbackForm';
import { PathIcon } from './screens/PathIcon';

/** Phosphor's Megaphone, bold (the chat bubble is the room chat's). */
const FEEDBACK_ICON = 'M252,120a52.06,52.06,0,0,0-52-52H160.32c-3.44-.21-52.6-4-99.46-43.3A20,20,0,0,0,28,40V200a19.8,19.8,0,0,0,11.54,18.12,19.86,19.86,0,0,0,21.32-2.81A192.92,192.92,0,0,1,144,174.47v26.2a20,20,0,0,0,8.9,16.64,11.35,11.35,0,0,0,1.39.8l14.44,7.06A20,20,0,0,0,198.37,213l11.09-41.82A52.07,52.07,0,0,0,252,120ZM52,191.63V48.4c36.17,28.07,72.17,38.1,92,41.66V150C124.17,153.52,88.17,163.55,52,191.63ZM176.39,202.2,168,198.1V172h16.4ZM200,148H168V92h32a28,28,0,1,1,0,56Z';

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
      <PathIcon d={FEEDBACK_ICON} className="inline-block size-[1.15em] shrink-0 align-[-0.18em]" /> Send feedback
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

