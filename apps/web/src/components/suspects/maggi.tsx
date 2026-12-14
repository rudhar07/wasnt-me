// The Maggi cast: a hostel corridor, one missing packet of noodles.

import { Blob, BodyGradient, Clothes, Glint, INK, Mitten, OUT, RED, RED_LO, tone, url, type Suspect } from './kit';

const BRASS = '#c99a45';
const BRASS_LO = '#8a6420';

// ---- The Roommate: a couch potato in striped pyjamas, sleep mask pushed up. Drowsy, has the key.
const POTATO = tone('#e2c290', '#b8915e', '#7c5c36');
const PJ = tone('#e6e0cf', '#cfc6af', '#a39a82');

const roommate: Suspect = {
  neutral: { eyes: 'tired', brows: 'flat', mouth: 'half', gaze: { x: 1, y: 0.5 } },
  moods: { sweating: { eyes: 'open' }, smug: { eyes: 'tired', brows: 'cocky' } },
  head: { l: 23, r: 97, top: 22, y: 64 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('pot')} t={POTATO} />
      </defs>
      <Blob d="M58 22 C80 20 96 34 97 56 C98 80 93 98 85 112 L35 112 C27 98 22 82 23 62 C24 40 36 24 58 22Z" fill={url(ids, 'pot')} />
      <Glint x={42} y={34} rx={7} ry={3.4} o={0.35} />
      <g fill={POTATO.lo} opacity=".75">
        <circle cx="86" cy="50" r="1.6" />
        <circle cx="33" cy="78" r="1.4" />
        <circle cx="88" cy="82" r="1.2" />
        <circle cx="72" cy="30" r="1.1" />
      </g>
      {/* sleep mask pushed up on the forehead */}
      <path d="M24.5 43 Q60 33 96 41" stroke={INK} strokeWidth="5" fill="none" />
      <path d="M24.5 43 Q60 33 96 41" stroke="#5e6f8f" strokeWidth="2.4" fill="none" />
      <path d="M44 31 C52 28 58 32 60 36 C62 32 68 28 76 31 C82 34 80 44 72 45 C66 46 62 42 60 40 C58 42 54 46 48 45 C40 44 38 34 44 31Z" fill="#6c7da0" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M45 37 Q49 40 54 38 M66 38 Q71 40 75 37" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {face({ x: 61, y: 62, spread: 11.5, r: 8.9, lid: POTATO.mid, mouthY: 82 })}
      {/* striped pyjamas */}
      <Clothes t={PJ} id={ids('pj')} />
      <g stroke="#6c7da0" strokeWidth="3" opacity=".85">
        <path d="M18 106 L22 124 M30 99 L33 124 M88 99 L86 124 M100 104 L97 124" />
        <path d="M46 104 V124 M74 104 V124" />
      </g>
      <path d="M33 96 C44 101 76 101 87 96" stroke={RED} strokeWidth="3" fill="none" />
      <path d="M60 101 V124" stroke={INK} strokeWidth="2" />
      <circle cx="64" cy="108" r="1.6" fill={INK} />
      <circle cx="64" cy="117" r="1.6" fill={INK} />
      {/* the room key on a string */}
      <path d="M40 101 Q38 108 40 113" stroke={INK} strokeWidth="1.6" fill="none" />
      <circle cx="40" cy="115" r="3.2" fill="none" stroke={BRASS} strokeWidth="2.2" />
      <path d="M40 118 V123 H43" stroke={BRASS} strokeWidth="2.2" fill="none" />
    </>
  ),
};

// ---- The Warden: a hairy coconut in a peaked cap, ring of keys and whistle. Stern.
const COCO = tone('#9c7756', '#6d4d33', '#43301e');
const KHAKI = tone('#c7b88a', '#a39465', '#756842');
const CAP = tone('#5b6a7c', '#3d4a59', '#28323d');

