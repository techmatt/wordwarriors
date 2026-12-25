/**
 * Evil Julia's mirror match (item 219), beyond the whole episode in `villains.spec.ts`: what hunt 16 found
 * wrong with her as a reflection.
 */

import { test, expect } from '@playwright/test';

import { boot, collectErrors, expectNoErrors, moveOpen, pickPad, until, type WW, type WWState } from './harness';

const moves = (s: WWState) => s.battle!.stage.moves as string[];

test('a pig thrown at Evil Julia is seen first, and her costume\'s move comes after it, never from the pig', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&villain=julia&look=shadow&fetched=pig&seed=1', 4);
  const gift = await until(page, moveOpen, 60_000, 'the gift');
  await pickPad(page, gift.battle!.choice!.right);
  await until(page, (s) => s.battle?.choice?.open === true && s.battle.choice.kind === 'throw', 60_000, 'the throw');
  // Every frame from the throw: how many of her moves she had called as the pig landed, and what she was at each call.
  await page.evaluate(() => {
    const w = window as unknown as WW & { __seen: { landed: number | null; calls: (string | null)[]; from: number } };
    const now = () => {
      const b = w.__ww.state().battle!;
      return { moves: (b.stage.moves as string[]).length, status: b.villains[0]!.status };
    };
    w.__seen = { landed: null, calls: [], from: now().moves };
    const look = () => {
      if (w.__ww.state().scene !== 'Battle') return;
      const { moves: n, status } = now();
      if (status === 'pig') w.__seen.landed ??= n;
      while (w.__seen.calls.length < n - w.__seen.from) w.__seen.calls.push(status);
      requestAnimationFrame(look);
    };
    look();
  });
  await pickPad(page, 'pig');
  const before = moves(await until(page, (s) => s.battle?.villains[0]?.status === 'pig', 30_000, 'a pig')).length;
  await until(page, (s) => moves(s).length > before, 30_000, 'her move');
  const seen = await page.evaluate(() => (window as unknown as { __seen: { landed: number; calls: (string | null)[]; from: number } }).__seen);
  expect(seen.landed, 'her move called before the pig landed').toBe(seen.from);
  expect(seen.calls[0], 'what she was as she called it').toBeNull();
  expectNoErrors(errors);
});

test('Julia jumping as a choice opens: her reflection comes down with her', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&villain=julia&look=shadow&fetched=net,fan&seed=2', 3);
  await page.evaluate(() => {
    const w = window as unknown as WW & { __jumps: number; __hung: number[] };
    w.__jumps = 0;
    w.__hung = [];
    let open = false;
    // Up in the air whenever the fight is on: jump after jump, till a choice opens.
    setInterval(() => {
      const b = w.__ww.state().battle;
      if (!b) return;
      const up = b.stage.up as number;
      if (!b.choice?.open) {
        if (up > 20) w.__jumps++;
        if (!b.choice) w.__ww.input.press('green');
        open = false;
      } else if (!open) {
        open = true;
        w.__hung.push(up);
      }
    }, 30);
  });
  for (let i = 0; i < 4; i++) {
    const s = await until(page, (x) => Boolean(x.battle?.choice?.open), 60_000, `choice ${i + 1}`);
    await page.waitForTimeout(150);
    await pickPad(page, s.battle!.choice!.right);
    await until(page, (x) => !x.battle?.choice, 30_000, 'closed');
  }
  const { jumps, hung } = await page.evaluate(() => {
    const w = window as unknown as { __jumps: number; __hung: number[] };
    return { jumps: w.__jumps, hung: w.__hung };
  });
  expect(jumps, 'she copied some jumps').toBeGreaterThan(3);
  expect(hung.length).toBeGreaterThanOrEqual(4);
  expect(Math.max(...hung), 'how high she hung as each choice opened').toBeLessThan(5);
  expectNoErrors(errors);
});
