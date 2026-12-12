'use client';

import { motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { LonelyHint, Wiggle } from './InviteNudge';

/**
 * The invite: a slip torn off a pad, with the room code typed big, the link typed under it,
 * and Copy / Share / WhatsApp to pull your crew in.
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
  const [copies, setCopies] = useState(0);
  const [canShare, setCanShare] = useState(false);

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
      className="paper torn relative px-4 pt-5 pb-4"
      style={{ rotate: '1deg' }}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p id={codeLabel} className="font-mono text-xs tracking-widest text-muted uppercase">
            Room code
          </p>
          {/* Typed on: each letter strikes in turn. Copying it strikes them again. */}
          <span data-testid="room-code" className="block font-mono text-5xl leading-none tracking-[0.18em] whitespace-nowrap text-ink min-[360px]:text-6xl">
            {code.split('').map((ch, i) => (
              <motion.span
                key={`${copies}-${i}`}
                className="inline-block"
                initial={{ opacity: 0, y: -4, scale: 1.2 }}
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
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-dashed border-line pt-3">
        <Wiggle on={nudge} index={0}>
          <button
            className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
            onClick={async () => {
              try {
                if (!navigator.clipboard) throw new Error('no clipboard');
                await navigator.clipboard.writeText(link);
                setCopied('yes');
                setCopies((n) => n + 1);
                window.setTimeout(() => setCopied('no'), 1500);
              } catch {
                setCopied('failed');
                const el = linkRef.current;
                const sel = window.getSelection();
                if (el && sel) {
                  sel.selectAllChildren(el);
                }
                window.setTimeout(() => setCopied('no'), 4000);
              }
            }}
          >
            {copied === 'yes' ? 'Copied ✓' : copied === 'failed' ? 'Can’t copy' : 'Copy link'}
          </button>
        </Wiggle>
        <Wiggle on={nudge} index={1}>
          <button
            className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
            disabled={!canShare}
            onClick={() => navigator.share?.({ title: "Wasn't Me", text: shareText, url: link }).catch(() => undefined)}
          >
            Share
          </button>
        </Wiggle>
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
      <p role="status" className={copied === 'failed' ? 'mt-2 font-mono text-xs text-bad' : 'sr-only'}>
        {copied === 'yes' ? 'Link copied.' : copied === 'failed' ? 'Couldn’t copy the link here. It’s selected above: copy it from there.' : ''}
      </p>
      <LonelyHint show={nudge && alone} />
    </section>
  );
}
