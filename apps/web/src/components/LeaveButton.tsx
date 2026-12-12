'use client';

import type { ClientMessage, RoomView } from '@wasnt-me/server/protocol';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Modal } from './ui';

/**
 * Who the host passes to if you leave now, as the server picks: the next player round the
 * table after your seat who's here (not a bot), then a spectator who's here. Null when there's
 * nobody.
 */
export function nextHostAfter(room: RoomView): string | null {
  const me = room.you?.id;
  const players = room.members.filter((m) => m.role === 'player' && !m.bot);
  const start = players.findIndex((m) => m.id === me);
  for (let k = 1; k <= players.length; k++) {
    const p = players[(start + k + players.length) % players.length]!;
    if (p.connected && p.id !== me) return p.name;
  }
  return room.members.find((m) => m.role === 'spectator' && !m.bot && m.connected && m.id !== me)?.name ?? null;
}

/**
 * "Leave room", after a quick check. Leaving takes you out for good (not just away), so the
 * host passes to the next player at once. If the socket is down, you're just taken home and
 * the room treats you as away, as closing the tab would.
 */
export function LeaveButton({
  send,
  isHost,
  inGame,
  nextHost,
  lockedOut = false,
  className = 'btn-ghost px-3 text-xs',
}: {
  send: (m: ClientMessage) => boolean | void;
  isHost: boolean;
  inGame: boolean;
  /** From nextHostAfter: who takes over as host (null: nobody's here). Left out: not named. */
  nextHost?: string | null;
  /** Out of guesses already: leaving no longer takes you out of the case. */
  lockedOut?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const leave = () => {
    setOpen(false);
    // On success the server answers LEFT and the room screen takes you home. Either way the room
    // is replaced in history, so Back doesn't drop you straight into it again.
    if (send({ type: 'leave' }) === false) router.replace('/');
  };
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <span aria-hidden>🚪</span>
        <span>Leave room</span>
      </button>
      <Modal open={open} title="🚪 Leave this room?" labelledBy="leave-title" onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-4">
          <ul className="flex flex-col gap-1 text-sm text-muted">
            {inGame && (
              <li>{lockedOut ? '🃏 Your cards go face-up for everyone.' : '🃏 Your cards go face-up for everyone and you’re out of this case.'}</li>
            )}
            {isHost && (
              <li>
                {nextHost === undefined
                  ? '👑 The next player becomes host straight away.'
                  : nextHost === null
                    ? '👑 Nobody else is here, so whoever comes in next becomes host.'
                    : `👑 ${nextHost} becomes host straight away.`}
              </li>
            )}
            <li>🔑 You can come back with the room code.</li>
          </ul>
          <div className="flex gap-2">
            <button className="btn-ghost flex-1" onClick={() => setOpen(false)} autoFocus>
              Stay
            </button>
            <button className="btn-danger flex-1" onClick={leave}>
              Leave
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
