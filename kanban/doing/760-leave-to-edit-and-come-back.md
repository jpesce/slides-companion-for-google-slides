# Leave the slideshow to edit, and come back where you were

**Problem:** typing on the slide (card 260) covers changing text during a slideshow. Any other edit (moving a box, adding an image, a new slide) still means leaving the slideshow with Esc, editing, and starting it again with ⌘/Ctrl+Shift+Enter. On the way, the presenter loses presenter view and its timer, the animation step they were on, and full screen.

**Evidence of demand:** see card 260's evidence: Full Screen for Google Slides™ (10,000 users) and Live Present Slides (2,000) let you edit a deck that looks like it's presenting, and GSlide Presenter (129) switches a tab between the editor and the slideshow. None of them switches from Slides' own slideshow and back with the slideshow kept.

**What Slides already does (checked 13 November 2026, test Chromium):** <kbd>Esc</kbd> leaves the slideshow onto the slide it was on (slide 4 stays slide 4 in the editor), and <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Enter</kbd> presents from the current slide. Lost on the way: presenter view and its timer, the animation step, full screen.

**Decisions:**
- 8 November 2026 (user and Claude): a quick round trip from the real slideshow, not the editor dressed as a slideshow. On 28 November the maintainer brought the look-alike back as a way to present of its own (card 820, Present and edit), and this card became the switch between the two on the same slide: the slideshow goes on underneath, out of sight, and comes back as it was.
- The same keys as Present and edit, ⌘+Option+Enter (Ctrl+Alt+Enter), both ways: Slides gives them nothing to do in the editor or a slideshow. In the slideshow's ⋮ menu, "Present and edit" sits before "Exit slideshow", with the slideshow's own pencil icon; in Present and edit's ⋮ menu, "Back to slideshow" takes the place of "Stop presenting". Esc goes back, as it leaves Present and edit.
- No Settings page, like card 820: an action, with nothing to choose.
- Only for a slideshow started from the editor, of a deck the presenter can edit: a slideshow in a tab of its own has no editor under it.
- Ended from presenter view while Present and edit is shown, the slideshow takes Present and edit with it: it was standing in for the slideshow, and with the slideshow full screen, Slides takes the page out of full screen anyway.
- Present and edit started first, then a slideshow from it, then switched to Present and edit and back: when the slideshow ends, the editor is as after any slideshow, not back in Present and edit. Going full screen over the slideshow moves the editor's page above it in the browser's full-screen stack, and going full screen again needs a press or click, which Esc doesn't count as.

**How it works (present-edit.js, live-edits.js):**
- Chrome makes everything outside the full-screen element inert, so the editor can't take clicks under the slideshow's container. The key or menu click in the slideshow's frame counts as the press the editor's page needs to go full screen itself, over the container; leaving it (exitFullscreen) shows the container full screen again, without a press. Slides doesn't end the slideshow on either change. Out of full screen (presenter view opened on a Mac), it goes on in the window, with the way back to full screen pointed at what's shown (notes.js's `restoreFullScreenTo`).
- While over it, the slideshow follows the slide shown, typed as in any slideshow (number and Enter; it numbers skipped slides too), so presenter view shows that slide and its notes and goes on counting. Only while the slideshow has the deck's slides in the same order; otherwise live edits loads it afresh.
- On the way back, it waits until the slideshow shows the slide as it is now: live edits checks the slides shown, whatever its setting (Slides doesn't redraw the slide strip's thumbnails while it's hidden, which is how live edits hears of edits), and loads a fresh player out of sight if one changed. Each slide is checked as it's left too, so the player's usually ready by then.
- For a second after coming back, Esc is kept from the slideshow, so pressing it twice or holding it doesn't end the slideshow.
- Live edits compared the deck's order by the thumbnails the strip had drawn, which change with its height (Present and edit lays it out afresh): it now compares each drawn slide's place in the deck, and the slide count.

**Done when:**
- [x] One key goes from the slideshow to Present and edit on the same slide, and back to the slideshow on the slide shown then, at the same animation step if it's the same slide.
- [x] Presenter view, its timer and full screen are as they were after coming back.
- [x] The key doesn't take one of Slides' and shows in the slideshow's Keyboard shortcuts dialog.
- [x] Its words are in all 33 languages, and its UI passes the side-by-side comparison.
- [x] Tests cover leaving and coming back, and a CHANGELOG line describes it from the presenter's side.
