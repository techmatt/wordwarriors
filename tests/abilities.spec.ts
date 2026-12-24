/**
 * The battle's abilities as they are drawn: an ability fired on demand through `__ww.cast` (its id), then its
 * objects found by name through `__ww.named`.
 */

import { test, expect, type Page } from '@playwright/test';

import { boot, castLands, collectErrors, expectNoErrors, inTheFight, pastPicks, pickPad, SPEED, setSpeed, shotIn, state, until, type WW } from './harness';

/**
 * Her bag for a test of one move: things that leave no status, summon nobody and wind no coil. Left to the draw (item 218),
 * a thrown ICE froze the villain in the test's place, TUG's rope lay beside the serpent, and a bag of dizzy stars and ice kept
 * him from ever being free of a status, so the battle ran out.
 */
const PLAIN = '&fetched=hat,box,cup,log';

/** The word, cast by her hero at `mult` times its power, leaves its status on the villain; cast again if a choice cut into it. */
async function leaves(page: Page, word: string, mult: number, status: string): Promise<void> {
  const landed = await inTheFight(page, async () => {
    const end = await castLands(page, word, mult, status);
    expect(end, `${word} at ${mult} leaves ${status}`).not.toBe('missed');
    return end === 'landed';
  });
  expect(landed, `${word} landed before the battle ended`).toBe(true);
}

/**
 * The Crushing Coil cast now, and every frame of it till it is gone or the fight stops (a choice): `held` is how long that was
 * on the fight's clock (s), `middle` the frames it lay in the middle of her side, `wrong` what was not as drawn. Null: nobody holds it.
 */
function watchCoil(page: Page): Promise<{ held: number; frames: number; middle: number; wrong: string[] } | null> {
  return page.evaluate(
    () =>
      new Promise((done) => {
        const ww = (window as unknown as WW).__ww;
        const depths = ww.cast('crushing_coil');
        if (!depths) return done(null);
        const under = Math.min(...depths);
        const from = ww.state().battle!.t;
        const wrong = new Set<string>();
        const out = { held: 0, frames: 0, middle: 0 };
        const look = (): void => {
          const b = ww.state().battle!;
          const body = ww.named('coil_body');
          const head = ww.named('coil_head');
          if (b.phase !== 'fight' || !body.length) return done({ ...out, wrong: [...wrong] });
          out.held = b.t - from;
          out.frames++;
          // Other coils may be out: the AI's own cast, and her words' round the villain (TUG's rope has no head, SNAKE has one).
          if (!head.length) wrong.add('no head');
          for (const h of head) if (!body.some((o) => o.x === h.x && o.y === h.y)) wrong.add('a head with no body');
          for (const o of [...body, ...head]) {
            if (o.type !== 'Graphics') wrong.add(`a ${o.type}`);
            if (o.depth >= under) wrong.add(`at depth ${o.depth}, a fighter at ${under}`);
          }
          const middle = b.heroSpan ? (b.heroSpan[0] + b.heroSpan[1]) / 2 : NaN;
          if (head.some(({ x }) => Math.abs(x - middle) < 40)) out.middle++;
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
  );
}

// Hunt 12, M81 (Matt's call (a)): Evil Jormungandr's Crushing Coil was 26 flat discs at effect depth, over the
// heroes' faces and speech bubbles. It is a serpent now: one drawn, tapered body and a head, under the fighters.
test('M81: the Crushing Coil is one drawn serpent, body and head, under the fighters', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, `?scene=battle&part=1&nojourney=1&villain=jormungandr&fight=brawl${PLAIN}`);
  await pastPicks(page);
  // Cast in a stretch of fight and watched every frame in the page till it is gone, and cast again if a choice cut in before
  // it was tight (item 218: by the wall clock, the shot alone could outlast its 3 s on a busy machine).
  const watched = await inTheFight(page, async () => {
    await setSpeed(page, 1);
    const [seen] = await Promise.all([watchCoil(page), page.waitForTimeout(1500).then(() => shotIn('m81')(page, 'crushing_coil'))]);
    expect(seen, 'Evil Jormungandr holds the Crushing Coil').not.toBeNull();
    expect(seen!.wrong, 'one drawn body and one head a cast, under every fighter').toEqual([]);
    if (seen!.held < 1.4) {
      await setSpeed(page, SPEED);
      return false;
    }
    // Round their feet, wherever they go: most frames, since it follows one behind and a hero can leap 200 px in a slow one.
    expect(seen!.middle, `frames the coil lay in the middle of her side, of ${seen!.frames}`).toBeGreaterThan(seen!.frames / 2);
    return true;
  });
  expect(watched, 'a whole coil before the battle ended').toBe(true);
  // Gone when it ends (3 s of the fight's clock), or out of sight at once if a move choice freezes the fight first.
  await expect.poll(() => page.evaluate(() => (window as unknown as WW).__ww.named('coil_body').filter((o) => o.visible).length), { timeout: 10_000 }).toBe(0);
  expectNoErrors(errors);
});

// Item 198: SHRINK is the one effect with a status of its own (`tiny`).
test('SHRINK: the villain goes small for a moment, then is his own size again', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, `?scene=battle&part=1&nojourney=1&villain=jormungandr&fight=brawl${PLAIN}`);
  await pastPicks(page);
  expect(await inTheFight(page, async () => true), 'a stretch of fight').toBe(true);
  const s = await state(page);
  await setSpeed(page, 1);
  const tall = (box: number[]) => box[3]! - box[1]!;
  const before = tall(s.battle!.villains[0]!.box);
  // One cast is enough: part 1's villain shrugs off half the other statuses, never this one.
  await leaves(page, 'shrink', 1, 'tiny');
  // Status and height in one look, and any frame of it: a hit's stretch can read tall once.
  await until(page, (st) => st.battle?.villains[0]?.status === 'tiny' && tall(st.battle.villains[0]!.box) < before * 0.6, 5_000, 'shrunk');
  await shotIn('198')(page, 'shrink');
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
  await boot(page, `?scene=battle&part=2&nojourney=1&villain=meryl&fight=archery_contest${PLAIN}`);
  await pastPicks(page);
  await setSpeed(page, 2);
  await leaves(page, 'sand', 1.3, 'stun');
  expectNoErrors(errors);
});