const warden: Suspect = {
  neutral: { eyes: 'open', brows: 'stern', mouth: 'frown', gaze: { x: 1.2, y: 0.2 } },
  moods: { smug: { eyes: 'half', brows: 'stern', mouth: 'smirk' } },
  head: { l: 22, r: 98, top: 14, y: 66 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('coco')} t={COCO} />
        <BodyGradient id={ids('cap')} t={CAP} />
      </defs>
      <Blob d="M60 26 C85 26 98 44 98 66 C98 90 84 108 60 108 C36 108 22 90 22 66 C22 44 35 26 60 26Z" fill={url(ids, 'coco')} />
      <g stroke={COCO.hi} strokeWidth="1.4" strokeLinecap="round" opacity=".8">
        <path d="M28 56 l4 -2 M26 70 l5 0 M90 52 l-4 -1 M93 68 l-5 1 M32 86 l4 -2 M88 86 l-4 -2" />
      </g>
      <Glint x={40} y={46} rx={6} ry={3} o={0.3} />
      {face({ x: 61, y: 67, spread: 11.5, r: 8.6, lid: COCO.mid, mouthY: 92, cheek: null })}
      {/* bristly moustache */}
      <path d="M48 85 Q54 80 61 83 Q68 80 74 85 Q68 88 61 86 Q54 88 48 85Z" fill="#2f2015" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      {/* peaked cap */}
      <path d="M27 38 C25 22 42 13 60 13 C78 13 96 21 93 38 Z" fill={url(ids, 'cap')} stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
      <rect x="27" y="34" width="66" height="8" rx="2" fill="#2a2724" stroke={INK} strokeWidth="2" />
      <path d="M26 42 Q60 54 96 42 Q92 47 60 50 Q30 48 26 42Z" fill="#1f1c1a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M53 22 L60 18 L67 22 L67 29 L60 32 L53 29Z" fill={BRASS} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M36 24 Q44 17 54 16" stroke={CAP.hi} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {/* khaki uniform with epaulettes, whistle on a cord */}
      <Clothes d="M6 124 C7 110 17 103 33 101 C44 106 76 106 87 101 C103 103 113 110 114 124 Z" t={KHAKI} id={ids('khaki')} />
      <path d="M14 106 L32 102 L33 107 L16 111Z M106 106 L88 102 L87 107 L104 111Z" fill={KHAKI.lo} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M44 104 L52 113 L60 106 L68 113 L76 104" fill={KHAKI.hi} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M46 106 Q48 116 56 119" stroke={RED} strokeWidth="2" fill="none" />
      <rect x="54" y="116" width="11" height="6" rx="3" fill="#b9bdb6" stroke={INK} strokeWidth="1.6" />
      {/* the ring of keys */}
      <circle cx="97" cy="88" r="7" fill="none" stroke={INK} strokeWidth="4.4" />
      <circle cx="97" cy="88" r="7" fill="none" stroke={BRASS} strokeWidth="2" />
      {([
        [-30, 104, 94],
        [5, 98, 95],
        [40, 92, 94],
      ] as const).map(([a, x, y]) => (
        <g key={a} transform={`rotate(${a} ${x} ${y})`}>
          <rect x={x - 2.2} y={y} width="4.4" height="13" rx="1" fill={BRASS} stroke={INK} strokeWidth="1.4" />
          <path d={`M${x + 2.2} ${y + 8} h2.4 M${x + 2.2} ${y + 11} h1.6`} stroke={BRASS_LO} strokeWidth="1.6" />
        </g>
      ))}
      <Mitten x={97} y={78} t={COCO} />
    </>
  ),
};

// ---- The Gym Bro: a broccoli with a sweatband, tank top and protein shaker. Pumped, never up late.
const FLORET = tone('#8db463', '#5b8138', '#36531d');
const STALK = tone('#dbe3ac', '#b2c37b', '#7a8f48');
const TANK = tone('#9a9792', '#6d6a66', '#4a4845');

