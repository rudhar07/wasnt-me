// The Shaadi Scandal cast: a big fat Indian wedding, one ruined five-tier cake.

import { Blob, BodyGradient, Clothes, Glint, INK, Mitten, OUT, RED, RED_LO, tone, url, type Suspect } from './kit';

const GOLD = '#d2a347';
const GOLD_LO = '#8f6a22';
const STEEL = tone('#eceae4', '#b9b6ae', '#7d7a73');
const LEAF = tone('#9cbf6a', '#6c9140', '#3f5d22');

// ---- Chachi: a round boondi laddoo with a bun and gajra, nose ring, jhumkas, a silk saree and
// a steel plate of jalebis she is "just holding for someone".
const LADDOO = tone('#f3be62', '#dc8d2f', '#9c5a17');
const SAREE = tone('#c96592', '#9c3a68', '#682242');
const HAIR = '#2f221c';

const chachi: Suspect = {
  neutral: { eyes: 'open', brows: 'raised', mouth: 'smile', gaze: { x: 1.6, y: 0.4 } },
  moods: { smug: { eyes: 'sly', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 22, r: 98, top: 14, y: 64 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('laddoo')} t={LADDOO} />
      </defs>
      {/* the bun, with a string of jasmine round it */}
      <circle cx="60" cy="19" r="11" fill={HAIR} stroke={INK} strokeWidth={OUT} />
      <g fill="#f6efdc" stroke={INK} strokeWidth="1">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <circle key={i} cx={50 + i * 3.4} cy={28 - Math.sin((i / 6) * Math.PI) * 2.2} r="2" />
        ))}
      </g>
      <Blob d="M60 27 C84 27 98 45 98 66 C98 90 84 106 60 106 C36 106 22 90 22 66 C22 45 36 27 60 27Z" fill={url(ids, 'laddoo')} />
      {/* boondi texture */}
      <g fill="none" stroke={LADDOO.lo} strokeWidth="1.2" opacity=".55">
        <circle cx="32" cy="70" r="2.4" />
        <circle cx="38" cy="88" r="2.4" />
        <circle cx="86" cy="86" r="2.4" />
        <circle cx="90" cy="68" r="2.2" />
        <circle cx="48" cy="96" r="2.2" />
        <circle cx="74" cy="98" r="2.2" />
        <circle cx="80" cy="44" r="2" />
      </g>
      {/* hair, centre parting with sindoor */}
      <path d="M25 56 C24 36 40 26 60 26 C80 26 96 36 95 56 C88 44 76 39 60 39 C44 39 32 44 25 56Z" fill={HAIR} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M60 27 V38" stroke={RED} strokeWidth="2.2" strokeLinecap="round" />
      <Glint x={40} y={48} rx={6} ry={3} o={0.3} />
      {face({ x: 61, y: 62, spread: 11.5, r: 8.6, lid: LADDOO.mid, mouthY: 84, cheek: '#c4504a' })}
      <circle cx="61" cy="48" r="2.4" fill={RED} stroke={INK} strokeWidth="1" />
      {/* nose ring on its chain */}
      <path d="M46 76 Q36 66 30 56" stroke={GOLD} strokeWidth="1.2" fill="none" />
      <circle cx="49" cy="77" r="4.4" fill="none" stroke={INK} strokeWidth="3.2" />
      <circle cx="49" cy="77" r="4.4" fill="none" stroke={GOLD} strokeWidth="1.6" />
      {/* jhumkas */}
      {([
        [22, 72],
        [98, 72],
      ] as const).map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="2" fill={GOLD} stroke={INK} strokeWidth="1.2" />
          <path d={`M${x - 5} ${y + 9} Q${x} ${y} ${x + 5} ${y + 9}Z`} fill={GOLD} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d={`M${x - 4} ${y + 11} h8`} stroke={GOLD_LO} strokeWidth="1.6" strokeDasharray="1.4 1.2" />
        </g>
      ))}
      {/* the saree, its gold-bordered pallu over the shoulder */}
      <Clothes t={SAREE} id={ids('saree')} />
      <path d="M33 96 C30 106 40 118 70 124 L92 124 C70 116 50 108 44 98Z" fill={SAREE.hi} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M44 99 C50 108 68 116 90 123" stroke={GOLD} strokeWidth="3" fill="none" />
      <path d="M34 99 C33 108 44 118 66 124" stroke={GOLD} strokeWidth="2" fill="none" strokeDasharray="3 2" />
      {/* the plate of jalebis */}
      <ellipse cx="92" cy="106" rx="19" ry="6.5" fill={STEEL.mid} stroke={INK} strokeWidth="2.2" />
      <ellipse cx="92" cy="105" rx="14" ry="4" fill={STEEL.hi} />
      {([
        [84, 101],
        [96, 100],
        [90, 96],
      ] as const).map(([x, y]) => (
        <g key={`${x}${y}`}>
          <path d={`M${x} ${y} m-6 0 a6 4 0 1 0 12 0 a6 4 0 1 0 -12 0 m3 0 a3 2 0 1 1 6 0`} fill="none" stroke={INK} strokeWidth="4" />
          <path d={`M${x} ${y} m-6 0 a6 4 0 1 0 12 0 a6 4 0 1 0 -12 0 m3 0 a3 2 0 1 1 6 0`} fill="none" stroke="#e8902a" strokeWidth="2.2" />
        </g>
      ))}
      <Mitten x={92} y={116} t={LADDOO} />
    </>
  ),
};

