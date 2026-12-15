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
      clueForms: { is: 'it was {ref}', isNot: "it wasn't {ref}", oneOf: "it was {list}" },
      attributes: [
        {
          id: 'staff',
          question: 'Was the thief on the department staff?',
          label: "department staff",
          clue: {
            yes: 'the thief draws a salary from this department.',
            no: "the thief isn't on the department payroll.",
          },
          fact: { yes: "the thief is on the department staff", no: "the thief isn't on the department staff" },
        },
        {
          id: 'understands',
          question: 'Could the thief actually follow the proof?',
          label: "could follow the proof",
          clue: {
            yes: 'the thief knew exactly what they were stealing.',
            no: "the thief couldn't follow a single line of it.",
          },
          fact: { yes: "the thief could follow the proof", no: "the thief couldn't follow the proof" },
        },
        {
          id: 'has_keys',
          question: "Did the thief have keys to the department?",
          label: "had department keys",
          clue: {
            yes: "the thief has a set of department keys.",
            no: "the thief has no department keys. Someone let them in, or they slipped in.",
          },
          fact: { yes: "the thief had department keys", no: "the thief had no keys" },
        },
        {
          id: 'presenting',
          question: "Was the thief presenting at the conference?",
          label: "presenting at the conference",
          clue: {
            yes: "the thief is on the conference programme. Motive, much?",
            no: "the thief isn't presenting anything at the conference.",
          },
          fact: { yes: "the thief is presenting at the conference", no: "the thief isn't presenting" },
        },
      ],
      cards: [
        { id: 'professor', name: 'The Professor', short: 'Professor', emoji: '👩‍🏫', phrase: 'The Professor', ref: 'the Professor', riddle: 'the one with tenure and chalk on every shirt', attrs: { staff: true, understands: true, has_keys: true, presenting: true } },
        { id: 'phd', name: 'The PhD Student', short: 'PhD Student', emoji: '🧑‍🔬', phrase: 'The PhD Student', ref: 'the PhD Student', riddle: 'the one five years into a thesis', attrs: { staff: false, understands: true, has_keys: true, presenting: false } },
        { id: 'rival', name: 'The Visiting Rival', short: 'Rival', emoji: '🕴️', phrase: 'The Visiting Rival', ref: 'the Visiting Rival', riddle: 'the one who came over from the other university', attrs: { staff: false, understands: true, has_keys: false, presenting: true } },
        { id: 'head', name: 'The Head of Department', short: 'Head', emoji: '🏛️', phrase: 'The Head of Department', ref: 'the Head of Department', riddle: 'the one who signs every leave application', attrs: { staff: true, understands: false, has_keys: false, presenting: false } },
        { id: 'librarian', name: 'The Librarian', short: 'Librarian', emoji: '🗃️', phrase: 'The Librarian', ref: 'the Librarian', riddle: 'the one who stamps the due dates', attrs: { staff: true, understands: false, has_keys: true, presenting: false } },
        { id: 'undergrad', name: 'The Undergrad', short: 'Undergrad', emoji: '🎒', phrase: 'The Undergrad', ref: 'the Undergrad', riddle: 'the one in second year just chasing credits', attrs: { staff: false, understands: false, has_keys: false, presenting: true } },
        { id: 'olympiad_kid', name: 'The Olympiad Kid', short: 'Olympiad Kid', emoji: '🏅', phrase: 'The Olympiad Kid', ref: 'the Olympiad Kid', riddle: 'the one with a shelf of medals and no degree yet', attrs: { staff: false, understands: true, has_keys: false, presenting: false }, extra: true },
      ],
    },
    {
      id: 'how',
      label: 'How',
      optional: false,
      clueForms: { is: 'someone {phrase}', isNot: 'nobody {phrase}', oneOf: "it came down to {list}" },
      attributes: [
        {
          id: 'digital',
          question: 'Was it done with a device?',
          label: "used a device",
          clue: {
            yes: 'a gadget was involved. Somebody check the battery logs.',
            no: 'no devices were involved. Old-school theft.',
          },
          fact: { yes: "a device was involved", no: "no device was involved" },
        },
        {
          id: 'trace',
          question: 'Did the theft leave a trace?',
          label: "left a trace",
          clue: {
            yes: 'it left a trace, if you know where to look.',
            no: 'it was clean. Not a smudge, not a file, nothing.',
          },
          fact: { yes: "the theft left a trace", no: "the theft left no trace" },
        },
        {
          id: 'quick',
          question: "Did it take under a minute?",
          label: "under a minute",
          clue: {
            yes: "the whole thing took under a minute. Practised hands.",
            no: "it took a while. Someone was in no hurry.",
          },
          fact: { yes: "it took under a minute", no: "it took a while" },
        },
        {
          id: 'planned',
          question: "Was it planned in advance?",
          label: "planned ahead",
          clue: {
            yes: "it was planned in advance. Someone came prepared.",
            no: "it was a spur-of-the-moment thing.",
          },
          fact: { yes: "it was planned in advance", no: "it was spur-of-the-moment" },
        },
      ],
      cards: [
        { id: 'photo', name: 'Photographed the whiteboard', short: 'Photo', emoji: '📸', phrase: 'photographed the whiteboard', ref: 'the photo of the whiteboard', riddle: 'the quick snap on a phone camera', attrs: { digital: true, trace: false, quick: true, planned: false } },
        { id: 'usb', name: 'Copied it to a USB stick', short: 'USB stick', emoji: '💾', phrase: 'copied it to a USB stick', ref: 'the USB stick', riddle: 'the thumb-sized drive in a laptop port', attrs: { digital: true, trace: true, quick: false, planned: true } },
        { id: 'email', name: 'Emailed it to themselves', short: 'Email', emoji: '📧', phrase: 'emailed it to themselves', ref: 'the email', riddle: 'the message sent to their own inbox', attrs: { digital: true, trace: true, quick: false, planned: false } },
        { id: 'swap', name: 'Swapped the notebook', short: 'Notebook swap', emoji: '📓', phrase: 'swapped the notebook', ref: 'the notebook swap', riddle: 'the switch of two lookalike notebooks', attrs: { digital: false, trace: false, quick: true, planned: true } },
        { id: 'erase', name: 'Wiped the blackboard', short: 'Wiped board', emoji: '🧽', phrase: 'wiped the blackboard', ref: 'the wiped blackboard', riddle: 'the duster that left the board clean', attrs: { digital: false, trace: true, quick: true, planned: false } },
        { id: 'book', name: 'Hid it inside a library book', short: 'Library book', emoji: '📕', phrase: 'hid it inside a library book', ref: 'the library book', riddle: 'the hiding spot in a borrowed hardback', attrs: { digital: false, trace: false, quick: false, planned: true } },
        { id: 'by_heart', name: 'Learnt it by heart', short: 'By heart', emoji: '🧠', phrase: 'learnt it by heart', ref: 'the proof learnt by heart', riddle: "the copy kept only inside someone's head", attrs: { digital: false, trace: false, quick: false, planned: false }, extra: true },
      ],
    },
    {
      id: 'where',
      label: 'Where',
      optional: false,
      clueForms: { is: 'it happened {phrase}', isNot: "it wasn't {phrase}", oneOf: "the scene was {list}", riddle: { is: 'the scene was {ref}', isNot: "the scene wasn't {ref}" } },
      attributes: [
        {
          id: 'ground_floor',
          question: 'Was it on the ground floor?',
          label: "ground floor",
          clue: {
            yes: 'it happened on the ground floor. No stairs were climbed.',
            no: 'it happened off the ground floor. Someone took the stairs.',
          },
          fact: { yes: "it was on the ground floor", no: "it was upstairs" },
        },
        {
          id: 'locked',
          question: 'Is the place locked at night?',
          label: "locked at night",
          clue: {
            yes: 'the spot is locked every night. Somebody had access.',
            no: 'the spot is never locked. Anyone could have wandered in.',
          },
          fact: { yes: "the spot is locked at night", no: "the spot is never locked" },
        },
        {
          id: 'has_board',
          question: "Is there a board to write on there?",
          label: "has a board",
          clue: {
            yes: "there was a board on the wall, still covered in chalk.",
            no: "there was no board anywhere near the spot.",
          },
          fact: { yes: "the spot has a board to write on", no: "the spot has no board" },
        },
        {
          id: 'quiet',
          question: "Is it dead quiet there at night?",
          label: "dead quiet at night",
          clue: {
            yes: "the spot is dead quiet at night. You could hear a pin drop.",
            no: "the spot is never really quiet, even at night.",
          },
          fact: { yes: "the spot is dead quiet at night", no: "the spot is never quiet" },
        },
      ],
      cards: [
        { id: 'seminar_room', name: 'Seminar Room', short: 'Seminar Room', emoji: '🎓', phrase: 'in the Seminar Room', ref: 'the Seminar Room', riddle: 'the room where the weekly talks happen', attrs: { ground_floor: true, locked: false, has_board: true, quiet: false } },
        { id: 'coffee_corner', name: 'Coffee Corner', short: 'Coffee Corner', emoji: '☕', phrase: 'at the Coffee Corner', ref: 'the Coffee Corner', riddle: 'the spot by the espresso machine', attrs: { ground_floor: true, locked: false, has_board: false, quiet: false } },
        { id: 'print_room', name: 'Print Room', short: 'Print Room', emoji: '🖨️', phrase: 'in the Print Room', ref: 'the Print Room', riddle: 'the room that smells of toner', attrs: { ground_floor: true, locked: true, has_board: false, quiet: true } },
        { id: 'stacks', name: 'Library Stacks', short: 'Stacks', emoji: '🗄️', phrase: 'in the Library Stacks', ref: 'the Library Stacks', riddle: 'the dusty aisles of bound journals', attrs: { ground_floor: false, locked: true, has_board: false, quiet: true } },
        { id: 'office', name: "Professor's Office", short: 'Office', emoji: '🚪', phrase: "in the Professor's Office", ref: "the Professor's Office", riddle: 'the room behind the door with the name plate', attrs: { ground_floor: false, locked: true, has_board: true, quiet: false } },
        { id: 'observatory', name: 'Rooftop Observatory', short: 'Observatory', emoji: '🔭', phrase: 'in the Rooftop Observatory', ref: 'the Rooftop Observatory', riddle: 'the dome with the telescope up top', attrs: { ground_floor: false, locked: false, has_board: true, quiet: true } },
        { id: 'faculty_lounge', name: 'Faculty Lounge', short: 'Lounge', emoji: '🛋️', phrase: 'in the Faculty Lounge', ref: 'the Faculty Lounge', riddle: 'the staff-only room with the comfy sofas', attrs: { ground_floor: true, locked: true, has_board: true, quiet: false }, extra: true },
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
          id: 'daylight',
          question: 'Was it still light outside?',
          label: "still light out",
          clue: {
            yes: 'it happened before sunset.',
            no: 'it happened after dark.',
          },
          fact: { yes: "it was still light out", no: "it was after dark" },
        },
        {
          id: 'crowded',
          question: 'Was the department full of people?',
          label: "department full",
          clue: {
            yes: 'the place was packed at the time. Bold move.',
            no: 'the department was nearly deserted at the time.',
          },
          fact: { yes: "the department was full of people", no: "the department was nearly deserted" },
        },
        {
          id: 'at_the_board',
          question: "Was someone working at the board?",
          label: "someone at the board",
          clue: {
            yes: "someone was scribbling at a board at the time.",
            no: "nobody was at a board at the time.",
          },
          fact: { yes: "someone was at a board", no: "nobody was at a board" },
        },
        {
          id: 'free_food',
          question: "Was there free food going?",
          label: "free food going",
          clue: {
            yes: "there was free food going. Samosas, at least.",
            no: "there was no free food going. Grim.",
          },
          fact: { yes: "there was free food going", no: "there was no free food" },
        },
      ],
      cards: [
        { id: 'morning_lecture', name: 'Morning Lecture (10 AM)', short: 'Lecture', emoji: '📝', phrase: 'during the Morning Lecture', ref: 'the Morning Lecture', riddle: 'the first class of the day', attrs: { daylight: true, crowded: true, at_the_board: true, free_food: false }, extra: true },
        { id: 'colloquium', name: 'The Colloquium (4 PM)', short: 'Talk', emoji: '🎤', phrase: 'during the Colloquium', ref: 'the Colloquium', riddle: 'the afternoon talk by a guest speaker', attrs: { daylight: true, crowded: true, at_the_board: true, free_food: true } },
        { id: 'tea_time', name: 'Tea Time (5 PM)', short: 'Tea Time', emoji: '🫖', phrase: 'at Tea Time', ref: 'Tea Time', riddle: "the five o'clock biscuits-and-tea pause", attrs: { daylight: true, crowded: false, at_the_board: false, free_food: true } },
        { id: 'dinner', name: 'The Conference Dinner (8 PM)', short: 'Dinner', emoji: '🍷', phrase: 'during the Conference Dinner', ref: 'the Conference Dinner', riddle: 'the sit-down meal for the whole conference', attrs: { daylight: false, crowded: true, at_the_board: false, free_food: true } },
        { id: 'all_nighter', name: 'The All-Nighter (2 AM)', short: 'All-Nighter', emoji: '🌙', phrase: 'during the All-Nighter', ref: 'the All-Nighter', riddle: 'the night nobody went to bed', attrs: { daylight: false, crowded: false, at_the_board: true, free_food: false } },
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
  clueSenders: ['@dept-admin', '@night-porter', '@grad-lounge', '@coffee-machine', '@preprint-bot', '@security-desk', "@reviewer-2", "@arxiv-alerts", "@library-ghost"],
  senderVoices: {
    "@dept-admin": { open: ["", "Per department records, ", "Kind reminder: "], close: ["", " Please fill in the form."] },
    "@night-porter": { open: ["", "On my rounds I noticed: ", "Saw it from the lodge: "], close: ["", " I lock up at midnight."] },
    "@grad-lounge": { open: ["", "lounge rumour: ", "heard this over the kettle: "], close: ["", " Don’t quote me."] },
    "@coffee-machine": { open: ["", "[brewing] ", "[descale soon] "], close: ["", " Insert coin for more."] },
    "@preprint-bot": { open: ["", "[new submission] ", "Abstract: "], close: ["", " Comments welcome."] },
    "@security-desk": { open: ["", "Badge log says ", "From the cameras: "], close: ["", " Sign out at the desk."] },
    "@reviewer-2": { open: ["", "Major revision: ", "I remain unconvinced, but "], close: ["", " Reject and resubmit.", " Cite my paper."] },
    "@arxiv-alerts": { open: ["", "[alert] ", "New in your feed: "], close: ["", " (3 new versions since.)"] },
    "@library-ghost": { open: ["", "Psst. ", "From between the shelves: "], close: ["", " Shhh.", " Return your books on time."] },
  },
};
