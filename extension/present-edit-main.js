// Present and edit's layout, in the page's own world, where Slides measures its window (see
// present-edit.js for the rest). Slides lays the editor out again only when its window changes size,
// as it reads it from the root's clientWidth (goog.dom's viewport size, after each resize event).
// Present and edit hides the editor's menus, slide strip and notes, and going full screen changes
// the window's size, so Slides fills the screen with the slide. But full screen may not change it
// (the window already fills the screen) and the browser may leave full screen before present-edit.js
// hears of it, as the resize comes ahead of fullscreenchange: so when present-edit.js asks, Slides is
// told the window changed, by a pixel, and back, and lays out what's shown now.
{
  const RELAYOUT_EVENT = 'slides-companion-relayout';
  const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth').get;
  document.addEventListener(RELAYOUT_EVENT, () => {
    const root = document.documentElement;
    Object.defineProperty(root, 'clientWidth', {
      configurable: true,
      get() {
        return clientWidth.call(this) - 1;
      },
    });
    try {
      window.dispatchEvent(new Event('resize'));
    } finally {
      delete root.clientWidth;
    }
    window.dispatchEvent(new Event('resize'));
  });
}