// ---- DJ Bunty: a pineapple in giant headphones, shades pushed up into the crown, gold chain,
// black tee. Plays "Kala Chashma" every forty minutes.
const PINE = tone('#ecc960', '#cc9c30', '#87621a');
const CUP = tone('#5b5753', '#3a3633', '#211e1c');
const TEE = tone('#4d4a47', '#33302e', '#1f1d1b');

const dj_bunty: Suspect = {
  neutral: { eyes: 'open', brows: 'flat', mouth: 'cheese', gaze: { x: 1.4, y: 0.4 } },
  moods: { sweating: { mouth: 'forced' } },
  head: { l: 16, r: 104, top: 24, y: 68 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('pine')} t={PINE} />
        <BodyGradient id={ids('leaf')} t={LEAF} />
      </defs>
      <Clothes t={TEE} id={ids('tee')} />
      {/* the crown */}
      <Blob d="M60 36 L48 4 L58 18 L62 0 L68 20 L80 6 L72 36 Z" fill={url(ids, 'leaf')} />
      <Blob d="M50 38 L30 14 L56 30 Z M70 38 L92 16 L66 30 Z" fill={LEAF.lo} />
      <Blob d="M60 30 C83 30 95 48 95 70 C95 92 83 106 60 106 C37 106 25 92 25 70 C25 48 37 30 60 30Z" fill={url(ids, 'pine')} />
      {/* diamond rind */}
      <g stroke={PINE.lo} strokeWidth="1.3" opacity=".6" fill="none">
        <path d="M30 56 L52 34 M28 76 L72 32 M32 92 L88 40 M46 104 L94 60 M30 60 L76 104 M28 44 L88 100" />
      </g>
      <Glint x={42} y={44} rx={7} ry={3.4} o={0.32} />
      {/* shades up on the forehead */}
      <g>
        <rect x="38" y="38" width="20" height="9" rx="4" fill="#1d1b1a" stroke={INK} strokeWidth="2" />
        <rect x="63" y="38" width="19" height="9" rx="4" fill="#1d1b1a" stroke={INK} strokeWidth="2" />
        <path d="M58 42 H63" stroke={INK} strokeWidth="2" />
        <path d="M41 40 L46 40" stroke="#fff" strokeWidth="1.3" opacity=".5" strokeLinecap="round" />
      </g>
      {face({ x: 61, y: 64, spread: 11.5, r: 8.6, lid: PINE.mid, mouthY: 85, cheek: '#c4704f' })}
      {/* headphones */}
      <path d="M22 70 C18 22 102 22 98 70" stroke={INK} strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M22 70 C18 22 102 22 98 70" stroke={CUP.hi} strokeWidth="4" fill="none" strokeLinecap="round" />
      {([
        [12, 56],
        [92, 56],
      ] as const).map(([x, y]) => (
        <g key={x}>
          <rect x={x} y={y} width="16" height="26" rx="7" fill={CUP.mid} stroke={INK} strokeWidth={OUT} />
          <rect x={x + 4} y={y + 5} width="8" height="16" rx="4" fill={RED} stroke={INK} strokeWidth="1.4" />
        </g>
      ))}
      {/* gold chain and medallion */}
      <path d="M38 99 Q60 118 82 99" stroke={INK} strokeWidth="4.4" fill="none" />
      <path d="M38 99 Q60 118 82 99" stroke={GOLD} strokeWidth="2.4" fill="none" strokeDasharray="2.4 1.2" />
      <circle cx="60" cy="112" r="5.4" fill={GOLD} stroke={INK} strokeWidth="2" />
      <path d="M57 112 H63 M60 109 V115" stroke={GOLD_LO} strokeWidth="1.4" />
    </>
  ),
};

