/**
 * The magic bedrooms (item 215): every room opens by URL, its showpiece and its own three toys
 * answer green at once, time after time, and it always comes back to rest with the door hers.
 * Which room an episode opens in is `tests/unit/bedrooms.test.ts`.
 */

import { test, expect, type Page } from '@playwright/test';

import { BEDROOMS, type ShowKind } from '../content/house/bedrooms';
import { boot, collectErrors, expectNoErrors, place, press, SLOW, stick, until, type WW, type WWState } from './harness';

/** Green at a spot that is ready, from just in front of it. */
async function play(page: Page, id: string): Promise<WWState> {
  const s = await until(page, (st) => Boolean(st.room?.bedroom) && !st.room!.locked && !st.room!.bedroom!.asleep && !st.room!.bedroom!.busy && !st.room!.bedroom!.riding && st.room!.spots.some((x) => x.id === id) && !st.room!.bedroom!.toys.some((t) => t.id === id && t.busy), 30_000, `${id} ready`);
  const spot = s.room!.spots.find((x) => x.id === id)!;
  await place(page, spot.x, spot.y + 24);
  await press(page, 'green');
  return s;
}

const SPOTS: Record<ShowKind, string[]> = { snow_globe: ['globe'], cauldron: ['cauldron'], robot: ['robot'], egg: ['egg'], jetpack: ['jetpack'], vine: ['vine'], carpet: ['carpet', 'lamp_magic'], clock: ['clock'] };

for (const b of BEDROOMS.filter((r) => r.show)) {
  test(`${b.id}: ten presses of its showpiece, its own toys, and out of the door`, SLOW, async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page, `?scene=bedroom&bedroom=${b.id}&nojourney=1`, 8);
    await until(page, (s) => s.room?.bedroom?.id === b.id, 30_000, 'the room');
    const spots = SPOTS[b.show!.kind]!;
    for (let i = 0; i < 10; i++) {
      const before = await play(page, spots[i % spots.length]!);
      // Taken at once, every time: never a dead state.
      await until(page, (s) => s.room!.bedroom!.turn === before.room!.bedroom!.turn + 1, 3000, `press ${i + 1} taken`);
    }
    // Her size and her feet are her own again before the door, whatever the show did.
    for (const o of b.objects.slice(0, 3)) {
      for (let i = 0; i < 2; i++) {
        await play(page, o.id);
        await until(page, (s) => s.room!.bedroom!.toys.find((t) => t.id === o.id)!.busy, 3000, `${o.id} answers`);
      }
    }
    await until(page, (s) => s.room!.round === 'bedroom:door' && !s.room!.bedroom!.busy && !s.room!.bedroom!.riding, 30_000, 'at rest');
    await play(page, 'door');
    await until(page, (s) => s.scene !== 'Bedroom', 15_000, 'the way out');
    expectNoErrors(errors);
  });
}

// A press the moment it is ready again: once it came before the snowman was there and stopped the game, and a mashed jetpack never landed.
for (const [id, spot] of [['ice_palace', 'globe'], ['hero_base', 'jetpack']] as const) {
  test(`${id}: mashing green breaks nothing, and she can always leave`, SLOW, async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page, `?scene=bedroom&bedroom=${id}&nojourney=1`, 3);
    await play(page, spot);
    await page.evaluate(() => {
      const w = window as unknown as WW & { __mash?: number };
      w.__mash = window.setInterval(() => w.__ww.input.press('green'), 60);
    });
    if (id === 'ice_palace') await until(page, (s) => s.room!.bedroom!.turn >= 5, 45_000, 'press after press taken');
    else {
      await until(page, (s) => s.room!.bedroom!.riding, 5000, 'she flies');
      await until(page, (s) => !s.room!.bedroom!.riding, 20_000, 'she lands, still mashing');
    }
    await page.evaluate(() => window.clearInterval((window as unknown as { __mash: number }).__mash));
    await until(page, (s) => s.room!.round === 'bedroom:door' && !s.room!.bedroom!.busy && !s.room!.bedroom!.riding, 30_000, 'at rest');
    await play(page, 'door');
    await until(page, (s) => s.scene !== 'Bedroom', 15_000, 'the way out');
    expectNoErrors(errors);
  });
}

test('she plays while the news is told, in her own room and on a ride; the door comes all the same', SLOW, async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=bedroom&bedroom=julia&nojourney=1', 3);
  // The first line after "Wake up!" is still to come or being told: a toy answers all the same.
  await until(page, (s) => s.room?.bedroom?.asleep === false, 30_000, 'out of bed');
  await play(page, 'drum');
  const at = await until(page, (s) => s.room!.bedroom!.toys.find((t) => t.id === 'drum')!.busy, 2000, 'the drum');
  expect(at.room!.round).not.toBe('bedroom:door');

  await boot(page, '?scene=bedroom&bedroom=hero_base&nojourney=1', 5);
  await until(page, (s) => Boolean(s.room?.bedroom), 30_000, 'the hero base');
  await play(page, 'jetpack');
  await until(page, (s) => s.room!.bedroom!.riding, 3000, 'she flies');
  await stick(page, -0.8, -0.8);
  const up = await until(page, (s) => s.room!.bedroom!.hero.rise > 60, 5000, 'she steers up');
  expect(up.room!.bedroom!.id).toBe('hero_base');
  await stick(page, 0, 0);
  await until(page, (s) => s.room!.round === 'bedroom:door' && !s.room!.bedroom!.riding && s.room!.bedroom!.hero.rise === 0, 30_000, 'down again, the door there');
  expectNoErrors(errors);
});
