// Everything the Privacy and Terms pages say, in one place so it's easy to keep up to date.
// The facts come from the code: change them here whenever what the game keeps changes.
// **bold** works in any line (see components/rules/Rich).

/** Fill this in before listing the app: where people write to ask about or delete their data. */
export const CONTACT_EMAIL = '';
/** " or email …" once there's an address to give; until then the feedback form is the way in. */
const orEmail = CONTACT_EMAIL ? ` or email ${CONTACT_EMAIL}` : '';
export const LAST_UPDATED = '31 December 2026';

export interface LegalSection {
  title: string;
  /** A handwritten note in the margin. */
  note?: string;
  items: readonly string[];
}

/** One thing the game keeps: what it is, why, where it lives and for how long. */
export interface DataItem {
  what: string;
  why: string;
  where: string;
  kept: string;
}

export const PRIVACY_INTRO =
  "Wasn't Me is a free party game you play in your browser (or the app, which is the same website). There are **no accounts, no ads, no cookies, and we never sell or share your data for advertising**. This page lists everything the game keeps, why, and for how long.";

export const DATA_ITEMS: readonly DataItem[] = [
  {
    what: 'Your nickname and avatar',
    why: 'So the others at the table know who you are.',
    where: 'Your device, and the game server while you are in a room.',
    kept: 'On your device until you clear it. On the server until the room closes (see below).',
  },
  {
    what: 'Room chat',
    why: 'So players in the same room can talk. Each message carries your nickname and avatar.',
    where: 'The game server, and the screens of everyone in that room.',
    kept: 'The last 80 messages of a room, deleted when the room closes. A room closes 30 minutes after anyone last did anything in it.',
  },
  {
    what: 'The game itself (cards, turns, theories, who is host)',
    why: 'To run the game.',
    where: 'The game server.',
    kept: 'Deleted when the room closes, 30 minutes after the last activity.',
  },
  {
    what: 'A random device code',
    why: 'Your browser makes up a random code the first time you play, so the server knows it is you when you reconnect. It is not tied to your name, phone number or anything else.',
    where: 'Your device, and the game server while you are in a room.',
    kept: 'On your device until you clear it. On the server until the room closes.',
  },
  {
    what: 'Anonymous player counts',
    why: 'To know how many people play and come back. We store a one-way scrambled (salted SHA-256) version of your device code, never the code itself, with when it was first and last seen, how many rooms it joined and how it arrived (made the room, invite link, typed code).',
    where: 'Our stats database on Cloudflare.',
    kept: 'Currently kept with no end date. Not sent at all if your browser has Do Not Track or Global Privacy Control turned on.',
  },
  {
    what: 'Game and visit stats',
    why: 'To see what works: when a room is made, when a game starts and ends (case, number of players and bots, settings, turns, length, how it ended), and for a visit, which page and where it came from (a link tag or the name of the referring site, never a full address).',
    where: 'Our stats database on Cloudflare.',
    kept: 'Deleted automatically 13 months after it was recorded (the anonymous device row, 13 months after you last played). Visits are not sent if your browser asks not to be tracked. None of this has your name in it.',
  },
  {
    what: 'Crash reports',
    why: 'To fix bugs. When something breaks, your browser sends the error message, where in the code it happened, the page path (no query), the room code if any, and your browser’s user agent (browser and system version).',
    where: 'Our database on Cloudflare, and Cloudflare’s server logs.',
    kept: 'Database: until the bug is fixed, then deleted automatically 90 days later. Server logs: a few days (Cloudflare deletes them after at most 7).',
  },
  {
    what: 'Feedback you send',
    why: 'To read it and act on it. We keep what you write, the category and star rating you pick, the room code if you were in a game, the page path and your browser’s user agent. Your nickname is not sent.',
    where: 'Our database on Cloudflare.',
    kept: 'Until we’ve dealt with it, then deleted automatically 12 months after it came in. Please don’t put personal details in feedback.',
  },
  {
    what: 'Chat reports',
    why: 'To deal with someone breaking the house rules. When you report a player from the room chat we get the room code, their nickname and the last 10 chat messages in the room (with the names on them). Your own nickname is not sent.',
    where: 'Our database on Cloudflare, with the rest of the feedback.',
    kept: 'Until we’ve dealt with it, then deleted automatically 12 months after it came in.',
  },
  {
    what: 'Your IP address',
    why: 'Every website sees it to send you the page. We use it only to slow down someone flooding the server with requests (a per-minute counter).',
    where: 'Cloudflare and Vercel, as part of delivering the game.',
    kept: 'We never write it to our database or our own logs. Cloudflare and Vercel handle it under their own policies.',
  },
  {
    what: 'Page-view analytics (Vercel Web Analytics)',
    why: 'To count visits to the start page and to rooms. Room codes are removed from the address before it is sent. No cookies are used.',
    where: 'Vercel.',
    kept: 'Per Vercel’s own terms. Not sent if your browser asks not to be tracked.',
  },
  {
    what: 'Settings and game notes on your device',
    why: 'Your sound, vibration, animation and text-size settings, which hints you’ve seen, your detective notebook for your last 20 games, which room you were last in, and a few things for the current tab only (cards you’ve picked, chat you’ve read).',
    where: 'Only your device (browser storage). Never sent to us.',
    kept: 'Until you clear the site’s data or uninstall the app. Tab-only items go when you close the tab.',
  },
];