// ---- The Photographer Uncle: a green mango with a three-strand comb-over and a grey moustache, a
// many-pocket vest and a big camera with a long lens. "One more, one more. Smile!"
const MANGO = tone('#d6d98a', '#a8b24e', '#627028');
const VEST = tone('#9a9468', '#77714a', '#504b2e');

const photographer: Suspect = {
  neutral: { eyes: 'open', brows: 'raised', mouth: 'smile', gaze: { x: 2, y: 0.6 } },
  moods: { smug: { eyes: 'half', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 24, r: 97, top: 16, y: 64 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('mango')} t={MANGO} />
      </defs>
      <Clothes t={tone('#e6dfcc', '#cbc2a9', '#9e967e')} id={ids('shirt')} />
      <Blob d="M64 19 C87 21 98 42 97 66 C96 92 82 106 60 106 C38 106 24 92 24 68 C24 44 40 17 64 19Z" fill={url(ids, 'mango')} />
      {/* ripening: a red-gold blush on the sunny side */}
      <path d="M80 50 C92 58 96 76 90 92 C84 100 74 104 66 104 C80 94 86 72 80 50Z" fill="#d9813a" opacity=".55" />
      <path d="M63 20 Q64 13 67 9" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M63 20 Q64 13 67 9" stroke="#6b4a2a" strokeWidth="2" strokeLinecap="round" fill="none" />
      <Blob d="M67 11 C75 3 89 4 94 9 C86 16 75 18 67 11Z" fill={LEAF.mid} w={2.2} />
      <path d="M70 11 Q80 9 90 9" stroke={LEAF.lo} strokeWidth="1.2" fill="none" />
      {/* the comb-over */}
      <g stroke={HAIR} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M32 44 Q52 30 82 34" />
        <path d="M30 50 Q52 36 86 40" />
        <path d="M34 40 Q50 28 72 28" />
      </g>
      <Glint x={40} y={56} rx={6} ry={3} o={0.3} />
      {face({ x: 61, y: 63, spread: 11.5, r: 8.6, lid: MANGO.mid, mouthY: 90, cheek: '#c4504a' })}
      {/* grey moustache */}
      <path d="M48 83 Q55 78 61 81 Q67 78 74 83 Q68 87 61 84.5 Q54 87 48 83Z" fill="#8e8a84" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      {/* vest with pockets */}
      <Clothes d="M6 124 C7 108 17 99 33 96 L46 124 Z M114 124 C113 108 103 99 87 96 L74 124 Z" t={VEST} id={ids('vest')} />
      <g fill={VEST.lo} stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
        <rect x="18" y="110" width="12" height="10" rx="1" />
        <rect x="90" y="110" width="12" height="10" rx="1" />
      </g>
      {/* the camera, strap round the neck */}
      <path d="M40 98 Q44 106 38 110 M80 98 Q78 104 84 108" stroke="#2a2724" strokeWidth="2.4" fill="none" />
      <rect x="34" y="102" width="40" height="22" rx="3" fill="#2f2c29" stroke={INK} strokeWidth={OUT} />
      <rect x="40" y="98" width="12" height="6" rx="1.4" fill="#2f2c29" stroke={INK} strokeWidth="2" />
      <rect x="64" y="99" width="6" height="4" rx="1" fill={RED} stroke={INK} strokeWidth="1.2" />
      <circle cx="56" cy="114" r="11" fill="#45413d" stroke={INK} strokeWidth={OUT} />
      <circle cx="56" cy="114" r="7" fill="#22303b" stroke={INK} strokeWidth="1.6" />
      <circle cx="53.5" cy="111.5" r="2.2" fill="#fff" opacity=".55" />
      <Mitten x={82} y={112} t={MANGO} thumbLeft />
    </>
  ),
};

