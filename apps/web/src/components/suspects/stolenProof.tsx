// The Stolen Proof cast: a maths department the night before the big conference.

import { Blob, BodyGradient, Clothes, Glint, INK, Mitten, OUT, RED, RED_LO, WHITE, tone, url, type Suspect } from './kit';

const BRASS = '#c99a45';

// ---- The Professor: a cauliflower with wild white "hair", half-moon spectacles and a stick of chalk.
const CURD = tone('#fbf4e2', '#e9dcbc', '#bba77d');
const LEAF = tone('#9cb46a', '#6f8c43', '#465f24');
const TWEED = tone('#a08664', '#7d6446', '#54412b');

const professor: Suspect = {
  neutral: { eyes: 'open', brows: 'raised', mouth: 'smile', gaze: { x: -1.6, y: -2.2 } },
  head: { l: 14, r: 106, top: 10, y: 60 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('curd')} t={CURD} />
        <BodyGradient id={ids('face')} t={CURD} cx={0.4} cy={0.3} />
      </defs>
      <Clothes t={TWEED} id={ids('tweed')} />
      <g stroke={TWEED.lo} strokeWidth="1" opacity=".6">
        <path d="M14 110 L22 104 M20 118 L30 110 M96 104 L104 110 M90 112 L100 118" />
      </g>
      {/* wild floret hair */}
      <Blob
        d="M20 56 C8 50 10 34 22 32 C20 18 34 10 44 16 C48 6 64 4 70 12 C80 6 96 12 96 24 C108 26 112 42 102 50 C110 60 100 72 92 66 L28 66 C18 72 10 62 20 56Z"
        fill={url(ids, 'curd')}
      />
      <g fill="none" stroke={CURD.lo} strokeWidth="1.6" strokeLinecap="round" opacity=".85">
        <path d="M24 44 q4 -4 8 0 M40 26 q4 -4 8 0 M62 20 q4 -4 8 0 M84 30 q4 -4 8 0 M92 50 q4 -4 8 0 M18 56 q3 -3 6 0" />
      </g>
      {/* face */}
      <Blob d="M60 32 C80 32 88 48 88 64 C88 86 76 100 60 100 C44 100 32 86 32 64 C32 48 40 32 60 32Z" fill={url(ids, 'face')} />
      <Glint x={46} y={44} rx={6} ry={3} o={0.6} />
      {/* leafy collar */}
      <path d="M30 88 C24 98 30 108 42 106 C46 100 50 98 60 100 C70 98 74 100 78 106 C90 108 96 98 90 88 C84 98 74 98 60 96 C46 98 36 98 30 88Z" fill={LEAF.mid} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M36 98 Q42 102 48 100 M72 100 Q78 102 84 98" stroke={LEAF.hi} strokeWidth="1.4" fill="none" />
      {face({ x: 61, y: 62, spread: 11.5, r: 8.6, lid: CURD.mid, mouthY: 84, cheek: '#d08a7a' })}
      {/* half-moon spectacles, low on the nose */}
      <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
        <path d="M39 66 H59 Q59 76 49 76 Q39 76 39 66Z" />
        <path d="M63 66 H82 Q82 75 72.5 75 Q63 75 63 66Z" />
        <path d="M59 66 Q61 64 63 66" />
      </g>
      {/* bow tie */}
      <path d="M60 106 L48 100 L48 112Z M60 106 L72 100 L72 112Z" fill={RED} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <rect x="56.5" y="102.5" width="7" height="7" rx="2" fill={RED_LO} stroke={INK} strokeWidth="1.6" />
      {/* chalk */}
      <g transform="rotate(30 18 84)">
        <rect x="15" y="70" width="6" height="16" rx="1.6" fill={WHITE} stroke={INK} strokeWidth="1.8" />
      </g>
      <g fill="#efe9da" opacity=".9">
        <circle cx="27" cy="68" r="1.3" />
        <circle cx="31" cy="72" r="0.9" />
        <circle cx="24" cy="64" r="0.8" />
      </g>
      <Mitten x={16} y={94} t={CURD} rot={8} />
    </>
  ),
};

