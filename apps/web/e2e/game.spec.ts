import { expect, test, type Browser, type BrowserContext, type Locator, type Page, type WebSocketRoute } from '@playwright/test';

const WHO = ['founder', 'intern', 'tenx', 'pm', 'designer', 'dog'];
const HOW = ['rm_rf', 'force_push', 'friday_deploy', 'unpaid_bill', 'chai', 'cable'];
const WHERE = ['pantry', 'server_room', 'pingpong', 'rooftop', 'boardroom', 'nap_pod'];
const WHEN = ['standup', 'lunch', 'rehearsal', 'deploy_2am'];

const contexts: BrowserContext[] = [];

async function newPlayer(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext();
  contexts.push(ctx);
  return ctx.newPage();
}

// The browser outlives each test: close its players' pages, or they stay connected in the
// background (heartbeats, animations), slowing the next test, and a failure's page snapshot
// can come from one of them instead of the page that got stuck.
// Closing gets its own time on top of the test's budget.
test.afterEach(async ({}, testInfo) => {
  testInfo.setTimeout(testInfo.timeout + 30_000);
  // Wait for every close: one left running into the next test could take that test's browser
  // context down with it before it even starts.
  await Promise.all(contexts.splice(0).map((c) => c.close().catch(() => undefined)));
});

/**
 * Tap a lobby control until `shows` says the change took. On a loaded machine WebKit now and then
 * loses a tap outright (no click reaches the page), and a game started with the wrong settings
 * plays on for minutes before anything fails. A player would just tap again: do the same.
 * The change shows the moment the tap lands (the screen doesn't wait for the server), so a
 * second tap only goes in when the first never arrived.
 */
async function tapUntil(tap: Locator, shows: () => Promise<void>) {
  await expect(async () => {
    if (!(await shows().then(() => true, () => false))) await tap.click();
    await shows();
  }).toPass({ timeout: 20_000, intervals: [500, 1000, 2000] });
}

/**
 * Tap Create room and wait for the new room's page. On a loaded machine WebKit very rarely loses
 * the very first tap after the page loads (no request is sent at all); a player would just tap
 * again, so do the same once instead of failing the whole run on it.
 */
async function createRoom(page: Page) {
  const button = page.getByRole('button', { name: 'Create room' });
  await button.click();
  try {
    await page.waitForURL(/\/[A-Z]{4}$/, { timeout: 10_000, waitUntil: 'commit' });
  } catch {
    if (await button.isEnabled().catch(() => false)) await button.click();
    await page.waitForURL(/\/[A-Z]{4}$/, { waitUntil: 'commit' });
  }
}

async function fillProfile(page: Page, name: string) {
  await page.getByLabel('Nickname').fill(name);
  await page.getByRole('button', { name: 'Join room' }).click();
}

async function myHand(page: Page): Promise<string[]> {
  await page.getByRole('button', { name: /^Hand/ }).click();
  const items = page.getByTestId('my-hand').locator('li');
  await expect(items.first()).toBeVisible();
  const ids = await items.evaluateAll((els) => els.map((e) => e.getAttribute('data-card') ?? ''));
  await page.getByRole('button', { name: /Board$/ }).click();
  return ids;
}

/** The page whose player can act right now (has an enabled Accuse button). */
async function activePage(pages: Page[]): Promise<Page> {
  for (let attempt = 0; attempt < 60; attempt++) {
    for (const p of pages) {
      const accuse = p.getByRole('button', { name: /Accuse$/ });
      if ((await accuse.count()) && (await accuse.isEnabled())) return p;
    }
    await pages[0]!.waitForTimeout(250);
  }
  throw new Error('Nobody can act');
}

/** Press and hold the accusation stamp until it inks up and fires (a plain click sends nothing). */
async function holdStamp(page: Page) {
  const stamp = page.getByTestId('confirm-accuse');
  await stamp.scrollIntoViewIfNeeded();
  const box = await stamp.boundingBox();
  if (!box) throw new Error('No accusation stamp on screen');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
  // A held stamp lands on the folder for a beat before the accusation goes out.
  await expect(page.getByTestId('accuse-modal')).toBeHidden();
}