// ---- The Groom's Best Friend: a lanky carrot in a pink safa with a jewelled kalgi, the turban's
// tail down one side, and a cream sherwani. Has prepared a speech. Nobody asked.
const CARROT = tone('#f2a660', '#da732c', '#9a461a');
const SAFA = tone('#ec93a3', '#c95d76', '#8a3448');
const SHERWANI = tone('#f0e2bb', '#d8c088', '#a88d52');

const best_friend: Suspect = {
  neutral: { eyes: 'half', brows: 'raised', mouth: 'half', gaze: { x: 1.8, y: 0.8 } },
  moods: { smug: { eyes: 'sly', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 26, r: 94, top: 10, y: 62 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('carrot')} t={CARROT} />
        <BodyGradient id={ids('safa')} t={SAFA} cx={0.4} cy={0.3} />
      </defs>
      <Clothes t={SHERWANI} id={ids('sherwani')} />
      <Blob d="M60 32 C80 32 92 42 92 60 C92 82 80 100 60 112 C40 100 28 82 28 60 C28 42 40 32 60 32Z" fill={url(ids, 'carrot')} />
      <g stroke={CARROT.lo} strokeWidth="1.5" strokeLinecap="round" opacity=".7">
        <path d="M30 70 l5 1 M32 84 l5 0 M88 66 l-5 1 M86 80 l-5 1 M46 100 l4 -1 M74 100 l-4 -1" />
      </g>
      {/* the turban's tail */}
      <Blob d="M32 44 C20 54 16 76 22 94 L30 92 C26 76 28 60 38 50Z" fill={SAFA.lo} w={2.2} />
      {/* the safa */}
      <Blob d="M27 52 C21 30 38 12 60 12 C82 12 99 28 93 52 C84 44 72 40 60 40 C48 40 36 44 27 52Z" fill={url(ids, 'safa')} />
      <g stroke={SAFA.lo} strokeWidth="1.8" fill="none" strokeLinecap="round">
        <path d="M32 40 Q58 22 88 34" />
        <path d="M30 47 Q56 30 91 43" />
        <path d="M40 22 Q60 30 86 24" />
      </g>
      {/* kalgi: a jewel and a plume */}
      <path d="M62 22 C56 12 58 2 66 -1 C67 8 66 16 64 22Z" fill="#f4ecd8" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="62" cy="26" r="4" fill={RED} stroke={INK} strokeWidth="1.8" />
      <circle cx="62" cy="26" r="6.4" fill="none" stroke={GOLD} strokeWidth="1.6" strokeDasharray="1.6 1.2" />
      <Glint x={42} y={56} rx={5} ry={2.6} o={0.3} />
      {face({ x: 61, y: 62, spread: 11, r: 8.4, lid: CARROT.mid, mouthY: 82, cheek: '#c4504a' })}
      {/* sherwani collar and buttons */}
      <path d="M44 98 L46 107 Q60 103 74 107 L76 98" fill={SHERWANI.hi} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M60 106 V124" stroke={SHERWANI.lo} strokeWidth="1.6" />
      <g fill={GOLD} stroke={INK} strokeWidth="1">
        <circle cx="60" cy="111" r="1.7" />
        <circle cx="60" cy="118" r="1.7" />
      </g>
      <path d="M78 104 Q86 112 84 124" stroke={RED} strokeWidth="3" fill="none" />
    </>
  ),
};

