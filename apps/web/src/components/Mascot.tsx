'use client';

// Alibi: the Wasn't Me mascot. A round little suspect in a trench coat and fedora,
// hands up in a "wasn't me!" shrug, magnifying glass in hand, crumbs on its cheek.
// Ten moods (shrug, smug, panic, caught, triumph, nervous, sideeye, gasp, fistpump, slump) and optional life:
// blinking, eyes that follow your pointer, a hat tip, a foot tap and a peek through the glass.

import { prefersFewerAnimations } from '@/lib/motionPref';
import { useEffect, useId, useRef, useState } from 'react';

export type AlibiMood = 'shrug' | 'smug' | 'panic' | 'caught' | 'triumph' | 'nervous' | 'sideeye' | 'gasp' | 'fistpump' | 'slump';

const INK = '#1b0f0b';
const CORAL = '#FF5A36';
const CORAL_HI = '#FF8A66';
const CORAL_LO = '#D63F1E';
const SKIN = '#FF7A5C';
const COAT = '#C9A26B';
const COAT_HI = '#E3C28E';
const COAT_LO = '#9C7642';
const HAT = '#4a5d72';
const HAT_HI = '#6e86a0';
const HAT_LO = '#334252';
const BRASS = '#D4A24C';
const BRASS_LO = '#9C6F22';
const SHOE = '#3a2416';

const BODY = 'M60 30 C87 30 95 55 95 80 C95 100 82 107 60 107 C38 107 25 100 25 80 C25 55 33 30 60 30Z';
const GAZE: Record<AlibiMood, { x: number; y: number }> = {
  shrug: { x: 3.4, y: 1 },
  smug: { x: 2.4, y: 1.4 },
  panic: { x: 0, y: -1 },
  caught: { x: 0, y: 0 },
  triumph: { x: 0, y: 0 },
  nervous: { x: -1.6, y: 0.6 },
  sideeye: { x: -4.2, y: 1.2 },
  gasp: { x: 0, y: -0.6 },
  fistpump: { x: 0, y: 0 },
  slump: { x: 0, y: 2.6 },
};

/** Where the arms are for a mood: hands up (the usual "wasn't me"), dropped low (slump), or one fist pulled in (fist-pump). */
const ARMS = {
  up: {
    left: { sleeve: 'M32 79 Q16 73 13.5 55', cuff: 'M9 58 Q14 61 18.5 57', hand: { cx: 13, cy: 47.5 } },
    right: { sleeve: 'M88 79 Q104 73 106.5 55', cuff: 'M101.5 57 Q106 61 111 58', hand: { cx: 107, cy: 47.5 }, glassY: 17.5 },
  },
  low: {
    left: { sleeve: 'M32 79 Q18 80 13.5 69.5', cuff: 'M9 72.5 Q14 75.5 18.5 71.5', hand: { cx: 13, cy: 62 } },
    right: { sleeve: 'M88 79 Q102 80 106.5 69.5', cuff: 'M101.5 71.5 Q106 75.5 111 72.5', hand: { cx: 107, cy: 62 }, glassY: 32 },
  },
  pump: {
    left: { sleeve: 'M32 79 Q12 79 15.5 65.5', cuff: 'M11 68 Q16 71 20.5 67', hand: { cx: 16, cy: 58 } },
  },
};

/** The hat's pose for a mood: lifted off the head in a gasp, pulled down in a slump. */
const HAT_POSE: Partial<Record<AlibiMood, string>> = {
  gasp: 'translate(0 -6)',
  slump: 'translate(0 1.5) rotate(-4 60 37)',
};

