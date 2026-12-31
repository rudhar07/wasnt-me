'use client';

import { ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useAnimate } from 'motion/react';
import { useEffect, useState } from 'react';
import { serverConfig } from '@/lib/config';
import { playIfOn } from '@/lib/sound';
import { sendVisit, setArrival } from '@/lib/track';
import { useFewerAnimations } from '@/lib/motionPref';
import { FeedbackButton } from './Feedback';
import { HowToPlayButton } from './HowToPlay';
import { CodeSlots } from './join/CodeSlots';
import { LoadingDots } from './join/LoadingDots';
import { codeFromInput, codeFromPaste } from './join/roomCode';
import { CoffeeRing, InkCoffeeRing, LooseClip, PaperClip, Pen, PhotoCorner, Stapler, TagString } from './join/DeskProps';
import { Alibi } from './Mascot';
import { setSoloFlag } from './lobby/useSoloBots';
import { SettingsButton } from './settings/SettingsButton';
import { RULES_CARD, RULES_CARD_TAB, RulesCardTitle, ShortRules } from './rules/ShortRules';
import { agoText, useReturning } from './landing/useReturning';
import { PathIcon } from './screens/PathIcon';

// Phosphor's ArrowUUpLeft, Robot and BookOpenText, bold (see PathIcon).
const BACK_ICON = 'M236,144a68.07,68.07,0,0,1-68,68H80a12,12,0,0,1,0-24h88a44,44,0,0,0,0-88H61l27.52,27.51a12,12,0,0,1-17,17l-48-48a12,12,0,0,1,0-17l48-48a12,12,0,1,1,17,17L61,76H168A68.08,68.08,0,0,1,236,144Z';
const BOT_ICON = 'M72,104a16,16,0,1,1,16,16A16,16,0,0,1,72,104Zm96,16a16,16,0,1,0-16-16A16,16,0,0,0,168,120Zm68-40V192a36,36,0,0,1-36,36H56a36,36,0,0,1-36-36V80A36,36,0,0,1,56,44h60V16a12,12,0,0,1,24,0V44h60A36,36,0,0,1,236,80Zm-24,0a12,12,0,0,0-12-12H56A12,12,0,0,0,44,80V192a12,12,0,0,0,12,12H200a12,12,0,0,0,12-12Zm-12,82a30,30,0,0,1-30,30H86a30,30,0,0,1,0-60h84A30,30,0,0,1,200,162Zm-80-6v12h16V156ZM86,168H96V156H86a6,6,0,0,0,0,12Zm90-6a6,6,0,0,0-6-6H160v12h10A6,6,0,0,0,176,162Z';
const MANUAL_ICON = 'M232,44H160a43.86,43.86,0,0,0-32,13.85A43.86,43.86,0,0,0,96,44H24A12,12,0,0,0,12,56V200a12,12,0,0,0,12,12H96a20,20,0,0,1,20,20,12,12,0,0,0,24,0,20,20,0,0,1,20-20h72a12,12,0,0,0,12-12V56A12,12,0,0,0,232,44ZM96,188H36V68H96a20,20,0,0,1,20,20V192.81A43.79,43.79,0,0,0,96,188Zm124,0H160a43.71,43.71,0,0,0-20,4.83V88a20,20,0,0,1,20-20h60ZM164,96h32a12,12,0,0,1,0,24H164a12,12,0,0,1,0-24Zm44,52a12,12,0,0,1-12,12H164a12,12,0,0,1,0-24h32A12,12,0,0,1,208,148Z';

const CODE_ERROR = 'Room codes are 4 letters, like KXRT.';

// The folder opens once per page load, not on every client-side visit back.
let heroPlayed = false;

