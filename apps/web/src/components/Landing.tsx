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
import { CoffeeRing, PaperClip, TagString } from './join/DeskProps';
import { Alibi } from './Mascot';
import { setSoloFlag } from './lobby/useSoloBots';
import { FewerAnimationsButton } from './settings/FewerAnimationsButton';
import { RulesManual } from './rules';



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

// The folder opens once per page load, not on every client-side visit back.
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

  // With fewer animations everything is simply there: folder open, sheet out, no typing.
  const play = intro && !fewer;
  const goToManual = () => {
    const how = document.getElementById('how');
    how?.closest('section')?.scrollIntoView({ behavior: fewer ? 'auto' : 'smooth', block: 'start' });
    // Take keyboard and screen-reader users along too, not just the scroll position.
    how?.focus({ preventScroll: true });
  };

  return (
    <motion.main
      className="desk min-h-dvh w-full overflow-x-clip"
      initial={false}
      animate={leaving ? { opacity: 0.35, scale: 0.98 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeIn' }}
    >
      <div className="mx-auto grid w-full max-w-md gap-x-12 gap-y-8 px-4 pt-4 pb-12 sm:max-w-xl lg:max-w-6xl lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:px-8 lg:pt-8 short:gap-y-6">
        <div className="flex min-w-0 flex-col gap-6">
          {/* A typed strip along the top edge of the desk, with the manual close at hand. */}
          <nav aria-label="Site" className="flex items-center justify-between gap-2 font-mono text-xs tracking-widest text-[#CDBB97] uppercase">
            <span className="truncate">Desk 4 · night shift</span>
            <HowToPlayButton className="btn-ghost shrink-0 px-3 text-xs normal-case" label="Case manual" />
          </nav>

          {/* The case folder, closed, with Alibi peeking over its top edge from behind. */}
          <div className="relative mt-20 short:mt-14">
            <motion.div
              className="pointer-events-none absolute -top-24 right-3 z-0 sm:right-8"
              initial={play ? { y: 90 } : false}
              animate={busy ? { y: [0, -10, 0] } : { y: 0 }}
              transition={
                busy
                  ? { duration: 0.5, repeat: Infinity, ease: 'easeOut' }
                  : { type: 'spring', stiffness: 260, damping: 16, delay: 0.7 }
              }
            >
              <Alibi size={128} animated tipHat={busy} mood={error ? 'panic' : 'smug'} title={null} />
            </motion.div>
            <motion.div
              className="folder relative z-10 px-5 pt-6 pb-10 sm:px-7"
              style={{ rotate: '-1.2deg' }}
              initial={play ? { y: -24, opacity: 0 } : false}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              <span className="folder-tab font-mono text-[11px] tracking-widest uppercase">Case no. 0001</span>
              <PaperClip className="absolute -top-5 left-6 h-16 w-6 rotate-6" />
              <h1 className="mt-2">
                <span className="sr-only">Wasn’t Me</span>
                {/* Stamped across the cover: lands big and crooked, then sits. */}
                <motion.span
                  aria-hidden
                  className="stamp inline-block border-4 border-accent px-3 py-1 font-display text-6xl leading-none tracking-wide text-accent-text uppercase min-[380px]:text-7xl"
                  style={{ rotate: '-5deg' }}
                  initial={play ? { scale: 2.2, opacity: 0, rotate: -14 } : false}
                  animate={{ scale: 1, opacity: 0.92, rotate: -5 }}
                  transition={{ duration: 0.22, delay: 0.25, ease: [0.3, 1.4, 0.6, 1] }}
                >
                  Wasn’t me
                </motion.span>
              </h1>
              {/* The typed case label, struck on left to right. */}
              <motion.dl
                className="mt-5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono text-sm text-ink"
                initial={play ? { clipPath: 'inset(0 100% 0 0)' } : false}
                animate={{ clipPath: 'inset(0 0% 0 0)' }}
                transition={{ duration: 0.6, delay: 0.45, ease: 'linear' }}
              >
                <dt className="text-muted">SUBJECT</dt>
                <dd>a whodunit for the group chat</dd>
                <dt className="text-muted">SUSPECTS</dt>
                <dd>3–6 of you, or bots</dd>
                <dt className="text-muted">FILED</dt>
                <dd>no app, no login</dd>
              </motion.dl>
              <CoffeeRing className="absolute -right-6 -bottom-8 size-32 sm:size-36" />
            </motion.div>

            {/* The incident report, pulled out from under the folder as it opens. */}
            <motion.section
              aria-label="Start or join a room"
              className="paper relative z-20 -mt-6 ml-2 flex flex-col gap-5 px-4 pt-5 pb-6 sm:ml-6 sm:px-6"
              style={{ rotate: '0.8deg' }}
              initial={play ? { y: -70, opacity: 0 } : false}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26, delay: 0.55 }}
            >
              <header className="flex items-baseline justify-between gap-3 border-b border-dashed border-line pb-2">
                <span className="font-display text-xl tracking-wide uppercase">Incident report</span>
                <span className="shrink-0 font-mono text-[10px] tracking-widest text-muted uppercase">Form WM-1</span>
              </header>

              <div className="flex flex-col gap-2">
                <p className="font-mono text-xs tracking-wide text-muted uppercase">1. Open a new case</p>
                <motion.div
                  className="flex"
                  tabIndex={-1}
                  whileTap={busy ? undefined : { scale: 0.97, y: 2 }}
                  transition={{ type: 'spring', stiffness: 700, damping: 16 }}
                >
                  <button className="btn-primary min-h-14 w-full text-lg" onClick={() => createRoom()} disabled={busy}>
                    {busy ? (
                      <>
                        Opening incident<span className="sr-only">…</span>
                        <LoadingDots className="-ml-1 mb-1" />
                      </>
                    ) : (
                      'Create room'
                    )}
                  </button>
                </motion.div>
              </div>

              <div className="flex flex-col gap-2">
                <p className="font-mono text-xs tracking-wide text-muted uppercase">2. Or join a friend’s case</p>
                <form onSubmit={join} className="flex items-end gap-3">
                  <label htmlFor="code" className="sr-only">
                    Room code
                  </label>
                  <span aria-hidden className="shrink-0 pb-2 font-mono text-sm text-ink">
                    ROOM NO.
                  </span>
                  <div ref={codeBox} className="relative min-w-0 flex-1">
                    <CodeSlots value={code} focused={codeFocused} invalid={error === CODE_ERROR} />
                    {/* The real input lies over the blanks; its own text is see-through. */}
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
                      className="absolute inset-0 size-full bg-transparent text-center font-mono text-xl text-transparent caret-transparent uppercase outline-offset-4 selection:bg-transparent placeholder:text-transparent"
                    />
                  </div>
                  <button
                    type="submit"
                    className={`btn-ghost min-w-18 shrink-0 ${code.length === 4 ? 'text-accent-text!' : ''}`}
                    disabled={busy || code.length !== 4}
                  >
                    Join
                  </button>
                </form>
                {error && (
                  <motion.p
                    key={tries}
                    id="join-error"
                    role="alert"
                    className="font-hand text-lg leading-tight text-bad"
                    initial={{ opacity: 0, x: 0 }}
                    animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                    transition={{ duration: 0.35, ease: 'easeInOut' }}
                  >
                    {error}
                  </motion.p>
                )}
              </div>
            </motion.section>
          </div>

          {/* Two more things on the desk: a tag for a game against bots, tied on with string,
              and the case manual. */}
          <motion.div
            className="grid grid-cols-2 items-start gap-4 px-1"
            initial={play ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.85, ease: 'easeOut' }}
          >
            <div className="relative pt-4">
              <TagString className="absolute -top-1 -left-3 h-9 w-14" />
              <button
                type="button"
                onClick={() => createRoom(true)}
                disabled={busy}
                className="press relative flex min-h-20 w-full flex-col items-start justify-center gap-0.5 bg-panel py-2 pr-3 pl-8 text-left shadow-[2px_4px_10px_rgb(60_40_20/0.25)] disabled:opacity-60"
                style={{ rotate: '-3deg', clipPath: 'polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)' }}
              >
                {/* The reinforced hole the string goes through. */}
                <span aria-hidden className="absolute top-1/2 left-3.5 size-3 -translate-y-1/2 rounded-full border-2 border-line bg-bg" />
                <span className="font-display text-lg leading-none tracking-wide uppercase">Play vs bots</span>
                <span className="font-hand text-base leading-tight text-pen">2 bots, start now</span>
              </button>
            </div>
            <button
              type="button"
              onClick={goToManual}
              className="press relative mt-3 flex min-h-20 w-full flex-col items-start justify-center gap-0.5 rounded-r-md border-l-8 border-accent bg-panel-2 py-2 pr-3 pl-3 text-left shadow-[2px_4px_10px_rgb(60_40_20/0.25)]"
              style={{ rotate: '2deg' }}
            >
              <span className="font-mono text-[10px] tracking-widest text-muted uppercase">Case manual</span>
              <span className="font-display text-lg leading-none tracking-wide uppercase">How to play</span>
              <span className="font-hand text-base leading-tight text-pen">new here? 2 min read</span>
            </button>
          </motion.div>

          <footer className="flex flex-wrap justify-center gap-2 lg:justify-start">
            <FeedbackButton className="btn-ghost px-3 text-xs" label="Send feedback" />
            <FewerAnimationsButton />
          </footer>
        </div>

        {/* The manual itself: typed procedure on ruled paper, beside the folder on a wide desk. */}
        <section aria-labelledby="how" className="paper ruled relative min-w-0 scroll-mt-6 border-l-2 border-accent/30 px-4 pt-6 pb-8 sm:px-8" style={{ rotate: '-0.4deg' }}>
          <span aria-hidden className="tape absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-2" />
          <p className="font-mono text-[11px] tracking-widest text-muted uppercase">Case manual · form WM-0</p>
          <h2 id="how" tabIndex={-1} className="mb-5 font-display text-3xl tracking-wide uppercase outline-none">
            How to play
          </h2>
          <RulesManual layout="page" />
        </section>
      </div>
    </motion.main>
  );
}
