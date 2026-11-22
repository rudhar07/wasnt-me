import type { RoomView } from '@wasnt-me/server/protocol';
import { AvatarBadge } from './ui';

export function Scoreboard({ room }: { room: RoomView }) {
  return (
    <section className="panel p-4" data-testid="scoreboard">
      <h2 className="panel-title mb-3">
        Room scoreboard · {room.gamesPlayed} case{room.gamesPlayed === 1 ? '' : 's'}
      </h2>
      <ol className="flex flex-col gap-2">
        {room.scoreboard.map((e, i) => (
          <li key={e.id} className="flex min-h-11 items-center gap-3 rounded-lg bg-panel-2 px-3">
            <span className="w-5 font-mono text-xs text-muted">{i + 1}.</span>
            <AvatarBadge avatar={e.avatar} size="sm" />
            <span className="min-w-0 flex-1 truncate">
              {e.name}
              {e.bot && <span className="ml-1 text-xs text-muted">🤖</span>}
            </span>
            <span className="font-mono text-sm font-bold">
              {e.points} <span className="font-normal text-muted">pts</span>
              <span className="ml-2 font-normal text-muted">
                {e.wins} win{e.wins === 1 ? '' : 's'}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
