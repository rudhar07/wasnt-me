'use client';

import type { ChatLine } from '@wasnt-me/server/protocol';
import { useEffect, useRef, useState } from 'react';
import { Ink } from '../icons/Ink';
import { Modal } from '../modal';
import { REPORT_CONTEXT_LINES, sendReport } from './report';

/**
 * "Report <name>?": says what goes with a report, sends it, then offers to mute them too. The
 * lines sent are frozen as the sheet opens, so what you saw is what's reported.
 */
export function ReportSheet({
  code,
  player,
  lines,
  muted,
  onMute,
  onClose,
}: {
  code: string;
  player: { id: string; name: string };
  lines: readonly ChatLine[];
  /** Already muted: after sending there's nothing to offer but Done. */
  muted: boolean;
  onMute: () => void;
  onClose: () => void;
}) {
  const context = useRef(lines.slice(-REPORT_CONTEXT_LINES));
  const [state, setState] = useState<'ask' | 'sending' | 'sent' | 'error'>('ask');
  const [error, setError] = useState('');
  // Sent: the button that had focus is gone, so focus moves to the offer (autoFocus only works as
  // the sheet opens).
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (state === 'sent') next.current?.focus({ preventScroll: true });
  }, [state]);
  const go = async () => {
    setState('sending');
    try {
      await sendReport(code, player, context.current);
      setState('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the report.');
      setState('error');
    }
  };
  const name = <bdi>{player.name}</bdi>;
  return (
    <Modal
      open
      labelledBy="report-title"
      onClose={state === 'sending' ? undefined : onClose}
      title={
        <>
          <Ink name="siren" className="mr-1.5" /> {state === 'sent' ? 'Report sent' : <>Report {name}?</>}
        </>
      }
    >
      {state === 'sent' ? (
        <div className="flex flex-col gap-4" data-testid="report-sent">
          <p role="status">Thanks. Whoever runs the game will read it and the messages with it.</p>
          {!muted && <p>Mute {name} too? Their messages and reactions will be hidden for you for the rest of this room. They won’t be told.</p>}
          <div className="flex flex-col gap-2">
            {!muted && (
              <button ref={next} type="button" className="btn-primary" onClick={onMute}>
                {/* One piece of text: the button lays its children out apart. */}
                <span>Mute {name}</span>
              </button>
            )}
            <button ref={muted ? next : undefined} type="button" className={muted ? 'btn-primary' : 'btn-ghost min-h-11'} onClick={onClose}>
              {muted ? 'Done' : 'Not now'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4" data-testid="report-sheet">
          <p>
            This sends {name}’s name, room {code} and the last {context.current.length} chat message{context.current.length === 1 ? '' : 's'} to
            the people who run Wasn’t Me. Your name isn’t sent, and {name} isn’t told.
          </p>
          {state === 'error' && (
            <p role="alert" className="text-sm text-bad">
              <Ink name="warning" className="mr-1" />
              {error}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <button type="button" className="btn-primary" onClick={() => void go()} disabled={state === 'sending'} autoFocus>
              {state === 'sending' ? 'Sending…' : state === 'error' ? 'Try again' : 'Send report'}
            </button>
            <button type="button" className="btn-ghost min-h-11" onClick={onClose} disabled={state === 'sending'}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