export function Alibi({
  size = 96,
  mood = 'shrug',
  animated = false,
  tipHat = false,
  tapFoot = false,
  peer = false,
  lookAt,
  className = '',
  title = 'Alibi, the Wasn’t Me mascot',
}: {
  size?: number;
  mood?: AlibiMood;
  /** Blink and follow the pointer with its eyes. */
  animated?: boolean;
  /** Play the hat-tip once (e.g. after creating a room). */
  tipHat?: boolean;
  /** Tap a foot (impatient waiting). */
  tapFoot?: boolean;
  /** Hold the magnifying glass up to one eye. */
  peer?: boolean;
  /** Point the eyes this way for now (about -3..3 each), over the pointer and the mood's gaze. */
  lookAt?: { x: number; y: number } | null;
  className?: string;
  title?: string | null;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState<{ x: number; y: number } | undefined>(undefined);
  useEffect(() => {
    if (!animated) return;
    if (prefersFewerAnimations()) return;
    const onMove = (e: PointerEvent) => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height * 0.48);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 200);
      setLook({ x: (dx / d) * 2.8 * k, y: (dy / d) * 2.4 * k });
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [animated]);

  return (
    <svg
      ref={ref}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
    >
      <AlibiShapes mood={mood} look={lookAt ?? (animated ? look : undefined)} blink={animated} tipHat={tipHat} tapFoot={tapFoot} peer={peer} />
    </svg>
  );
}

