/**
 * Matt's rulings on the bug hunt's design calls (item 043; docs/rulings.md,
 * by id): M3 and M4 in the running game. M2, the phonics voice's face,
 * is a unit test (tests/unit/cast.test.ts); M1 and M5-M7 are tests/moveChoice.spec.ts's (item 202).
 */

import { test, expect } from '@playwright/test';
import { boot, collectErrors, expectNoErrors, state, stick, texts, until } from './harness';

test('M3: she can walk while the hall gives its clue (green still waits)', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=grab&nojourney=1');
  const s = await until(page, (st) => st.scene === 'Entry' && Boolean(st.room?.locked) && st.voice.busy, 60_000, 'the hall talking');
  const x0 = s.room!.player.x;
  await stick(page, x0 > 640 ? -1 : 1, 0);
  const moved = await until(page, (st) => Math.abs(st.room!.player.x - x0) > 40, 5_000, 'she walks');
  await stick(page, 0, 0);
  expect(moved.room!.locked, 'still mid-line: green waits').toBe(true);
  expectNoErrors(errors);
});

test('M4: a long counter sentence reads on two rows at 56 px, not one small row', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=room&slot=counter&villain=jormungandr&nojourney=1');
  const s = await until(page, (st) => st.scene === 'SentenceRoom' && Boolean(st.room?.sentence), 30_000, 'sentence room');
  await page.waitForTimeout(800);
  const all = (await texts(page)).filter((t) => t.scene === 'SentenceRoom');
  const name = all.find((t) => t.text === 'JORMUNGANDR')!;
  expect(name, 'the name on the banner').toBeTruthy();
  // A 56 px line of FONT_COMIC is about 70 px tall; 40 px was about 50.
  expect(name.bounds[3]! - name.bounds[1]!).toBeGreaterThanOrEqual(62);
  const tokens = s.room!.sentence!.tokens.slice(0, -1);
  const rows = new Set(all.filter((t) => tokens.includes(t.text) && t.bounds[3]! < 280).map((t) => Math.round((t.bounds[1]! + t.bounds[3]!) / 20)));
  expect(rows.size).toBeLessThanOrEqual(2);
  expect((await state(page)).room).toBeTruthy();
  expectNoErrors(errors);
});
