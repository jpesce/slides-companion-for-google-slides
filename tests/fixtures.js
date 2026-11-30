import { test as base, chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// The extension the tests load: extension/, or the release build with
// EXTENSION_PATH=build/slides-companion (`npm run test:build`).
export const extensionPath = path.resolve(
  import.meta.dirname,
  '..',
  process.env.EXTENSION_PATH ?? 'extension',
);

// Our test deck, and two copies of it, the same down to each slide's and element's id. Slides limits
// how often each deck is opened, each on its own (see OPEN_GAP_MS), so each worker uses one, and
// three decks let eight workers open them as fast as they need. The test browser is signed out, so
// each must be shared as "Anyone with the link". Override with TEST_DECK_URL: one address, or
// several separated by spaces. global-setup.js leaves out a copy that no longer matches the first.
export const DECKS = (
  process.env.TEST_DECKS ??
  process.env.TEST_DECK_URL ??
  [
    'https://docs.google.com/presentation/d/1XouicC310558IOk_VJ7uu55kxBO7TY-19suR998ONOo/edit',
    'https://docs.google.com/presentation/d/11B-LkygYNdaS62Ye3BpY-NsXWMrohZgk4Segs_BdOTI/edit',
    'https://docs.google.com/presentation/d/1SCpUaWAtt_9C84FvgbEbsBizT2kFLuzx8do7X3Ktkp0/edit',
  ].join(' ')
)
  .trim()
  .split(/\s+/);
// This worker's deck. Outside a worker (listing tests, `npm run chromium`), the first.
export const deckUrl = DECKS[Number(process.env.TEST_PARALLEL_INDEX ?? 0) % DECKS.length];

// The test deck, by what each slide and element is for: Slides' page ids. In the editor, an element's
// id has `editor-` before it (`inEditor`); in a slideshow it's as it is here.
export const SLIDES = {
  // Slide 1: the deck's logo, its only image.
  first: 'p',
  // Slide 2: text.
  text: 'g35a1872bb6d_1_75',
  // Slide 3: two photos side by side and a caption text box.
  images: 'g35a1872bb6d_1_0',
  // Slide 4: a photo linked to google.com, a video, and words under it linked to google.com too. The
  // photo flies in from above as the slide starts.
  links: 'h2c87d6044fe40693_46_0',
  // A slide with a link to the next slide.
  toNext: 'h32d70ce72e2f224_8_0',
};
export const IDS = {
  logo: 'g35a1872bb6d_1_10',
  left: 'g35a1872bb6d_1_2',
  right: 'g35a1872bb6d_1_3',
  caption: 'g35a1872bb6d_1_1',
  linkedPhoto: 'h2c87d6044fe40693_46_2',
  video: 'h2c87d6044fe40693_46_7',
  // Slides draws a link on words as an <a opacity="0"> over them, unlike a picture's link, which
  // holds the picture.
  linkedWords: 'h24c32e9018c16eab_0_0',
};
export const inEditor = (id) => `editor-${id}`;
// The deck in the editor, on a slide; and a slideshow in a tab of its own, from a slide.
export const slideUrl = (slide) => `${deckUrl}#slide=id.${slide}`;
export const presentUrl = (slide) =>
  `${deckUrl.replace(/\/edit.*$/, '/present')}?slide=id.${slide}`;

// The extension as a test loads it: a copy, made once per run for each kind.
// - Chrome asks the presenter before giving the extension every site (Settings), and a test can't
//   answer it. With `test.use({ allSites: true })`, the copy has every site from the start.
// - The extension speaks Slides' language, and signed out, Slides speaks the location's. So unless a
//   test picks Slides' language (`test.use({ slidesLanguage: 'pt-BR' })`), the copy knows only
//   English, and every test reads the same words wherever it runs.
const copies = new Map();
function extensionCopy({ allSites, englishOnly }) {
  const kind = `${allSites ? 'all-sites' : 'own-sites'}-${englishOnly ? 'english' : 'every-language'}`;
  if (copies.has(kind)) return copies.get(kind);
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), `slides-companion-${kind}-`));
  fs.cpSync(extensionPath, copy, { recursive: true });
  if (allSites) {
    const manifestPath = path.join(copy, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.host_permissions.push(...manifest.optional_host_permissions);
    fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  }
  if (englishOnly) {
    fs.appendFileSync(
      path.join(copy, 'messages.js'),
      '\nglobalThis.slidesCompanion.messages = { en: globalThis.slidesCompanion.messages.en };\n',
    );
  }
  copies.set(kind, copy);
  return copy;
}

