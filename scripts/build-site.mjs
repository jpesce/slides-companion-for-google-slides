// The project's website, put together from site/ into build/site/, which GitHub Pages publishes
// (.github/workflows/site.yml). The page is written in site/; what it shares with the extension and
// the brand is added as it's put together, so it never falls behind them: the companion and how he
// moves, Settings' illustrations, the icon, and the languages the extension speaks. What's new is
// CHANGELOG.md's versions that GitHub has released, with what's coming next (scripts/changelog.mjs);
// the privacy policy is PRIVACY.md. Pages are linked by name (/whats-new), as GitHub Pages serves
// whats-new.html.
//   node scripts/build-site.mjs            put it together (npm run site)
//   node scripts/build-site.mjs serve      ...and show it at http://localhost:4520, put together
//                                          again on every page load (npm run site:serve)
//   node scripts/build-site.mjs pictures   draw site/media/ from npm run demo's stills and the demo
//                                          video (npm run site:pictures), after npm run demo:finish
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { iconPlacement, peekingDrawing } from './build-brand.mjs';
import { day, releasePages } from './changelog.mjs';
import { blocks, html, inline } from './markdown.mjs';
import { siteIllustrations } from './build-illustrations.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = path.join(ROOT, 'site');
const OUT = path.join(ROOT, 'build/site');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

