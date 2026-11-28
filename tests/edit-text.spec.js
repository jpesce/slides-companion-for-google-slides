import fs from 'node:fs';
import { test as offline, expect as offlineExpect } from '@playwright/test';
import { test, expect, startSlideshow, slideNumber, IDS, inEditor } from './fixtures.js';

// Typing on the slide during the slideshow (edit-text.js). The test browser is signed out, and can
// only view the test deck, so what reaches the deck is tried by hand. These tests check what the
// slideshow's frame makes of a click, on a slide drawn as Slides draws one, with an editor that
// takes the frame's word for it; how Live edits and the drawing match paragraphs; and that in a
// deck the presenter can only view, nothing changes.

const read = (file) => fs.readFileSync(new URL(`../extension/${file}`, import.meta.url), 'utf8');

// A run of text at `x` along its line, as Slides draws each word on its own.
const run = (word, x) => `<text style='font: 24px Arial; white-space: pre' x='${x}'>${word}</text>`;
// A text box's paragraphs, each its lines of runs, 40 apart; at `at` on the slide, turned `turn`
// degrees.
function textBox(id, at, paragraphs, extra = '', turn = 0) {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  let line = 0;
  const drawn = paragraphs.map((lines, n) => {
    const drawnLines = lines.map(
      (runs) =>
        `<g transform='translate(0 ${40 * line++})'><g class='sketchy-text-background'></g><g></g>` +
        `<g class='sketchy-text-content'><g class='sketchy-text-content-text' transform='translate(0 30)'>` +
        `${runs.map(([word, x]) => run(word, x)).join('')}</g></g></g>`,
    );
    return `<g id='${id}-paragraph-${n}'>${drawnLines.join('')}</g>`;
  });
  return (
    `<g id='${id}'><g><g direction='ltr'><g transform='matrix(${cos},${sin},${-sin},${cos},${at[0]},${at[1]})'>` +
    `<g pointer-events='none'>${drawn.join('')}</g></g></g>${extra}</g></g>`
  );
}
// A table's cells, each drawn on its own, at its place; an empty cell has no paragraph.
const cell = (id, at, word) =>
  `<g direction='ltr'><g transform='matrix(1,0,0,1,${at[0]},${at[1]})'><g pointer-events='none'>` +
  `<g id='${id}-paragraph-0'>${word ? `<g><g class='sketchy-text-content'><g class='sketchy-text-content-text' transform='translate(0 30)'>${run(word, 0)}</g></g></g>` : ''}</g>` +
  `</g></g></g>`;

const SLIDE = `
<div class='punch-viewer-svgpage-svgcontainer'>
  <svg xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' width='800' height='450' viewBox='0 0 800 450'>
    <g id='slide'>
      <g id='slide-bg'><path fill='#fff' d='M0 0H800V450H0Z'/></g>
      ${textBox(
        'title',
        [40, 20],
        [
          [
            [
              ['Workshop', 0],
              ['answers', 120],
            ],
          ],
        ],
      )}
      ${textBox(
        'answers',
        [40, 100],
        [
          [
            [
              ['The', 0],
              ['quick', 50],
              ['brown', 120],
              ['fox,', 200],
            ],
            [
              ['jumps', 0],
              ['over', 80],
            ],
          ],
          [
            [
              ['Second', 0],
              ['one', 90],
            ],
          ],
        ],
      )}
      <g id='table'><g><path stroke='#999' d='M450 100H750V220H450Z'/></g><g>
        ${cell('table', [460, 110], 'One')}${cell('table', [610, 110], 'Two')}
        ${cell('table', [460, 170], 'Three')}${cell('table', [610, 170])}
      </g></g>
      ${textBox(
        'link',
        [40, 260],
        [
          [
            [
              ['Read', 0],
              ['more', 60],
              ['example.com', 130],
            ],
          ],
        ],
        `<a xlink:href='https://example.com' fill='#000' opacity='0' pointer-events='visiblePainted'><rect x='170' y='262' width='140' height='34'/></a>`,
      )}
      <g style='opacity: 0'>${textBox('later', [460, 300], [[[['Later', 0]]]])}</g>
      ${textBox('tilted', [470, 30], [[[['Tilted', 0]]]], '', 10)}
      <g id='merged'><g><path stroke='#999' d='M520 360H780V440H520Z'/></g><g>
        ${cell('merged', [530, 362], 'Merged')}${cell('merged', [530, 402], 'Left')}${cell('merged', [660, 402], 'Right')}
      </g></g>
      ${textBox('layout', [560, 290], [[[['Footer', 0]]]])}
      ${textBox(
        'rtl',
        [40, 340],
        [
          [
            [
              ['שלום', 300],
              ['עולם', 220],
              ['וכל', 160],
            ],
            [['השאר', 280]],
          ],
        ],
      )}
    </g>
  </svg>
</div>`;

