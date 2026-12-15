import type { Case } from '../src/types';

/**
 * Case #2: Who Ate My Maggi?
 * The last packet of instant noodles vanished from your hostel cupboard between one evening and the next breakfast.
 */
export const maggi: Case = {
  id: 'maggi',
  title: 'Who Ate My Maggi?',
  story:
    'The last packet of Maggi was in your cupboard yesterday evening. By the end of breakfast it was gone, and all you got was a lot of innocent faces. Find out who, how, where and when.',
  categories: [
    {
      id: 'who',
      label: 'Who',
      optional: false,
      clueForms: { is: 'it was {ref}', isNot: "it wasn't {ref}", oneOf: "it was {list}" },
      attributes: [
        {
          id: 'night_owl',
          question: 'Was the culprit awake after midnight?',
          label: "awake after midnight",
          clue: {
            yes: 'the culprit is definitely a night owl.',
            no: 'the culprit was asleep by midnight, apparently.',
          },
          fact: { yes: "the culprit is a night owl", no: "the culprit was asleep by midnight" },
        },
        {
          id: 'has_key',
          question: 'Did the culprit have a key to your room?',
          label: "had a key",
          clue: {
            yes: 'whoever did it had a key. No lock was forced.',
            no: 'the culprit had no key. They got in some other way.',
          },
          fact: { yes: "the culprit had a key to your room", no: "the culprit had no key to your room" },
        },
        {
          id: 'food_borrower',
          question: "Has the culprit 'borrowed' food before?",
          label: "known food 'borrower'",
          clue: {
            yes: "the culprit has 'borrowed' food before. Repeat offender.",
            no: "the culprit has a clean record. First offence, if it was them.",
          },
          fact: { yes: "the culprit has 'borrowed' food before", no: "the culprit has a clean record" },
        },
        {
          id: 'same_floor',
          question: "Does the culprit live on your floor?",
          label: "lives on your floor",
          clue: {
            yes: "the culprit lives on your floor. Close to home, yaar.",
            no: "the culprit doesn't even live on your floor.",
          },
          fact: { yes: "the culprit lives on your floor", no: "the culprit doesn't live on your floor" },
        },
      ],
      cards: [
        { id: 'roommate', name: 'The Roommate', short: 'Roommate', emoji: '🛏️', phrase: 'The Roommate', ref: 'the Roommate', riddle: 'the one who sleeps three feet from your bed', attrs: { night_owl: true, has_key: true, food_borrower: true, same_floor: true } },
        { id: 'warden', name: 'The Warden', short: 'Warden', emoji: '👮', phrase: 'The Warden', ref: 'the Warden', riddle: 'the one with the register and the curfew', attrs: { night_owl: false, has_key: true, food_borrower: false, same_floor: false } },
        { id: 'gym_bro', name: 'The Gym Bro', short: 'Gym Bro', emoji: '💪', phrase: 'The Gym Bro', ref: 'the Gym Bro', riddle: 'the one who counts the protein in every meal', attrs: { night_owl: false, has_key: false, food_borrower: true, same_floor: true } },
        { id: 'topper', name: 'The Class Topper', short: 'Topper', emoji: '🤓', phrase: 'The Class Topper', ref: 'the Class Topper', riddle: 'the one whose notes the whole floor photocopies', attrs: { night_owl: true, has_key: false, food_borrower: false, same_floor: true } },
        { id: 'senior', name: 'The Final-Year Senior', short: 'Senior', emoji: '🎓', phrase: 'The Final-Year Senior', ref: 'the Final-Year Senior', riddle: 'the one with one semester left and too many opinions', attrs: { night_owl: false, has_key: true, food_borrower: false, same_floor: false } },
        { id: 'cat', name: 'The Hostel Cat', short: 'Hostel Cat', emoji: '🐈', phrase: 'The Hostel Cat', ref: 'the Hostel Cat', riddle: 'the one who walks in on four paws', attrs: { night_owl: true, has_key: false, food_borrower: true, same_floor: false } },
        { id: 'fresher', name: 'The Fresher', short: 'Fresher', emoji: '🎒', phrase: 'The Fresher', ref: 'the Fresher', riddle: 'the one who still thinks the mess food is tasty', attrs: { night_owl: true, has_key: false, food_borrower: true, same_floor: true }, extra: true },
      ],
    },
    {
      id: 'how',
      label: 'How',
      optional: false,
      clueForms: { is: 'someone {phrase}', isNot: 'nobody {phrase}', oneOf: "it came down to {list}" },
      attributes: [
        {
          id: 'cooked',
          question: 'Was the Maggi actually cooked?',
          label: "actually cooked",
          clue: {
            yes: 'someone definitely cooked it. The whole corridor smelled of tastemaker.',
            no: 'it was never cooked. No pot, no kettle, no smell.',
          },
          fact: { yes: "the Maggi got cooked", no: "the Maggi was never cooked" },
        },
        {
          id: 'evidence',
          question: 'Was the wrapper left behind?',
          label: "wrapper left behind",
          clue: {
            yes: 'the empty wrapper was left right there, like a calling card.',
            no: 'there was no wrapper anywhere. Whoever did it cleaned up.',
          },
          fact: { yes: "the wrapper was left behind", no: "the wrapper vanished too" },
        },
        {
          id: 'noisy',
          question: "Did it make a noise?",
          label: "made a noise",
          clue: {
            yes: "it made a racket. Half the corridor heard something.",
            no: "it was done in total silence.",
          },
          fact: { yes: "it made a noise", no: "it was done in silence" },
        },
        {
          id: 'accomplice',
          question: "Did it need a second person?",
          label: "needed a second person",
          clue: {
            yes: "it took two people. Somebody had help.",
            no: "it was a solo job. No help needed.",
          },
          fact: { yes: "somebody had help", no: "it was a solo job" },
        },
      ],
      cards: [
        { id: 'kettle', name: 'Cooked it in the electric kettle', short: 'Kettle', emoji: '🫖', phrase: 'cooked it in the electric kettle', ref: 'the electric kettle', riddle: 'the gadget meant only for boiling chai water', attrs: { cooked: true, evidence: true, noisy: true, accomplice: false } },
        { id: 'raw', name: 'Crunched it raw like chips', short: 'Raw crunch', emoji: '🥨', phrase: 'crunched it raw like chips', ref: 'the raw crunch', riddle: 'the dry no-cook munch', attrs: { cooked: false, evidence: true, noisy: true, accomplice: false } },
        { id: 'mess_stove', name: 'Borrowed the mess stove', short: 'Mess stove', emoji: '🔥', phrase: 'borrowed the mess stove', ref: 'the mess stove', riddle: 'the big burner borrowed from downstairs', attrs: { cooked: true, evidence: false, noisy: true, accomplice: true } },
        { id: 'swap', name: 'Swapped it for a cheaper brand', short: 'Packet swap', emoji: '🎭', phrase: 'swapped it for a cheaper brand', ref: 'the packet swap', riddle: 'the sneaky switch to a no-name brand', attrs: { cooked: false, evidence: false, noisy: false, accomplice: true } },
        { id: 'mug', name: 'Microwaved it in a mug', short: 'Mug', emoji: '☕', phrase: 'microwaved it in a mug', ref: 'the mug', riddle: 'the cup that went in for ninety seconds', attrs: { cooked: true, evidence: false, noisy: false, accomplice: false } },
        { id: 'traded', name: 'Traded it for a cutting chai', short: 'Chai trade', emoji: '🤝', phrase: 'traded it for a cutting chai', ref: 'the chai trade', riddle: 'the deal struck at the tapri', attrs: { cooked: false, evidence: true, noisy: false, accomplice: true } },
        { id: 'iron', name: 'Cooked it on the clothes iron', short: 'Clothes iron', emoji: '👕', phrase: 'cooked it on the clothes iron', ref: 'the clothes iron', riddle: 'the hot gadget meant for creased shirts', attrs: { cooked: true, evidence: true, noisy: false, accomplice: true }, extra: true },
      ],
    },
    {
      id: 'where',
      label: 'Where',
      optional: false,
      clueForms: { is: 'it happened {phrase}', isNot: "it wasn't {phrase}", oneOf: "the scene was {list}", riddle: { is: 'the scene was {ref}', isNot: "the scene wasn't {ref}" } },
      attributes: [
        {
          id: 'indoors',
          question: 'Did it happen indoors?',
          label: "indoors",
          clue: {
            yes: 'it happened inside the hostel building.',
            no: 'it happened outside, under the open sky.',
          },
          fact: { yes: "it happened indoors", no: "it happened outdoors" },
        },
        {
          id: 'cctv',
          question: 'Was it somewhere with a CCTV camera?',
          label: "CCTV camera",
          clue: {
            yes: 'the CCTV caught a blurry shape. Useless, but it was there.',
            no: 'no camera covers the spot where it happened.',
          },
          fact: { yes: "a CCTV camera covers the spot", no: "no camera covers the spot" },
        },
        {
          id: 'warden_round',
          question: "Is it on the warden's night round?",
          label: "on the warden's round",
          clue: {
            yes: "the spot is on the warden's night round. Risky.",
            no: "the warden never checks that spot at night.",
          },
          fact: { yes: "the spot is on the warden's round", no: "the warden never checks the spot" },
        },
        {
          id: 'mosquitoes',
          question: "Were there mosquitoes there?",
          label: "mosquito zone",
          clue: {
            yes: "the culprit came back covered in mosquito bites.",
            no: "not one mosquito bite on anyone. Wherever it was, the mosquitoes stayed away.",
          },
          fact: { yes: "the spot is full of mosquitoes", no: "the spot has no mosquitoes" },
        },
      ],
      cards: [
        { id: 'room_204', name: 'Room 204', short: 'Room 204', emoji: '🚪', phrase: 'in Room 204', ref: 'Room 204', riddle: 'the room four doors along on the second floor', attrs: { indoors: true, cctv: false, warden_round: false, mosquitoes: false } },
        { id: 'common_room', name: 'Common Room', short: 'Common Room', emoji: '📺', phrase: 'in the Common Room', ref: 'the Common Room', riddle: 'the room with the shared TV and the fight over the remote', attrs: { indoors: true, cctv: true, warden_round: true, mosquitoes: false } },
        { id: 'mess_kitchen', name: 'Mess Kitchen', short: 'Mess Kitchen', emoji: '🍳', phrase: 'in the Mess Kitchen', ref: 'the Mess Kitchen', riddle: 'the place where the dal is made in giant pots', attrs: { indoors: true, cctv: true, warden_round: false, mosquitoes: true } },
        { id: 'terrace', name: 'Terrace', short: 'Terrace', emoji: '🌃', phrase: 'on the Terrace', ref: 'the Terrace', riddle: 'the open roof where the clothes dry', attrs: { indoors: false, cctv: false, warden_round: true, mosquitoes: true } },
        { id: 'library_steps', name: 'Library Steps', short: 'Library Steps', emoji: '📚', phrase: 'on the Library Steps', ref: 'the Library Steps', riddle: 'the steps outside the quietest building on campus', attrs: { indoors: false, cctv: true, warden_round: false, mosquitoes: false } },
        { id: 'cycle_stand', name: 'Cycle Stand', short: 'Cycle Stand', emoji: '🚲', phrase: 'at the Cycle Stand', ref: 'the Cycle Stand', riddle: 'the row of chained-up two-wheelers', attrs: { indoors: false, cctv: false, warden_round: true, mosquitoes: true } },
        { id: 'laundry', name: 'Laundry Room', short: 'Laundry Room', emoji: '🧺', phrase: 'in the Laundry Room', ref: 'the Laundry Room', riddle: 'the room that hums with spin cycles', attrs: { indoors: true, cctv: false, warden_round: true, mosquitoes: true }, extra: true },
      ],
    },
    {
      id: 'when',
      label: 'When',
      optional: true,
      ordered: true,
      clueForms: { is: 'it was {phrase}', isNot: "it wasn't {phrase}", oneOf: "it happened around {list}" },
      attributes: [
        {
          id: 'late_night',
          question: 'Was it late at night?',
          label: "late at night",
          clue: {
            yes: 'it happened deep into the night.',
            no: 'it happened at a perfectly respectable hour.',
          },
          fact: { yes: "it was late at night", no: "it was at a respectable hour" },
        },
        {
          id: 'exam_week',
          question: 'Was it during exam week?',
          label: "exam week",
          clue: {
            yes: 'exams were on. Stress eating is a real thing.',
            no: 'no exams were on. Pure greed.',
          },
          fact: { yes: "it was exam week", no: "no exams were on" },
        },
        {
          id: 'wifi_down',
          question: "Was the hostel Wi-Fi down?",
          label: "Wi-Fi down",
          clue: {
            yes: "the Wi-Fi was down, so nobody was distracted by their phone.",
            no: "the Wi-Fi was working fine. Everyone was scrolling.",
          },
          fact: { yes: "the Wi-Fi was down", no: "the Wi-Fi was up" },
        },
        {
          id: 'dark_outside',
          question: "Was it dark outside?",
          label: "dark outside",
          clue: {
            yes: "it was pitch dark outside.",
            no: "it was still light outside. Brave.",
          },
          fact: { yes: "it was dark outside", no: "the sun was up" },
        },
      ],
      cards: [
        { id: 'sports_hour', name: 'Sports Hour (6 PM)', short: 'Sports Hour', emoji: '⚽', phrase: 'during Sports Hour', ref: 'Sports Hour', riddle: 'the evening hour on the cricket ground', attrs: { late_night: false, exam_week: false, wifi_down: false, dark_outside: false }, extra: true },
        { id: 'lights_out', name: 'Lights-Out (10 PM)', short: 'Lights-Out', emoji: '💡', phrase: 'at Lights-Out', ref: 'Lights-Out', riddle: 'the moment the corridor bulbs go dark', attrs: { late_night: false, exam_week: false, wifi_down: true, dark_outside: true } },
        { id: 'midnight', name: 'Midnight Snack Hour (12:30 AM)', short: 'Midnight', emoji: '🌙', phrase: 'during Midnight Snack Hour', ref: 'Midnight Snack Hour', riddle: 'the half-past-twelve snack hunt', attrs: { late_night: true, exam_week: false, wifi_down: false, dark_outside: true } },
        { id: 'exam_cram', name: 'The 3 AM Exam Cram', short: '3 AM cram', emoji: '📖', phrase: 'during the 3 AM Exam Cram', ref: 'the 3 AM Exam Cram', riddle: 'the small-hours panic over the syllabus', attrs: { late_night: true, exam_week: true, wifi_down: true, dark_outside: true } },
        { id: 'breakfast', name: 'Mid-sem Breakfast (8 AM)', short: 'Breakfast', emoji: '🥞', phrase: 'at the Mid-sem Breakfast', ref: 'the Mid-sem Breakfast', riddle: 'the poha-and-chai rush before the paper', attrs: { late_night: false, exam_week: true, wifi_down: false, dark_outside: false } },
      ],
    },
  ],
  reveal: {
    template: '{who} {how} {where} {when}.',
    headline: 'Case closed. Somebody owes you a packet.',
    reportTitle: 'Hostel complaint',
    causeLabel: 'Verdict',
    footnote: 'Remedy: one packet of Maggi, plus interest (two packets).',
  },
  chatChannel: '#floor-3-group',
  clueSenders: ['@warden-desk', '@mess-uncle', '@floor-group', '@security-bhaiya', '@cupboard-cam', '@lost-and-found', "@chai-tapri", "@mummy", "@night-canteen"],
  senderVoices: {
    "@warden-desk": { open: ["", "Per the register, ", "Official notice: "], close: ["", " Lights out means lights out."] },
    "@mess-uncle": { open: ["", "Arre, listen: ", "From the mess counter: "], close: ["", " Eat in the mess next time."] },
    "@floor-group": { open: ["", "guys guys guys, ", "not to start drama, but "], close: ["", " Screenshot this.", " Delete after reading."] },
    "@security-bhaiya": { open: ["", "Saw it on my round: ", "Bhaiya here, "], close: ["", " Gate closes at 10, remember."] },
    "@cupboard-cam": { open: ["", "[motion detected] ", "[clip 03:12] "], close: ["", " (Low light. Grainy.)"] },
    "@lost-and-found": { open: ["", "Item logged: ", "Found something: "], close: ["", " Claim it at the desk."] },
    "@chai-tapri": { open: ["", "Over a cutting chai: ", "Arre yaar, "], close: ["", " Chai’s on you if this helps."] },
    "@mummy": { open: ["", "Beta, ", "Did you eat? Also, "], close: ["", " And eat something proper.", " Call me back."] },
    "@night-canteen": { open: ["", "Night canteen gossip: ", "Between orders: "], close: ["", " Kitchen closes at 2."] },
  },
};
