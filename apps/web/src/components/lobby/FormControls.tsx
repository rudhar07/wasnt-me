'use client';

import { motion } from 'motion/react';
import { useId, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { ChangeFlash, useChangeFlash } from './ChangeFlash';

/**
 * One line of the host's form: the typed label (and a hint under it) on the left, the field on
 * the right, dropping underneath on a narrow phone.
 */
export function FormRow({
  label,
  hint,
  watch,
  flash = false,
  note,
  children,
}: {
  label: string;
  hint?: string;
  /** The value this row controls; when it changes and `flash` is set, the row gets highlighted. */
  watch?: unknown;
  flash?: boolean;
  /** What the flash's scribble says; "host changed this" if not given. */
  note?: string;
  children: React.ReactNode;
}) {
  const changed = useChangeFlash(watch, flash);
  const fewer = useFewerAnimations();
  return (
    <div className="relative isolate flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5 [&>*:last-child]:ml-auto">
      <ChangeFlash n={changed} note={note} />
      <div className="min-w-0">
        <div className="font-mono text-sm tracking-wide uppercase">{label}</div>
        {hint && (
          <motion.div
            key={hint}
            className="font-sans text-xs text-muted"
            // A new hint fades in; with fewer animations it just swaps.
            initial={fewer ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            {hint}
          </motion.div>
        )}
      </div>
      {children}
    </div>
  );
}

/** A hand-drawn wobbly tick, inked in with one stroke. */
function InkTick({ on }: { on: boolean }) {
  // pathLength isn't a transform, so MotionConfig's reduced motion lets it draw: with fewer
  // animations the tick is just there (or gone).
  const fewer = useFewerAnimations();
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="absolute -top-1.5 -right-1 size-7 overflow-visible" fill="none">
      <motion.path
        d="M3 13 C6 15 8 18 9.5 20 C12 13 16 7 23 2"
        stroke="var(--color-pen, #3b3022)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
        transition={fewer ? { duration: 0 } : { duration: on ? 0.22 : 0.1, ease: 'easeOut' }}
      />
    </svg>
  );
}

/**
 * An on/off setting as a printed checkbox that gets an ink tick. Still a switch underneath.
 * `held` is for a setting that's ticked but can't apply yet: the tick goes faint, the word says
 * when it will (`held`), and the reason is read out with the switch (`heldWhy`).
 */
export function TickBox({
  label,
  checked,
  disabled,
  held,
  heldWhy,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  held?: string;
  heldWhy?: string;
  onChange: (v: boolean) => void;
}) {
  const whyId = useId();
  const waiting = checked && !!held;
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      aria-describedby={waiting && heldWhy ? whyId : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 min-w-20 items-center justify-end gap-2.5 px-1 font-mono text-sm disabled:cursor-not-allowed"
    >
      <span aria-hidden className={checked && !waiting ? 'text-ink' : 'text-muted'}>
        {waiting ? held : checked ? 'Yes' : 'No'}
      </span>
      {waiting && heldWhy && (
        <span id={whyId} className="sr-only">
          {heldWhy}
        </span>
      )}
      <span aria-hidden className={`relative size-6 shrink-0 border-2 bg-panel ${waiting ? 'border-dashed border-ink/50' : 'border-ink/80'}`}>
        <span className={waiting ? 'opacity-35' : undefined}>
          <InkTick on={checked} />
        </span>
      </span>
    </button>
  );
}

/**
 * A pick-one setting as printed options, the chosen one circled in pen. A radio group
 * underneath: one Tab stop, arrows, Home and End move and pick.
 */
export function CircleOne<T extends string | number>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  disabled?: boolean;
  onChange: (v: T) => void;
}) {
  const group = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(
    0,
    options.findIndex(([v]) => v === value),
  );
  const onKeyDown = (e: React.KeyboardEvent) => {
    const n = options.length;
    // Step from the focused option: the server's answer to the last press may not be back yet.
    const focused = buttons.current.findIndex((b) => b === document.activeElement);
    const from = focused >= 0 ? focused : current;
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? (from + 1) % n
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? (from - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null;
    if (next === null || disabled) return;
    e.preventDefault();
    buttons.current[next]?.focus();
    if (next !== from) onChange(options[next]![0]);
  };
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap justify-end" onKeyDown={onKeyDown}>
      {options.map(([v, text], i) => (
        <button
          key={String(v)}
          type="button"
          ref={(el) => {
            buttons.current[i] = el;
          }}
          role="radio"
          aria-checked={v === value}
          tabIndex={i === current ? 0 : -1}
          disabled={disabled}
          onClick={() => onChange(v)}
          className={`relative min-h-11 min-w-11 px-2.5 font-mono text-sm transition-colors disabled:cursor-not-allowed ${
            v === value ? 'text-ink' : 'text-muted'
          } ${disabled && v !== value ? 'opacity-60' : ''}`}
        >
          {/* The pen circle slides from the old choice to the new one. */}
          {v === value && (
            <motion.span
              layoutId={`circle-${group}`}
              transition={{ type: 'spring', stiffness: 520, damping: 30 }}
              className="absolute inset-x-0.5 inset-y-1.5 rounded-[50%] border-2 border-pen"
              style={{ rotate: '-4deg' }}
              aria-hidden
            />
          )}
          <span className="relative">{text}</span>
        </button>
      ))}
    </div>
  );
}