// ---- The PhD Student: a peanut in a lab coat with goggles shoved up. Frazzled, understands the proof.
const SHELL = tone('#e7cc9c', '#c9a46c', '#8f6c3c');
const COAT = tone('#f6f1e4', '#ddd4bf', '#ada38a');

const phd: Suspect = {
  neutral: { eyes: 'tired', brows: 'worried', mouth: 'flat', fx: ['bags'], gaze: { x: 1, y: 0.4 } },
  moods: {
    smug: { eyes: 'half', fx: ['bags'] },
    sweating: { eyes: 'open', fx: ['sweat', 'bags'] },
  },
  head: { l: 24, r: 96, top: 18, y: 62 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('shell')} t={SHELL} />
      </defs>
      {/* the two-lobed shell: head lobe, waist, body lobe */}
      <Blob d="M60 18 C82 18 95 34 95 56 C95 72 86 80 84 88 C82 96 92 104 92 124 L28 124 C28 104 38 96 36 88 C34 80 25 72 25 56 C25 34 38 18 60 18Z" fill={url(ids, 'shell')} />
      <g fill={SHELL.lo} opacity=".55">
        {[
          [36, 40],
          [46, 32],
          [80, 38],
          [88, 54],
          [32, 58],
          [74, 28],
          [86, 70],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />
        ))}
      </g>
      <Glint x={40} y={34} rx={7} ry={3.4} o={0.4} />
      {/* safety goggles shoved up */}
      <path d="M25.5 44 Q60 34 94.5 42" stroke={INK} strokeWidth="5" fill="none" />
      <path d="M25.5 44 Q60 34 94.5 42" stroke="#4f6a73" strokeWidth="2.4" fill="none" />
      <rect x="40" y="30" width="18" height="13" rx="5" fill="#a8c4c8" fillOpacity=".85" stroke={INK} strokeWidth="2.2" />
      <rect x="62" y="30" width="18" height="13" rx="5" fill="#a8c4c8" fillOpacity=".85" stroke={INK} strokeWidth="2.2" />
      <path d="M58 36 H62" stroke={INK} strokeWidth="2.2" />
      <path d="M43 34 L47 32 M65 34 L69 32" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity=".7" />
      {face({ x: 61, y: 60, spread: 11.5, r: 8.6, lid: SHELL.mid, mouthY: 80, cheek: '#c4704f' })}
      {/* lab coat */}
      <Clothes d="M6 124 C7 108 17 99 33 96 L50 124Z" t={COAT} id={ids('coatl')} />
      <Clothes d="M114 124 C113 108 103 99 87 96 L70 124Z" t={COAT} id={ids('coatr')} />
      <path d="M33 96 L42 108 L38 112 L50 124 M87 96 L78 108 L82 112 L70 124" fill="none" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <rect x="88" y="108" width="12" height="12" rx="1" fill={COAT.mid} stroke={INK} strokeWidth="1.6" />
      <path d="M91 100 V110 M95 102 V110" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M91 100 V110" stroke={RED} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M95 102 V110" stroke="#4f6a8a" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
};

// ---- The Visiting Rival: a cool cucumber in a dark suit, monocle and a thin villain moustache.
const CUKE = tone('#7fa060', '#4d6e35', '#2d4520');
const SUIT = tone('#4a4c55', '#33343b', '#202126');