// Settings' illustrations, by feature, as the extension draws them, and the site's own for what has
// no page in Settings (Download image), drawn alike, on the tiles' grey (style.css's --paper)
// rather than Settings' blue-grey, so each sits on its tile without a frame. It's the
// stylesheet's, so the two can't drift apart. Nor do they keep the frame's rounded corners: the
// card rounds its own, and the picture's top corners are in the middle of it.
function illustrations() {
  const context = { globalThis: {} };
  context.globalThis = context;
  vm.runInNewContext(read('extension/illustrations.js'), context);
  return Object.fromEntries(
    Object.entries({
      ...context.slidesCompanion.illustrations,
      ...siteIllustrations(),
    }).map(([name, svg]) => [
      name,
      svg
        .replaceAll(/fill="#f0f4f9"/gi, 'style="fill: var(--paper)"')
        .replace(/(<clipPath id="[^"]+-frame"><rect [^>]*?) rx="28"/, '$1'),
    ]),
  );
}

// Each language the extension speaks, named in itself, as Chrome codes it in _locales/.
function languages() {
  return fs
    .readdirSync(path.join(ROOT, 'extension/_locales'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => {
      const tag = name.replace('_', '-');
      const own = new Intl.DisplayNames([tag], { type: 'language' }).of(tag);
      return { tag, name: own[0].toLocaleUpperCase(tag) + own.slice(1) };
    });
}

// The versions GitHub has released, by their tags. Without git, or in a checkout without its tags,
// there are none.
function tags() {
  try {
    const listed = execFileSync('git', ['tag', '--list', 'v*'], { cwd: ROOT, encoding: 'utf8' });
    return new Set(listed.split('\n').filter(Boolean));
  } catch {
    return new Set();
  }
}

// The privacy policy, from PRIVACY.md: its title, its date and first words under it, and each of
// its numbered parts, the number beside the part as a version's is on What's new.
export function privacy(markdown) {
  const all = blocks(markdown);
  const title = all.find((block) => block.type === 'heading' && block.level === 1);
  const first = all.findIndex((block) => block.type === 'heading' && block.level === 2);
  const top = all.slice(0, first < 0 ? undefined : first).filter((block) => block !== title);
  const date = top.find((block) => block.type === 'paragraph' && /^_[^_]+_$/.test(block.text));
  const parts = [];
  for (const block of first < 0 ? [] : all.slice(first)) {
    if (block.type === 'heading' && block.level === 2)
      parts.push({ heading: block.text, body: [] });
    else parts.at(-1).body.push(block);
  }
  // Its date as What's new sets dates ("13 November 2026"), whatever way PRIVACY.md writes it.
  const said = date?.text.slice(1, -1) ?? '';
  const when = /(\w+ \d{1,2}, \d{4}|\d{1,2} \w+ \d{4}|\d{4}-\d{2}-\d{2})/.exec(said)?.[1];
  const parsed = when && new Date(`${when} UTC`);
  const iso = parsed && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10);
  return {
    // In sentence case, as the site's other headings: "Privacy Policy" reads "Privacy policy".
    'privacy title': inline(
      (title?.text ?? 'Privacy').replace(
        / (\p{Lu})(\p{Ll}+)/gu,
        (_, a, b) => ` ${a.toLowerCase()}${b}`,
      ),
    ),
    'privacy updated': date
      ? `<p class="fine release-date">${iso ? `Updated <time datetime="${iso}">${day(iso)}</time>` : inline(said)}</p>`
      : '',
    'privacy lead': top
      .filter((block) => block !== date)
      .map((block) =>
        block.type === 'paragraph' ? `<p class="lead">${inline(block.text)}</p>` : html([block]),
      )
      .join(''),
    'privacy parts': parts
      .map(({ heading, body }) => {
        const [, number, words] = /^(?:(\d+)\.\s+)?(.*)$/.exec(heading);
        const id = words
          .toLowerCase()
          .replaceAll(/[^a-z0-9]+/g, '-')
          .replaceAll(/^-|-$/g, '');
        return `<section class="version part" id="${id}" data-reveal>
            <div class="version-side">${number ? `<span class="part-number">${number}</span>` : ''}</div>
            <div class="notes">
              <h2>${inline(words)}</h2>
              ${html(body, { shift: 1 })}
            </div>
          </section>`;
      })
      .join('\n          '),
  };
}

// The icon, alive: the companion as he peeks, on a tile of its own, placed as icon.svg has him, so
// he looks about as the others do (site.js). `also` is a class of the page's for it. The rim over
// him is the light on the tile's edge, where style.css draws one (the hero's).
function icon(svg, also) {
  const { left, top, width } = iconPlacement();
  const at = (part) => `${+(part * 100).toFixed(3)}%`;
  return `<span class="icon${also ? ` ${also}` : ''}" style="--left: ${at(left)}; --top: ${at(top)}; --width: ${at(width)}">${svg}<span class="rim"></span></span>`;
}

// What every page may share, made once for all of them.
function shared() {
  return { art: illustrations(), spoken: languages(), svg: peekingDrawing().svg };
}

// A page with what it shares filled in: {{companion}}, {{icon}} (with a class of the page's for
// it, if named), {{illustration name}}, {{languages}} (how many), {{language names}}, and what's
// its own (`own`, by name).
function page(file, own, { art, spoken, svg }) {
  return read(`site/${file}`).replaceAll(/\{\{([\w -]+)\}\}/g, (_, token) => {
    if (Object.hasOwn(own, token)) return own[token];
    const [what, name] = token.split(' ');
    if (what === 'companion') return svg;
    if (what === 'icon') return icon(svg, name);
    if (what === 'illustration' && art[name]) return art[name];
    if (token === 'languages') return String(spoken.length);
    // In three rows, each twice over, for the page to drift by.
    if (token === 'language names')
      return [0, 1, 2]
        .map((row) => {
          const names = spoken
            .filter((_, i) => i % 3 === row)
            .map(({ tag, name }) => `<span lang="${tag}">${name}</span>`)
            .join('');
          return `<div class="row">${names}${names}</div>`;
        })
        .join('');
    throw new Error(`site/${file} asks for {{${token}}}, which there's nothing to fill in with`);
  });
}

// Into build/site/ by default; the tests give each worker a folder of its own, so two putting it
// together at once don't delete each other's files, and may give a changelog and its tags of their
// own.
export function assemble(out = OUT, { changelog = read('CHANGELOG.md'), released = tags() } = {}) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(SITE, out, { recursive: true });
  const pages = {
    'index.html': { template: 'index.html' },
    ...releasePages(changelog, { tags: released }),
    'privacy.html': { template: 'privacy.html', ...privacy(read('PRIVACY.md')) },
  };
  const common = shared();
  for (const [file, { template, ...own }] of Object.entries(pages))
    fs.writeFileSync(path.join(out, file), page(template, own, common));
  const copy = (from, to) => fs.copyFileSync(path.join(ROOT, from), path.join(out, to));
  copy('extension/companion-motion.js', 'companion-motion.js');
  copy('brand/icon.svg', 'icon.svg');
  copy('brand/icon-512.png', 'apple-touch-icon.png');
  copy('brand/github-social-preview.png', 'social.png');
  const drawing = peekingDrawing();
  delete drawing.svg;
  fs.writeFileSync(
    path.join(out, 'companion-drawing.js'),
    `// Made by scripts/build-site.mjs: where the companion's eyes and base are, for
// companion-motion.js. His picture is in the page.
globalThis.slidesCompanion ??= {};
globalThis.slidesCompanion.companionDrawing = ${JSON.stringify(drawing)};
`,
  );
}

