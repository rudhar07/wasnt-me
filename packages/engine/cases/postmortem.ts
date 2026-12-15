import type { Case } from '../src/types';

/**
 * Case #1: Postmortem.
 * At 2 AM, the night before demo day, someone took down the startup's production servers.
 */
export const postmortem: Case = {
  id: 'postmortem',
  title: 'Postmortem',
  story:
    "At 2 AM, the night before demo day, someone took down the startup's production servers. Find out who, how, where and when.",
  categories: [
    {
      id: 'who',
      label: 'Who',
      optional: false,
      clueForms: { is: "it was {ref}", isNot: "it wasn't {ref}", oneOf: "it was {list}" },
      attributes: [
        {
          id: 'technical',
          question: 'Was the culprit technical?',
          label: "technical",
          clue: {
            yes: 'whoever did it knows their way around a terminal.',
            no: "whoever did it couldn't tell a terminal from a toaster.",
          },
          fact: { yes: "the culprit is technical", no: "the culprit isn't technical" },
        },
        {
          id: 'senior',
          question: 'Was the culprit senior?',
          label: "senior",
          clue: {
            yes: "the culprit has been here long enough to have opinions about the codebase.",
            no: "the culprit is junior. Nobody asks for their opinion on the codebase.",
          },
          fact: { yes: "the culprit is senior", no: "the culprit is nobody senior" },
        },
        {
          id: 'prod_access',
          question: "Did the culprit have production access?",
          label: "had prod access",
          clue: {
            yes: "whoever did it had production access. Somebody really should audit that list.",
            no: "whoever did it didn't have production access. Didn't stop them, apparently.",
          },
          fact: { yes: "the culprit had prod access", no: "the culprit had no prod access" },
        },
        {
          id: 'caffeinated',
          question: "Was the culprit running on caffeine?",
          label: "running on caffeine",
          clue: {
            yes: "the culprit was on their fourth coffee of the night.",
            no: "the culprit hadn't touched a drop of caffeine all day.",
          },
          fact: { yes: "the culprit was running on caffeine", no: "the culprit was off caffeine" },
        },
      ],
      cards: [
        { id: 'founder', name: 'The Founder', short: 'Founder', emoji: '🧑‍💼', phrase: 'The Founder', ref: 'the Founder', riddle: 'the one whose name is on the pitch deck', attrs: { technical: true, senior: true, prod_access: true, caffeinated: false } },
        { id: 'intern', name: 'The Intern', short: 'Intern', emoji: '🧑‍🎓', phrase: 'The Intern', ref: 'the Intern', riddle: 'the one on a three-month stipend', attrs: { technical: true, senior: false, prod_access: true, caffeinated: true } },
        { id: 'tenx', name: 'The 10x Engineer', short: '10x Engineer', emoji: '🧙', phrase: 'The 10x Engineer', ref: 'the 10x Engineer', riddle: 'the one who thinks code review is beneath them', attrs: { technical: true, senior: true, prod_access: false, caffeinated: true } },
        { id: 'pm', name: 'The PM', short: 'PM', emoji: '📋', phrase: 'The PM', ref: 'the PM', riddle: 'the one who turns every chat into a Jira ticket', attrs: { technical: false, senior: true, prod_access: true, caffeinated: false } },
        { id: 'designer', name: 'The Designer', short: 'Designer', emoji: '🎨', phrase: 'The Designer', ref: 'the Designer', riddle: 'the one who can argue about fonts for an hour', attrs: { technical: false, senior: false, prod_access: false, caffeinated: true } },
        { id: 'dog', name: 'The Office Dog', short: 'Office Dog', emoji: '🐕', phrase: 'The Office Dog', ref: 'the Office Dog', riddle: 'the one paid in belly rubs instead of a salary', attrs: { technical: false, senior: false, prod_access: false, caffeinated: false } },
        { id: 'freelancer', name: 'The Freelancer', short: 'Freelancer', emoji: '🎧', phrase: 'The Freelancer', ref: 'the Freelancer', riddle: 'the one who bills by the hour and works from a café', attrs: { technical: true, senior: false, prod_access: false, caffeinated: true }, extra: true },
      ],
    },
    {
      id: 'how',
      label: 'How',
      optional: false,
      clueForms: { is: "someone {phrase}", isNot: "nobody {phrase}", oneOf: "it came down to {list}" },
      attributes: [
        {
          id: 'keyboard',
          question: 'Did it happen on a keyboard?',
          label: "on a keyboard",
          clue: {
            yes: 'it started with someone typing something they really should not have.',
            no: 'nobody touched a keyboard. Not one keystroke.',
          },
          fact: { yes: "it was done on a keyboard", no: "no keyboard was involved" },
        },
        {
          id: 'admin',
          question: 'Did it need admin access?',
          label: "needed admin access",
          clue: {
            yes: 'whatever happened needed admin access.',
            no: 'no admin access was needed to cause this mess.',
          },
          fact: { yes: "it needed admin access", no: "it needed no admin access" },
        },
        {
          id: 'quick_fix',
          question: "Could it be fixed in five minutes?",
          label: "fixable in five minutes",
          clue: {
            yes: "it could have been fixed in five minutes. Nobody did, of course.",
            no: "there was no quick fix. Hours of cleanup, minimum.",
          },
          fact: { yes: "it was fixable in five minutes", no: "there was no quick fix" },
        },
        {
          id: 'alerted',
          question: "Did it set off an alert straight away?",
          label: "set off an alert",
          clue: {
            yes: "the alerts went off the second it happened. Phones lit up everywhere.",
            no: "no alert fired for a good while. It was a silent one.",
          },
          fact: { yes: "an alert fired straight away", no: "no alert fired" },
        },
      ],
      cards: [
        { id: 'rm_rf', name: 'rm -rf /', short: 'rm -rf /', emoji: '💀', phrase: 'ran rm -rf /', ref: 'rm -rf /', riddle: 'the one-line command that wipes the whole disk', attrs: { keyboard: true, admin: true, quick_fix: false, alerted: true } },
        { id: 'force_push', name: 'Force-pushed to main', short: 'Force push', emoji: '🔀', phrase: 'force-pushed to main', ref: 'the force-push to main', riddle: "the git command that rewrote everyone's history", attrs: { keyboard: true, admin: true, quick_fix: true, alerted: false } },
        { id: 'friday_deploy', name: 'Friday deploy', short: 'Friday deploy', emoji: '🚀', phrase: 'shipped a Friday deploy', ref: 'the Friday deploy', riddle: 'the release shipped just before the weekend', attrs: { keyboard: true, admin: false, quick_fix: false, alerted: false } },
        { id: 'unpaid_bill', name: 'Unpaid cloud bill', short: 'Unpaid bill', emoji: '💸', phrase: 'let the cloud bill go unpaid', ref: 'the unpaid cloud bill', riddle: 'the invoice nobody got round to paying', attrs: { keyboard: false, admin: true, quick_fix: true, alerted: true } },
        { id: 'chai', name: 'Spilled chai on the server', short: 'Spilled chai', emoji: '☕', phrase: 'spilled chai on the server', ref: 'the spilled chai', riddle: 'the hot cutting that landed on the hardware', attrs: { keyboard: false, admin: false, quick_fix: false, alerted: false } },
        { id: 'cable', name: 'Tripped over the power cable', short: 'Power cable', emoji: '🔌', phrase: 'tripped over the power cable', ref: 'the power cable', riddle: "the wire somebody's foot found in the dark", attrs: { keyboard: false, admin: false, quick_fix: true, alerted: true } },
        { id: 'expired_cert', name: 'Let the SSL certificate expire', short: 'Expired cert', emoji: '📜', phrase: 'let the SSL certificate expire', ref: 'the expired certificate', riddle: 'the little browser padlock that ran out of time', attrs: { keyboard: false, admin: true, quick_fix: true, alerted: false }, extra: true },
      ],
    },
    {
      id: 'where',
      label: 'Where',
      optional: false,
      clueForms: { is: "it happened {phrase}", isNot: "it wasn't {phrase}", oneOf: "the scene was {list}", riddle: { is: 'the scene was {ref}', isNot: "the scene wasn't {ref}" } },
      attributes: [
        {
          id: 'upstairs',
          question: 'Did it happen upstairs?',
          label: "upstairs",
          clue: {
            yes: 'the footsteps came from upstairs.',
            no: 'the lift logs say nobody went upstairs that night.',
          },
          fact: { yes: "it happened upstairs", no: "it happened downstairs" },
        },
        {
          id: 'restricted',
          question: 'Was it in a restricted area?',
          label: "restricted area",
          clue: {
            yes: 'a badge was swiped into a restricted area that night.',
            no: 'badge logs show nobody entered a restricted area that night.',
          },
          fact: { yes: "it happened in a restricted area", no: "it happened somewhere anyone can walk into" },
        },
        {
          id: 'wifi',
          question: "Was the Wi-Fi any good there?",
          label: "good Wi-Fi",
          clue: {
            yes: "it happened where the Wi-Fi is actually good.",
            no: "it happened in a Wi-Fi dead zone. One bar, on a good day.",
          },
          fact: { yes: "the spot has good Wi-Fi", no: "the spot is a Wi-Fi dead zone" },
        },
        {
          id: 'snacks',
          question: "Were there snacks within reach?",
          label: "snacks within reach",
          clue: {
            yes: "there were snacks within arm’s reach. Crumbs everywhere.",
            no: "not a single snack anywhere near the spot.",
          },
          fact: { yes: "there were snacks within reach", no: "there were no snacks around" },
        },
      ],
      cards: [
        { id: 'pantry', name: 'Pantry', short: 'Pantry', emoji: '🍪', phrase: 'in the Pantry', ref: 'the Pantry', riddle: 'the room where the free biscuits live', attrs: { upstairs: false, restricted: false, wifi: true, snacks: true } },
        { id: 'server_room', name: 'Server Room', short: 'Server room', emoji: '🖥️', phrase: 'in the Server Room', ref: 'the Server Room', riddle: 'the cold room full of blinking lights', attrs: { upstairs: false, restricted: true, wifi: true, snacks: false } },
        { id: 'pingpong', name: 'Ping-Pong Table', short: 'Ping-pong', emoji: '🏓', phrase: 'at the Ping-Pong Table', ref: 'the Ping-Pong Table', riddle: 'the green table with a net across the middle', attrs: { upstairs: false, restricted: false, wifi: false, snacks: false } },
        { id: 'rooftop', name: 'Rooftop', short: 'Rooftop', emoji: '🌆', phrase: 'on the Rooftop', ref: 'the Rooftop', riddle: "the open-air spot above everyone's heads", attrs: { upstairs: true, restricted: true, wifi: false, snacks: false } },
        { id: 'boardroom', name: 'Boardroom', short: 'Boardroom', emoji: '🪑', phrase: 'in the Boardroom', ref: 'the Boardroom', riddle: 'the room where investors get pitched', attrs: { upstairs: true, restricted: true, wifi: true, snacks: true } },
        { id: 'nap_pod', name: 'Nap Pod', short: 'Nap pod', emoji: '😴', phrase: 'in the Nap Pod', ref: 'the Nap Pod', riddle: 'the capsule for a sneaky snooze', attrs: { upstairs: true, restricted: false, wifi: false, snacks: true } },
        { id: 'phone_booth', name: 'Phone Booth', short: 'Phone booth', emoji: '📞', phrase: 'in the Phone Booth', ref: 'the Phone Booth', riddle: 'the tiny soundproof box for private calls', attrs: { upstairs: true, restricted: false, wifi: true, snacks: false }, extra: true },
      ],
    },
    {
      id: 'when',
      label: 'When',
      optional: true,
      ordered: true,
      clueForms: { is: "it was {phrase}", isNot: "it wasn't {phrase}", oneOf: "it happened around {list}" },
      attributes: [
        {
          id: 'after_hours',
          question: 'Was it after hours?',
          label: "after hours",
          clue: {
            yes: 'it happened after everyone was supposed to have gone home.',
            no: 'it happened in broad daylight, during office hours.',
          },
          fact: { yes: "it was after hours", no: "it was during office hours" },
        },
        {
          id: 'team_present',
          question: 'Was the whole team in the office?',
          label: "whole team in",
          clue: {
            yes: 'the whole team was in the office when it happened.',
            no: 'the office was nearly empty when it happened.',
          },
          fact: { yes: "the whole team was in", no: "the office was nearly empty" },
        },
        {
          id: 'food_around',
          question: "Was there food on the table?",
          label: "food on the table",
          clue: {
            yes: "there was food on the table when it happened. Everyone was distracted.",
            no: "nobody was eating when it happened.",
          },
          fact: { yes: "there was food on the table", no: "nobody was eating" },
        },
        {
          id: 'meeting',
          question: "Was a meeting going on?",
          label: "mid-meeting",
          clue: {
            yes: "it happened while a meeting was going on. Classic.",
            no: "no meeting was running when it happened.",
          },
          fact: { yes: "a meeting was going on", no: "no meeting was running" },
        },
      ],
      cards: [
        { id: 'standup', name: 'Standup (9:30 AM)', short: 'Standup', emoji: '☀️', phrase: 'during Standup', ref: 'Standup', riddle: "the morning huddle about yesterday's work", attrs: { after_hours: false, team_present: true, food_around: false, meeting: true } },
        { id: 'lunch', name: 'Lunch (1 PM)', short: 'Lunch', emoji: '🍛', phrase: 'at Lunch', ref: 'Lunch', riddle: 'the midday thali at the desks', attrs: { after_hours: false, team_present: true, food_around: true, meeting: false } },
        { id: 'chai_break', name: 'Chai Break (4 PM)', short: 'Chai break', emoji: '🫖', phrase: 'during the Chai Break', ref: 'the Chai Break', riddle: 'the afternoon kettle run', attrs: { after_hours: false, team_present: false, food_around: true, meeting: false }, extra: true },
        { id: 'rehearsal', name: 'Demo Rehearsal (7 PM)', short: 'Rehearsal', emoji: '🎤', phrase: 'during Demo Rehearsal', ref: 'Demo Rehearsal', riddle: 'the evening practice run for the investors', attrs: { after_hours: true, team_present: true, food_around: true, meeting: true } },
        { id: 'deploy_2am', name: 'The 2 AM Deploy', short: '2 AM Deploy', emoji: '🌙', phrase: 'during the 2 AM Deploy', ref: 'the 2 AM Deploy', riddle: 'the release that went out while the city slept', attrs: { after_hours: true, team_present: false, food_around: false, meeting: false } },
      ],
    },
  ],
  reveal: {
    template: '{who} {how} {where} {when}.',
    headline: 'Postmortem complete. Blameless? Not quite.',
    reportTitle: 'Incident report',
    causeLabel: 'Root cause',
    footnote: 'Action items: buy the office dog a chew toy. Never deploy on a Friday.',
  },
  chatChannel: '#incident-2am',
  clueSenders: ['@security-guard', '@cleaning-crew', '@ops-bot', '@cofounder', '@office-manager', '@on-call', "@chai-bhaiya", "@grafana-alerts", "@night-shift-dev"],
  senderVoices: {
    "@security-guard": { open: ["", "Saw it myself: ", "From the gate register: "], close: ["", " I don’t miss much.", " Write that down."] },
    "@cleaning-crew": { open: ["", "Arre, while mopping I noticed: ", "Don’t tell anyone, but "], close: ["", " I clean up after all of you. I know things."] },
    "@ops-bot": { open: ["", "[auto] ", "[bot] incident note: "], close: ["", " (confidence: high)", " This message will not repeat."] },
    "@cofounder": { open: ["", "Between us: ", "Off the record, "], close: ["", " Keep it out of the postmortem.", " Investors can’t hear about this."] },
    "@office-manager": { open: ["", "Per the sign-in sheet, ", "Quick update: "], close: ["", " Also, who took the stapler?"] },
    "@on-call": { open: ["", "Paged at 2 AM, so listen: ", "half asleep, but "], close: ["", " Going back to bed now."] },
    "@chai-bhaiya": { open: ["", "Chai stall gossip: ", "Arre sir, "], close: ["", " One more cutting?", " I see everything from the stall."] },
    "@grafana-alerts": { open: ["", "[dashboard] ", "The graphs say "], close: ["", " (p99 agrees.)"] },
    "@night-shift-dev": { open: ["", "ok so ", "not my fault, but "], close: ["", " Anyway. Not my fault."] },
  },
};
