/**
 * The later allies' cards in choice mode: good Smaug (item 194) and good Kronos (item 200), villains only
 * before. Each is offered, picked, never the villain card too, and the episode starts with exactly the picks.
 * Their whole episodes, and good Jormungandr's and Bavmorda's, are tests/villains.spec.ts's (item 202:
 * tests/episodeVillains.ts pairs them with a villain each). Every ally × villain pair is `pairs.spec.ts` (`WW_PAIRS=smaug`).
 */

import { test, expect } from '@playwright/test';

import { ACTIVE_CAST } from '../src/config';
import { boot, choose, collectErrors, expectNoErrors, press, until } from './harness';

test('good Smaug: his card in choice mode, and the episode starts with him and the villain she picked', async ({ page }) => {
  const errors = collectErrors(page, { voice: true });
  await boot(page, '?seed=194&nojourney=1');
  await until(page, (s) => s.scene === 'Title', 30_000, 'title');
  await page.waitForTimeout(300);
  await press(page, 'blue');
  const allies = await until(page, (s) => s.scene === 'Pick' && s.episode.choice && s.step.kind === 'pick' && s.step.what === 'ally' && !s.room?.locked, 30_000, 'the ally pick');
  const spots = allies.room!.spots;
  expect(spots.map((x) => x.id)).toContain('smaug');
  expect(spots.map((x) => x.id)).toContain('jormungandr');
  expect(spots.map((x) => x.id)).toContain('tiamat');
  // Every card on the screen, and none over its neighbour (item 208: seventeen, nine on a row, their pictures smaller).
  expect(spots.length).toBe(ACTIVE_CAST.allies.length);
  for (const x of spots) expect(x.x > 60 && x.x < 1220, `${x.id} at ${x.x}`).toBe(true);
  for (const a of spots) for (const b of spots) if (a !== b && a.y === b.y) expect(Math.abs(a.x - b.x), `${a.id} and ${b.id}`).toBeGreaterThanOrEqual(135);
  await choose(page, 'smaug');
  const villains = await until(page, (s) => s.scene === 'Pick' && s.step.kind === 'pick' && s.step.what === 'villain' && !s.room?.locked, 30_000, 'the villain pick');
  // Never her ally and her villain at once.
  expect(villains.room!.spots.map((x) => x.id)).not.toContain('smaug');
  expect(villains.room!.spots.map((x) => x.id)).toContain('rilla');
  await choose(page, 'jormungandr');
  const s = await until(page, (x) => x.scene === 'Bedroom', 30_000, 'the bedroom');
  expect(s.episode.ally).toBe('smaug');
  expect(s.episode.villain).toBe('jormungandr');
  expectNoErrors(errors);
});

test('good Kronos (item 200): picked from his card, never the villain card too', async ({ page }) => {
  const errors = collectErrors(page, { voice: true });
  await boot(page, '?seed=200&nojourney=1');
  await until(page, (s) => s.scene === 'Title', 30_000, 'title');
  await page.waitForTimeout(300);
  await press(page, 'blue');
  await until(page, (s) => s.scene === 'Pick' && s.step.kind === 'pick' && s.step.what === 'ally' && !s.room?.locked, 30_000, 'the ally pick');
  await choose(page, 'kronos');
  const villains = await until(page, (s) => s.scene === 'Pick' && s.step.kind === 'pick' && s.step.what === 'villain' && !s.room?.locked, 30_000, 'the villain pick');
  const ids = villains.room!.spots.map((x) => x.id);
  expect(ids).not.toContain('kronos');
  expect(ids).toContain('bavmorda');
  await choose(page, 'bavmorda');
  const s = await until(page, (x) => x.scene === 'Bedroom', 30_000, 'the bedroom');
  expect(s.episode.ally).toBe('kronos');
  expect(s.episode.villain).toBe('bavmorda');
  expectNoErrors(errors);
});