const gym_bro: Suspect = {
  neutral: { eyes: 'open', brows: 'flat', mouth: 'cheese', gaze: { x: 1.2, y: 0.4 } },
  head: { l: 18, r: 102, top: 8, y: 62 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('stalk')} t={STALK} />
        <BodyGradient id={ids('floret')} t={FLORET} cx={0.34} cy={0.24} />
      </defs>
      {/* big shoulders */}
      <Blob d="M6 124 C4 104 12 92 26 92 C36 92 40 102 40 112 L40 124Z" fill={url(ids, 'stalk')} />
      <Blob d="M114 124 C116 104 108 92 94 92 C84 92 80 102 80 112 L80 124Z" fill={url(ids, 'stalk')} />
      <Blob d="M38 36 L82 36 C88 58 92 80 94 112 L26 112 C28 80 32 58 38 36Z" fill={url(ids, 'stalk')} />
      {/* florets */}
      <Blob
        d="M22 40 C14 32 20 18 32 20 C34 10 48 6 56 12 C62 4 78 6 82 14 C94 12 104 22 98 34 C104 42 96 52 86 48 C80 54 70 52 66 48 C60 54 48 54 44 48 C36 54 24 50 22 40Z"
        fill={url(ids, 'floret')}
      />
      <g fill="none" stroke={FLORET.lo} strokeWidth="1.6" strokeLinecap="round" opacity=".8">
        <path d="M32 32 q4 -4 8 0 M50 24 q4 -4 8 0 M70 22 q4 -4 8 0 M84 34 q4 -4 8 0 M58 38 q4 -4 8 0" />
      </g>
      <path d="M30 26 Q36 18 46 18" stroke={FLORET.hi} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {/* sweatband */}
      <path d="M33 44 Q60 52 87 44 L88 52 Q60 60 32 52Z" fill={RED} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M36 50 Q60 57 84 50" stroke={RED_LO} strokeWidth="1.4" fill="none" />
      {face({ x: 61, y: 68, spread: 11, r: 8.4, lid: STALK.mid, mouthY: 88, mouthW: 16, cheek: '#c4704f' })}
      {/* stringer tank top */}
      <Clothes d="M32 124 L36 100 Q40 98 42 102 Q50 112 60 112 Q70 112 78 102 Q80 98 84 100 L88 124Z" t={TANK} id={ids('tank')} />
      <path d="M26 104 Q22 110 26 116" stroke={STALK.lo} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {/* protein shaker */}
      <g transform="rotate(-8 98 80)">
        <path d="M90 66 L106 66 L104 96 L92 96Z" fill="#e7dfcc" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M91.5 80 L104.6 80 L104 96 L92 96Z" fill="#a78a6a" opacity=".85" />
        <rect x="88.5" y="58" width="19" height="9" rx="2" fill="#3a3633" stroke={INK} strokeWidth="2" />
        <rect x="95" y="53" width="6" height="6" rx="1.4" fill="#3a3633" stroke={INK} strokeWidth="1.6" />
        <path d="M93 70 V92" stroke="#fff" strokeWidth="1.4" opacity=".5" />
      </g>
      <Mitten x={98} y={92} t={STALK} thumbLeft />
    </>
  ),
};

// ---- The Class Topper: a blueberry with thick square glasses and a stack of books. Brain food, up all night.
const BERRY = tone('#8797c2', '#55648f', '#323c62');
const VEST = tone('#8c9a6a', '#69774a', '#4a5530');

const topper: Suspect = {
  neutral: { eyes: 'open', brows: 'raised', mouth: 'smile', gaze: { x: 0.6, y: -0.4 } },
  moods: { smug: { eyes: 'half', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 22, r: 98, top: 20, y: 62 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('berry')} t={BERRY} />
      </defs>
      <Clothes t={tone('#ebe4d2', '#d3cab3', '#a8a088')} id={ids('shirt')} />
      <Blob d="M60 22 C84 22 98 40 98 64 C98 88 84 104 60 104 C36 104 22 88 22 64 C22 40 36 22 60 22Z" fill={url(ids, 'berry')} />
      <Glint x={40} y={38} rx={8} ry={4} o={0.4} />
      {/* the crown */}
      <path d="M48 26 L52 17 L56 23 L60 14 L64 23 L68 17 L72 26 Q60 31 48 26Z" fill="#3d4670" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {face({ x: 61, y: 60, spread: 12, r: 8.4, lid: BERRY.mid, mouthY: 81, cheek: '#c27a8a' })}
      {/* thick square glasses */}
      <g fill="none" stroke={INK} strokeWidth="3.4" strokeLinejoin="round">
        <rect x="37" y="49" width="23" height="21" rx="4" />
        <rect x="62.5" y="49.5" width="21" height="20" rx="4" />
        <path d="M60 57 H62.5 M37 56 L24 53" />
      </g>
      <path d="M41 53 L46 53" stroke="#fff" strokeWidth="1.6" opacity=".55" strokeLinecap="round" />
      {/* sweater vest */}
      <Clothes d="M16 124 C17 112 24 104 34 101 L52 118 L60 112 L68 118 L86 101 C96 104 103 112 104 124Z" t={VEST} id={ids('vest')} />
      <path d="M44 100 L52 108 L60 103 L68 108 L76 100" fill="#ebe4d2" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      {/* stack of books */}
      <g transform="rotate(-4 88 110)">
        <rect x="68" y="113" width="40" height="9" rx="1.6" fill="#6b7f9e" stroke={INK} strokeWidth="2" />
        <rect x="71" y="104.5" width="36" height="9" rx="1.6" fill={RED} stroke={INK} strokeWidth="2" />
        <rect x="69" y="96" width="38" height="9" rx="1.6" fill="#c99a3a" stroke={INK} strokeWidth="2" />
        <path d="M74 100.5 H100 M76 109 H100 M73 117.5 H102" stroke="#efe6d0" strokeWidth="1.4" opacity=".7" />
      </g>
      <Mitten x={68} y={104} t={BERRY} rot={-10} />
    </>
  ),
};

