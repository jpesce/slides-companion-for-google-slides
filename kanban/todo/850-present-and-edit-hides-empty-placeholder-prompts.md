# Present and edit hides the prompts in empty placeholders

**Problem:** the editor writes "Click to add title" and "Click to add text" in a layout's empty placeholders, and the slideshow doesn't. In Present and edit (card 820), the room would see them on a new slide or one left half done, which gives away that it's the editor.

**Evidence of demand:** none yet; the mode's promise is to look like the slideshow. Check it before building.

**Approach:**
- Check in a live deck how the editor draws the prompts (Ctrl+M with a layout that has placeholders), and whether they can be told apart from the placeholder's own text.
- Hide them while the mode is on, and let them show again while that placeholder is being typed in, if the editor needs it. The selector goes in `slides-dom.js`.

**Checked (28 November 2026, scratch deck, a Title and body slide):** the room saw "Click to add title" and "Click to add text", and the grey outlines around the empty placeholders.

**How it's done:** the prompt is drawn as ordinary text, in Slides' language, with nothing marking it as a prompt; what marks an empty placeholder is its faint outline (`stroke-opacity="0.24"`), which no filled placeholder or other shape has. While the mode is on, a shape with that outline has its outline and text hidden. Clicked into, the outline turns blue and the prompt goes, so what's typed always shows; the presenter can still click in the empty space. A shape of the presenter's own with an outline at exactly 24% opacity would lose its text in the mode: unlikely enough to accept.

There's no automated test: the public test deck has no empty placeholder, and only its owner can add one. A slide with an empty Title and body layout would let a test check it.

**Done when:**
- [x] Empty placeholders look as in the slideshow while Present and edit is on, and as before after leaving.
