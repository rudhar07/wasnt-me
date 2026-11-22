import type { Case } from '../src/types';

/**
 * Case #2: Who Ate My Maggi?
 * The last packet of instant noodles vanished from your hostel cupboard overnight.
 */
export const maggi: Case = {
  id: 'maggi',
  title: 'Who Ate My Maggi?',
  story:
    'The last packet of Maggi was in your cupboard at lights-out. By morning there was an empty wrapper and a lot of innocent faces. Find out who, how, where and when.',
  categories: [
    {
      id: 'who',
      label: 'Who',
      optional: false,
      clueForms: { is: 'it was {ref}', isNot: "it wasn't {ref}" },
      attributes: [
        {
          id: 'night_owl',
          question: 'Was the culprit awake after midnight?',
          clue: {
            yes: 'the culprit is definitely a night owl.',
            no: 'the culprit was asleep by midnight, apparently.',
          },
        },
        {
          id: 'has_key',
          question: 'Did the culprit have a key to your room?',
          clue: {
            yes: 'whoever did it had a key. No lock was forced.',
            no: 'the culprit had no key. They got in some other way.',
          },
        },
      ],
      cards: [
        { id: 'roommate', name: 'The Roommate', short: 'Roommate', emoji: '🛏️', phrase: 'The Roommate', ref: 'the Roommate', attrs: { night_owl: true, has_key: true } },
        { id: 'warden', name: 'The Warden', short: 'Warden', emoji: '👮', phrase: 'The Warden', ref: 'the Warden', attrs: { night_owl: false, has_key: true } },
        { id: 'gym_bro', name: 'The Gym Bro', short: 'Gym Bro', emoji: '💪', phrase: 'The Gym Bro', ref: 'the Gym Bro', attrs: { night_owl: false, has_key: false } },
        { id: 'topper', name: 'The Class Topper', short: 'Topper', emoji: '🤓', phrase: 'The Class Topper', ref: 'the Class Topper', attrs: { night_owl: true, has_key: false } },
        { id: 'senior', name: 'The Final-Year Senior', short: 'Senior', emoji: '🎓', phrase: 'The Final-Year Senior', ref: 'the Final-Year Senior', attrs: { night_owl: false, has_key: true } },
        { id: 'cat', name: 'The Hostel Cat', short: 'Hostel Cat', emoji: '🐈', phrase: 'The Hostel Cat', ref: 'the Hostel Cat', attrs: { night_owl: true, has_key: false } },
      ],
    },
    {
      id: 'how',
      label: 'How',
      optional: false,
      clueForms: { is: 'someone {phrase}', isNot: 'nobody {phrase}' },
      attributes: [
        {
          id: 'cooked',
          question: 'Was the Maggi actually cooked?',
          clue: {
            yes: 'someone definitely cooked it. The whole corridor smelled of tastemaker.',
            no: 'it was never cooked. No pot, no kettle, no smell.',
          },
        },
        {
          id: 'evidence',
          question: 'Was the wrapper left behind?',
          clue: {
            yes: 'the empty wrapper was left right there, like a calling card.',
            no: 'there was no wrapper anywhere. Whoever did it cleaned up.',
          },
        },
      ],
      cards: [
        { id: 'kettle', name: 'Cooked it in the electric kettle', short: 'Kettle', emoji: '🫖', phrase: 'cooked it in the electric kettle', ref: 'the electric kettle', attrs: { cooked: true, evidence: true } },
        { id: 'raw', name: 'Crunched it raw like chips', short: 'Raw crunch', emoji: '🥨', phrase: 'crunched it raw like chips', ref: 'the raw crunch', attrs: { cooked: false, evidence: true } },
        { id: 'mess_stove', name: 'Borrowed the mess stove', short: 'Mess stove', emoji: '🔥', phrase: 'borrowed the mess stove', ref: 'the mess stove', attrs: { cooked: true, evidence: false } },
        { id: 'swap', name: 'Swapped it for an empty packet', short: 'Packet swap', emoji: '🎭', phrase: 'swapped it for an empty packet', ref: 'the packet swap', attrs: { cooked: false, evidence: false } },
        { id: 'mug', name: 'Microwaved it in a mug', short: 'Mug', emoji: '☕', phrase: 'microwaved it in a mug', ref: 'the mug', attrs: { cooked: true, evidence: false } },
        { id: 'traded', name: 'Traded it for a cutting chai', short: 'Chai trade', emoji: '🤝', phrase: 'traded it for a cutting chai', ref: 'the chai trade', attrs: { cooked: false, evidence: true } },
      ],
    },
    {
      id: 'where',
      label: 'Where',
      optional: false,
      clueForms: { is: 'it happened {phrase}', isNot: "it wasn't {phrase}" },
      attributes: [
        {
          id: 'indoors',
          question: 'Did it happen indoors?',
          clue: {
            yes: 'it happened inside the hostel building.',
            no: 'it happened outside, under the open sky.',
          },
        },
        {
          id: 'cctv',
          question: 'Was it somewhere with a CCTV camera?',
          clue: {
            yes: 'the CCTV caught a blurry shape. Useless, but it was there.',
            no: 'no camera covers the spot where it happened.',
          },
        },
      ],
      cards: [
        { id: 'room_204', name: 'Room 204', short: 'Room 204', emoji: '🚪', phrase: 'in Room 204', ref: 'Room 204', attrs: { indoors: true, cctv: false } },
        { id: 'common_room', name: 'Common Room', short: 'Common Room', emoji: '📺', phrase: 'in the Common Room', ref: 'the Common Room', attrs: { indoors: true, cctv: true } },
        { id: 'mess_kitchen', name: 'Mess Kitchen', short: 'Mess Kitchen', emoji: '🍳', phrase: 'in the Mess Kitchen', ref: 'the Mess Kitchen', attrs: { indoors: true, cctv: true } },
        { id: 'terrace', name: 'Terrace', short: 'Terrace', emoji: '🌃', phrase: 'on the Terrace', ref: 'the Terrace', attrs: { indoors: false, cctv: false } },
        { id: 'library_steps', name: 'Library Steps', short: 'Library Steps', emoji: '📚', phrase: 'on the Library Steps', ref: 'the Library Steps', attrs: { indoors: false, cctv: true } },
        { id: 'cycle_stand', name: 'Cycle Stand', short: 'Cycle Stand', emoji: '🚲', phrase: 'at the Cycle Stand', ref: 'the Cycle Stand', attrs: { indoors: false, cctv: false } },
      ],
    },
    {
      id: 'when',
      label: 'When',
      optional: true,
      clueForms: { is: 'it was {phrase}', isNot: "it wasn't {phrase}" },
      attributes: [
        {
          id: 'late_night',
          question: 'Was it late at night?',
          clue: {
            yes: 'it happened deep into the night.',
            no: 'it happened at a perfectly respectable hour.',
          },
        },
        {
          id: 'exam_week',
          question: 'Was it during exam week?',
          clue: {
            yes: 'exams were on. Stress eating is a real thing.',
            no: 'no exams were on. Pure greed.',
          },
        },
      ],
      cards: [
        { id: 'lights_out', name: 'Lights-Out (10 PM)', short: 'Lights-Out', emoji: '💡', phrase: 'at Lights-Out', ref: 'Lights-Out', attrs: { late_night: false, exam_week: false } },
        { id: 'midnight', name: 'Midnight Snack Hour (12:30 AM)', short: 'Midnight', emoji: '🌙', phrase: 'during Midnight Snack Hour', ref: 'Midnight Snack Hour', attrs: { late_night: true, exam_week: false } },
        { id: 'exam_cram', name: 'The 3 AM Exam Cram', short: '3 AM cram', emoji: '📖', phrase: 'during the 3 AM Exam Cram', ref: 'the 3 AM Exam Cram', attrs: { late_night: true, exam_week: true } },
        { id: 'breakfast', name: 'Mid-sem Breakfast (8 AM)', short: 'Breakfast', emoji: '🥞', phrase: 'at the Mid-sem Breakfast', ref: 'the Mid-sem Breakfast', attrs: { late_night: false, exam_week: true } },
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
  clueSenders: ['@warden-desk', '@mess-uncle', '@floor-group', '@security-bhaiya', '@cupboard-cam', '@lost-and-found'],
};
