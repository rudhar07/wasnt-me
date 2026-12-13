'use client';

import { ChatCircle } from '@phosphor-icons/react/ssr';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { CATEGORIES } from './FeedbackForm';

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
      <ChatCircle size="1.15em" weight="bold" className="inline-block shrink-0 align-[-0.18em]" aria-hidden /> Feedback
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

