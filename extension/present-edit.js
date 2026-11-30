// Present and edit: the slides full screen, as in a slideshow, and still editable, for a session
// that's more editing than presenting (a workshop filling in its answers, a lesson worked out on
// the board). It's the editor, dressed as the slideshow: full screen, black around the slide, the
// slide strip, notes and side panels hidden, the menus and toolbar out of sight until the pointer
// reaches the top of the screen, and the slideshow's bar at the bottom to go from slide to slide.
// A clicker's Page Down and Page Up already move the editor from slide to slide, whatever's chosen.
// Slides' slideshow isn't replaced: it's what Slideshow starts, with its animations, transitions,
// videos and presenter view; this is offered beside it, in the menu under Slideshow's arrow, or
// with ⌘+Option+Enter (Ctrl+Alt+Enter). Esc, with nothing chosen on the slide, goes back to
// editing as before, as does leaving full screen.
// During a slideshow started from the editor, the same keys, or its ⋮ menu, switch to Present and
// edit on the slide shown, and Esc switches back: the slideshow goes on underneath, out of sight, so
// it comes back with presenter view and its timer, the step its animations were at, and full screen.
// Loaded in the editor and in the slideshow's frames.
{
  const { slides, text, html } = globalThis.slidesCompanion;
  // "macOS" from userAgentData, "MacIntel" from the older navigator.platform.
  const MAC = /mac/i.test(navigator.userAgentData?.platform || navigator.platform);
  // From the slideshow to the editor (fromSlideshow, below): Present and edit, over the slideshow.
  const FROM_SLIDESHOW_EVENT = 'slides-companion-present-edit-from-slideshow';
  const isShortcut = (event) =>
    event.key === 'Enter' &&
    event.altKey &&
    !event.shiftKey &&
    (MAC ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey);
  // Its keys, named as Slides names "Start from beginning"'s beside it (⌘+Shift+Enter), with
  // Option (Alt) for Shift: Slides gives ⌘+Option+Enter (Ctrl+Alt+Enter) nothing to do, in the
  // editor or in a slideshow. In Slides' language, which a slideshow's page names once it's loaded.
  const keys = () =>
    (MAC
      ? ['⌘', text('keyOption'), text('keyEnter')]
      : [text('keyCtrl'), text('keyAlt'), text('keyEnter')]
    ).join('+');

  if (!slides.inSlideshow && window === window.top) presentAndEdit();
  if (slides.inSlideshow) fromSlideshow();

  function presentAndEdit() {
    const root = document.documentElement;
    // On <html>: while it's on; while the menus and toolbar show over the slide; while the pointer
    // rests, hidden.
    const ON = 'slidesCompanionPresentEdit';
    const TOP = 'slidesCompanionPresentEditTop';
    const IDLE = 'slidesCompanionPresentEditIdle';
    const ZOOMING = 'slidesCompanionPresentEditZooming';
    // While it's shown over Slides' slideshow, and while it's going back to it.
    const OVER = 'slidesCompanionPresentEditOver';
    const RETURNING = 'slidesCompanionPresentEditReturning';
    // For a moment after it's gone back to it: the slideshow keeps Esc from Slides (fromSlideshow).
    const BACK = 'slidesCompanionPresentEditBack';
    // To present-edit-main.js: lay the editor out again for what's shown now.
    const RELAYOUT_EVENT = 'slides-companion-relayout';
    // From live-edits-main.js, as the slideshow ends.
    const SLIDESHOW_ENDED_EVENT = 'slides-companion-slideshow-ended';
    // Floating notes (notes.js): open or close them; on <html> while they're open, and while
    // opening them has taken the browser out of full screen.
    const TOGGLE_NOTES_EVENT = 'slides-companion-toggle-notes';
    const NOTES_OPEN = 'data-slides-companion-notes-open';
    const WINDOWED = 'data-slides-companion-windowed';
    const ITEM_CLASS = 'slides-companion-present-edit-menuitem';
    // As Slides' slideshow does: its bar shows while the pointer is over the screen's third on its
    // side and its bottom two fifths, and the pointer hides once it has rested 5 seconds elsewhere.
    const BAR_ZONE = { across: 1 / 3, from: 0.6 };
    const IDLE_MS = 5000;
    // The menus and toolbar come down as the pointer reaches the top edge, and go once it's this
    // far below them, with nothing of theirs open.
    const TOP_EDGE = 4;
    const TOP_MARGIN = 48;

    let on = false;
    // Shown over Slides' slideshow; and going back to it, until it's ready (backToSlideshow).
    let over = false;
    let returning = false;
    // Leaving full screen again, after leaving: Slides is laid out once more when it's done.
    let leaving = false;
    let idleTimer = 0;

    // Material Icons (Apache 2.0), as Slides' slideshow draws them in its bar and menus.
    const ICONS = {
      back: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
      forward: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
      more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
      check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
      close:
        'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
      fullScreen: 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
      notes:
        'M19 7h-8v6h8V7zm2-4H3c-1.1 0-2 .9-2 2v14c0 1.1.9 1.98 2 1.98h18c1.1 0 2-.88 2-1.98V5c0-1.1-.9-2-2-2zm0 16.01H3V4.98h18v14.03z',
      slideshow:
        'M10 8v8l5-4-5-4zm9-5H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14z',
    };
    const icon = (name) => globalThis.slidesCompanion.ui.icon(ICONS[name]);

    // ----- The editor, dressed as the slideshow -----

    // From slides-dom.js's names for the editor's parts. The menus and toolbar stay laid out, out of
    // sight, so they come down whole. Over Slides' slideshow, the slideshow's out of sight, and out
    // of the pointer's way, and the slide shows, which Slides hides in the editor during a slideshow.
    const style = document.createElement('style');
    const ROOT = 'html[data-slides-companion-present-edit]';
    const OVER_ROOT = 'html[data-slides-companion-present-edit-over]';
    const within = (selectors) => selectors.map((selector) => `${ROOT} ${selector}`).join(',\n');
    style.textContent = `
      ${ROOT}, ${ROOT} body, ${within(slides.editorBackdrop)} { background: #000 !important; }
      ${within(slides.editorSides)} { display: none !important; }
      ${within(slides.slideStrip)} {
        width: 0 !important;
        min-width: 0 !important;
        overflow: hidden !important;
        visibility: hidden !important;
      }
      ${ROOT} ${slides.editorWidth} { width: 100% !important; }
      ${ROOT} ${slides.slideFrame} { border-color: transparent !important; }
      ${within([slides.emptyPlaceholderOutline, slides.emptyPlaceholderPrompt])} {
        visibility: hidden !important;
      }
      ${ROOT} ${slides.editorChrome} {
        position: fixed !important;
        z-index: 990;
        inset: 0 0 auto;
        box-shadow: 0 1px 2px 0 rgb(0 0 0 / 30%), 0 2px 6px 2px rgb(0 0 0 / 15%);
        transform: translateY(calc(-100% - 12px));
        visibility: hidden;
        transition: transform 150ms cubic-bezier(0.3, 0, 1, 1), visibility 0s 150ms;
      }
      html[data-slides-companion-present-edit-top] ${slides.editorChrome} {
        transform: none;
        visibility: visible;
        transition: transform 250ms cubic-bezier(0.2, 0, 0, 1);
      }
      html[data-slides-companion-present-edit-zooming] ${slides.editorChrome} {
        visibility: visible;
      }
      html[data-slides-companion-present-edit-idle] * { cursor: none !important; }
      ${OVER_ROOT} ${slides.slideshowContainer},
      ${OVER_ROOT} ${slides.slideshowContainer} * {
        visibility: hidden !important;
        pointer-events: none !important;
      }
      ${OVER_ROOT} ${slides.slideshowContainer}::backdrop { display: none !important; }
      ${OVER_ROOT} ${slides.editorPresenting} ${slides.editorSlides} { display: block !important; }
      @media (prefers-reduced-motion: reduce) {
        ${ROOT} ${slides.editorChrome} { transition: none !important; }
      }`;
    document.head.append(style);

    const relayout = () => document.dispatchEvent(new CustomEvent(RELAYOUT_EVENT));

    // Slides' text input, which takes the editor's keys: the clicker's go there.
    const textInput = () =>
      document.querySelector(slides.textInput)?.contentDocument?.querySelector('[contenteditable]');
    function focusSlides() {
      document.querySelector(slides.textInput)?.focus();
      textInput()?.focus();
    }
    const KEY_CODES = { Escape: 27, PageUp: 33, PageDown: 34 };
    // A clicker's keys, sent on from the floating notes' window (notes.js) while it has the focus.
    globalThis.slidesCompanion.presentEdit = {
      isOn: () => on,
      CLICKER_KEYS: ['PageDown', 'PageUp'],
      send,
    };
    function send(key) {
      const box = textInput();
      if (!box) return;
      for (const type of ['keydown', 'keyup'])
        box.dispatchEvent(
          new KeyboardEvent(type, {
            key,
            code: key,
            keyCode: KEY_CODES[key],
            which: KEY_CODES[key],
            bubbles: true,
            cancelable: true,
          }),
        );
    }

    // As the slideshow fits the slide to the screen, the editor's zoom goes to Fit while it's on,
    // and back after. Slides' zoom box takes a zoom typed in Slides' words ("Fit", "200%"), and
    // Fit is first in its list, opened with Arrow Down: opened and closed in the same task, the
    // list never shows.
    let zoomBefore = null;
    const keyEvent = (type, key, keyCode) =>
      new KeyboardEvent(type, {
        key,
        code: key,
        keyCode,
        which: keyCode,
        bubbles: true,
        cancelable: true,
      });
    // Given a zoom, the box opens its list again, once or twice, in the next moments: closed the
    // frame it opens, before it's painted, it's never seen. Meanwhile the toolbar, out of sight,
    // stays where the box can take the focus and the keys.
    function typeZoom(box, zoom) {
      box.focus();
      box.value = zoom;
      box.dispatchEvent(new Event('input', { bubbles: true }));
      for (const type of ['keydown', 'keypress', 'keyup'])
        box.dispatchEvent(keyEvent(type, 'Enter', 13));
      root.dataset[ZOOMING] = '';
      const reopening = new MutationObserver(() => {
        if (slides.popupOpen())
          requestAnimationFrame(() => {
            box.dispatchEvent(keyEvent('keydown', 'Escape', 27));
            focusSlides();
          });
      });
      reopening.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['style', 'class'],
      });
      // A second, or until the presenter's next press: then the list is theirs.
      const stop = () => {
        reopening.disconnect();
        delete root.dataset[ZOOMING];
        clearTimeout(timer);
        for (const type of ['pointerdown', 'keydown']) removeEventListener(type, pressed, true);
      };
      const pressed = (event) => event.isTrusted && stop();
      const timer = setTimeout(stop, 1000);
      for (const type of ['pointerdown', 'keydown']) addEventListener(type, pressed, true);
    }
    function fitZoom() {
      const box = document.querySelector(slides.zoomBox);
      // Fit's word has no digits, in any language; every other zoom is a percentage.
      if (!box || !/\d/.test(box.value)) return;
      const zoom = box.value;
      box.focus();
      box.dispatchEvent(keyEvent('keydown', 'ArrowDown', 40));
      const fit = document
        .getElementById(box.getAttribute('aria-activedescendant'))
        ?.closest('.goog-menu')
        ?.querySelector('.goog-menuitem')
        ?.textContent.trim();
      box.dispatchEvent(keyEvent('keydown', 'Escape', 27));
      if (!fit || /\d/.test(fit)) return;
      typeZoom(box, fit);
      zoomBefore = zoom;
    }
    function restoreZoom() {
      const box = document.querySelector(slides.zoomBox);
      if (box && zoomBefore) typeZoom(box, zoomBefore);
      zoomBefore = null;
    }

    // In full screen, Esc is the browser's, which leaves full screen before the page hears it. Kept
    // for the page, it first takes back what's chosen on the slide, as in the editor, and then
    // leaves; held down, it's the browser's again.
    function keepEscape() {
      if (on && document.fullscreenElement === root)
        navigator.keyboard?.lock(['Escape']).catch(() => {});
    }

    function enter() {
      if (on || !slides.canEdit()) return;
      on = true;
      // While the zoom box can still take the focus, before the toolbar goes out of sight.
      fitZoom();
      root.dataset[ON] = '';
      // What was chosen would show its outline on the slide: Esc, Esc, as in the editor.
      send('Escape');
      send('Escape');
      focusSlides();
      relayout();
      // Over the slideshow, full screen already, or out of it as the slideshow was.
      if (!over && document.fullscreenElement !== root)
        root.requestFullscreen({ navigationUI: 'hide' }).then(keepEscape, () => {});
      else keepEscape();
      showSlideNumber();
      // Slides changes the address without a word, and draws the slide and its thumbnail.
      for (const drawing of [slides.editorSlides, slides.slideStrip[0]])
        watchSlide.observe(document.querySelector(drawing) ?? document.body, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ['style', 'class'],
        });
      document.body.append(bar);
      showBar(false);
      rest();
    }

    function leave() {
      if (!on) return;
      if (over) return backToSlideshow();
      on = false;
      stepAside();
      watchSlide.disconnect();
      delete root.dataset[ON];
      restoreZoom();
      relayout();
      if (document.fullscreenElement === root) {
        leaving = true;
        globalThis.slidesCompanion.leaveFullScreen().catch(() => (leaving = false));
      }
      focusSlides();
    }

    // What's ours over the slide goes, while Slides' slideshow is over it, and when it's left.
    function stepAside() {
      putAway();
      navigator.keyboard?.unlock();
    }
    function putAway() {
      closeMenu();
      bar.remove();
      clearTimeout(idleTimer);
      delete root.dataset[TOP];
      delete root.dataset[IDLE];
    }

    document.addEventListener('fullscreenchange', () => {
      const shown = document.fullscreenElement;
      if (!shown) stacked = false;
      if (!on) {
        // The browser lays the window out at its new size before it says full screen has ended,
        // and Slides went by what was still hidden then.
        if (leaving && !shown) relayout();
        leaving = false;
        return;
      }
      if (shown === root) {
        // Back from Slides' slideshow, as below, or from floating notes (notes.js).
        if (!returning) comeBack();
        keepEscape();
        relayout();
      } else if (shown) {
        // Slides' slideshow, started from here (Slideshow, ⌘+Enter), shows over this, full screen
        // in its turn; when it ends, the browser goes back to this. Over it, Slides took it back to
        // full screen itself, from one of its other ways to start a slideshow: it's back.
        if (over) showSlideshow();
        else stepAside();
      } else if (root.hasAttribute(WINDOWED)) {
        // Opening floating notes took the browser out of full screen (notes.js keeps it on).
        relayout();
      } else leave();
    });

    // What's ours over the slide, back after Slides' slideshow or floating notes.
    function comeBack() {
      if (bar.isConnected) return;
      document.body.append(bar);
      showBar(false);
      rest();
      focusSlides();
    }

    // ----- Over Slides' slideshow -----

    // A slideshow started from the editor asks for its slide in Present and edit (fromSlideshow,
    // below). The slideshow goes on underneath, out of sight. Chrome puts out of reach (inert)
    // whatever isn't in the element that's full screen, the editor under the slideshow too: so
    // <html> goes full screen in its turn, over the slideshow's container, which is full screen
    // again once this leaves it (exitFullscreen). Asking for full screen needs the press or click
    // that asked for this, in the slideshow's frame, which counts for the editor's page too.
    const slideshow = () => globalThis.slidesCompanion.slideshowFrame?.() ?? null;
    // While <html> is full screen over the slideshow's container.
    let stacked = false;
    document.addEventListener(FROM_SLIDESHOW_EVENT, () => {
      if (over || !document.querySelector(slides.slideshowContainer) || !slideshow()) return;
      if (!slides.canEdit()) return;
      const shown = document.fullscreenElement;
      if (!shown || shown === root) return showOver();
      root.requestFullscreen({ navigationUI: 'hide' }).then(
        () => {
          stacked = true;
          showOver();
        },
        () => {},
      );
    });

    function showOver() {
      const player = slideshow();
      if (over || !player) return;
      over = true;
      root.dataset[OVER] = '';
      // On the slideshow's slide: the editor follows it during a slideshow, a moment behind.
      const shown = slides.slideId(player.contentDocument);
      if (shown && shown !== slides.editorSlideId()) location.hash = `slide=id.${shown}`;
      followed = shown;
      shownOver = new Set();
      lastShown = null;
      noteSlide();
      // Out of full screen, as the slideshow was (a window opening took the browser out of it,
      // notes.js), the way back to full screen is to this now.
      globalThis.slidesCompanion.restoreFullScreenTo?.(root);
      if (!on) return enter();
      // On already, under a slideshow started from it.
      comeBack();
      keepEscape();
      relayout();
      showSlideNumber();
    }

    // The slides shown over the slideshow, which may have been edited. Live edits (live-edits.js)
    // hears of edits from the slide strip's thumbnails, which Slides doesn't redraw while it's
    // hidden: it checks each as it's left, and all of them on the way back to the slideshow.
    let shownOver = new Set();
    let lastShown = null;
    function noteSlide() {
      const slide = slides.editorSlideId();
      if (!slide || slide === lastShown) return;
      if (lastShown) globalThis.slidesCompanion.liveEdits.hint([lastShown]);
      lastShown = slide;
      shownOver.add(slide);
    }

    // Over it, the slideshow follows the slide shown here, so that presenter view shows that
    // slide's notes, and the slideshow's ready to come back on it. (The other way round, Slides
    // moves the editor to the slide the slideshow shows, as when presenter view moves it.) It's
    // typed as in any slideshow, the slide's number and Enter: a slideshow numbers its slides by
    // their place in the deck, skipped ones too. Only while the slideshow has the deck's slides as
    // they are: with slides added, taken out or moved since it loaded, a number would take it, and
    // the editor with it, to another slide; live edits (live-edits.js) loads it afresh, on this one.
    // Says whether it typed.
    let followed = null;
    async function follow({ again = false } = {}) {
      const doc = slideshow()?.contentDocument;
      const target = slides.editorSlideId();
      if (!over || !doc || !target || slides.slideId(doc) === target) return false;
      if (target === followed && !again) return false;
      followed = target;
      const place = placeShown();
      if (place < 0 || !(await globalThis.slidesCompanion.liveEdits.sameSlides())) return false;
      // Moved on meanwhile, here or there.
      if (slides.editorSlideId() !== target || slides.slideId(doc) === target) return false;
      for (const key of [...String(place + 1), 'Enter']) typeKey(doc, key);
      return true;
    }

    // A key in the slideshow, as Slides reads it there.
    function typeKey(doc, key) {
      const code = key === 'Enter' ? 13 : key.charCodeAt(0);
      const target = doc.activeElement ?? doc.body;
      for (const type of ['keydown', 'keypress', 'keyup'])
        target.dispatchEvent(
          new KeyboardEvent(type, {
            key,
            keyCode: code,
            which: code,
            charCode: type === 'keypress' ? code : 0,
            bubbles: true,
            cancelable: true,
          }),
        );
    }

    // Until the slideshow shows the slide shown here (or a second's gone by), its transition and
    // the animations that start with the slide played out: they'd play as it comes back.
    async function landed() {
      const until = performance.now() + 1000;
      let doc = slideshow()?.contentDocument;
      while (doc && slides.slideId(doc) !== slides.editorSlideId() && performance.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        doc = slideshow()?.contentDocument;
      }
      for (const animation of doc?.getAnimations() ?? []) {
        try {
          if (
            animation.playState === 'running' &&
            Number.isFinite(animation.effect?.getComputedTiming().endTime)
          )
            animation.finish();
        } catch {}
      }
    }

    // Back to the slideshow, once it's on the slide shown here and shows it as it is now (live
    // edits loads it afresh if the deck was edited), or after a few seconds come what may. Until
    // then this stays as it is, with nothing of ours over it, as the slideshow would show the
    // slide; the keys wait, so that Esc pressed again doesn't end the slideshow as it comes back.
    const CATCH_UP_MS = 8000;
    async function backToSlideshow() {
      if (!over || returning) return;
      returning = true;
      root.dataset[RETURNING] = '';
      putAway();
      const ready = async () => {
        if (await follow({ again: true })) await landed();
        await globalThis.slidesCompanion.liveEdits.catchUp([...shownOver]);
      };
      await Promise.race([ready(), new Promise((resolve) => setTimeout(resolve, CATCH_UP_MS))]);
      showSlideshow();
    }

    // The slideshow back over this, as it was, and this gone, out of sight under it. The editor's
    // zoom comes back once the slideshow ends (or this starts again from the editor).
    let backTimer = 0;
    const BACK_MS = 1000;
    function showSlideshow() {
      if (!over) return;
      over = false;
      returning = false;
      const wasStacked = stacked;
      stacked = false;
      delete root.dataset[RETURNING];
      delete root.dataset[OVER];
      on = false;
      putAway();
      watchSlide.disconnect();
      delete root.dataset[ON];
      const container = document.querySelector(slides.slideshowContainer);
      if (document.fullscreenElement === root) {
        // Full screen under this, or, should the browser have left full screen meanwhile (floating
        // notes, notes.js), out of it, with the ways back to full screen; Slides isn't told, as it
        // ends a slideshow that leaves full screen.
        const keep =
          wasStacked && container?.matches(':fullscreen')
            ? () => {}
            : globalThis.slidesCompanion.keepSlideshowThroughOpening(container);
        globalThis.slidesCompanion.leaveFullScreen().then(
          () => keep(true),
          () => keep(false),
        );
      } else if (container) globalThis.slidesCompanion.restoreFullScreenTo?.(container);
      // The Esc that brought it back, held, or pressed again at once, would end the slideshow: for
      // a moment it's kept from Slides (fromSlideshow, below), and from the browser, which would
      // leave full screen (the keyboard stays locked).
      root.dataset[BACK] = '';
      clearTimeout(backTimer);
      backTimer = setTimeout(() => {
        delete root.dataset[BACK];
        if (!on) navigator.keyboard?.unlock();
      }, BACK_MS);
      relayout();
      slideshow()?.focus();
      // Should the slideshow have come back another way (Slides' own), its edits still show.
      globalThis.slidesCompanion.liveEdits.catchUp([...shownOver]);
    }

    document.addEventListener(SLIDESHOW_ENDED_EVENT, () =>
      setTimeout(() => {
        if (over) {
          // Ended from presenter view, under this: this was standing in for it, and ends with it.
          // (Full screen, it would anyway: Slides takes the page out of full screen.)
          over = false;
          returning = false;
          delete root.dataset[RETURNING];
          delete root.dataset[OVER];
          leave();
        } else if (!on) restoreZoom();
      }),
    );

    // Over it, Slides' Slideshow button and ⌘+Enter go back to it, on the slide shown. (Its other
    // ways to start a slideshow take the slideshow back to full screen themselves: see
    // fullscreenchange, above.)
    for (const type of ['mousedown', 'mouseup', 'click'])
      window.addEventListener(
        type,
        (event) => {
          if (!over || !event.target.closest?.(slides.startSlideshowButton)) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          if (type === 'click') leave();
        },
        true,
      );
    const isPresentKey = (event) =>
      event.key === 'Enter' &&
      !event.altKey &&
      !event.shiftKey &&
      (MAC ? event.metaKey : event.ctrlKey);

    // ----- Starting it: the menu under Slideshow's arrow, and its keys -----

    const item = document.createElement('div');
    item.className = `goog-menuitem apps-menuitem ${ITEM_CLASS}`;
    item.setAttribute('role', 'menuitem');
    item.innerHTML =
      '<div class="goog-menuitem-content">' +
      '<div class="docs-icon goog-inline-block goog-menuitem-icon" aria-hidden="true">' +
      '<div class="docs-icon-img-container docs-icon-img docs-icon-edit-18x18"></div></div>' +
      `<span class="goog-menuitem-label">${html('presentEditMenuItem')}</span>` +
      '<span class="goog-menuitem-accel"></span></div>';
    const choose = () => {
      closeSlidesMenu();
      enter();
    };
    item.addEventListener('click', (event) => {
      event.stopPropagation();
      item.classList.remove('goog-menuitem-highlight');
      choose();
    });
    globalThis.slidesCompanion.menuItem(item, choose);
    // A press moves the focus, and Slides closes this menu once its button loses it: as Slides' own
    // items do, ours keeps the focus, and acts when it's let go.
    item.addEventListener('mousedown', (event) => event.preventDefault());

    // Escape (pressed and let go) closes Slides' menu, as after its own items.
    function closeSlidesMenu() {
      const focused = document.activeElement;
      for (const type of ['keydown', 'keyup'])
        focused?.dispatchEvent(
          new KeyboardEvent(type, {
            key: 'Escape',
            code: 'Escape',
            keyCode: 27,
            which: 27,
            bubbles: true,
          }),
        );
    }

    item.querySelector('.goog-menuitem-accel').textContent = keys();
    item.querySelector('.goog-menuitem-accel').setAttribute('aria-label', keys());

    // After "Start from beginning", for an editor of the deck: one who can only view can't edit it.
    function placeItem(menu) {
      const anchor = slides.fromBeginningItem(menu) ?? menu.querySelector('.goog-menuitem');
      if (!anchor) return;
      if (anchor.nextElementSibling !== item) anchor.after(item);
      globalThis.slidesCompanion.hideMenuItem(item, !slides.canEdit());
    }
    // Slides builds the menu when it first opens, and may rebuild its items.
    new MutationObserver((_, finding) => {
      const menu = document.querySelector(slides.presentMenu);
      if (!menu) return;
      finding.disconnect();
      placeItem(menu);
      new MutationObserver(() => placeItem(menu)).observe(menu, {
        childList: true,
        attributes: true,
        attributeFilter: ['style'],
      });
    }).observe(document.body, { childList: true, subtree: true });

    const isNotesKey = (event) =>
      event.key?.toLowerCase() === 's' &&
      event.shiftKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey;

    // Something of Slides' open, or chosen on the slide, which Esc goes to first.
    function slidesTakesEscape() {
      if (globalThis.slidesCompanion.stage?.isOpen()) return true;
      return slides.somethingChosen() || slides.popupOpen();
    }

    function onKeydown(event) {
      if (!event.isTrusted || event.isComposing) return;
      if (returning || isShortcut(event) || (over && isPresentKey(event))) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!event.repeat && !returning) (on ? leave : enter)();
        return;
      }
      if (!on) return;
      if (menu && onMenuKey(event)) return;
      // Typing into one of Slides' fields (the title, the font size), not the slide.
      const inField =
        event.target instanceof Element &&
        event.target.ownerDocument === document &&
        globalThis.slidesCompanion.isTyping(event);
      if (event.key === 'Escape' && !inField && !slidesTakesEscape()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        leave();
        return;
      }
      // Floating notes, as during a slideshow, with nothing chosen (it'd type a capital S).
      if (
        isNotesKey(event) &&
        !inField &&
        !event.repeat &&
        notesAvailable() &&
        !slidesTakesEscape()
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleNotes();
      }
      // A key on the bar's buttons goes on to the slide, as the clicker's.
      if (bar.contains(document.activeElement) && ['PageDown', 'PageUp'].includes(event.key)) {
        event.preventDefault();
        send(event.key);
      }
    }
    // The editor's keys go to its text input, in a frame of its own.
    window.addEventListener('keydown', onKeydown, true);
    function listenToTextInput() {
      const frame = document.querySelector(slides.textInput);
      if (!frame?.contentWindow) return false;
      frame.contentWindow.addEventListener('keydown', onKeydown, true);
      return true;
    }
    if (!listenToTextInput()) {
      const waiting = new MutationObserver(() => {
        if (listenToTextInput()) waiting.disconnect();
      });
      waiting.observe(document.body, { childList: true, subtree: true });
    }

    // ----- Floating notes -----

    const notesAvailable = () => 'documentPictureInPicture' in window;
    const toggleNotes = () => document.dispatchEvent(new CustomEvent(TOGGLE_NOTES_EVENT));

    // ----- The bar -----

    const { forward: forwardKey, back: backKey } = globalThis.slidesCompanion.arrows();
    const bar = document.createElement('div');
    bar.className = 'slides-companion-present-bar';
    bar.dir = globalThis.slidesCompanion.rightToLeft() ? 'rtl' : 'ltr';
    bar.innerHTML = `
      <div class="slides-companion-present-button" role="button" tabindex="0" data-go="back"
        title="${html('spotlightPreviousTip', backKey)}"
        aria-label="${html('spotlightPreviousTip', backKey)}">${icon('back')}</div>
      <div class="slides-companion-present-page" role="button" tabindex="0" aria-haspopup="menu"
        aria-expanded="false" title="${html('presentEditPicker')}"><span></span></div>
      <div class="slides-companion-present-button" role="button" tabindex="0" data-go="forward"
        title="${html('spotlightNextTip', forwardKey)}"
        aria-label="${html('spotlightNextTip', forwardKey)}">${icon('forward')}</div>
      <div class="slides-companion-present-button" role="button" tabindex="0" aria-haspopup="menu"
        aria-expanded="false" data-more title="${html('presentEditOptions')}"
        aria-label="${html('presentEditOptions')}">${icon('more')}</div>`;
    const pageButton = bar.querySelector('.slides-companion-present-page');
    const moreButton = bar.querySelector('[data-more]');

    // Slides outlines the shape under the pointer, which it finds from the pointer's position, on
    // moves anywhere in the page: over the bar or a menu over a shape, it would outline the shape
    // as if about to choose it. So the moves stop there (the mode's own listener, below, takes
    // them first, on their way down); and coming on from a shape, a move far off the slide, sent
    // only to Slides' listener, takes the shape's outline away.
    function keepPointerFromSlides(element) {
      for (const type of ['mousemove', 'pointermove'])
        element.addEventListener(type, (event) => event.stopPropagation());
      element.addEventListener('mouseenter', () =>
        document
          .querySelector(slides.slideArea)
          ?.dispatchEvent(new MouseEvent('mousemove', { clientX: -1e4, clientY: -1e4 })),
      );
    }
    keepPointerFromSlides(bar);

    // Pressed with the pointer, the keys go back to the slide after, for the clicker; from the
    // keyboard, they stay on the bar.
    function press(button, action) {
      let byPointer = false;
      button.addEventListener('mousedown', (event) => {
        event.stopPropagation();
        if (event.button !== 0) return;
        byPointer = true;
        event.preventDefault();
      });
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        action({ byPointer });
        byPointer = false;
      });
      button.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        action({ byPointer: false });
      });
    }
    for (const button of bar.querySelectorAll('[data-go]'))
      press(button, ({ byPointer }) => {
        closeMenu();
        send(button.dataset.go === 'forward' ? 'PageDown' : 'PageUp');
        if (byPointer) focusSlides();
      });
    press(pageButton, ({ byPointer }) => toggleMenu(pageButton, slideItems, byPointer));
    press(moreButton, ({ byPointer }) => toggleMenu(moreButton, optionItems, byPointer));

    function showBar(shown) {
      bar.toggleAttribute('data-hidden', !shown);
    }

    // The slide shown's place in the deck, from 0, from its thumbnail, which the strip draws.
    function placeShown() {
      const shown = slides.editorSlideId();
      for (const [place, page] of slides.drawnSlides()) if (page === shown) return place;
      return -1;
    }

    // Slides goes to a slide by its page id, in the address: the strip, scrolled to one it hasn't
    // drawn, draws it, and says its page id.
    function goToSlide(place) {
      const go = () => {
        const page = slides.drawnSlides().get(place);
        if (page) location.hash = `slide=id.${page}`;
        return Boolean(page);
      };
      if (go()) return;
      const scroller = document.querySelector(slides.stripScroller);
      const layout = slides.stripLayout();
      if (!scroller || !layout) return;
      scroller.scrollTop = layout.top(place) - (scroller.clientHeight - layout.step) / 2;
      const waiting = new MutationObserver(() => go() && stop());
      const giveUp = setTimeout(() => stop(), 3000);
      const stop = () => {
        waiting.disconnect();
        clearTimeout(giveUp);
      };
      waiting.observe(document.querySelector(slides.slideStrip[0]), {
        childList: true,
        subtree: true,
      });
    }

    // The slide's number, in the deck's order.
    function showSlideNumber() {
      const at = placeShown();
      const number = at < 0 ? '' : String(at + 1);
      const caption = pageButton.firstElementChild;
      if (caption.textContent !== number) caption.textContent = number;
      if (menu?.button === pageButton) highlightShown();
    }
    let numberFrame = 0;
    const watchSlide = new MutationObserver(() => {
      cancelAnimationFrame(numberFrame);
      numberFrame = requestAnimationFrame(() => {
        showSlideNumber();
        if (!over || returning) return;
        noteSlide();
        follow();
      });
    });

    // ----- The bar's menus -----

    // The menu open, as { element, button, items, byPointer }.
    let menu = null;

    function slideItems() {
      const shown = placeShown();
      const count = slides.stripLayout()?.count ?? 0;
      return Array.from({ length: count }, (_, place) => ({
        label: text('presentEditSlide', place + 1),
        checked: place === shown,
        choose: () => goToSlide(place),
      }));
    }

    function optionItems() {
      const notesOpen = root.hasAttribute(NOTES_OPEN);
      return [
        notesAvailable() && {
          icon: 'notes',
          label: text(notesOpen ? 'closeFloatingNotes' : 'openFloatingNotes'),
          accel: `${text('keyShift')}+S`,
          choose: toggleNotes,
        },
        !document.fullscreenElement && {
          icon: 'fullScreen',
          label: text('presentEditFullScreen'),
          choose: () => root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}),
        },
        { separator: true },
        {
          icon: over ? 'slideshow' : 'close',
          label: text(over ? 'presentEditBackToSlideshow' : 'presentEditStop'),
          accel: text('keyEsc'),
          choose: () => leave(),
        },
      ].filter(Boolean);
    }

    // An item's icon, or the tick by the slide shown.
    function markIcon(name) {
      const mark = document.createElement('span');
      mark.className = 'slides-companion-present-icon';
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = icon(name);
      return mark;
    }

    function toggleMenu(button, items, byPointer) {
      const same = menu?.button === button;
      closeMenu();
      if (!same) openMenu(button, items(), byPointer);
    }

    function openMenu(button, list, byPointer) {
      const element = document.createElement('div');
      element.className = 'slides-companion-present-menu';
      element.setAttribute('role', 'menu');
      element.dir = bar.dir;
      const items = [];
      for (const entry of list) {
        if (entry.separator) {
          const line = document.createElement('div');
          line.className = 'slides-companion-present-separator';
          line.setAttribute('role', 'separator');
          element.append(line);
          continue;
        }
        const row = document.createElement('div');
        row.className = 'slides-companion-present-menuitem';
        row.id = `slides-companion-present-menuitem-${items.length}`;
        row.setAttribute('role', 'checked' in entry ? 'menuitemradio' : 'menuitem');
        if ('checked' in entry) row.setAttribute('aria-checked', String(entry.checked));
        const mark = entry.checked ? 'check' : entry.icon;
        const words = document.createElement('span');
        words.className = 'slides-companion-present-content';
        words.innerHTML = '<span class="slides-companion-present-label"></span>';
        if (entry.accel)
          words.insertAdjacentHTML(
            'beforeend',
            '<span class="slides-companion-present-accel"></span>',
          );
        row.append(words);
        if (mark) row.prepend(markIcon(mark));
        row.querySelector('.slides-companion-present-label').textContent = entry.label;
        if (entry.accel)
          row.querySelector('.slides-companion-present-accel').textContent = entry.accel;
        row.addEventListener('mouseenter', () => highlight(row));
        row.addEventListener('mousedown', (event) => {
          event.stopPropagation();
          event.preventDefault();
        });
        row.addEventListener('click', (event) => {
          event.stopPropagation();
          pick(row);
        });
        items.push({ row, entry });
        element.append(row);
      }
      keepPointerFromSlides(element);
      document.body.append(element);
      menu = { element, button, items, byPointer };
      button.setAttribute('aria-expanded', 'true');
      if (!byPointer) button.focus();
      // Opened up from the bar, 2px above it, its edge in line with the button's.
      const from = button.getBoundingClientRect();
      const barTop = bar.getBoundingClientRect().top;
      element.style.bottom = `${innerHeight - barTop + 2}px`;
      if (bar.dir === 'rtl') element.style.right = `${innerWidth - from.right}px`;
      else element.style.left = `${from.left}px`;
      // The slide shown is highlighted and in view, as in Slides' slide picker.
      const checked = items.find(({ entry }) => entry.checked);
      if (checked) {
        highlight(checked.row);
        checked.row.scrollIntoView({ block: 'nearest' });
      } else if (!byPointer) highlight(items[0]?.row);
    }

    function highlightShown() {
      // The slide changed under the slide picker (a clicker): it follows.
      const index = placeShown();
      menu.items.forEach(({ row, entry }, at) => {
        entry.checked = at === index;
        row.setAttribute('aria-checked', String(entry.checked));
        const mark = row.querySelector('.slides-companion-present-icon');
        if (entry.checked && !mark) row.prepend(markIcon('check'));
        if (!entry.checked) mark?.remove();
      });
    }

    function highlight(row) {
      if (!menu || !row) return;
      for (const { row: other } of menu.items)
        other.toggleAttribute('data-highlighted', other === row);
      menu.button.setAttribute('aria-activedescendant', row.id);
    }

    function pick(row) {
      const chosen = menu?.items.find((entry) => entry.row === row);
      if (!chosen) return;
      const { byPointer } = menu;
      closeMenu();
      chosen.entry.choose();
      if (on && byPointer) focusSlides();
    }

    function closeMenu() {
      if (!menu) return;
      menu.element.remove();
      menu.button.setAttribute('aria-expanded', 'false');
      menu.button.removeAttribute('aria-activedescendant');
      menu = null;
    }

    // While a menu is open, its keys, as in Slides' menus: the arrows (and Home and End) go from item
    // to item, round from the end, Enter or Space chooses, and Esc or Tab closes it.
    function onMenuKey(event) {
      const rows = menu.items.map(({ row }) => row);
      const at = rows.findIndex((row) => row.hasAttribute('data-highlighted'));
      const move = {
        ArrowDown: (at + 1) % rows.length,
        ArrowUp: at <= 0 ? rows.length - 1 : at - 1,
        Home: 0,
        End: rows.length - 1,
      }[event.key];
      if (move !== undefined) {
        highlight(rows[move]);
        rows[move].scrollIntoView({ block: 'nearest' });
      } else if ((event.key === 'Enter' || event.key === ' ') && at >= 0) pick(rows[at]);
      else if (event.key === 'Escape') {
        const { button, byPointer } = menu;
        closeMenu();
        if (byPointer) focusSlides();
        else button.focus();
      } else if (event.key === 'Tab') {
        closeMenu();
        return false;
      } else return false;
      event.preventDefault();
      event.stopImmediatePropagation();
      return true;
    }

    // A press anywhere else closes it.
    document.addEventListener(
      'mousedown',
      (event) => {
        if (!menu || menu.element.contains(event.target) || menu.button.contains(event.target))
          return;
        closeMenu();
      },
      true,
    );
    window.addEventListener('blur', () => {
      // Its keys would go nowhere.
      if (menu?.byPointer) closeMenu();
    });

    // ----- The pointer: the bar, the menus and toolbar at the top, and hiding at rest -----

    function chromeBusy() {
      const chrome = document.querySelector(slides.editorChrome);
      if (!chrome) return false;
      // A field of theirs being typed in (the title, the font size), or one of their menus open.
      if (chrome.contains(document.activeElement) && document.activeElement !== document.body)
        return true;
      return Boolean(chrome.querySelector('[aria-expanded="true"]')) || slides.popupOpen();
    }

    function showChrome(shown) {
      if (shown === TOP in root.dataset) return;
      if (shown) root.dataset[TOP] = '';
      else delete root.dataset[TOP];
    }

    function rest() {
      clearTimeout(idleTimer);
      delete root.dataset[IDLE];
      idleTimer = setTimeout(() => {
        if (on && !menu && !(TOP in root.dataset) && bar.hasAttribute('data-hidden'))
          root.dataset[IDLE] = '';
      }, IDLE_MS);
    }

    document.addEventListener(
      'mousemove',
      (event) => {
        // Not the move that takes a shape's outline away.
        if (!on || !event.isTrusted) return;
        rest();
        const { clientX: x, clientY: y } = event;
        const across =
          bar.dir === 'rtl'
            ? x > innerWidth * (1 - BAR_ZONE.across)
            : x < innerWidth * BAR_ZONE.across;
        showBar(
          Boolean(menu) ||
            (across && y > innerHeight * BAR_ZONE.from) ||
            bar.contains(document.activeElement),
        );
        if (y <= TOP_EDGE) showChrome(true);
        else if (TOP in root.dataset) {
          const bottom =
            document.querySelector(slides.editorChrome)?.getBoundingClientRect().bottom ?? 0;
          if (y > bottom + TOP_MARGIN && !chromeBusy()) showChrome(false);
        }
      },
      true,
    );
    // Leaving a field or menu of theirs with the pointer already away: they go up.
    document.addEventListener(
      'focusin',
      () =>
        on &&
        TOP in root.dataset &&
        !document.querySelector(`${slides.editorChrome}:hover`) &&
        !chromeBusy() &&
        showChrome(false),
    );
    bar.addEventListener('focusin', () => showBar(true));
    bar.addEventListener('focusout', (event) => {
      if (!menu && !bar.contains(event.relatedTarget) && !bar.matches(':hover')) showBar(false);
    });
  }

  // ----- In the slideshow -----

  // A slideshow started from the editor, of a deck the presenter can edit, switches to Present and
  // edit on its slide: from its ⋮ menu, before "Exit slideshow", or with the same keys as in the
  // editor. The editor does it (presentAndEdit, above), asked through an event on its page.
  function fromSlideshow() {
    let editor = null;
    try {
      if (window.top !== window && window.top.document.querySelector(slides.editorSlides))
        editor = window.top.document;
    } catch {}
    if (!editor) return;
    // Only the player on screen: live edits loads others out of sight (live-edits.js).
    const here = () =>
      slides.canEdit(editor) &&
      (window.frameElement?.dataset.slidesCompanionPlayer ?? 'shown') === 'shown';
    // For Slides' Keyboard shortcuts dialog (shortcuts.js).
    globalThis.slidesCompanion.presentEditHere = here;
    const ask = () => editor.dispatchEvent(new CustomEvent(FROM_SLIDESHOW_EVENT));

    // Registered at document_start, ahead of Slides. Esc, just after coming back from Present and
    // edit, is the one that came back, held or pressed twice: Slides would end the slideshow.
    const justBack = () => 'slidesCompanionPresentEditBack' in editor.documentElement.dataset;
    for (const type of ['keydown', 'keyup'])
      window.addEventListener(
        type,
        (event) => {
          if (!event.isTrusted) return;
          const asked = type === 'keydown' && isShortcut(event) && here();
          if (!asked && !(event.key === 'Escape' && justBack())) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          if (asked && !event.repeat) ask();
        },
        true,
      );

    const item = document.createElement('div');
    item.className = 'goog-menuitem apps-menuitem slides-companion-present-edit-menuitem';
    item.setAttribute('role', 'menuitem');
    // Slides' items have no spaces between their parts, which would make the row taller. The
    // pencil is the slideshow's own, from the sprite its menu's icons come from.
    item.innerHTML =
      '<div class="goog-menuitem-content">' +
      '<div class="docs-icon goog-inline-block goog-menuitem-icon" aria-hidden="true">' +
      '<div class="docs-icon-img-container docs-icon-img docs-icon-edit-24"></div></div>' +
      '<span class="goog-menuitem-label"></span><span class="goog-menuitem-accel"></span></div>';
    const choose = () => {
      globalThis.slidesCompanion.closeSlideshowMenu?.();
      ask();
    };
    item.addEventListener('click', (event) => {
      event.stopPropagation();
      item.classList.remove('goog-menuitem-highlight');
      choose();
    });
    globalThis.slidesCompanion.menuItem(item, choose);

    // Slides builds the menu once the slideshow has loaded, may move its items, and shows the menu
    // (its style) as it opens: a copy of the player that has taken over offers it from then on.
    function place() {
      const exit = slides.exitSlideshowItem();
      if (!exit) return null;
      if (exit.previousElementSibling !== item) exit.before(item);
      item.querySelector('.goog-menuitem-label').textContent = text('presentEditMenuItem');
      const accel = item.querySelector('.goog-menuitem-accel');
      accel.textContent = keys();
      accel.setAttribute('aria-label', keys());
      globalThis.slidesCompanion.hideMenuItem(item, !here());
      return exit;
    }
    new MutationObserver((_, finding) => {
      const exit = place();
      if (!exit) return;
      finding.disconnect();
      // One node observed twice keeps only the second options: the list, if it's the menu, once.
      const placing = new MutationObserver(place);
      const list = exit.parentElement;
      const menu = exit.closest('[role="menu"]') ?? list;
      const shows = { attributes: true, attributeFilter: ['style'] };
      placing.observe(list, { childList: true, ...(menu === list ? shows : {}) });
      if (menu !== list) placing.observe(menu, shows);
    }).observe(document, { subtree: true, childList: true });
  }
}
