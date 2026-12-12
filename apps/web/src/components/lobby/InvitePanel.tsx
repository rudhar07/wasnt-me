'use client';

import { motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { LonelyHint, Wiggle } from './InviteNudge';
import { SplitFlapCode } from './SplitFlapCode';

/** The room code, big, with Copy / Share / WhatsApp buttons to pull your crew in. */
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
  const [copied, setCopied] = useState(false);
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
  // Once per visit to the lobby (`claimFocus` says whether this mount may): the panel also
  // remounts when it moves above or below the settings as people come and go, and that must
  // not yank a screen reader's place back up to the code.
  useEffect(() => {
    const a = document.activeElement;
    if (claimFocus() && (!a || a === document.body)) codePanel.current?.focus({ preventScroll: true });
  }, [claimFocus]);

  return (
    <section ref={codePanel} tabIndex={-1} aria-labelledby={codeLabel} className="panel p-4 text-center">
      <p id={codeLabel} className="panel-title">
        Room code
      </p>
      <SplitFlapCode
        code={code}
        bump={copies}
        className="mt-2 font-mono text-5xl font-black whitespace-nowrap text-accent min-[360px]:text-6xl"
        data-testid="room-code"
      />
      {/* Alone for a while? The invite buttons give one little wiggle to point the way.
            min-w-0 all the way down keeps each button inside its third of the row. */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        <Wiggle on={nudge} index={0}>
          <button
            className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
                setCopies((n) => n + 1);
                window.setTimeout(() => setCopied(false), 1500);
              } catch {
                setCopied(false);
              }
            }}
          >
            <motion.span
              key={copied ? 'copied' : 'copy'}
              initial={copied ? { scale: 0.6, opacity: 0 } : false}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 600, damping: 18 }}
            >
              {copied ? '✅ Copied' : '🔗 Copy'}
            </motion.span>
          </button>
        </Wiggle>
        <Wiggle on={nudge} index={1}>
          <button
            className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
            disabled={!canShare}
            onClick={() => navigator.share?.({ title: "Wasn't Me", text: shareText, url: link }).catch(() => undefined)}
          >
            📤 Share
          </button>
        </Wiggle>
        <Wiggle on={nudge} index={2}>
          <a
            className="btn-ghost min-w-0 px-1 text-xs whitespace-nowrap sm:px-2 sm:text-sm"
            href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {/* On narrow phones the emoji is for screen readers only, so the label fits its third. */}
            <span>
              <span className="sr-only sm:not-sr-only">💬 </span>WhatsApp
            </span>
          </a>
        </Wiggle>
      </div>
      <LonelyHint show={nudge && alone} />
    </section>
  );
}
