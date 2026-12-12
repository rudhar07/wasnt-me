import { getCase, type PlayerView } from '@wasnt-me/engine';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { chatTime, clueMessage, myLogResults, senderIcon } from '@/lib/clues';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink } from './icons/Ink';

/** auto-animate on a list, switched off with fewer animations (its own check only reads the phone setting). */
function useSlideIn<T extends HTMLElement>(fewer: boolean) {
  const [ref, enable] = useAutoAnimate<T>({ duration: 220, easing: 'ease-out' });
  useEffect(() => enable(!fewer), [enable, fewer]);
  return ref;
}

/** Private tips (in-world chat) and this player's own "Run the logs" results. */
export function CluesFeed({ game }: { game: PlayerView }) {
  const me = game.me;
  const fewer = useFewerAnimations();
  // The log-results box sliding in when your first query lands, the Leaker badge going away.
  const panel = useSlideIn<HTMLElement>(fewer);
  // Each later query result sliding in under the last.
  const results = useSlideIn<HTMLUListElement>(fewer);
  if (!me) return null;
  const logs = myLogResults(game);
  const channel = getCase(game.caseId).chatChannel;
  return (
    <section ref={panel} className="panel overflow-hidden" data-testid="clues">
      {me.isLeaker && !game.leaker && (
        <div className="border-b border-warn/50 bg-warn/10 px-3 py-2 text-xs text-warn" data-testid="leaker-badge">
          <Ink name="secret" className="mr-1" />
          You’re the Leaker · {me.leaksLeft} lie{me.leaksLeft === 1 ? '' : 's'} left
        </div>
      )}
      <header className="flex items-center justify-between border-b border-line bg-panel-2/60 px-3 py-2">
        <h2 className="font-mono text-xs font-semibold">
          <span className="text-muted">#</span>
          {channel.replace(/^#/, '')}
        </h2>
        <span className="chip border-line text-muted">
          <Ink name="lock" size={12} /> only you
        </span>
      </header>
      <ul className="flex flex-col gap-3 p-3">
        {me.clues.map((clue, i) => (
          <motion.li
            key={i}
            className="flex origin-bottom-left gap-2.5"
            data-testid="clue"
            // Tips land one after another, like chat messages.
            initial={fewer ? false : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30, delay: Math.min(i, 5) * 0.08 }}
          >
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md bg-panel-2 text-ink">
              <Ink name={senderIcon(clue.sender)} size={18} weight="bold" />
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs font-bold text-accent-text">{clue.sender}</span>
                <span className="font-mono text-[10px] text-muted">{chatTime(i)}</span>
              </div>
              <p className="font-ui text-sm leading-snug">{clueMessage(game.caseId, clue)}</p>
            </div>
          </motion.li>
        ))}
        {me.clues.length === 0 && <li className="font-ui text-sm text-muted">No tips this time. You’re on your own.</li>}
      </ul>
      {logs.length > 0 && (
        <div className="border-t border-line bg-black/30 p-3 font-mono text-xs" data-testid="log-results">
          <p className="mb-2 text-[10px] tracking-widest text-muted uppercase">Your log queries</p>
          <ul ref={results} className="flex flex-col gap-2">
            {logs.map((r) => (
              <li key={r.seq}>
                <div className="text-muted">
                  $ query <span className="text-ink">“{r.question}”</span>
                </div>
                <div className={r.answer ? 'text-ok' : 'text-bad'}>
                  → {r.answer ? 'YES' : 'NO'} <span className="text-muted">· {r.detail}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