/** Answer any disprove request and dismiss "shown" popups until the theory is resolved. */
async function settleTheory(pages: Page[], theorist: Page) {
  for (let attempt = 0; attempt < 80; attempt++) {
    for (const p of pages) {
      const modal = p.getByTestId('disprove-modal');
      if (await modal.isVisible()) {
        const choice = modal.locator('button[data-testid^="disprove-"]:enabled').first();
        if (await choice.count()) await choice.click({ timeout: 3000 }).catch(() => undefined);
      }
    }
    if (await theorist.getByTestId('shown-modal').isVisible()) {
      await theorist.getByRole('button', { name: 'Got it' }).click();
      return;
    }
    await theorist.waitForTimeout(250);
  }
  throw new Error('Theory never resolved');
}

test('three players create, join, play to the reveal, reconnect and rematch', async ({ browser }) => {
  // Up to twelve accusations, as luck has it: on a slow CI machine a healthy run can take over 3 minutes.
  test.setTimeout(300_000);
  const host = await newPlayer(browser);
  await host.goto('/');
  await createRoom(host);
  const code = new URL(host.url()).pathname.slice(1);
  await fillProfile(host, 'Arjun');
  await expect(host.getByTestId('room-code')).toHaveText(code);

  const p2 = await newPlayer(browser);
  const p3 = await newPlayer(browser);
  // One joins via the landing page code box, one by opening the link.
  await p2.goto('/');
  await p2.getByLabel('Room code').fill(code.toLowerCase());
  await p2.getByRole('button', { name: 'Join', exact: true }).click();
  // The room page is reached by an in-app navigation, which never fires a fresh 'load' event:
  // waiting for that only adds a long, flaky wait on a slow machine. The next step waits for the form.
  await p2.waitForURL(`/${code}`, { waitUntil: 'commit' });
  await fillProfile(p2, 'Priya');
  await p3.goto(`/${code}`);
  await fillProfile(p3, 'Rahul');

  const pages = [host, p2, p3];
  await expect(host.getByTestId('player-list').locator('li')).toHaveCount(3);
  await expect(p2.getByText('Waiting for Arjun to start')).toBeVisible();

  // Host: turn the timer off so the test isn't racing the clock, then start.
  await host.getByRole('radio', { name: 'Off' }).click();
  await expect(p3.getByRole('radio', { name: 'Off' })).toHaveAttribute('aria-checked', 'true');
  await host.getByRole('button', { name: /Start the investigation/ }).click();
  for (const p of pages) {
    await expect(p.getByTestId('turn-status')).toBeVisible();
    // 3-player games: two private tips each, shown once in an inbox.
    await expect(p.getByTestId('inbox').locator('li')).toHaveCount(2);
    await p.getByRole('button', { name: 'Noted' }).click();
  }

  // A quick reaction shows on the sender's mugshot for everyone else.
  await p2.getByTestId('react-button').click();
  await p2.getByTestId('react-suspicious').click();
  await expect(p3.getByTestId('player-Priya').locator('[data-reaction="suspicious"]')).toBeVisible();

  // Hands are private and disjoint; tips sit next to the hand.
  const hands = await Promise.all(pages.map(myHand));
  await host.getByRole('button', { name: /^Hand/ }).click();
  await expect(host.getByTestId('clues').getByTestId('clue')).toHaveCount(2);
  await host.getByRole('button', { name: /Board$/ }).click();
  for (const h of hands) expect(h).toHaveLength(6); // 3 players with When: 18 cards → 6 each
  expect(new Set(hands.flat()).size).toBe(18);

  // Turn 1: the active player makes a theory; someone disproves (or nobody can).
  const first = await activePage(pages);
  for (const id of [WHO[0], HOW[0], WHERE[0], WHEN[0]]) await first.getByTestId(`board-${id}`).click();
  await first.getByRole('button', { name: /Make theory/ }).click();
  await settleTheory(pages, first);
  await first.getByRole('button', { name: /End turn/ }).click();

  // Refresh a player mid-game: same seat, same hand.
  const refreshed = pages.find((p) => p !== first)!;
  const idx = pages.indexOf(refreshed);
  const before = hands[idx]!;
  await refreshed.reload();
  await expect(refreshed.getByTestId('turn-status')).toBeVisible();
  expect(await myHand(refreshed)).toEqual(before);
  const name = ['Arjun', 'Priya', 'Rahul'][idx]!;
  await expect(refreshed.getByTestId(`player-${name}`)).toContainText('(you)');

  // Run the logs: private answer, uses up the turn, everyone else just sees that it happened.
  const logger = await activePage(pages);
  await logger.getByRole('button', { name: /Run the logs/ }).click();
  await logger.getByTestId('logs-q-who-technical').click();
  await logger.getByTestId('logs-run').click();
  await expect(logger.getByTestId('logs-result')).toContainText(/YES|NO/);
  await logger.getByRole('button', { name: 'Got it' }).click();
  const watcher = pages.find((p) => p !== logger)!;
  await watcher.getByRole('button', { name: /^Log/ }).click();
  await expect(watcher.getByTestId('event-log')).toContainText('ran the logs.');
  await expect(watcher.getByTestId('event-log')).not.toContainText('technical');
  await watcher.getByRole('button', { name: /Board$/ }).click();

  // Play on: whoever's turn it is accuses until the case is solved or goes cold (max 9 wrong).
  for (let i = 0; i < 12; i++) {
    if (await host.getByTestId('reveal').isVisible()) break;
    const p = await activePage(pages).catch(() => null);
    if (!p) break;
    await p.getByRole('button', { name: /Accuse$/ }).click();
    const modal = p.getByTestId('accuse-modal');
    for (const id of [WHO[i % 6], HOW[(i + 1) % 6], WHERE[(i + 2) % 6], WHEN[i % 4]]) await modal.getByTestId(`accuse-${id}`).click();
    await modal.getByRole('button', { name: 'Next' }).click();
    await expect(p.getByRole('heading', { name: /This is final/ })).toBeVisible();
    await holdStamp(p);
    await p.waitForTimeout(300);
  }

  for (const p of pages) {
    await expect(p.getByTestId('reveal')).toBeVisible();
    await expect(p.getByTestId('root-cause')).toContainText('Root cause:');
    await expect(p.getByTestId('scoreboard')).toBeVisible();
    // Hindsight is computed on the server after the game, then shown to everyone.
    await expect(p.getByTestId('hindsight').locator('li')).toHaveCount(3);
  }

  // Rematch: host only, back to the lobby with the scoreboard kept.
  await expect(p2.getByText(/Waiting for Arjun to start a rematch/)).toBeVisible();
  await host.getByTestId('rematch').click();
  await expect(host.getByRole('button', { name: /Start rematch/ })).toBeVisible();
  await expect(p3.getByTestId('scoreboard')).toContainText('1 case');
});

