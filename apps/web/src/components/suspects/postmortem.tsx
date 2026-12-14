// The Postmortem cast: a startup's night before demo day.

import { Blob, BodyGradient, Clothes, Glint, INK, Mitten, OUT, RED, RED_LO, WHITE, tone, url, type Suspect } from './kit';

// ---- The Founder: an avocado in a quarter-zip vest with an oversized smartwatch. Visionary, slippery.
const AVO_SKIN = tone('#7f9a4e', '#56702f', '#34471c');
const AVO_FLESH = tone('#e6e2a0', '#c8c977', '#98a052');
const VEST = tone('#77828c', '#525d68', '#363f48');
const SHIRT = tone('#dfe3df', '#c3cbc8', '#98a19e');

const founder: Suspect = {
  neutral: { eyes: 'open', brows: 'cocky', mouth: 'smirk', gaze: { x: 2, y: 0.4 } },
  moods: { smug: { eyes: 'sly', mouth: 'smirk' } },
  head: { l: 24, r: 96, top: 18, y: 62 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('skin')} t={AVO_SKIN} />
        <BodyGradient id={ids('flesh')} t={AVO_FLESH} cx={0.4} cy={0.3} />
      </defs>
      <Blob d="M60 16 C74 16 82 28 85 42 C88 56 98 66 98 84 C98 104 84 122 60 122 C36 122 22 104 22 84 C22 66 32 56 35 42 C38 28 46 16 60 16Z" fill={url(ids, 'skin')} />
      <path d="M60 22.5 C71 22.5 77 33 79.5 45 C82 58 91.5 68 91.5 84 C91.5 100 80 114 60 114 C40 114 28.5 100 28.5 84 C28.5 68 38 58 40.5 45 C43 33 49 22.5 60 22.5Z" fill={url(ids, 'flesh')} stroke={AVO_SKIN.lo} strokeWidth="1.4" />
      <Glint x={48} y={34} rx={6} ry={3} />
      {face({ x: 61, y: 62, spread: 11, r: 8.8, lid: AVO_FLESH.mid, mouthY: 81, cheek: '#c4704f' })}
      {/* shirt then the quarter-zip vest */}
      <Clothes t={SHIRT} id={ids('shirt')} />
      <Clothes d="M18 124 C19 110 24 101 34 97 C44 102 76 102 86 97 C96 101 101 110 102 124 Z" t={VEST} id={ids('vest')} />
      <path d="M36 95 Q60 106 84 95 L86 101.5 Q60 113 34 101.5 Z" fill={VEST.hi} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M60 107 V124" stroke={INK} strokeWidth="2" />
      <path d="M60 108 V124" stroke="#c9ccc8" strokeWidth=".9" strokeDasharray="1.2 1.2" />
      <rect x="57.5" y="108" width="5" height="8" rx="1.6" fill="#c9ccc8" stroke={INK} strokeWidth="1.4" />
      <path d="M26 108 Q30 104 36 103" stroke={VEST.hi} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".7" />
      {/* raised arm with the oversized smartwatch */}
      <path d="M10 124 Q13 108 22 98" stroke={INK} strokeWidth="10.5" strokeLinecap="round" fill="none" />
      <path d="M10 124 Q13 108 22 98" stroke={SHIRT.mid} strokeWidth="7" strokeLinecap="round" fill="none" />
      <Mitten x={23} y={85} t={AVO_SKIN} rot={-8} />
      <g transform="rotate(-10 22 99)">
        <rect x="13" y="91.5" width="18" height="15" rx="4" fill="#2c2a2a" stroke={INK} strokeWidth="2.2" />
        <rect x="16" y="94.5" width="12" height="9" rx="2.2" fill="#6f9c8f" />
        <path d="M18 97.5 H22 M18 100.5 H25.5" stroke="#e8efe6" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    </>
  ),
};

// ---- The Intern: a small egg with a bean sprout, giant ID lanyard and sticky notes. Eager, terrified.
const EGG = tone('#ffe7a3', '#f0c862', '#bf8f2e');
const POLO = tone('#79a6d2', '#4f7fae', '#33598a');
const SPROUT = tone('#b5cf7a', '#7f9f45', '#4d6a24');

