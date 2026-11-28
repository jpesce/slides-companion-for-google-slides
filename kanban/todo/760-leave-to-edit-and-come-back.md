# Leave the slideshow to edit, and come back where you were

**Problem:** typing on the slide (card 260) covers changing text during a slideshow. Any other edit (moving a box, adding an image, a new slide) still means leaving the slideshow with Esc, editing, and starting it again with ⌘/Ctrl+Shift+Enter. On the way, the presenter loses presenter view and its timer, the animation step they were on, and full screen.

**Evidence of demand:** see card 260's evidence: Full Screen for Google Slides™ (10,000 users) and Live Present Slides (2,000) let you edit a deck that looks like it's presenting, and GSlide Presenter (129) switches a tab between the editor and the slideshow.

**What Slides already does (checked 13 November 2026, test Chromium):** <kbd>Esc</kbd> leaves the slideshow onto the slide it was on (slide 4 stays slide 4 in the editor), and <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Enter</kbd> presents from the current slide. Lost on the way: presenter view and its timer, the animation step, full screen.

**Decision so far (user and Claude, 8 November 2026):** a quick round trip from the real slideshow, not the editor dressed as a slideshow (the old "Present & Edit mode", branch `feat/present-and-edit-mode` on Image Spotlight's repo, commit `a39226c`). The look-alike gives up Slides' player (animations, transitions, the clicker, presenter view), hides a dozen parts of the editor that any Slides update can break, and others already do it. Bring it back as a setting only if presenters ask for a whiteboard-style mode. On 13 November the maintainer put the card off to think about later; on 26 November typing on the slide went first.

**Approach:**
- Choose between keeping Slides' two keys and carrying over only what's lost, or a key of our own both ways. If a key of our own, check it isn't one of Slides' own (⌘/Ctrl+Shift+F, the old mode's, turns on compact mode), and list it in Slides' Keyboard shortcuts dialog (shortcuts.js).
- Carry over what's lost: presenter view and its timer, the animation step (Live edits knows how to reach it, see `live-edits.js`), full screen.
- Offer it where Slides offers its own slideshow actions, like the slideshow's ⋮ menu, looking native.
- Give it a page in Settings, with an illustration.

**Done when:**
- [ ] One key (or Slides' own two) goes from the slideshow to the editor on the same slide, and back to the slideshow on that slide and animation step.
- [ ] Presenter view, its timer and full screen are as they were after coming back.
- [ ] A key of our own, if any, doesn't take one of Slides' and shows in the Keyboard shortcuts dialog.
- [ ] It has its own Settings page, in all 33 languages, and its UI passes the side-by-side comparison.
- [ ] Tests cover leaving and coming back, and a CHANGELOG line describes it from the presenter's side.
