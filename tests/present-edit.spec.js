import { test, expect, slideUrl, SLIDES, stays, standInForEdits, edit } from './fixtures.js';

// Present and edit (present-edit.js): the editor dressed as the slideshow, full screen and still
// editable. The test browser is signed out and can only view the test deck, where it isn't offered;
// so these tests take the viewer for an editor, with the Text box button Slides builds only for one
// (slides-dom.js's canEdit), and check all but the editing itself, which is tried by hand.

const SHORTCUT = 'ControlOrMeta+Alt+Enter';
const KEYS = process.platform === 'darwin' ? '⌘+Option+Enter' : 'Ctrl+Alt+Enter';
const on = (page) => page.locator('html[data-slides-companion-present-edit]');
const bar = (page) => page.locator('.slides-companion-present-bar');
const slideNumber = (page) => page.locator('.slides-companion-present-page');
const barMenu = (page) => page.locator('.slides-companion-present-menu');
const fullScreen = (page) => page.evaluate(() => document.fullscreenElement?.tagName ?? null);
const box = (page, selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x, y, width, height].map(Math.round);
    });

// The deck in the editor, on slide 2 (text), as one who can edit it unless `viewer`; with `edits`,
// where a test can stand in for edits (fixtures.js). The slide strip draws the first ten of its
// eleven slides here, the last only once it's scrolled to it.
async function openDeck(context, { viewer = false, edits = false } = {}) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(slideUrl(SLIDES.text));
  if (edits) await standInForEdits(page);
  await expect(page.locator('#punch-start-presentation-left')).toBeVisible();
  await expect(
    page.locator(`.punch-filmstrip-thumbnail[data-slide-page-id="${SLIDES.text}"]`),
  ).toBeAttached();
  if (!viewer)
    await page.evaluate(() => {
      const button = document.createElement('div');
      button.id = 'textboxButton';
      button.hidden = true;
      document.body.append(button);
    });
  return page;
}

async function start(page) {
  await page.keyboard.press(SHORTCUT);
  await expect(on(page)).toBeAttached();
  await expect.poll(() => fullScreen(page)).toBe('HTML');
}

test('from the Slideshow menu, the slide fills the screen as in a slideshow, and Esc brings the editor back as it was', async ({
  context,
}) => {
  const page = await openDeck(context);
  const editor = await box(page, '#canvas');

  // Under Slideshow's arrow, after "Start from beginning", with its keys.
  await page.locator('#punch-start-presentation-right').click();
  const item = page.locator('.slides-companion-present-edit-menuitem');
  await expect(item).toBeVisible();
  await expect(item.locator('.goog-menuitem-accel')).toHaveText(KEYS);
  expect(
    await item.evaluate((element) =>
      Boolean(element.previousElementSibling.querySelector('.docs-icon-filter-1-18x18')),
    ),
  ).toBe(true);
  await item.click();
  await expect(on(page)).toBeAttached();
  await expect.poll(() => fullScreen(page)).toBe('HTML');
  await expect(page.locator('.punch-present-menu')).toBeHidden();

  // Only the slide, as wide as the screen, on black.
  for (const side of ['.filmstrip', '#speakernotes-container', '#docs-chrome'])
    await expect(page.locator(side)).toBeHidden();
  await expect.poll(async () => (await box(page, '#canvas'))[2]).toBeGreaterThan(1270);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    'rgb(0, 0, 0)',
  );
  // The slideshow's bar, out of sight until the pointer comes near.
  await expect(bar(page)).toHaveAttribute('data-hidden', '');
  await expect(slideNumber(page)).toHaveText('2');

  await page.keyboard.press('Escape');
  await expect(on(page)).not.toBeAttached();
  await expect.poll(() => fullScreen(page)).toBe(null);
  await expect(page.locator('.filmstrip')).toBeVisible();
  await expect(page.locator('#docs-chrome')).toBeVisible();
  await expect(bar(page)).not.toBeAttached();
  await expect.poll(() => box(page, '#canvas')).toEqual(editor);
  // It shows the slide it was on.
  expect(await page.evaluate(() => location.hash)).toBe(`#slide=id.${SLIDES.text}`);
});