test('one human plus three bots: a different case, Leaker mode, the vote and a rematch', async ({ browser }) => {
  // Leaker mode gives every honest "can't disprove" a short public pause, so this game runs longer.
  test.setTimeout(480_000);
  const me = await newPlayer(browser);
  await me.goto('/');
  await createRoom(me);
  await fillProfile(me, 'Arjun');

  // Lobby: three sharp bots, the hostel case, no When, no timer, Leaker mode on. Each change is
  // checked before the next, so a lost tap fails here, not as a game that never ends.
  const seated = me.getByRole('button', { name: /^Remove / });
  const coming = me.getByText('Bot on its way');
  for (let i = 0; i < 3; i++) await me.getByRole('button', { name: /Sharp bot/ }).click();
  await expect(async () => {
    // A bot still on its way already holds its seat: only ask again for one that was never asked for.
    if ((await seated.count()) + (await coming.count()) < 3) await me.getByRole('button', { name: /Sharp bot/ }).click();
    await expect(seated).toHaveCount(3, { timeout: 3000 });
  }).toPass({ timeout: 30_000 });
  await expect(me.getByTestId('player-list')).toContainText('sharp bot');
  const caseSelect = me.getByRole('combobox', { name: 'Case' });
  await caseSelect.selectOption('maggi');
  await expect(caseSelect).toHaveValue('maggi');
  const includeWhen = me.getByRole('switch', { name: 'Include When' });
  await tapUntil(includeWhen, () => expect(includeWhen).toHaveAttribute('aria-checked', 'false', { timeout: 2000 }));
  const timerOff = me.getByRole('radiogroup', { name: 'Turn timer' }).getByRole('radio', { name: 'Off' });
  await tapUntil(timerOff, () => expect(timerOff).toHaveAttribute('aria-checked', 'true', { timeout: 2000 }));
  const leaker = me.getByRole('switch', { name: 'Leaker mode' });
  await tapUntil(leaker, () => expect(leaker).toHaveAttribute('aria-checked', 'true', { timeout: 2000 }));
  await me.getByRole('button', { name: /Start the investigation/ }).click();

  // Briefing: either "you're the Leaker" or the Leaker-mode warning, plus a tip.
  await expect(me.getByTestId('inbox')).toContainText(/Leaker/);
  await me.getByRole('button', { name: 'Noted' }).click();
  // The game has the lobby's settings: the hostel case without its When row (the play loop below
  // only ever picks three cards, so with a fourth row it would never get to make a theory).
  await expect(me.getByTestId('board-roommate')).toBeVisible();
  await expect(me.getByTestId('board-midnight')).toHaveCount(0);
  // Even deal (on by default): without When the hostel case has 15 cards to deal, so 4 players
  // get one spare card (the Fresher, clothes iron or Laundry Room) and everyone holds 4; with 5
  // (a slow bot button can seat a fourth bot) none is needed. Either way nothing lies face-up.
  const seats = await me.getByRole('list', { name: 'Players' }).getByRole('listitem').count();
  const spareCount = ({ 4: 1, 5: 0, 6: 3 } as Record<number, number>)[seats] ?? 0;
  await expect
    .poll(async () => (await Promise.all(['fresher', 'iron', 'laundry'].map((id) => me.getByTestId(`board-${id}`).count()))).reduce((a, b) => a + b, 0))
    .toBe(spareCount);
  // A bot's opening theory can ask me for a card first, and that dialog covers the tabs: show one, then look.
  await expect(async () => {
    const disprove = me.getByTestId('disprove-modal');
    if (await disprove.isVisible()) {
      await disprove.locator('button[data-testid^="disprove-"]:enabled:not([data-testid="disprove-lie"])').first().click({ timeout: 3000 }).catch(() => undefined);
      await expect(disprove).toBeHidden({ timeout: 3000 });
    }
    if (await me.getByTestId('inbox').isVisible()) await me.getByRole('button', { name: 'Noted' }).click({ timeout: 3000 });
    expect(await myHand(me)).toHaveLength((15 + spareCount) / seats);
  }).toPass({ timeout: 45_000 });

  // Play until the case closes: theory on my turn, show a card when asked.
  for (let i = 0; i < 400; i++) {
    if (await me.getByTestId('reveal').isVisible()) break;
    const disprove = me.getByTestId('disprove-modal');
    // The briefing can come back (it steps aside for a card owed, then returns): close it again.
    if (await me.getByTestId('inbox').isVisible()) {
      await me.getByRole('button', { name: 'Noted' }).click({ timeout: 3000 }).catch(() => undefined);
    } else if (await disprove.isVisible()) {
      const card = disprove.locator('button[data-testid^="disprove-"]:enabled:not([data-testid="disprove-lie"])').first();
      if (await card.count()) await card.click({ timeout: 3000 }).catch(() => undefined); // it can be shown for you first
    } else if (await me.getByTestId('shown-modal').isVisible()) {
      await me.getByRole('button', { name: 'Got it' }).click({ timeout: 3000 }).catch(() => undefined);
    } else if (await me.getByRole('button', { name: /End turn/ }).isVisible()) {
      // A popup can open between the checks above and this tap; then just go round again.
      await me.getByRole('button', { name: /End turn/ }).click({ timeout: 3000 }).catch(() => undefined);
    } else if (await me.getByRole('button', { name: /Make theory/ }).isVisible()) {
      // Only tap cards that aren't picked yet: a second tap on a picked card takes it back off.
      for (const id of ['roommate', 'kettle', 'room_204']) {
        const card = me.getByTestId(`board-${id}`);
        if ((await card.getAttribute('aria-pressed').catch(() => null)) !== 'true') await card.click({ timeout: 3000 }).catch(() => undefined);
      }
      await me.getByRole('button', { name: /Make theory/ }).click({ timeout: 3000 }).catch(() => undefined);
    }
    await me.waitForTimeout(250);
  }

  const reveal = me.getByTestId('reveal');
  await expect(reveal).toBeVisible();
  await expect(reveal).toContainText('Hostel complaint');
  await expect(me.getByTestId('root-cause')).toContainText('Verdict:');
  // The Leaker vote: pick someone, then the bots vote and the Leaker is revealed.
  await expect(me.getByTestId('leaker-vote')).toBeVisible();
  await expect(me.getByTestId('rematch')).toBeDisabled();
  await me.getByTestId('leaker-vote').locator('button').first().click();
  await expect(me.getByTestId('leaker-name')).toContainText('the Leaker', { timeout: 30_000 });
  await expect(me.getByTestId('hindsight').locator('li')).toHaveCount(4);
  await expect(me.getByTestId('scoreboard')).toContainText('pts');
  await me.getByTestId('rematch').click();
  await expect(me.getByRole('button', { name: /Start rematch/ })).toBeVisible();
});

