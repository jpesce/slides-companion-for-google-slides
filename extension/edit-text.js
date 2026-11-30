// Editing text during the slideshow: click text on the slide (the pointer is the text cursor over
// it) and type into it, as in the editor; Esc, or a click elsewhere on the slide, and the slideshow
// carries on. A clicker's Page Up and Page Down still move it on, and a click off the text does
// until something's typed or chosen, so a click on text by mistake costs nothing. The typing goes
// to the deck, in the editor underneath the slideshow: Slides' player can't edit. A real click
// can't reach the editor through the slideshow's full screen layer, and Slides ignores clicks sent
// from a script for placing its cursor, so the text box is chosen with the keys a presenter would
// use in the editor (Esc, Esc, Tab to it, Enter into its text), sent to the editor's text input,
// which then takes the presenter's own typing; arrow keys steer the editor's cursor to where the
// click was. While hidden, the editor keeps drawing the text box as it's typed into, with its
// cursor: that drawing is shown in the box's place on the slide, until the slideshow's own drawing
// catches up (live-edits.js).
{
  const { inSlideshow, slideId, canEdit, SLIDE_CHANGED } = globalThis.slidesCompanion.slides;
  const PLAYER = 'iframe.punch-present-iframe';
  // The editor's text input, Slides' hidden contenteditable that takes the editor's typing.
  const TEXT_INPUT = 'iframe.docs-texteventtarget-iframe';
  // From the slideshow's frames to the editor, as JSON (a string crosses between the frames'
  // content script worlds; an object doesn't).
  const START_EVENT = 'slides-companion-edit-text-start';
  const PLACE_EVENT = 'slides-companion-edit-text-place';
  const STOP_EVENT = 'slides-companion-edit-text-stop';
  const SLIDE_EVENT = 'slides-companion-edit-text-slide';
  // On the editor's <html>, the text box being typed into, and whether anything's been typed or
  // chosen in it since the click, for the frames to read.
  const EDITING = 'slidesCompanionEditing';
  const BEGUN = 'slidesCompanionBegun';
  // The editor's drawing of the text, in the slideshow, and its paragraphs.
  const MIRROR = 'data-slides-companion-mirror';
  const PARAGRAPH = 'data-slides-companion-paragraph';

  // The shapes the editor has for clicking each cell of a table, in the order of the cells (Tab's,
  // and that of their text).
  const CELL = 'path[fill-opacity="0"][pointer-events="visiblePainted"]:not([stroke])';
  const numbersIn = (path) => (path.getAttribute('d').match(/-?[\d.]+/g) ?? []).map(Number);

  // An object's own text: one group for a text box or a shape, one for each cell of a table. Not
  // that of an object grouped in it, nor the editor's drawing copied in.
  const ownTexts = (object) =>
    [...object.querySelectorAll(`g[direction]:not([${MIRROR}])`)].filter(
      (text) => text.parentElement.closest('g[id]') === object,
    );

  // ----- In the slideshow -----

  // A slideshow in the editor's player: Slides may name the player's frame after the slideshow's
  // page starts, so that's checked as each click comes.
  const inPlayer = () => window.frameElement?.matches(PLAYER) ?? false;
  // The editor the slideshow is in. Not when the top page is another site's (the editor embedded
  // elsewhere), whose document can't be reached: there's no editor to type with.
  const topDocument = () => {
    try {
      return window.top.document;
    } catch {
      return null;
    }
  };
  if (inSlideshow && window !== window.top && topDocument()) {
    const { stage } = globalThis.slidesCompanion;
    const editor = topDocument();
    const tell = (type, detail) =>
      editor.dispatchEvent(new CustomEvent(type, { detail: JSON.stringify(detail ?? null) }));
    const editing = () => editor.documentElement.dataset[EDITING] ?? null;
    const begun = () => BEGUN in editor.documentElement.dataset;

    // The slide's objects that draw text of their own, alone or in a group: text boxes and shapes
    // with text, and tables, whose cells each draw theirs, empty or not.
    const NOT_OBJECT = /-bg$|-paragraph-\d+$/;
    function textObjects(svg) {
      const page = svg.querySelector(':scope > g[id]');
      return [...(page?.querySelectorAll('g[id]') ?? [])].filter((object) => {
        if (NOT_OBJECT.test(object.id)) return false;
        const texts = ownTexts(object).length;
        return (
          (texts > 1 || (texts === 1 && object.textContent.trim() !== '')) &&
          object.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        );
      });
    }
    const isTable = (object) => ownTexts(object).length > 1;

    // Slides keeps pointer events off its text (a click on a word is the slide's), so a click is
    // placed on the text from where the text is drawn: its lines, each the runs of text (Slides
    // draws each word on its own) along one baseline. Not the paragraphs still waiting for their
    // animation, which are there, transparent.
    function linesOf(object) {
      const text = object.querySelector(`[${MIRROR}]`) ?? object.querySelector('g[direction]');
      const lines = [];
      for (const run of text.querySelectorAll('text')) {
        const box = run.getBoundingClientRect();
        if (!box.width || !run.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
          continue;
        const baseline = new DOMPoint(0, 0).matrixTransform(run.getScreenCTM()).y;
        const line = lines.find((line) => Math.abs(line.baseline - baseline) < 1);
        if (!line) lines.push({ baseline, ...box.toJSON() });
        else {
          line.left = Math.min(line.left, box.left);
          line.right = Math.max(line.right, box.right);
          line.top = Math.min(line.top, box.top);
          line.bottom = Math.max(line.bottom, box.bottom);
        }
      }
      return lines;
    }

    // Every mouse move looks for the text under the pointer (the text cursor shows over it): the
    // slide's text boxes and their lines are worked out once, until anything in the slideshow
    // changes (an animation step, the drawing of what's typed, the window's size). Not the classes
    // on <html>, which say where the pointer is (the text cursor's among them).
    let found = new WeakMap();
    const changed = () => (found = new WeakMap());
    new MutationObserver((records) => {
      if (records.some(({ target }) => target !== document.documentElement)) changed();
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    window.addEventListener('resize', changed);
    function remembered(key, work) {
      if (!found.has(key)) found.set(key, work(key));
      return found.get(key);
    }

    // The text box whose text a click is on, topmost first, in a deck the presenter can edit, with
    // the editor's text input there to type into, unless the presenter turned it off in Settings.
    // Not a link's words, which open the link (see links.js), unless the presenter is already
    // typing, as a click on a link in the editor puts the cursor there.
    const SLACK = 4;
    function textBoxAt(event, { links = false } = {}) {
      if (!globalThis.slidesCompanion.settings.get('editTextOnClick')) return null;
      if (!canEdit(editor) || !editor.querySelector(TEXT_INPUT)) return null;
      if (!links && stage.plainClickOnSlide(event, 'a')) return null;
      // The slide under the pointer: the frame can hold another slide's page too.
      const svg = stage.plainClickOnSlide(event, 'svg');
      if (!svg) return null;
      const { clientX: x, clientY: y } = event;
      const on = (line) =>
        x >= line.left - SLACK &&
        x <= line.right + SLACK &&
        y >= line.top - SLACK &&
        y <= line.bottom + SLACK;
      // Anywhere in a table: its cells are for text.
      const object = [...remembered(svg, textObjects)]
        .reverse()
        .find((object) =>
          isTable(object) ? inside(object, event) : remembered(object, linesOf).some(on),
        );
      return object && typeable(object) ? object : null;
    }

    // Only text typing has been worked through for: upright (not rotated, flipped or skewed), in an
    // object the editor has (not one from the slide's layout), and in a table, cells in a full grid
    // (merged cells would throw off which cell is which). Anything else stays the slideshow's: a
    // case not thought of costs a click, never typing in the wrong place.
    function upright(element) {
      const matrix = element.getScreenCTM();
      return (
        Boolean(matrix) &&
        matrix.a > 0 &&
        matrix.d > 0 &&
        Math.abs(matrix.b) <= matrix.a / 1000 &&
        Math.abs(matrix.c) <= matrix.d / 1000
      );
    }
    function typeable(object) {
      const shape = editor.getElementById(`editor-${object.id}`);
      const texts = ownTexts(object);
      if (!shape || !texts.every((text) => upright(text.firstElementChild ?? text))) return false;
      if (!isTable(object)) return true;
      // A full grid has a cell for each column and row its cells' edges make.
      const cells = [...shape.querySelectorAll(CELL)];
      const edges = (axis) =>
        new Set(
          cells.flatMap((cell) =>
            numbersIn(cell)
              .filter((_, i) => i % 2 === axis)
              .map(Math.round),
          ),
        ).size;
      return cells.length === texts.length && (edges(0) - 1) * (edges(1) - 1) === cells.length;
    }

    // Where a click is, in the text box's own units, which the editor's drawing of it shares.
    function pointIn(object, { clientX, clientY }) {
      const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(
        object.getScreenCTM().inverse(),
      );
      return { x, y };
    }

    // Over text that can be typed into, and while typing over the whole text box, the pointer is
    // the text cursor, as over text in the editor.
    function overEditable(event) {
      if (!inPlayer()) return false;
      const shape = editing();
      if (shape && inside(document.getElementById(shape), event)) return !onControls(event);
      return Boolean(textBoxAt(event, { links: Boolean(shape) && begun() }));
    }
    const inside = (object, event) => {
      const box = object?.getBoundingClientRect();
      return Boolean(
        box &&
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom,
      );
    };

    // The word under the pointer, letters and digits only (as a double-click chooses in the
    // editor), from the run of text it's in and where its letters are drawn; or the paragraph.
    const WORD = /[\p{L}\p{N}\p{M}_'’]/u;
    function runAt(object, event) {
      return (
        [...object.querySelectorAll(`[${MIRROR}] text`)].find((run) => {
          const box = run.getBoundingClientRect();
          return (
            event.clientX >= box.left &&
            event.clientX <= box.right &&
            event.clientY >= box.top &&
            event.clientY <= box.bottom
          );
        }) ?? null
      );
    }
    const onScreen = (run, point) => point.matrixTransform(run.getScreenCTM());
    function wordAt(object, event) {
      const run = runAt(object, event);
      if (!run) return null;
      const letters = run.textContent;
      const at = run.getCharNumAtPosition(
        new DOMPoint(event.clientX, event.clientY).matrixTransform(run.getScreenCTM().inverse()),
      );
      if (at < 0 || !WORD.test(letters[at])) return null;
      let first = at;
      let last = at;
      while (first > 0 && WORD.test(letters[first - 1])) first--;
      while (last < letters.length - 1 && WORD.test(letters[last + 1])) last++;
      const box = run.getBoundingClientRect();
      const middle = (box.top + box.bottom) / 2;
      return [
        { clientX: onScreen(run, run.getStartPositionOfChar(first)).x, clientY: middle },
        { clientX: onScreen(run, run.getEndPositionOfChar(last)).x, clientY: middle },
      ];
    }
    // From the start of its first line to the end of its last: their left and right, or in a
    // right-to-left paragraph, their right and left. Its runs are in reading order, so they go
    // leftwards along a line (mostly: a number or a word in another script reads the other way).
    function paragraphAt(object, event) {
      const paragraph = runAt(object, event)?.closest(`[${PARAGRAPH}]`);
      const runs = [...(paragraph?.querySelectorAll('text') ?? [])]
        .map((run) => ({
          box: run.getBoundingClientRect(),
          baseline: new DOMPoint(0, 0).matrixTransform(run.getScreenCTM()).y,
        }))
        .filter(({ box }) => box.width);
      if (!runs.length) return null;
      const sameLine = (a, b) => Math.abs(a.baseline - b.baseline) < 1;
      let leftwards = 0;
      for (let i = 1; i < runs.length; i++)
        if (sameLine(runs[i], runs[i - 1]))
          leftwards += Math.sign(runs[i - 1].box.left - runs[i].box.left);
      const edge = (run, side) => {
        const line = runs.filter((other) => sameLine(other, run)).map(({ box }) => box);
        return {
          clientX:
            side === 'left'
              ? Math.min(...line.map((box) => box.left))
              : Math.max(...line.map((box) => box.right)),
          clientY: (run.box.top + run.box.bottom) / 2,
        };
      };
      const [start, end] = leftwards > 0 ? ['right', 'left'] : ['left', 'right'];
      return [edge(runs[0], start), edge(runs.at(-1), end)];
    }

    // A press on text puts the cursor there, as in the editor: a double press chooses the word, a
    // triple press the paragraph, Shift and a press, or dragging, the text from the cursor; and a
    // press on another text box types there. Its click is the typing's, not the slideshow's.
    let pressed = false;
    let dragging = null;
    // Pressed elsewhere while typing: whether anything had been typed or chosen by then.
    let leaving = null;
    function onMousedown(event) {
      pressed = false;
      dragging = null;
      leaving = null;
      if (!inPlayer() || event.button !== 0) return;
      const shape = editing();
      const current = shape && document.getElementById(shape);
      // The slideshow's bar can be over the text box: a press on it is the bar's.
      if (current && inside(current, event) && !onControls(event)) {
        take(event);
        const ends =
          event.detail === 2
            ? wordAt(current, event)
            : event.detail >= 3
              ? paragraphAt(current, event)
              : null;
        if (ends) {
          tell(PLACE_EVENT, pointIn(current, ends[0]));
          tell(PLACE_EVENT, { ...pointIn(current, ends[1]), extend: true });
          return;
        }
        tell(PLACE_EVENT, { ...pointIn(current, event), extend: event.shiftKey });
        dragging = { object: current, from: { x: event.clientX, y: event.clientY } };
        return;
      }
      if (shape) leaving = { typed: begun() };
      const object = textBoxAt(event, { links: Boolean(leaving?.typed) });
      if (!object) return;
      // The editor answers at once (an event's listeners run as it's sent). If it couldn't start,
      // as when Slides has changed what this relies on, the click is the slideshow's, as before.
      tell(START_EVENT, { shape: object.id, slide: slideId(), ...pointIn(object, event) });
      if (editing() !== object.id) return;
      take(event);
      dragging = { object, from: { x: event.clientX, y: event.clientY } };
    }
    // Nor does the browser choose the slideshow's own text.
    function take(event) {
      event.preventDefault();
      event.stopImmediatePropagation();
      pressed = true;
    }
    // Once a frame, as the editor redraws the text once a frame, and where the button's let go.
    const DRAG_PX = 3;
    let dragTo = null;
    function extendTo(point) {
      if (dragging && editing() === dragging.object.id)
        tell(PLACE_EVENT, { ...pointIn(dragging.object, point), extend: true });
    }
    function onMousemove(event) {
      if (!dragging) return;
      if (!(event.buttons & 1)) {
        dragging = null;
        return;
      }
      const { x, y } = dragging.from;
      if (!dragging.moved && Math.hypot(event.clientX - x, event.clientY - y) < DRAG_PX) return;
      dragging.moved = true;
      if (!dragTo)
        requestAnimationFrame(() => {
          extendTo(dragTo);
          dragTo = null;
        });
      dragTo = { clientX: event.clientX, clientY: event.clientY };
    }
    function onMouseup(event) {
      if (dragging?.moved && event.button === 0) extendTo(event);
      dragging = null;
    }

    // While typing, a click elsewhere stops typing. Until anything's typed or chosen, it's the
    // slideshow's too, so a click on text by mistake costs nothing; after, it doesn't move the
    // slideshow on, as clicking off the text in the editor wouldn't. A click on the slideshow's
    // controls (the bar at the bottom left, its ⋮ menu) still does what it's for.
    const onControls = (event) => {
      const target = globalThis.slidesCompanion.slides.pointedAt(event);
      return (
        target instanceof Element &&
        Boolean(target.closest('.punch-viewer-navbar, .punch-viewer-navbar-menu'))
      );
    };
    function onClick(event) {
      if (!inPlayer() || event.button !== 0) return;
      const ours = pressed;
      const left = leaving ?? (editing() ? { typed: begun() } : null);
      pressed = false;
      leaving = null;
      if (!ours && left) tell(STOP_EVENT);
      if (!ours && (!left?.typed || onControls(event))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    // Before the links' and the spotlight's, so a click while typing is the typing's.
    window.addEventListener('mousedown', onMousedown, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener(
      'dblclick',
      (event) => {
        if (inPlayer() && editing()) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },
      true,
    );
    window.addEventListener('mouseup', onMouseup, true);
    window.addEventListener(
      'mousemove',
      (event) => {
        onMousemove(event);
        document.documentElement.classList.toggle(
          'slides-companion-over-text',
          overEditable(event),
        );
      },
      { capture: true, passive: true },
    );
    document.addEventListener(SLIDE_CHANGED, () => inPlayer() && tell(SLIDE_EVENT));
  }

  // ----- In the editor -----

  if (!inSlideshow && window === window.top) {
    const { stage } = globalThis.slidesCompanion;
    const ENDED_EVENT = 'slides-companion-slideshow-ended';
    const SHOWN_EVENT = 'slides-companion-player-shown';
    // Slides outlines a chosen object with a path in this colour, inside the object's group.
    const SELECTION_OUTLINE = 'path[stroke="#8ab4f8"]';
    // The editor's text cursor; one for each end of a selection.
    const CURSOR = 'rect.docs-text-ui-cursor-blink[width]';
    const players = () => [...document.querySelectorAll(PLAYER)];
    const shownPlayer = () =>
      players().find(
        (frame) =>
          (frame.dataset.slidesCompanionPlayer ?? 'shown') === 'shown' &&
          frame.getBoundingClientRect().width > 0,
      ) ?? null;
    const input = () =>
      document.querySelector(TEXT_INPUT)?.contentDocument?.querySelector('[contenteditable]') ??
      null;
    // The keys to the editor's text input. Focusing the input alone doesn't take them from another
    // frame when it's still the focused element of its own page.
    function focusInput() {
      const box = input();
      document.querySelector(TEXT_INPUT)?.focus();
      box?.focus();
      return box;
    }

    // Keys, as Slides reads them (see live-edits.js).
    const CODES = {
      Escape: 27,
      Tab: 9,
      Enter: 13,
      End: 35,
      Home: 36,
      ArrowUp: 38,
      ArrowDown: 40,
      ArrowRight: 39,
      ArrowLeft: 37,
      PageUp: 33,
      PageDown: 34,
    };
    function send(target, keys, { shiftKey = false } = {}) {
      for (const key of keys)
        for (const type of ['keydown', 'keyup'])
          target.dispatchEvent(
            new KeyboardEvent(type, {
              key,
              code: key,
              keyCode: CODES[key],
              which: CODES[key],
              shiftKey,
              bubbles: true,
              cancelable: true,
            }),
          );
    }

    // The editor's drawing of a slide's objects, when it's on that slide (it follows the
    // slideshow), in the order Tab goes through them: a group, then each object in it.
    function editorObjects(slide) {
      const page = document.getElementById(`editor-${slide}`);
      if (!page || page.ownerSVGElement?.style.display === 'none') return null;
      return [...page.querySelectorAll('g[id^="editor-"]')].filter(
        (object) => !/-bg$|-paragraph-\d+$/.test(object.id),
      );
    }

    // The table cell a point is in.
    function cellAt(shape, { x, y }) {
      return [...shape.querySelectorAll(CELL)].findIndex((path) => {
        const numbers = numbersIn(path);
        const xs = numbers.filter((_, i) => i % 2 === 0);
        const ys = numbers.filter((_, i) => i % 2 === 1);
        const a = inShape(shape, path, Math.min(...xs), Math.min(...ys));
        const b = inShape(shape, path, Math.max(...xs), Math.max(...ys));
        return (
          x >= Math.min(a.x, b.x) &&
          x <= Math.max(a.x, b.x) &&
          y >= Math.min(a.y, b.y) &&
          y <= Math.max(a.y, b.y)
        );
      });
    }

    // Where the editor's cursor is, in the text box's own units (see pointIn): from the transforms
    // between the two, as the editor's drawing isn't laid out while hidden. Its left edge, which is
    // about where it stands between two letters, as a selection's shading ends (see move); with its
    // width, its height, which tells lines apart, and the text it's in (in a table, which cell).
    function inShape(shape, element, x, y) {
      let point = new DOMPoint(x, y);
      for (let node = element; node && node !== shape; node = node.parentNode) {
        const matrix = node.transform?.baseVal.consolidate()?.matrix;
        if (matrix) point = point.matrixTransform(matrix);
      }
      return point;
    }
    const textOf = (shape, element) => ownTexts(shape).findIndex((text) => text.contains(element));
    function caretIn(shape) {
      const cursor = [...shape.querySelectorAll(CURSOR)].find((rect) => rect.style.opacity !== '0');
      if (!cursor) return null;
      const number = (name) => Number(cursor.getAttribute(name));
      const [x, y, width, height] = ['x', 'y', 'width', 'height'].map(number);
      const point = inShape(shape, cursor, x, y + height / 2);
      point.height = Math.abs(
        inShape(shape, cursor, x, y + height).y - inShape(shape, cursor, x, y).y,
      );
      point.width = Math.abs(inShape(shape, cursor, x + width, y).x - point.x);
      point.cell = textOf(shape, cursor);
      return point;
    }

    // Where a selection's moving end is. While text is chosen, the editor hides its cursor, which
    // stays where the choosing started (`anchor`): the moving end is the end of the shading away
    // from there.
    const SHADING = '.sketchy-text-selection-overlay';
    function focusIn(shape, anchor) {
      const caret = caretIn(shape);
      if (caret || !anchor) return caret;
      const shading = [...shape.querySelectorAll(SHADING)];
      if (!shading.length) return null;
      const end = (rect, side) => {
        const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((name) =>
          Number(rect.getAttribute(name)),
        );
        const point = inShape(shape, rect, x + side * width, y + height / 2);
        point.cell = textOf(shape, rect);
        return point;
      };
      const ends = [end(shading[0], 0), end(shading.at(-1), 1)];
      const away = (point) => Math.hypot(point.x - anchor.x, point.y - anchor.y);
      return away(ends[0]) > away(ends[1]) ? ends[0] : ends[1];
    }

    // In a table, Tab and Shift+Tab go from cell to cell, leaving the cursor at the end of the
    // cell's text. Tab in the last cell adds a row, but it's never pressed there: it stops at the
    // cell asked for, one of the table's.
    function toCell(box, shape, cell) {
      const from = caretIn(shape)?.cell ?? -1;
      if (from < 0 || cell < 0 || cell >= ownTexts(shape).length || cell === from) return;
      send(box, Array(Math.abs(cell - from)).fill('Tab'), { shiftKey: cell < from });
    }

    // The editor's cursor moves as each key is handled, so it's steered to the click with arrow
    // keys, watching where it goes: up or down to the line nearest the click, then along it to the
    // nearest place between two letters. With Shift, the moving end of a selection is steered.
    let anchor = null;
    let lineHeight = 0;
    let cursorWidth = 0;
    function steer(box, shape, target, { extend = false } = {}) {
      const caret = caretIn(shape);
      if (caret) {
        anchor = caret;
        lineHeight = caret.height;
        cursorWidth = caret.width;
      }
      const table = ownTexts(shape).length > 1;
      if (!extend) {
        // A click in chosen text: the choice gives way to the cursor, at its start.
        if (!caret && shape.querySelector(SHADING)) send(box, ['ArrowLeft']);
        if (table) toCell(box, shape, cellAt(shape, target));
        move(box, shape, target);
        return;
      }
      if (!anchor) return;
      if (!table) {
        move(box, shape, target, { shift: true });
        return;
      }
      // In a table, Shift and an arrow past the end of a cell's text go from choosing letters to
      // choosing cells, which the other arrow doesn't take back. So the choice stays in its cell,
      // and Shift never steers past where it's going: that's found with the cursor alone, which
      // then goes back to where the choosing began.
      const from = anchor;
      if (!caret) send(box, ['ArrowLeft']);
      toCell(box, shape, from.cell);
      const to = move(box, shape, target);
      move(box, shape, from, { exact: true });
      if (to) move(box, shape, to, { shift: true, exact: true });
      anchor = from;
    }
    const STEPS = 2000;
    const BACK = {
      ArrowUp: 'ArrowDown',
      ArrowDown: 'ArrowUp',
      ArrowLeft: 'ArrowRight',
      ArrowRight: 'ArrowLeft',
    };
    // Steers the cursor, or with `shift` a selection's moving end, as near `target` as it goes, and
    // says where it got to. `exact` is for a place it's been: it stops there, not a step further.
    function move(box, shape, target, { shift = false, exact = false } = {}) {
      const where = () => (shift ? focusIn(shape, anchor) : caretIn(shape));
      const keys = (list) => send(box, list, { shiftKey: shift });
      let at = where();
      if (!at) return null;
      // In a table, the arrows go on from the end of a cell's text into the next cell, and the
      // other arrow comes back: a step out of the cell is taken back, and counts as none.
      const { cell } = at;
      const step = (key) => {
        keys([key]);
        const next = where();
        if (next?.cell === cell) return next;
        keys([BACK[key]]);
        return null;
      };
      const same = (a, b) => a.x === b.x && a.y === b.y;
      const sameLine = (a, b) => Math.abs(a.y - b.y) < lineHeight / 2;
      const gap = (point, axis = 'x') => Math.abs(point[axis] - target[axis]);
      // The editor draws its cursor just after its place in left-to-right text, and over it in
      // right-to-left text.
      const there = (point) => exact && sameLine(point, target) && gap(point) < cursorWidth * 0.75;

      if (!sameLine(at, target)) {
        const key = target.y < at.y ? 'ArrowUp' : 'ArrowDown';
        for (let i = 0; i < STEPS; i++) {
          const next = step(key);
          // On the first or last line, Up and Down go to its start or end.
          if (!next || sameLine(next, at)) break;
          if (gap(next, 'y') >= gap(at, 'y')) {
            step(BACK[key]);
            break;
          }
          at = next;
          if (sameLine(at, target)) break;
        }
        at = where() ?? at;
      }

      // With right-to-left text, the arrows go through the letters in reading order, which on
      // screen goes back and forth through a number or a word in the other direction. So the
      // cursor goes through the whole line, from its start (Home, on the right in a right-to-left
      // paragraph) to its end, and back to the place nearest the click.
      // Where a selection's moving end is can't always be told there (its shading comes in pieces),
      // so whether the cursor moved, or got to the end, is told from the drawing.
      if (shape.querySelector('[direction="rtl"]')) {
        const drawn = () =>
          [...shape.querySelectorAll(`${CURSOR}, ${SHADING}`)]
            .map((rect) => ['x', 'y', 'width', 'style'].map((name) => rect.getAttribute(name)))
            .join(';');
        const line = at;
        keys(['End']);
        const end = where();
        const atEnd = drawn();
        keys(['Home']);
        const start = where();
        if (!start || !end) return where();
        const forward = start.x > end.x ? 'ArrowLeft' : 'ArrowRight';
        let nearest = { steps: 0, gap: gap(start) };
        at = start;
        for (let i = 1, was = drawn(); i < STEPS && !there(at) && was !== atEnd; i++) {
          const next = step(forward);
          if (!next || drawn() === was) break;
          if (!sameLine(next, line)) {
            step(BACK[forward]);
            break;
          }
          at = next;
          was = drawn();
          if (gap(at) < nearest.gap) nearest = { steps: i, gap: gap(at) };
        }
        if (there(at)) return at;
        keys(['Home', ...Array(nearest.steps).fill(forward)]);
        return where();
      }

      const key = target.x < at.x ? 'ArrowLeft' : 'ArrowRight';
      for (let i = 0; i < STEPS && !there(at); i++) {
        const next = step(key);
        if (!next || same(next, at)) break;
        if (!sameLine(next, at) || gap(next) >= gap(at)) {
          step(BACK[key]);
          break;
        }
        at = next;
      }
      return where() ?? at;
    }

    let editing = null;
    // Whether the presenter has done anything in the text since the click (typed, selected, moved
    // the cursor): until then, a click elsewhere is the slideshow's (the frame reads it on <html>).
    function begin(done = true) {
      if (done) document.documentElement.dataset[BEGUN] = '';
      else delete document.documentElement.dataset[BEGUN];
    }
    // The text boxes typed into before, drawn until the slideshow shows what was typed.
    let settling = [];
    // While the slideshow catches up, which a copy taking over doesn't always announce.
    let settleTimer = 0;
    let releasing = false;
    let frameRequested = false;
    const watching = new MutationObserver(() => {
      if (frameRequested) return;
      frameRequested = true;
      requestAnimationFrame(() => {
        frameRequested = false;
        update();
      });
    });

    function start({ shape: id, slide, x, y }) {
      if (editing) stop({ refocus: false });
      const box = focusInput();
      const objects = editorObjects(slide) ?? [];
      const index = objects.findIndex((object) => object.id === `editor-${id}`);
      if (!box || index < 0) {
        giveBack();
        return console.warn('Slides Companion could not find the text box.');
      }
      const shape = objects[index];
      const table = ownTexts(shape).length > 1;
      send(box, ['Escape', 'Escape', ...Array(index + 1).fill('Tab')]);
      // Chosen, Slides outlines it (a table, it doesn't), and Enter goes into its text, with all of
      // it chosen (a table's first cell).
      const chosen = table || shape.querySelector(SELECTION_OUTLINE);
      if (chosen) send(box, ['Enter']);
      if (!chosen || !(caretIn(shape) || shape.querySelector(SHADING))) {
        send(box, ['Escape', 'Escape']);
        giveBack();
        return console.warn('Slides Companion could not choose the text box.');
      }
      // End leaves just the cursor (in a table, in its first cell).
      send(box, ['End']);
      steer(box, shape, { x, y });
      editing = { shape: id, slide, was: drawingOf(shape), undone: 0 };
      readLayout();
      // Typed into before and still waiting for the slideshow: drawn as the one typed into now.
      settling = settling.filter((other) => other.shape !== id);
      begin(false);
      missed = 0;
      clearInterval(guardTimer);
      guardTimer = setInterval(guard, GUARD_MS);
      document.documentElement.dataset[EDITING] = id;
      if (document.fullscreenElement) navigator.keyboard?.lock(['Escape']).catch(() => {});
      watching.observe(shape.parentNode, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      });
      update();
    }

    function place({ x, y, extend = false }) {
      const shape = editing && document.getElementById(`editor-${editing.shape}`);
      // The click took the keys to the slideshow.
      const box = shape && focusInput();
      if (!box) return;
      if (!inText(shape)) {
        stop();
        return;
      }
      steer(box, shape, { x, y }, { extend });
      begin();
    }

    // Whether the editor is still in the text box's text, with its cursor or a choice of text there.
    // Should it not be (the slide changed under it, someone deleted the box, Slides changed), keys
    // would go to whatever the editor has instead: typing stops. Not while the editor's window is
    // in the background, which hides the cursor, nor mid-composition with an input method.
    const inText = (shape) => Boolean(caretIn(shape) || shape.querySelector(SHADING));
    const GUARD_MS = 500;
    let guardTimer = 0;
    let missed = 0;
    let composing = false;
    function guard() {
      const shape = editing && document.getElementById(`editor-${editing.shape}`);
      if (!editing || !document.hasFocus() || composing || (shape && inText(shape))) {
        missed = 0;
        return;
      }
      missed++;
      if (missed < 2) return;
      console.warn('Slides Companion stopped typing: the text box was no longer being edited.');
      stop();
    }

    // Typing stops; what was typed stays on the slide until the slideshow shows it too.
    function stop({ refocus = true, escape = false } = {}) {
      if (!editing) return;
      // Emptied: once typing stops, the editor draws its prompt in the box ("Click to add title"),
      // just like text, and the slideshow draws nothing. While typing, it draws no prompt.
      const shape = document.getElementById(`editor-${editing.shape}`);
      const emptied = shape ? ownTexts(shape).map((text) => !text.querySelector('text')) : [];
      settling.push({ ...editing, emptied });
      editing = null;
      begin(false);
      clearInterval(guardTimer);
      delete document.documentElement.dataset[EDITING];
      const box = input();
      if (box) send(box, ['Escape', 'Escape']);
      // Esc goes back to the browser (leaving full screen) once it's released: Chrome takes the
      // release as a press too.
      if (escape) releasing = true;
      else navigator.keyboard?.unlock();
      if (refocus && !escape) giveBack();
      clearInterval(settleTimer);
      settleTimer = setInterval(update, 500);
      update();
    }

    function giveBack() {
      const frame = shownPlayer();
      frame?.focus();
      frame?.contentWindow.focus();
    }

    // The editor's drawing of the text, over the slideshow's, in the player on screen (Live edits'
    // copy takes over from Slides' own player): of the text box being typed into, and of those
    // typed into before, until the slideshow shows what was typed.
    function update() {
      const doc = shownPlayer()?.contentDocument;
      const boxes = editing ? [...settling, editing] : settling;
      drawn = [];
      for (const box of boxes) {
        const pairs = doc ? draw(box, doc) : null;
        if (pairs) {
          drawn.push(...pairs);
          continue;
        }
        forget(box.shape);
        settling = settling.filter((other) => other !== box);
      }
      if (!settling.length) clearInterval(settleTimer);
      if (!editing && !settling.length) watching.disconnect();
      animateLikeSlideshow();
      watchingPlayer.disconnect();
      for (const object of new Set(drawn.map(({ object }) => object)))
        watchingPlayer.observe(object, { subtree: true, attributeFilter: ['style'] });
    }
    function draw(box, doc) {
      const shape = document.getElementById(`editor-${box.shape}`);
      const object = doc.getElementById(box.shape);
      if (!shape || !object || slideId(doc) !== box.slide) return null;
      // A table's cells, each drawn on its own.
      const sources = ownTexts(shape);
      const owns = ownTexts(object);
      if (!sources.length || sources.length !== owns.length) return null;
      // Done once the slideshow draws the same text.
      const emptied = (i) => box !== editing && box.emptied[i];
      const caughtUp = owns.every((own, i) =>
        emptied(i) ? !own.querySelector('text') : same(own, sources[i]),
      );
      if (box !== editing && caughtUp) return null;
      addEditorStyles(doc);
      return owns.map((own, i) => {
        const mirror = emptied(i)
          ? doc.createElementNS(own.namespaceURI, 'g')
          : doc.importNode(sources[i], true);
        mirror.setAttribute(MIRROR, '');
        for (const mark of mirror.querySelectorAll(SOMEONE_ELSE)) mark.remove();
        for (const element of mirror.querySelectorAll('[id]')) {
          if (PARAGRAPH_ID.test(element.id)) element.setAttribute(PARAGRAPH, '');
          element.removeAttribute('id');
        }
        const old = own.nextElementSibling?.hasAttribute(MIRROR) ? own.nextElementSibling : null;
        if (old) old.replaceWith(mirror);
        else own.after(mirror);
        thinCursor(mirror);
        // Hidden without display, visibility or opacity, which live-edits.js reads for the
        // animation step the slide is at.
        own.style.clipPath = 'inset(50%)';
        return { own, mirror, object };
      });
    }

    // Paragraphs still waiting for their animation ("by paragraph") stay hidden, as the slideshow
    // has them, and come in with it: each of the copy's paragraphs takes the style (its opacity, a
    // fly-in's transform) of the slideshow's paragraph it matches, as Live edits will show it.
    const PARAGRAPH_ID = /-paragraph-\d+$/;
    let drawn = null;
    const watchingPlayer = new MutationObserver(() => animateLikeSlideshow());
    function animateLikeSlideshow() {
      for (const { own, mirror } of drawn ?? []) {
        if (!mirror.isConnected) continue;
        const theirs = [...own.querySelectorAll('g[id]')].filter((g) => PARAGRAPH_ID.test(g.id));
        const ours = [...mirror.querySelectorAll(`[${PARAGRAPH}]`)];
        // As live-edits.js tells them: display, visibility or opacity, the paragraph's or its box's.
        const hidden = (paragraph) =>
          !paragraph.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        const matches = globalThis.slidesCompanion.matchParagraphs(theirs, ours, hidden);
        ours.forEach((paragraph, i) => {
          const style = matches[i]?.paragraph.getAttribute('style') ?? '';
          if ((paragraph.getAttribute('style') ?? '') !== style)
            paragraph.setAttribute('style', style);
        });
      }
    }

    // The editor draws its cursor 2 pixels wide at the editor's zoom, in the slide's units: drawn
    // bigger in the slideshow, it would be as much thicker. It's made 2 pixels wide again, around
    // the same middle.
    const CURSOR_WIDTH_PX = 2;
    function thinCursor(mirror) {
      for (const cursor of mirror.querySelectorAll(CURSOR)) {
        const scale = cursor.getScreenCTM()?.a;
        if (!scale) continue;
        const width = Number(cursor.getAttribute('width'));
        const thin = CURSOR_WIDTH_PX / scale;
        cursor.setAttribute('x', Number(cursor.getAttribute('x')) + (width - thin) / 2);
        cursor.setAttribute('width', thin);
      }
    }

    // Someone else in the same text, as the editor draws them in it: their cursor, flagged with
    // their name, and their selection's shading, under the text beside ours (a highlight colour
    // is drawn before, in the text's background). The audience has no need of them.
    const SOMEONE_ELSES_CURSOR = 'g.docs-text-ui-cursor-blink';
    const SOMEONE_ELSE = `${SOMEONE_ELSES_CURSOR}, .sketchy-text-background + g rect:not(.sketchy-text-selection-overlay)`;

    // The same text, drawn the same: each run of text, and where it is.
    const runs = (text) =>
      [...text.querySelectorAll('text')]
        .filter((run) => !run.closest(SOMEONE_ELSES_CURSOR))
        .map(
          (run) =>
            `${run.getAttribute('x')} ${run.parentNode.getAttribute('transform')} ${run.textContent}`,
        )
        .join('\n');
    const same = (own, source) => runs(own) === runs(source);

    // The player on screen at once. The one it took over from is still in sight while the new one
    // dissolves in over it (live-edits.js), and would show the text from before for a moment: it
    // goes once out of sight.
    const UNDER_DISSOLVE_MS = 1000;
    function forget(id, { all = false } = {}) {
      const shown = shownPlayer();
      for (const frame of players()) {
        if (all || frame === shown) unmirror(frame, id);
        else setTimeout(() => frame !== shownPlayer() && unmirror(frame, id), UNDER_DISSOLVE_MS);
      }
    }
    function clear({ all = false } = {}) {
      forget(null, { all });
      settling = [];
      clearInterval(settleTimer);
      drawn = null;
      watchingPlayer.disconnect();
      if (!editing) watching.disconnect();
    }

    // The drawing of one text box (by its id), or of them all.
    function unmirror(frame, id = null) {
      const doc = frame.contentDocument;
      const scope = id ? doc?.getElementById(id) : doc;
      for (const mirror of scope?.querySelectorAll(`[${MIRROR}]`) ?? []) {
        mirror.previousElementSibling?.style.removeProperty('clip-path');
        mirror.remove();
      }
    }

    // The cursor blinks and a selection is shaded as in the editor, from the editor's own
    // stylesheet. Not its spelling marks, which Slides' slideshow never shows either.
    const EDITOR_STYLES = /docs-text-ui-(cursor-)?blink|\.sketchy-text-selection-overlay\b/;
    let editorRules = null;
    function addEditorStyles(doc) {
      if (doc.querySelector('style[data-slides-companion-editor-styles]')) return;
      if (editorRules === null) {
        editorRules = '';
        for (const sheet of document.styleSheets) {
          let rules;
          try {
            rules = sheet.cssRules;
          } catch {
            continue;
          }
          for (const rule of rules)
            if (EDITOR_STYLES.test(rule.selectorText ?? rule.cssText)) editorRules += rule.cssText;
        }
      }
      const style = doc.createElement('style');
      style.dataset.slidesCompanionEditorStyles = '';
      style.textContent = editorRules;
      doc.head.append(style);
    }

    const read = (event) => JSON.parse(event.detail ?? 'null') ?? {};
    document.addEventListener(START_EVENT, (event) => start(read(event)));
    document.addEventListener(PLACE_EVENT, (event) => place(read(event)));
    document.addEventListener(STOP_EVENT, () => stop());
    document.addEventListener(SLIDE_EVENT, () => {
      const slide = slideId(shownPlayer()?.contentDocument);
      const boxes = editing ? [...settling, editing] : settling;
      if (boxes.every((box) => box.slide === slide)) return;
      // The keys go back to the slideshow if they were the editor's (the slide moved on by itself,
      // with auto-play), not when the slide was changed from another window, as presenter view.
      stop({ refocus: document.hasFocus() });
      clear();
    });
    document.addEventListener(SHOWN_EVENT, update);
    document.addEventListener(ENDED_EVENT, () => {
      stop({ refocus: false });
      navigator.keyboard?.unlock();
      releasing = false;
      clear({ all: true });
    });

    // While typing, the keys are the editor's. Esc stops typing, and a clicker's keys, Page Up and
    // Page Down, stop it and move the slideshow on. A clicker sends them without Shift or the like.
    // The arrows move the cursor, as after a click on text in the editor: moving the slideshow on
    // until the presenter began in the text made them do one or the other with nothing on screen
    // to tell which. Space and Enter type, as they often start what's added (" and more").
    const PAGE_KEYS = ['PageDown', 'PageUp'];
    const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn'];
    // With ⌘ or Ctrl, only the keys that change or move through the text: Slides' other shortcuts
    // open parts of the editor (a link's box with ⌘K, Find, a comment) out of sight, under the
    // slideshow, or change the slide (a new slide, a duplicate). They're kept from Slides; the
    // browser's own (⌘F, ⌘P) still work, over the slideshow.
    const TEXT_SHORTCUTS = [
      'a',
      'c',
      'x',
      'v',
      'z',
      'y',
      'b',
      'i',
      'u',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
      'Backspace',
      'Delete',
    ];
    // On Windows, ChromeOS and Linux, Alt and Shift with a letter, and Alt+/, open the editor's
    // menus (File, Edit, Search the menus). On a Mac, Option with a letter types one (é, ø).
    // "macOS" from userAgentData, "MacIntel" from the older navigator.platform.
    const MAC = /mac/i.test(navigator.userAgentData?.platform || navigator.platform);
    // A letter key as Slides reads it, by its keyCode: with a keyboard in another script (Cyrillic,
    // Greek, Hebrew), ⌘Z or Ctrl+Z has `key` "я" but is still undo.
    const letter = (event) =>
      event.keyCode >= 65 && event.keyCode <= 90 ? String.fromCharCode(event.keyCode + 32) : null;
    // Ctrl+Alt is AltGr on Windows, which types a sign or a letter of its own (@, €, ł), where one
    // of Slides' Ctrl+Alt shortcuts gives the key's own letter. The keyboard's layout says which
    // that is ("ь" for M in Russian); without it, only Latin letters and digits are shortcuts.
    let layout = null;
    const readLayout = () =>
      navigator.keyboard
        ?.getLayoutMap?.()
        .then((map) => (layout = map))
        .catch(() => {});
    readLayout();
    function editorShortcut(event) {
      if (!event.metaKey && !event.ctrlKey)
        return !MAC && event.altKey && (Boolean(letter(event)) || event.key === '/');
      if (event.ctrlKey && event.altKey && !event.metaKey) {
        const own = layout?.get(event.code);
        return own ? event.key.toLowerCase() === own.toLowerCase() : /^[a-z0-9]$/i.test(event.key);
      }
      const key = letter(event) ?? (event.key.length === 1 ? event.key.toLowerCase() : event.key);
      return !TEXT_SHORTCUTS.includes(key);
    }
    // Undo is the whole deck's, as in the editor: past what's been done since the click, it would
    // undo an edit elsewhere in the deck, out of sight. So it undoes only while the box isn't as it
    // was at the click, and redo redoes only what it undid.
    const drawingOf = (shape) =>
      [...shape.querySelectorAll('text')].map((t) => t.outerHTML).join('');
    function undoKey(event) {
      if (!(MAC ? event.metaKey : event.ctrlKey) || event.altKey) return null;
      const key = letter(event);
      if (key === 'z') return event.shiftKey ? 'redo' : 'undo';
      return key === 'y' && !event.shiftKey ? 'redo' : null;
    }
    function undoesTooFar(event) {
      const which = undoKey(event);
      if (!which) return false;
      if (which === 'redo') {
        if (!editing.undone) return true;
        editing.undone--;
        return false;
      }
      const shape = document.getElementById(`editor-${editing.shape}`);
      if (!shape || drawingOf(shape) === editing.was) return true;
      editing.undone++;
      return false;
    }
    // Tab in a table's last cell adds a row, which the drawing on the slide can't show.
    function addsRow(event) {
      if (event.key !== 'Tab' || event.shiftKey) return false;
      const shape = document.getElementById(`editor-${editing.shape}`);
      const cells = shape ? ownTexts(shape).length : 0;
      // With text chosen there, the editor hides its cursor: the choice's moving end says where.
      return cells > 1 && (caretIn(shape) ?? focusIn(shape, anchor))?.cell === cells - 1;
    }
    // A key for the slideshow, as Slides reads it (see live-edits.js).
    function press(target, key, shiftKey = false) {
      const code = CODES[key] ?? key.toUpperCase().charCodeAt(0);
      const char = key.length === 1 ? key.charCodeAt(0) : key === 'Enter' ? 13 : 0;
      for (const type of ['keydown', 'keypress', 'keyup']) {
        if (type === 'keypress' && !char) continue;
        const which = type === 'keypress' ? char : code;
        target.dispatchEvent(
          new KeyboardEvent(type, {
            key,
            keyCode: which,
            which,
            charCode: type === 'keypress' ? char : 0,
            shiftKey,
            bubbles: true,
            cancelable: true,
          }),
        );
      }
    }
    function onKeydown(event) {
      if (!editing || !event.isTrusted) return;
      // Mid-composition with an input method, Esc and the rest are the input method's (Esc
      // cancels what's being composed): they don't stop typing.
      const ime = event.isComposing || composing;
      const plain = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
      if (plain && !ime && PAGE_KEYS.includes(event.key)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        stop();
        const doc = shownPlayer()?.contentDocument;
        if (doc) press(doc.activeElement ?? doc.body, event.key);
        return;
      }
      if (event.key === 'Escape' && !ime) {
        event.preventDefault();
        event.stopImmediatePropagation();
        stop({ escape: true });
        return;
      }
      if (editorShortcut(event)) {
        event.stopImmediatePropagation();
        held.add(event.code);
        return;
      }
      if (addsRow(event) || undoesTooFar(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        held.add(event.code);
        return;
      }
      if (!MODIFIERS.includes(event.key)) begin();
      // Where a selection made with the keys starts, for a Shift-click to carry on from.
      const shape = document.getElementById(`editor-${editing.shape}`);
      const caret = shape && caretIn(shape);
      if (caret) anchor = caret;
    }
    // A key held back is held back as it's let go too: Slides takes its Ctrl+Alt shortcuts then,
    // once it's sure they aren't AltGr typing.
    const held = new Set();
    function onKeyup(event) {
      if (held.delete(event.code)) {
        event.stopImmediatePropagation();
        return;
      }
      if (!releasing || event.key !== 'Escape') return;
      releasing = false;
      navigator.keyboard?.unlock();
      giveBack();
    }
    // Slides' player takes the keys back now and then (a copy taking over, a click on the text
    // box): while typing, they go back to the text.
    function onInputBlur() {
      setTimeout(() => {
        if (editing && !releasing) focusInput();
      });
    }
    stage.onKeyTargets((target) => {
      target.addEventListener('keydown', onKeydown, true);
      target.addEventListener('keyup', onKeyup, true);
      target.addEventListener('compositionstart', () => (composing = true), true);
      target.addEventListener('compositionend', () => (composing = false), true);
      if (target !== window) target.addEventListener('blur', onInputBlur);
    });
    // The release may happen elsewhere, unheard.
    window.addEventListener('blur', () => {
      if (!releasing) return;
      releasing = false;
      navigator.keyboard?.unlock();
    });
  }
}