test('at any zoom, the slide fills the screen, and the editor’s zoom comes back after', async ({
  context,
}) => {
  const page = await openDeck(context);
  const zoomBox = page.locator('#zoomSelect input');
  for (const zoom of ['200', '50']) {
    await zoomBox.click();
    await zoomBox.fill(zoom);
    await page.keyboard.press('Enter');
    await expect(zoomBox).toHaveValue(`${zoom}%`);
    const zoomed = await box(page, '#canvas');
    await start(page);
    await expect.poll(async () => (await box(page, '#canvas'))[2]).toBeGreaterThan(1270);
    // Its list, through which the zoom went to Fit, never shows.
    await stays(() => page.locator('.goog-menu:visible').count(), 0);
    await page.keyboard.press('Escape');
    await expect(on(page)).not.toBeAttached();
    await expect(zoomBox).toHaveValue(`${zoom}%`);
    // As big as before (Slides centres it anew).
    await expect.poll(async () => (await box(page, '#canvas')).slice(2)).toEqual(zoomed.slice(2));
    await expect(page.locator('.goog-menu:visible')).toHaveCount(0);
  }
});

test('a clicker goes from slide to slide, as do the bar’s arrows and its slide picker', async ({
  context,
}) => {
  const page = await openDeck(context);
  await start(page);
  const hash = () => page.evaluate(() => location.hash);

  // A clicker's Page Down and Page Up.
  await page.keyboard.press('PageDown');
  await expect(slideNumber(page)).toHaveText('3');
  expect(await hash()).toBe(`#slide=id.${SLIDES.images}`);
  await page.keyboard.press('PageUp');
  await expect(slideNumber(page)).toHaveText('2');

  // The bar shows as the pointer comes to the bottom of the screen on its side, as the slideshow's.
  await page.mouse.move(640, 360);
  await expect(bar(page)).toHaveAttribute('data-hidden', '');
  await page.mouse.move(100, 650);
  await expect(bar(page)).not.toHaveAttribute('data-hidden');
  expect(await box(page, '.slides-companion-present-bar')).toEqual([20, 660, 156, 40]);
  await bar(page).locator('[data-go="forward"]').click();
  await expect(slideNumber(page)).toHaveText('3');
  // The keys still go to the slide after a click on the bar.
  await page.keyboard.press('PageDown');
  await expect(slideNumber(page)).toHaveText('4');
  await bar(page).locator('[data-go="back"]').click();
  await expect(slideNumber(page)).toHaveText('3');

  // The slide picker: every slide, the one shown ticked and highlighted.
  await slideNumber(page).click();
  const items = barMenu(page).getByRole('menuitemradio');
  await expect(items).toHaveCount(11);
  await expect(items.nth(2)).toHaveText('Slide 3');
  await expect(items.nth(2)).toHaveAttribute('aria-checked', 'true');
  await expect(items.nth(2)).toHaveAttribute('data-highlighted', '');
  await expect(slideNumber(page)).toHaveAttribute('aria-expanded', 'true');
  await items.first().click();
  await expect(barMenu(page)).not.toBeAttached();
  await expect(slideNumber(page)).toHaveText('1');
  expect(await hash()).toBe(`#slide=id.${SLIDES.first}`);
  await expect(slideNumber(page)).toHaveAttribute('aria-expanded', 'false');

  // From the keyboard, as Slides' menus: the arrows go round, Enter chooses; even the last slide,
  // which the strip hasn't drawn yet.
  await slideNumber(page).click();
  await page.keyboard.press('ArrowUp');
  await expect(items.last()).toHaveAttribute('data-highlighted', '');
  await expect(items.last()).toHaveText('Slide 11');
  await page.keyboard.press('Enter');
  await expect(slideNumber(page)).toHaveText('11');
  await page.keyboard.press('PageUp');
  await expect(slideNumber(page)).toHaveText('10');
});