const intern: Suspect = {
  neutral: { eyes: 'wide', brows: 'raised', mouth: 'wobble', gaze: { x: 0, y: -0.5 } },
  moods: { sweating: { eyes: 'wide', fx: ['sweat', 'bags'] } },
  head: { l: 30, r: 90, top: 28, y: 68 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('egg')} t={EGG} />
      </defs>
      {/* the sprout */}
      <path d="M60 31 C59 24 58 19 60 12" stroke={INK} strokeWidth="5.4" strokeLinecap="round" fill="none" />
      <path d="M60 31 C59 24 58 19 60 12" stroke={SPROUT.mid} strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <path d="M60 13 C52 6 43 8 41 14 C48 18 55 17 60 13Z" fill={SPROUT.hi} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M60 13 C66 4 76 4 79 9 C73 15 66 16 60 13Z" fill={SPROUT.mid} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <Blob d="M60 28 C79 28 91 52 91 74 C91 98 78 118 60 118 C42 118 29 98 29 74 C29 52 41 28 60 28Z" fill={url(ids, 'egg')} />
      <Glint x={47} y={44} rx={7} ry={3.6} o={0.6} />
      {face({ x: 61, y: 68, spread: 11, r: 8.8, lid: EGG.mid, mouthY: 87, mouthW: 12 })}
      <Clothes d="M10 124 C11 112 19 104 33 101 C44 106 76 106 87 101 C101 104 109 112 110 124 Z" t={POLO} id={ids('polo')} />
      <path d="M44 104 L52 111 L60 106 L68 111 L76 104" fill="none" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {/* lanyard and giant ID */}
      <path d="M40 101 L56 104 M80 101 L64 104" stroke={INK} strokeWidth="5.6" strokeLinecap="round" />
      <path d="M40 101 L56 104 M80 101 L64 104" stroke={RED} strokeWidth="3.2" strokeLinecap="round" />
      <g transform="translate(0 -7) rotate(-6 60 114)">
        <rect x="44" y="108" width="32" height="22" rx="2.5" fill={WHITE} stroke={INK} strokeWidth="2.2" />
        <rect x="44" y="108" width="32" height="5" rx="2" fill={RED} stroke={INK} strokeWidth="1.6" />
        <rect x="48" y="115.5" width="9" height="9" rx="1.2" fill="#b9c4c8" stroke={INK} strokeWidth="1.3" />
        <path d="M60 117 H72 M60 121 H69" stroke="#8a7d68" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="56" y="106" width="8" height="5" rx="1.4" fill="#b9b3a6" stroke={INK} strokeWidth="1.3" />
      </g>
      {/* sticky notes stuck on */}
      <g transform="rotate(14 79 42)">
        <rect x="72" y="35" width="13" height="13" fill="#e3c75a" stroke={INK} strokeWidth="1.6" />
        <path d="M74.5 39.5 H82.5 M74.5 43 H80" stroke="#9c7f2a" strokeWidth="1.1" strokeLinecap="round" />
      </g>
      <g transform="rotate(-12 26 112)">
        <rect x="18" y="104" width="14" height="14" fill="#d98f7e" stroke={INK} strokeWidth="1.6" />
        <path d="M21 109 H29 M21 112.5 H27" stroke="#8f4a3e" strokeWidth="1.1" strokeLinecap="round" />
      </g>
    </>
  ),
};

// ---- The 10x Engineer: a red chili, hood up, energy drink, mechanical keyboard. Smug, sleep-deprived.
const CHILI = tone('#dc6a52', '#b23a2a', '#741d14');
const HOOD = tone('#5f5c59', '#423f3d', '#2a2827');
const FACE_OPENING = 'M60 30 C79 30 88 48 88 66 C88 86 77 100 60 100 C43 100 32 86 32 66 C32 48 41 30 60 30Z';

