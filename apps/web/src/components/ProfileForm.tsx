'use client';

import type { Avatar } from '@wasnt-me/engine';
import { AVATAR_COLORS, AVATAR_EMOJIS, NAME_MAX, NAME_MIN, sanitizeName, trimGraphemes } from '@wasnt-me/server/protocol';
import { motion, useAnimate, type Variants } from 'motion/react';
import { useRef, useState } from 'react';
import { randomAvatar, type Profile } from '@/lib/identity';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi } from './Mascot';
import { Ink } from './icons/Ink';
import { AvatarGlyph, avatarColorName, avatarLabel, avatarTint } from './avatar/AvatarGlyph';

// Each part of the form slides up in turn when the screen opens.
const FORM: Variants = { show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } };
const FIELD: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 420, damping: 30 } },
};

/**
 * Arrow keys, Home and End inside a pick-one grid: move to the next option and pick it, like any
 * radio group. The grid is one Tab stop (the picked option), not sixteen.
 */
function onRadioKeys(e: React.KeyboardEvent<HTMLElement>, count: number, current: number, choose: (i: number) => void) {
  const radios = e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]');
  const focused = Array.prototype.indexOf.call(radios, document.activeElement);
  const from = focused >= 0 ? focused : current;
  const next =
    e.key === 'ArrowRight' || e.key === 'ArrowDown'
      ? (from + 1) % count
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
        ? (from - 1 + count) % count
        : e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? count - 1
            : null;
  if (next === null) return;
  e.preventDefault();
  radios[next]?.focus();
  if (next !== from) choose(next);
}

