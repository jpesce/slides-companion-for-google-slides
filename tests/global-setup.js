// Before the tests: keep only the test decks that are still the same as the first. The copies must be
// changed with the first (fixtures.js), and one that wasn't would fail tests that have nothing wrong.
// Each deck's plain-text export stands for the deck: its name (in the file name, which Spotlight's
// download saves images under) and its text, which a slide added, removed or written differently
// changes. It's checked signed out, as the tests see the decks. The decks kept go to the workers in
// TEST_DECKS.
import { DECKS } from './fixtures.js';

const text = async (deck) => {
  const response = await fetch(deck.replace(/\/edit.*$/, '/export/txt'), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return `${response.headers.get('content-disposition')}\n${await response.text()}`;
};

export default async function globalSetup() {
  if (DECKS.length < 2) return;
  const [first, ...copies] = await Promise.allSettled(DECKS.map(text));
  // Offline (`npm run test:offline` without a network), the tests that use a deck can't run anyway.
  if (first.status === 'rejected') {
    process.env.TEST_DECKS = DECKS[0];
    return;
  }
  const kept = [DECKS[0]];
  copies.forEach((copy, i) => {
    if (copy.status === 'fulfilled' && copy.value === first.value) kept.push(DECKS[i + 1]);
    else
      console.warn(
        `Leaving out test deck ${DECKS[i + 1]}: ` +
          (copy.status === 'rejected'
            ? `it can't be read (${copy.reason.message}).`
            : 'its name or text differs from the first deck’s. Make it a copy of the first again.'),
      );
  });
  process.env.TEST_DECKS = kept.join(' ');
}