// Slides' pages: the editor, and the slideshow, in its frame or a tab of its own.
const SLIDES_PAGE =
  /^https:\/\/docs\.google\.com\/presentation\/d\/([^/]+)\/(edit|present|localpresent)\b/;

// Opened too often in a short time, signed out, Slides limits the test deck, under a banner: "Some
// tools may be unavailable due to the high number of accesses to this file", in Slides' language.
// It shows the deck either without its editor (the banner then has a "Learn more" link, the same in
// every language), or with it, "Trying to connect…" and its Present button greyed out, and the limit
// can come after the editor has loaded. Measured on 13 November 2026, opening the deck four at a time
// in fresh browsers: the banner came after 52 opens in 3.2 minutes (16 a minute), and was gone 36
// seconds later. On 30 November 2026, two decks opened that way each took 48 opens, one while the
// other was limited: the limit is each deck's own. A full run opens the decks about 240 times, so
// each deck's opens take turns, across workers, one every OPEN_GAP_MS (12 a minute), and a test that
// still meets the limit fails saying so.
const OPEN_GAP_MS = 5_000;
const LAST_OPEN = path.join(os.tmpdir(), 'slides-companion-test-deck-last-open');
const DECK_LIMITED =
  'Slides limited the test deck: it was opened too often in a short time. Run this test again in ' +
  'a minute.';

// How long until this open of `deck` (its id) has its turn, which it takes.
async function turn(deck) {
  const last = `${LAST_OPEN}-${deck}`;
  const lock = `${last}.lock`;
  for (;;) {
    try {
      fs.mkdirSync(lock);
      break;
    } catch {
      // Another worker is taking its turn; a lock left by a worker that stopped goes after a second.
      if (Date.now() - (fs.statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? 0) > 1000)
        fs.rmSync(lock, { recursive: true, force: true });
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
  try {
    let lastAt = 0;
    try {
      lastAt = Number(fs.readFileSync(last, 'utf8')) || 0;
    } catch {
      // The first open.
    }
    const at = Math.max(Date.now(), lastAt + OPEN_GAP_MS);
    fs.writeFileSync(last, String(at));
    return at - Date.now();
  } finally {
    fs.rmSync(lock, { recursive: true, force: true });
  }
}

// Each page's goto and reload to one of Slides' pages wait their turn, and the test gets the time.
function takeTurns(page, testInfo) {
  for (const method of ['goto', 'reload']) {
    const original = page[method].bind(page);
    page[method] = async (...args) => {
      const url = method === 'goto' ? args[0] : page.url();
      const deck = String(url).match(SLIDES_PAGE)?.[1];
      const wait = deck ? await turn(deck) : 0;
      if (wait > 0) {
        testInfo.setTimeout(testInfo.timeout + wait);
        await new Promise((resolve) => setTimeout(resolve, wait));
      }
      return original(...args);
    };
  }
  return page;
}

async function deckLimited(context) {
  for (const page of context.pages()) {
    const banner = page
      .locator('a[href*="support.google.com/docs/answer/2494822"]')
      .or(page.locator('#docs-full-bleed-notification-banner .appsElementsBannerText:not(:empty)'));
    const present = page.locator('#punch-start-presentation-left:not([aria-disabled="true"])');
    const count = (locator) => locator.count().catch(() => 0);
    if ((await count(banner)) && !(await count(present))) return true;
  }
  return false;
}

// Branded Chrome ignores --load-extension since v137, so this uses Playwright's Chromium.
export const test = base.extend({
  allSites: [false, { option: true }],
  // The language Slides speaks, and so the extension. `hl` in the deck's address reaches the editor
  // but not the slideshow, so it goes on each of Slides' pages as they're asked for. (Asking changes
  // how Chromium loads: the floating notes window, which Playwright doesn't drive, then loads
  // nothing, not even its stylesheet.)
  slidesLanguage: [null, { option: true }],
  // Settings the extension starts with, to keep features out of each other's tests. Live edits
  // loads a fresh copy of the slideshow's player when it sees the deck change, and on a busy machine
  // Slides finishing its filmstrip can look like one, so other tests would find two players. Its own
  // tests, and Settings', use the extension's defaults: `test.use({ settings: {} })`.
  settings: [{ liveEdits: 'off' }, { option: true }],
  context: async ({ headless, allSites, slidesLanguage, settings }, use, testInfo) => {
    const extension = extensionCopy({ allSites, englishOnly: !slidesLanguage });
    // Every test gets a new browser and profile, but they share the HTTP cache, so Slides' scripts
    // come from disk: the editor is ready in about 2 seconds instead of 6.5 (measured 30 November
    // 2026). One cache per worker, since two Chromiums mustn't write to the same one at once; it
    // stays between runs, and Slides names its scripts by version, so a new Slides is fetched anew.
    const cache = path.join(os.tmpdir(), `slides-companion-http-cache-${testInfo.parallelIndex}`);
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless,
      args: [
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
        `--disk-cache-dir=${cache}`,
      ],
    });
    if (Object.keys(settings).length) {
      const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
      await worker.evaluate((values) => chrome.storage.sync.set(values), settings);
    }
    if (slidesLanguage) {
      await context.route(SLIDES_PAGE, (route) => {
        const url = new URL(route.request().url());
        if (url.searchParams.get('hl') === slidesLanguage) return route.fallback();
        url.searchParams.set('hl', slidesLanguage);
        return route.continue({ url: url.href });
      });
    }
    const newPage = context.newPage.bind(context);
    context.newPage = async () => takeTurns(await newPage(), testInfo);
    await use(context);
    const limited = testInfo.status !== testInfo.expectedStatus && (await deckLimited(context));
    await context.close();
    if (limited) throw new Error(DECK_LIMITED);
  },
  serviceWorker: async ({ context }, use) => {
    const [worker] = context.serviceWorkers();
    await use(worker ?? (await context.waitForEvent('serviceworker')));
  },
});

