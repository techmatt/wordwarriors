/**
 * The battle's abilities as they are drawn: an ability fired on demand through `__ww.cast` (its id), then its
 * objects found by name through `__ww.named`.
 */

import { test, expect } from '@playwright/test';

import { boot, collectErrors, expectNoErrors, SPEED, setSpeed, shotIn, until, type WW } from './harness';

// Hunt 12, M81 (Matt's call (a)): Evil Jormungandr's Crushing Coil was 26 flat discs at effect depth, over the
// heroes' faces and speech bubbles. It is a serpent now: one drawn, tapered body and a head, under the fighters.
test('M81: the Crushing Coil is one drawn serpent, body and head, under the fighters', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&battle=short&nojourney=1&villain=jormungandr&fight=brawl');
  await until(page, (st) => st.battle?.phase === 'fight', 30_000, 'the fight');
  await setSpeed(page, 1);
  const depths = await page.evaluate(() => (window as unknown as WW).__ww.cast('crushing_coil'));
  expect(depths, 'Evil Jormungandr holds the Crushing Coil').not.toBeNull();
  await page.waitForTimeout(1500);
  const [body, head] = await page.evaluate(() => [(window as unknown as WW).__ww.named('coil_body'), (window as unknown as WW).__ww.named('coil_head')]);
  await shotIn('m81')(page, 'crushing_coil');
  // One Graphics body and one head a cast (the AI may have cast it too meanwhile: a pair each), never discs.
  expect(body!.length).toBeGreaterThanOrEqual(1);
  expect(head!.length).toBe(body!.length);
  for (const o of [...body!, ...head!]) expect(o.type).toBe('Graphics');
  const under = Math.min(...depths!);
  for (const o of [...body!, ...head!]) expect(o.depth, 'the coil is under every fighter').toBeLessThan(under);
  // Round the heroes' feet, wherever they have moved to since it was cast.
  const heroes = (await until(page, () => true, 5_000, 'state')).battle!.heroes.filter((h) => h.onStage);
  const left = Math.min(...heroes.map((h) => h.box[0]!));
  const right = Math.max(...heroes.map((h) => h.box[2]!));
  const now = await page.evaluate(() => (window as unknown as WW).__ww.named('coil_body'));
  expect(now[0]!.x, `the coil's middle between the heroes (${left} to ${right})`).toBeGreaterThan(left - 40);
  expect(now[0]!.x).toBeLessThan(right + 40);
  // Gone when it ends (3 s of the fight's clock), or out of sight at once if a move choice freezes the fight first.
  await expect.poll(() => page.evaluate(() => (window as unknown as WW).__ww.named('coil_body').filter((o) => o.visible).length), { timeout: 10_000 }).toBe(0);
  expectNoErrors(errors);
});

// Item 198: SHRINK is the one effect with a status of its own (`tiny`).
test('SHRINK: the villain goes small for a moment, then is his own size again', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&battle=short&nojourney=1&villain=jormungandr&fight=brawl');
  const s = await until(page, (st) => st.battle?.phase === 'fight' && st.battle.villains.some((v) => v.onStage && !v.status), 30_000, 'the fight');
  await setSpeed(page, 1);
  const tall = (box: number[]) => box[3]! - box[1]!;
  const before = tall(s.battle!.villains[0]!.box);
  // One cast is enough: part 1's villain shrugs off half the other statuses, never this one.
  expect(await page.evaluate(() => (window as unknown as WW).__ww.cast('shrink'))).not.toBeNull();
  const small = await until(page, (st) => st.battle?.villains[0]?.status === 'tiny', 5_000, 'shrunk');
  await shotIn('198')(page, 'shrink');
  expect(tall(small.battle!.villains[0]!.box)).toBeLessThan(before * 0.6);
  await setSpeed(page, SPEED);
  // The height itself, not the status's end: a hit's squash or the frame the status ends on can read low once.
  await until(page, (st) => {
    const v = st.battle?.villains[0];
    return Boolean(v) && v!.status !== 'tiny' && tall(v!.box) > before * 0.8;
  }, 20_000, 'grown back');
  expectNoErrors(errors);
});
