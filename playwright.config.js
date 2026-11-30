import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  // Each test launches its own Chromium with the extension, so tests don't share anything and can run
  // side by side, those in one file too. Most of a test's time is Slides loading and the test's own
  // waits, so eight at a time takes about an eighth as long, each worker with a test deck of its own
  // to open (fixtures.js). More would load the machine enough to upset the tests that time things
  // (the tooltip's delay, the controls hiding after rest).
  fullyParallel: true,
  workers: 8,
  globalSetup: './tests/global-setup.js',
  use: {
    trace: 'retain-on-failure',
  },
});
