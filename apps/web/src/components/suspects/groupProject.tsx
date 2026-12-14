// The Group Project cast: one group, one shared Drive, one presentation that's no longer there.

import { Blob, BodyGradient, Clothes, Glint, INK, Mitten, OUT, RED, RED_LO, WHITE, tone, url, type Suspect } from './kit';

const TICK = '#4f7fa3';

// ---- The Overachiever: a lime with a neat side parting leaf, a sweater vest and a fat tabbed binder.
const LIME = tone('#c4d77e', '#8fae45', '#5a7a26');
const VEST = tone('#a7b9c9', '#7c90a3', '#566878');

const overachiever: Suspect = {
  neutral: { eyes: 'open', brows: 'raised', mouth: 'smile', gaze: { x: 1.2, y: -0.6 } },
  moods: { smug: { eyes: 'half', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 20, r: 100, top: 16, y: 60 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('lime')} t={LIME} />
      </defs>
      {/* the lime: an oval with a nub at each end */}
      <Blob d="M60 18 C64 14 70 15 72 20 C90 24 100 40 100 60 C100 82 88 98 70 102 C66 106 54 106 50 102 C32 98 20 82 20 60 C20 40 30 24 48 20 C50 15 56 14 60 18Z" fill={url(ids, 'lime')} />
      <g fill={LIME.lo} opacity=".55">
        <circle cx="34" cy="44" r="1.2" />
        <circle cx="86" cy="40" r="1.2" />
        <circle cx="90" cy="70" r="1.2" />
        <circle cx="30" cy="74" r="1.1" />
      </g>
      <Glint x={38} y={34} rx={8} ry={3.6} o={0.4} />
      {/* a neat little leaf, combed to one side */}
      <path d="M62 18 C66 8 78 4 88 8 C82 16 72 20 62 18Z" fill="#5d8a3a" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M64 16 Q74 10 84 9" stroke="#9cc06a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      {face({ x: 60, y: 58, spread: 11.5, r: 8.6, lid: LIME.mid, mouthY: 79, cheek: '#c7795a' })}
      {/* shirt collar under a sweater vest */}
      <Clothes t={VEST} id={ids('vest')} />
      <path d="M40 98 L60 116 L80 98" fill="none" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M40 98 L50 96 L56 106Z M80 98 L70 96 L64 106Z" fill={WHITE} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <g stroke={VEST.lo} strokeWidth="1.2" opacity=".7">
        <path d="M20 108 L28 114 L20 120 M100 108 L92 114 L100 120" fill="none" />
      </g>
      {/* the binder, colour-coded tabs sticking out */}
      <g transform="rotate(-8 30 104)">
        <rect x="12" y="84" width="34" height="40" rx="3" fill="#3f5f7a" stroke={INK} strokeWidth={OUT} />
        <path d="M17 84 V124" stroke="#2b4255" strokeWidth="3" />
        <rect x="46" y="88" width="6" height="6" rx="1" fill={RED} stroke={INK} strokeWidth="1.4" />
        <rect x="46" y="96" width="6" height="6" rx="1" fill="#d9a441" stroke={INK} strokeWidth="1.4" />
        <rect x="46" y="104" width="6" height="6" rx="1" fill="#6f9a5a" stroke={INK} strokeWidth="1.4" />
        <rect x="46" y="112" width="6" height="6" rx="1" fill="#b4a4c4" stroke={INK} strokeWidth="1.4" />
        <rect x="24" y="92" width="16" height="9" rx="1" fill="#efe6d0" stroke={INK} strokeWidth="1.2" />
        <path d="M27 95 H37 M27 98 H34" stroke="#8a7d68" strokeWidth=".9" />
      </g>
      <Mitten x={30} y={114} t={LIME} rot={-8} />
    </>
  ),
};

// ---- The Backbencher: a fuzzy kiwi in a hoodie, hood up, with huge over-ear headphones. Not listening.
const KIWI = tone('#b08a62', '#86633f', '#5a3f25');
const HOODIE = tone('#8a8f80', '#686d5f', '#474b40');