const tenx: Suspect = {
  neutral: { eyes: 'tired', brows: 'flat', mouth: 'half', fx: ['bags'], gaze: { x: 1.5, y: 0.5 } },
  moods: {
    smug: { eyes: 'half', fx: ['bags'] },
    sweating: { eyes: 'tired', fx: ['sweat', 'bags'] },
  },
  head: { l: 20, r: 100, top: 14, y: 64 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('chili')} t={CHILI} />
        <BodyGradient id={ids('hood')} t={HOOD} />
      </defs>
      <Clothes d="M4 124 C5 108 15 99 31 96 L89 96 C105 99 115 108 116 124 Z" t={HOOD} id={ids('hoodie')} />
      <Blob d="M60 13 C89 13 101 40 101 66 C101 86 96 98 90 106 L30 106 C24 98 19 86 19 66 C19 40 31 13 60 13Z" fill={url(ids, 'hood')} />
      <path d="M33 26 Q44 17 56 16" stroke={HOOD.hi} strokeWidth="2" fill="none" strokeLinecap="round" opacity=".7" />
      {/* the stem poking out through the hood */}
      <path d="M60 15 C60 9 63 5 69 4" stroke={INK} strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M60 15 C60 9 63 5 69 4" stroke="#6f8f3a" strokeWidth="3.8" strokeLinecap="round" fill="none" />
      <path d="M50 17 Q60 11 70 17 Q60 21 50 17Z" fill="#6f8f3a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {/* hood rim + the chili face */}
      <path d={FACE_OPENING} fill="none" stroke={INK} strokeWidth="10" />
      <path d={FACE_OPENING} fill="none" stroke={HOOD.lo} strokeWidth="6.4" />
      <path d={FACE_OPENING} fill={url(ids, 'chili')} stroke={INK} strokeWidth="2.2" />
      <Glint x={46} y={42} rx={6} ry={3} o={0.35} />
      {face({ x: 61, y: 62, spread: 11, r: 8.8, lid: CHILI.mid, mouthY: 82, cheek: '#7a1a12' })}
      {/* drawstrings */}
      <path d="M52 100 L49 110 M68 100 L71 110" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
      <path d="M52 100 L49 110 M68 100 L71 110" stroke="#cfc2a5" strokeWidth="1.6" strokeLinecap="round" />
      {/* mechanical keyboard, held like a mugshot placard */}
      <rect x="16" y="105" width="88" height="20" rx="3.5" fill="#3a3633" stroke={INK} strokeWidth={OUT} />
      {[0, 1].map((row) =>
        Array.from({ length: 9 }, (_, i) => (
          <rect key={`${row}-${i}`} x={21 + i * 8.9 + row * 3} y={108.5 + row * 7} width="7" height="5.6" rx="1.3" fill={i === 4 && row === 1 ? RED : '#cfc2a5'} stroke={INK} strokeWidth="1" />
        )),
      )}
      {/* the energy drink */}
      <g transform="rotate(8 98 82)">
        <rect x="90" y="66" width="16" height="28" rx="3" fill="#4d7a69" stroke={INK} strokeWidth="2.2" />
        <rect x="90" y="66" width="16" height="4" rx="1.6" fill="#b9bdb6" stroke={INK} strokeWidth="1.4" />
        <path d="M100 72 L95 80 L100 80 L95 89" stroke="#e0c75e" strokeWidth="2.4" fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M92.5 73 V90" stroke="#fff" strokeWidth="1.4" opacity=".3" />
      </g>
      <Mitten x={95} y={93} t={CHILI} thumbLeft />
    </>
  ),
};

// ---- The PM: a bell pepper with a clipboard Gantt chart and a pen tucked behind its "ear". Polite, forced.
const PEPPER = tone('#efcb69', '#d39f37', '#99681c');
const PM_SHIRT = tone('#b9c3c9', '#8d9ba4', '#65737d');