// ---- The Final-Year Senior: an onion in a tilted mortarboard and a faded batch hoodie. Layers. Unbothered.
const ONION = tone('#eac088', '#c48c4e', '#86572a');
const HOODIE = tone('#8a7a8f', '#665770', '#463a4f');

const senior: Suspect = {
  neutral: { eyes: 'half', brows: 'flat', mouth: 'half', gaze: { x: 1.4, y: 0.6 } },
  moods: { smug: { eyes: 'sly', brows: 'cocky' } },
  head: { l: 23, r: 97, top: 18, y: 66 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('onion')} t={ONION} />
      </defs>
      <Blob d="M60 12 C62 22 70 28 80 34 C94 42 98 56 97 70 C96 90 84 108 60 108 C36 108 24 90 23 70 C22 56 26 42 40 34 C50 28 58 22 60 12Z" fill={url(ids, 'onion')} />
      <g fill="none" stroke={ONION.lo} strokeWidth="1.5" strokeLinecap="round" opacity=".7">
        <path d="M60 20 C50 32 44 42 41 52 M60 20 C70 32 76 42 79 52 M30 84 Q40 98 52 102 M90 84 Q80 98 68 102" />
      </g>
      <Glint x={42} y={46} rx={6} ry={3} o={0.35} />
      {face({ x: 61, y: 66, spread: 11.5, r: 8.6, lid: ONION.mid, mouthY: 86, cheek: '#c4704f' })}
      {/* stubble */}
      <g fill={ONION.lo} opacity=".75">
        <circle cx="52" cy="93" r=".9" />
        <circle cx="57" cy="95" r=".9" />
        <circle cx="63" cy="95.5" r=".9" />
        <circle cx="69" cy="94" r=".9" />
        <circle cx="66" cy="91.5" r=".8" />
        <circle cx="55" cy="91" r=".8" />
      </g>
      {/* tilted mortarboard; the onion's tip pokes through */}
      <g transform="rotate(-10 60 36)">
        <path d="M40 36 Q60 44 80 36 L80 44 Q60 52 40 44Z" fill="#2c2a2a" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M60 22 L98 32 L60 42 L22 32Z" fill="#3a3633" stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
        <path d="M30 32 L60 25" stroke="#6b6560" strokeWidth="1.4" />
        <path d="M60 32 Q80 34 92 34 L93 52" stroke={RED} strokeWidth="2.2" fill="none" />
        <path d="M90 50 L96 50 L95 60 L91 60Z" fill={RED} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="60" cy="32" r="2" fill={RED} stroke={INK} strokeWidth="1.2" />
      </g>
      <path d="M57 14 Q60 4 64 1" stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M57 14 Q60 4 64 1" stroke="#9aa85a" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      {/* faded hoodie */}
      <Clothes t={HOODIE} id={ids('hoodie')} />
      <path d="M33 96 C44 104 76 104 87 96 Q80 110 60 110 Q40 110 33 96Z" fill={HOODIE.hi} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M52 107 L50 120 M68 107 L70 120" stroke="#d3cab3" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
};

// ---- The Hostel Cat: a grey tabby with a bell collar and a Maggi noodle hanging from its mouth.
const CAT = tone('#b4afa6', '#8b857c', '#5c5750');
const CAT_MUZZLE = '#ece4d4';

