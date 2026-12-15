import type { Case } from '../src/types';

/**
 * Case #5: The Group Project
 * Submission is at noon. The night before, the final presentation was right there on the Drive.
 */
export const groupProject: Case = {
  id: 'group-project',
  title: 'The Group Project',
  story:
    'Submission is at noon. At 9 PM the final presentation was right there on the shared Drive, all 40 slides. By morning: "File not found", six innocent faces and one very loud group chat. Find out who, how, where and when.',
  categories: [
    {
      id: 'who',
      label: 'Who',
      optional: false,
      clueForms: { is: 'it was {ref}', isNot: "it wasn't {ref}", oneOf: 'it was {list}' },
      attributes: [
        {
          id: 'did_work',
          question: 'Did the culprit actually work on the slides?',
          label: 'worked on the slides',
          clue: {
            yes: 'the culprit actually made slides. Shocking, I know.',
            no: "the culprit hasn't touched a single slide. Not even the 'Thank You' one.",
          },
          fact: { yes: 'the culprit worked on the slides', no: 'the culprit never touched the slides' },
        },
        {
          id: 'edit_access',
          question: 'Did the culprit have edit access to the Drive?',
          label: 'had edit access',
          clue: {
            yes: 'the culprit had edit access to the Drive. Big mistake, yaar.',
            no: 'the culprit only had "view only". Someone else must have pressed the button.',
          },
          fact: { yes: 'the culprit had edit access', no: 'the culprit only had view access' },
        },
        {
          id: 'online_2am',
          question: 'Was the culprit online at 2 AM?',
          label: 'online at 2 AM',
          clue: {
            yes: 'the culprit was online at 2 AM. The green dot never lies.',
            no: 'the culprit was offline by 2 AM. "Last seen yesterday".',
          },
          fact: { yes: 'the culprit was online at 2 AM', no: 'the culprit was offline at 2 AM' },
        },
        {
          id: 'muted',
          question: 'Does the culprit keep the group chat on mute?',
          label: 'group chat on mute',
          clue: {
            yes: 'the culprit keeps the group on mute. 437 unread, pakka.',
            no: 'the culprit reads every single message. Even the forwards.',
          },
          fact: { yes: 'the culprit keeps the group on mute', no: 'the culprit reads every message' },
        },
      ],
      cards: [
        { id: 'overachiever', name: 'The Overachiever', short: 'Over-achiever', emoji: '📑', phrase: 'The Overachiever', ref: 'the Overachiever', riddle: 'the one who made a Gantt chart for a five-slide deck', attrs: { did_work: true, edit_access: true, online_2am: true, muted: false } },
        { id: 'backbencher', name: 'The Backbencher', short: 'Backbencher', emoji: '🎧', phrase: 'The Backbencher', ref: 'the Backbencher', riddle: 'the one who sits in the very last row', attrs: { did_work: false, edit_access: true, online_2am: false, muted: true } },
        { id: 'ghoster', name: 'The One Who Never Replies', short: 'Never Replies', emoji: '👻', phrase: 'The One Who Never Replies', ref: 'the One Who Never Replies', riddle: 'the one who leaves everyone on read', attrs: { did_work: false, edit_access: true, online_2am: true, muted: true } },
        { id: 'class_rep', name: 'The Class Rep', short: 'Class Rep', emoji: '📣', phrase: 'The Class Rep', ref: 'the Class Rep', riddle: "the one who carries the class's complaints to the HOD", attrs: { did_work: true, edit_access: false, online_2am: false, muted: true } },
        { id: 'ta', name: 'The TA', short: 'TA', emoji: '🖍️', phrase: 'The TA', ref: 'the TA', riddle: 'the one who grades the slides for the professor', attrs: { did_work: false, edit_access: false, online_2am: true, muted: false } },
        { id: 'chat_admin', name: 'The Group Chat Admin', short: 'Chat Admin', emoji: '📱', phrase: 'The Group Chat Admin', ref: 'the Group Chat Admin', riddle: 'the one who can kick people out of the chat', attrs: { did_work: true, edit_access: false, online_2am: false, muted: false } },
        { id: 'presenter', name: 'The Presenter', short: 'Presenter', emoji: '🎙️', phrase: 'The Presenter', ref: 'the Presenter', riddle: 'the one holding the clicker on the day', attrs: { did_work: true, edit_access: true, online_2am: false, muted: false }, extra: true },
      ],
    },
    {
      id: 'how',
      label: 'How',
      optional: false,
      clueForms: { is: 'someone {phrase}', isNot: 'nobody {phrase}', oneOf: 'it came down to {list}' },
      attributes: [
        {
          id: 'accident',
          question: 'Was it a pure accident?',
          label: 'pure accident',
          clue: {
            yes: 'it was a genuine accident. Nobody meant it. Probably.',
            no: 'it was no accident. Somebody pressed that button on purpose.',
          },
          fact: { yes: 'it was an accident', no: 'it was done on purpose' },
        },
        {
          id: 'internet',
          question: 'Did it need the internet?',
          label: 'needed the internet',
          clue: {
            yes: 'it needed the internet. Whoever did it had signal, at least.',
            no: 'no internet was needed. It went down fully offline.',
          },
          fact: { yes: 'it needed the internet', no: 'it happened offline' },
        },
        {
          id: 'keyboard',
          question: 'Was a keyboard involved?',
          label: 'keyboard involved',
          clue: {
            yes: 'a laptop keyboard was involved. Check for sticky keys.',
            no: 'nobody touched a keyboard. Not one key.',
          },
          fact: { yes: 'a keyboard was involved', no: 'no keyboard was involved' },
        },
        {
          id: 'witnessed',
          question: 'Did anyone see it happen?',
          label: 'someone saw it',
          clue: {
            yes: 'someone saw it happen and said nothing. Typical.',
            no: 'nobody saw a thing. Zero witnesses.',
          },
          fact: { yes: 'someone saw it happen', no: 'nobody saw it happen' },
        },
      ],
      cards: [
        { id: 'ctrl_z', name: "Ctrl+Z'd one time too many", short: 'Ctrl+Z', emoji: '⌨️', phrase: "Ctrl+Z'd one time too many", ref: 'the Ctrl+Z', riddle: 'the undo shortcut pressed once too often', attrs: { accident: true, internet: true, keyboard: true, witnessed: false } },
        { id: 'drive_bin', name: "Moved it to the Drive's bin", short: 'Drive bin', emoji: '🗑️', phrase: "moved it to the Drive's bin", ref: "the Drive's bin", riddle: 'the cloud dustbin', attrs: { accident: false, internet: true, keyboard: false, witnessed: false } },
        { id: 'chai_spill', name: 'Spilled chai on the laptop', short: 'Chai spill', emoji: '☕', phrase: 'spilled chai on the laptop', ref: 'the chai spill', riddle: 'the cutting that drowned the keyboard', attrs: { accident: true, internet: false, keyboard: true, witnessed: true } },
        { id: 'overwrite', name: 'Saved over it as final_FINAL_v3', short: 'Overwrite', emoji: '💾', phrase: 'saved over it as final_FINAL_v3.pptx', ref: 'final_FINAL_v3.pptx', riddle: 'the file name with too many finals in it', attrs: { accident: false, internet: false, keyboard: true, witnessed: false } },
        { id: 'delete_all', name: "Hit 'Delete for everyone'", short: 'Delete for all', emoji: '💬', phrase: "hit 'Delete for everyone'", ref: "'Delete for everyone'", riddle: 'the button that wipes a message for the whole group', attrs: { accident: false, internet: true, keyboard: false, witnessed: true } },
        { id: 'pen_drive', name: 'Lent the pen drive to the Xerox shop', short: 'Pen drive', emoji: '🔌', phrase: 'lent the pen drive to the Xerox shop', ref: 'the pen drive', riddle: 'the little stick lent out for printing', attrs: { accident: true, internet: false, keyboard: false, witnessed: true } },
        { id: 'auto_update', name: 'Let the laptop restart for an update', short: 'Auto-update', emoji: '🔄', phrase: 'let the laptop restart for an update', ref: 'the surprise update', riddle: 'the restart nobody asked for', attrs: { accident: true, internet: true, keyboard: false, witnessed: false }, extra: true },
      ],
    },
    {
      id: 'where',
      label: 'Where',
      optional: false,
      clueForms: { is: 'it happened {phrase}', isNot: "it wasn't {phrase}", oneOf: 'the scene was {list}', riddle: { is: 'the scene was {ref}', isNot: "the scene wasn't {ref}" } },
      attributes: [
        {
          id: 'on_campus',
          question: 'Did it happen on campus?',
          label: 'on campus',
          clue: {
            yes: 'it happened inside the college gate.',
            no: 'it happened off campus. Attendance would not approve.',
          },
          fact: { yes: 'it happened on campus', no: 'it happened off campus' },
        },
        {
          id: 'shush',
          question: 'Would someone shush you there?',
          label: 'someone shushes you',
          clue: {
            yes: "it's the kind of place where somebody shushes you. Every five minutes.",
            no: 'nobody shushes anybody there. Full volume.',
          },
          fact: { yes: 'someone shushes you there', no: 'nobody shushes you there' },
        },
        {
          id: 'sells_chai',
          question: 'Can you get chai there?',
          label: 'chai on hand',
          clue: {
            yes: 'you can get a cutting chai right there. Priorities.',
            no: 'not a drop of chai anywhere near the spot. Tragic.',
          },
          fact: { yes: 'you can get chai there', no: "there's no chai there" },
        },
        {
          id: 'classmates',
          question: 'Were classmates all around?',
          label: 'classmates around',
          clue: {
            yes: 'half the class was right there. Somebody must have seen something.',
            no: 'no classmates anywhere near. Very convenient.',
          },
          fact: { yes: 'classmates were all around', no: 'no classmates were around' },
        },
      ],
      cards: [
        { id: 'pg_room', name: 'PG Room', short: 'PG Room', emoji: '🛏️', phrase: 'in the PG Room', ref: 'the PG Room', riddle: "the rented room with aunty's rules", attrs: { on_campus: false, shush: true, sells_chai: true, classmates: false } },
        { id: 'reading_room', name: 'Reading Room', short: 'Reading Room', emoji: '📚', phrase: 'in the Reading Room', ref: 'the Reading Room', riddle: 'the silent hall where even whispers get glared at', attrs: { on_campus: true, shush: true, sells_chai: false, classmates: false } },
        { id: 'canteen', name: 'Canteen', short: 'Canteen', emoji: '🍽️', phrase: 'in the Canteen', ref: 'the Canteen', riddle: 'the place with samosas and the loudest tables', attrs: { on_campus: true, shush: false, sells_chai: true, classmates: true } },
        { id: 'group_chat', name: 'The Group Chat', short: 'Group Chat', emoji: '💬', phrase: 'in the Group Chat', ref: 'the Group Chat', riddle: "the place that lives on everyone's phone", attrs: { on_campus: false, shush: false, sells_chai: false, classmates: true } },
        { id: 'xerox_shop', name: 'Xerox Shop', short: 'Xerox Shop', emoji: '🖨️', phrase: 'at the Xerox Shop', ref: 'the Xerox Shop', riddle: 'the photocopy counter outside the gate', attrs: { on_campus: false, shush: false, sells_chai: true, classmates: false } },
        { id: 'computer_lab', name: 'Computer Lab', short: 'Computer Lab', emoji: '🖥️', phrase: 'in the Computer Lab', ref: 'the Computer Lab', riddle: 'the room full of rows of beige desktops', attrs: { on_campus: true, shush: true, sells_chai: false, classmates: true } },
        { id: 'metro', name: 'The Metro', short: 'Metro', emoji: '🚇', phrase: 'on the Metro', ref: 'the Metro', riddle: 'the train that runs under the city', attrs: { on_campus: false, shush: false, sells_chai: false, classmates: false }, extra: true },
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
          id: 'sun_up',
          question: 'Was the sun up?',
          label: 'sun up',
          clue: {
            yes: 'the sun was up. Broad daylight, no shame.',
            no: 'it was pitch dark outside.',
          },
          fact: { yes: 'the sun was up', no: 'it was dark outside' },
        },
        {
          id: 'asleep',
          question: 'Was somebody in the group fast asleep?',
          label: 'someone asleep',
          clue: {
            yes: 'somebody in the group was fast asleep. Snoring, even.',
            no: 'the whole group was wide awake. Rare sight.',
          },
          fact: { yes: 'somebody was asleep', no: 'everyone was awake' },
        },
        {
          id: 'mummy_call',
          question: 'Was somebody on a call with Mummy?',
          label: 'on a call with Mummy',
          clue: {
            yes: 'somebody was on a call with Mummy. "Haan, khana kha liya."',
            no: 'no Mummy calls at the time. Suspicious in itself.',
          },
          fact: { yes: 'somebody was on a call with Mummy', no: 'nobody was on a call with Mummy' },
        },
        {
          id: 'editing',
          question: 'Was someone still editing the slides?',
          label: 'slides still being edited',
          clue: {
            yes: 'someone was still editing the slides. "Just fixing the font, two minutes."',
            no: 'nobody was editing anymore. The slides were "done".',
          },
          fact: { yes: 'someone was still editing the slides', no: 'nobody was editing the slides' },
        },
      ],
      cards: [
        { id: 'group_call', name: 'The Last Group Call (9 PM)', short: 'Group Call', emoji: '📞', phrase: 'during the Last Group Call', ref: 'the Last Group Call', riddle: 'the final evening call with half the cameras off', attrs: { sun_up: false, asleep: false, mummy_call: true, editing: true } },
        { id: 'panic_2am', name: 'The 2 AM Panic', short: '2 AM panic', emoji: '🌙', phrase: 'during the 2 AM Panic', ref: 'the 2 AM Panic', riddle: 'the middle-of-the-night meltdown', attrs: { sun_up: false, asleep: true, mummy_call: false, editing: true } },
        { id: 'printout_run', name: 'The Printout Run (8 AM)', short: 'Printout Run', emoji: '🖨️', phrase: 'during the Printout Run', ref: 'the Printout Run', riddle: 'the early-morning dash to get it printed', attrs: { sun_up: true, asleep: true, mummy_call: true, editing: true } },
        { id: 'viva', name: 'The Viva (11 AM)', short: 'Viva', emoji: '🎤', phrase: 'during the Viva', ref: 'the Viva', riddle: 'the oral exam in front of the professor', attrs: { sun_up: true, asleep: false, mummy_call: false, editing: false } },
        { id: 'portal_close', name: 'Portal Closing (11:59 AM)', short: 'Portal close', emoji: '⏰', phrase: 'at Portal Closing', ref: 'Portal Closing', riddle: 'the one-minute-to-noon deadline', attrs: { sun_up: true, asleep: true, mummy_call: true, editing: false }, extra: true },
      ],
    },
  ],
  reveal: {
    template: '{who} {how} {where} {when}.',
    headline: 'Case closed. Someone gets zero for participation.',
    reportTitle: 'Peer evaluation form',
    causeLabel: 'Contribution',
    footnote: 'Remedy: they present all 40 slides. Alone. In formals.',
  },
  chatChannel: '#group-7-final',
  clueSenders: ['@canteen-bhaiya', '@xerox-uncle', '@drive-activity', '@pg-aunty', '@helpful-senior', '@class-group', '@papa', '@lab-assistant', '@last-year-batch'],
  senderVoices: {
    '@canteen-bhaiya': { open: ['', 'Arre sun, ', 'Between two samosas: ', 'Bhaiya ne dekha: '], close: ['', ' Chai pending, by the way.', ' Udhaar band hai.'] },
    '@xerox-uncle': { open: ['', 'Beta, ', 'From the counter: ', 'Spiral binding done, and '], close: ['', ' Two rupees per page.', ' Bring your own pen drive next time.'] },
    '@drive-activity': { open: ['', '[version history] ', '[activity] ', '[restored 0 items] '], close: ['', ' (Changes saved to Drive.)', ' (1 file moved to bin.)'] },
    '@pg-aunty': { open: ['', 'Beta, ', 'Listen to me, ', 'At 10 PM I told you all: '], close: ['', ' Gate closes at 10.', ' And no boys after 9.'] },
    '@helpful-senior': { open: ['', 'Been there, ', 'Bro, take it from me: ', 'Same thing happened in our batch: '], close: ['', ' You owe me a treat.', ' Notes are in my bag, don’t ask.'] },
    '@class-group': { open: ['', 'guys guys guys, ', 'not to spread rumours but ', 'forwarded as received: '], close: ['', ' Pls don’t tell CR.', ' Send to all groups.'] },
    '@papa': { open: ['', 'Beta, ', 'Your Papa here. ', 'How is studies? Also, '], close: ['', ' In our time there was no Drive.', ' Call your Mummy.'] },
    '@lab-assistant': { open: ['', 'Per the lab register, ', 'System 14 logs say ', 'Lab closes in five minutes, but '], close: ['', ' Log out properly.', ' No food in the lab.'] },
    '@last-year-batch': { open: ['', 'Lol, ', 'We submitted the same project, and ', 'Speaking from experience: '], close: ['', ' Just change the font, nobody checks.', ' RIP.'] },
  },
};
