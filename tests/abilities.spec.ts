/**
 * The battle's abilities as they are drawn: an ability fired on demand through `__ww.cast` (its id), then its
 * objects found by name through `__ww.named`.
 */

import { test, expect, type Page } from '@playwright/test';

import { boot, castLands, collectErrors, expectNoErrors, inTheFight, pastPicks, pickPad, SPEED, setSpeed, shotIn, state, until, type WW } from './harness';

/** The word, cast by her hero at `mult` times its power, leaves its status on the villain; cast again if a choice cut into it. */
async function leaves(page: Page, word: string, mult: number, status: string): Promise<void> {
  const landed = await inTheFight(page, async () => {
    const end = await castLands(page, word, mult, status);
    expect(end, `${word} at ${mult} leaves ${status}`).not.toBe('missed');
    return end === 'landed';
  });
  expect(landed, `${word} landed before the battle ended`).toBe(true);
}

// Hunt 12, M81 (Matt's call (a)): Evil Jormungandr's Crushing Coil was 26 flat discs at effect depth, over the
// heroes' faces and speech bubbles. It is a serpent now: one drawn, tapered body and a head, under the fighters.
test('M81: the Crushing Coil is one drawn serpent, body and head, under the fighters', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&battle=short&nojourney=1&villain=jormungandr&fight=brawl');
  await pastPicks(page);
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
  // Round the heroes' feet, wherever they have moved to since it was cast. It follows a frame behind, and a hero can leap
  // 200 px in one slow frame: polled, coil and heroes read together, never one look (item 211: failed on a busy machine).
  const between = () =>
    page.evaluate(() => {
      const ww = (window as unknown as WW).__ww;
      const heroes = ww.state().battle!.heroes.filter((h) => h.onStage);
      const x = ww.named('coil_body')[0]?.x;
      return x !== undefined && x > Math.min(...heroes.map((h) => h.box[0]!)) - 40 && x < Math.max(...heroes.map((h) => h.box[2]!)) + 40;
    });
  await expect.poll(between, { message: "the coil's middle between the heroes", timeout: 1_200, intervals: [30] }).toBe(true);
  // Gone when it ends (3 s of the fight's clock), or out of sight at once if a move choice freezes the fight first.
  await expect.poll(() => page.evaluate(() => (window as unknown as WW).__ww.named('coil_body').filter((o) => o.visible).length), { timeout: 10_000 }).toBe(0);
  expectNoErrors(errors);
});

// Item 198: SHRINK is the one effect with a status of its own (`tiny`).
test('SHRINK: the villain goes small for a moment, then is his own size again', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&battle=short&nojourney=1&villain=jormungandr&fight=brawl');
  await pastPicks(page);
  expect(await inTheFight(page, async () => true), 'a stretch of fight').toBe(true);
  const s = await state(page);
  await setSpeed(page, 1);
  const tall = (box: number[]) => box[3]! - box[1]!;
  const before = tall(s.battle!.villains[0]!.box);
  // One cast is enough: part 1's villain shrugs off half the other statuses, never this one.
  await leaves(page, 'shrink', 1, 'tiny');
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
  await boot(page, '?scene=battle&part=1&nojourney=1&villain=anna&fight=snowball_fight&words=shrink&seed=4');
  for (let i = 0; ; i++) {
    const s = await until(page, (st) => Boolean(st.battle?.choice?.open), 40_000, `choice ${i + 1}, SHRINK not yet met`);
    const { right } = s.battle!.choice!;
    expect(await page.evaluate(() => (window as unknown as WW).__ww.cast('ice_wall')), 'Evil Anna holds the Ice Wall').not.toBeNull();
    await setSpeed(page, 2);
    await pickPad(page, right);
    if (right === 'shrink') break;
    await setSpeed(page, SPEED);
    await until(page, (st) => st.battle?.choice?.right !== right, 30_000, 'choice closed');
  }
  await until(page, (st) => st.battle?.villains[0]?.status === 'tiny', 5_000, 'shrunk through her wall');
  expectNoErrors(errors);
});

// Hunt 14: in the two row fights the villain stands past a breath's reach: Smaug's SUPER HOT, THE SKUNK! and an F or H
// rune died out short of her. A rune's power, so the old reach always missed; battle 2, where no status is shrugged off.
test('a breath reaches the villain across a row fight', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  // The battle at its full length: on a busy machine a short one's few stretches of fight were each cut into by a choice.
  await boot(page, '?scene=battle&part=2&nojourney=1&villain=meryl&fight=archery_contest');
  await pastPicks(page);
  await setSpeed(page, 2);
  await leaves(page, 'sand', 1.3, 'stun');
  expectNoErrors(errors);
});

// Hunt 14: a fetched thing's or a rune's breath reached 590 px and a super's 805; across a wide brawl she stands farther.
test('a breath reaches a villain on the far side of a brawl', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=2&battle=short&nojourney=1&villain=tiamat&fight=brawl');
  await pastPicks(page);
  expect(await inTheFight(page, async () => true), 'a stretch of fight').toBe(true);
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
  await pastPicks(page);
  expect(await inTheFight(page, async () => true), 'a stretch of fight').toBe(true);
  await setSpeed(page, 1);
  // Every shrug drawn (the roll is under a half), so only a sure status gets through. Never one fixed number: Phaser
  // makes its texture ids with it, and two alike lose a text its canvas.
  await page.evaluate(() => {
    const roll = Math.random;
    Math.random = () => 0.2 + 0.25 * roll();
  });
  await page.evaluate(() => (window as unknown as WW).__ww.cast('freeze', 1));
  await page.waitForTimeout(1200);
  expect((await state(page)).battle!.villains[0]!.status, 'an ordinary freeze is shrugged off').not.toBe('freeze');
  await leaves(page, 'freeze', 2.4, 'freeze');
  expectNoErrors(errors);
});
