// What the extension knows about how Slides builds its page, in one place: when Slides changes,
// this is what to check. Loaded after content.js, in the editor and in the slideshow's frames.
// (live-edits-main.js runs in the page's own world, where this can't reach: it reads presenter
// view's timer as countdown.js does.)
{
  const SLIDE_LABEL = '.punch-viewer-svgpage-a11yelement';
  const CURSOR_COVER = '.punch-viewer-cursor-hiding-component';
  const slides = {
    // A slideshow's own page: in its frame in the editor, or in a tab of its own.
    inSlideshow: /\/(local)?present$/.test(location.pathname),
    // How a slideshow labels the slide it shows, in the deck's language ("Slide 3 of 9").
    slideLabel: (doc = document) => doc?.querySelector(SLIDE_LABEL)?.getAttribute('aria-label'),
    // The slide a slideshow shows, by its page id, which stays the same when slides are moved.
    slideId: (doc = document) =>
      doc?.querySelector('.punch-viewer-svgpage-svgcontainer > svg > g[id]')?.id,
    // What a press or click on the slideshow is on. Once the pointer has rested a few seconds, the
    // slideshow hides it under a cover over the whole slide (.punch-viewer-cursor-hiding-component,
    // cursor: none) until it moves again, so a click without moving first lands on the cover: what
    // it meant is underneath.
    pointedAt: (event) =>
      event.target instanceof Element && event.target.matches(CURSOR_COVER)
        ? (event.target.ownerDocument
            .elementsFromPoint(event.clientX, event.clientY)
            .find((element) => element !== event.target) ?? null)
        : event.target,
    // With the pen on, dragging on the slide draws.
    penOn: (doc = document) =>
      Boolean(doc.querySelector('.sketchyViewerContent.disable-pointer-events')),
    // The pen's ink: the strokes group in the first of the layers Slides draws over the slide, at
    // the pointer's place on the screen (the second is the laser's).
    inkLayer: () => document.querySelector('.punch-slide-markup-surface > g'),
    // The menu item that opens presenter view, if `target` is in it: in the editor, Start
    // slideshow ▾ › Presenter view; in a slideshow, ⋮ › Open speaker notes, which has this icon.
    presenterViewItem: (target) => {
      const item = target instanceof Element ? target.closest('.goog-menuitem') : null;
      if (!item || item.classList.contains('goog-menuitem-disabled')) return null;
      return item.matches('.punch-qanda-presenter-view-menu-item-content') ||
        (item.closest('.punch-viewer-navbar-menu') && item.querySelector('.docs-icon-notes'))
        ? item
        : null;
    },
    // The editor's Slideshow button, which starts the slideshow from the selected slide, as
    // presenter view does.
    startSlideshowButton: '#punch-start-presentation-left',
    // Whether the presenter can edit the deck in the editor `doc`: Slides only builds the Text box
    // button and the Arrange menu for an editor (one who can only view sees "View only" instead),
    // and keeps them in the page while the menus or toolbar are hidden.
    canEdit: (doc = document) =>
      Boolean(doc.querySelector('#textboxButton, #sketchy-arrange-menu')),
    // Sent on the slideshow's document when its slide changes.
    SLIDE_CHANGED: 'slides-companion-slide-changed',
    // The slideshow's ⋮ menu's "Exit slideshow", by its icon.
    exitSlideshowItem: (doc = document) =>
      doc.querySelector('.punch-viewer-navbar-menu .docs-icon-close')?.closest('.goog-menuitem') ??
      null,
    // In the editor, what holds a slideshow started from it, with its player inside: full screen, or
    // over the window (.punch-full-window-overlay) once it has left full screen.
    slideshowContainer: '.punch-full-screen-element',
    // The editor during a slideshow, under which Slides' stylesheet hides the slide the editor shows
    // (and the slide strip's thumbnails), which it goes on updating.
    editorPresenting: '#docs-editor.punch-fullscreen-present',

    // ----- The editor around the slide (Present and edit, present-edit.js) -----
    // The menu under the Slideshow button's arrow, and its "Start from beginning", by its icon.
    presentMenu: '.punch-present-menu',
    fromBeginningItem: (menu) =>
      menu.querySelector('.docs-icon-filter-1-18x18')?.closest('.goog-menuitem') ?? null,
    // The editor's title, menus and toolbar, at the top.
    editorChrome: '#docs-chrome',
    // The rest of the editor around the slide: the slide strip's buttons, the speaker notes and
    // their dragger, and the side panels on the right (Keep, Calendar…; Templates, Media…).
    editorSides: [
      '#filmstrip-controls',
      '#speakernotes-container',
      '.docs-companion-app-switcher-container',
      '#content-library-rail-server-rendered-refreshed',
    ],
    // The slide strip, down to what scrolls it. Slides lays the slide out in the room the strip's
    // width leaves, and draws a thumbnail only once the strip has scrolled to it (around the slide
    // shown): so hidden, the strip is kept as tall as it is, with no width, to go on drawing.
    slideStrip: ['.filmstrip', '#filmstrip', '.punch-filmstrip-scroll'],
    // What the slide sits in, painted Slides' grey: down to the frame it's drawn in, which has a
    // border. Slides sets the width of #docs-editor itself, less the side panel's.
    editorBackdrop: [
      '#docs-editor-container',
      '#docs-editor',
      '#two-panel-layout',
      '#slides-view',
      '#workspace-container',
      '#workspace',
    ],
    editorWidth: '#docs-editor',
    slideFrame: '#canvas',
    // What takes the pointer's moves over the slide, from which Slides outlines the shape under
    // the pointer (by the pointer's position).
    slideArea: '#workspace',
    // Slides' hidden text input, which takes the editor's keys.
    textInput: 'iframe.docs-texteventtarget-iframe',
    // Where the editor draws the slide it shows, each slide in an <svg> of its own.
    editorSlides: '#pages',
    // An empty placeholder on a slide in the editor: outlined faintly, as no other shape is, with a
    // prompt for its text ("Click to add title"), both of which the slideshow leaves out. Chosen,
    // its outline turns blue, and typed in, the prompt goes.
    emptyPlaceholderOutline: '#pages path[stroke-opacity="0.24"]',
    emptyPlaceholderPrompt: '#pages g:has(> g > path[stroke-opacity="0.24"]) .sketchy-text-content',
    // The slide the editor shows, by its page id, which Slides keeps in the address
    // ("#slide=id.<page>"). (It keeps the slides it has shown drawn, hidden.)
    editorSlideId: () => location.hash.match(/slide=id\.([^&]+)/)?.[1] ?? null,
    // The slides the strip has drawn, by their place in the deck (from 0): each thumbnail's
    // background is "filmstrip-slide-<place>-<page>-bg".
    drawnSlides: (doc = document) =>
      new Map(
        [...doc.querySelectorAll('.filmstrip g[id^="filmstrip-slide-"][id$="-bg"]')]
          .map((background) => background.id.match(/^filmstrip-slide-(\d+)-(.+)-bg$/))
          .filter(Boolean)
          .map(([, place, page]) => [Number(place), page]),
      ),
    // How many slides the deck has, and where in the strip one is, from the thumbnails drawn: the
    // strip is as tall as all its thumbnails, each the same distance below the one before
    // (transform="translate(0 113)").
    stripLayout: (doc = document) => {
      const strip = doc.querySelector('.punch-filmstrip-thumbnails');
      const drawn = [...doc.querySelectorAll('.punch-filmstrip-thumbnail')]
        .map((thumbnail) => ({
          place: Number(
            thumbnail
              .querySelector('g[id^="filmstrip-slide-"][id$="-bg"]')
              ?.id.match(/^filmstrip-slide-(\d+)-/)?.[1],
          ),
          top: Number(
            thumbnail.getAttribute('transform')?.match(/translate\([^,\s]+[,\s]+([^)]+)\)/)?.[1],
          ),
        }))
        .filter(({ place, top }) => Number.isFinite(place) && Number.isFinite(top))
        .sort((a, b) => a.place - b.place);
      const height = parseFloat(strip?.getAttribute('height'));
      if (!drawn.length || !Number.isFinite(height)) return null;
      const [first, last] = [drawn[0], drawn.at(-1)];
      // One slide drawn: the deck's only one, as the strip draws all it shows.
      const step =
        last.place > first.place
          ? (last.top - first.top) / (last.place - first.place)
          : height - first.top;
      const top = (place) => first.top + (place - first.place) * step;
      return { count: Math.max(last.place + 1, Math.round((height - top(0)) / step)), top, step };
    },
    stripScroller: '.punch-filmstrip-scroll',
    // The editor's zoom, in its toolbar: a box that takes a zoom typed in Slides' words ("Fit",
    // "200%"), and opens a list of them with Arrow Down, Fit first, an item of which it names
    // (aria-activedescendant).
    zoomBox: '#zoomSelect input',
    // One of Slides' menus or dialogs open (or one of ours), which Esc closes first.
    popupOpen: (doc = document) =>
      [...doc.querySelectorAll('.goog-menu, [role="dialog"], [role="alertdialog"]')].some(
        (element) => element.checkVisibility({ visibilityProperty: true }),
      ),
    // Whether something on the slide is chosen, or typed in: the editor outlines a chosen object
    // in this blue, and its toolbar shows the slide's own buttons (Layout, Theme…) only while
    // nothing is.
    somethingChosen: (doc = document) => {
      if (doc.querySelector(`${slides.editorSlides} path[stroke="#8ab4f8"]`)) return true;
      const slideButton = doc.querySelector('.punch-dynamic-toolbar-menu-button');
      return Boolean(slideButton?.closest('[style*="display: none"]'));
    },
  };
  globalThis.slidesCompanion.slides = slides;

  if (slides.inSlideshow) {
    let shown = null;
    new MutationObserver(() => {
      const label = slides.slideLabel();
      if (!label || label === shown) return;
      shown = label;
      document.dispatchEvent(new Event(slides.SLIDE_CHANGED));
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-label'],
    });
  }
}
