# Slide titles in Present and edit's slide picker

**Problem:** Slides' slideshow names each slide in its slide picker by its title ("Slide 3: Agenda"). Present and edit's copy of the picker (card 820) only says "Slide 3", which is harder to find a slide by in a long deck.

**Evidence of demand:** it's what Slides' own picker does; a long workshop deck is where the picker is used most.

**What's known (28 November 2026):** the editor's page doesn't say which text on a slide is its title. The slide strip's thumbnails draw each shape's text under an id made from the shape's object id (`filmstrip-slide-2-s3_title-paragraph-0`), with nothing marking the title placeholder, and each thumbnail has an empty `<title>`. The deck's model is in the page's scripts (`modelChunk`), in a format of Slides' own that later edits don't update.

**Approach:**
- Look for a reliable source of slide titles in the editor: an accessibility mode, a menu that lists slides by title, or the model.
- If none is reliable, leave the picker as it is.

**Outcome (28 November 2026): left as it is.** No reliable source:
- The editor's page: no attribute or text names a slide's title, and nothing marks a title placeholder (the empty placeholders' faint outline goes once they're filled). Guessing ("the first text on the slide") would name slides Slides shows without a title, like a slide whose only text is its body.
- Screen reader support (Tools › Accessibility) may label the strip's thumbnails, but it's the presenter's setting, not ours to turn on.
- Lists that do show titles, like linking to a slide in this presentation, are dialogs of Slides', which would flash on screen.
- The model in the page's scripts is undocumented, and later edits (a new slide, a changed title) don't update it.

**Done when:**
- [x] The picker names slides as Slides' slideshow does, or the card records why it can't.
