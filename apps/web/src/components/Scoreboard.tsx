'use client';

import type { RoomView } from '@wasnt-me/server/protocol';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { CountUp } from './score/CountUp';
import { loadSnap, saveSnap, snapOf } from './score/memory';
import { AvatarBadge } from './ui';

export function Scoreboard({ room }: { room: RoomView }) {
  const meId = room.you?.id ?? null;
  // What this tab showed last time, so totals roll on from there instead of from zero.
  const [before] = useState(() => loadSnap(room.code));
  useEffect(() => {
    saveSnap(room.code, snapOf(room.scoreboard, room.gamesPlayed));
  }, [room.code, room.scoreboard, room.gamesPlayed]);
  return (
    <section className="panel p-4" data-testid="scoreboard">
      <h2 className="panel-title mb-3">
        Room scoreboard · {room.gamesPlayed} case{room.gamesPlayed === 1 ? '' : 's'}
      </h2>
      <ol className="flex flex-col gap-2">
        {room.scoreboard.map((e, i) => (
          <motion.li
            key={e.id}
            className={`flex min-h-11 items-center gap-3 rounded-lg px-3 ${
              e.id === meId ? 'bg-accent/10 shadow-[inset_0_0_0_1px_var(--color-accent)]' : 'bg-panel-2'
            }`}
            aria-current={e.id === meId ? 'true' : undefined}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2, delay: i * 0.04, ease: 'easeOut' }}
          >
            <span className="w-5 font-mono text-xs text-muted">{i + 1}.</span>
            <AvatarBadge avatar={e.avatar} size="sm" />
            <span className="min-w-0 flex-1 truncate">
              {e.name}
              {e.bot && <span className="ml-1 text-xs text-muted">🤖</span>}
            </span>
            <span className="font-mono text-sm font-bold">
              <CountUp value={e.points} from={before?.rows[e.id]?.points ?? 0} />{' '}
              <span className="font-normal text-muted">pts</span>
              <span className="ml-2 font-normal text-muted">
                {e.wins} win{e.wins === 1 ? '' : 's'}
              </span>
            </span>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