test('a dropped connection (phone asleep, bad Wi-Fi) recovers on its own', async ({ browser }) => {
  // Its own player, like every other test, so the cleanup between tests owns this page too.
  const page = await newPlayer(browser);
  // Proxy the room socket so the test can cut it from the server side.
  const sockets: WebSocketRoute[] = [];
  await page.routeWebSocket(/\/parties\/room\//, (ws) => {
    ws.connectToServer();
    sockets.push(ws);
  });
  await page.goto('/');
  await createRoom(page);
  await fillProfile(page, 'Arjun');
  await expect(page.getByTestId('player-list')).toContainText('Arjun');
  await sockets.at(-1)!.close({ code: 1006, reason: 'phone slept' });
  await expect(page.getByText('Connection lost')).toBeVisible({ timeout: 5000 });
  await expect(page.getByText('Connection lost')).toBeHidden({ timeout: 10_000 });
  await expect(page.getByTestId('player-list')).toContainText('Arjun (you)');
  expect(sockets.length).toBe(2);
});

test('swiping out of a room leaves a way back to it, and Leave says you left', async ({ browser }) => {
  const page = await newPlayer(browser);
  await page.goto('/');
  await createRoom(page);
  await fillProfile(page, 'Meera');
  await expect(page.getByTestId('player-list')).toContainText('Meera (you)');
  const room = page.url();
  // The phone's back swipe, then a fresh visit (the tab closed and the site opened again).
  await page.goBack();
  const back = page.getByRole('button', { name: /^Back to room/ });
  await expect(back).toBeVisible();
  await expect(page.getByText('You’re still in this one.')).toBeVisible();
  await page.goto('/');
  await back.click();
  await page.waitForURL(room);
  await expect(page.getByTestId('player-list')).toContainText('Meera (you)');
  await page.getByRole('button', { name: 'Leave room' }).click();
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(back).toBeVisible();
  await expect(page.getByText('You left just now.')).toBeVisible();
});

