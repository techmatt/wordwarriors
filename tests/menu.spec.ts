/**
 * The escape menu (item 225, src/menu/), a grown-up's: over every screen, with the game held still in the middle of a line and
 * of a question; only the mouse presses anything in it. One game by itself and home again: tests/sideTrip.spec.ts.
 */

import { expect, test, type Page } from '@playwright/test';

import { SLOW, boot, choose, collectErrors, dadLock, expectNoErrors, pickPad, place, setHidden, setSpeed, slideAcross, state, until, type WWState } from './harness';
import { click, keepOn, open, still } from './menu';

/** Every line heard in the page from now on: how far each got. */
interface Heard { id: string; from: number; to: number }
const listen = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __ww: { state(): WWState }; __heard: Heard[] };
    w.__heard = [];
    setInterval(() => {
      const { speaking, at } = w.__ww.state().voice;
      if (!speaking || at === null) return;
      const last = w.__heard.at(-1);
      if (last?.id === speaking && at >= last.to) last.to = at;
      else w.__heard.push({ id: speaking, from: at, to: at });
    }, 15);
  });
const heard = (page: Page) => page.evaluate(() => (window as unknown as { __heard: Heard[] }).__heard);

/** A question is up and hers to answer: which, or null. */
function asking(s: WWState): string | null {
  const r = s.room;
  const c = s.battle?.choice;
  if (s.scene === 'Battle') return c?.open ? `${c.right}:${c.misses}` : null;
  if (!r || r.locked) return null;
  if (r.round === 'entry:find') return `grab:${r.grab!.word}`;
  if (r.sentence?.pass === 'find') return `sentence:${r.sentence.nth}`;
  if (r.machine?.phase === 'pick') return `machine:${r.machine.index}`;
  if (r.bridge?.phase === 'slide') return `bridge:${r.bridge.index}`;
  if (r.shifter?.phase === 'pick') return `shifter:${r.shifter.index}`;
  if (r.rhyme?.phase === 'pick') return `rhyme:${r.rhyme.index}`;
  if (s.scene === 'Hub' && r.spots.length) return r.round;
  return null;
}

/** Her answer to it, the right one. */
async function answer(page: Page, s: WWState): Promise<void> {
  if (s.scene === 'Battle') return pickPad(page, s.battle!.choice!.right);
  if (s.room!.bridge) {
    await slideAcross(page);
    await until(page, (x) => x.room?.bridge?.phase === 'pick' && !x.room.locked, 60_000, 'the far bank');
    return void (await choose(page, s.room!.bridge.word));
  }
  if (s.room!.machine) return void (await choose(page, `tile_${s.room!.machine.tiles.find((t) => t.makes === s.room!.machine!.word)!.letter}`));
  if (s.room!.grab) return void (await choose(page, `grab_${s.room!.grab.word}`));
  if (s.scene === 'Hub') return void (await choose(page, s.room!.spots[0]!.id));
  await choose(page);
}

/** Screens, by the URL that opens each, and the way on from there; `asks`: there is a question on it; `silent`: nobody speaks there by themselves. */
const SCREENS: readonly { name: string; query: string; asks?: true; silent?: true; go?: (page: Page) => Promise<unknown> }[] = [
  { name: 'the title', query: '', silent: true },
  { name: 'the bedroom', query: '?scene=bedroom' },
  { name: 'the warm-up', query: '?scene=grab', asks: true },
  { name: 'the hub', query: '?scene=house', asks: true },
  { name: 'a sentence room', query: '?scene=room&slot=a', asks: true },
  { name: 'the word machine', query: '?scene=room&slot=a&game=word_machine', asks: true },
  { name: 'Charge the Spell', query: '?scene=room&slot=a&room=charge' },
  { name: 'the Stretchy Bridge', query: '?scene=room&slot=a&room=bridge', asks: true },
  { name: 'the Shape-Shifter', query: '?scene=room&slot=a&room=shifter', asks: true },
  { name: 'the rhyme room', query: '?scene=room&slot=a&room=rhyme', asks: true },
  { name: 'the attic', query: '?scene=room&slot=counter', asks: true },
  { name: 'the battle', query: '?scene=battle', asks: true },
  { name: 'a story fight', query: '?scene=battle&fight=smaug_story', asks: true },
  { name: 'the recap', query: '?scene=victory' },
  { name: 'the victory scene', query: '?scene=victory&ending=picnic' },
  { name: 'THE END', query: '?scene=theend', silent: true },
];

