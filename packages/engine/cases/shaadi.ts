import type { Case } from '../src/types';

/**
 * Case #4: Shaadi Scandal
 * Sharma weds Verma. Somebody ruined the five-tier wedding cake, and four hundred guests saw nothing.
 */
export const shaadi: Case = {
  id: 'shaadi',
  title: 'Shaadi Scandal',
  story:
    'Sharma weds Verma. Five tiers of pineapple cake, ordered from the best bakery in Delhi and guarded like the family jewellery. By the end of the shaadi it was a ruin, and suddenly everybody was very busy. Find out who, how, where and when.',
  categories: [
    {
      id: 'who',
      label: 'Who',
      optional: false,
      clueForms: { is: 'it was {ref}', isNot: "it wasn't {ref}", oneOf: 'it was {list}' },
      attributes: [
        {
          id: 'hired',
          question: 'Was the culprit hired for the wedding?',
          label: 'hired for the wedding',
          clue: {
            yes: 'the culprit was on the payroll. Hired help, paid half in advance.',
            no: "the culprit wasn't hired. Here for the free food, like everyone else.",
          },
          fact: { yes: 'the culprit was hired for the wedding', no: "the culprit wasn't hired help" },
        },
        {
          id: 'sweet_tooth',
          question: 'Does the culprit have a sweet tooth?',
          label: 'sweet tooth',
          clue: {
            yes: 'the culprit has a serious sweet tooth. Three gulab jamuns, minimum.',
            no: "the culprit doesn't even like sweets. Suspicious, yaar.",
          },
          fact: { yes: 'the culprit has a sweet tooth', no: "the culprit doesn't like sweets" },
        },
        {
          id: 'dancer',
          question: 'Did the culprit dance at the baraat?',
          label: 'danced at the baraat',
          clue: {
            yes: 'the culprit danced at the baraat. Full naagin dance, no shame.',
            no: 'the culprit never danced. Not one step, not even for the dhol.',
          },
          fact: { yes: 'the culprit danced at the baraat', no: 'the culprit never danced' },
        },
        {
          id: 'backstage',
          question: 'Could the culprit walk into the kitchen tent?',
          label: 'kitchen-tent access',
          clue: {
            yes: 'the culprit could walk into the kitchen tent and nobody would stop them.',
            no: 'the culprit was never allowed anywhere near the kitchen tent.',
          },
          fact: { yes: 'the culprit could get into the kitchen tent', no: "the culprit couldn't get into the kitchen tent" },
        },
      ],
      cards: [
        { id: 'chachi', name: 'Chachi', short: 'Chachi', emoji: '👵', phrase: 'Chachi', ref: 'Chachi', riddle: "Papa's younger brother's wife", attrs: { hired: false, sweet_tooth: true, dancer: true, backstage: true } },
        { id: 'dj_bunty', name: 'DJ Bunty', short: 'DJ Bunty', emoji: '🎧', phrase: 'DJ Bunty', ref: 'DJ Bunty', riddle: 'the guy who played the same Punjabi track on loop', attrs: { hired: true, sweet_tooth: false, dancer: true, backstage: false } },
        { id: 'photographer', name: 'The Photographer Uncle', short: 'Photo Uncle', emoji: '📷', phrase: 'The Photographer Uncle', ref: 'the Photographer Uncle', riddle: 'the uncle behind the big lens', attrs: { hired: true, sweet_tooth: true, dancer: false, backstage: true } },
        { id: 'best_friend', name: "The Groom's Best Friend", short: 'Best Friend', emoji: '🕺', phrase: "The Groom's Best Friend", ref: "the Groom's Best Friend", riddle: 'the dost who planned the bachelor party', attrs: { hired: false, sweet_tooth: true, dancer: true, backstage: false } },
        { id: 'caterer', name: 'The Caterer', short: 'Caterer', emoji: '👨‍🍳', phrase: 'The Caterer', ref: 'the Caterer', riddle: 'the one in charge of paneer for five hundred', attrs: { hired: true, sweet_tooth: false, dancer: false, backstage: true } },
        { id: 'horse', name: 'The Baraat Horse', short: 'Horse', emoji: '🐎', phrase: 'The Baraat Horse', ref: 'the Baraat Horse', riddle: 'the one in the sequinned saddle', attrs: { hired: true, sweet_tooth: true, dancer: true, backstage: false } },
        { id: 'cousin', name: 'The Little Cousin', short: 'Cousin', emoji: '🧒', phrase: 'The Little Cousin', ref: 'the Little Cousin', riddle: 'the chhotu running under every table', attrs: { hired: false, sweet_tooth: true, dancer: false, backstage: true }, extra: true },
      ],
    },
    {
      id: 'how',
      label: 'How',
      optional: false,
      clueForms: { is: 'someone {phrase}', isNot: 'nobody {phrase}', oneOf: 'it came down to {list}' },
      attributes: [
        {
          id: 'on_video',
          question: 'Was it caught on video?',
          label: 'caught on video',
          clue: {
            yes: "it's on video. Somebody's reel already has two thousand views.",
            no: 'not one camera caught it. At an Indian wedding. Unbelievable.',
          },
          fact: { yes: 'it was caught on video', no: 'no camera caught it' },
        },
        {
          id: 'on_purpose',
          question: 'Was it done on purpose?',
          label: 'done on purpose',
          clue: {
            yes: 'it was no accident. Somebody planned this, full proper.',
            no: 'it was a pure accident. Nobody meant any harm, apparently.',
          },
          fact: { yes: 'it was done on purpose', no: 'it was an accident' },
        },
        {
          id: 'scene',
          question: 'Did it make a scene?',
          label: 'made a scene',
          clue: {
            yes: 'it made a scene. Even the band stopped playing.',
            no: 'nobody noticed a thing till the cake-cutting.',
          },
          fact: { yes: 'it made a scene', no: 'nobody noticed at the time' },
        },
        {
          id: 'messy',
          question: 'Was there cake everywhere after?',
          label: 'cake everywhere',
          clue: {
            yes: 'there was cake everywhere after. On the floor, on the lehenga, on the pandit-ji.',
            no: 'no mess at all. The cake was ruined, but neatly.',
          },
          fact: { yes: 'there was cake everywhere', no: 'there was no mess' },
        },
      ],
      cards: [
        { id: 'sparkler', name: 'Set it alight with a sparkler', short: 'Sparkler', emoji: '🎇', phrase: 'set the cake alight with a sparkler', ref: 'the sparkler', riddle: 'the phuljhadi that got too close', attrs: { on_video: true, on_purpose: false, scene: true, messy: false } },
        { id: 'shove', name: 'Shoved it in the dance-off', short: 'Dance shove', emoji: '💃', phrase: 'shoved the cake over in the dance-off', ref: 'the dance-floor shove', riddle: 'the push in the middle of the naagin dance', attrs: { on_video: true, on_purpose: false, scene: true, messy: true } },
        { id: 'chutney', name: 'Iced it with green chutney', short: 'Chutney', emoji: '🌶️', phrase: 'iced the cake with extra-spicy green chutney', ref: 'the chutney icing', riddle: 'the hari frosting with a kick', attrs: { on_video: false, on_purpose: true, scene: false, messy: false } },
        { id: 'selfie_stick', name: 'Knocked it with a selfie stick', short: 'Selfie stick', emoji: '🤳', phrase: 'knocked the cake over with a selfie stick', ref: 'the selfie stick', riddle: 'the long pole held up for the perfect pic', attrs: { on_video: true, on_purpose: false, scene: false, messy: true } },
        { id: 'sword', name: "Cut it early with the groom's sword", short: 'Sword', emoji: '🗡️', phrase: "cut the cake early with the groom's sword", ref: "the groom's sword", riddle: 'the talwar that cut before the muhurat', attrs: { on_video: false, on_purpose: true, scene: true, messy: false } },
        { id: 'sat_on', name: 'Sat on it by mistake', short: 'Sat on it', emoji: '🪑', phrase: 'sat on the cake by mistake', ref: 'the cake-sitting', riddle: 'the seat nobody should have taken', attrs: { on_video: false, on_purpose: false, scene: false, messy: true } },
        { id: 'tiffin', name: 'Packed a tier into a tiffin', short: 'Tiffin', emoji: '🍱', phrase: 'packed a tier of the cake into a tiffin', ref: 'the tiffin', riddle: 'the steel dabba that went home full', attrs: { on_video: false, on_purpose: true, scene: false, messy: true }, extra: true },
      ],
    },
    {
      id: 'where',
      label: 'Where',
      optional: false,
      clueForms: { is: 'it happened {phrase}', isNot: "it wasn't {phrase}", oneOf: 'the scene was {list}', riddle: { is: 'the scene was {ref}', isNot: "the scene wasn't {ref}" } },
      attributes: [
        {
          id: 'open_air',
          question: 'Was it under the open sky?',
          label: 'open air',
          clue: {
            yes: 'it happened under the open sky. Fairy lights and mosquitoes.',
            no: 'it happened under a roof. Or at least a tent.',
          },
          fact: { yes: 'it happened in the open air', no: 'it happened under a roof' },
        },
        {
          id: 'crowded',
          question: 'Was the spot packed with guests?',
          label: 'packed with guests',
          clue: {
            yes: 'the spot was packed. Four hundred guests and their cousins.',
            no: 'hardly a guest around. Rare, at an Indian wedding.',
          },
          fact: { yes: 'the spot was packed with guests', no: 'hardly a guest was around' },
        },
        {
          id: 'food_nearby',
          question: 'Was there food within reach?',
          label: 'food within reach',
          clue: {
            yes: 'there was food within arm’s reach. Of course there was.',
            no: 'not a single snack in sight. Tragic.',
          },
          fact: { yes: 'there was food within reach', no: 'there was no food nearby' },
        },
        {
          id: 'aunties',
          question: 'Was it in view of the aunties?',
          label: 'in view of the aunties',
          clue: {
            yes: 'it was in full view of the aunties. The whole khandaan knows by now.',
            no: "the aunties didn't see it. Somehow.",
          },
          fact: { yes: 'the aunties had a clear view', no: "the aunties didn't see it" },
        },
      ],
      cards: [
        { id: 'mehendi_tent', name: 'Mehendi Tent', short: 'Mehendi Tent', emoji: '⛺', phrase: 'in the Mehendi Tent', ref: 'the Mehendi Tent', riddle: 'the tent where hands get painted', attrs: { open_air: false, crowded: true, food_nearby: false, aunties: true } },
        { id: 'mandap', name: 'Mandap', short: 'Mandap', emoji: '🪷', phrase: 'at the Mandap', ref: 'the Mandap', riddle: 'the canopy around the sacred fire', attrs: { open_air: true, crowded: true, food_nearby: false, aunties: true } },
        { id: 'buffet', name: 'Buffet Counter', short: 'Buffet', emoji: '🍛', phrase: 'at the Buffet Counter', ref: 'the Buffet Counter', riddle: 'the spot with the chafing dishes and the longest queue', attrs: { open_air: false, crowded: true, food_nearby: true, aunties: true } },
        { id: 'dance_floor', name: 'Dance Floor', short: 'Dance Floor', emoji: '🪩', phrase: 'on the Dance Floor', ref: 'the Dance Floor', riddle: 'the open-air square in front of the speakers', attrs: { open_air: true, crowded: true, food_nearby: false, aunties: false } },
        { id: 'parking', name: 'Parking Lot', short: 'Parking', emoji: '🚗', phrase: 'in the Parking Lot', ref: 'the Parking Lot', riddle: 'the place where the cars and drivers wait', attrs: { open_air: true, crowded: false, food_nearby: true, aunties: false } },
        { id: 'bride_room', name: "Bride's Room", short: "Bride's Room", emoji: '👰', phrase: "in the Bride's Room", ref: "the Bride's Room", riddle: 'the room where the dulhan gets ready', attrs: { open_air: false, crowded: false, food_nearby: true, aunties: true } },
        { id: 'kitchen_tent', name: 'Kitchen Tent', short: 'Kitchen Tent', emoji: '🍳', phrase: 'in the Kitchen Tent', ref: 'the Kitchen Tent', riddle: 'the tent with the giant kadhais', attrs: { open_air: false, crowded: false, food_nearby: true, aunties: false }, extra: true },
      ],
    },
    {
      id: 'when',
      label: 'When',
      optional: true,
      ordered: true,
      clueForms: { is: 'it was {phrase}', isNot: "it wasn't {phrase}", oneOf: 'it happened around {list}' },
      attributes: [
        {
          id: 'daylight',
          question: 'Was the sun up?',
          label: 'sun up',
          clue: {
            yes: 'it happened in broad daylight. Bold.',
            no: 'it happened after dark.',
          },
          fact: { yes: 'the sun was up', no: 'it was after dark' },
        },
        {
          id: 'music',
          question: 'Was the music blasting?',
          label: 'music blasting',
          clue: {
            yes: 'the music was so loud nobody heard a thing.',
            no: 'the music had stopped. You could hear a pin drop. Or a cake.',
          },
          fact: { yes: 'the music was blasting', no: 'the music had stopped' },
        },
        {
          id: 'crying',
          question: 'Was somebody crying at the time?',
          label: 'somebody crying',
          clue: {
            yes: 'somebody was crying at the time. Very emotional, very convenient.',
            no: 'nobody was crying at the time. Not yet, anyway.',
          },
          fact: { yes: 'somebody was crying', no: 'nobody was crying' },
        },
        {
          id: 'sleepy',
          question: 'Was everyone half asleep?',
          label: 'everyone half asleep',
          clue: {
            yes: 'everyone was half asleep. Even the pandit-ji was yawning.',
            no: 'everyone was wide awake and watching.',
          },
          fact: { yes: 'everyone was half asleep', no: 'everyone was wide awake' },
        },
      ],
      cards: [
        { id: 'haldi', name: 'Haldi (11 AM)', short: 'Haldi', emoji: '🌼', phrase: 'during the Haldi', ref: 'the Haldi', riddle: 'the morning everyone got smeared yellow', attrs: { daylight: true, music: true, crying: false, sleepy: false } },
        { id: 'sangeet', name: 'Sangeet Night (9 PM)', short: 'Sangeet', emoji: '🎶', phrase: 'during the Sangeet', ref: 'the Sangeet', riddle: 'the night of rehearsed family dance numbers', attrs: { daylight: false, music: true, crying: true, sleepy: false } },
        { id: 'varmala', name: 'Varmala (11 PM)', short: 'Varmala', emoji: '💐', phrase: 'during the Varmala', ref: 'the Varmala', riddle: 'the moment the garlands were swapped', attrs: { daylight: false, music: true, crying: false, sleepy: false }, extra: true },
        { id: 'pheras', name: 'The Pheras (2 AM)', short: 'Pheras', emoji: '🔥', phrase: 'during the Pheras', ref: 'the Pheras', riddle: 'the seven rounds of the fire', attrs: { daylight: false, music: false, crying: false, sleepy: true } },
        { id: 'vidaai', name: 'Vidaai (6 AM)', short: 'Vidaai', emoji: '🚙', phrase: 'at the Vidaai', ref: 'the Vidaai', riddle: 'the tearful goodbye at dawn', attrs: { daylight: true, music: false, crying: true, sleepy: false } },
      ],
    },
  ],
  reveal: {
    template: '{who} {how} {where} {when}.',
    headline: 'Case closed. The rishta survives. The cake does not.',
    reportTitle: 'Family WhatsApp report',
    causeLabel: 'Verdict of the elders',
    footnote: 'Remedy: a new cake before the reception, a sorry in front of all the aunties, and no sparklers near the buffet. Ever.',
  },
  chatChannel: '#sharma-weds-verma',
  clueSenders: ['@bua-ji', '@family-group', '@dhol-wala', '@tent-house', '@mehendi-didi', '@bride-ki-behen', '@videographer', '@valet-bhaiya', '@halwai'],
  senderVoices: {
    '@bua-ji': { open: ['', 'Beta, listen: ', 'I am not one to gossip, but ', 'Arre, sit, sit, and listen: '], close: ['', ' And when is your shaadi?', ' I told your mummy also.'] },
    '@family-group': { open: ['', 'Forwarded as received: ', 'Good evening ji, ', 'Very important msg: '], close: ['', ' Pls share.', ' Forward to 10 family members.'] },
    '@dhol-wala': { open: ['', 'Between beats: ', 'Saab, ', 'From the baraat: '], close: ['', ' One more song for ₹500?', ' Dhol doesn’t lie.'] },
    '@tent-house': { open: ['', 'Tent-house register: ', 'Per our records, ', 'Supervisor note: '], close: ['', ' Chairs to be returned by Monday.', ' Damages extra.'] },
    '@mehendi-didi': { open: ['', 'While your mehendi dries: ', 'Don’t move your hand, but ', 'Hold still, beta, '], close: ['', ' Darker the colour, deeper the love.', ' Don’t smudge it.'] },
    '@bride-ki-behen': { open: ['', 'omg okay so ', 'not me spilling tea at my own didi’s shaadi, but ', 'ok listen: '], close: ['', ' Don’t tell Didi.', ' I am NOT crying.'] },
    '@videographer': { open: ['', '[drone clip 02:14] ', '[raw footage] ', 'Caught it on the gimbal: '], close: ['', ' (Wedding film out in six months.)', ' (Slow-mo version coming.)'] },
    '@valet-bhaiya': { open: ['', 'From the parking: ', 'Sir, ', 'Saw it from the gate: '], close: ['', ' Also, your car is blocked in.', ' Keys are on the board.'] },
    '@halwai': { open: ['', 'Over the jalebi kadhai: ', 'Arre bhai, ', 'From the sweets counter: '], close: ['', ' Jalebi is still hot, come.', ' My cake would never.'] },
  },
};
