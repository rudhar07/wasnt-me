'use client';

import { ROOM_CODE_ALPHABET, ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import { useRouter } from 'next/navigation';
import { motion, useAnimate } from 'motion/react';
import { useEffect, useState } from 'react';
import { serverConfig } from '@/lib/config';
import { useFewerAnimations } from '@/lib/motionPref';
import { FeedbackButton } from './Feedback';
import { HowToPlayButton } from './HowToPlay';
import { CodeSlots } from './join/CodeSlots';
import { LoadingDots } from './join/LoadingDots';
import { StickerCard } from './join/StickerCards';
import { Alibi } from './Mascot';
import { setSoloFlag } from './lobby/useSoloBots';
import { FewerAnimationsButton } from './settings/FewerAnimationsButton';
import { RulesDetails, RulesQuick } from './rules';
import { GameInfoChips } from './tags';


// The headline: the first line pops in word by word, the punchline drops in letter by letter.
const HEADLINE_TOP = ['Someone', 'did it.'];
const HEADLINE_BOTTOM = Array.from('Wasn’t me.');

const CODE_ERROR = 'Room codes are 4 letters, like KXRT.';

/**
 * The room code in pasted text: an invite link (a site with the code as its whole path), or
 * else the last word written in capitals like a code (the invite message on its own, when the
 * app it was shared to dropped the link), or the code alone in any case. Ordinary text such as
 * "Some text" gives null, so the paste isn't turned into a code nobody meant ("TEXT").
 */
function codeFromPaste(text: string): string | null {
  const tokens = text.trim().split(/\s+/).reverse();
  for (const token of tokens) {
    // A link at the end of a sentence or in brackets: "…/KXRT." or "(…/KXRT)".
    const link = token.replace(/^[^\w]+/, '').replace(/[^\w/]+$/, '');
    const seg = link.match(/^(?:https?:\/\/)?[^/\s]+\/([A-Za-z]{4})\/?(?:[?#]\S*)?$/)?.[1]?.toUpperCase();
    if (seg && ROOM_CODE_RE.test(seg)) return seg;
  }
  for (const token of tokens) {
    if (token.includes('/')) continue;
    const word = token.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
    const looksLikeCode = tokens.length === 1 || word === word.toUpperCase();
    if (looksLikeCode && ROOM_CODE_RE.test(word.toUpperCase())) return word.toUpperCase();
  }
  return null;
}

// The hero plays its entrance once per page load, not on every client-side visit back.
let heroPlayed = false;

export function Landing() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  // Set once the room is ready, so the page sinks back as the room loads in. (It shrinks rather
  // than grows: a full-width page scaled up would spill past the edge of a narrow phone.)
  const [leaving, setLeaving] = useState(false);
  const [codeFocused, setCodeFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumped on every failed attempt so the same message shakes again.
  const [tries, setTries] = useState(0);
  const [codeBox, animate] = useAnimate<HTMLDivElement>();
  const [intro] = useState(() => !heroPlayed);
  const fewer = useFewerAnimations();
  useEffect(() => {
    heroPlayed = true;
  }, []);

  // With `solo`, the lobby sees the flag and fills the table with bots straight away. Any other
  // room clears it, so a solo start that failed never leaks bots into the next normal room.
  async function createRoom(solo = false) {
    setSoloFlag(null);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${serverConfig().httpOrigin}/api/rooms`, { method: 'POST' });
      // A proxy error page isn't JSON: treat it as "no answer" rather than showing a parse error.
      const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
      if (!res.ok || !data.code) throw new Error(data.error ?? 'Could not create a room.');
      if (solo) setSoloFlag(data.code);
      setLeaving(true);
      router.push(`/${data.code}`);
    } catch (e) {
      // fetch() rejects with a TypeError when the network fails ("Failed to fetch", Safari's "Load failed").
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "Can't reach the game server. Is it running?");
      setTries((n) => n + 1);
      setBusy(false);
    }
  }

  function join(e: React.SyntheticEvent) {
    e.preventDefault();
    // A room is already being made: joining now would get yanked into it when it's ready.
    if (busy) return;
    if (ROOM_CODE_RE.test(code)) {
      setLeaving(true);
      router.push(`/${code}`);
    } else {
      setError(CODE_ERROR);
      setTries((n) => n + 1);
      animate(codeBox.current, { x: [0, -8, 8, -6, 6, 0] }, { duration: 0.35, ease: 'easeInOut' });
    }
  }

  return (
    <motion.main
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-8 [@media(max-height:500px)]:gap-6 overflow-x-clip px-4 pt-4 pb-10 sm:max-w-2xl lg:max-w-5xl lg:px-8"
      initial={false}
      animate={leaving ? { opacity: 0.35, scale: 0.97 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeIn' }}
    >
      {/* The logo row: a small Alibi and the wordmark on the left, the rules on the right. */}
      <motion.nav
        aria-label="Site"
        className="flex items-center justify-between gap-2"
        initial={intro ? { opacity: 0, y: -16 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0.4, duration: 0.5, opacity: { duration: 0.2 } }}
      >
        <span className="flex min-w-0 items-center gap-1.5 text-lg font-black tracking-tight whitespace-nowrap">
          <Alibi size={30} title={null} className="shrink-0" />
          Wasn’t Me
        </span>
        <HowToPlayButton className="btn-ghost shrink-0 px-3 text-xs" label="📖 Rules" />
      </motion.nav>

      <header className="relative lg:pr-[22rem]">
        {/* Alibi drops in, squashes on landing, then springs back to shape. Only Alibi-wide
            (w-fit), so the squash never pushes a full-width row past a narrow screen's edge. It
            sits to the right of the headline, overlapping it a little, like a sticker. */}
        <motion.div
          className="pointer-events-none absolute top-7 right-0 z-0 flex w-fit justify-center sm:top-4 sm:right-2 lg:top-10 lg:right-4"
          style={{ transformOrigin: '50% 100%' }}
          initial={intro ? { y: -260, opacity: 0, scaleX: 0.8, scaleY: 1.25 } : false}
          animate={
            intro
              ? {
                  // Falls in stretched, splats flat on landing, bounces up once, settles.
                  y: [-260, 0, 0, -34, 0, 0, 0],
                  opacity: [0, 1, 1, 1, 1, 1, 1],
                  scaleX: [0.8, 0.85, 1.35, 0.9, 1.15, 0.97, 1],
                  scaleY: [1.25, 1.2, 0.65, 1.12, 0.86, 1.03, 1],
                }
              : undefined
          }
          transition={{ duration: 0.95, times: [0, 0.3, 0.42, 0.6, 0.76, 0.88, 1], ease: 'easeOut' }}
        >
          {/* While a room opens, Alibi tips the hat and hops on the spot. Otherwise it gives a
              springy hop every few seconds, squashing before and after. */}
          <motion.div
            style={{ transformOrigin: '50% 100%' }}
            initial={false}
            animate={
              busy
                ? { y: [0, -18, 0], scaleX: 1, scaleY: 1 }
                : { y: [0, 0, -26, 0, 0, 0], scaleX: [1, 1.14, 0.92, 1.12, 0.97, 1], scaleY: [1, 0.86, 1.1, 0.88, 1.03, 1] }
            }
            transition={
              busy
                ? { duration: 0.45, repeat: Infinity, repeatDelay: 0.1, ease: 'easeOut' }
                : {
                    duration: 0.8,
                    times: [0, 0.15, 0.45, 0.7, 0.85, 1],
                    ease: 'easeInOut',
                    repeat: Infinity,
                    repeatDelay: 2.6,
                    delay: intro ? 1.8 : 1.2,
                  }
            }
          >
            <Alibi size={140} animated tipHat={busy} className="pointer-events-auto size-28 animate-wiggle drop-shadow-[0_8px_24px_rgba(255,90,54,0.25)] sm:size-40 lg:size-72 [@media(max-height:500px)]:size-28" />
          </motion.div>
        </motion.div>
        {/* The kicker, scrawled on like a note on a case file. Stamped on: lands big and
            crooked, then snaps to its usual slight tilt. */}
        <motion.p
          className="marker relative z-10 mb-2 text-base sm:text-xl"
          initial={intro ? { opacity: 0, scale: 1.5, rotate: -8 } : false}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 520, damping: 13, delay: 0.25, opacity: { duration: 0.1, delay: 0.25 } }}
        >
          3 cases. zero sign-ups. full bawaal.
        </motion.p>
        {/* The page's heading reads "Wasn’t Me" to screen readers; the big two-line joke is
            just for the eyes. */}
        <h1 className="relative z-10 text-[2.75rem] leading-[0.95] font-black tracking-tight sm:text-6xl lg:text-[4.25rem] [@media(max-height:500px)]:text-5xl">
          <span className="sr-only">Wasn’t Me</span>
          <span aria-hidden className="block">
            {HEADLINE_TOP.map((word, i) => (
              <motion.span
                key={word}
                className="block w-fit sm:mr-[0.25em] sm:inline-block"
                // Each word bounces up from small, one after the other. On a phone they stack, so
                // Alibi has room beside them.
                initial={intro ? { opacity: 0, y: 30, scale: 0.6 } : false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 12,
                  delay: 0.35 + i * 0.12,
                  opacity: { duration: 0.12, delay: 0.35 + i * 0.12 },
                }}
              >
                {word}
              </motion.span>
            ))}
          </span>
          <span aria-hidden className="mt-1 block text-accent">
            {HEADLINE_BOTTOM.map((ch, i) =>
              ch === ' ' ? (
                ' '
              ) : (
                <motion.span
                  key={i}
                  className="inline-block"
                  // Each letter drops in small and tilted, then boings past full size into place.
                  initial={intro ? { opacity: 0, y: -46, scale: 0.2, rotate: i % 2 ? 24 : -24 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                  transition={{
                    type: 'spring',
                    stiffness: 480,
                    damping: 11,
                    delay: 0.6 + i * 0.05,
                    opacity: { duration: 0.12, delay: 0.6 + i * 0.05 },
                  }}
                >
                  {ch}
                </motion.span>
              ),
            )}
          </span>
        </h1>
        <motion.div
          initial={intro ? { opacity: 0, y: 28, scale: 0.9 } : false}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', bounce: 0.5, duration: 0.6, delay: 0.8, opacity: { duration: 0.2, delay: 0.8 } }}
        >
          <p className="mt-4 max-w-lg leading-relaxed text-muted sm:text-lg">
            A whodunit for the group chat. Share a code, find who did it before the blame lands on you. No app, no
            login.
          </p>
          <GameInfoChips className="mt-4" />
        </motion.div>
      </header>

      {/* The actions spring up into place once the title has landed. */}
      <motion.section
        aria-label="Start or join a room"
        className="-mt-2 flex w-full flex-col gap-3 lg:max-w-xl"
        initial={intro ? { opacity: 0, y: 48, scale: 0.92 } : false}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', bounce: 0.45, duration: 0.65, delay: 0.75, opacity: { duration: 0.2, delay: 0.75 } }}
      >
        {/* A soft squeeze on press, on top of the button's own push-down. tabIndex -1 stops Motion
            making this wrapper an unnamed tab stop of its own (it adds tabindex=0 for whileTap). */}
        <motion.div
          className="flex"
          tabIndex={-1}
          whileTap={busy ? undefined : { scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 700, damping: 14 }}
        >
          {/* The obvious first tap: it breathes, and a shine runs across it every few seconds. */}
          <button
            className="group btn-primary cta-breathe min-h-16 w-full rounded-2xl text-xl font-black tracking-tight"
            onClick={() => createRoom()}
            disabled={busy}
          >
            {busy ? (
              <>
                Opening incident<span className="sr-only">…</span>
                <LoadingDots className="-ml-1 mb-1" />
              </>
            ) : (
              <>
                Create room
                {/* The arrow leans forward when pointed at; it never moves on its own. */}
                <span aria-hidden className="text-2xl leading-none transition-transform duration-200 group-hover:translate-x-1">
                  →
                </span>
              </>
            )}
          </button>
        </motion.div>
        {/* A quiet divider, so the code tiles read as "join a friend" and not as a dead input. */}
        <p aria-hidden className="mt-1 flex items-center gap-3 text-xs font-bold tracking-wide text-muted uppercase">
          <span className="h-px flex-1 bg-line" />
          or join a friend’s room
          <span className="h-px flex-1 bg-line" />
        </p>
        <form onSubmit={join} className="flex gap-2">
          <label htmlFor="code" className="sr-only">
            Room code
          </label>
          <div ref={codeBox} className="relative min-w-0 flex-1">
            <CodeSlots value={code} focused={codeFocused} invalid={error === CODE_ERROR} />
            {/* The real input lies over the tiles; its own text is see-through. */}
            <input
              id="code"
              aria-describedby={error ? 'join-error' : undefined}
              aria-invalid={error === CODE_ERROR || undefined}
              inputMode="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="CODE"
              maxLength={4}
              value={code}
              onFocus={() => setCodeFocused(true)}
              onBlur={() => setCodeFocused(false)}
              // Join stays disabled until all four letters are in, and a form whose submit button
              // is disabled ignores Enter. Run the check here so a short code still says why.
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && code.length !== 4) join(e);
              }}
              // A pasted invite link (or the whole invite message) would otherwise be cut to its
              // first four characters by maxLength and come out as "HTTP". Take the code from it.
              onPaste={(e) => {
                const pasted = codeFromPaste(e.clipboardData.getData('text'));
                if (!pasted) return;
                e.preventDefault();
                setError(null);
                setCode(pasted);
              }}
              onChange={(e) => {
                setError(null);
                setCode(
                  e.target.value
                    .toUpperCase()
                    .split('')
                    .filter((ch) => ROOM_CODE_ALPHABET.includes(ch))
                    .join(''),
                );
              }}
              className="absolute inset-0 size-full rounded-lg bg-transparent text-center font-mono text-xl text-transparent caret-transparent uppercase selection:bg-transparent placeholder:text-transparent"
            />
          </div>
          {/* With all four letters in, Join gives a little "ready" nudge. */}
          <motion.div
            className="flex"
            initial={false}
            animate={code.length === 4 ? { scale: [1, 1.3, 0.88, 1.08, 1], rotate: [0, -9, 7, -3, 0] } : { scale: 1, rotate: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          >
            <button
              type="submit"
              className={`btn-ghost min-w-18 ${code.length === 4 ? 'border-accent! text-accent!' : ''}`}
              disabled={busy || code.length !== 4}
            >
              Join
            </button>
          </motion.div>
        </form>
        {error && (
          <motion.p
            key={tries}
            id="join-error"
            role="alert"
            className="text-sm text-bad"
            initial={{ opacity: 0, x: 0 }}
            animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
            transition={{ duration: 0.35, ease: 'easeInOut' }}
          >
            ⚠️ {error}
          </motion.p>
        )}
      </motion.section>

      {/* Two stickers slapped under the actions: a quick bot game, and the rules below. */}
      <div className="-mt-2 grid grid-cols-2 gap-3 sm:gap-4 lg:max-w-xl">
        <StickerCard
          icon="🤖"
          title="Play vs bots"
          sub="start right now"
          tone="accent"
          tilt={-2}
          delay={intro ? 1.1 : 0}
          onClick={() => createRoom(true)}
          disabled={busy}
        />
        <StickerCard
          icon="📖"
          title="New here?"
          sub="How it works"
          tone="ok"
          tilt={2}
          delay={intro ? 1.2 : 0}
          onClick={() => {
            const how = document.getElementById('how');
            how?.closest('section')?.scrollIntoView({ behavior: fewer ? 'auto' : 'smooth', block: 'start' });
            // Take keyboard and screen-reader users along too, not just the scroll position.
            how?.focus({ preventScroll: true });
          }}
        />
      </div>

      <section aria-labelledby="how" className="flex scroll-mt-6 flex-col gap-4">
        <div>
          <span className="marker text-lg">pehli baar? no tension.</span>
          <h2 id="how" tabIndex={-1} className="mt-1 text-2xl font-black tracking-tight outline-none">
            How to play
          </h2>
        </div>
        <RulesQuick />
        <RulesDetails layout="page" />
      </section>

      <motion.footer
        className="flex flex-wrap justify-center gap-2"
        initial={{ opacity: 0, y: 24, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', bounce: 0.55, duration: 0.6, delay: intro ? 0.9 : 0.1, opacity: { duration: 0.2, delay: intro ? 0.9 : 0.1 } }}
      >
        <FeedbackButton className="btn-ghost px-3 text-xs" label="💬 Send feedback" />
        <FewerAnimationsButton />
      </motion.footer>
    </motion.main>
  );
}