/** The drawing itself (also rendered to the favicon and link-preview image). */
export function AlibiShapes({
  mood = 'shrug',
  look,
  blink = false,
  tipHat = false,
  tapFoot = false,
  peer = false,
  shadow = true,
  idPrefix,
}: {
  mood?: AlibiMood;
  look?: { x: number; y: number } | undefined;
  blink?: boolean;
  tipHat?: boolean;
  tapFoot?: boolean;
  peer?: boolean;
  shadow?: boolean;
  /** Stable ids for static rendering; defaults to a React id. */
  idPrefix?: string;
}) {
  const rid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (n: string) => `${idPrefix ?? `a${rid}`}-${n}`;
  const gaze = look ?? GAZE[mood];
  const caught = mood === 'caught';
  const triumph = mood === 'triumph';
  // Peering: the glass leaves the raised hand and goes up to the right eye.
  const peering = peer && !caught;
  const low = mood === 'slump';
  const pump = mood === 'fistpump';
  const leftArm = pump ? ARMS.pump.left : low ? ARMS.low.left : ARMS.up.left;
  const rightArm = low ? ARMS.low.right : ARMS.up.right;

  return (
    <>
      <defs>
        <radialGradient id={id('body')} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={CORAL_HI} />
          <stop offset="0.55" stopColor={CORAL} />
          <stop offset="1" stopColor={CORAL_LO} />
        </radialGradient>
        <linearGradient id={id('coat')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={COAT_HI} />
          <stop offset="0.45" stopColor={COAT} />
          <stop offset="1" stopColor={COAT_LO} />
        </linearGradient>
        <linearGradient id={id('hat')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={HAT_HI} />
          <stop offset="1" stopColor={HAT} />
        </linearGradient>
        <radialGradient id={id('lens')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset="0.5" stopColor="#cdeeff" stopOpacity=".75" />
          <stop offset="1" stopColor="#8fc7e6" stopOpacity=".7" />
        </radialGradient>
        <clipPath id={id('clip')}>
          <path d={BODY} />
        </clipPath>
      </defs>

      {shadow && <ellipse cx="60" cy="112" rx="31" ry="4.6" fill="#000" opacity=".4" />}

      {/* shoes */}
      <ellipse cx="47" cy="108" rx="9" ry="4.6" fill={SHOE} />
      <ellipse
        cx="73"
        cy="108"
        rx="9"
        ry="4.6"
        fill={SHOE}
        className={tapFoot ? 'alibi-tap' : undefined}
        style={{ transformOrigin: '66px 111px', transformBox: 'view-box' }}
      />
      <ellipse cx="44.5" cy="106.6" rx="3" ry="1.2" fill="#fff" opacity=".25" />
      <ellipse cx="70.5" cy="106.6" rx="3" ry="1.2" fill="#fff" opacity=".25" />

      {/* dropped magnifying glass (caught) */}
      {caught && (
        <g transform="rotate(-38 20 103)">
          <Magnifier x={11} y={100} lensId={id('lens')} horizontal />
        </g>
      )}

      {/* left arm: sleeve with cuff + mitten (a fist-pump pumps it twice; CSS, so Fewer animations stills it) */}
      <g key={pump ? 'pump' : 'arm'} className={pump ? 'alibi-pump' : undefined}>
        <Sleeve d={leftArm.sleeve} cuff={leftArm.cuff} />
        <Mitten cx={leftArm.hand.cx} cy={leftArm.hand.cy} thumbLeft={false} />
      </g>

      {/* right arm with the magnifying glass */}
      <Sleeve d={rightArm.sleeve} cuff={rightArm.cuff} />
      {!caught && !peering && (
        <g transform={triumph ? 'translate(0 -4)' : undefined}>
          <Magnifier x={107.3} y={rightArm.glassY} lensId={id('lens')} />
        </g>
      )}
      <Mitten cx={rightArm.hand.cx} cy={rightArm.hand.cy} thumbLeft />

      {/* body */}
      <path d={BODY} fill={`url(#${id('body')})`} />
      <ellipse cx="43" cy="44" rx="9" ry="4.5" fill="#fff" opacity=".22" transform="rotate(-28 43 44)" />

      {/* trench coat */}
      <g clipPath={`url(#${id('clip')})`}>
        <path d="M18 87 L44 83.5 L60 95 L76 83.5 L102 87 L102 112 L18 112 Z" fill={`url(#${id('coat')})`} />
        <path d="M18 87 L44 83.5 L60 95 L76 83.5 L102 87" stroke={COAT_LO} strokeWidth="1.6" fill="none" />
        <path d="M44 83.5 L60 95 L53.5 101 L41.5 89.5 Z" fill={COAT_HI} stroke={COAT_LO} strokeWidth="1.2" />
        <path d="M76 83.5 L60 95 L66.5 101 L78.5 89.5 Z" fill={COAT_HI} stroke={COAT_LO} strokeWidth="1.2" />
        <path d="M45.5 87 L55 96" stroke={COAT_LO} strokeWidth=".8" strokeDasharray="1.6 1.4" />
        <path d="M74.5 87 L65 96" stroke={COAT_LO} strokeWidth=".8" strokeDasharray="1.6 1.4" />
        <path d="M60 95 L60 112" stroke={COAT_LO} strokeWidth="1.4" />
        <rect x="18" y="100" width="84" height="5" fill={COAT_LO} />
        <path d="M18 100.8 H102" stroke={COAT_HI} strokeWidth=".7" opacity=".7" />
        <rect x="55.3" y="98.8" width="9.4" height="7.4" rx="1.6" fill="none" stroke={BRASS} strokeWidth="1.9" />
        <path d="M60 99.8 V105.2" stroke={BRASS_LO} strokeWidth="1.2" />
        <path d="M33 92.5 Q38 91.2 43 92.5 L42.4 95.5 Q38 94.6 33.6 95.5 Z" fill={COAT_HI} stroke={COAT_LO} strokeWidth="1" />
        <path d="M77 92.5 Q82 91.2 87 92.5 L86.4 95.5 Q82 94.6 77.6 95.5 Z" fill={COAT_HI} stroke={COAT_LO} strokeWidth="1" />
        <circle cx="64" cy="98" r="1" fill={SHOE} />
      </g>

      {/* face */}
      <Face mood={mood} gaze={gaze} blink={blink} />

      {peering && <PeeringGlass lensId={id('lens')} />}

      {/* the evidence: crumbs on the cheek */}
      <circle cx="79" cy="73" r="1.7" fill="#F5D9A8" stroke="#c9a26b" strokeWidth=".6" />
      <circle cx="82.5" cy="70.5" r="1.1" fill="#F5D9A8" />
      <circle cx="80.5" cy="76.5" r=".9" fill="#F5D9A8" />

      {/* fedora with ribbon and feather; tips on demand, lifts in a gasp (popping up as it does), droops in a slump */}
      <g transform={HAT_POSE[mood]}>
      <g key={mood === 'gasp' ? 'gasp' : 'hat'} className={mood === 'gasp' ? 'alibi-hatpop' : undefined}>
      <g className={tipHat ? 'alibi-tip' : undefined} style={{ transformOrigin: '60px 37px', transformBox: 'view-box' }}>
        <ellipse cx="60" cy="37.5" rx="38" ry="7.8" fill={HAT_LO} />
        <ellipse cx="60" cy="36.2" rx="34" ry="5" fill={HAT} />
        <path d="M37 36.5 C37 19 44 10.5 60 10.5 C76 10.5 83 19 83 36.5 Z" fill={`url(#${id('hat')})`} />
        <path d="M50.5 12.5 Q60 20.5 69.5 12.5" stroke={HAT_LO} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M43 22 Q46 15.5 52 13.5" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".35" />
        <rect x="37.6" y="28" width="44.8" height="7" fill="#13202c" />
        <path d="M38 29.2 H82" stroke="#fff" strokeWidth=".8" opacity=".25" />
        <path d="M73 31 C78 19 87 13.5 93 14 C89.5 21 82.5 27.5 75.5 32 Z" fill="#38BDF8" stroke="#126a91" strokeWidth="1.1" />
        <path d="M74.5 31 C80 22.5 86.5 17 92 14.6" stroke="#0e5577" strokeWidth=".9" fill="none" />
        <path d="M79 25 L82.5 24.3 M82 21.6 L85.6 21.3 M85.2 18.7 L88.3 18.6" stroke="#0e5577" strokeWidth=".7" />
      </g>
      </g>
      </g>

      {triumph && (
        <g fill="#FFB020">
          <path d="M20 20 l2.2 5.4 5.4 2.2 -5.4 2.2 -2.2 5.4 -2.2 -5.4 -5.4 -2.2 5.4 -2.2z" />
          <path d="M98 64 l1.6 3.8 3.8 1.6 -3.8 1.6 -1.6 3.8 -1.6 -3.8 -3.8 -1.6 3.8 -1.6z" />
          <path d="M30 70 l1.1 2.6 2.6 1.1 -2.6 1.1 -1.1 2.6 -1.1 -2.6 -2.6 -1.1 2.6 -1.1z" />
        </g>
      )}

      {/* fist-pump: the same little gold sparks, round the fist */}
      {pump && (
        <g fill="#FFB020">
          <path d="M6 44 l1.6 3.8 3.8 1.6 -3.8 1.6 -1.6 3.8 -1.6 -3.8 -3.8 -1.6 3.8 -1.6z" />
          <path d="M26 46 l1.1 2.6 2.6 1.1 -2.6 1.1 -1.1 2.6 -1.1 -2.6 -2.6 -1.1 2.6 -1.1z" />
        </g>
      )}
    </>
  );
}

function Sleeve({ d, cuff }: { d: string; cuff: string }) {
  return (
    <>
      <path d={d} stroke={COAT} strokeWidth="7.4" strokeLinecap="round" fill="none" />
      <path d={d} stroke={COAT_HI} strokeWidth="2" strokeLinecap="round" fill="none" opacity=".55" transform="translate(-1.2 -1)" />
      <path d={cuff} stroke={COAT_LO} strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </>
  );
}

function Mitten({ cx, cy, thumbLeft }: { cx: number; cy: number; thumbLeft: boolean }) {
  const tx = thumbLeft ? cx - 7 : cx + 7;
  return (
    <g>
      <ellipse cx={tx} cy={cy + 2} rx="3.2" ry="4.2" fill={SKIN} transform={`rotate(${thumbLeft ? -30 : 30} ${tx} ${cy + 2})`} />
      <rect x={cx - 6.5} y={cy - 9} width="13" height="16" rx="6.5" fill={SKIN} />
      <path d={`M${cx - 2.2} ${cy - 8} V${cy - 3} M${cx + 2.2} ${cy - 8} V${cy - 3}`} stroke={CORAL_LO} strokeWidth="1.1" strokeLinecap="round" />
      <ellipse cx={cx - 2} cy={cy - 4} rx="2" ry="3" fill="#fff" opacity=".2" />
    </g>
  );
}

function Magnifier({ x, y, lensId, horizontal = false }: { x: number; y: number; lensId: string; horizontal?: boolean }) {
  const handle = horizontal ? { x: x + 8, y: y - 2.5, w: 17, h: 5 } : { x: x - 2.5, y: y + 9, w: 5, h: 20 };
  const bands = horizontal
    ? [x + 15, x + 19].map((bx) => <path key={bx} d={`M${bx} ${y - 2.5} V${y + 2.5}`} stroke={BRASS} strokeWidth="1.4" />)
    : [y + 17, y + 21].map((by) => <path key={by} d={`M${x - 2.5} ${by} H${x + 2.5}`} stroke={BRASS} strokeWidth="1.4" />);
  return (
    <g>
      <rect x={handle.x} y={handle.y} width={handle.w} height={handle.h} rx="2.4" fill="#6b4223" />
      {bands}
      <circle cx={x} cy={y} r="10.5" fill={`url(#${lensId})`} />
      <circle cx={x} cy={y} r="9.5" fill="none" stroke={BRASS} strokeWidth="3" />
      <circle cx={x} cy={y} r="8" fill="none" stroke={BRASS_LO} strokeWidth=".8" />
      <path d={`M${x - 5.5} ${y - 3} Q${x - 4} ${y - 6.5} ${x} ${y - 6.8}`} stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".9" />
      <circle cx={x + 4} cy={y + 3.5} r="1" fill="#fff" opacity=".7" />
    </g>
  );
}

/** The magnifying glass held up to the right eye, which shows huge through the lens. */
function PeeringGlass({ lensId }: { lensId: string }) {
  const x = 73;
  const y = 58;
  return (
    <g>
      {/* Turned so the handle runs back to the raised mitten. */}
      <g transform={`rotate(-107 ${x} ${y})`}>
        <Magnifier x={x} y={y} lensId={lensId} />
      </g>
      <circle cx={x - 1} cy={y + 0.5} r="5.4" fill="#5a3420" opacity=".9" />
      <circle cx={x - 1} cy={y + 0.5} r="3.4" fill={INK} />
      <circle cx={x + 1} cy={y - 1.8} r="1.6" fill="#fff" />
      <circle cx={x} cy={y} r="9.5" fill="none" stroke={BRASS} strokeWidth="3" />
    </g>
  );
}

function Face({ mood, gaze, blink }: { mood: AlibiMood; gaze: { x: number; y: number }; blink: boolean }) {
  const eye = (cx: number) => {
    if (mood === 'triumph' || mood === 'fistpump') {
      return <path key={cx} d={`M${cx - 8} 60 Q${cx} 50 ${cx + 8} 60`} stroke={INK} strokeWidth="3.6" strokeLinecap="round" fill="none" />;
    }
    const gasp = mood === 'gasp';
    const big = mood === 'panic' || mood === 'caught' || mood === 'nervous' || gasp;
    const rx = big ? 11 : 9.5;
    const ry = gasp ? 12.5 : big ? 12 : 10.5;
    // A gasp: wide-open eyes with tiny pupils.
    const ir = gasp ? 3.1 : mood === 'nervous' ? 3.4 : big ? 4.2 : 5.4;
    const px = cx + gaze.x;
    const py = 58 + gaze.y;
    return (
      <g key={cx}>
        <ellipse cx={cx} cy="58" rx={rx} ry={ry} fill="#fff" />
        <circle cx={px} cy={py} r={ir} fill="#5a3420" />
        <circle cx={px} cy={py} r={ir * 0.62} fill={INK} />
        <circle cx={px + 1.6} cy={py - 1.8} r="1.4" fill="#fff" />
        <circle cx={px - 1.4} cy={py + 1.6} r=".7" fill="#fff" opacity=".8" />
        {mood === 'smug' && (
          <>
            <path d={`M${cx - 10.6} 57 Q${cx} 45.5 ${cx + 10.6} 57 L${cx + 10.6} 46 L${cx - 10.6} 46 Z`} fill={CORAL} />
            <path d={`M${cx - 10} 57 Q${cx} 54 ${cx + 10} 57`} stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </>
        )}
        {mood === 'sideeye' && (
          <>
            {/* Heavy, flat lids: a slow, unimpressed look sideways. */}
            <path d={`M${cx - 10.6} 56 L${cx + 10.6} 54 L${cx + 10.6} 46 L${cx - 10.6} 46 Z`} fill={CORAL} />
            <path d={`M${cx - 10} 56 L${cx + 10} 54`} stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </>
        )}
        {mood === 'slump' && (
          <>
            {/* Droopy lids, sagging to the outside: a sad, deflated look down. */}
            {(() => {
              const outer = cx < 60 ? cx - 10.6 : cx + 10.6;
              const inner = cx < 60 ? cx + 10.6 : cx - 10.6;
              return (
                <>
                  <path d={`M${outer} 57 L${inner} 53.5 L${inner} 46 L${outer} 46 Z`} fill={CORAL} />
                  <path d={`M${cx < 60 ? cx - 10 : cx + 10} 56.6 L${cx < 60 ? cx + 10 : cx - 10} 53.6`} stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
                </>
              );
            })()}
          </>
        )}
        {blink && (
          <ellipse className="alibi-lid" cx={cx} cy="58" rx={rx + 0.8} ry={ry + 0.8} fill={CORAL} style={{ transformOrigin: `${cx}px 46px`, transformBox: 'view-box' }} />
        )}
      </g>
    );
  };

  const brows: Record<AlibiMood, string[]> = {
    shrug: ['M39 46 L55 48', 'M65 45 L81 40'],
    smug: ['M39 44 L55 47', 'M65 47 L81 44'],
    panic: ['M38 43 Q46 37 55 41', 'M65 41 Q74 37 82 43'],
    caught: ['M38 40 L55 41', 'M65 41 L82 40'],
    triumph: ['M39 45 Q47 41 55 45', 'M65 45 Q73 41 81 45'],
    nervous: ['M39 45 Q47 43.5 55 39.5', 'M65 39.5 Q73 43.5 81 45'],
    sideeye: ['M39 47 L55 48', 'M65 42 Q73 37.5 81 41'],
    gasp: ['M38 42 Q46 37.5 55 41', 'M65 41 Q74 37.5 82 42'],
    fistpump: ['M39 43.5 L55 47', 'M65 47 L81 43.5'],
    slump: ['M40 47.5 L55 43', 'M65 43 L80 47.5'],
  };
  const mouths: Record<AlibiMood, React.ReactNode> = {
    shrug: <path d="M51 77 Q55.5 73.5 60 77 T69 76" stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />,
    smug: <path d="M50 75 Q58 79 70 72" stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />,
    panic: (
      <>
        <ellipse cx="60" cy="77.5" rx="5.6" ry="6.6" fill={INK} />
        <ellipse cx="60" cy="81" rx="3.2" ry="2" fill="#ff8a8a" />
      </>
    ),
    caught: <ellipse cx="60" cy="77" rx="3.6" ry="4.2" fill={INK} />,
    triumph: (
      <>
        <path d="M47 72 Q60 90 73 72 Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M50.5 73.5 H69.5" stroke="#fff" strokeWidth="2.2" />
        <path d="M53 81.5 Q60 85 67 81.5" stroke="#ff8a8a" strokeWidth="3" fill="none" strokeLinecap="round" />
      </>
    ),
    // A gritted-teeth grimace.
    nervous: (
      <>
        <rect x="48.5" y="71.5" width="23" height="10" rx="4.5" fill={INK} />
        <rect x="50.5" y="73.3" width="19" height="6.4" rx="2.6" fill="#fff" />
        <path d="M50.5 76.5 H69.5 M55.2 73.3 V79.7 M60 73.3 V79.7 M64.8 73.3 V79.7" stroke={INK} strokeWidth="1" />
      </>
    ),
    sideeye: <path d="M50 77.5 L62 77.5 Q66.5 77 68.5 74.5" stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />,
    // A sharp intake of breath.
    gasp: <ellipse cx="60" cy="78" rx="4.4" ry="5.6" fill={INK} />,
    // "Yes!": a big open grin.
    fistpump: (
      <>
        <path d="M48 72 Q60 88 72 72 Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M51.5 73.5 H68.5" stroke="#fff" strokeWidth="2.2" />
      </>
    ),
    slump: <path d="M51 79.5 Q60 73.5 69 79.5" stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />,
  };

  return (
    <>
      <ellipse cx="37" cy="70" rx="5" ry="3" fill="#ff3d6e" opacity=".22" />
      <ellipse cx="83" cy="70" rx="5" ry="3" fill="#ff3d6e" opacity=".22" />
      {[48, 72].map(eye)}
      {brows[mood].map((d) => (
        <path key={d} d={d} stroke={INK} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      ))}
      {mouths[mood]}
      {(mood === 'shrug' || mood === 'panic' || mood === 'nervous') && (
        <path d="M96 40 Q101.5 49.5 96 53.5 Q90.5 49.5 96 40Z" fill="#7dd3fc" stroke="#0e7490" strokeWidth="1" />
      )}
      {(mood === 'panic' || mood === 'nervous') && <path d="M24 38 Q28.5 45.5 24 48.5 Q19.5 45.5 24 38Z" fill="#7dd3fc" stroke="#0e7490" strokeWidth="1" />}
    </>
  );
}