// Hunt 14: a fetched thing's or a rune's breath reached 590 px and a super's 805; across a wide brawl she stands farther.
test('a breath reaches a villain on the far side of a brawl', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  await boot(page, `?scene=battle&part=2&battle=short&nojourney=1&villain=tiamat&fight=brawl${PLAIN}`);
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
  // At its full length (item 218): a short battle was over before a stretch of fight came that no choice cut into.
  await boot(page, `?scene=battle&part=1&nojourney=1&villain=jormungandr&fight=brawl${PLAIN}`);
  await pastPicks(page);
  // Every shrug drawn (the roll is under a half), so only a sure status gets through. Never one fixed number: Phaser
  // makes its texture ids with it, and two alike lose a text its canvas.
  await page.evaluate(() => {
    const roll = Math.random;
    Math.random = () => 0.2 + 0.25 * roll();
  });
  expect(await inTheFight(page, async () => true), 'a stretch of fight').toBe(true);
  await setSpeed(page, 1);
  // Never on him from the cast itself. One she has just read (`sure`: a thing from her bag, thrown meanwhile) may be, and
  // was taken for it (item 218).
  const ordinary = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        const ww = (window as unknown as WW).__ww;
        ww.cast('freeze', 1);
        const from = performance.now();
        let n = 0;
        const look = (): void => {
          const v = ww.state().battle?.villains[0];
          if (v?.status === 'freeze' && !v.sure) n++;
          if (performance.now() - from > 1200) done(n);
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
  );
  expect(ordinary, 'frames an ordinary freeze was on him: it is shrugged off').toBe(0);
  await leaves(page, 'freeze', 2.4, 'freeze');
  expectNoErrors(errors);
});