// ---- The Caterer: a block of paneer in a tall chef's hat with a curled moustache, a red
// neckerchief and a big steel karchi. Two thousand rotis since morning.
const PANEER = tone('#fbf4df', '#e9ddb8', '#b5a67c');

const caterer: Suspect = {
  neutral: { eyes: 'open', brows: 'stern', mouth: 'flat', gaze: { x: 1.2, y: 0.4 } },
  moods: { smug: { eyes: 'half', brows: 'stern', mouth: 'smirk' } },
  head: { l: 26, r: 96, top: 14, y: 66 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('paneer')} t={PANEER} />
      </defs>
      <Clothes t={tone('#f2ede1', '#d9d2c2', '#aca591')} id={ids('coat')} />
      {/* the cube: front and a sliver of side */}
      <Blob d="M92 36 L99 42 L99 98 Q99 104 94 104 L92 104Z" fill={PANEER.lo} />
      <Blob d="M28 40 Q27 34 33 34 L87 34 Q93 34 93 40 L93 98 Q93 104 87 104 L33 104 Q27 104 27 98Z" fill={url(ids, 'paneer')} />
      {/* tandoor char marks and a couple of pores */}
      <g stroke="#9a6a36" strokeWidth="2.6" strokeLinecap="round" opacity=".55">
        <path d="M32 92 L40 84 M36 98 L46 88" />
        <path d="M82 96 L90 88" />
      </g>
      <g fill={PANEER.lo} opacity=".6">
        <circle cx="38" cy="52" r="1.2" />
        <circle cx="84" cy="56" r="1.4" />
        <circle cx="76" cy="96" r="1.1" />
      </g>
      {/* chef's hat */}
      <path d="M38 38 L38 22 C28 20 26 6 38 4 C42 -3 56 -3 60 2 C66 -3 80 -2 83 5 C94 6 94 20 82 22 L82 38Z" fill="#fbf8f0" stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
      <path d="M38 30 Q60 34 82 30" stroke="#cfc7b5" strokeWidth="1.6" fill="none" />
      <path d="M50 22 V12 M62 22 V10 M72 22 V12" stroke="#d9d2c2" strokeWidth="1.6" strokeLinecap="round" />
      <Glint x={38} y={48} rx={5} ry={2.4} o={0.4} />
      {face({ x: 60, y: 62, spread: 11.5, r: 8.6, lid: PANEER.mid, mouthY: 92, cheek: '#d0806a' })}
      {/* curled moustache */}
      <path d="M60 82 C54 78 46 80 43 86 C41 82 38 82 37 84 C40 90 50 90 60 85 C70 90 80 90 83 84 C82 82 79 82 77 86 C74 80 66 78 60 82Z" fill="#2f221c" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      {/* neckerchief and double-breasted buttons */}
      <path d="M38 100 Q60 110 82 100 L76 108 Q60 114 44 108Z" fill={RED} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M58 110 L54 122 L62 118 L66 122 L62 110Z" fill={RED_LO} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
      <g fill="#cfc7b5" stroke={INK} strokeWidth="1">
        <circle cx="44" cy="116" r="1.8" />
        <circle cx="76" cy="116" r="1.8" />
      </g>
      {/* the karchi */}
      <g transform="rotate(8 104 90)">
        <path d="M104 124 L104 62" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <path d="M104 124 L104 62" stroke={STEEL.mid} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M94 54 Q104 70 114 54Z" fill={STEEL.mid} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M97 56 Q104 62 108 56" stroke="#fff" strokeWidth="1.2" fill="none" opacity=".6" />
      </g>
      <Mitten x={104} y={100} t={PANEER} thumbLeft />
    </>
  ),
};