// The editor's drawing of the slide's objects, by id: all but the one from the slide's layout. A
// table's has a shape to click for each cell: the merged one's first spans both columns.
const cellShape = ([x, y, width, height]) =>
  `<path fill-opacity='0' pointer-events='visiblePainted' d='M ${x} ${y} L ${x + width} ${y} ${x + width} ${y + height} ${x} ${y + height} Z'/>`;
const EDITOR_DRAWING = `<svg>${['title', 'answers', 'link', 'later', 'rtl', 'tilted']
  .map((id) => `<g id='editor-${id}'></g>`)
  .join('')}
  <g id='editor-table'>${[
    [0, 0, 150, 60],
    [150, 0, 150, 60],
    [0, 60, 150, 60],
    [150, 60, 150, 60],
  ]
    .map(cellShape)
    .join('')}</g>
  <g id='editor-merged'>${[
    [0, 0, 260, 40],
    [0, 40, 130, 40],
    [130, 40, 130, 40],
  ]
    .map(cellShape)
    .join('')}</g></svg>`;

// The editor, for the slideshow's frame: what the frame tells it, and the text box being typed
// into, once it says so. Taking one, it draws the box's text over the slideshow's, as the
// editor's drawing is shown (the frame finds words and paragraphs in it).
function editor() {
  window.told = [];
  window.settings = { editTextOnClick: true };
  window.canEdit = true;
  window.takes = true;
  // Clicks the slideshow gets, which move it on.
  window.slideshowClicks = 0;
  const html = document.documentElement;
  const slide = () => document.querySelector('iframe.punch-present-iframe').contentDocument;
  for (const type of ['start', 'place', 'stop'])
    document.addEventListener(`slides-companion-edit-text-${type}`, (event) => {
      const detail = JSON.parse(event.detail ?? 'null') ?? {};
      window.told.push({ type, ...detail });
      if (type === 'stop' || (type === 'start' && window.takes)) {
        delete html.dataset.slidesCompanionEditing;
        delete html.dataset.slidesCompanionBegun;
        for (const mirror of slide().querySelectorAll('[data-slides-companion-mirror]')) {
          mirror.previousElementSibling.style.removeProperty('clip-path');
          mirror.remove();
        }
      }
      if (type !== 'start' || !window.takes) return;
      html.dataset.slidesCompanionEditing = detail.shape;
      const object = slide().getElementById(detail.shape);
      for (const own of object.querySelectorAll('g[direction]')) {
        const mirror = own.cloneNode(true);
        mirror.setAttribute('data-slides-companion-mirror', '');
        for (const element of mirror.querySelectorAll('[id]')) {
          element.setAttribute('data-slides-companion-paragraph', '');
          element.removeAttribute('id');
        }
        own.after(mirror);
        own.style.clipPath = 'inset(50%)';
      }
    });
}

// The slideshow's frame, at the page's top left, with the slide; and edit-text.js in it.
async function slideshow(page) {
  await page.setContent(
    `<style>body { margin: 0 } iframe { display: block; border: 0; width: 800px; height: 450px }</style>
     <iframe class="docs-texteventtarget-iframe" style="display: none"></iframe>
     <iframe class="punch-present-iframe"></iframe>
     <div style="display: none">${EDITOR_DRAWING}</div>`,
  );
  await page.evaluate(editor);
  const frame = await page.locator('iframe.punch-present-iframe').elementHandle();
  const show = await frame.contentFrame();
  await show.evaluate((slide) => {
    document.body.style.margin = '0';
    document.body.innerHTML = slide;
    const top = window.top;
    globalThis.slidesCompanion = {
      slides: {
        inSlideshow: true,
        slideId: (doc = document) =>
          doc?.querySelector('.punch-viewer-svgpage-svgcontainer > svg > g[id]')?.id,
        canEdit: () => top.canEdit,
        pointedAt: (event) => event.target,
        SLIDE_CHANGED: 'slides-companion-slide-changed',
      },
      // As stage.js's: a plain click, on the slide, in what the selector says.
      stage: {
        plainClickOnSlide: (event, selector) =>
          event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
            ? null
            : event.target.closest(`.punch-viewer-svgpage-svgcontainer ${selector}`),
      },
      settings: { get: (key) => top.settings[key] },
    };
    // Nor does a click on the link leave the slide: links.js opens it over the slide, and here the
    // frame would go to the link's site, taking the clicks after it.
    document.addEventListener('click', (event) => {
      event.preventDefault();
      top.slideshowClicks++;
    });
  }, SLIDE);
  await show.addScriptTag({ content: read('edit-text.js') });
  return show;
}

