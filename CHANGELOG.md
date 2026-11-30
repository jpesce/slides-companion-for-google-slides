# Changelog

What changed in each version, newest first. Each version's section becomes its tag message (`make tag`) and its GitHub release notes (`make release`).

## v1.0.1 - Unreleased

- **Quick edit:** during a full screen slideshow, click the text in a text box, a shape or a table and type, as you would in the editor. Everyone sees it as you type, and it's saved in the deck. Select words with the keys or the mouse, and click other text to type there. Press <kbd>Esc</kbd>, or click off the text, and the slideshow carries on. Clicked text by mistake? Your clicker still moves the slideshow on, and so does a click off the text until you type. What you type shows right away, even with Live edits set to wait, and <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>Z</kbd> only undoes what you've typed since your click. You can turn it off in Settings.
- **Present and edit:** for sessions that are more editing than presenting, like a workshop filling in the group's answers, choose Present and edit under the arrow next to Slideshow, or press <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>Option</kbd>/<kbd>Alt</kbd>+<kbd>Enter</kbd>. Your slide fills the screen as in a slideshow, and you can still change anything on it: move a box, add an image, type, add a slide. Your clicker goes from slide to slide, and the slideshow's bar comes up in the bottom corner when you need it, with a list of your slides to jump to. Bring the pointer to the top of the screen for Slides' menus and toolbar, and press <kbd>Shift</kbd>+<kbd>S</kbd> for your floating notes. <kbd>Esc</kbd> lets go of what you've selected first, then takes you back to the editor as it was. Need an animation or a video? Start the slideshow as usual, and it comes back to Present and edit when it ends.
- **Present and edit, mid-slideshow:** during a slideshow started from the editor, press the same keys, or choose Present and edit in the slideshow's ⋮ menu, to change anything on the slide you're on without stopping. Press <kbd>Esc</kbd> and the slideshow is back on the slide you're on, with presenter view, its timer and full screen as they were, and what you changed already in it. Stayed on the same slide? Its animations are where you left them.
- The companion in Slides' toolbar smiles a moment after you click him, not only while the button is down.

## v1.0.0 - 2026-11-26

**Image Spotlight is now Slides Companion**

Google Slides™ presentations, enhanced. Still free and open source, and everything happens in your browser. Spotlight is still here, rebuilt, alongside new tools for presenting. Settings open from the companion in Slides' toolbar, or from the extension's button in your browser.

- **Spotlight:** select an image and press <kbd>Space</kbd>, or right-click it and choose Spotlight image, to see it full screen. Go through the slide's other images with the arrow keys or the bar below the picture. During a slideshow, click an image to spotlight it. Choose whether grouped images show as one picture or each on its own.
- **Download image:** right-click an image and save it as it was added to the deck, under the deck's name.
- **Links:** during a slideshow, links on words, pictures and shapes open over your slide, and <kbd>Esc</kbd> brings you back right where you left it. Back and Forward work as in a tab, PDFs open in Google's viewer, YouTube and Drive videos play in their own players, and when a site won't show inside the slideshow, you can allow every site or open it in a new tab.
- **Zoom & scroll:** zoom into a slide with your trackpad, mouse wheel or <kbd>+</kbd> and <kbd>-</kbd> to show a detail up close. Scrolling no longer skips slides by accident.
- **Pen:** what you draw with Slides' pen stays on the slide for the next time you present.
- **Timer:** in presenter view, count down from how long you have, with a bar that fills as you go and an orange warning near the end. Each deck remembers its time.
- **Floating notes:** your speaker notes in a small window that floats over the full-screen slideshow, and that meeting apps leave out when you share only the slideshow's tab. Open it from View › Show floating notes, the slideshow's ⋮ menu or <kbd>Shift</kbd>+<kbd>S</kbd>.
- **Presenter view:** on one screen, presenter view floats over your full-screen slideshow, timer, slides and notes included, and stays on top. Open it as always, from Slides' menus or with <kbd>S</kbd>. With a second screen, it opens in a window of its own, as Slides does. In Settings, you can choose to float just your notes, or always use a window of its own. In a Meet call, it takes turns with Meet's floating call window: press <kbd>S</kbd> to bring it back, or choose a window of its own to keep both.
- **Live edits:** edits to the deck, by you or anyone else, reach a slideshow that's already running. That includes a slide with your camera on it (Slides' speaker spotlight), and your camera carries on as it changes. If Google changes Slides in a way live edits can't follow, your slideshow carries on without them, and Slides tells you afterwards.
- **Keyboard:** our shortcuts are listed in Slides' Keyboard shortcuts dialog, and our menu items work with the arrow keys and access keys like Slides' own.
- **Languages:** the extension speaks Slides' language, in 33 languages, right to left in Arabic and Hebrew.
- **A new look:** the binoculars are gone. Meet the companion, a small furry friend who peeks up from the extension's icon and sits at the top of Slides' side toolbar, watching your mouse. He blinks now and then, and squishes happily when you click him (he keeps still if your computer is set to reduce motion). If you'd rather keep Slides' toolbar as Google made it, you can hide him in Settings.
- The extension's button in your browser no longer opens a popup. In a Slides tab it opens Settings right there, and elsewhere it's greyed out.

## v0.1.2 - 2025-05-23

**Update extension name**

- Renamed to the correct title: "Image Spotlight for Google Slides"

## v0.1.1 - 2025-05-20

**Update permissions**

- Remove `activeTab` permission

## v0.1.0 - 2025-05-08

**Initial release**

Introduces the image spotlight feature and related interactions.

- Enable image spotlight on click + Space
- Exit spotlight mode by pressing Space, Esc, or by clicking anywhere
- Retain image crop or mask during spotlight