export const expect = test.expect;

// Slides loads its captions code a moment after a slideshow starts, up to a second or so on a busy
// machine, and then builds the slideshow's ⋮ menu again: an open menu closes, and the keyboard goes
// back to the slide. The captions options menu is the last thing it adds. Wait for it before opening
// ⋮, as a presenter can't open it that fast.
export const slideshowSettled = (show) =>
  expect(show.locator('.captions-options-menu')).toBeAttached({ timeout: 15_000 });

// The deck's slideshow, in its frame in the editor, from a slide (the images by default), once the
// slide shows and `ready(show)`, if given, is done. With a `viewport`, in a window that size.
export async function startSlideshow(context, { slide = SLIDES.images, viewport, ready } = {}) {
  const page = await context.newPage();
  if (viewport) await page.setViewportSize(viewport);
  await page.goto(slideUrl(slide));
  await page.locator('#punch-start-presentation-left').click();
  const show = page.frameLocator('iframe.punch-present-iframe');
  // Slides loading its player, which can take over 5 seconds while eight tests load Slides at once.
  await expect(
    show.locator(`.punch-viewer-svgpage-svgcontainer > svg > g[id="${slide}"]`),
  ).toBeVisible({ timeout: 15_000 });
  await ready?.(show);
  return { page, show };
}

// For startSlideshow's `ready`: until a picture shows, the slideshow can't be clicked on it.
export const pictureShows = (id) => (show) =>
  expect(show.locator(`[id="${id}"] image`).first()).toBeVisible();

// The slide a slideshow is on, from its accessible label ("Slide 3 of 9").
export const slideNumber = (show) =>
  show
    .locator('.punch-viewer-svgpage-a11yelement')
    .getAttribute('aria-label')
    .then((label) => Number(label.match(/\d+/)[0]));

// A slideshow's zoom and shift (zoom.js), from the slide's transform.
export const slideZoom = (show) =>
  show.locator('.sketchyViewerContent').evaluate((element) => {
    const { a, e, f } = new DOMMatrix(element.style.transform);
    return { scale: Math.round(a * 100) / 100, x: Math.round(e), y: Math.round(f) };
  });