const backbencher: Suspect = {
  neutral: { eyes: 'half', brows: 'flat', mouth: 'half', gaze: { x: 2.4, y: 1 } },
  moods: { smug: { eyes: 'half', brows: 'cocky', mouth: 'smirk' }, sweating: { eyes: 'open' } },
  head: { l: 22, r: 98, top: 18, y: 64 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('kiwi')} t={KIWI} />
        <BodyGradient id={ids('hood')} t={HOODIE} cx={0.4} cy={0.2} />
      </defs>
      {/* the hood, up */}
      <Blob d="M60 14 C88 14 104 34 104 62 C104 84 98 98 92 110 L28 110 C22 98 16 84 16 62 C16 34 32 14 60 14Z" fill={url(ids, 'hood')} />
      {/* the kiwi's face in the hood opening */}
      <Blob d="M60 28 C80 28 92 44 92 64 C92 86 78 100 60 100 C42 100 28 86 28 64 C28 44 40 28 60 28Z" fill={url(ids, 'kiwi')} w={2.2} />
      <g stroke={KIWI.lo} strokeWidth="1" strokeLinecap="round" opacity=".7">
        <path d="M36 44 l-2 -3 M44 36 l-1 -3 M76 36 l1 -3 M84 44 l2 -3 M32 80 l-3 1 M88 80 l3 1 M40 92 l-2 2 M80 92 l2 2" />
      </g>
      <Glint x={42} y={40} rx={6} ry={3} o={0.3} />
      {face({ x: 61, y: 62, spread: 11.5, r: 8.6, lid: KIWI.mid, mouthY: 84, cheek: '#b8644a' })}
      <Clothes t={HOODIE} id={ids('body')} />
      {/* hoodie strings */}
      <path d="M50 100 Q48 110 50 118 M70 100 Q72 110 70 118" stroke={WHITE} strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="119" r="1.8" fill={WHITE} stroke={INK} strokeWidth="1" />
      <circle cx="70" cy="119" r="1.8" fill={WHITE} stroke={INK} strokeWidth="1" />
      {/* the headphones, over the hood */}
      <path d="M18 62 C16 26 40 8 60 8 C80 8 104 26 102 62" stroke={INK} strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M18 62 C16 26 40 8 60 8 C80 8 104 26 102 62" stroke="#3d3a38" strokeWidth="4.6" fill="none" strokeLinecap="round" />
      <path d="M30 30 Q42 16 56 13" stroke="#8a8580" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <rect x="8" y="52" width="16" height="28" rx="7" fill="#3d3a38" stroke={INK} strokeWidth={OUT} />
      <rect x="96" y="52" width="16" height="28" rx="7" fill="#3d3a38" stroke={INK} strokeWidth={OUT} />
      <rect x="12" y="58" width="6" height="16" rx="3" fill={RED} stroke={INK} strokeWidth="1.2" />
      <rect x="102" y="58" width="6" height="16" rx="3" fill={RED} stroke={INK} strokeWidth="1.2" />
    </>
  ),
};

// ---- The One Who Never Replies: a pale garlic bulb, hands in pockets, a "seen" bubble with two ticks.
const GARLIC = tone('#fbf3e4', '#e8dcc6', '#b9a888');
const PUFFER = tone('#8f7ba3', '#6c5a80', '#4a3c5a');

const ghoster: Suspect = {
  neutral: { eyes: 'side', brows: 'unimpressed', mouth: 'flat' },
  moods: { smug: { eyes: 'sly', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 22, r: 92, top: 14, y: 62 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('bulb')} t={GARLIC} />
      </defs>
      {/* the bulb: cloves bulging, a wispy tip on top */}
      <Blob d="M58 20 C52 26 30 34 24 56 C18 80 30 100 52 104 C56 106 64 106 68 104 C90 100 100 80 94 56 C88 34 66 26 60 20 C59 19 59 19 58 20Z" fill={url(ids, 'bulb')} />
      <g fill="none" stroke={GARLIC.lo} strokeWidth="1.6" strokeLinecap="round" opacity=".8">
        <path d="M46 30 C34 48 34 82 46 100 M72 30 C84 48 84 82 72 100" />
      </g>
      <path d="M59 20 C58 14 60 9 64 6 M59 20 C56 14 52 12 48 12" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M59 20 C58 14 60 9 64 6 M59 20 C56 14 52 12 48 12" stroke="#d8cbb0" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <Glint x={38} y={46} rx={6} ry={3} o={0.5} />
      {face({ x: 58, y: 62, spread: 11, r: 8.4, lid: GARLIC.mid, mouthY: 84, cheek: '#d08a7a' })}
      {/* puffer jacket, zipped up */}
      <Clothes t={PUFFER} id={ids('puffer')} />
      <path d="M14 110 Q60 104 106 110 M8 120 Q60 114 112 120" stroke={PUFFER.lo} strokeWidth="1.6" fill="none" />
      <path d="M60 100 V124" stroke={INK} strokeWidth="2" />
      <rect x="57.5" y="104" width="5" height="7" rx="1" fill="#c9ccc8" stroke={INK} strokeWidth="1.2" />
      {/* the "seen" bubble: two ticks, no reply */}
      <g transform="rotate(6 98 26)">
        <path d="M84 14 H112 Q116 14 116 18 V32 Q116 36 112 36 H94 L88 42 L89 36 H84 Q80 36 80 32 V18 Q80 14 84 14Z" fill={WHITE} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M87 25 L91 29 L98 21 M94 28 L95 29 L102 21" stroke={TICK} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M105 25 H111" stroke="#b9ad93" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </>
  ),
};