test('Esc closes what’s open first, and only then leaves; the keys and the ⋮ menu leave too', async ({
  context,
}) => {
  const page = await openDeck(context);
  await start(page);

  // The bar's ⋮ menu: Esc closes it, and Present and edit goes on.
  await page.mouse.move(100, 650);
  await bar(page).locator('[data-more]').click();
  await expect(barMenu(page).getByRole('menuitem')).toHaveText([
    'Open floating notesShift+S',
    'Stop presentingEsc',
  ]);
  await page.keyboard.press('Escape');
  await expect(barMenu(page)).not.toBeAttached();
  await expect(on(page)).toBeAttached();

  // One of Slides' menus, from the menus at the top: the same.
  await page.mouse.move(640, 0);
  await expect(page.locator('#docs-chrome')).toBeVisible();
  await page.locator('#docs-file-menu').click();
  const fileMenu = page.locator('.goog-menu:visible').first();
  await expect(fileMenu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(fileMenu).toBeHidden();
  await expect(on(page)).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(on(page)).not.toBeAttached();
  await expect.poll(() => fullScreen(page)).toBe(null);

  // Its keys start it and stop it.
  await start(page);
  await page.keyboard.press(SHORTCUT);
  await expect(on(page)).not.toBeAttached();
  await expect.poll(() => fullScreen(page)).toBe(null);

  // ⋮ › Stop presenting.
  await start(page);
  await page.mouse.move(100, 650);
  await bar(page).locator('[data-more]').click();
  await barMenu(page).getByRole('menuitem', { name: 'Stop presenting' }).click();
  await expect(on(page)).not.toBeAttached();
  await expect.poll(() => fullScreen(page)).toBe(null);
});

test('the menus and toolbar come down as the pointer reaches the top of the screen', async ({
  context,
}) => {
  const page = await openDeck(context);
  await start(page);
  const chrome = page.locator('#docs-chrome');
  await page.mouse.move(640, 300);
  await expect(chrome).toBeHidden();
  await page.mouse.move(640, 0);
  await expect(chrome).toBeVisible();
  // Over the slide, which stays where it is.
  const slide = await box(page, '#canvas');
  await expect.poll(async () => (await box(page, '#docs-chrome'))[1]).toBe(0);
  expect(await box(page, '#canvas')).toEqual(slide);
  await page.mouse.move(640, 80);
  await expect(chrome).toBeVisible();
  await page.mouse.move(640, 500);
  await expect(chrome).toBeHidden();
});

test('a slideshow started from it shows over it, and ends back in it', async ({ context }) => {
  const page = await openDeck(context);
  await start(page);
  await page.keyboard.press('ControlOrMeta+Enter');
  const show = page.frameLocator('iframe.punch-present-iframe');
  await expect(show.locator('.punch-viewer-svgpage-svgcontainer > svg > g[id]')).toBeVisible();
  await expect(bar(page)).not.toBeAttached();
  await page.keyboard.press('PageDown');
  await expect(show.locator(`svg > g[id="${SLIDES.images}"]`)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.locator('iframe.punch-present-iframe:visible')).toHaveCount(0);
  await expect(on(page)).toBeAttached();
  await expect.poll(() => fullScreen(page)).toBe('HTML');
  await expect(bar(page)).toBeAttached();
  await expect(slideNumber(page)).toHaveText('3');
  await page.keyboard.press('PageDown');
  await expect(slideNumber(page)).toHaveText('4');
});

test('Shift+S opens the floating notes; a clicker pressed in their window still moves the slides, and it goes on out of full screen', async ({
  context,
}) => {
  const page = await openDeck(context);
  await start(page);
  const windowed = page.locator('html[data-slides-companion-windowed]');
  const opened = context.waitForEvent('page');
  await page.keyboard.press('Shift+S');
  const notes = await opened;
  // Opening the window takes Chrome out of full screen on a Mac, as the test browser doesn't: it
  // goes on in the window.
  await page.evaluate(() => document.exitFullscreen());
  await expect(windowed).toBeAttached();
  await expect(on(page)).toBeAttached();
  await notes.keyboard.press('PageDown');
  await expect(slideNumber(page)).toHaveText('3');
  await expect(notes.locator('.punch-viewer-speakernotes-text-header')).toHaveText(/^\D*3\D+11$/);
  await notes.keyboard.press('PageUp');
  await expect(slideNumber(page)).toHaveText('2');

  // The ⋮ menu takes it back to full screen.
  await page.mouse.move(100, 650);
  await bar(page).locator('[data-more]').click();
  await barMenu(page).getByRole('menuitem', { name: 'Enter full screen' }).click();
  await expect.poll(() => fullScreen(page)).toBe('HTML');
  await expect(windowed).not.toBeAttached();

  // Closed with the browser still full screen, as it stays outside macOS, Esc still leaves.
  await notes.close();
  await expect(page.locator('html[data-slides-companion-notes-open]')).not.toBeAttached();
  await page.keyboard.press('Escape');
  await expect(on(page)).not.toBeAttached();
  await expect.poll(() => fullScreen(page)).toBe(null);
  await expect(windowed).not.toBeAttached();
});

// ----- From a slideshow started from the editor -----

const PLAYER = 'iframe.punch-present-iframe';
// The player on screen: Slides' own, or a copy live edits loaded (live-edits.js).
const SHOWN = `${PLAYER}[data-slides-companion-player="shown"], ${PLAYER}:not([data-slides-companion-player])`;
const show = (page) => page.frameLocator(SHOWN);
const showing = (page, slide) =>
  show(page).locator(`.punch-viewer-svgpage-svgcontainer > svg > g[id="${slide}"]`);
const over = (page) => page.locator('html[data-slides-companion-present-edit-over]');

// Slides' slideshow, from the slide the editor shows, full screen.
async function present(page) {
  await page.locator('#punch-start-presentation-left').click();
  await expect(showing(page, SLIDES.text)).toBeVisible();
  await expect.poll(() => fullScreen(page)).toBe('DIV');
}

async function openSlideshowMenu(page) {
  await page.mouse.move(300, 600);
  await show(page).locator('.punch-viewer-navbar-more').click();
}

test('during a slideshow started from the editor, the same keys switch to it on the slide shown, and Esc goes back to the slideshow', async ({
  context,
}) => {
  const page = await openDeck(context);
  await present(page);
  await page.keyboard.press(SHORTCUT);
  await expect(over(page)).toBeAttached();
  await expect(on(page)).toBeAttached();
  await expect.poll(() => fullScreen(page)).toBe('HTML');
  await expect(slideNumber(page)).toHaveText('2');
  // The slide, which Slides hides in the editor during a slideshow, fills the screen, and the
  // slideshow goes on out of sight.
  await expect.poll(async () => (await box(page, '#canvas'))[2]).toBeGreaterThan(1270);
  expect(await page.locator('#pages').evaluate((pages) => getComputedStyle(pages).display)).toBe(
    'block',
  );
  await expect(page.locator(PLAYER)).toBeHidden();

  // The slideshow follows, so presenter view would show the slide's notes.
  await page.keyboard.press('PageDown');
  await expect(slideNumber(page)).toHaveText('3');
  await expect(showing(page, SLIDES.images)).toBeAttached();

  await page.keyboard.press('Escape');
  await expect(over(page)).not.toBeAttached();
  // An Esc pressed again at once, or held, doesn't end the slideshow it came back to.
  await page.keyboard.press('Escape');
  await expect(on(page)).not.toBeAttached();
  await expect(bar(page)).not.toBeAttached();
  await expect(showing(page, SLIDES.images)).toBeVisible();
  await stays(() => fullScreen(page), 'DIV', 1500);
  // The slideshow has the keys.
  await page.keyboard.press('ArrowRight');
  await expect(showing(page, SLIDES.links)).toBeVisible();

  // Its Keyboard shortcuts dialog says so.
  await page.keyboard.press('ControlOrMeta+/');
  await expect(show(page).locator('.slides-companion-shortcuts')).toContainText(
    'Present and edit, or back to slideshow',
  );
});

test('from the slideshow’s ⋮ menu too, with presenter view following; its own ⋮ menu, or Slides’ keys, go back', async ({
  context,
}) => {
  const page = await openDeck(context);
  await present(page);
  const opened = context.waitForEvent('page');
  await page.keyboard.press('s');
  const presenter = await opened;
  const header = presenter.locator('.punch-viewer-speakernotes-text-header');
  await expect(header).toHaveText(/^\D*2\D+11$/);

  // Before "Exit slideshow", with its keys.
  await page.bringToFront();
  await openSlideshowMenu(page);
  const item = show(page).locator('.slides-companion-present-edit-menuitem');
  await expect(item).toBeVisible();
  await expect(item.locator('.goog-menuitem-accel')).toHaveText(KEYS);
  expect(
    await item.evaluate((element) =>
      Boolean(element.nextElementSibling.querySelector('.docs-icon-close')),
    ),
  ).toBe(true);
  await item.click();
  await expect(over(page)).toBeAttached();
  await page.keyboard.press('PageDown');
  await expect(slideNumber(page)).toHaveText('3');
  await expect(header).toHaveText(/^\D*3\D+11$/);

  // The bar's ⋮ menu goes back, in place of Stop presenting.
  await page.mouse.move(100, 650);
  await bar(page).locator('[data-more]').click();
  await expect(barMenu(page).getByRole('menuitem', { name: 'Stop presenting' })).toHaveCount(0);
  await barMenu(page).getByRole('menuitem', { name: 'Back to slideshow' }).click();
  await expect(over(page)).not.toBeAttached();
  await expect(showing(page, SLIDES.images)).toBeVisible();
  expect(presenter.isClosed()).toBe(false);

  // Slides' own way to start a slideshow goes back to it too, on the slide shown, rather than
  // starting another.
  await page.keyboard.press(SHORTCUT);
  await expect(over(page)).toBeAttached();
  await page.keyboard.press('PageDown');
  await expect(slideNumber(page)).toHaveText('4');
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(over(page)).not.toBeAttached();
  await expect(showing(page, SLIDES.links)).toBeVisible();
  await expect(header).toHaveText(/^\D*4\D+11$/);
  await expect(page.locator(PLAYER)).toHaveCount(1);
});

test('what changed while it was on shows as the slideshow comes back, even with live edits off', async ({
  context,
}) => {
  const page = await openDeck(context, { edits: true });
  await present(page);
  await page.keyboard.press(SHORTCUT);
  await expect(over(page)).toBeAttached();
  await edit(page, SLIDES.text, 'Lisbon');
  await page.keyboard.press('Escape');
  await expect(over(page)).not.toBeAttached({ timeout: 15_000 });
  await expect(
    show(page).locator('.punch-viewer-svgpage-svgcontainer text', { hasText: 'Lisbon' }),
  ).toBeVisible();
  // On the slide it was on, and with the keys.
  await expect(showing(page, SLIDES.text)).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(showing(page, SLIDES.images)).toBeVisible();
});

test('a slideshow of a deck the presenter can only view doesn’t offer it', async ({ context }) => {
  const page = await openDeck(context, { viewer: true });
  await present(page);
  await page.keyboard.press(SHORTCUT);
  await stays(() => fullScreen(page), 'DIV');
  await expect(over(page)).not.toBeAttached();
  await openSlideshowMenu(page);
  await expect(show(page).locator('.punch-viewer-navbar-menu .docs-icon-close')).toBeVisible();
  await expect(show(page).locator('.slides-companion-present-edit-menuitem')).toBeHidden();
});

test('for a deck the presenter can only view, it isn’t offered', async ({ context }) => {
  const page = await openDeck(context, { viewer: true });
  await page.locator('#punch-start-presentation-right').click();
  await expect(page.locator('.punch-present-menu')).toBeVisible();
  await expect(page.locator('.slides-companion-present-edit-menuitem')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.keyboard.press(SHORTCUT);
  await stays(() => fullScreen(page), null);
  await expect(on(page)).not.toBeAttached();
});
