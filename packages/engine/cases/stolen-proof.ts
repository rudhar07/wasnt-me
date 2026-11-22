import type { Case } from '../src/types';

/**
 * Case #3: The Stolen Proof
 * The night before the big conference, a handwritten proof vanished from the maths department.
 */
export const stolenProof: Case = {
  id: 'stolen-proof',
  title: 'The Stolen Proof',
  story:
    'The night before the big conference, the only copy of a handwritten proof of a famous conjecture vanished from the maths department. No proof, no paper, no glory. Find out who, how, where and when.',
  categories: [
    {
      id: 'who',
      label: 'Who',
      optional: false,
      clueForms: { is: 'it was {ref}', isNot: "it wasn't {ref}" },
      attributes: [
        {
          id: 'staff',
          question: 'Was the thief on the department staff?',
          clue: {
            yes: 'the thief draws a salary from this department.',
            no: "the thief isn't on the department payroll.",
          },
        },
        {
          id: 'understands',
          question: 'Could the thief actually follow the proof?',
          clue: {
            yes: 'the thief knew exactly what they were stealing.',
            no: "the thief couldn't follow a single line of it.",
          },
        },
      ],
      cards: [
        { id: 'professor', name: 'The Professor', short: 'Professor', emoji: '👩‍🏫', phrase: 'The Professor', ref: 'the Professor', attrs: { staff: true, understands: true } },
        { id: 'phd', name: 'The PhD Student', short: 'PhD Student', emoji: '🧑‍🔬', phrase: 'The PhD Student', ref: 'the PhD Student', attrs: { staff: false, understands: true } },
        { id: 'rival', name: 'The Visiting Rival', short: 'Rival', emoji: '🕴️', phrase: 'The Visiting Rival', ref: 'the Visiting Rival', attrs: { staff: false, understands: true } },
        { id: 'head', name: 'The Head of Department', short: 'Head', emoji: '🏛️', phrase: 'The Head of Department', ref: 'the Head of Department', attrs: { staff: true, understands: false } },
        { id: 'librarian', name: 'The Librarian', short: 'Librarian', emoji: '🗃️', phrase: 'The Librarian', ref: 'the Librarian', attrs: { staff: true, understands: false } },
        { id: 'undergrad', name: 'The Undergrad', short: 'Undergrad', emoji: '🎒', phrase: 'The Undergrad', ref: 'the Undergrad', attrs: { staff: false, understands: false } },
      ],
    },
    {
      id: 'how',
      label: 'How',
      optional: false,
      clueForms: { is: 'someone {phrase}', isNot: 'nobody {phrase}' },
      attributes: [
        {
          id: 'digital',
          question: 'Was it done with a device?',
          clue: {
            yes: 'a gadget was involved. Somebody check the battery logs.',
            no: 'no devices were involved. Old-school theft.',
          },
        },
        {
          id: 'trace',
          question: 'Did the theft leave a trace?',
          clue: {
            yes: 'it left a trace, if you know where to look.',
            no: 'it was clean. Not a smudge, not a file, nothing.',
          },
        },
      ],
      cards: [
        { id: 'photo', name: 'Photographed the whiteboard', short: 'Photo', emoji: '📸', phrase: 'photographed the whiteboard', ref: 'the photo of the whiteboard', attrs: { digital: true, trace: false } },
        { id: 'usb', name: 'Copied it to a USB stick', short: 'USB stick', emoji: '💾', phrase: 'copied it to a USB stick', ref: 'the USB stick', attrs: { digital: true, trace: true } },
        { id: 'email', name: 'Emailed it to themselves', short: 'Email', emoji: '📧', phrase: 'emailed it to themselves', ref: 'the email', attrs: { digital: true, trace: true } },
        { id: 'swap', name: 'Swapped the notebook', short: 'Notebook swap', emoji: '📓', phrase: 'swapped the notebook', ref: 'the notebook swap', attrs: { digital: false, trace: false } },
        { id: 'erase', name: 'Wiped the blackboard', short: 'Wiped board', emoji: '🧽', phrase: 'wiped the blackboard', ref: 'the wiped blackboard', attrs: { digital: false, trace: true } },
        { id: 'book', name: 'Hid it inside a library book', short: 'Library book', emoji: '📕', phrase: 'hid it inside a library book', ref: 'the library book', attrs: { digital: false, trace: false } },
      ],
    },
    {
      id: 'where',
      label: 'Where',
      optional: false,
      clueForms: { is: 'it happened {phrase}', isNot: "it wasn't {phrase}" },
      attributes: [
        {
          id: 'ground_floor',
          question: 'Was it on the ground floor?',
          clue: {
            yes: 'it happened on the ground floor. No stairs were climbed.',
            no: 'it happened off the ground floor. Someone took the stairs.',
          },
        },
        {
          id: 'locked',
          question: 'Is the place locked at night?',
          clue: {
            yes: 'the spot is locked every night. Somebody had access.',
            no: 'the spot is never locked. Anyone could have wandered in.',
          },
        },
      ],
      cards: [
        { id: 'seminar_room', name: 'Seminar Room', short: 'Seminar Room', emoji: '🎓', phrase: 'in the Seminar Room', ref: 'the Seminar Room', attrs: { ground_floor: true, locked: false } },
        { id: 'coffee_corner', name: 'Coffee Corner', short: 'Coffee Corner', emoji: '☕', phrase: 'at the Coffee Corner', ref: 'the Coffee Corner', attrs: { ground_floor: true, locked: false } },
        { id: 'print_room', name: 'Print Room', short: 'Print Room', emoji: '🖨️', phrase: 'in the Print Room', ref: 'the Print Room', attrs: { ground_floor: true, locked: true } },
        { id: 'stacks', name: 'Library Stacks', short: 'Stacks', emoji: '🗄️', phrase: 'in the Library Stacks', ref: 'the Library Stacks', attrs: { ground_floor: false, locked: true } },
        { id: 'office', name: "Professor's Office", short: 'Office', emoji: '🚪', phrase: "in the Professor's Office", ref: "the Professor's Office", attrs: { ground_floor: false, locked: true } },
        { id: 'observatory', name: 'Rooftop Observatory', short: 'Observatory', emoji: '🔭', phrase: 'in the Rooftop Observatory', ref: 'the Rooftop Observatory', attrs: { ground_floor: false, locked: false } },
      ],
    },
    {
      id: 'when',
      label: 'When',
      optional: true,
      clueForms: { is: 'it was {phrase}', isNot: "it wasn't {phrase}" },
      attributes: [
        {
          id: 'daylight',
          question: 'Was it still light outside?',
          clue: {
            yes: 'it happened before sunset.',
            no: 'it happened after dark.',
          },
        },
        {
          id: 'crowded',
          question: 'Was the department full of people?',
          clue: {
            yes: 'the place was packed at the time. Bold move.',
            no: 'the department was nearly deserted at the time.',
          },
        },
      ],
      cards: [
        { id: 'colloquium', name: 'During the Colloquium (4 PM)', short: 'Colloquium', emoji: '🎤', phrase: 'during the Colloquium', ref: 'the Colloquium', attrs: { daylight: true, crowded: true } },
        { id: 'tea_time', name: 'Tea Time (5 PM)', short: 'Tea Time', emoji: '🫖', phrase: 'at Tea Time', ref: 'Tea Time', attrs: { daylight: true, crowded: false } },
        { id: 'dinner', name: 'The Conference Dinner (8 PM)', short: 'Dinner', emoji: '🍷', phrase: 'during the Conference Dinner', ref: 'the Conference Dinner', attrs: { daylight: false, crowded: true } },
        { id: 'all_nighter', name: 'The All-Nighter (2 AM)', short: 'All-Nighter', emoji: '🌙', phrase: 'during the All-Nighter', ref: 'the All-Nighter', attrs: { daylight: false, crowded: false } },
      ],
    },
  ],
  reveal: {
    template: '{who} {how} {where} {when}.',
    headline: 'Q.E.D. The thief has been proven.',
    reportTitle: 'Department memo',
    causeLabel: 'Finding',
    footnote: 'Recommendation: make copies. Of everything. Forever.',
  },
  chatChannel: '#maths-dept',
  clueSenders: ['@dept-admin', '@night-porter', '@grad-lounge', '@coffee-machine', '@preprint-bot', '@security-desk'],
};