test('feedback reaches the admin dashboard', async ({ page }) => {
  const password = process.env.E2E_ADMIN_PASSWORD ?? 'dev-admin';
  const note = `Timer froze after a refresh ${Date.now()}`;
  await page.goto('/');
  await page.getByRole('button', { name: 'Send feedback' }).click();
  await page.getByTestId('feedback-form').getByRole('radio', { name: /Bug/ }).click();
  await page.getByRole('radio', { name: '4 out of 5' }).click();
  await page.getByTestId('feedback-form').locator('textarea').fill(note);
  await page.getByTestId('feedback-form').getByRole('button', { name: 'Send feedback' }).click();
  await expect(page.getByTestId('feedback-sent')).toBeVisible();

  await page.goto('/admin');
  await page.getByLabel('Admin password').fill('definitely-wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Wrong password' })).toBeVisible();
  await page.getByLabel('Admin password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('admin')).toBeVisible();
  await expect(page.getByText('Games started per day')).toBeVisible();

  await page.getByRole('button', { name: /Feedback/ }).click();
  const item = page.getByTestId('admin-feedback-item').filter({ hasText: note });
  await expect(item).toBeVisible();
  await expect(item).toContainText('★★★★');
  await item.getByRole('button', { name: 'Mark done' }).click();
  await expect(page.getByTestId('admin-feedback-item').filter({ hasText: note })).toHaveCount(0);
  await page.getByRole('button', { name: /Bugs/ }).click();
  await expect(page.getByTestId('admin-bugs')).toBeVisible();
});