// ---- Serving it while it's worked on ----

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
};

// Each page load puts the site together again, so an edit shows on reload. Pages are found by
// their names, without .html, as GitHub Pages finds them. Videos are sent in the ranges the browser
// asks for, as Pages sends them, so the film can seek.
function serve(port = 4520) {
  http
    .createServer((request, response) => {
      const url = new URL(request.url, 'http://localhost');
      // A page, by its folder, its name (/whats-new, as GitHub Pages serves whats-new.html) or its
      // file.
      const named = !path.extname(url.pathname);
      if (named || url.pathname.endsWith('.html')) assemble();
      let file = path.join(
        OUT,
        decodeURIComponent(url.pathname),
        url.pathname.endsWith('/') ? 'index.html' : '',
      );
      if (named && !url.pathname.endsWith('/')) file += '.html';
      if (!file.startsWith(OUT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        response.writeHead(404).end('Not found');
        return;
      }
      const { size } = fs.statSync(file);
      const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
      const range = /bytes=(\d*)-(\d*)/.exec(request.headers.range ?? '');
      if (!range) {
        response.writeHead(200, { 'Content-Type': type, 'Content-Length': size });
        fs.createReadStream(file).pipe(response);
        return;
      }
      const start = range[1] ? Number(range[1]) : size - Number(range[2]);
      const end = range[1] && range[2] ? Number(range[2]) : size - 1;
      response.writeHead(206, {
        'Content-Type': type,
        'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Accept-Ranges': 'bytes',
      });
      fs.createReadStream(file, { start, end }).pipe(response);
    })
    .listen(port, () =>
      console.log(`The site, put together on each page load: http://localhost:${port}/`),
    );
}

// ---- The pictures ----

const MEDIA = path.join(SITE, 'media');
const FILM = path.join(ROOT, 'build/demo/slides-companion-demo.mp4');
// The film's first frame of its own, a moment before a picture is clicked: the slide with three
// pictures, the pointer on one. The tile under it shows that picture full screen.
const POSTER_AT = 4.1;

// Draws site/media/: each picture at its width on a wide screen, and twice that for screens with more
// pixels, as WebP, which Chromium's canvas writes; the film's poster; and the film itself, from
// npm run demo:finish's master, lighter than the README's copy for its size.
async function pictures() {
  const { chromium } = await import('@playwright/test');
  const { SCREENSHOTS, PLATE, PRESENTER, SLIDESHOW, image, crop } =
    await import('./demo/screenshots.mjs');
  const shot = (name) => SCREENSHOTS.find((s) => s.name === name);
  const NOTES = { width: 480, height: 600 };
  // name, what it shows, and its width and height on a wide screen.
  const PICTURES = [
    // As the store's screenshots show them, as wide as the page.
    ['spotlight', shot('spotlight'), PLATE.width, PLATE.height],
    ['links', shot('links'), PLATE.width, PLATE.height],
    ['live-edits', shot('liveEdits'), PLATE.width, PLATE.height],
    // Typing on the slide in the slideshow, mid-number with the cursor showing: close up on the
    // card typed into, as Live edits' tile above shows the same slide whole.
    [
      'quick-edit',
      {
        size: SLIDESHOW,
        scene: image('ui/quick-12.png', SLIDESHOW),
        from: [40, 200],
        across: 1000,
      },
      PLATE.width,
      PLATE.height,
    ],
    // Half as wide: the countdown with the slide under it, down to the gap above the next ones,
    // and the bar's grey remainder showing, so it reads as nearly done, not done.
    [
      'timer',
      {
        size: PRESENTER,
        scene: image('ui/timer-heads-up.png', PRESENTER),
        from: [0, -15],
        across: 541,
        ground: '#F8FAFD',
      },
      540,
      448,
    ],
    // The notes window's page, whole: the page gives it its corners and shadow.
    [
      'notes',
      { size: NOTES, scene: image('ui/notes-bigger.png', NOTES), from: [0, 0], across: 480 },
      360,
      450,
    ],
  ];

  fs.mkdirSync(MEDIA, { recursive: true });
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'site-pictures-'));
  const browser = await chromium.launch();
  const context = await browser.newContext({ deviceScaleFactor: 2 });
  const tab = await context.newPage();

  // A PNG as WebP, `widths` wide each, written as name-<width>.webp.
  async function webp(png, name, widths) {
    const files = await tab.evaluate(
      async ({ data, widths }) => {
        const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
        const bitmap = await createImageBitmap(blob);
        const out = [];
        for (const width of widths) {
          const height = Math.round((bitmap.height * width) / bitmap.width);
          const canvas = new OffscreenCanvas(width, height);
          const context = canvas.getContext('2d');
          context.imageSmoothingQuality = 'high';
          context.drawImage(bitmap, 0, 0, width, height);
          const encoded = await canvas.convertToBlob({ type: 'image/webp', quality: 0.86 });
          const url = await new Promise((done) => {
            const reader = new FileReader();
            reader.onload = () => done(reader.result);
            reader.readAsDataURL(encoded);
          });
          out.push([width, url.split(',')[1]]);
        }
        return out;
      },
      { data: png.toString('base64'), widths },
    );
    for (const [width, data] of files) {
      const file = path.join(MEDIA, `${name}-${width}.webp`);
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(`${path.relative(ROOT, file)}: ${Math.round(fs.statSync(file).size / 1024)} KB`);
    }
  }

  for (const [name, what, width, height] of PICTURES) {
    const html = path.join(temp, `${name}.html`);
    fs.writeFileSync(
      html,
      `<!doctype html><style>html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;position:relative;background:${what.ground ?? '#fff'}}</style>${crop(what, width)}`,
    );
    await tab.setViewportSize({ width, height });
    await tab.goto(pathToFileURL(html).href, { waitUntil: 'load' });
    await webp(await tab.screenshot(), name, [width, width * 2]);
  }

  const frame = path.join(temp, 'poster.png');
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-ss',
    String(POSTER_AT),
    '-i',
    FILM,
    '-frames:v',
    '1',
    frame,
  ]);
  await tab.goto('about:blank');
  await webp(fs.readFileSync(frame), 'poster', [960, 1920]);

  const film = path.join(MEDIA, 'film.mp4');
  // Fast start, so it plays before it's all downloaded.
  execFileSync('ffmpeg', [
    ...['-loglevel', 'error', '-y', '-i', FILM],
    ...['-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p'],
    ...['-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', film],
  ]);
  console.log(`${path.relative(ROOT, film)}: ${Math.round(fs.statSync(film).size / 1024)} KB`);

  await browser.close();
  fs.rmSync(temp, { recursive: true, force: true });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const command = process.argv[2];
  if (command === 'pictures') await pictures();
  else {
    assemble();
    if (command === 'serve') serve();
    else console.log(`Put the site together in ${path.relative(ROOT, OUT)}/`);
  }
}