// Where a word is drawn on the slide (the frame is at the page's top left), in the editor's drawing
// once there's one.
const wordBox = (show, id, word) =>
  show.evaluate(
    ([id, word]) => {
      const object = document.getElementById(id);
      const text =
        object.querySelector('[data-slides-companion-mirror]') ??
        object.querySelector('g[direction]');
      const box = [...text.querySelectorAll('text')]
        .find((run) => run.textContent === word)
        .getBoundingClientRect();
      return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
    },
    [id, word],
  );
const middle = (box) => ({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 });
const told = (page) => page.evaluate(() => window.told.splice(0));
const typingIn = (page) =>
  page.evaluate(() => document.documentElement.dataset.slidesCompanionEditing ?? null);
const slideshowClicks = (page) => page.evaluate(() => window.slideshowClicks);
const stopTyping = (page) =>
  page.evaluate(() => {
    delete document.documentElement.dataset.slidesCompanionEditing;
    window.told = [];
  });

offline(
  'a click on text that can be edited types there; elsewhere, the click is the slideshow’s',
  { tag: '@offline' },
  async ({ page }) => {
    const show = await slideshow(page);
    const at = middle(await wordBox(show, 'answers', 'brown'));

    // Over text, the pointer is the text cursor; beside it, not.
    await page.mouse.move(at.x, at.y);
    await offlineExpect(show.locator('html')).toHaveClass(/slides-companion-over-text/);
    await page.mouse.move(400, 440);
    await offlineExpect(show.locator('html')).not.toHaveClass(/slides-companion-over-text/);

    // The click, in the text box's own units, which the editor's drawing of it shares.
    await page.mouse.click(at.x, at.y);
    const [start, ...more] = await told(page);
    offlineExpect(more).toEqual([]);
    offlineExpect(start).toMatchObject({ type: 'start', shape: 'answers', slide: 'slide' });
    // The mouse's events are in whole pixels.
    offlineExpect(Math.abs(start.x - at.x)).toBeLessThan(1);
    offlineExpect(Math.abs(start.y - at.y)).toBeLessThan(1);
    offlineExpect(await slideshowClicks(page)).toBe(0);
    await stopTyping(page);

    // Just past a line's end, it's the line's; further off, the slideshow's.
    const title = await wordBox(show, 'title', 'answers');
    await page.mouse.click(title.right + 2, middle(title).y);
    offlineExpect((await told(page)).map(({ shape }) => shape)).toEqual(['title']);
    await stopTyping(page);
    await page.mouse.click(title.right + 30, middle(title).y);
    offlineExpect(await told(page)).toEqual([]);
    offlineExpect(await slideshowClicks(page)).toBe(1);

    // Anywhere in a table, even an empty cell.
    await page.mouse.click(700, 200);
    offlineExpect((await told(page)).map(({ shape }) => shape)).toEqual(['table']);
    await stopTyping(page);

    // Not text still waiting for its animation, nor a link's words, which open the link. Nor,
    // as typing hasn't been worked through for them, turned text, a table with merged cells, or
    // an object the editor doesn't have (from the slide's layout).
    for (const [id, word] of [
      ['later', 'Later'],
      ['link', 'example.com'],
      ['tilted', 'Tilted'],
      ['merged', 'Merged'],
      ['layout', 'Footer'],
    ]) {
      const box = middle(await wordBox(show, id, word));
      await page.mouse.move(box.x, box.y);
      await offlineExpect(show.locator('html')).not.toHaveClass(/slides-companion-over-text/);
      await page.mouse.click(box.x, box.y);
    }
    offlineExpect(await told(page)).toEqual([]);
    offlineExpect(await slideshowClicks(page)).toBe(6);

    // Not when it's turned off, in a deck that can only be viewed, or without the editor's text
    // input to type into.
    for (const change of [
      () => (window.settings.editTextOnClick = false),
      () => (window.canEdit = false),
      () => document.querySelector('.docs-texteventtarget-iframe').remove(),
    ]) {
      await page.evaluate(change);
      await page.mouse.click(at.x, at.y);
      offlineExpect(await told(page)).toEqual([]);
      await page.evaluate(() => {
        window.settings.editTextOnClick = true;
        window.canEdit = true;
      });
    }
    offlineExpect(await slideshowClicks(page)).toBe(9);
  },
);

