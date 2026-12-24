/**
 * The fourth bug hunt's fixes (item 089; Hunt 4 in docs/qa-findings.md's git history):
 *
 * - key 0 out of a debug game as its word is said saves nothing to the real store,
 *   not even the narrator's next "got it" variant (fix 85).
 *
 * Its F9 tests (fixes 86-88) are tests/f9.spec.ts's, its same-variant test (fix 84) tests/sentenceread.spec.ts's.
 */

import { test, expect } from '@playwright/test';
import { SLOW, boot, choose, collectErrors, expectNoErrors, readToKeyWord, state, storedBlob as stored, until } from './harness';

test('key 0 out of a debug game as its word is said saves nothing (the next line variant stayed in the sandbox)', SLOW, async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=house&nojourney=1', undefined, { voice: 'real' });
  await until(page, (s) => s.scene === 'Hub' && Boolean(s.room?.player), 30_000, 'hub');
  const blob = await stored(page);
  await page.keyboard.press('Digit0');
  await until(page, (s) => s.scene === 'Debug' && (s.room?.spots.length ?? 0) > 0 && !s.room!.locked, 30_000, 'debug room');
  await choose(page, 'debug:sentence');
  await readToKeyWord(page);
  await choose(page);
  await until(page, (s) => (s.voice.speaking ?? '').startsWith('word_'), 20_000, "the word's line");
  await page.keyboard.press('Digit0');
  const s = await until(page, (st) => st.scene === 'Debug' && Boolean(st.room?.debug) && !st.room!.locked, 30_000, 'back in the debug room');
  await page.waitForTimeout(1000);
  expect(s.room!.debug!.done).toEqual([]);
  expect(await stored(page)).toBe(blob);
  expect((await state(page)).voice.history.filter((h) => /_got_item(_\d+)?$/.test(h))).toEqual([]);
  expectNoErrors(errors);
});