test('the whole board fits a desktop screen', async ({ browser }) => {
  // Every other test plays on a phone, where the board is laid out another way.
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  contexts.push(ctx);
  const me = await ctx.newPage();
  await me.goto('/');
  await createRoom(me);
  await fillProfile(me, 'Meera');
  for (const seats of [2, 3]) {
    await me.getByRole('button', { name: /Easy bot/ }).click();
    await expect(me.getByTestId('player-list').locator('li').filter({ hasText: /Meera|bot/ })).toHaveCount(seats);
  }
  await me.getByRole('button', { name: /Start the investigation/ }).click();
  await me.getByRole('button', { name: 'Noted' }).click();
  // In sight without scrolling: hidden by the board's own scroll area counts as out of sight too.
  for (const id of [...WHO, ...HOW, ...WHERE, ...WHEN]) await expect(me.getByTestId(`board-${id}`)).toBeInViewport({ ratio: 0.9 });
});

test('learning aids: room chat, handing over host, easy tips and guided notes', async ({ browser }) => {
  test.setTimeout(180_000);
  const host = await newPlayer(browser);
  await host.goto('/');
  await createRoom(host);
  const code = new URL(host.url()).pathname.slice(1);
  await fillProfile(host, 'Arjun');
  const p2 = await newPlayer(browser);
  await p2.goto(`/${code}`);
  await fillProfile(p2, 'Priya');
  await expect(host.getByTestId('player-list').locator('li')).toHaveCount(2);

  // Chat in the lobby: Priya writes, Arjun sees it waiting (unread) and reads it.
  await p2.getByTestId('chat-button').click();
  await p2.getByTestId('chat-input').fill('who brings the chai?');
  await p2.getByTestId('chat-input').press('Enter');
  await expect(p2.getByTestId('chat-panel')).toContainText('who brings the chai?');
  await expect(host.getByTestId('chat-button')).toHaveAccessibleName(/1 unread/);
  await host.getByTestId('chat-button').click();
  await expect(host.getByTestId('chat-panel')).toContainText('Priya');
  await expect(host.getByTestId('chat-panel')).toContainText('who brings the chai?');
  await host.getByRole('button', { name: 'Close chat' }).click();
  await p2.getByRole('button', { name: 'Close chat' }).click();

  // Arjun hands host to Priya, who now fills in the case.
  await host.getByRole('button', { name: 'Make Priya the host' }).click();
  // Two taps, like Kick: it can't be taken back.
  await host.getByRole('button', { name: 'Tap again to make Priya the host' }).click();
  await expect(p2.getByRole('button', { name: /Easy bot/ })).toBeVisible();
  await p2.getByRole('button', { name: /Easy bot/ }).click();
  await expect(p2.getByTestId('player-list').locator('li')).toHaveCount(3);
  const guided = p2.getByRole('radiogroup', { name: 'Notebook' }).getByRole('radio', { name: 'Guided' });
  await tapUntil(guided, () => expect(guided).toHaveAttribute('aria-checked', 'true', { timeout: 2000 }));
  const easy = p2.getByRole('radiogroup', { name: 'Tips' }).getByRole('radio', { name: 'Easy' });
  await tapUntil(easy, () => expect(easy).toHaveAttribute('aria-checked', 'true', { timeout: 2000 }));
  const timerOff = p2.getByRole('radiogroup', { name: 'Turn timer' }).getByRole('radio', { name: 'Off' });
  await tapUntil(timerOff, () => expect(timerOff).toHaveAttribute('aria-checked', 'true', { timeout: 2000 }));
  await expect(host.getByRole('radiogroup', { name: 'Tips' }).getByRole('radio', { name: 'Easy' })).toHaveAttribute('aria-checked', 'true');
  await p2.getByRole('button', { name: /Start the investigation/ }).click();

  // The tips first.
  for (const p of [host, p2]) {
    // Wait for the tips to open (a bot's disprove request can come first), then close them.
    let noted = false;
    await expect(async () => {
      const disprove = p.getByTestId('disprove-modal');
      if (await disprove.isVisible()) await disprove.locator('button[data-testid^="disprove-"]:enabled').first().click({ timeout: 3000 }).catch(() => undefined);
      if (!noted && (await p.getByTestId('inbox').isVisible())) {
        await p.getByRole('button', { name: 'Noted' }).click({ timeout: 3000 });
        noted = true;
      }
      expect(noted).toBe(true);
      await expect(p.getByTestId('inbox')).toBeHidden({ timeout: 1000 });
    }).toPass({ timeout: 30_000 });
  }

  // Guided notes: on by default, with a switch to work it out yourself.
  await host.getByRole('button', { name: /Notebook/ }).first().click();
  const sw = host.getByTestId('guide-switch');
  await expect(sw).toBeChecked();
  await sw.uncheck();
  await expect(sw).not.toBeChecked();
  await sw.check();

  // Chat works mid-game too, from the top bar. (The bot may ask for a card meanwhile: that comes first.)
  const answerAsked = async (p: Page) => {
    const disprove = p.getByTestId('disprove-modal');
    if (await disprove.isVisible()) await disprove.locator('button[data-testid^="disprove-"]:enabled').first().click({ timeout: 3000 }).catch(() => undefined);
    if (await p.getByTestId('shown-modal').isVisible()) await p.getByRole('button', { name: 'Got it' }).click({ timeout: 3000 }).catch(() => undefined);
  };
  await expect(async () => {
    await answerAsked(host);
    if (!(await host.getByTestId('chat-panel').isVisible())) await host.getByTestId('chat-button').click({ timeout: 3000 });
    await host.getByTestId('chat-input').fill('it was the dog', { timeout: 3000 });
    await host.getByRole('button', { name: 'Send message' }).click({ timeout: 3000 });
    await expect(host.getByTestId('chat-panel')).toContainText('it was the dog', { timeout: 3000 });
  }).toPass({ timeout: 45_000 });
  await expect(p2.getByTestId('chat-button')).toHaveAccessibleName(/unread/);
  await host.getByRole('button', { name: 'Close chat' }).click();
  await answerAsked(host);
});