offline(
  'when the editor can’t start typing, the click on text is the slideshow’s',
  { tag: '@offline' },
  async ({ page }) => {
    const show = await slideshow(page);
    await page.evaluate(() => (window.takes = false));
    const at = middle(await wordBox(show, 'answers', 'brown'));
    await page.mouse.click(at.x, at.y);
    offlineExpect((await told(page)).map(({ type }) => type)).toEqual(['start']);
    offlineExpect(await typingIn(page)).toBeNull();
    offlineExpect(await slideshowClicks(page)).toBe(1);
  },
);

offline(
  'while typing, a double-click chooses the word and a triple-click the paragraph, as drawn',
  { tag: '@offline' },
  async ({ page }) => {
    const show = await slideshow(page);
    // The last two places told: the cursor's, then the other end's.
    const ends = async () => {
      const [start, end] = (await told(page)).filter(({ type }) => type === 'place').slice(-2);
      offlineExpect(start.extend).toBeFalsy();
      offlineExpect(end.extend).toBe(true);
      return [start.x, end.x];
    };
    const near = (x, expected) => offlineExpect(Math.abs(x - expected)).toBeLessThan(1);
    const chose = async (from, to) => {
      const [start, end] = await ends();
      near(start, from);
      near(end, to);
    };

    const quick = await wordBox(show, 'answers', 'quick');
    await page.mouse.dblclick(middle(quick).x, middle(quick).y);
    await chose(quick.left, quick.right);

    // Letters only: not the comma after them.
    const fox = await wordBox(show, 'answers', 'fox,');
    await page.mouse.dblclick(fox.left + 3, middle(fox).y);
    const [start, end] = await ends();
    near(start, fox.left);
    offlineExpect(end).toBeLessThan(fox.right - 3);

    // From the start of its first line to the end of its last.
    const [the, over] = [
      await wordBox(show, 'answers', 'The'),
      await wordBox(show, 'answers', 'over'),
    ];
    await page.mouse.click(middle(over).x, middle(over).y, { clickCount: 3 });
    await chose(the.left, over.right);

    // Right to left: from the right of its first line to the left of its last.
    await stopTyping(page);
    const [first, last] = [await wordBox(show, 'rtl', 'שלום'), await wordBox(show, 'rtl', 'השאר')];
    await page.mouse.click(middle(last).x, middle(last).y, { clickCount: 3 });
    await chose(first.right, last.left);
  },
);

offline(
  'while typing, a click on other text types there, and a click off the text moves the slideshow on until something’s typed',
  { tag: '@offline' },
  async ({ page }) => {
    const show = await slideshow(page);
    const click = async (id, word) => {
      const at = middle(await wordBox(show, id, word));
      await page.mouse.click(at.x, at.y);
    };
    const type = () =>
      page.evaluate(() => (document.documentElement.dataset.slidesCompanionBegun = ''));

    await click('answers', 'quick');
    await click('title', 'Workshop');
    offlineExpect((await told(page)).map(({ type, shape }) => `${type} ${shape}`)).toEqual([
      'start answers',
      'start title',
    ]);
    offlineExpect(await typingIn(page)).toBe('title');

    // A click on text by mistake costs nothing: off the text, the slideshow moves on too.
    await page.mouse.click(400, 440);
    offlineExpect((await told(page)).map(({ type }) => type)).toEqual(['stop']);
    offlineExpect(await slideshowClicks(page)).toBe(1);

    // Once something's typed, it stays.
    await click('answers', 'quick');
    await type();
    await page.mouse.click(400, 440);
    offlineExpect((await told(page)).map(({ type }) => type)).toEqual(['start', 'stop']);
    offlineExpect(await slideshowClicks(page)).toBe(1);

    // A link's words: typed, the cursor goes there, as in the editor; not yet, the link opens.
    await click('answers', 'quick');
    await type();
    await click('link', 'example.com');
    offlineExpect(await typingIn(page)).toBe('link');
    await click('title', 'Workshop');
    await click('link', 'example.com');
    offlineExpect(
      (await told(page)).map(({ type, shape }) => `${type} ${shape ?? ''}`.trim()),
    ).toEqual(['start answers', 'start link', 'start title', 'stop']);
    offlineExpect(await slideshowClicks(page)).toBe(2);
  },
);