// Waits until `read()` gives the same twice in a row, a tenth of a second apart: something easing
// or flying in has come to rest.
export async function stopsChanging(read) {
  let last;
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await read());
        const still = now === last;
        last = now;
        return still;
      },
      { intervals: [100] },
    )
    .toBe(true);
}

// Calls `look()` every tenth of a second for `ms`, and once more at the end: for what has to hold
// for a while, where there's no event to wait for.
export async function during(ms, look) {
  const end = Date.now() + ms;
  do {
    await look();
    await new Promise((resolve) => setTimeout(resolve, 100));
  } while (Date.now() < end);
  await look();
}

// What shouldn't happen doesn't, even a moment later: `read()` keeps giving `expected` for `ms`,
// looked at throughout, so a change that comes and goes fails too. Nothing happening has no event
// to wait for, which is why this watches for a set time rather than waiting on a condition.
export const stays = (read, expected, ms = 500) =>
  during(ms, async () => expect(await read()).toEqual(expected));

// Scrolling eases to its zoom; this waits until it's there.
// An object that flies in from above as its slide starts, once it's on the slide and has stopped:
// hidden or clicked while it's still moving, the animation has the last word.
export async function flownIn(locator) {
  await expect.poll(async () => (await locator.boundingBox())?.y).toBeGreaterThan(0);
  await stopsChanging(() => locator.boundingBox());
}

export const zoomSettled = (show) => stopsChanging(() => slideZoom(show));

// The test browser can't edit the deck, so this stands in for an edit (`edit`): the editor's copy
// of a slide gets a different first word, and its thumbnail in the filmstrip is redrawn, as when
// it's edited. The word changes inside Slides, under the extension's watch on it
// (live-edits-main.js), so the extension sees what each player gets, as it does a real edit; it's
// put in on the editor's page before the slideshow starts, when Slides puts its data on the window.
export async function standInForEdits(page) {
  await page.evaluate(() => {
    window.edits = {};
    const watched = Object.getOwnPropertyDescriptor(window, 'SK_svgDataApi');
    const changed = new WeakSet();
    Object.defineProperty(window, 'SK_svgDataApi', {
      configurable: true,
      enumerable: true,
      get: watched.get,
      set(api) {
        const proto = api && Object.getPrototypeOf(api);
        if (proto && !changed.has(proto)) {
          changed.add(proto);
          const requestPage = proto.requestPage3;
          proto.requestPage3 = function (id, prefetch, onImages, onSvg) {
            return requestPage.call(this, id, prefetch, onImages, function (svg, ...rest) {
              let edited = window.edits[id]
                ? svg.replace(/>[^<\s][^<]{2,}</, `>${window.edits[id]}<`)
                : svg;
              // As Slides numbers some ids when it's busy: both numbers differ from one drawing to the next.
              if (window.renumbered)
                edited = edited.replace(
                  /\be(\d+)_(\d+)\b/g,
                  (_, draw, item) => `e${+draw + 5}_${+item + 9}`,
                );
              return onSvg.call(this, edited, ...rest);
            });
          };
        }
        watched.set.call(this, api);
      },
    });
  });
}

export async function edit(page, slideId, word) {
  await page.evaluate(
    ([slideId, word]) => {
      if (word) window.edits[slideId] = word;
      else delete window.edits[slideId];
      document.querySelector(
        `.punch-filmstrip-thumbnail[data-slide-page-id="${slideId}"]`,
      ).dataset.edited = word ?? '';
    },
    [slideId, word],
  );
}

// Spotlight's stage, where it shows pictures and pages, in the editor or a slideshow.
export const stage = (page) => page.locator('.slides-companion-spotlight');

// Opens Settings from the companion, on a feature's page.
export async function openSettings(page, feature) {
  await page.locator('.slides-companion-button').click();
  await page
    .getByRole('dialog', { name: 'Slides Companion settings' })
    .getByRole('tab', { name: feature })
    .click();
}

// The Spotlight gallery's bar shows only as the pointer comes near, or for a moment as the gallery
// opens. Playwright waits for a control to show before moving the pointer to it, so a test that comes
// to the bar after that moment would wait for ever. These move the pointer there first, as a
// presenter does.
export async function pointTo(page, control) {
  const box = await control.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
}

export async function press(page, control) {
  const box = await control.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
