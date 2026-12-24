/**
 * Two whole episodes back to back, the way she will play on a good morning:
 * Victory, THE END, Dad's 2 (items 082, 085), and straight into the next one. Catches anything that
 * only breaks on the second run of a scene (listeners, stale state, leaks):
 * the hub is restarted many times an episode, so it is the one to watch.
 * @slow. Runs at clock speed `WW_SPEED` (5): what it guards is the second
 * run, not real-time pacing, which the full-episode test covers. Both are
 * drawn casts (seed 1, then the next draw), so they are also two of the
 * whole random episodes item 025 asks for (the third is tests/drawn.spec.ts's).
 * Item 081: they are also Charge the Spell's whole episodes (`room=charge` pins
 * the beta's phonics room behind door a; door b stays the harness's sentence
 * room), checked in each: the runes spell its words (two since item 140),
 * fetched, fired in part 1.
 */

import { test, expect } from '@playwright/test';

import { SLOW, boot, collectErrors, expectNoErrors, playAgain, playEpisode, press, shotIn, state, until, type WWState } from './harness';

/** Charge the Spell behind door a, its words battle items, their runes fired in battle 1. */
function expectCharged(end: WWState): void {
  const plan = end.episode.house.plan ?? [];
  const a = plan.find((p) => p.slot === 'a')!;
  expect(a.kind).toBe('charge');
  expect(a.fetches).toHaveLength(2);
  // Every unit of a charge word is its own rune, so the runes spell them.
  expect(end.episode.charged?.spells.map((s) => s.runes.join(''))).toEqual(a.fetches);
  for (const w of a.fetches) expect(end.episode.fetched).toContain(w);
  expect(end.episode.charged?.part).toBe(1);
}

test('two episodes back to back', SLOW, async ({ page }) => {
  test.setTimeout(1_500_000);
  const errors = collectErrors(page);
  await boot(page, '?seed=1&room=charge');
  await until(page, (s) => s.scene === 'Title', 30_000, 'title');
  await page.waitForTimeout(500);
  await press(page, 'green');
  const first = await playEpisode(page);
  // The hall's two, Charge's two and door b's.
  const things = (s: typeof first) => 2 + s.end.episode.house.plan!.slice(0, 2).flatMap((p) => p.fetches).length;
  expect(first.end.episode.fetched.length).toBe(things(first));
  expect(first.end.battle?.villains[0]?.hp).toBe(0);
  expectCharged(first.end);
  await shotIn('025')(page, `seed1_victory_${first.end.episode.villain}`);
  const heap1 = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0);

  // Victory: the recap by itself (item 214), then Dad's 2 on THE END (items 082, 085), then the title, then green.
  await playAgain(page);
  // A fresh episode: nothing carried over from the first.
  const fresh = await state(page);
  expect(fresh.episode.fetched).toEqual([]);
  expect(fresh.episode.house.done).toEqual([]);
  expect(fresh.episode.gift).toBeNull();
  await page.waitForTimeout(800);
  await press(page, 'green');
  const second = await playEpisode(page);
  expect(second.end.episode.fetched.length).toBe(things(second));
  expect(second.end.battle?.villains[0]?.hp).toBe(0);
  expectCharged(second.end);
  await shotIn('025')(page, `seed1_second_victory_${second.end.episode.villain}`);

  const end = await state(page);
  // Counted as each victory scene opens (item 039): both, the second before Dad's 2.
  expect(end.progress.episodes).toBe(2);
  const heap2 = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0);
  console.log(`heap after episode 1: ${(heap1 / 1e6).toFixed(0)} MB, after episode 2: ${(heap2 / 1e6).toFixed(0)} MB`);
  expectNoErrors(errors);
});