export function Landing() {
  const router = useRouter();
  const [code, setCode] = useState('');
  // Which start button is on its way: the one tapped says so, not the other.
  const [opening, setOpening] = useState<'room' | 'solo' | null>(null);
  // The buttons come from the server before the page's scripts run: a tap then does nothing at
  // all. Keep the room buttons off until the page is live, so an early tap waits instead.
  const [live, setLive] = useState(false);
  useEffect(() => setLive(true), []);
  // The landing funnel's first step (once per tab; see lib/track).
  useEffect(() => sendVisit('landing'), []);
  // Set once the room is ready, so the page sinks back as the room loads in. (It shrinks rather
  // than grows: a full-width page scaled up would spill past the edge of a narrow phone.)
  const [leaving, setLeaving] = useState(false);
  // On its way into a room (being made, or joined): every other start button waits. A room made
  // while a join was loading would pull them out of their friend's room into an empty one.
  const busy = opening !== null || leaving;
  // Back from a room this page left with a full load comes back as it was: dimmed, buttons off.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setLeaving(false);
      setOpening(null);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);
  const [codeFocused, setCodeFocused] = useState(false);
  // The whole code selected (Ctrl/Cmd+A, a double tap): the next key replaces all four letters.
  const [codeAll, setCodeAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumped on every failed attempt so the same message shakes again.
  const [tries, setTries] = useState(0);
  const [codeBox, animate] = useAnimate<HTMLDivElement>();
  const [intro] = useState(() => !heroPlayed);
  const fewer = useFewerAnimations();
  // Been here before (a saved profile): greet them by name and deal them straight in.
  const returning = useReturning();
  useEffect(() => {
    heroPlayed = true;
  }, []);
  // The WASN'T ME stamp thuds onto the cover as it lands (with sound on). Only once the page has
  // been tapped: before that the browser keeps audio paused, and the thud would sit queued and
  // go off out of nowhere with the next sound, a while later.
  useEffect(() => {
    if (!intro || fewer || !navigator.userActivation?.hasBeenActive) return;
    const t = window.setTimeout(() => playIfOn('stamp'), 300);
    return () => window.clearTimeout(t);
  }, [intro, fewer]);

  // With `solo`, the lobby sees the flag and fills the table with bots straight away. Any other
  // room clears it, so a solo start that failed never leaks bots into the next normal room.
  async function createRoom(solo = false) {
    if (busy) return;
    setSoloFlag(null);
    setOpening(solo ? 'solo' : 'room');
    setError(null);
    try {
      // A hung server or a dead network must not leave "Creating…" spinning for ever.
      const res = await fetch(`${serverConfig().httpOrigin}/api/rooms`, { method: 'POST', signal: AbortSignal.timeout(10_000) });
      // A proxy error page isn't JSON: treat it as "no answer" rather than showing a parse error.
      const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
      if (!res.ok || !data.code) throw new Error(data.error ?? 'Could not create a room.');
      if (solo) setSoloFlag(data.code);
      setArrival(data.code, 'created');
      setLeaving(true);
      router.push(`/${data.code}`);
    } catch (e) {
      // fetch() rejects with a TypeError when the network fails ("Failed to fetch", Safari's "Load failed").
      const network = e instanceof TypeError || (e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError'));
      setError(e instanceof Error && !network ? e.message : "Can't reach the game server. Is it running?");
      setTries((n) => n + 1);
      setOpening(null);
    }
  }

  // Back into the room you left: the room page rejoins you as before.
  function backTo(room: string) {
    if (busy) return;
    setArrival(room, 'unknown');
    setLeaving(true);
    router.push(`/${room}`);
  }

  function join(e: React.SyntheticEvent) {
    e.preventDefault();
    // A room is already being made: joining now would get yanked into it when it's ready.
    if (busy) return;
    if (ROOM_CODE_RE.test(code)) {
      setArrival(code, 'code');
      setLeaving(true);
      router.push(`/${code}`);
    } else {
      setError(CODE_ERROR);
      setTries((n) => n + 1);
      animate(codeBox.current, { x: [0, -8, 8, -6, 6, 0] }, { duration: 0.35, ease: 'easeInOut' });
    }
  }

  // With fewer animations everything is simply there: folder open, sheet out, no typing.
  // The intro itself is CSS (the land-in-* classes in globals.css), so it plays from the
  // server-rendered page on first paint instead of keeping it hidden until the JS has loaded.
  const play = intro && !fewer;

  return (
    <motion.main
      className="desk-wood relative flex min-h-dvh w-full flex-col overflow-x-clip"
      initial={false}
      animate={leaving ? { opacity: 0.35, scale: 0.98 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeIn' }}
    >
      {/* The rest of the desk, on a screen wide enough to leave room either side of the case: a
          snapshot, a pen, a mug's ring, a clip and the stapler, in faint ink. They keep 2.5rem
          clear of the case's column (64rem wide), so they never sit under any text, and slide
          off the screen's edge rather than in when the desk is narrower. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden overflow-hidden text-muted/30 xl:block">
        <PhotoCorner className="absolute top-[13%] right-[calc(50%+34.5rem)] w-52 rotate-[11deg]" />
        <Pen className="absolute right-[calc(50%+35rem)] bottom-[18%] hidden w-44 -rotate-[58deg] min-[1400px]:block" />
        <InkCoffeeRing className="absolute top-[11%] left-[calc(50%+34.5rem)] size-40" />
        <LooseClip className="absolute top-[42%] left-[calc(50%+38rem)] h-14 rotate-[38deg]" />
        <Stapler className="absolute bottom-[13%] left-[calc(50%+34.5rem)] hidden w-56 -rotate-[14deg] 2xl:block" />
      </div>

      {/* A typed strip along the top edge of the desk. The case manual lies with the other tag
          further down (one way to the rules, not two). */}
      <p className="mx-auto w-full max-w-md truncate px-4 pt-4 font-mono text-xs tracking-widest text-muted uppercase sm:max-w-xl lg:max-w-5xl lg:px-8 lg:pt-6 lg:[@media(max-height:860px)]:pt-5 short:max-w-4xl short:pr-[max(1rem,env(safe-area-inset-right))] short:pl-[max(1rem,env(safe-area-inset-left))]">
        Desk 4 · night shift
      </p>

      {/* Sideways, a phone's notch sits over one side of the page: both blocks keep clear of it. */}
      {/* The case on the desk: the folder and the form to open or join one take the first screen;
          on a wide desk they lie side by side, with the rules in short and the tags below. A laptop
          screen is short (often ~650px once the browser's bars are in): there everything tightens up,
          each side stacks on its own instead of row by row, and the footer moves up beside the strip
          at the top, so the rules in short are in the first screen too. */}
      <div className="mx-auto my-auto grid w-full max-w-md grid-cols-1 gap-y-6 px-4 pt-4 pb-10 sm:max-w-xl lg:max-w-5xl lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-x-12 lg:gap-y-8 lg:px-8 lg:pt-6 lg:[@media(max-height:860px)]:gap-y-5 lg:[@media(max-height:860px)]:pt-0 lg:[@media(max-height:860px)]:pb-4 short:max-w-4xl short:grid-cols-2 short:gap-x-6 short:gap-y-5 short:pt-0 short:pr-[max(1rem,env(safe-area-inset-right))] short:pl-[max(1rem,env(safe-area-inset-left))]">
        {/* The case folder, closed, with Alibi peeking over its top edge from behind. */}
        <div className="relative mt-20 min-w-0 lg:col-start-1 lg:row-start-1 lg:mt-24 lg:[@media(max-height:860px)]:mt-16 short:col-start-1 short:row-start-1 short:mt-16">
          <motion.div
            className="pointer-events-none absolute -top-24 right-3 z-0 sm:right-8 lg:-top-28 lg:[@media(max-height:860px)]:-top-20"
            initial={play ? { y: 90 } : false}
            animate={busy && !fewer ? { y: [0, -10, 0] } : { y: 0 }}
            transition={
              busy && !fewer
                ? { duration: 0.5, repeat: Infinity, ease: 'easeOut' }
                : { type: 'spring', stiffness: 260, damping: 16, delay: play ? 0.7 : 0 }
            }
          >
            <Alibi size={128} animated tipHat={busy} mood={error ? 'panic' : 'smug'} title={null} className="lg:size-36 lg:[@media(max-height:860px)]:size-32" />
          </motion.div>
          <motion.div
            className={`folder relative z-10 px-5 pt-6 pb-11 sm:px-7 lg:px-9 lg:pt-8 lg:pb-10 lg:[@media(max-height:860px)]:pt-6 lg:[@media(max-height:860px)]:pb-7 short:px-5 short:pt-5 short:pb-6 ${intro ? 'land-in-folder' : ''}`}
            style={{ rotate: '-1.2deg' }}
            initial={false}
          >
            <span className="folder-tab font-mono text-[11px] tracking-widest uppercase">Case no. 0001</span>
            <PaperClip className="absolute -top-5 left-6 h-16 w-6 rotate-6" />
            <h1 className="mt-2">
              <span className="sr-only">Wasn’t Me</span>
              {/* Stamped across the cover: lands big and crooked, then sits. */}
              <motion.span
                aria-hidden
                className={`stamp inline-block border-4 border-accent px-3 py-1 font-display text-[clamp(2.6rem,14.5vw,4.5rem)] leading-none sm:text-7xl tracking-wide short:text-5xl whitespace-nowrap text-accent-text uppercase lg:text-7xl xl:text-[5.25rem] lg:[@media(max-height:860px)]:text-6xl ${intro ? 'land-in-stamp' : ''}`}
                style={{ rotate: '-5deg' }}
                initial={false}
                animate={{ scale: 1, opacity: 0.92, rotate: -5 }}
              >
                Wasn’t me
              </motion.span>
            </h1>
            {/* The typed case label, struck on left to right. */}
            <motion.dl
              className={`mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 font-mono text-base leading-7 text-ink sm:text-lg lg:[@media(max-height:860px)]:mt-4 short:mt-4 short:text-base ${intro ? 'land-in-typed' : ''}`}
            >
              <dt className="text-sm leading-7 tracking-widest text-ink/75 sm:text-base">SUBJECT</dt>
              <dd>a whodunit for the group chat</dd>
              <dt className="text-sm leading-7 tracking-widest text-ink/75 sm:text-base">SUSPECTS</dt>
              <dd>3–6 of you, or bots</dd>
              <dt className="text-sm leading-7 tracking-widest text-ink/75 sm:text-base">FILED</dt>
              <dd>no app, no login</dd>
            </motion.dl>
            <CoffeeRing className="absolute -right-6 -bottom-8 size-32 sm:size-36" />
          </motion.div>
        </div>

        {/* The report and the tags under it. On their own in the grid, except on a short laptop: there
            they stack down the right side by themselves, so the folder and the rules on the left
            don't have to wait for the taller report to end before the rules can start. */}
        <div className="contents lg:[@media(max-height:860px)]:col-start-2 lg:[@media(max-height:860px)]:row-span-2 lg:[@media(max-height:860px)]:row-start-1 lg:[@media(max-height:860px)]:mt-16 lg:[@media(max-height:860px)]:flex lg:[@media(max-height:860px)]:flex-col lg:[@media(max-height:860px)]:gap-4">
          {/* The incident report: tucked under the folder on a phone, beside it on a wide desk. */}
          <motion.section
            aria-label="Start or join a room"
            className={`paper relative z-20 -mt-12 ml-2 flex min-w-0 flex-col gap-5 self-start px-4 pt-5 pb-6 sm:ml-6 sm:px-6 lg:col-start-2 lg:row-start-1 lg:mt-24 lg:ml-0 lg:px-7 lg:pt-6 lg:pb-7 lg:[@media(max-height:860px)]:mt-0 lg:[@media(max-height:860px)]:self-stretch lg:[@media(max-height:860px)]:gap-3 lg:[@media(max-height:860px)]:pt-4 lg:[@media(max-height:860px)]:pb-5 short:col-start-2 short:row-start-1 short:mt-12 short:ml-0 short:gap-4 short:px-5 short:pt-4 short:pb-5 ${intro ? 'land-in-report' : ''}`}
            style={{ rotate: '0.8deg' }}
          >
            <header className="flex items-baseline justify-between gap-3 border-b border-dashed border-line pb-2">
              <span className="font-display text-2xl tracking-wide uppercase">Incident report</span>
              <span className="shrink-0 font-mono text-[11px] tracking-widest text-muted uppercase">Form WM-1</span>
            </header>

            {returning && (
              <p className="-mt-2 -mb-1 font-hand text-xl leading-tight text-pen">
                Welcome back, <span className="break-words text-ink">{returning.name}</span>.
              </p>
            )}
            {returning?.room && (
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  className="btn-ghost min-h-12 w-full gap-2"
                  onClick={() => backTo(returning.room!.code)}
                  disabled={busy || !live}
                >
                  <PathIcon d={BACK_ICON} className="size-[1.1em] shrink-0" />
                  Back to room <span className="font-mono tracking-widest">{returning.room.code}</span>
                </button>
                <p className="font-ui text-sm text-muted">
                  {returning.room.how === 'held'
                    ? 'You’re still in this one. Your seat is kept for 5 minutes after you go.'
                    : `You left ${agoText(returning.room.at)}. It may still be open.`}
                </p>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <p className="font-mono text-sm tracking-wide text-ink/80 uppercase">1. Open a new case</p>
              <motion.div
                className="flex"
                tabIndex={-1}
                whileTap={busy ? undefined : { scale: 0.97, y: 2 }}
                transition={{ type: 'spring', stiffness: 700, damping: 16 }}
              >
                <button className="btn-primary min-h-14 w-full text-lg" onClick={() => createRoom()} disabled={busy || !live}>
                  {opening === 'room' ? (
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
              <p className="font-mono text-sm tracking-wide text-ink/80 uppercase">2. Or join a friend’s case</p>
                <form onSubmit={join} className="flex items-center gap-2 min-[360px]:gap-3">
                  <label htmlFor="code" className="sr-only">
                    Room code
                  </label>
                  <span aria-hidden className="hidden shrink-0 font-mono text-sm leading-tight text-ink min-[400px]:block">
                    ROOM
                    <br />
                    NO.
                  </span>
                  <div ref={codeBox} className="relative h-14 min-w-0 flex-1">
                    <CodeSlots value={code} focused={codeFocused} selected={codeAll && codeFocused} invalid={error === CODE_ERROR} />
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
                      value={code}
                      // Letters typed before the page's scripts run never reach the game (Join stays
                      // off with the box looking full): hold typing until the page is live.
                      readOnly={!live}
                      onFocus={() => setCodeFocused(true)}
                      onBlur={() => setCodeFocused(false)}
                      // The text is invisible and the boxes always show the next letter going at the
                      // end, so keep the caret there: a tap on the first box would otherwise put it at
                      // the start, and the next letter typed would land in front of the others. Only
                      // the whole code may be selected (the boxes light up), so Ctrl/Cmd+A then a key
                      // or Backspace replaces it all, as in any other box.
                      onSelect={(e) => {
                        const el = e.currentTarget;
                        const end = el.value.length;
                        const all = end > 0 && el.selectionStart === 0 && el.selectionEnd === end;
                        setCodeAll(all);
                        if (!all && (el.selectionStart !== end || el.selectionEnd !== end)) el.setSelectionRange(end, end);
                      }}
                      // Join stays disabled until all four letters are in, and a form whose submit button
                      // is disabled ignores Enter. Run the check here so a short code still says why.
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing && code.length !== 4) join(e);
                      }}
                      // A pasted invite link (or the whole invite message): take the code from it, over
                      // whatever was in the boxes. No maxLength: it would cut a link a phone keyboard
                      // types in (no paste event) to "HTTP" before its code could be read.
                      onPaste={(e) => {
                        const pasted = codeFromPaste(e.clipboardData.getData('text'));
                        if (!pasted) return;
                        e.preventDefault();
                        setError(null);
                        setCodeAll(false);
                        setCode(pasted);
                      }}
                      onChange={(e) => {
                        const next = codeFromInput(e.target.value, code);
                        setError(next === null ? CODE_ERROR : null);
                        if (next === null) setTries((n) => n + 1);
                        setCodeAll(false);
                        setCode(next ?? code);
                      }}
                      className="absolute inset-0 size-full bg-transparent text-center font-mono text-xl text-transparent caret-transparent uppercase outline-offset-4 selection:bg-transparent! selection:text-transparent! placeholder:text-transparent"
                    />
                  </div>
                  <button
                    type="submit"
                    className={`btn-ghost min-h-14 min-w-18 shrink-0 ${code.length === 4 ? 'text-accent-text!' : ''}`}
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
              <p className="font-ui text-sm text-muted">Got an invite link? Paste the whole thing in.</p>
            </div>
          </motion.section>

          {/* Two tags on the desk: a game against bots, tied on with string, and the full manual.
              Side by side, except where that leaves each too narrow for its title on one line: the
              smallest phones, and the half-width column of a phone turned sideways. */}
          <motion.div
            className={`grid grid-cols-1 items-start gap-4 px-1 min-[380px]:grid-cols-2 short:grid-cols-1 lg:col-start-2 lg:row-start-2 short:col-start-2 short:row-start-2 ${intro ? 'land-in-tags' : ''}`}
          >
            <div className="relative pt-4">
              <TagString className="absolute -top-1 -left-3 h-9 w-14" />
              <button
                type="button"
                onClick={() => createRoom(true)}
                disabled={busy || !live}
                aria-busy={opening === 'solo' || undefined}
                className={`paper-scope press relative flex min-h-20 w-full flex-col items-start justify-center gap-1 py-2 pr-3 pl-8 text-left text-ink ${opening === 'solo' ? '' : 'disabled:opacity-60'}`}
                style={{ rotate: '-3deg' }}
              >
                {/* The tag's cut shape is on its paper, not the button: clipping the button itself
                    would also cut away its shadow and the keyboard focus ring. */}
                <span aria-hidden className="absolute inset-0 drop-shadow-[2px_4px_5px_rgb(0_0_0/0.5)]">
                  <span className="block size-full bg-manila" style={{ clipPath: 'polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)' }} />
                </span>
                {/* The reinforced hole the string goes through. */}
                <span aria-hidden className="absolute top-1/2 left-3.5 size-3 -translate-y-1/2 rounded-full border-2 border-line bg-bg" />
                <span className="relative flex items-center gap-1.5 font-display text-lg leading-none tracking-wide uppercase">
                  <PathIcon d={BOT_ICON} className="size-[1.1em] shrink-0" />
                  Play vs bots
                </span>
                <span className="relative font-hand text-base leading-tight text-pen">
                  {opening === 'solo' ? (
                    <>
                      Dealing the bots in<span className="sr-only">…</span>
                      <LoadingDots className="ml-0.5" />
                    </>
                  ) : returning ? (
                    <>
                      as <span className="break-words">{returning.name}</span>, start now
                    </>
                  ) : (
                    '2 bots, start now'
                  )}
                </span>
              </button>
            </div>
            {/* The Quick rules card's sibling: the same ruled index card, compact, with a red edge. */}
            <HowToPlayButton
              className={`${RULES_CARD} ${RULES_CARD_TAB} press mt-3 flex min-h-20 w-full flex-col items-start justify-start pt-0 pr-3 pb-2 pl-3 text-left`}
              style={{ rotate: '2deg' }}
              label="Full manual"
            >
              <RulesCardTitle title={<><PathIcon d={MANUAL_ICON} className="size-[1.1em] shrink-0" />Full manual</>} />
              <span className="mt-1.5 font-hand text-lg leading-tight text-pen">every rule, 2 min read</span>
            </HowToPlayButton>
          </motion.div>
        </div>

        {/* The rules in three lines; the whole manual opens on demand. */}
        <motion.div
          className={`min-w-0 lg:col-start-1 lg:row-start-2 lg:mr-6 short:col-start-1 short:row-start-2 ${intro ? 'land-in-rules' : ''}`}
        >
          <ShortRules style={{ rotate: '-0.6deg' }} />
        </motion.div>

        <footer className="flex flex-wrap justify-center gap-2 lg:col-span-2 short:col-span-2 lg:[@media(max-height:860px)]:absolute lg:[@media(max-height:860px)]:top-2 lg:[@media(max-height:860px)]:right-[max(2rem,calc((100%-64rem)/2+2rem))]">
          <FeedbackButton className="btn-ghost px-3 text-xs" />
          <SettingsButton label="Settings" />
          <nav aria-label="Small print" className="flex basis-full justify-center gap-4 font-mono text-[11px] text-muted">
            <Link href="/privacy" className="inline-block py-1.5 underline underline-offset-2 hover:text-ink">
              Privacy
            </Link>
            <Link href="/terms" className="inline-block py-1.5 underline underline-offset-2 hover:text-ink">
              Terms
            </Link>
          </nav>
        </footer>
      </div>
    </motion.main>
  );
}
