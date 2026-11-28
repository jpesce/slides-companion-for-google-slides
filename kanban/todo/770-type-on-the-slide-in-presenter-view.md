# Type on the slide from presenter view

**Problem:** with Quick edit (typing on the slide, card 260), a presenter clicks text in the slideshow and types into it. Many present with presenter view on their own screen and the slideshow on the projector, where they can't see the pointer well, or with the slideshow shared in Meet. They'd rather click the slide in presenter view and type there, watching their notes.

**Evidence of demand:** none yet beyond card 260's. Wait for presenters to ask, in issues or reviews, once typing on the slide is out.

**What's known (27 November 2026):** presenter view is a window of its own, opened by the editor, with the current slide drawn like the slideshow's. Typing goes to the editor's text input, in the editor's window (`edit-text.js`), so a click in presenter view would have to be sent to the editor, as the slideshow's frames send theirs, and the drawing shown in presenter view's slide too. Live edits waits for typing to stop before it loads anything new, so until then presenter view's slide and Meet show the old text.

**Approach:** find how presenter view's window reaches the editor (`window.opener`), send its clicks as the slideshow's frames do, and mirror the drawing into its slide as into the slideshow's.

**Done when:**
- [ ] A click on text in presenter view's slide types into it, as in the slideshow, and both show the typing as it's typed.
- [ ] Tests cover it, and a CHANGELOG line describes it from the presenter's side.
