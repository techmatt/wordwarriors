/**
 * F9, the grown-ups page, at awkward moments: it opens from a battle and comes back to it (hunt 11,
 * fix 145's guard), and it is ignored in a fade that is already on its way out (the battle's, hunt 10;
 * the recap's and the debug room's door, hunt 4, fixes 86-88). Gathered in item 202 from the hunt specs.
 * F9 in a minigame is that game's spec's.
 */

import { test, expect, type Page } from '@playwright/test';

import { BATTLE_SPEED, boot, choose, collectErrors, debugTagShown, expectNoErrors, pickPad, press, state, until, type WW, type WWState } from './harness';

const music = async (page: Page) => (await state(page)).music;

test('F9 in a battle opens the grown-ups page, and F9 there comes back to the battle', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&cast=default&battle=short', BATTLE_SPEED);
  await until(page, (st) => Boolean(st.battle?.choice?.open), 90_000, 'the first move choice');
  await page.keyboard.press('F9');
  await until(page, (st) => st.scene === 'Parent', 20_000, 'the grown-ups page');
  await page.keyboard.press('F9');
  const back = await until(page, (st) => st.scene === 'Battle' && Boolean(st.battle), 30_000, 'back in the battle');
  expect(back.battle!.fading).toBe(false);
  expectNoErrors(errors);
});

test("F9 in the battle's closing fade does not play the finished fight again (the rooms and scenes already guard it)", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&cast=default&battle=short', BATTLE_SPEED);
  // Its moves picked for her until the fight ends and fades.
  for (;;) {
    const s = await until(page, (st) => Boolean(st.battle?.choice?.open) || st.battle?.phase === 'end', 90_000, 'a choice or the end');
    if (s.battle?.phase === 'end') break;
    await pickPad(page, s.battle!.choice!.right);
    await until(page, (st) => !st.battle?.choice, 30_000, 'choice closed');
  }
  // Pressed from the page, on the first frame of the fade, and still fading two frames on (item 202): it lasts 60 ms
  // at the battle clock, a press from here could land in the next scene, where F9 opens the page, rightly.
  const during = await page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const ww = (window as unknown as WW).__ww;
        const fading = () => (ww.state() as WWState).battle?.fading === true && (ww.state() as WWState).scene === 'Battle';
        const key = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { key: 'F9', code: 'F9', keyCode: 120, bubbles: true, cancelable: true }));
        const watch = () => {
          if (!fading()) return void requestAnimationFrame(watch);
          key('keydown');
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const still = fading();
            key('keyup');
            resolve(still);
          }));
        };
        watch();
      }),
  );
  expect(during, 'F9 went down while the fade ran').toBe(true);
  const next = await until(page, (st) => st.scene !== 'Battle', 30_000, 'the next scene');
  expect(next.scene, 'on to the next step, not the grown-ups page').not.toBe('Parent');
  expectNoErrors(errors);
});

test('F9 as the recap fades out is ignored: the victory scene comes, not the recap again, then THE END', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=victory&nojourney=1&read=bed,hat');
  await until(page, (s) => s.scene === 'Victory', 60_000, 'the recap');
  await expect.poll(() => page.evaluate(() => {
    const ww = (window as unknown as WW).__ww;
    ww.hush();
    return (ww.state() as WWState).recapDone;
  }), { timeout: 60_000 }).toBe(true);
  await press(page, 'green');
  await page.keyboard.press('F9');
  await until(page, (s) => s.scene === 'Ending', 15_000, 'the victory scene');
  await page.keyboard.press('F2');
  await until(page, (s) => s.scene === 'TheEnd', 15_000, 'THE END');
  // And from THE END the grown-ups page and back: THE END with its music.
  expect(await music(page)).toBe('title');
  await page.keyboard.press('F9');
  await until(page, (s) => s.scene === 'Parent', 10_000, 'the grown-ups page');
  expect(await music(page)).toBeNull();
  await page.keyboard.press('F9');
  await until(page, (s) => s.scene === 'TheEnd', 15_000, 'THE END again');
  expect(await music(page)).toBe('title');
  expectNoErrors(errors);
});

test("F9 as the debug room's door fades out is ignored: on to the next step, debug off", async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=house&nojourney=1');
  await until(page, (s) => s.scene === 'Hub' && Boolean(s.room?.player), 30_000, 'hub');
  await page.keyboard.press('Digit0');
  await until(page, (s) => s.scene === 'Debug' && (s.room?.spots.length ?? 0) > 0 && !s.room!.locked, 30_000, 'debug room');
  await choose(page, 'debug:door');
  await page.keyboard.press('F9');
  const s = await until(page, (st) => st.scene !== 'Debug' && st.scene !== 'Wait', 15_000, 'out the door');
  expect(s.scene).not.toBe('Parent');
  expect(s.step.kind).toBe('battle');
  expect(await debugTagShown(page)).toBe(false);
  expectNoErrors(errors);
});