// Live edits (live-edits.js) and the drawing of what's typed (edit-text.js) both match a text
// box's paragraphs to the slideshow's, to show what the animation has shown and hide the rest.
offline(
  'a text box’s paragraphs are matched by their text, so typing keeps what the animation has shown',
  { tag: '@offline' },
  async ({ page }) => {
    await page.evaluate(() => {
      globalThis.slidesCompanion = {
        slides: { inSlideshow: true, slideId() {}, slideLabel() {}, penOn() {} },
        settings: { get() {}, ready: Promise.resolve() },
        ui: { icon: () => '' },
      };
    });
    await page.addScriptTag({ content: read('live-edits.js') });
    // For each of ours, the paragraph on screen it shows or hides like.
    const match = (theirs, ours, hidden) =>
      page.evaluate(
        ([theirs, ours, hidden]) =>
          globalThis.slidesCompanion
            .matchParagraphs(
              theirs.map((textContent) => ({ textContent })),
              ours.map((textContent) => ({ textContent })),
              (paragraph) => hidden.includes(paragraph.textContent),
            )
            .map(
              (match) => match && `${match.paragraph.textContent}${match.hidden ? ' hidden' : ''}`,
            ),
        [theirs, ours, hidden],
      );

    offlineExpect(await match(['A', 'B', 'C'], ['A', 'B', 'C'], ['C'])).toEqual([
      'A',
      'B',
      'C hidden',
    ]);
    // Typed after the last one shown: it shows, and the ones after still wait.
    offlineExpect(await match(['A', 'B', 'C'], ['A', 'new', 'B', 'C'], ['B', 'C'])).toEqual([
      'A',
      'A',
      'B hidden',
      'C hidden',
    ]);
    // Changed: it shows, or waits, as the one it was.
    offlineExpect(await match(['A', 'B', 'C'], ['A', 'B2', 'C'], ['C'])).toEqual([
      'A',
      'B',
      'C hidden',
    ]);
    offlineExpect(await match(['A', 'B', 'C'], ['A', 'B2', 'C'], ['B', 'C'])).toEqual([
      'A',
      'B hidden',
      'C hidden',
    ]);
    // Two changed apart, as a co-editor might: the one between them still waits.
    offlineExpect(await match(['A', 'B', 'C', 'D'], ['A', 'B2', 'C', 'D2'], ['C', 'D'])).toEqual([
      'A',
      'B',
      'C hidden',
      'D hidden',
    ]);
    // Taken out.
    offlineExpect(await match(['A', 'B', 'C'], ['A', 'C'], ['C'])).toEqual(['A', 'C hidden']);
    // The first, in an empty box.
    offlineExpect(await match([], ['A'], [])).toEqual([null]);
  },
);

test('in a deck the presenter can only view, text is the slideshow’s: no text cursor, and a click on it moves on', async ({
  context,
}) => {
  const { page, show } = await startSlideshow(context);
  // The test browser is signed out: the deck is shared to view.
  await expect(page.locator(`[id="${inEditor(IDS.caption)}"]`)).toBeAttached();
  const caption = await show.locator(`[id="${IDS.caption}"] text`).first().boundingBox();
  const at = { x: caption.x + caption.width / 2, y: caption.y + caption.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.move(at.x + 1, at.y);
  await expect(show.locator('html')).not.toHaveClass(/slides-companion-over-text/);
  expect(await slideNumber(show)).toBe(3);
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => slideNumber(show)).toBe(4);
  await expect(page.locator('html')).not.toHaveAttribute('data-slides-companion-editing');
});