for (const { name, query, asks, silent } of SCREENS) {
  test(`${name}: under the menu everything stands still, ${silent ? '' : 'in the middle of a line'}${asks ? ' and of a question' : ''}, and goes on from there`, SLOW, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    await boot(page, query ? `${query}&nojourney=1` : '', 1, { voice: 'real' });
    await listen(page);
    if (silent) await until(page, (s) => s.scene === (query ? 'TheEnd' : 'Title'), 30_000, name).then(() => page.waitForTimeout(1500));
    else await until(page, (s) => (s.voice.at ?? 0) > 0.4, 60_000, 'a line begun');
    const was = still(await open(page));
    await page.waitForTimeout(1500);
    expect(still(await state(page))).toEqual({ ...was, menu: 'menu' });
    await keepOn(page);
    const line = was.speaking;
    if (line) {
      await until(page, (s) => s.voice.speaking !== line, 30_000, 'the end of the line');
      const all = (await heard(page)).filter((h) => h.id === line);
      expect(all, 'said once, from where it was').toHaveLength(1);
      expect(all[0]!.to).toBeGreaterThan(was.at!);
      expect((await state(page)).voice.history.filter((l) => l === line)).toHaveLength(1);
    }
    if (asks) {
      await setSpeed(page, 3);
      const s = await until(page, (x) => asking(x) !== null, 120_000, 'a question');
      await open(page);
      const held = still(await state(page));
      await page.waitForTimeout(3000);
      expect(still(await state(page))).toEqual(held);
      await keepOn(page);
      // The same question, or one a line of its own had closed for the moment the menu came up.
      const now = await until(page, (x) => asking(x) !== null, 30_000, 'the question again');
      expect(asking(now)).toBe(asking(s));
      await answer(page, now);
      await until(page, (x) => asking(x) !== asking(s), 60_000, 'answered');
    }
    // And a new game from here.
    await open(page);
    await click(page, 'New game');
    if ((await state(page)).menu === 'leave') await click(page, 'Leave it');
    await until(page, (s) => s.scene === 'Title' && s.menu === null, 30_000, 'the title');
    expectNoErrors(errors);
  });
}

/** An Xbox pad of the test's own, plugged in before the page opens. */
const plugPad = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __pad: { down: number[]; x: number; y: number } };
    w.__pad = { down: [], x: 0, y: 0 };
    const look = () => ({
      id: 'Xbox 360 Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(),
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: w.__pad.down.includes(i), touched: false, value: w.__pad.down.includes(i) ? 1 : 0 })),
      axes: [w.__pad.x, w.__pad.y, 0, 0],
    });
    Object.defineProperty(navigator, 'getGamepads', { value: () => [look(), null, null, null], configurable: true });
  });
const setPad = (page: Page, to: { down?: number[]; x?: number; y?: number }) => page.evaluate((v) => void Object.assign((window as unknown as { __pad: object }).__pad, v), to);

test('only the mouse: no key and no controller presses anything in it, or behind it, nor opens it; under dad lock too', async ({ page }) => {
  const errors = collectErrors(page);
  await plugPad(page);
  await boot(page, '?scene=house&nojourney=1');
  await until(page, (s) => s.room?.round === 'hub:1:circle' && !s.room.locked, 60_000, 'the hub');
  // Every button of the controller but green, which would only choose: the menu stays shut.
  for (let b = 1; b < 17; b++) {
    await setPad(page, { down: [b] });
    await page.waitForTimeout(50);
    await setPad(page, { down: [] });
    await page.waitForTimeout(30);
    expect((await state(page)).menu, `button ${b}`).toBeNull();
  }
  // Q is her red, and does nothing of the menu's.
  await page.keyboard.press('KeyQ');
  expect((await state(page)).menu).toBeNull();
  await dadLock(page, true);
  await page.locator('#menu-gear').click();
  const was = still(await until(page, (s) => s.menu === 'menu', 10_000, 'the menu'));
  for (let b = 0; b < 17; b++) {
    await setPad(page, { down: [b], x: 1, y: 1 });
    await page.waitForTimeout(40);
    await setPad(page, { down: [], x: 0, y: 0 });
  }
  for (const k of ['Space', 'Enter', 'Tab', 'Enter', 'KeyQ', 'Digit0', 'Digit1', 'Digit2', 'Digit3', 'F2', 'F4', 'F9', 'Backquote', 'ArrowRight', 'ArrowDown', 'Enter']) await page.keyboard.press(k);
  await page.waitForTimeout(300);
  expect(still(await state(page))).toEqual(was);
  expect(await dadLock(page)).toBe(true);
  await dadLock(page, false);
  // Green held as it closes is not a press: she stands on the circle, and the gift is not taken.
  await keepOn(page);
  const s = await until(page, (x) => x.room?.round === 'hub:1:circle' && !x.room.locked, 60_000, 'the circle');
  const circle = s.room!.spots.find((sp) => sp.id === 'circle')!;
  await place(page, circle.x, circle.y + 12);
  await open(page);
  await setPad(page, { down: [0] });
  await page.keyboard.press('Escape');
  await until(page, (x) => x.menu === null, 10_000, 'the menu closed');
  await page.waitForTimeout(500);
  expect((await state(page)).room!.round).toBe('hub:1:circle');
  await setPad(page, { down: [] });
  await until(page, (x) => !x.room!.locked, 30_000, 'the room listening');
  await place(page, circle.x, circle.y + 12);
  await setPad(page, { down: [0] });
  await until(page, (x) => x.room?.round !== 'hub:1:circle', 30_000, 'the circle taken');
  expectNoErrors(errors);
});