const cat: Suspect = {
  neutral: { eyes: 'sly', brows: 'none', mouth: 'w', gaze: { x: 2, y: 0 } },
  moods: {
    smug: { eyes: 'half', brows: 'none', mouth: 'w' },
    sweating: { brows: 'worried', mouth: 'w' },
    caught: { mouth: 'o' },
  },
  head: { l: 20, r: 100, top: 20, y: 60 },
  draw: ({ ids, mood, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('cat')} t={CAT} />
      </defs>
      <Clothes d="M16 124 C17 108 28 96 42 92 L78 92 C92 96 103 108 104 124 Z" t={CAT} id={ids('chest')} />
      <path d="M48 106 Q60 112 72 106 L70 124 L50 124Z" fill={CAT_MUZZLE} opacity=".85" />
      {/* head with pointed ears */}
      <Blob d="M26 52 L24 18 L48 32 Q60 28 72 32 L96 18 L94 52 C98 74 86 96 60 96 C34 96 22 74 26 52Z" fill={url(ids, 'cat')} />
      <path d="M29 26 L31 42 L42 34Z M91 26 L89 42 L78 34Z" fill="#c9a39a" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      {/* tabby stripes */}
      <g stroke={CAT.lo} strokeWidth="2.6" strokeLinecap="round">
        <path d="M54 33 L55 42 M60 32 V43 M66 33 L65 42" />
        <path d="M26 62 L33 63 M27 70 L33 69 M94 62 L87 63 M93 70 L87 69" />
      </g>
      <ellipse cx="61" cy="80" rx="13" ry="9" fill={CAT_MUZZLE} />
      {face({ x: 60, y: 60, spread: 12, r: 8.8, lid: CAT.mid, mouthY: 81, mouthX: 61, cheek: '#c98a8a' })}
      <path d="M57.5 73 L64.5 73 L61 77Z" fill="#b5676a" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      {/* whiskers */}
      <g stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity=".8">
        <path d="M46 78 L30 75 M46 81 L31 83 M76 78 L92 75 M76 81 L91 83" />
      </g>
      {/* the noodle */}
      {mood !== 'caught' && (
        <path d="M65 82 q2 4 0 7 q-2 3 0 6 q2 3 0 6" stroke={INK} strokeWidth="4.2" fill="none" strokeLinecap="round" />
      )}
      {mood !== 'caught' && <path d="M65 82 q2 4 0 7 q-2 3 0 6 q2 3 0 6" stroke="#e5c56b" strokeWidth="2.2" fill="none" strokeLinecap="round" />}
      {/* collar and bell */}
      <path d="M36 92 Q60 102 84 92 L84 97 Q60 107 36 97Z" fill={RED} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="60" cy="104" r="4.6" fill={BRASS} stroke={INK} strokeWidth="1.8" />
      <path d="M57 105 H63" stroke={BRASS_LO} strokeWidth="1.4" />
      <circle cx="58.4" cy="102.4" r="1.1" fill="#fff" opacity=".6" />
    </>
  ),
};

// ---- The Fresher: a small radish, straight off the bus, under a far-too-big backpack and clutching
// the bucket-and-mug from home. Eager, jumpy, innocent-looking. Has "borrowed" food before.
const RADISH = tone('#d98d9b', '#b25a6c', '#7a3343');
const ROOT = tone('#fbf4e6', '#ece0c8', '#c4b393');
const RAD_LEAF = tone('#a9c472', '#76973f', '#4a6622');
const TEE_NEW = tone('#e9d18f', '#cdb064', '#957a3a');
const PACK = tone('#7f8fa8', '#5a6a84', '#3c4a60');
const BUCKET = tone('#8fb6ae', '#5f8f86', '#3f655e');

