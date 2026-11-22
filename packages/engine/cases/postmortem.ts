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
      clueForms: { is: "it was {ref}", isNot: "it wasn't {ref}" },
      attributes: [
        {
          id: 'technical',
          question: 'Was the culprit technical?',
          clue: {
            yes: 'whoever did it knows their way around a terminal.',
            no: "whoever did it couldn't tell a terminal from a toaster.",
          },
        },
        {
          id: 'senior',
          question: 'Was the culprit senior?',
          clue: {
            yes: "the culprit has been here long enough to have opinions about the codebase.",
            no: "the culprit is still on probation.",
          },
        },
      ],
      cards: [
        { id: 'founder', name: 'The Founder', short: 'Founder', emoji: '🧑‍💼', phrase: 'The Founder', ref: 'the Founder', attrs: { technical: true, senior: true } },
        { id: 'intern', name: 'The Intern', short: 'Intern', emoji: '🧑‍🎓', phrase: 'The Intern', ref: 'the Intern', attrs: { technical: true, senior: false } },
        { id: 'tenx', name: 'The 10x Engineer', short: '10x Engineer', emoji: '🧙', phrase: 'The 10x Engineer', ref: 'the 10x Engineer', attrs: { technical: true, senior: true } },
        { id: 'pm', name: 'The PM', short: 'PM', emoji: '📋', phrase: 'The PM', ref: 'the PM', attrs: { technical: false, senior: true } },
        { id: 'designer', name: 'The Designer', short: 'Designer', emoji: '🎨', phrase: 'The Designer', ref: 'the Designer', attrs: { technical: false, senior: false } },
        { id: 'dog', name: 'The Office Dog', short: 'Office Dog', emoji: '🐕', phrase: 'The Office Dog', ref: 'the Office Dog', attrs: { technical: false, senior: false } },
      ],
    },
    {
      id: 'how',
      label: 'How',
      optional: false,
      clueForms: { is: "someone {phrase}", isNot: "nobody {phrase}" },
      attributes: [
        {
          id: 'keyboard',
          question: 'Did it happen on a keyboard?',
          clue: {
            yes: 'it started with someone typing something they really should not have.',
            no: 'nobody touched a keyboard. This one was physical.',
          },
        },
        {
          id: 'admin',
          question: 'Did it need admin access?',
          clue: {
            yes: 'whatever happened needed admin access.',
            no: 'no admin access was needed to cause this mess.',
          },
        },
      ],
      cards: [
        { id: 'rm_rf', name: 'rm -rf /', short: 'rm -rf /', emoji: '💀', phrase: 'ran rm -rf /', ref: 'rm -rf /', attrs: { keyboard: true, admin: true } },
        { id: 'force_push', name: 'Force-pushed to main', short: 'Force push', emoji: '🔀', phrase: 'force-pushed to main', ref: 'the force-push to main', attrs: { keyboard: true, admin: true } },
        { id: 'friday_deploy', name: 'Friday deploy', short: 'Friday deploy', emoji: '🚀', phrase: 'shipped a Friday deploy', ref: 'the Friday deploy', attrs: { keyboard: true, admin: false } },
        { id: 'unpaid_bill', name: 'Unpaid cloud bill', short: 'Unpaid bill', emoji: '💸', phrase: 'let the cloud bill go unpaid', ref: 'the unpaid cloud bill', attrs: { keyboard: false, admin: true } },
        { id: 'chai', name: 'Spilled chai on the server', short: 'Spilled chai', emoji: '☕', phrase: 'spilled chai on the server', ref: 'the spilled chai', attrs: { keyboard: false, admin: false } },
        { id: 'cable', name: 'Tripped over the power cable', short: 'Power cable', emoji: '🔌', phrase: 'tripped over the power cable', ref: 'the power cable', attrs: { keyboard: false, admin: false } },
      ],
    },
    {
      id: 'where',
      label: 'Where',
      optional: false,
      clueForms: { is: "it happened {phrase}", isNot: "it wasn't {phrase}" },
      attributes: [
        {
          id: 'upstairs',
          question: 'Did it happen upstairs?',
          clue: {
            yes: 'the footsteps came from upstairs.',
            no: 'the lift logs say nobody went upstairs that night.',
          },
        },
        {
          id: 'restricted',
          question: 'Was it in a restricted area?',
          clue: {
            yes: 'a badge was swiped into a restricted area that night.',
            no: 'badge logs show nobody entered a restricted area that night.',
          },
        },
      ],
      cards: [
        { id: 'pantry', name: 'Pantry', short: 'Pantry', emoji: '🍪', phrase: 'in the Pantry', ref: 'the Pantry', attrs: { upstairs: false, restricted: false } },
        { id: 'server_room', name: 'Server Room', short: 'Server room', emoji: '🖥️', phrase: 'in the Server Room', ref: 'the Server Room', attrs: { upstairs: false, restricted: true } },
        { id: 'pingpong', name: 'Ping-Pong Table', short: 'Ping-pong', emoji: '🏓', phrase: 'at the Ping-Pong Table', ref: 'the Ping-Pong Table', attrs: { upstairs: false, restricted: false } },
        { id: 'rooftop', name: 'Rooftop', short: 'Rooftop', emoji: '🌆', phrase: 'on the Rooftop', ref: 'the Rooftop', attrs: { upstairs: true, restricted: true } },
        { id: 'boardroom', name: 'Boardroom', short: 'Boardroom', emoji: '🪑', phrase: 'in the Boardroom', ref: 'the Boardroom', attrs: { upstairs: true, restricted: true } },
        { id: 'nap_pod', name: 'Nap Pod', short: 'Nap pod', emoji: '😴', phrase: 'in the Nap Pod', ref: 'the Nap Pod', attrs: { upstairs: true, restricted: false } },
      ],
    },
    {
      id: 'when',
      label: 'When',
      optional: true,
      clueForms: { is: "it was {phrase}", isNot: "it wasn't {phrase}" },
      attributes: [
        {
          id: 'after_hours',
          question: 'Was it after hours?',
          clue: {
            yes: 'it happened after everyone was supposed to have gone home.',
            no: 'it happened in broad daylight, during office hours.',
          },
        },
        {
          id: 'team_present',
          question: 'Was the whole team in the office?',
          clue: {
            yes: 'the whole team was in the office when it happened.',
            no: 'the office was nearly empty when it happened.',
          },
        },
      ],
      cards: [
        { id: 'standup', name: 'During Standup (9:30 AM)', short: 'Standup', emoji: '☀️', phrase: 'during Standup', ref: 'Standup', attrs: { after_hours: false, team_present: true } },
        { id: 'lunch', name: 'Lunch (1 PM)', short: 'Lunch', emoji: '🍛', phrase: 'at Lunch', ref: 'Lunch', attrs: { after_hours: false, team_present: true } },
        { id: 'rehearsal', name: 'Demo Rehearsal (7 PM)', short: 'Rehearsal', emoji: '🎤', phrase: 'during Demo Rehearsal', ref: 'Demo Rehearsal', attrs: { after_hours: true, team_present: true } },
        { id: 'deploy_2am', name: 'The 2 AM Deploy', short: '2 AM', emoji: '🌙', phrase: 'during the 2 AM Deploy', ref: 'the 2 AM Deploy', attrs: { after_hours: true, team_present: false } },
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
  clueSenders: ['@security-guard', '@cleaning-crew', '@ops-bot', '@cofounder', '@office-manager', '@on-call'],
};
