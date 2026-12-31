'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { buzz, canVibrate, HAPTICS, useVibration } from '@/lib/haptics';
import { useFewerAnimations, useMotionPref } from '@/lib/motionPref';
import { playIfOn, useSoundSetting, useVolume } from '@/lib/sound';
import { CircleOne, TickBox } from '../lobby/FormControls';
import { Modal } from '../modal';
import { PathIcon } from '../screens/PathIcon';
import { useKeysSetting } from './keysPref';
import { useTextSize, type TextSize } from './textSize';

/** Phosphor's GearSix, bold. */
const GEAR_ICON =
  'M128,76a52,52,0,1,0,52,52A52.06,52.06,0,0,0,128,76Zm0,80a28,28,0,1,1,28-28A28,28,0,0,1,128,156Zm113.86-49.57A12,12,0,0,0,236,98.34L208.21,82.49l-.11-31.31a12,12,0,0,0-4.25-9.12,116,116,0,0,0-38-21.41,12,12,0,0,0-9.68.89L128,37.27,99.83,21.53a12,12,0,0,0-9.7-.9,116.06,116.06,0,0,0-38,21.47,12,12,0,0,0-4.24,9.1l-.14,31.34L20,98.35a12,12,0,0,0-5.85,8.11,110.7,110.7,0,0,0,0,43.11A12,12,0,0,0,20,157.66l27.82,15.85.11,31.31a12,12,0,0,0,4.25,9.12,116,116,0,0,0,38,21.41,12,12,0,0,0,9.68-.89L128,218.73l28.14,15.74a12,12,0,0,0,9.7.9,116.06,116.06,0,0,0,38-21.47,12,12,0,0,0,4.24-9.1l.14-31.34,27.81-15.81a12,12,0,0,0,5.85-8.11A110.7,110.7,0,0,0,241.86,106.43Zm-22.63,33.18-26.88,15.28a11.94,11.94,0,0,0-4.55,4.59c-.54,1-1.11,1.93-1.7,2.88a12,12,0,0,0-1.83,6.31L184.13,199a91.83,91.83,0,0,1-21.07,11.87l-27.15-15.19a12,12,0,0,0-5.86-1.53h-.29c-1.14,0-2.3,0-3.44,0a12.08,12.08,0,0,0-6.14,1.51L93,210.82A92.27,92.27,0,0,1,71.88,199l-.11-30.24a12,12,0,0,0-1.83-6.32c-.58-.94-1.16-1.91-1.7-2.88A11.92,11.92,0,0,0,63.7,155L36.8,139.63a86.53,86.53,0,0,1,0-23.24l26.88-15.28a12,12,0,0,0,4.55-4.58c.54-1,1.11-1.94,1.7-2.89a12,12,0,0,0,1.83-6.31L71.87,57A91.83,91.83,0,0,1,92.94,45.17l27.15,15.19a11.92,11.92,0,0,0,6.15,1.52c1.14,0,2.3,0,3.44,0a12.08,12.08,0,0,0,6.14-1.51L163,45.18A92.27,92.27,0,0,1,184.12,57l.11,30.24a12,12,0,0,0,1.83,6.32c.58.94,1.16,1.91,1.7,2.88A11.92,11.92,0,0,0,192.3,101l26.9,15.33A86.53,86.53,0,0,1,219.23,139.61Z';

/**
 * The gear and the Settings dialog it opens. With `label`, a worded button (start page, lobby);
 * without, the gear alone (the game's top bar).
 */
export function SettingsButton({
  className = 'btn-ghost px-3 text-xs',
  label,
  notice,
  onFeedback,
}: {
  className?: string;
  label?: string;
  /** Shown at the top of the open dialog: in a game, the clock it covers. */
  notice?: React.ReactNode;
  /** Opens the feedback form, for a bar with no room for that button of its own (a phone upright). */
  onFeedback?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label={label ? undefined : 'Settings'} aria-haspopup="dialog" data-testid="settings-button">
        <PathIcon d={GEAR_ICON} className={label ? 'inline-block size-[1.3em] shrink-0' : 'size-6'} />
        {label}
      </button>
      <Modal open={open} title="Settings" labelledBy="settings-title" onClose={() => setOpen(false)}>
        {/* Pinned, so it stays in view however far down you scroll. */}
        {notice && <div className="sticky -top-4 z-10 -mt-3 bg-panel pt-4 sm:-top-5 sm:pt-5">{notice}</div>}
        <SettingsForm />
        {onFeedback && (
          <button
            type="button"
            className="btn-ghost mt-3 w-full sm:hidden"
            onClick={() => {
              setOpen(false);
              // Once this dialog has handed focus back to the gear, so the form hands it there too.
              window.setTimeout(onFeedback, 0);
            }}
          >
            Send feedback
          </button>
        )}
      </Modal>
    </>
  );
}

