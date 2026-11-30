# A faster full test run

**Problem:** `npm test` took 20–27 minutes (27.2 on 30 November 2026, 281 tests, 4 workers), long enough that a card's last check waits on it.

**What's known (measured 30 November 2026):**
- Slides limits each deck on its own: the test deck and the demo deck each took 48 opens in about 2 minutes before the "high number of accesses" banner, and the test deck was back about 3 minutes later.
- Launching Chromium with the extension takes 1–2 s of a test's ~23 s, so reusing a browser saves little.
- Loading Slides takes most of it: ~6.5 s for the editor in a fresh browser, ~2 s with a warm HTTP cache. A new browser per test can keep a cache with `--disk-cache-dir`, one folder per worker (`testInfo.parallelIndex`).
- The zoom file (28 tests): 2:56 as it was, 2:48 with the cache, 2:14 with the cache and no turns between opens. With the cache, one deck's 5-second turns become the limit; with 4 workers and no cache, both limits sat at about 20 minutes, which is why removing either alone barely helped.
- With the cache, google.com, served from it, adds `?zx=…` to its address on Back.

**Decisions:**
- Two copies of the test deck, made with Drive's copy (it keeps every slide's and element's id), owned by the maintainer, shared "Anyone with the link can view", with the original's exact name: Spotlight's download saves images under the deck's name. Their Drive description says what they're for.
- Each worker uses one deck (`TEST_PARALLEL_INDEX`), each deck with its own turns. `TEST_DECK_URL` takes several addresses.
- `tests/global-setup.js` leaves out a copy whose name or text (its plain-text export, signed out) differs from the first, so a copy left behind only slows the run.
- 8 workers. Starting a slideshow in `startSlideshow` waits up to 15 s for the player, which took over 5 s at times with 8 Slides loading.

**Results (8 workers, 3 decks, cache):** 9.2 min (4 failed: 2 from the copies' names, fixed; 2 that pass again alone), 8.9 min (1 failed, passes again alone, fixed by the longer wait), then 9.2 min with all 281 passing.

**Done when:**
- [x] A full run is measured before and after, and is at least a fifth faster.
- [x] Every test passes in a full run.
- [x] CONTRIBUTING.md says how to set up the test decks.
