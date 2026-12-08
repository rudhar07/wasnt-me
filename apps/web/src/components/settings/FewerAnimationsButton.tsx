'use client';

import { useMotionPref } from '@/lib/motionPref';

/**
 * "Fewer animations" on/off, remembered per browser. A plain pressed/unpressed button (not a
 * switch) so it never joins a page's list of switches. Off means "follow the phone".
 */
export function FewerAnimationsButton({ className = 'btn-ghost px-3 text-xs' }: { className?: string }) {
  const [pref, setPref] = useMotionPref();
  const fewer = pref === 'fewer';
  return (
    <button
      type="button"
      className={className}
      aria-pressed={fewer}
      title={fewer ? 'Animations cut down. Tap to follow your phone again.' : 'Animations follow your phone. Tap to cut them down.'}
      onClick={() => setPref(fewer ? 'system' : 'fewer')}
    >
      <span aria-hidden>🎞️</span>
      <span>Fewer animations</span>
      <span aria-hidden className="font-mono text-[10px] text-muted uppercase">
        {fewer ? 'On' : 'Auto'}
      </span>
    </button>
  );
}
