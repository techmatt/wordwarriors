/**
 * The battle's abilities as they are drawn: an ability fired on demand through `__ww.cast` (its id), then its
 * objects found by name through `__ww.named`.
 */

import { test, expect } from '@playwright/test';

import { boot, collectErrors, expectNoErrors, pickPad, SPEED, setSpeed, shotIn, state, until, type WW } from './harness';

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

// Hunt 14: Evil Anna's Ice Wall and Evil Scar's Spike Shield, up as a choice opened (the fight's clock all but stops),
// swallowed the word she then read right: SUPER SHRINK! and nobody shrank.
test('a word read right breaks through the villain\'s shield', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&nojourney=1&villain=anna&fight=snowball_fight&words=shrink&seed=3');
  for (let i = 0; ; i++) {
    const s = await until(page, (st) => Boolean(st.battle?.choice?.open), 40_000, `choice ${i + 1}, SHRINK not yet met`);
    const { right } = s.battle!.choice!;
    expect(await page.evaluate(() => (window as unknown as WW).__ww.cast('ice_wall')), 'Evil Anna holds the Ice Wall').not.toBeNull();
    await setSpeed(page, 2);
    await pickPad(page, right);
    if (right === 'shrink') break;
    await setSpeed(page, SPEED);
    await until(page, (st) => !st.battle?.choice, 30_000, 'choice closed');
  }
  await until(page, (st) => st.battle?.villains[0]?.status === 'tiny', 5_000, 'shrunk through her wall');
  expectNoErrors(errors);
});

// Hunt 14: in the two row fights the villain stands past a breath's reach: Smaug's SUPER HOT, THE SKUNK! and an F or H
// rune died out short of her. A rune's power, so the old reach always missed; battle 2, where no status is shrugged off.
test('a breath reaches the villain across a row fight', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=2&battle=short&nojourney=1&villain=meryl&fight=archery_contest');
  await until(page, (st) => st.battle?.phase === 'fight', 30_000, 'the fight');
  await setSpeed(page, 2);
  expect(await page.evaluate(() => (window as unknown as WW).__ww.cast('sand', 1.3))).not.toBeNull();
  await until(page, (st) => st.battle?.villains[0]?.status === 'stun', 5_000, 'sand in her eyes');
  expectNoErrors(errors);
});

// Hunt 14: a fetched thing's or a rune's breath reached 590 px and a super's 805; across a wide brawl she stands farther.
test('a breath reaches a villain on the far side of a brawl', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=2&battle=short&nojourney=1&villain=tiamat&fight=brawl');
  await until(page, (st) => st.battle?.phase === 'fight' && st.battle.villains.some((v) => v.onStage && !v.status), 30_000, 'the fight');
  await setSpeed(page, 1);
  // Both on their own edges as the breath sets off, whatever the brawl was doing.
  await page.evaluate(() => {
    const ww = (window as unknown as WW).__ww;
    ww.farApart();
    ww.cast('smoke', 1.3);
  });
  await until(page, (st) => st.battle?.villains[0]?.status === 'stun', 1_500, 'smoke all round her');
  expectNoErrors(errors);
});

// Matt, hunt 14: part 1's villain shrugs off half of all statuses, but never one from a word she read (a super, a fetched thing).
test('a word she read always leaves its status in battle 1; an ordinary move can be shrugged off', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&battle=short&nojourney=1&villain=jormungandr&fight=brawl');
  await until(page, (st) => st.battle?.phase === 'fight' && st.battle.villains.some((v) => v.onStage && !v.status), 30_000, 'the fight');
  await setSpeed(page, 1);
  // Every shrug drawn (the roll is under a half), so only a sure status gets through. Never one fixed number: Phaser
  // makes its texture ids with it, and two alike lose a text its canvas.
  await page.evaluate(() => {
    const roll = Math.random;
    Math.random = () => 0.2 + 0.25 * roll();
  });
  const cast = (mult: number) => page.evaluate((m) => (window as unknown as WW).__ww.cast('freeze', m), mult);
  await cast(1);
  await page.waitForTimeout(1200);
  expect((await state(page)).battle!.villains[0]!.status, 'an ordinary freeze is shrugged off').not.toBe('freeze');
  await cast(2.4);
  await until(page, (st) => st.battle?.villains[0]?.status === 'freeze', 5_000, 'SUPER FREEZE lands');
  expectNoErrors(errors);
});
