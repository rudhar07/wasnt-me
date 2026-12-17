'use client';

import { motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Modal } from '../modal';
import { LonelyHint, Wiggle } from './InviteNudge';
import { QrCode } from './QrCode';

/**
 * The invite: a slip torn off a pad, with the room code typed big, the link typed under it,
 * a QR code clipped to it for people across the table, and Copy / Share / WhatsApp to pull
 * your crew in.
 */
export function InvitePanel({
  code,
  nudge,
  alone,
  claimFocus,
}: {
  code: string;
  nudge: boolean;
  alone: boolean;
  /** True the first time it's called per lobby visit. */
  claimFocus: () => boolean;
}) {
  const [link, setLink] = useState('');
  // 'failed': the clipboard said no (an insecure page, a denied permission, an old in-app
  // browser). Say so, and select the link under the code so it can be copied by hand.
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const linkRef = useRef<HTMLSpanElement>(null);
  // One reset at a time: a second copy restarts the wait instead of the first one's ending it early.
  const copiedTimer = useRef<number | undefined>(undefined);
  const showCopied = (state: 'yes' | 'failed', ms: number) => {
    setCopied(state);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied('no'), ms);
  };
  const [copies, setCopies] = useState(0);
  const [canShare, setCanShare] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const qrTitle = useId();
  const fewer = useFewerAnimations();

  useEffect(() => {
    setLink(`${window.location.origin}/${code}`);
    setCanShare(typeof navigator.share === 'function');
  }, [code]);

  const shareText = `Someone took down prod. Help me find out who: join my "Wasn't Me" room ${code}`;
  // WhatsApp only gets text, so the link goes in it. The share sheet gets the link as its url,
  // and most apps paste that after the text: in the text too, it showed up twice.
  const inviteText = `${shareText} → ${link}`;
  const codeLabel = useId();
  const codePanel = useRef<HTMLElement>(null);

  // Coming in from the profile form or a rematch, the button you pressed is gone and focus
  // has fallen back to the page. Pick it up at the room code, without scrolling anywhere.
  // Once per visit to the lobby (`claimFocus` says whether this mount may): the slip also
  // remounts when it moves around the lobby as people come and go, and that must not yank a
  // screen reader's place back up to the code.
  useEffect(() => {
    const a = document.activeElement;
    if (claimFocus() && (!a || a === document.body)) codePanel.current?.focus({ preventScroll: true });
  }, [claimFocus]);

  return (
    <section
      ref={codePanel}
      tabIndex={-1}
      aria-labelledby={codeLabel}
      // On a laptop the slip is one row (code, buttons, QR) so the case settings below it still
      // fit above the Start strip on a 768px-tall screen.
      className="paper torn relative px-4 pt-5 pb-4 lg:flex lg:flex-wrap lg:items-center lg:gap-x-6 lg:pt-3 lg:pb-3"
      style={{ rotate: '1deg' }}
    >
      <div className="flex items-start justify-between gap-x-4 lg:contents">
        <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-4 gap-y-1 lg:order-1 lg:flex-1">
          <div className="min-w-0">
            <p id={codeLabel} className="font-mono text-xs tracking-widest text-muted uppercase">
              Room code
            </p>
            {/* Typed on: each letter strikes in turn. Copying it strikes them again. With fewer
                animations the code is just there (MotionConfig would still fade each letter in). */}
            <span data-testid="room-code" className="block font-mono text-5xl leading-none tracking-[0.18em] whitespace-nowrap text-ink min-[360px]:text-6xl">
              {code.split('').map((ch, i) => (
                <motion.span
                  key={`${copies}-${i}`}
                  className="inline-block"
                  initial={fewer ? false : { opacity: 0, y: -4, scale: 1.2 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: i % 2 ? 1 : -1 }}
                  transition={{ duration: 0.08, delay: 0.1 + i * 0.09, ease: 'easeOut' }}
                >
                  {ch}
                </motion.span>
              ))}
            </span>
          </div>
          <span ref={linkRef} className="max-w-full truncate pb-1 font-mono text-xs text-muted select-all">
            {link.replace(/^https?:\/\//, '')}
          </span>
        </div>
        {/* The link as a QR code, clipped to the slip like a photo: friends at the table scan
            the host's screen. Small on a phone (tap for a big one), bigger on a laptop. */}
        {link && (
          <button
            type="button"
            className="polaroid -mt-2 shrink-0 cursor-zoom-in lg:order-3 lg:mt-0"
            style={{ padding: '5px 5px 4px', rotate: '3deg' }}
            onClick={() => setQrOpen(true)}
            // Starts with the words printed on it, so "click scan me" works by voice too.
            aria-label="Scan me: show a big QR code of the invite link"
          >
            <QrCode text={link} className="block size-16 lg:size-20" />
            <span aria-hidden className="block text-center font-hand text-sm leading-none lg:text-base">
              scan me
            </span>
          </button>
        )}
      </div>
      <Modal open={qrOpen} title={<span id={qrTitle}>Scan to join</span>} labelledBy={qrTitle} onClose={() => setQrOpen(false)}>
        <div className="flex flex-col items-center gap-3 pb-2">
          <div className="polaroid w-[min(78vw,20rem)]" style={{ padding: '10px 10px 6px', rotate: '-1.5deg' }}>
            <QrCode text={link} className="block w-full" />
            <span className="block pt-1 text-center font-mono text-2xl tracking-[0.18em]">{code}</span>
          </div>
          <p className="text-center text-sm text-muted">Point a phone camera at it to join room {code}.</p>
        </div>
      </Modal>
      <div
        className={`mt-4 grid gap-2 ${canShare ? 'grid-cols-3' : 'grid-cols-2'} border-t border-dashed border-line pt-3 lg:order-2 lg:mt-0 lg:w-80 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6`}
      >
        <Wiggle on={nudge} index={0}>
          <button
            className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
            onClick={async () => {
              try {
                if (!navigator.clipboard) throw new Error('no clipboard');
                await navigator.clipboard.writeText(link);
                showCopied('yes', 1500);
                setCopies((n) => n + 1);
              } catch {
                showCopied('failed', 4000);
                const el = linkRef.current;
                const sel = window.getSelection();
                if (el && sel) {
                  sel.selectAllChildren(el);
                }
              }
            }}
          >
            {copied === 'yes' ? 'Copied ✓' : copied === 'failed' ? 'Can’t copy' : 'Copy link'}
          </button>
        </Wiggle>
        {/* No share sheet here (most desktop browsers): no greyed-out button that does nothing. */}
        {canShare && (
          <Wiggle on={nudge} index={1}>
            <button
              className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
              onClick={() => navigator.share?.({ title: "Wasn't Me", text: shareText, url: link }).catch(() => undefined)}
            >
              Share
            </button>
          </Wiggle>
        )}
        <Wiggle on={nudge} index={2}>
          <a
            className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
            href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
        </Wiggle>
      </div>
      {/* Said out loud too: the button's new word alone isn't announced. */}
      <p role="status" className={copied === 'failed' ? 'mt-2 font-mono text-xs text-bad lg:order-4 lg:basis-full' : 'sr-only'}>
        {copied === 'yes' ? 'Link copied.' : copied === 'failed' ? 'Couldn’t copy the link here. It’s selected above: copy it from there.' : ''}
      </p>
      <div className="lg:order-5 lg:basis-full">
        <LonelyHint show={nudge && alone} />
      </div>
    </section>
  );
}