const rival: Suspect = {
  neutral: { eyes: 'sly', brows: 'cocky', mouth: 'smirk', gaze: { x: 2.2, y: 0.4 } },
  moods: { smug: { eyes: 'half', brows: 'cocky', mouth: 'cheese' } },
  head: { l: 30, r: 90, top: 10, y: 58 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('cuke')} t={CUKE} />
      </defs>
      <Blob d="M60 10 C78 10 88 28 89 50 C90 74 88 96 84 112 L36 112 C32 96 30 74 31 50 C32 28 42 10 60 10Z" fill={url(ids, 'cuke')} />
      <g fill={CUKE.hi} stroke={INK} strokeWidth=".8">
        {[
          [42, 26],
          [76, 30],
          [36, 44],
          [84, 48],
          [80, 78],
          [38, 82],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" />
        ))}
      </g>
      <path d="M44 20 Q50 14 58 13" stroke={CUKE.hi} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {face({ x: 60, y: 56, spread: 11, r: 8.4, lid: CUKE.mid, mouthY: 80, cheek: null })}
      {/* thin curled moustache */}
      <path d="M61 73 C56 70 50 71 47 74 C45 76 42 76 41 73 M61 73 C66 70 72 71 75 74 C77 76 80 76 81 73" stroke={INK} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {/* monocle on the near eye */}
      <circle cx="71" cy="56" r="11.4" fill="#d9e8e4" fillOpacity=".18" stroke={BRASS} strokeWidth="2.6" />
      <circle cx="71" cy="56" r="12.8" fill="none" stroke={INK} strokeWidth="1.2" />
      <path d="M80 64 Q90 80 86 100" stroke={BRASS} strokeWidth="1.4" fill="none" />
      {/* dark suit, white shirt, red tie */}
      <Clothes d="M6 124 C7 108 17 99 33 96 L60 124Z" t={SUIT} id={ids('suitl')} />
      <Clothes d="M114 124 C113 108 103 99 87 96 L60 124Z" t={SUIT} id={ids('suitr')} />
      <path d="M38 96 L60 124 L82 96 Q60 104 38 96Z" fill={WHITE} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M56 102 L64 102 L62 107 L66 124 L54 124 L58 107Z" fill={RED} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M33 96 L46 110 L42 113 L56 124 M87 96 L74 110 L78 113 L64 124" fill="none" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M96 106 l6 -2 l1 4 l-6 2z" fill={WHITE} stroke={INK} strokeWidth="1.2" />
    </>
  ),
};

// ---- The Head of Department: a big pumpkin in an academic gown and bow tie. Pompous.
const PUMPKIN = tone('#e8a361', '#c4742f', '#86461a');
const GOWN = tone('#45413e', '#2e2b29', '#1c1a18');

const head: Suspect = {
  neutral: { eyes: 'shut', brows: 'raised', mouth: 'smirk' },
  moods: { smug: { eyes: 'shut', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 14, r: 106, top: 18, y: 64 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('pump')} t={PUMPKIN} />
      </defs>
      <Blob d="M60 28 C68 22 82 20 94 28 C106 36 108 54 106 70 C104 90 92 102 76 104 C70 106 50 106 44 104 C28 102 16 90 14 70 C12 54 14 36 26 28 C38 20 52 22 60 28Z" fill={url(ids, 'pump')} />
      <g fill="none" stroke={PUMPKIN.lo} strokeWidth="1.8" strokeLinecap="round" opacity=".7">
        <path d="M38 26 C26 44 26 80 38 102 M82 26 C94 44 94 80 82 102" />
      </g>
      <Glint x={30} y={42} rx={8} ry={4} o={0.35} />
      <path d="M56 28 C55 20 56 15 60 11 L66 13 C63 18 63 23 64 28Z" fill="#7b6a3a" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      {face({ x: 61, y: 62, spread: 13, r: 8.8, lid: PUMPKIN.mid, mouthY: 84, mouthW: 16, cheek: '#a8442a' })}
      {/* academic gown with velvet panels */}
      <Clothes d="M2 124 C3 110 14 101 30 99 C44 104 76 104 90 99 C106 101 117 110 118 124 Z" t={GOWN} id={ids('gown')} />
      <path d="M38 101 L44 124 L52 124 L48 103Z M82 101 L76 124 L68 124 L72 103Z" fill={RED} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M48 103 L60 120 L72 103 Q60 107 48 103Z" fill={WHITE} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      {/* bow tie */}
      <path d="M60 108 L49 102 L49 114Z M60 108 L71 102 L71 114Z" fill="#c99a3a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <rect x="57" y="104.5" width="6" height="7" rx="2" fill="#8a6420" stroke={INK} strokeWidth="1.4" />
    </>
  ),
};

// ---- The Librarian: a mushroom with a spotted cap bun, cat-eye glasses on a chain. Shh.
const CAP = tone('#c25a4a', RED, RED_LO);
const STEM = tone('#f6edd8', '#e2d3b2', '#b19e78');
const CARDI = tone('#7f9a92', '#5c766f', '#3f544f');

