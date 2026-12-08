'use client';

import type { RoomView } from '@wasnt-me/server/protocol';
import { animate, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { AvatarBadge } from './ui';

export function Scoreboard({ room }: { room: RoomView }) {
  const meId = room.you?.id ?? null;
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
              <CountUp value={e.points} /> <span className="font-normal text-muted">pts</span>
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

/** Counts up from 0 the first time it shows, then rolls to any new value. */
function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const current = useRef(shown);
  useEffect(() => {
    if (reduce) {
      current.current = value;
      setShown(value);
      return;
    }
    const controls = animate(current.current, value, {
      duration: 0.35,
      ease: 'easeOut',
      onUpdate: (v) => {
        current.current = v;
        setShown(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, reduce]);
  return <span className="tabular-nums">{shown}</span>;
}