function SettingsForm() {
  const [sound, setSound] = useSoundSetting();
  const [vibration, setVibration] = useVibration();
  const [motionPref, setMotionPref] = useMotionPref();
  const fewer = useFewerAnimations();
  const [textSize, setTextSize] = useTextSize();
  const [keys, setKeys] = useKeysSetting();
  const mouse = useMedia('(hover: hover) and (pointer: fine)');
  return (
    <div className="flex flex-col divide-y divide-dashed divide-line" data-testid="settings">
      <div>
        <Row label="Sound">
          <TickBox label="Sound" checked={sound} onChange={setSound} />
        </Row>
        <VolumeSlider disabled={!sound} />
      </div>
      {canVibrate() && (
        <Row label="Vibration" hint={fewer ? 'Off while animations are cut down.' : 'A small buzz on taps, and on your turn when sound is on.'}>
          <TickBox
            label="Vibration"
            checked={vibration}
            onChange={(on) => {
              setVibration(on);
              if (on) buzz(HAPTICS.yourTurn);
            }}
          />
        </Row>
      )}
      <Row
        stack
        label="Animations"
        hint={motionPref === 'system' && fewer ? 'Your device asks for less movement, so they’re already cut down.' : undefined}
      >
        <CircleOne
          label="Animations"
          value={motionPref}
          options={[
            ['system', mouse ? 'Follow my device' : 'Follow my phone'],
            ['fewer', 'Fewer'],
          ]}
          onChange={setMotionPref}
        />
      </Row>
      <Row stack label="Text size">
        <CircleOne<TextSize>
          label="Text size"
          value={textSize}
          options={[
            ['normal', 'Normal'],
            ['large', 'Large'],
            ['larger', 'Larger'],
          ]}
          onChange={setTextSize}
        />
      </Row>
      {mouse && (
        <div>
          <Row label="Keyboard shortcuts">
            <TickBox label="Keyboard shortcuts" checked={keys} onChange={setKeys} />
          </Row>
          <dl className={`grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 pb-3 font-ui text-sm ${keys ? '' : 'text-muted'}`}>
            {SHORTCUTS.map(([combo, what]) => (
              <div key={what} className="contents">
                <dt className="flex items-center gap-1">
                  {combo.map((k) => (
                    <kbd key={k} className="rounded-sm border border-line bg-panel-2 px-1.5 py-0.5 font-mono text-xs">
                      {k}
                    </kbd>
                  ))}
                </dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {/* A new tab, so reading them mid-game doesn't leave the room. */}
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 font-mono text-xs text-muted">
        <a href="/privacy" target="_blank" rel="noopener" className="inline-block py-1.5 underline underline-offset-2 hover:text-ink">
          Privacy
        </a>
        <a href="/terms" target="_blank" rel="noopener" className="inline-block py-1.5 underline underline-offset-2 hover:text-ink">
          Terms
        </a>
      </p>
    </div>
  );
}

const SHORTCUTS: ReadonlyArray<readonly [readonly string[], string]> = [
  [['1–9'], 'Pick a card in the current row'],
  [['Up', 'Down'], 'Change row'],
  [['Backspace'], 'Un-pick'],
  [['Enter'], 'Make the theory'],
  [['Esc'], 'Close'],
];

/** One setting: its typed label and hint on the left, the control on the right (or under it, with `stack`). */
function Row({ label, hint, stack = false, children }: { label: string; hint?: string; stack?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex gap-x-4 py-2 ${stack ? 'flex-wrap items-center justify-between' : 'items-center justify-between'}`}>
      <div className="min-w-0">
        <div className="font-mono text-sm tracking-wide uppercase">{label}</div>
        {hint && <div className="font-ui text-xs text-muted">{hint}</div>}
      </div>
      <div className={stack ? 'ml-auto' : 'shrink-0'}>{children}</div>
    </div>
  );
}

function VolumeSlider({ disabled }: { disabled: boolean }) {
  const [volume, setVolume] = useVolume();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  // React's onChange follows every step of a drag. The browser's own "change" comes once, when the
  // slider is let go (or moved a step by key): that's when to play a sample.
  useEffect(() => {
    const el = input.current;
    const sample = () => playIfOn('shown');
    el?.addEventListener('change', sample);
    return () => el?.removeEventListener('change', sample);
  }, []);
  return (
    <div className={`flex items-center gap-3 pb-2 font-mono text-sm ${disabled ? 'opacity-50' : ''}`}>
      <label htmlFor={id}>Volume</label>
      <input
        ref={input}
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={volume}
        disabled={disabled}
        aria-valuetext={`${volume}%`}
        onChange={(e) => setVolume(Number(e.target.value))}
        className="h-11 min-w-0 flex-1 cursor-pointer accent-accent [color-scheme:dark] disabled:cursor-not-allowed"
      />
      <span aria-hidden className="w-[5ch] text-right tabular-nums">
        {volume}%
      </span>
    </div>
  );
}

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', onChange);
      return () => m.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