// ---- The Class Rep: a tomato with a sash across its chest and a megaphone. Making announcements.
const TOMATO = tone('#e58a63', '#c75a37', '#8a3520');
const SHIRT = tone('#e9e2cf', '#cfc6af', '#a39a82');

const class_rep: Suspect = {
  neutral: { eyes: 'open', brows: 'stern', mouth: 'o', gaze: { x: -1.6, y: 0 } },
  moods: { smug: { eyes: 'half', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 26, r: 104, top: 20, y: 62 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('tom')} t={TOMATO} />
      </defs>
      <Clothes t={SHIRT} id={ids('shirt')} />
      <Blob d="M64 24 C88 24 104 40 104 62 C104 84 90 100 66 100 C42 100 26 86 26 62 C26 40 40 24 64 24Z" fill={url(ids, 'tom')} />
      <path d="M44 32 C38 44 38 74 46 92 M84 32 C90 44 90 74 82 92" stroke={TOMATO.lo} strokeWidth="1.4" fill="none" opacity=".5" />
      <Glint x={44} y={38} rx={8} ry={3.6} o={0.4} />
      {/* the calyx, a starry green cap */}
      <path d="M64 28 L54 20 L62 22 L60 12 L66 21 L74 14 L71 23 L80 22 L70 28 Q64 31 64 28Z" fill="#6f8f3a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {face({ x: 66, y: 60, spread: 11.5, r: 8.6, lid: TOMATO.mid, mouthY: 81, cheek: '#8a3520' })}
      {/* the sash */}
      <path d="M30 98 L44 96 L96 124 L78 124Z" fill="#d9a441" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="62" cy="111" r="4" fill={RED} stroke={INK} strokeWidth="1.6" />
      <circle cx="62" cy="111" r="1.6" fill="#d9a441" />
      {/* the megaphone */}
      <g transform="rotate(-18 22 66)">
        <path d="M18 58 L2 48 L2 84 L18 74Z" fill={WHITE} stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
        <rect x="18" y="58" width="12" height="16" rx="2" fill={RED} stroke={INK} strokeWidth="2.2" />
        <path d="M5 54 V78" stroke="#b9ad93" strokeWidth="1.6" />
        <rect x="22" y="74" width="5" height="10" rx="1.4" fill="#3d3a38" stroke={INK} strokeWidth="1.6" />
      </g>
      <g stroke={INK} strokeWidth="2" strokeLinecap="round" opacity=".8">
        <path d="M4 32 l-4 -4 M10 26 l-1 -6" />
      </g>
      <Mitten x={28} y={86} t={TOMATO} rot={-10} />
    </>
  ),
};

// ---- The TA: a carrot, leafy tops for hair, a lanyard ID and an uncapped red marker. Grading you.
const CARROT = tone('#f0a868', '#d77d34', '#9a5118');
const LEAVES = tone('#9cb46a', '#6f8c43', '#465f24');
const POLO = tone('#6f8296', '#526476', '#384656');

