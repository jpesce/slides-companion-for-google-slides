# Quick edit's loose ends

**Problem:** Quick edit (card 260) types into text during the slideshow, in text boxes and shapes. Some cases it doesn't handle well yet. Each one is small and rare, but each could surprise a presenter in front of a room.

**Evidence of demand:** none from presenters yet. They were found while building and reviewing it (27 and 28 November 2026), and are on card 260 in git history (`git log --diff-filter=D -- kanban/doing/260-present-and-edit.md`).

**What's open:**
- **The extra click:** a presenter who clicks to go on spends an extra click whenever the click lands on text, which covers much of many slides, and Quick edit is on by default. Ways out: start typing only once the pointer has rested on the text a moment, or ship it off by default. Watch what presenters say once it's out.
- **Live edits "off" or "later":** the slideshow never catches up while on the slide. The typing stays drawn until the slide changes, and with "off", the old text comes back after, though the deck has the new one. Either turn Quick edit off with Live edits off, or have Live edits always refresh a slide typed into from the slideshow.
- **"Resize shape to fit text":** the shape's fill and outline wait for Live edits as the shape grows.
- **A link just typed into:** for the 2 s or so before Live edits catches up, a click on it puts the cursor there instead of opening it.
- **A mistaken click, then a key:** Space, an arrow, or a clicker's blank-screen key (B, .) types into the deck or moves the cursor. Esc and ⌘Z take it back. A clicker that sends arrows instead of Page Up and Page Down moves the cursor until Esc.
- **⌘Z is the whole deck's:** pressed past what was typed in the box, it undoes an earlier edit on another slide, out of sight. The guard then stops typing, so the next ⌘Z does nothing.
- **Ctrl+Alt with a keyboard in another script** (Cyrillic, Greek, Hebrew) on Windows: Ctrl+Alt+M reaches the editor and opens its comment box out of sight. Holding back every Ctrl+Alt letter by its keyCode would also block AltGr letters people type, like Polish ł, so it needs a way to tell the two apart.
- **Every mouse move over the slide** works out the text under it, reading the layout of each word drawn. Fine on the scratch deck; untried on a slide with hundreds of words. Cache each object's lines per slide, or check once a frame.
- **Not offered:** turned or flipped text (steering the cursor there is untried), while zoomed in (zoom.js takes the presses), and in a slideshow in a tab of its own (no editor underneath).
- **Not tried:** the editor embedded in another site, and a comment-only deck (it should be like view-only).

**Approach:** take each in turn, starting with Live edits "off" and the mistaken click, the ones a presenter is likeliest to meet. Try each fix with the scratch scripts, as card 260 did, since the editor's half isn't in the offline tests.

**Done when:**
- [ ] Each item above is fixed, made a setting, or written off here with the reason.
- [ ] `npm test` passes, and a CHANGELOG line covers what presenters will notice.
