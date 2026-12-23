/**
 * Item 172: Meryl, riding her fox in battle, firing magic arrows, letters over her head.
 */

import { expect, test } from '@playwright/test';

import { DEPTH } from '../src/config';
import { SLOW, boot, playBattle, state, texts, until } from './harness';
import { qaLayout } from './qa/probe';

test('Meryl rides in the fight and her arrows spell letters over her head', async ({ page }) => {
  await boot(page, '?scene=battle&part=1&nojourney=1&ally=meryl&villain=tiamat&fight=brawl');
  await expect.poll(async () => (await state(page)).episode.ally, { timeout: 15_000 }).toBe('meryl');
  // A row of big tiles under the HUD: real text, a word of up to five units, every box a letter or two.
  const tiles = async () => (await texts(page)).filter((t) => t.text.length <= 2 && t.bounds[3] - t.bounds[1] >= 30 && t.bounds[1] > 60).map((t) => t.text);
  await expect.poll(async () => (await tiles()).length, { timeout: 40_000, intervals: [50] }).toBeGreaterThanOrEqual(2);
  for (const t of await tiles()) expect(t).toBe(t.toUpperCase());
});

// M91 (hunt 13, item 199): the cook-off's combo carries her behind the team's dish (only her head showed), and the judges' cards covered her letters.
test('in the cook-off Meryl off her spot is drawn over the station, and her letters over everything', SLOW, async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page, '?scene=battle&part=1&nojourney=1&ally=meryl&villain=tiamat&fight=cook_off&battle=short&qa=1', 4);
  await until(page, (s) => s.scene === 'Battle' && Boolean(s.battle), 30_000, 'the battle');
  let done = false;
  const play = playBattle(page, 1).finally(() => (done = true));
  const away: boolean[] = [];
  const letters: number[] = [];
  while (!done) {
    const s = await state(page);
    if (s.scene !== 'Battle') break;
    const l = await qaLayout(page);
    // Her card, the front one: a dash's afterimages wear her picture just behind her (item 202: read as her, they failed about one run in six).
    const her = l.images.filter((im) => im.scene === 'Battle' && im.key === 'char_meryl_good').sort((a, b) => b.depth - a.depth)[0];
    const station = l.images.filter((im) => im.scene === 'Battle' && im.key === 'prop_fight_cook_station').sort((a, b) => a.b[0] - b.b[0])[0];
    // Beside her hero on the dish's side: the combo.
    if (her && station && !s.battle?.choice && (her.b[0] + her.b[2]) / 2 > (station.b[0] + station.b[2]) / 2) away.push(her.depth > station.depth);
    for (const t of l.texts) if (t.group && /^[A-Z]{1,2}$/.test(t.text) && t.depth > DEPTH.hud) letters.push(t.depth);
    await page.waitForTimeout(15);
  }
  await play;
  expect(away.length, 'the combo took her past the station').toBeGreaterThan(0);
  // One sample may catch the frame between her passing the line and the stage's next update.
  expect(away.filter((over) => !over).length, `over the station: ${away.join(' ')}`).toBeLessThanOrEqual(1);
  expect(letters.some((d) => d > DEPTH.hud + 2), 'her letters over the banner').toBe(true);
});