const ta: Suspect = {
  neutral: { eyes: 'half', brows: 'unimpressed', mouth: 'flat', gaze: { x: 1.6, y: 1.4 } },
  moods: { smug: { eyes: 'half', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 28, r: 92, top: 22, y: 60 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('carrot')} t={CARROT} />
      </defs>
      {/* leafy tops */}
      <g fill={LEAVES.mid} stroke={INK} strokeWidth="2" strokeLinejoin="round">
        <path d="M58 26 C50 14 40 6 32 8 C38 16 46 24 56 28Z" />
        <path d="M60 26 C60 12 64 2 70 0 C72 10 68 20 62 28Z" />
        <path d="M62 27 C72 14 84 10 90 14 C84 22 74 28 64 29Z" fill={LEAVES.lo} />
      </g>
      <Clothes t={POLO} id={ids('polo')} />
      <path d="M44 97 L54 108 L60 100 L66 108 L76 97" fill={POLO.hi} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {/* the carrot: wide shoulders, tapering into the collar */}
      <Blob d="M60 24 C80 24 92 38 92 56 C92 74 82 90 72 100 C66 106 54 106 48 100 C38 90 28 74 28 56 C28 38 40 24 60 24Z" fill={url(ids, 'carrot')} />
      <g stroke={CARROT.lo} strokeWidth="1.6" strokeLinecap="round" opacity=".7">
        <path d="M32 46 h6 M86 52 h-5 M34 76 h5 M84 80 h-6" />
      </g>
      <Glint x={42} y={36} rx={7} ry={3.2} o={0.4} />
      {face({ x: 60, y: 58, spread: 11, r: 8.4, lid: CARROT.mid, mouthY: 79, cheek: '#a8442a' })}
      {/* lanyard and ID card */}
      <path d="M46 100 L56 116 M74 100 L64 116" stroke={RED} strokeWidth="2.6" />
      <rect x="51" y="113" width="18" height="12" rx="1.6" fill={WHITE} stroke={INK} strokeWidth="1.8" />
      <rect x="54" y="116" width="5" height="6" fill="#b9ad93" />
      <path d="M61 117 H66 M61 120 H65" stroke="#8a7d68" strokeWidth="1" />
      {/* the red marker, uncapped, mid-correction */}
      <g transform="rotate(28 96 92)">
        <rect x="92" y="72" width="9" height="28" rx="2" fill={RED} stroke={INK} strokeWidth="2.2" />
        <path d="M92 72 L96.5 62 L101 72Z" fill="#efe6d0" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M95 64.5 L96.5 61 L98 64.5Z" fill={RED_LO} />
        <path d="M94.5 76 V94" stroke="#fff" strokeWidth="1.2" opacity=".4" strokeLinecap="round" />
      </g>
      <Mitten x={98} y={100} t={CARROT} rot={10} thumbLeft />
    </>
  ),
};

// ---- The Group Chat Admin: a pineapple (the crown says it all) holding up a phone full of messages.
const PINE = tone('#ecc470', '#cc9a3c', '#8c631c');
const CROWN = tone('#8fb070', '#5f8a45', '#3b5a2a');
const TEE = tone('#d9a5a0', '#b97d77', '#8a5550');

const chat_admin: Suspect = {
  neutral: { eyes: 'open', brows: 'cocky', mouth: 'smirk', gaze: { x: 2.6, y: 1.8 } },
  head: { l: 28, r: 92, top: 18, y: 64 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('pine')} t={PINE} />
      </defs>
      {/* the crown of leaves */}
      <g fill={CROWN.mid} stroke={INK} strokeWidth="2" strokeLinejoin="round">
        <path d="M52 30 C42 20 36 10 38 2 C46 8 54 18 58 28Z" fill={CROWN.lo} />
        <path d="M68 30 C78 20 84 10 82 2 C74 8 66 18 62 28Z" fill={CROWN.lo} />
        <path d="M56 30 C52 18 54 6 60 0 C66 6 68 18 64 30Z" />
        <path d="M48 32 C36 28 28 22 26 14 C36 16 46 22 54 30Z" />
        <path d="M72 32 C84 28 92 22 94 14 C84 16 74 22 66 30Z" />
      </g>
      <Clothes t={TEE} id={ids('tee')} />
      <Blob d="M60 26 C80 26 92 42 92 64 C92 88 80 104 60 104 C40 104 28 88 28 64 C28 42 40 26 60 26Z" fill={url(ids, 'pine')} />
      {/* the criss-cross skin */}
      <g stroke={PINE.lo} strokeWidth="1.3" fill="none" opacity=".6">
        <path d="M34 40 L80 100 M44 30 L90 86 M30 58 L62 102 M86 40 L40 100 M76 30 L30 86 M90 58 L58 102" />
      </g>
      <Glint x={42} y={40} rx={7} ry={3.4} o={0.35} />
      {face({ x: 58, y: 62, spread: 11, r: 8.6, lid: PINE.mid, mouthY: 84, cheek: '#a8442a' })}
      {/* the phone, held up, chat bubbles on the screen */}
      <g transform="rotate(10 96 88)">
        <rect x="84" y="66" width="24" height="42" rx="4" fill="#2f2c2a" stroke={INK} strokeWidth={OUT} />
        <rect x="87" y="71" width="18" height="31" rx="1.5" fill="#e8dfc8" />
        <rect x="88.5" y="74" width="10" height="4" rx="2" fill="#b9ad93" />
        <rect x="93" y="80" width="10" height="4" rx="2" fill="#9cb46a" />
        <rect x="88.5" y="86" width="12" height="4" rx="2" fill="#b9ad93" />
        <rect x="91" y="92" width="12" height="4" rx="2" fill="#9cb46a" />
      </g>
      <Mitten x={92} y={106} t={PINE} rot={6} thumbLeft />
    </>
  ),
};