const librarian: Suspect = {
  neutral: { eyes: 'half', brows: 'stern', mouth: 'shh', gaze: { x: 0.5, y: 0.6 } },
  moods: { smug: { mouth: 'smirk', brows: 'cocky', eyes: 'sly' } },
  head: { l: 26, r: 94, top: 8, y: 66 },
  draw: ({ ids, mood, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('stem')} t={STEM} />
        <BodyGradient id={ids('cap')} t={CAP} cx={0.34} cy={0.2} />
      </defs>
      <Clothes t={CARDI} id={ids('cardi')} />
      <path d="M60 101 V124" stroke={INK} strokeWidth="2" />
      <circle cx="64" cy="108" r="1.8" fill="#d3cab3" stroke={INK} strokeWidth="1" />
      <circle cx="64" cy="117" r="1.8" fill="#d3cab3" stroke={INK} strokeWidth="1" />
      <Blob d="M60 38 C80 38 88 52 88 70 C88 90 76 104 60 104 C44 104 32 90 32 70 C32 52 40 38 60 38Z" fill={url(ids, 'stem')} />
      {/* the cap, worn like a tight bun */}
      <Blob d="M18 46 C16 26 36 8 60 8 C84 8 104 26 102 46 C102 52 94 52 86 48 C76 44 44 44 34 48 C26 52 18 52 18 46Z" fill={url(ids, 'cap')} />
      <g fill={STEM.hi} stroke={INK} strokeWidth="1.4">
        <ellipse cx="44" cy="24" rx="5" ry="3.6" />
        <ellipse cx="70" cy="18" rx="4" ry="3" />
        <ellipse cx="86" cy="34" rx="4.4" ry="3.2" />
        <ellipse cx="30" cy="40" rx="3" ry="2.4" />
        <ellipse cx="58" cy="34" rx="3.4" ry="2.6" />
      </g>
      <Glint x={34} y={24} rx={7} ry={3} o={0.3} />
      {face({ x: 61, y: 66, spread: 11, r: 8.4, lid: STEM.mid, mouthY: 87, cheek: '#d08a7a' })}
      {/* cat-eye glasses with a chain */}
      <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinejoin="round">
        <path d="M37 60 Q38 56 50 57 Q58 58 59 62 Q58 74 49 75 Q40 75 38 66 Q36 64 37 60Z" />
        <path d="M84 59 Q83 56 72 57 Q64 58 63 62 Q64 74 72.5 74.5 Q81 74 83 66 Q85 63 84 59Z" />
        <path d="M59 62 Q61 60 63 62" />
      </g>
      <path d="M38 66 Q30 84 36 100 M83 66 Q90 84 84 100" stroke={BRASS} strokeWidth="1.2" fill="none" strokeDasharray="1.6 1.2" />
      {/* the shush finger */}
      {mood === 'neutral' && (
        <g>
          <Mitten x={63} y={104} t={STEM} thumbLeft />
          <rect x="59.6" y="79" width="6" height="19" rx="3" fill={STEM.mid} stroke={INK} strokeWidth="2" />
          <path d="M61.2 82 V88" stroke="#fff" strokeWidth="1.2" opacity=".5" strokeLinecap="round" />
        </g>
      )}
    </>
  ),
};

// ---- The Undergrad: an ear of corn with husk "hair", a backwards cap and backpack straps. Clueless.
const CORN = tone('#f2d77a', '#d9b245', '#9c7a22');
const HUSK = tone('#bccd85', '#8ea456', '#5d7330');
const TEE = tone('#b4a4c4', '#8d7aa3', '#64547a');