export const PRIVACY: readonly LegalSection[] = [
  {
    title: 'Who runs the servers',
    note: 'the fine print',
    items: [
      '**Vercel** hosts the website and counts page views.',
      '**Cloudflare** runs the game server, our small stats and feedback database, its logs and the flood protection.',
      'Both may process data in countries other than yours. We use no other services: the fonts ship with the game, so your device never asks Google or anyone else for them.',
      'If you send an invite with the **WhatsApp** button, WhatsApp opens with the invite text; what happens there is up to WhatsApp.',
    ],
  },
  {
    title: 'What we don’t do',
    items: [
      'No accounts, no email, no phone number, no contacts, no location, no camera or microphone.',
      'No advertising, no ad trackers, and we never sell your data.',
      'No cookies, and nothing that follows you around other websites.',
    ],
  },
  {
    title: 'Other players',
    note: 'be nice',
    items: [
      'Your nickname, avatar and chat messages are shown to everyone in your room, including spectators. Anyone with the room code can join while there is a free seat or spot to watch. Don’t share anything in a nickname or chat you wouldn’t want strangers to see.',
    ],
  },
  {
    title: 'Children',
    items: [
      "Wasn't Me is not made for or aimed at children under 13, and we don’t knowingly collect anything from them. If you think a child has sent us something (in feedback, say), tell us and we’ll delete it.",
    ],
  },
  {
    title: 'Your choices and deleting your data',
    note: 'it’s yours',
    items: [
      'To wipe everything on your device, clear this site’s data in your browser, or uninstall the app.',
      'Turn on **Do Not Track** or **Global Privacy Control** in your browser and the game sends no visit stats, no player counts and no page-view analytics.',
      'Room data (names, avatars, chat, the game) deletes itself 30 minutes after a room goes quiet.',
      `To ask what we hold or to have feedback or other data deleted, use **Send feedback** in the game${orEmail}. The stats and crash reports have no names in them, so give us what you can (a room code, roughly when, what you wrote) and we’ll find and delete it. You can also ask us to correct it or stop using it, and complain to your local data protection authority.`,
    ],
  },
  {
    title: 'Changes',
    items: [`If this changes, we’ll update this page and the date at the top. Questions: use **Send feedback** in the game${orEmail}.`],
  },
];

export const TERMS_INTRO =
  "By playing Wasn't Me you agree to these terms. They’re short, so please read them.";

export const TERMS: readonly LegalSection[] = [
  {
    title: 'The game',
    items: [
      "Wasn't Me is free to play. There are no accounts and nothing to buy.",
      'The game, its cases, art and the mascot belong to us. Please don’t copy them or pass them off as your own.',
    ],
  },
  {
    title: 'Be decent',
    note: 'house rules',
    items: [
      'Pick a nickname and write chat messages you’d be happy for anyone at the table to read.',
      'No hate, harassment, threats, sexual content, spam, or other people’s personal details. Don’t pretend to be someone you’re not.',
      'Don’t cheat by attacking, overloading or reverse-engineering the game server, or by using bots to spoil games for others.',
    ],
  },
  {
    title: 'Hosts and removal',
    items: [
      'The host of a room can remove anyone from it. Strong swearing and slurs in names and chat are blanked out automatically.',
      'Rooms are private and we don’t watch them. If someone breaks the rules, tap their message in the chat to **Mute** or **Report** them, or leave the room and tell us with **Send feedback**.',
    ],
  },
  {
    title: 'No warranty',
    note: 'the boring bit',
    items: [
      'The game is provided **as is**, without any warranty. It may have bugs, go down, or lose a game in progress.',
      'As far as the law allows, we aren’t liable for any loss that comes from using it. Nothing here limits rights you have by law that can’t be limited.',
    ],
  },
  {
    title: 'Changes',
    items: [
      'We may change the game, or these terms, at any time. If the terms change we’ll update this page and the date at the top; playing after that means you accept the new version.',
      `Questions: use **Send feedback** in the game${orEmail}. How we handle data is on the Privacy page.`,
    ],
  },
];