// ---- The Presenter (the Even deal's spare suspect): a banana in a blazer with a clicker and its red dot.
const BANANA = tone('#f3dc86', '#d9b74c', '#9c7d22');
const BLAZER = tone('#4f5560', '#363b44', '#22262c');

const presenter: Suspect = {
  neutral: { eyes: 'wide', brows: 'raised', mouth: 'cheese', gaze: { x: 0, y: 0 } },
  moods: { smug: { eyes: 'half', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 30, r: 90, top: 10, y: 60 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('ban')} t={BANANA} />
      </defs>
      {/* the banana, standing tall with a slight curve and a dark stem tip */}
      <Blob d="M64 16 C80 22 90 40 90 62 C90 84 84 98 78 108 L40 108 C34 96 30 82 30 62 C30 40 40 22 56 16Z" fill={url(ids, 'ban')} />
      <path d="M56 16 C56 10 58 6 62 4 L68 6 C66 9 64 12 64 16Z" fill="#6b5a2a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M46 24 C38 44 38 80 44 104 M78 30 C84 50 84 80 80 104" stroke={BANANA.lo} strokeWidth="1.4" fill="none" opacity=".6" />
      <g fill="#7b5a26" opacity=".55">
        <circle cx="82" cy="46" r="1.4" />
        <circle cx="36" cy="80" r="1.2" />
      </g>
      <Glint x={44} y={32} rx={6} ry={3} o={0.45} />
      {face({ x: 60, y: 58, spread: 11, r: 8.6, lid: BANANA.mid, mouthY: 80, cheek: '#c7795a' })}
      {/* blazer over a shirt and tie */}
      <Clothes d="M6 124 C7 108 17 99 33 96 L60 124Z" t={BLAZER} id={ids('bl')} />
      <Clothes d="M114 124 C113 108 103 99 87 96 L60 124Z" t={BLAZER} id={ids('br')} />
      <path d="M40 98 L60 124 L80 98 Q60 104 40 98Z" fill={WHITE} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M56 104 L64 104 L62 108 L65 124 L55 124 L58 108Z" fill="#4f6a8a" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      {/* the clicker and its laser dot */}
      <path d="M22 86 L6 60" stroke={RED} strokeWidth="1.6" opacity=".8" strokeDasharray="3 2" />
      <circle cx="5" cy="58" r="3" fill={RED} stroke={RED_LO} strokeWidth="1" />
      <g transform="rotate(-30 24 92)">
        <rect x="18" y="82" width="12" height="22" rx="5" fill="#3d3a38" stroke={INK} strokeWidth="2.2" />
        <circle cx="24" cy="89" r="2.4" fill={RED} stroke={INK} strokeWidth="1" />
        <rect x="21.5" y="94" width="5" height="3" rx="1" fill="#8a8580" />
      </g>
      <Mitten x={24} y={100} t={BANANA} rot={-14} />
    </>
  ),
};

/** The six suspects of a normal deal. */
export const GROUP_PROJECT_CAST: Record<string, Suspect> = { overachiever, backbencher, ghoster, class_rep, ta, chat_admin };

/** The spare suspect for the "Even deal" option (engine: groupProjectExtras.who). */
export const GROUP_PROJECT_EXTRA_CAST: Record<string, Suspect> = { presenter };
