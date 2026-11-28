# Type on the slide from presenter view

**Problem:** with Quick edit (typing on the slide, card 260), a presenter clicks text in the slideshow and types into it. Many present with presenter view on their own screen and the slideshow on the projector, where they can't see the pointer well, or with the slideshow shared in Meet. They'd rather click the slide in presenter view and type there, watching their notes.

**Evidence of demand:** none yet beyond card 260's. Wait for presenters to ask, in issues or reviews, once typing on the slide is out.

**What's known (27 November 2026):** presenter view is a window of its own, opened by the editor, with the current slide drawn like the slideshow's. Typing goes to the editor's text input, in the editor's window (`edit-text.js`), so a click in presenter view would have to be sent to the editor, as the slideshow's frames send theirs, and the drawing shown in presenter view's slide too. Live edits waits for typing to stop before it loads anything new, so until then presenter view's slide and Meet show the old text.

**Found (28 November 2026, `pv.mjs` and `pv2.mjs` in card 260's scratch scripts):**
- Presenter view's current slide (`.punch-viewer-speakernotes-page svg`) is drawn like the slideshow's, with the same object ids (`s6_text`, its paragraphs), so finding the text under a click works there as in the slideshow. Its page group has no id: the slide is in its background's (`s6_dark-bg`).
- The editor can reach presenter view's window from its own content script: a floating one is `documentPictureInPicture.window`, and one of its own is found by its name (`window.open('', 'punch_speaker_notes_…')`), with no click needed and no new window opened. So everything could run from the editor's half of `edit-text.js`, the same way for both, with no script inside presenter view.
- Slides takes key events sent from a script: a sent keypress typed a letter, Backspace deleted, and an `insertText` input event typed too. So keys pressed in presenter view could be sent on to the editor's text input without moving the keyboard there.
- Not settled, and needing two real windows (headless Chromium doesn't model which window has the keyboard): whether the editor draws its text cursor while its window is in the background (`guard()`'s comment says it hides it). If it doesn't, the drawing on both slides would show the typing with no cursor, and `inText()` couldn't tell whether keys are still going into the box. Also untried: an input method (Japanese, Chinese, Korean), which needs something in presenter view to compose in, and paste, which needs the clipboard events passed on too.
- A document rewritten by Slides (a Live edits copy taking over presenter view) loses its listeners, so they'd be put back whenever its document changes.

**Approach:** find how presenter view's window reaches the editor (`window.opener`), send its clicks as the slideshow's frames do, and mirror the drawing into its slide as into the slideshow's.

**Done when:**
- [ ] A click on text in presenter view's slide types into it, as in the slideshow, and both show the typing as it's typed.
- [ ] Tests cover it, and a CHANGELOG line describes it from the presenter's side.