// ---- The Baraat Horse: a white mare in a red-and-gold headdress with a plume and a marigold
// garland. Has done eleven baraats this season. Has opinions about all of them.
const COAT = tone('#f8f2e6', '#ddd2bd', '#a99d85');
const MANE = tone('#8a6a4c', '#62462e', '#3d2a1a');
const MARIGOLD = tone('#f6b13e', '#e2862a', '#a8581a');

const horse: Suspect = {
  neutral: { eyes: 'open', brows: 'raised', mouth: 'smile', gaze: { x: 1.8, y: 0.6 } },
  moods: { caught: { mouth: 'o' }, smug: { eyes: 'half', brows: 'cocky', mouth: 'smirk' } },
  head: { l: 30, r: 96, top: 16, y: 54 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('coat')} t={COAT} />
        <BodyGradient id={ids('mane')} t={MANE} />
      </defs>
      {/* neck and mane */}
      <Clothes d="M10 124 C14 104 26 92 40 88 L78 100 C92 106 102 114 104 124Z" t={COAT} id={ids('neck')} />
      <Blob d="M40 26 C26 34 16 56 18 80 C19 96 12 110 8 124 L30 124 C34 106 38 92 44 80 C40 64 40 44 44 30Z" fill={url(ids, 'mane')} />
      <g stroke={MANE.hi} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".8">
        <path d="M30 48 Q24 66 26 84 M22 92 Q18 104 16 116" />
      </g>
      {/* ears */}
      <Blob d="M44 30 L40 6 L56 22Z" fill={COAT.mid} />
      <Blob d="M64 22 L72 4 L76 26Z" fill={COAT.lo} />
      {/* the long face */}
      <Blob d="M42 30 C48 18 66 16 76 26 C86 38 92 60 95 82 C97 98 88 108 74 108 C60 108 52 100 48 90 C38 76 36 48 42 30Z" fill={url(ids, 'coat')} />
      <Glint x={52} y={34} rx={6} ry={3} o={0.4} />
      {/* soft grey-pink muzzle, nostrils */}
      <path d="M52 92 C54 80 66 76 80 78 C92 80 97 90 94 98 C90 106 80 109 70 108 C60 107 52 102 52 92Z" fill="#d6c4b6" stroke={INK} strokeWidth="1.8" />
      <ellipse cx="70" cy="90" rx="2.6" ry="1.6" fill={INK} transform="rotate(-20 70 90)" />
      <ellipse cx="86" cy="88" rx="2.4" ry="1.5" fill={INK} transform="rotate(20 86 88)" />
      {face({ x: 62, y: 54, spread: 11.5, r: 8.4, lid: COAT.mid, mouthY: 100, mouthX: 77, mouthW: 12, cheek: null })}
      {/* headdress: band across the brow, tassels, the plume */}
      <path d="M40 38 Q58 26 80 34" stroke={INK} strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M40 38 Q58 26 80 34" stroke={RED} strokeWidth="4.4" fill="none" strokeLinecap="round" />
      <g fill={GOLD} stroke={INK} strokeWidth="0.9">
        <circle cx="48" cy="33" r="1.5" />
        <circle cx="58" cy="30" r="1.5" />
        <circle cx="68" cy="30" r="1.5" />
        <circle cx="76" cy="32" r="1.5" />
      </g>
      <path d="M60 30 L60 40" stroke={GOLD} strokeWidth="1.6" />
      <path d="M57 40 L63 40 L60 46Z" fill={GOLD} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M60 26 C54 16 52 6 56 -2 C60 4 62 0 66 -2 C70 6 68 16 62 26Z" fill={RED} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M60 24 C58 16 58 8 61 2" stroke={GOLD} strokeWidth="1.6" fill="none" />
      {/* marigold garland */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const x = 26 + i * 10;
        const y = 104 + Math.sin((i / 7) * Math.PI) * 10 + i * 0.6;
        return <circle key={i} cx={x} cy={y} r="5.4" fill={i % 2 ? MARIGOLD.mid : MARIGOLD.hi} stroke={INK} strokeWidth="1.6" />;
      })}
    </>
  ),
};

