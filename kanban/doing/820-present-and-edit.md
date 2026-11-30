# Present and edit

**Problem:** some sessions are more editing than presenting: a workshop filling in the group's answers, a teacher moving things around on the board, a planning call working on the deck together. Quick edit only changes existing text, and the slideshow can't move a box, add an image or a slide. Leaving the slideshow to edit shows the room the editor's menus.

**Evidence of demand:** Full Screen for Google Slides™ (10,000 users, 3.9) and Live Present Slides (2,000, 2.2) both put the editor full screen so it looks like it's presenting. Fullscreen Interactive did the same and teachers recommended it until it left the store. A Slides help forum thread asks how to add text while presenting (BENCHMARK.md, "Live edits and signage").

**Decision (28 November 2026, maintainer):** make it an action of its own, next to Slides' own ways to present, not a setting. Whether to present or to present and edit depends on the session, not on the presenter. Slides' slideshow stays the default, and Quick edit stays inside it. This changes the 8 November decision on card 760, which said to bring the look-alike back only as a setting. CONTRIBUTING.md's "Never replace Slides' player" needs rewording to allow it: the extension never replaces the player unless the presenter chooses to.

**Approach:**
- Start from the old Present & Edit mode (Image Spotlight's `feat/present-and-edit-mode`, `editableSlideshow.js`, the maintainer's own GPL code). It goes full screen, collapses the menus, the slide strip and the notes, turns the background black, and shows the toolbar and notes on hover.
- Offer it where Slides offers its own ways to present: probably the menu under the Slideshow button's arrow. Check that menu live, and match its items' wording, icon and order.
- Settle these in a live deck:
  - The clicker and the arrow keys move to the next slide when nothing is selected.
  - Esc deselects first, and leaves on the second press (or something else).
  - Whether to hide collaborators' cursors and the hover outlines from the room.
  - What the audience sees while the presenter types: selection handles, the text cursor.
  - How the slide fits the screen.
- Look native: nothing in Slides' editor does this, so it should look like Slides' slideshow (black background, its controls bar) wherever we draw something.
- Later, card 760 could switch between the slideshow and this mode on the same slide.

**Settled while building it (28 November 2026, live in the scratch deck):**
- Where: under the arrow next to Slideshow, after "Start from beginning", with the editor's pencil icon, and only for a deck the presenter can edit. Keys: ⌘+Option+Enter, Ctrl+Alt+Enter elsewhere (Slides takes ⌘/Ctrl+Shift+Enter and Ctrl+Shift+F5, and Ctrl+Alt+F5 switches the console on Linux). It's in Slides' Keyboard shortcuts dialog.
- How it looks: the slide as the slideshow lays it out (same box at 1440×900), on black, with a copy of the slideshow's bar (back, slide picker, forward, ⋮) that comes up the same way: the pointer in the bottom third on its side, hidden after 5 s at rest with the pointer. Slides' menus and toolbar come down over the slide when the pointer reaches the top, without moving it.
- The slide strip is hidden at no width rather than taken away, because Slides only draws a thumbnail once the strip has scrolled to it, and the slide number and picker read the strip. A slide the strip hasn't drawn is reached by scrolling the hidden strip to it.
- Keys: a clicker's Page Down/Up always move the slides; the arrows, Home and End do when nothing is selected, as in the editor. Esc lets go of a selection, closes a menu or dialog, then leaves. Shift+S opens floating notes, and a clicker pressed in their window still moves the slides.
- A slideshow started from it (Slideshow, ⌘/Ctrl+Enter) shows over it, and ends back in it.
- Opening floating notes takes Chrome out of full screen on a Mac: it goes on in the window, and the ⋮ menu offers Enter full screen. notes.js no longer takes leaving it, after the notes window closed in full screen, for the window closing.
- Kept from the editor, on purpose: selection handles and the text cursor while editing, the outline over a shape about to be chosen (but not through the bar or its menus), and collaborators' selections, since the sessions it's for are worked on together.
- No Settings page: it's an action with nothing to choose, like Download image.
- The slide picker says "Slide 3", where Slides' slideshow says "Slide 3: Agenda": nothing in the editor's page says which text is a slide's title (card 860).
- Side by side with the slideshow's bar, picker and ⋮ menu in light and dark: the same boxes, colours and spacing. Slides' slideshow has the same colours in both themes.

**Done when:**
- [x] "Present and edit" sits with Slides' own ways to present, and leaves back to the editor as it was (menus, slide strip, notes, full screen).
- [x] The clicker moves the slides, and any edit can be made without leaving.
- [x] Everything it reads or hides on Slides' page is named in `slides-dom.js`, so a Slides update is fixed in one place.
- [x] It's in all 33 languages, and its UI passes the side-by-side comparison in every theme.
- [x] Tests cover entering, editing, moving slides and leaving; CONTRIBUTING.md's principle is reworded; a CHANGELOG line describes it from the presenter's side. (The test deck can only be viewed, so editing was tried by hand: typing, Ctrl+M for a new slide.)