test('opened and closed fast, over and over, in the middle of a line: no sound under the menu, and the line said once', async ({ page }) => {
  await boot(page, '?scene=house&nojourney=1', 1, { voice: 'real' });
  await listen(page);
  const { voice } = await until(page, (s) => (s.voice.at ?? 0) > 0.3, 30_000, 'a line begun');
  for (let i = 0; i < 12; i++) await page.keyboard.press('Escape', { delay: i % 3 === 0 ? 30 : 0 });
  // Twelve presses, so it is shut: once more, and it stands.
  const was = await open(page);
  await page.waitForTimeout(700);
  const now = await state(page);
  expect([now.voice.speaking, now.voice.at]).toEqual([was.voice.speaking, was.voice.at]);
  expect(was.voice.speaking).toBe(voice.speaking);
  await keepOn(page);
  await until(page, (s) => s.voice.speaking !== voice.speaking, 30_000, 'the end of the line');
  expect((await heard(page)).filter((h) => h.id === voice.speaking)).toHaveLength(1);
});

test('the menu and a hidden tab: the sound waits for both; and Esc leaves the grown-ups page, as it did', async ({ page }) => {
  await boot(page, '?scene=house&nojourney=1', 1, { voice: 'real' });
  await until(page, (s) => (s.voice.at ?? 0) > 0.3, 30_000, 'a line begun');
  const { voice } = await open(page);
  await setHidden(page, true);
  await page.waitForTimeout(400);
  await setHidden(page, false);
  await page.waitForTimeout(1200);
  const now = await state(page);
  expect([now.menu, now.voice.speaking]).toEqual(['menu', voice.speaking]);
  expect(now.voice.at! - voice.at!).toBeLessThan(0.1);
  await keepOn(page);
  await until(page, (s) => s.voice.speaking !== voice.speaking, 30_000, 'the end of the line');
  await open(page);
  await click(page, 'Grown-ups page');
  await until(page, (s) => s.scene === 'Parent', 10_000, 'the grown-ups page');
  await expect(page.locator('#menu-gear')).toBeHidden();
  // A finger's tap: the page looks at its keys once a frame.
  await page.keyboard.press('Escape', { delay: 90 });
  const back = await until(page, (s) => s.scene === 'Hub', 10_000, 'the hub again');
  expect(back.menu).toBeNull();
});

test('the window resized under the menu: the gear is in the corner of the picture once it closes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await boot(page, '?scene=house&nojourney=1');
  await until(page, (s) => s.scene === 'Hub', 30_000, 'the hub');
  await page.waitForTimeout(200);
  await open(page);
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.waitForTimeout(200);
  await keepOn(page);
  await page.waitForTimeout(200);
  const canvas = (await page.locator('#game canvas').boundingBox())!;
  const gear = (await page.locator('#menu-gear').boundingBox())!;
  expect(canvas.width).toBeCloseTo(1000, 0);
  expect(gear.y + gear.height).toBeLessThan(canvas.y + canvas.height);
  expect(gear.y + gear.height).toBeGreaterThan(canvas.y + canvas.height - 20);
});

test('the gear stands in the bottom left corner, the dad lock badge beside it', async ({ page }) => {
  await boot(page, '?scene=house&nojourney=1');
  await until(page, (s) => s.scene === 'Hub', 30_000, 'the hub');
  await dadLock(page, true);
  const gear = (await page.locator('#menu-gear').boundingBox())!;
  const badge = (await page.locator('#dad-lock').boundingBox())!;
  const canvas = (await page.locator('canvas').boundingBox())!;
  expect(gear.x - canvas.x).toBeLessThan(16);
  expect(canvas.y + canvas.height - gear.y - gear.height).toBeLessThan(16);
  expect(badge.x).toBeGreaterThanOrEqual(gear.x + gear.width);
  expect(Math.abs(badge.y + badge.height - gear.y - gear.height)).toBeLessThan(12);
});
