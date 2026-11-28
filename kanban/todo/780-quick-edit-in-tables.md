# Quick edit in tables

**Problem:** with Quick edit (card 260), a presenter clicks text in a text box or shape during the slideshow and types into it. Tables are left out: a click on one moves the slideshow on. A table is where a workshop most often fills in the group's answers, or a class a score, so presenters will want to type there too.

**Evidence of demand:** card 260's (Image Spotlight's own "Present & Edit mode", and the extensions in BENCHMARK.md's "Live edits and signage"), and a table is the obvious place to type answers in. Nobody has asked for tables specifically yet.

**What's known (28 November 2026):** typing in tables was worked through and is all in `extension/edit-text.js`, off behind `TABLES = false`: Enter goes into the first cell and Tab from cell to cell, steering the cursor allows for the arrows going on into the next cell, a selection stays in its cell, Tab in the last cell adds no row, and tables with merged cells are left out. It mostly worked on the scratch deck, but `grouptable2c.mjs` (in card 260's scratch scripts) failed 2 of 8 runs:
- twice, a double-click on "One", then typing "Uno", gave "OUnone": the cursor stayed where the click was, and the word wasn't chosen;
- once, a click into another cell, then "#", typed nothing.

The 5 runs after passed, with and without logging every message to the editor and every copy Live edits swapped in, so the cause wasn't found. Live edits swaps a copy of the slide in about 2 s after a key, in the middle of the script's steps: that's the first suspect.

**Approach:** run the table script many times (20 or more) with Live edits off, then on, to see whether the swap is what does it. Log which cell the editor's cursor is in, and what's chosen, after each step that failed. Fix the cause, or, if the swap is it, hold the swap back while the presenter is choosing in a table. Then set `TABLES` to true and bring back the offline test's click anywhere in a table, even an empty cell.

**Done when:**
- [ ] The cause of the two failures is found and fixed, and the table script passes 20 runs in a row.
- [ ] A click in a table (without merged cells) takes the text cursor and types there, as in a text box.
- [ ] `tests/edit-text.spec.js` checks a click in a table, even an empty cell, starts typing, and `npm test` passes.
- [ ] A CHANGELOG line says Quick edit now works in tables.