const pm: Suspect = {
  neutral: { eyes: 'open', brows: 'raised', mouth: 'forced', gaze: { x: 0.8, y: 0 } },
  head: { l: 23, r: 97, top: 20, y: 62 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('pepper')} t={PEPPER} />
      </defs>
      <Blob d="M60 27 C66 21 77 19 85 25 C95 32 99 48 98 66 C97 86 93 102 85 114 L35 114 C27 102 23 86 22 66 C21 48 25 32 35 25 C43 19 54 21 60 27Z" fill={url(ids, 'pepper')} />
      <path d="M60 27 C57 36 57 44 59 50 M44 24 C38 34 36 44 37 52 M78 24 C84 34 85 44 84 52" stroke={PEPPER.lo} strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".7" />
      <Glint x={44} y={36} rx={7} ry={3.4} o={0.4} />
      {/* stem */}
      <path d="M53 26 Q60 31 67 26 Q64 22 60 22 Q56 22 53 26Z" fill="#6f8f3a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M60 24 C60 17 63 12 69 10" stroke={INK} strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M60 24 C60 17 63 12 69 10" stroke="#6f8f3a" strokeWidth="3.8" strokeLinecap="round" fill="none" />
      {face({ x: 61, y: 62, spread: 11.5, r: 8.9, lid: PEPPER.mid, mouthY: 81, mouthW: 16 })}
      {/* pen tucked behind the "ear" */}
      <g transform="rotate(-24 23 50)">
        <rect x="20.5" y="34" width="5.5" height="28" rx="1.6" fill="#4f6a8a" stroke={INK} strokeWidth="2" />
        <path d="M20.5 58 L23.25 66 L26 58Z" fill="#e6dcc4" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M23.2 38 V48" stroke="#c9ccc8" strokeWidth="1.4" />
      </g>
      <Clothes t={PM_SHIRT} id={ids('shirt')} />
      <path d="M34 96 L46 108 L52 100 M86 96 L74 108 L68 100" fill={PM_SHIRT.hi} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {/* clipboard with a Gantt chart */}
      <g transform="rotate(9 88 104)">
        <rect x="71" y="82" width="34" height="42" rx="3" fill="#94714a" stroke={INK} strokeWidth={OUT} />
        <rect x="74.5" y="88" width="27" height="34" fill="#efe6d0" stroke={INK} strokeWidth="1.2" />
        <rect x="81" y="79.5" width="14" height="7" rx="2" fill="#b9bdb6" stroke={INK} strokeWidth="1.6" />
        <rect x="77" y="92" width="11" height="4" rx="1" fill={RED} />
        <rect x="83" y="98" width="12" height="4" rx="1" fill="#c99a3a" />
        <rect x="88" y="104" width="10" height="4" rx="1" fill="#5d8a7a" />
        <rect x="79" y="110" width="9" height="4" rx="1" fill="#6b7f9e" />
        <path d="M76.5 90 V120" stroke="#8a7d68" strokeWidth=".8" />
      </g>
      <Mitten x={73} y={104} t={PEPPER} rot={-6} />
    </>
  ),
};

// ---- The Designer: an eggplant in a black turtleneck, round glasses, stylus. "The kerning's off."
const AUBERGINE = tone('#a17fae', '#6f4c7f', '#43294d');
const TURTLE = tone('#4d4845', '#2f2b29', '#1b1817');
const CALYX = tone('#9bb465', '#6e8c3c', '#45601f');