// ---- The Little Cousin (a spare card for the Even deal): a cherry tomato with yellow ribbons
// and a big grin, holding a balloon off the stage decorations. Everywhere at once.
const TOMATO = tone('#ec8466', '#cc4732', '#8a2618');
const FROCK = tone('#e9d27a', '#c9ae4c', '#8f7a2a');

const cousin: Suspect = {
  neutral: { eyes: 'open', brows: 'raised', mouth: 'cheese', gaze: { x: 1.4, y: -0.4 } },
  head: { l: 28, r: 92, top: 38, y: 72 },
  draw: ({ ids, face }) => (
    <>
      <defs>
        <BodyGradient id={ids('tomato')} t={TOMATO} />
      </defs>
      {/* the balloon and its string */}
      <path d="M96 44 Q90 62 98 78 Q104 92 96 104" stroke={INK} strokeWidth="1.4" fill="none" />
      <Blob d="M96 44 C84 42 82 26 86 18 C90 8 104 8 107 18 C110 28 106 42 96 44Z" fill="#d98aa0" />
      <path d="M93 44 L96 48 L99 44Z" fill="#d98aa0" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <Glint x={90} y={20} rx={3} ry={5} rot={20} o={0.45} />
      <Clothes d="M20 124 C21 112 30 104 42 102 C50 106 70 106 78 102 C90 104 99 112 100 124Z" t={FROCK} id={ids('frock')} />
      <path d="M42 104 Q60 114 78 104" stroke={FROCK.lo} strokeWidth="1.6" fill="none" />
      <Blob d="M60 40 C81 40 93 54 93 73 C93 93 79 106 60 106 C41 106 27 93 27 73 C27 54 39 40 60 40Z" fill={url(ids, 'tomato')} />
      <Glint x={42} y={54} rx={7} ry={3.4} o={0.4} />
      {/* calyx */}
      <Blob d="M60 46 L46 40 L55 40 L48 30 L59 37 L62 26 L66 37 L76 30 L70 40 L78 41Z" fill={LEAF.mid} w={2} />
      <path d="M61 30 Q62 24 66 22" stroke={LEAF.lo} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {/* ribbons */}
      {([
        [30, 56, -1],
        [90, 56, 1],
      ] as const).map(([x, y, s]) => (
        <g key={x}>
          <path d={`M${x} ${y} L${x - 9 * s} ${y - 7} L${x - 9 * s} ${y + 7}Z M${x} ${y} L${x + 7 * s} ${y - 8} L${x + 8 * s} ${y + 5}Z`} fill={FROCK.hi} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx={x} cy={y} r="2.4" fill={FROCK.mid} stroke={INK} strokeWidth="1.4" />
        </g>
      ))}
      {face({ x: 61, y: 70, spread: 10, r: 7.8, lid: TOMATO.mid, mouthY: 88, mouthW: 13, cheek: '#f0a090' })}
      <Mitten x={96} y={106} t={TOMATO} thumbLeft />
    </>
  ),
};

export const SHAADI_CAST: Record<string, Suspect> = { chachi, dj_bunty, photographer, best_friend, caterer, horse, cousin };
