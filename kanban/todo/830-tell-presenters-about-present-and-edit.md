# Tell presenters about Present and edit

**Problem:** Present and edit (card 820) is in the extension and the changelog, but nowhere a presenter would find it before installing: the README's feature list, the store's description and the website don't mention it, and the demo film doesn't show it.

**Evidence of demand:** the extensions that do the same (Full Screen for Google Slides™, 10,000 users; Live Present Slides, 2,000) are found by what their listing says; card 800 did the same for Quick edit.

**Approach:** as card 800 did for Quick edit, including switching to it from a slideshow and back (card 760):
- README.md: a line in the feature list, after Quick edit.
- STORE.md: a section in the description, within the store's 16,000 characters.
- The website: a tile, with a picture of the slide full screen and the bar, in `site/index.html`.
- The demo: a step in `scripts/demo/stills.mjs` that captures it, for the film (After Effects, the maintainer's, like card 810).

**Done when:**
- [ ] README.md, STORE.md and the website describe it from the presenter's side.
- [ ] `npm run demo` captures it.