const undergrad: Suspect = {
  neutral: { eyes: 'open', brows: 'raised', mouth: 'o', gaze: { x: -1.4, y: -2 } },
  head: { l: 24, r: 96, top: 10, y: 62 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('corn')} t={CORN} />
      </defs>
      <Clothes t={TEE} id={ids('tee')} />
      <Blob d="M60 16 C78 16 88 34 89 56 C90 78 86 96 80 108 L40 108 C34 96 30 78 31 56 C32 34 42 16 60 16Z" fill={url(ids, 'corn')} />
      {/* kernels */}
      <g fill="none" stroke={CORN.lo} strokeWidth="1.2" opacity=".7">
        <path d="M40 40 H80 M36 48 H84 M34 88 H86 M36 96 H84" />
        <path d="M48 26 V52 M60 18 V52 M72 26 V52 M44 86 V104 M54 86 V106 M66 86 V106 M76 86 V104" />
      </g>
      <Glint x={46} y={30} rx={6} ry={3} o={0.45} />
      {/* husks draping like hair */}
      <Blob d="M44 30 C30 36 22 60 24 96 C30 92 34 80 34 66 C34 52 38 40 44 30Z" fill={HUSK.mid} />
      <Blob d="M76 30 C90 36 98 60 96 96 C90 92 86 80 86 66 C86 52 82 40 76 30Z" fill={HUSK.lo} />
      {/* backwards cap */}
      <path d="M34 30 C34 14 46 8 60 8 C74 8 86 14 86 30 Z" fill="#5d7f9a" stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
      <path d="M36 28 Q24 26 18 32 Q26 36 38 33Z" fill="#46637a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <rect x="52" y="26" width="16" height="5" rx="1.6" fill="none" stroke="#2f4253" strokeWidth="1.6" />
      <circle cx="60" cy="8.5" r="2" fill="#46637a" stroke={INK} strokeWidth="1.4" />
      <path d="M44 16 Q50 12 56 11" stroke="#8aa7bd" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {face({ x: 61, y: 60, spread: 11, r: 8.8, lid: CORN.mid, mouthY: 80, cheek: '#d0774f' })}
      {/* backpack straps */}
      <path d="M28 98 Q32 108 30 124 L38 124 Q40 108 36 98Z M92 98 Q88 108 90 124 L82 124 Q80 108 84 98Z" fill="#3e3a37" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <rect x="29" y="110" width="10" height="4" rx="1" fill="#8a8580" stroke={INK} strokeWidth="1.2" />
      <rect x="81" y="110" width="10" height="4" rx="1" fill="#8a8580" stroke={INK} strokeWidth="1.2" />
    </>
  ),
};

// ---- The Olympiad Kid: a small grape in a school blazer, enormous round glasses, a pencil behind the
// "ear" and a gold medal on a ribbon. Precocious. Has already spotted the error in your working.
const GRAPE = tone('#a68ab5', '#76598a', '#4b3560');
const BLAZER = tone('#6d7f9c', '#4b5c7a', '#313e55');
const GOLD = tone('#ecc56a', '#c99a45', '#8a6420');

