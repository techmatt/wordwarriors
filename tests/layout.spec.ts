/**
 * The dialogue box never sits over the thing its line sends her to (item 039),
 * checked with the bug-hunt checker's own probe and layout check
 * (`src/qa/probe.ts`, `tests/qa/checks.ts`): the hub's circle as "Stand in the
 * circle..." plays (and the gift's card under it, item 089), the word machine's
 * tiles as "Walk on a letter..." plays.
 * Both things pop in as their line starts, which is how the box came to cover them.
 * Untagged (`npm run test:browser`) since item 061 (5-6 s each at clock speed 5).
 */

import { test, expect } from '@playwright/test';

import { HUB } from '../content/house/house';
import { boot, collectErrors, expectNoErrors, press, shotIn, until, setSpeed } from './harness';
import { coverIssues, inter, type Layout } from './qa/checks';
import { qaLayout as layout } from './qa/probe';

/** The box's word texts as one rectangle: left, top, right, bottom. */
function boxOf(l: Layout): [number, number, number, number] | null {
  const words = l.texts.filter((t) => t.depth >= l.hudDepth && /[A-Z]/.test(t.text));
  if (!words.length) return null;
  return [Math.min(...words.map((t) => t.b[0])), Math.min(...words.map((t) => t.b[1])), Math.max(...words.map((t) => t.b[2])), Math.max(...words.map((t) => t.b[3]))];
}

test('hub: "find ZAP!" and the circle line keep the box off the two spots, their words and the gift\'s card', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=house&nojourney=1&qa=1');
  await until(page, (st) => st.scene === 'Hub' && /_gift_word_/.test(st.voice.speaking ?? ''), 90_000, 'the reveal');
  // Real speed for the short lines looked at.
  await setSpeed(page, 1);
  await until(page, (st) => /_find_move_/.test(st.voice.speaking ?? ''), 90_000, 'the find line');
  const pads = (await until(page, (st) => Boolean(st.episode.house.gifts), 5_000, 'the two words')).episode.house.gifts!;
  const check = async (what: string): Promise<void> => {
    await page.waitForTimeout(300);
    const l = await layout(page);
    const box = boxOf(l);
    expect(box, `${what} is captioned`).not.toBeNull();
    const cy = HUB.gifts[0].y;
    expect(box![3] < cy - 230 || box![1] > cy, `box ${box} clear of the spots`).toBe(true);
    for (const w of pads) {
      const board = l.texts.find((t) => t.scene === 'Hub' && t.text === w.toUpperCase());
      expect(board, `the board ${w}`).toBeTruthy();
      const boxes = l.covers.filter((c) => c.scene === 'Hub' && c.kind === 'dialogue');
      expect(boxes.length, 'the dialogue box').toBeGreaterThan(0);
      expect(boxes.reduce((n, c) => n + inter(c.b, board!.b), 0), `${w} under the box`).toBe(0);
    }
    expect(coverIssues(l, 'Hub')).toEqual([]);
  };
  await check('find');
  await shotIn('207')(page, 'hub-gift');
  await until(page, (st) => !st.voice.busy && !st.room?.locked, 20_000, 'quiet');
  // Yellow: how to take it, then what to find again.
  await press(page, 'yellow');
  await until(page, (st) => /^hub_\w+_circle$/.test(st.voice.speaking ?? ''), 10_000, 'the circle line');
  await check('the circle line');
  expectNoErrors(errors);
});

// Hunt 16: at three rows it hid both things and her between them.
test('hub: the story\'s longest last line keeps the box off the gift\'s two things and off her', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=house&ally=seraphina&nojourney=1&qa=1');
  await until(page, (st) => /^hub_seraphina_1_line2$/.test(st.voice.speaking ?? ''), 90_000, 'the line before');
  await setSpeed(page, 1);
  const s = await until(page, (st) => /^hub_seraphina_1_line3$/.test(st.voice.speaking ?? ''), 30_000, 'the last line');
  await page.waitForTimeout(300);
  const l = await layout(page);
  expect(coverIssues(l, 'Hub')).toEqual([]);
  const boxes = l.covers.filter((c) => c.scene === 'Hub' && c.kind === 'dialogue');
  expect(boxes.length, 'the dialogue box').toBeGreaterThan(0);
  const me = l.images.filter((i) => i.scene === 'Hub' && i.key === s.room!.player.art).sort((a, b) => b.b[3] - a.b[3])[0]!;
  expect(boxes.reduce((n, c) => n + inter(c.b, me.b), 0), 'her under the box').toBe(0);
  await shotIn('layout')(page, 'hub_last_line');
  expectNoErrors(errors);
});

test('word machine: "walk on a letter" keeps the box off the tiles', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=room&slot=a&game=word_machine&nojourney=1&qa=1');
  await until(page, (st) => st.scene === 'WordMachine' && /_machine_go$/.test(st.voice.speaking ?? ''), 90_000, 'the go line');
  await page.waitForTimeout(300);
  const l = await layout(page);
  const box = boxOf(l);
  expect(box, 'the go line is captioned').not.toBeNull();
  // The tiles stand in a row at y 640, about 130 px tall.
  expect(box![3] < 640 - 130, `box ${box} above the tiles`).toBe(true);
  expectNoErrors(errors);
});