const fresher: Suspect = {
  neutral: { eyes: 'wide', brows: 'raised', mouth: 'smile', gaze: { x: 0.6, y: -0.6 } },
  moods: {
    smug: { eyes: 'sly', brows: 'cocky', mouth: 'w', gaze: { x: -2.4, y: 0.8 } },
    sweating: { eyes: 'wide', brows: 'worried', mouth: 'wobble', fx: ['sweat', 'blush'], gaze: { x: -2.6, y: 0.2 } },
    caught: { brows: 'high', mouth: 'gasp', fx: ['shock', 'blush'] },
  },
  head: { l: 26, r: 94, top: 22, y: 66 },
  draw: ({ ids, mood, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('rad')} t={RADISH} />
        <BodyGradient id={ids('root')} t={ROOT} cx={0.4} cy={0.2} />
        <BodyGradient id={ids('pack')} t={PACK} />
      </defs>
      {/* the too-big backpack, towering behind the shoulders */}
      <Blob d="M17 124 L15 52 C15 32 34 22 60 22 C86 22 105 32 105 52 L103 124Z" fill={url(ids, 'pack')} />
      <path d="M22 50 Q24 36 38 30" stroke={PACK.hi} strokeWidth="2" fill="none" strokeLinecap="round" opacity=".8" />
      {/* the zip running round the top, with its pull tabs */}
      <path d="M21 62 C21 42 38 31 60 31 C82 31 99 42 99 62" stroke={INK} strokeWidth="4.2" fill="none" />
      <path d="M21 62 C21 42 38 31 60 31 C82 31 99 42 99 62" stroke="#b9b3a6" strokeWidth="1.8" fill="none" strokeDasharray="1.4 1.4" />
      <path d="M99 60 L101 70" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <rect x="98" y="69" width="6" height="7" rx="2" fill="#b9b3a6" stroke={INK} strokeWidth="1.6" transform="rotate(-10 101 73)" />
      <path d="M21 60 L19 70" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <rect x="15.5" y="69" width="6" height="7" rx="2" fill="#b9b3a6" stroke={INK} strokeWidth="1.6" transform="rotate(10 18.5 73)" />
      {/* side pocket */}
      <path d="M15.4 80 Q11 80 11 86 L11.6 104 Q12 110 17 110" fill={PACK.lo} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M104.6 80 Q109 80 109 86 L108.4 104 Q108 110 103 110" fill={PACK.lo} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {/* leafy top */}
      <path d="M60 30 C52 18 40 16 36 22 C42 30 52 32 60 30Z" fill={RAD_LEAF.hi} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M60 30 C62 16 72 8 80 12 C78 22 70 30 60 30Z" fill={RAD_LEAF.mid} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M60 31 C58 22 58 16 61 8" stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M60 31 C58 22 58 16 61 8" stroke={RAD_LEAF.mid} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      {/* the radish: pink on top, white at the bottom */}
      <Blob d="M60 30 C82 30 94 46 94 66 C94 88 80 104 60 104 C40 104 26 88 26 66 C26 46 38 30 60 30Z" fill={url(ids, 'rad')} />
      <path d="M27.5 78 C36 84 46 82 60 84 C74 82 84 84 92.5 78 C90 94 78 102.5 60 102.5 C42 102.5 30 94 27.5 78Z" fill={url(ids, 'root')} />
      <path d="M26 66 C26 88 40 104 60 104 C80 104 94 88 94 66" fill="none" stroke={INK} strokeWidth={OUT} />
      <Glint x={42} y={42} rx={7} ry={3.4} o={0.4} />
      {face({ x: 61, y: 64, spread: 11.5, r: 9, lid: RADISH.mid, mouthY: 84, mouthW: 12, cheek: '#a8364a' })}
      {/* brand-new tee, still creased from the packet */}
      <Clothes d="M20 124 C21 112 28 104 38 101 C46 106 74 106 82 101 C92 104 99 112 100 124 Z" t={TEE_NEW} id={ids('tee')} />
      <path d="M46 112 H74 M50 119 H70" stroke={TEE_NEW.lo} strokeWidth="1.2" opacity=".6" />
      {/* backpack straps, cinched tight */}
      <path d="M26 98 Q34 108 32 124 L41 124 Q42 108 36 98Z M94 98 Q86 108 88 124 L79 124 Q78 108 84 98Z" fill={PACK.mid} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <rect x="31" y="110" width="11" height="4" rx="1" fill="#b9b3a6" stroke={INK} strokeWidth="1.2" />
      <rect x="78" y="110" width="11" height="4" rx="1" fill="#b9b3a6" stroke={INK} strokeWidth="1.2" />
      {/* bucket and mug from home */}
      <g transform={mood === 'caught' ? 'rotate(-6 96 110)' : undefined}>
        <path d="M84 96 Q96 86 108 96" stroke={INK} strokeWidth="1.8" fill="none" />
        <path d="M83 98 L109 98 L106 124 L86 124Z" fill={BUCKET.mid} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M82 96 H110 V100.5 H82Z" fill={BUCKET.hi} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M88 103 L89.5 122" stroke="#fff" strokeWidth="1.6" opacity=".35" strokeLinecap="round" />
        <rect x="93" y="88" width="10" height="10" rx="1.6" fill={RED} stroke={INK} strokeWidth="1.8" />
        <path d="M103 90.5 Q107.5 90.5 107.5 93 Q107.5 95.5 103 95.5" stroke={INK} strokeWidth="1.8" fill="none" />
      </g>
      <Mitten x={86} y={106} t={RADISH} thumbLeft />
    </>
  ),
};

export const MAGGI_CAST: Record<string, Suspect> = { roommate, warden, gym_bro, topper, senior, cat, fresher };