const designer: Suspect = {
  neutral: { eyes: 'side', brows: 'unimpressed', mouth: 'flat' },
  moods: { smug: { eyes: 'sly', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 25, r: 95, top: 16, y: 62 },
  draw: ({ ids, mood, face }) => {
    const ly = 62;
    return (
      <>
        <defs>
          <BodyGradient id={ids('aub')} t={AUBERGINE} />
        </defs>
        <Blob d="M58 20 C81 18 93 40 95 62 C97 86 92 102 86 114 L34 114 C27 100 25 86 25 66 C25 42 36 22 58 20Z" fill={url(ids, 'aub')} />
        <Glint x={42} y={40} rx={7} ry={3.4} o={0.32} />
        {/* the calyx cap */}
        <path d="M36 30 Q44 14 60 14 Q78 13 86 28 L80 37 L74 29 L67 40 L60 29 L52 40 L46 30 L40 38 Z" fill={CALYX.mid} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M44 22 Q52 16 62 16" stroke={CALYX.hi} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M60 15 C59 10 61 6 66 4" stroke={INK} strokeWidth="6.4" strokeLinecap="round" fill="none" />
        <path d="M60 15 C59 10 61 6 66 4" stroke={CALYX.mid} strokeWidth="3.4" strokeLinecap="round" fill="none" />
        {face({ x: 61, y: ly, spread: 12, r: 8.7, lid: AUBERGINE.mid, mouthY: 82, cheek: '#c26a8a' })}
        {/* round glasses */}
        <g fill="none" stroke={INK}>
          <circle cx={49} cy={ly} r="11.6" strokeWidth="2.6" />
          <circle cx={73} cy={ly} r="11" strokeWidth="2.6" />
          <path d="M60.4 60 Q61 57.5 62 60" strokeWidth="2.4" />
          <path d="M37.4 59 L28 56" strokeWidth="2.4" />
        </g>
        <path d="M42 54 Q45 51 49 51" stroke="#fff" strokeWidth="1.6" fill="none" opacity=".55" strokeLinecap="round" />
        {/* black turtleneck */}
        <Clothes d="M8 124 C9 110 18 102 32 100 L88 100 C102 102 111 110 112 124 Z" t={TURTLE} id={ids('turtle')} />
        <path d="M33 94 Q60 103 87 94 L89 104 Q60 114 31 104 Z" fill={TURTLE.hi} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M40 99 L40.5 106 M48 101 L48.3 108.5 M56 102 V110 M64 102 V110 M72 101 L71.7 108.5 M80 99 L79.5 106" stroke={TURTLE.lo} strokeWidth="1.2" />
        {/* stylus, held up like a judgement */}
        <g transform={mood === 'celebrating' ? 'rotate(-18 20 96)' : undefined}>
          <path d="M18 98 L26 58" stroke={INK} strokeWidth="5.4" strokeLinecap="round" />
          <path d="M18 98 L26 58" stroke="#b9b3a6" strokeWidth="3" strokeLinecap="round" />
          <path d="M25.2 62 L26.4 56" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <Mitten x={19} y={96} t={AUBERGINE} rot={-6} />
        </g>
      </>
    );
  },
};

// ---- The Office Dog: a scruffy dog in a bandana with a chewed power cable. Innocent. Probably did it.
const FUR = tone('#ddb682', '#b88a55', '#7a5530');
const EAR = tone('#8f6640', '#6b4626', '#47290f');
const MUZZLE = '#ecd6ae';

const dog: Suspect = {
  neutral: { eyes: 'puppy', brows: 'raised', mouth: 'w', gaze: { x: 0.5, y: -1 } },
  moods: {
    smug: { eyes: 'sly', brows: 'cocky', mouth: 'w' },
    caught: { mouth: 'o' },
  },
  head: { l: 18, r: 102, top: 20, y: 56 },
  draw: ({ ids, mood, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('fur')} t={FUR} />
      </defs>
      {/* chest */}
      <Clothes d="M14 124 C15 106 26 92 40 88 L80 88 C94 92 105 106 106 124 Z" t={FUR} id={ids('chest')} />
      <path d="M48 120 l2 -5 2 5 M70 118 l2 -5 2 5" stroke={FUR.lo} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {/* head with scruffy tufts */}
      <Blob d="M60 24 C64 18 70 16 72 22 C77 18 83 22 82 28 C92 34 96 46 96 60 C96 80 82 94 60 94 C38 94 24 80 24 60 C24 46 30 34 40 28 C38 21 46 17 50 22 C53 16 59 16 60 24Z" fill={url(ids, 'fur')} />
      <Glint x={42} y={38} rx={7} ry={3.4} o={0.3} />
      {/* floppy ears */}
      <Blob d="M36 30 C22 28 12 44 14 62 C15 72 24 74 28 66 C31 58 33 46 40 36 Z" fill={EAR.mid} />
      <Blob d="M84 30 C98 28 107 44 105 62 C104 72 96 74 92 66 C89 58 87 46 80 36 Z" fill={EAR.lo} />
      <path d="M22 46 Q20 56 22 64" stroke={EAR.hi} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {/* muzzle + nose */}
      <ellipse cx="62" cy="76" rx="17" ry="12" fill={MUZZLE} stroke={INK} strokeWidth="2" />
      {face({ x: 61, y: 54, spread: 12, r: 8.6, lid: FUR.mid, mouthY: 81, mouthX: 62, cheek: null })}
      <path d="M55 67 Q62 63 69 67 Q69 72 62 74 Q55 72 55 67Z" fill="#2b1d16" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="59.5" cy="67.2" rx="2.4" ry="1.2" fill="#fff" opacity=".5" />
      {mood === 'celebrating' && <path d="M58 84 Q62 96 66 84Z" fill="#c96a5f" stroke={INK} strokeWidth="1.6" />}
      {/* the chewed power cable */}
      <path d="M68 83 Q80 82 85 90 Q91 100 88 112" stroke={INK} strokeWidth="5.4" fill="none" strokeLinecap="round" />
      <path d="M68 83 Q80 82 85 90 Q91 100 88 112" stroke="#3a3633" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M68 83 l-5 -3 M68 83 l-6 1 M68 83 l-4 4" stroke="#c98a45" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="82" y="110" width="12" height="9" rx="2" fill="#5b5753" stroke={INK} strokeWidth="2" transform="rotate(-10 88 114)" />
      <path d="M85 119 V124 M91 118 V123" stroke={INK} strokeWidth="2.2" transform="rotate(-10 88 114)" />
      {/* bandana */}
      <path d="M32 92 Q60 102 88 92 L88 98 L64 122 Q60 125 56 122 L32 98 Z" fill={RED} stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
      <path d="M35 96 Q60 105 85 96" stroke={RED_LO} strokeWidth="1.6" fill="none" />
      <g fill="#e6dcc4">
        <circle cx="48" cy="104" r="1.5" />
        <circle cx="60" cy="110" r="1.5" />
        <circle cx="72" cy="104" r="1.5" />
        <circle cx="60" cy="101" r="1.2" />
      </g>
    </>
  ),
};

// ---- The Freelancer: a night owl in big over-ear headphones and an open flannel shirt, hugging a
// sticker-covered laptop. Only logs on after dark, runs on caffeine. Laid-back, unbothered.
const OWL = tone('#a3a9b0', '#747d88', '#4a525d');
const DISC = tone('#f1e7cf', '#ddd0b0', '#b2a17c');
const FLANNEL = tone('#7d9a94', '#58766f', '#3a514c');
const PHONES = tone('#5f5c59', '#423f3d', '#2a2827');

const freelancer: Suspect = {
  neutral: { eyes: 'tired', brows: 'flat', mouth: 'half', gaze: { x: 1.8, y: 0.6 } },
  moods: {
    smug: { eyes: 'shut', brows: 'cocky', mouth: 'smirk' },
    sweating: { eyes: 'side', brows: 'worried', mouth: 'forced', fx: ['sweat'] },
    caught: { mouth: 'o' },
  },
  head: { l: 20, r: 100, top: 14, y: 60 },
  draw: ({ ids, mood, face }) => {
    // sweating or caught: one ear cup knocked off, listening for footsteps
    const cupOff = mood === 'sweating' || mood === 'caught';
    return (
      <>
        <defs>
          <BodyGradient id={ids('owl')} t={OWL} />
          <BodyGradient id={ids('disc')} t={DISC} cx={0.4} cy={0.3} />
          <BodyGradient id={ids('cup')} t={PHONES} cx={0.3} cy={0.25} />
        </defs>
        {/* feathered chest under an open flannel shirt */}
        <Clothes d="M20 124 C21 110 30 100 42 98 L78 98 C90 100 99 110 100 124 Z" t={DISC} id={ids('chest')} />
        <g fill="none" stroke={DISC.lo} strokeWidth="1.6" strokeLinecap="round">
          <path d="M46 108 l3 3 3 -3 M56 106 l3 3 3 -3 M66 108 l3 3 3 -3 M50 117 l3 3 3 -3 M62 117 l3 3 3 -3" />
        </g>
        <Clothes d="M6 124 C7 108 17 99 33 96 L44 124Z" t={FLANNEL} id={ids('flanl')} />
        <Clothes d="M114 124 C113 108 103 99 87 96 L76 124Z" t={FLANNEL} id={ids('flanr')} />
        <g stroke={FLANNEL.lo} strokeWidth="2.2" opacity=".75">
          <path d="M18 104 L20 124 M30 99 L32 124 M90 99 L88 124 M102 104 L100 124" />
          <path d="M9 113 H40 M80 113 H111" />
        </g>
        <g stroke={RED} strokeWidth="1" opacity=".6">
          <path d="M24 101 L26 124 M96 101 L94 124 M8 118.5 H42 M78 118.5 H112" />
        </g>
        {/* head with ear tufts */}
        <Blob d="M30 36 L24 13 L46 27 Q60 23 74 27 L96 13 L90 36 C97 46 98 60 97 72 C95 92 80 104 60 104 C40 104 25 92 23 72 C22 60 23 46 30 36Z" fill={url(ids, 'owl')} />
        <g fill="none" stroke={OWL.lo} strokeWidth="1.6" strokeLinecap="round" opacity=".8">
          <path d="M28 82 q3 3 6 0 M33 92 q3 3 6 0 M86 82 q3 3 6 0 M81 92 q3 3 6 0" />
        </g>
        <Glint x={40} y={36} rx={6} ry={3} o={0.3} />
        {/* the heart-shaped face disc */}
        <path d="M61 47 C55 40 40 40 33 48 C27 56 28 70 36 76 C44 82 54 82 61 89 C68 82 78 82 86 76 C94 70 95 56 89 48 C82 40 67 40 61 47Z" fill={url(ids, 'disc')} stroke={OWL.lo} strokeWidth="1.6" />
        {face({ x: 61, y: 60, spread: 12, r: 8.8, lid: DISC.mid, mouthY: 87.5, mouthW: 12, cheek: '#c98a7a', cheekY: 72 })}
        {/* beak */}
        <path d="M56.5 72 Q61 70 65.5 72 L61 81Z" fill="#c99a45" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        {/* over-ear headphones: band over the crown, a cup on each side */}
        <path d="M22 60 C20 32 36 18 60 18 C84 18 100 32 98 60" stroke={INK} strokeWidth="8" fill="none" strokeLinecap="round" />
        <path d="M22 60 C20 32 36 18 60 18 C84 18 100 32 98 60" stroke={PHONES.mid} strokeWidth="4.4" fill="none" strokeLinecap="round" />
        <path d="M33 31 Q43 22 55 21" stroke={PHONES.hi} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".9" />
        <g transform={cupOff ? 'rotate(-32 22 54)' : undefined}>
          <rect x="11" y="52" width="15" height="24" rx="7" fill={url(ids, 'cup')} stroke={INK} strokeWidth={OUT} />
          <path d="M15 57 V71" stroke={RED} strokeWidth="2.4" strokeLinecap="round" />
        </g>
        <rect x="94" y="52" width="15" height="24" rx="7" fill={url(ids, 'cup')} stroke={INK} strokeWidth={OUT} />
        <path d="M105 57 V71" stroke={RED} strokeWidth="2.4" strokeLinecap="round" />
        {/* the laptop, lid facing out, covered in stickers */}
        <g transform="translate(2 3) rotate(-7 84 110)">
          <rect x="62" y="96" width="46" height="32" rx="3.5" fill="#8f9396" stroke={INK} strokeWidth={OUT} />
          <path d="M66 100 H92" stroke="#c9ccc8" strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
          <path d="M76 104.5 A6 6 0 1 0 79 115 A4.6 4.6 0 1 1 76 104.5Z" fill="#e0c75e" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="84" y="103" width="13" height="8" rx="2" fill={RED} stroke={INK} strokeWidth="1.4" transform="rotate(12 90 107)" />
          <path d="M88 116 L93 122 L98 116 L93 112Z" fill="#6b7f9e" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="102" cy="120" r="3" fill={WHITE} stroke={INK} strokeWidth="1.2" />
          <rect x="66" y="118" width="11" height="6" rx="3" fill="#7f9a6a" stroke={INK} strokeWidth="1.2" />
        </g>
        <Mitten x={65} y={115} t={OWL} rot={-8} />
      </>
    );
  },
};

export const POSTMORTEM_CAST: Record<string, Suspect> = { founder, intern, tenx, pm, designer, dog, freelancer };