const olympiad_kid: Suspect = {
  neutral: { eyes: 'open', brows: 'cocky', mouth: 'half', gaze: { x: 1.8, y: -0.6 } },
  moods: {
    smug: { eyes: 'shut', brows: 'raised', mouth: 'smirk' },
    sweating: { eyes: 'wide', brows: 'worried', mouth: 'flat', fx: ['sweat'], gaze: { x: -2.2, y: 0.8 } },
    caught: { mouth: 'o' },
  },
  head: { l: 22, r: 98, top: 14, y: 60 },
  draw: ({ ids, mood, face }) => {
    const ly = 60;
    const medalUp = mood === 'celebrating';
    return (
      <>
        <defs>
          <BodyGradient id={ids('grape')} t={GRAPE} />
          <BodyGradient id={ids('gold')} t={GOLD} cx={0.35} cy={0.3} />
        </defs>
        {/* school blazer over a white shirt */}
        <Clothes d="M12 124 C13 110 22 102 36 99 C46 104 74 104 84 99 C98 102 107 110 108 124 Z" t={BLAZER} id={ids('blazer')} />
        <path d="M40 100 L60 124 L80 100 Q60 108 40 100Z" fill={WHITE} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M36 99 L48 112 L44 115 L58 124 M84 99 L72 112 L76 115 L62 124" fill="none" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        {/* crest on the breast pocket */}
        <path d="M86 108 H98 V114 Q98 119 92 121 Q86 119 86 114Z" fill={GOLD.mid} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M87.8 116.5 L92 112 L96.2 116.5" stroke={BLAZER.lo} strokeWidth="1.6" fill="none" strokeLinejoin="round" />
        {/* stem and tendril */}
        <path d="M60 22 C59 16 60 11 64 7" stroke={INK} strokeWidth="6" strokeLinecap="round" fill="none" />
        <path d="M60 22 C59 16 60 11 64 7" stroke="#7a8a45" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M62 12 C68 10 72 14 70 18 C68 21 64 19 66 16" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        {/* pencil tucked behind the far "ear", poking out both sides */}
        <g transform="rotate(62 92 46)">
          <rect x="91" y="24" width="6" height="30" rx="1" fill="#d9b245" stroke={INK} strokeWidth="2" />
          <rect x="91" y="20" width="6" height="5" rx="1.6" fill="#c98a8a" stroke={INK} strokeWidth="1.6" />
          <path d="M91 54 L94 61 L97 54Z" fill="#e6d3b0" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M93.2 59 L94 61 L94.8 59Z" fill={INK} />
          <path d="M93 27 V50" stroke="#fff" strokeWidth="1.2" opacity=".4" />
        </g>
        {/* the grape: a tall, slightly lopsided oval */}
        <Blob d="M60 20 C82 19 96 38 96 62 C96 86 82 102 60 102 C38 102 24 86 24 62 C24 38 38 21 60 20Z" fill={url(ids, 'grape')} />
        <Glint x={40} y={36} rx={8} ry={4} o={0.42} />
        <path d="M30 70 Q31 82 38 90" stroke={GRAPE.hi} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".5" />
        {face({ x: 61, y: ly, spread: 13, r: 8.4, lid: GRAPE.mid, mouthY: 84, mouthW: 13, cheek: '#c26a8a' })}
        {/* enormous round glasses */}
        <g fill="none" stroke={INK}>
          <circle cx={48} cy={ly} r="13" strokeWidth="3" />
          <circle cx={74} cy={ly} r="12.4" strokeWidth="3" />
          <path d="M35 58 L25 54" strokeWidth="2.6" strokeLinecap="round" />
        </g>
        <path d="M39 52 Q42 48.5 47 48" stroke="#fff" strokeWidth="1.8" fill="none" opacity=".6" strokeLinecap="round" />
        <path d="M66 52 Q68.5 49.5 72 49" stroke="#fff" strokeWidth="1.5" fill="none" opacity=".5" strokeLinecap="round" />
        {/* the gold medal on its ribbon */}
        {medalUp ? (
          <g>
            <path d="M44 101 Q30 96 24 80 M54 104 Q36 100 30 82" stroke={INK} strokeWidth="5.4" fill="none" strokeLinecap="round" />
            <path d="M44 101 Q30 96 24 80 M54 104 Q36 100 30 82" stroke={RED} strokeWidth="3" fill="none" strokeLinecap="round" />
            <circle cx="24" cy="74" r="9" fill={url(ids, 'gold')} stroke={INK} strokeWidth="2.2" />
            <circle cx="24" cy="74" r="5.6" fill="none" stroke={GOLD.lo} strokeWidth="1.2" />
            <circle cx="21" cy="71" r="1.6" fill="#fff" opacity=".6" />
            <Mitten x={20} y={92} t={GRAPE} rot={-6} />
          </g>
        ) : (
          <g>
            <path d="M44 100 L56 116 M76 100 L64 116" stroke={INK} strokeWidth="5.6" strokeLinecap="round" />
            <path d="M44 100 L56 116 M76 100 L64 116" stroke={RED} strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="60" cy="118" r="8" fill={url(ids, 'gold')} stroke={INK} strokeWidth="2.2" />
            <circle cx="60" cy="118" r="5" fill="none" stroke={GOLD.lo} strokeWidth="1.2" />
            <circle cx="57.4" cy="115.4" r="1.5" fill="#fff" opacity=".6" />
          </g>
        )}
        {/* smug: one finger pushing the glasses up */}
        {mood === 'smug' && <Mitten x={34} y={76} t={GRAPE} rot={20} />}
      </>
    );
  },
};

export const STOLEN_PROOF_CAST: Record<string, Suspect> = { professor, phd, rival, head, librarian, undergrad, olympiad_kid };