export function ProfileForm({
  code,
  initial,
  onSubmit,
  onCancel,
  taken = [],
  takenNames = [],
  joinLabel = 'Join room',
}: {
  code: string;
  initial: Profile | null;
  /** Avatars already in the room, so a new player's random one doesn't copy someone else's. */
  taken?: readonly Avatar[];
  /** Names already in the room: the server numbers a copy ("Arjun 2"), so say so before joining. */
  takenNames?: readonly string[];
  /** What the submit button says when joining (not editing): what happens next. */
  joinLabel?: string;
  onSubmit: (p: Profile) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [avatar, setAvatar] = useState<Avatar>(() => initial?.avatar ?? randomAvatar(taken));
  const clean = sanitizeName(name);
  const typed = Array.from(name.trim()).length;
  const tooLong = !clean && typed > NAME_MAX;
  // Long enough as typed but still refused: it's blank-looking or invisible characters (or
  // brackets) that don't count, so "2–16 characters" alone wouldn't explain it.
  const unseen = !clean && !tooLong && typed >= NAME_MIN;
  const clash = !!clean && takenNames.some((n) => n.toLowerCase() === clean.toLowerCase());
  // No pop for the avatar you start with, only for ones you pick.
  const [first, setFirst] = useState(true);
  // The room's line-up usually lands a moment after the form opens. If the avatar we rolled
  // for you turns out to be someone else's, and you haven't picked one yourself, roll again.
  if (!initial && first && taken.some((a) => a.emoji === avatar.emoji) && taken.length < AVATAR_EMOJIS.length) {
    setAvatar(randomAvatar(taken));
  }
  // Fewer animations (the in-app setting or the phone's): everything on this screen just sits
  // still. MotionConfig only stills transforms, and motion's useReducedMotion misses a change
  // made after the page loaded, so each animation here asks this instead.
  const fewer = useFewerAnimations();
  // The preview gives a small hop as you type, at most a few times a second.
  const [hopper, hop] = useAnimate<HTMLDivElement>();
  const lastHop = useRef(0);
  const hopPreview = () => {
    const now = performance.now();
    if (fewer || !hopper.current || now - lastHop.current < 140) return;
    lastHop.current = now;
    const tilt = Math.random() < 0.5 ? -6 : 6;
    hop(hopper.current, { y: [0, -9, 0], rotate: [0, tilt * 1.6, 0], scaleY: [1, 1.08, 1] }, { duration: 0.26, ease: 'easeOut' });
  };
  // Where each grid's one Tab stop is: the picked option (the first, if a saved one is no longer offered).
  const emojiAt = Math.max(0, (AVATAR_EMOJIS as readonly string[]).indexOf(avatar.emoji));
  const colorAt = Math.max(0, (AVATAR_COLORS as readonly string[]).indexOf(avatar.color));
  const pick = (next: Partial<Avatar>) => {
    setFirst(false);
    setAvatar((a) => ({ ...a, ...next }));
  };

  return (
    <main className="desk min-h-dvh w-full">
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-8 short:gap-4 short:py-4">
      <div className="text-center">
        {/* Alibi drops in to meet you, lands with a squash, and tips the hat once your name checks out. */}
        <motion.div
          className="relative mb-2 flex justify-center short:hidden"
          style={{ transformOrigin: '50% 100%' }}
          initial={fewer ? false : { y: -70, opacity: 0, scaleY: 1.2, scaleX: 0.85 }}
          animate={fewer ? { y: 0, opacity: 1, scaleY: 1, scaleX: 1 } : { y: [-70, 0, -16, 0, 0], opacity: [0, 1, 1, 1, 1], scaleY: [1.2, 0.72, 1.1, 0.95, 1], scaleX: [0.85, 1.2, 0.94, 1.04, 1] }}
          transition={{ duration: 0.75, times: [0, 0.35, 0.58, 0.8, 1], ease: 'easeOut' }}
        >
          <Alibi size={88} mood={clean ? 'smug' : 'shrug'} tipHat={!!clean} animated title={null} />
          {/* ...and gives you a big wave once he's landed. */}
          <motion.span
            aria-hidden
            className="absolute top-1 left-1/2 ml-7 inline-block origin-[70%_80%] text-2xl"
            initial={fewer ? false : { scale: 0, rotate: 0 }}
            animate={fewer ? { scale: 1, rotate: 0 } : { scale: [0, 1.2, 1, 1, 1, 1, 1], rotate: [0, 0, 26, -14, 26, -14, 0] }}
            transition={{ duration: 1.3, delay: 0.6, times: [0, 0.12, 0.3, 0.48, 0.66, 0.84, 1], ease: 'easeInOut' }}
          >
            <Ink name="wave" size={26} weight="bold" />
          </motion.span>
        </motion.div>
        <p className="font-mono text-xs tracking-widest text-muted uppercase">Room {code} · personnel file</p>
        {initial && (
          <motion.p
            className="mt-3 font-hand text-2xl leading-tight text-ink"
            initial={fewer ? false : { opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 22, delay: 0.1 }}
          >
            Welcome back, {initial.name}!{' '}
            <motion.span
              aria-hidden
              className="inline-block origin-[70%_70%]"
              initial={false}
              animate={fewer ? { rotate: 0 } : { rotate: [0, 18, -8, 14, 0] }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              <Ink name="wave" size={22} weight="bold" />
            </motion.span>
          </motion.p>
        )}
        <motion.h1
          className="mt-2 font-display text-3xl tracking-wide text-ink uppercase"
          initial={fewer ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.12, ease: 'easeOut' }}
        >
          Who are you, detective?
        </motion.h1>
      </div>
      <motion.form
        variants={FORM}
        initial={fewer ? false : 'hidden'}
        animate="show"
        className="paper relative flex flex-col gap-5 px-4 pt-10 pb-5 max-[359px]:px-3"
        style={{ rotate: '-0.5deg' }}
        onSubmit={(e) => {
          e.preventDefault();
          if (clean) onSubmit({ name: clean, avatar });
        }}
      >
        <span aria-hidden className="absolute inset-x-0 top-0 flex h-7 items-center justify-between bg-accent px-4 font-mono text-[11px] tracking-widest text-accent-ink uppercase">
          <span>Name &amp; mugshot</span>
          <span>Room {code}</span>
        </span>
        <motion.div variants={FIELD} className="flex items-center gap-4">
          <div ref={hopper} className="polaroid shrink-0 p-1.5 pb-3" style={{ rotate: '-3deg' }}>
            {/* The preview springs back in, twisting, each time you change the avatar or colour. */}
            <motion.div
              key={`${avatar.emoji}${avatar.color}`}
              initial={first || fewer ? false : { scale: 0.4, rotate: -25 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 9 }}
            >
              <span aria-hidden className="grid size-16 place-items-center" style={{ background: avatarTint(avatar.color), color: '#1B1612' }}>
                <AvatarGlyph emoji={avatar.emoji} weight="regular" className="size-10" />
              </span>
            </motion.div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <label htmlFor="nick" className="font-mono text-xs tracking-widest text-muted uppercase">
              Nickname
            </label>
            <input
              id="nick"
              // Join stays greyed out until the name fits: say why to a screen reader too.
              aria-describedby="nick-hint"
              aria-invalid={tooLong || unseen || undefined}
              autoFocus
              autoComplete="nickname"
              value={name}
              // Limit by whole characters (like the server), never mid-emoji. A native
              // maxLength counts UTF-16 units and can cut a flag in half.
              onChange={(e) => {
                setName(trimGraphemes(e.target.value, NAME_MAX + 4));
                hopPreview();
              }}
              placeholder="e.g. Priya"
              // Written in on the line, which inks red while you type.
              className="field min-h-11 px-1 font-hand text-2xl transition-colors duration-200 focus:border-accent"
            />
            <motion.span
              id="nick-hint"
              className={`text-xs transition-colors duration-200 ${clash || tooLong || unseen ? 'text-warn' : clean ? 'text-ok' : 'text-muted'}`}
              // A small shake when the name runs past the limit.
              initial={false}
              animate={tooLong && !fewer ? { x: [0, -4, 4, -2, 0] } : { x: 0 }}
              transition={{ duration: 0.3 }}
            >
              {unseen
                ? 'Use at least 2 letters, numbers or symbols you can see.'
                : clash
                  ? `Someone here is already ${clean}: you’ll get a number after it, or pick another name.`
                  : '2–16 characters.'}
              {clean && !clash && (
                <motion.span
                  aria-hidden
                  className="ml-1 inline-block font-bold"
                  initial={fewer ? false : { scale: 0, rotate: -30 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 600, damping: 14 }}
                >
                  ✓
                </motion.span>
              )}
            </motion.span>
          </div>
        </motion.div>

        <motion.fieldset variants={FIELD}>
          <legend className="mb-2 font-mono text-xs tracking-widest text-muted uppercase">Mugshot</legend>
          {/* Eight across leaves each one under 44px wide on a phone: six across there, with the
              last four centred under them, the tiles touching (the ring marks the pick). */}
          <div
            role="radiogroup"
            aria-label="Mugshot"
            className="grid grid-cols-6 max-sm:[&>:nth-child(13)]:col-start-2 sm:grid-cols-8 sm:gap-1"
            onKeyDown={(e) => onRadioKeys(e, AVATAR_EMOJIS.length, emojiAt, (i) => pick({ emoji: AVATAR_EMOJIS[i]! }))}
          >
            {AVATAR_EMOJIS.map((emoji, i) => (
              <button
                type="button"
                key={emoji}
                role="radio"
                aria-label={`Avatar: ${avatarLabel(emoji)}`}
                aria-checked={avatar.emoji === emoji}
                tabIndex={i === emojiAt ? 0 : -1}
                onClick={() => pick({ emoji })}
                className={`press flex h-11 min-w-0 items-center justify-center rounded-full text-xl ${
                  avatar.emoji === emoji ? 'ring-2 ring-pen' : ''
                }`}
              >
                <motion.span
                  className="inline-block"
                  initial={false}
                  // The one you pick jumps out of its tile, wiggles and lands with a bounce.
                  animate={avatar.emoji === emoji && !fewer ? { scale: [1, 1.75, 0.85, 1.15, 1], rotate: [0, -18, 12, -5, 0], y: [0, -6, 0, 0, 0] } : { scale: 1, rotate: 0, y: 0 }}
                  transition={{ duration: 0.55, times: [0, 0.3, 0.55, 0.78, 1], ease: 'easeOut' }}
                >
                  <AvatarGlyph emoji={emoji} className="size-6" />
                </motion.span>
              </button>
            ))}
          </div>
        </motion.fieldset>

        <motion.fieldset variants={FIELD}>
          <legend className="mb-2 font-mono text-xs tracking-widest text-muted uppercase">Backdrop</legend>
          <div
            role="radiogroup"
            aria-label="Backdrop"
            className="grid grid-cols-4 gap-1 sm:grid-cols-8 sm:gap-1"
            onKeyDown={(e) => onRadioKeys(e, AVATAR_COLORS.length, colorAt, (i) => pick({ color: AVATAR_COLORS[i]! }))}
          >
            {AVATAR_COLORS.map((color, i) => (
              <button
                type="button"
                key={color}
                role="radio"
                aria-label={`Colour: ${avatarColorName(color)}`}
                aria-checked={avatar.color === color}
                tabIndex={i === colorAt ? 0 : -1}
                onClick={() => pick({ color })}
                className="press flex h-11 min-w-0 items-center justify-center"
              >
                <motion.span
                  className={`size-6 text-center text-xs leading-6 font-bold text-black ${avatar.color === color ? 'ring-2 ring-pen ring-offset-2 ring-offset-panel' : ''}`}
                  style={{ background: avatarTint(color) }}
                  initial={false}
                  animate={avatar.color === color && !fewer ? { scale: [1, 1.8, 0.8, 1.15, 1] } : { scale: 1 }}
                  transition={{ duration: 0.5, times: [0, 0.3, 0.55, 0.78, 1], ease: 'easeOut' }}
                >
                  {avatar.color === color ? '✓' : ''}
                </motion.span>
              </button>
            ))}
          </div>
        </motion.fieldset>

        <motion.div variants={FIELD} className="flex gap-2">
          {onCancel && (
            <button type="button" className="btn-ghost flex-1" onClick={onCancel}>
              Cancel
            </button>
          )}
          {/* Muted until the name works, then it wakes up with a big bouncy hop. */}
          <motion.div
            className="flex flex-1"
            initial={false}
            animate={clean && !fewer ? { scale: [1, 1.14, 0.94, 1.05, 1], y: [0, -8, 0, -2, 0] } : { scale: 1, y: 0 }}
            transition={{ duration: 0.55, times: [0, 0.3, 0.55, 0.8, 1], ease: 'easeOut' }}
          >
            <button type="submit" className="btn-primary flex-1" disabled={!clean}>
              {onCancel ? 'Save' : joinLabel}
            </button>
          </motion.div>
        </motion.div>
      </motion.form>
    </div>
    </main>
  );
}
