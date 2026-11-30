# Present and edit fits the slide to the screen at any zoom

**Problem:** Present and edit (card 820) lays the slide out as the editor would in a window the size of the screen. If the presenter had zoomed the editor (View › Zoom, or ⌘/Ctrl with the trackpad), the slide may show bigger than the screen, or small in the middle of the black, rather than filling it as a slideshow does.

**Evidence of demand:** none yet beyond the mode's promise to look like the slideshow; check it before building.

**Approach:**
- Check in a live deck what each zoom does in Present and edit.
- If it's off, set the editor's zoom to Fit while the mode is on, and put the presenter's zoom back when it ends. What it reads or sets on Slides' page goes in `slides-dom.js`.

**Checked (28 November 2026, scratch deck):** it was off. At 200% the slide overflowed the screen; at 50% it sat small in the middle of the black.

**How it's done:** entering sets the zoom to Fit through Slides' zoom box, and leaving types the presenter's zoom back. Fit's word is Slides', in its language: the mode opens the box's list with Arrow Down and reads its first item, in the same task, so the list never shows. Quirks of the box, found on the way:
- Pointer events on the list's items choose the zoom but leave the list open; typing a zoom and Enter closes it. Arrow Down then Enter leaves it open too.
- Given a zoom, the box opens its list again, once or twice, a few milliseconds later. The mode closes it in the next animation frame, before it's painted, for a second or until the presenter's next press. The toolbar stays focusable (still out of sight) meanwhile, or the box can't take the Esc.
- After a 200% round trip the slide is the same size, but Slides centres it anew.

**Done when:**
- [x] At any zoom the editor was at, the slide fills the screen as in the slideshow, and the editor's zoom is as it was after leaving.
- [x] A test covers it, if the view-only test deck allows zooming. (It does: 200% and 50%.)
