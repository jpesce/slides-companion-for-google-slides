# Quick edit in the demo film

**Problem:** the demo film (on the store listing, the README and the website) shows every feature but Quick edit, the one that lets a presenter type on the slide during the slideshow. Someone watching it doesn't learn they can.

**Evidence of demand:** the film is the first thing the store listing plays, and Live edits, the feature closest to it, has its own scene. Typing during the slideshow is what the most-used related extensions offer in their own way (BENCHMARK.md, "Live edits and signage").

**What's there (28 November 2026):** `node scripts/demo/stills.mjs ui quick` captures the slideshow on the "Workshop sign-ups" slide as 128 is chosen with a double-click and 129 typed over it (`quick`, `quick-selected`, `quick-1`, `quick-12`, `quick-129`, `quick-done` in `build/demo/stills/ui/`), and `ui.json` has where the number is (`quick.number`) for the pointer. The website's tile already uses `quick-12`. The film's cut is in After Effects, which only the maintainer has.

**Approach:** a short scene right after Live edits, on the same slide: the pointer comes to the number, the text cursor shows, a double-click chooses it, 129 is typed, Esc. Live edits' scene already ends on 129, so either change its number first (129 to 130) or have Quick edit's scene come first and Live edits pick up from it. Then `npm run demo:finish`, the YouTube upload (STORE.md's Video) and `npm run site:pictures` for the website's copy.

The store's screenshots stay at five, its most (STORE.md's Screenshots): Quick edit isn't among them unless it takes one's place, which this card could decide too.

**Done when:**
- [ ] The film has a Quick edit scene, and the store, the README and the website play the new cut.
