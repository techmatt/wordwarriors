/**
 * What the bug-hunt checker does to an episode beside playing it: a busy child, dad lock, the grown-ups page, a reload,
 * debug mode, the mash at THE END, a hidden tab, a resized window, a bad network.
 */

import type { Page } from '@playwright/test';

import { choose, debugTagShown, driver, playRoom, press, setHidden, state, toTheEnd, until, type WWState } from '../harness';
import { onlyLineVariants, storeChanges } from './checks';
import { qaSince } from './probe';
import { serial, store, type Recorder } from './recorder';
import type { Point, Scenario } from './scenarios';

/**
 * Hunt 13: the busy child holds off while the episode stands at the title or in choice mode's picks
 * (`episode` and `playPicks` set it): blue at the title is choice mode's door and red on the first pick
 * the way back, both the grown-up's. Held from boot, so the first press cannot beat the title.
 */
export const mashHold = { title: true };

/** How often a busy child presses something (real ms). */
const MASH_MS = 650;
/** Hunt 13's keyboard masher (`keys`): every letter, the digits a child's peck may reach that are hers, Shift, Tab. */
const KEYS_MASHED = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => `Key${c}`).concat(['Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Shift', 'Tab']);

/**
 * A busy child (item 069): blue, red and yellow in turn every `MASH_MS`
 * beside the driver, all episode, until `stop()`. Never green: green is the
 * driver's (her answers), and a stray green near a thing would answer for her.
 */
export function busyChild(page: Page, keys = false): { stop(): Promise<void> } {
  let on = true;
  const loop = (async () => {
    for (let n = 0; on; n++) {
      const b = (['blue', 'red', 'yellow'] as const)[n % 3]!;
      // Hunt 13: hunt-and-peck between the buttons (A-Z belongs to spelling; 3 is blue, Tab yellow; never 0, 1, 2:
      // debug mode and Dad's buttons are a grown-up's).
      // Not at the title: blue there is choice mode's door now (item 174), the grown-up's (hunt 13's finding).
      if (mashHold.title) {
        await page.waitForTimeout(MASH_MS).catch(() => undefined);
        continue;
      }
      if (keys) {
        const k = KEYS_MASHED[(n * 7) % KEYS_MASHED.length]!;
        if ((k !== 'Tab' && k !== 'Digit3') || driver.busy === 0) await page.keyboard.press(k).catch(() => undefined);
      }
      // Yellow waits while the driver answers (`driver` in the harness).
      if (b !== 'yellow' || driver.busy === 0) await press(page, b).catch(() => undefined);
      await page.waitForTimeout(MASH_MS).catch(() => undefined);
    }
  })();
  return {
    stop: async () => {
      on = false;
      await loop;
    },
  };
}

/**
 * Dad lock (item 038) in a room: lock, press green and yellow, check the round
 * and the room did not move, unlock. Returns an issue when a press got through.
 */
export async function dadLockProbe(page: Page, rec: Recorder): Promise<void> {
  const before = await until(page, (st) => Boolean(st.room && !st.room.locked), 60_000, 'room listening');
  await page.keyboard.press('Backquote');
  await rec.capture('dadlock_on');
  for (let i = 0; i < 3; i++) {
    await press(page, 'green');
    await press(page, 'yellow');
    await page.waitForTimeout(400);
  }
  const after = await state(page);
  if (after.scene !== before.scene || after.room?.round !== before.room?.round || after.room?.sentence?.index !== before.room?.sentence?.index) {
    rec.add([{ kind: 'dadlock-leak', severity: 'bug', scene: before.scene, detail: `a press got through the dad lock: ${before.room?.round} -> ${after.room?.round}`, key: `dadlock:${before.scene}` }], rec.lastShot);
  }
  await page.keyboard.press('Backquote');
}

/** The games debug mode offers (item 086), taken in turn by the debug probe. */
const DEBUG_GAMES = ['sentence', 'word_machine', 'charge', 'bridge', 'shifter', 'rhyme'] as const;

/**
 * Item 089: minigame debug mode at a point. Key 0, a game from its pedestal
 * played through (it must come back checked off), key 0 back to the room; the
 * store and the episode must be as they were, and the DEBUG tag gone.
 */
async function debugProbe(page: Page, rec: Recorder, p: Point, game: (typeof DEBUG_GAMES)[number], log: Record<string, unknown>[]): Promise<void> {
  const before = await state(page);
  const was = await store(page);
  const ep = (s: WWState) => JSON.stringify([s.episode.read, s.episode.fetched, s.episode.house.done, s.episode.stepIndex]);
  const tag = () => debugTagShown(page);
  const bug = (kind: string, detail: string) => rec.add([{ kind, severity: 'bug', scene: before.scene, detail: `${p}: ${detail}`, key: `${kind}:${p}` }], rec.lastShot);
  await page.keyboard.press('Digit0');
  await until(page, (s) => s.scene === 'Debug' && (s.room?.spots.length ?? 0) > 0 && !s.room!.locked, 30_000, `the debug room from ${p}`);
  await rec.capture(`debug_${p}`);
  if (!(await tag())) bug('debug-tag', 'no DEBUG tag in the debug room');
  await choose(page, `debug:${game}`);
  await until(page, (s) => s.scene !== 'Debug' && s.scene !== 'Wait', 30_000, `${game} from its pedestal`);
  await playRoom(page, {});
  const d = await until(page, (s) => s.scene === 'Debug' && Boolean(s.room?.debug) && !s.room!.locked, 60_000, `back in the debug room after ${game}`);
  await rec.capture(`debug_done_${game}`);
  if (!d.room!.debug!.done.includes(game)) bug('debug-check', `${game} played through but its pedestal has no check (${d.room!.debug!.done.join(', ')})`);
  await page.keyboard.press('Digit0');
  const back = await until(page, (s) => s.scene !== 'Debug' && s.scene !== 'Wait' && Boolean(s.room?.player), 30_000, `back from debug to ${p}`);
  await page.waitForTimeout(500);
  const now = await store(page);
  const changed = storeChanges(was, now);
  log.push({ point: p, game, scene: before.scene, back: back.scene, changed, episode: [ep(before), ep(back)] });
  if (back.scene !== before.scene) bug('debug-return', `key 0 back came to ${back.scene}`);
  // Item 092: the room key 0 brings back starts again and says its opening line's next variant, a look.
  if (onlyLineVariants(changed)) rec.add([{ kind: 'debug-restart-line', severity: 'look', scene: before.scene, detail: `${p}: the room back from debug said its opening line again: ${changed.join(', ')}`, key: `debugline:${p}` }], rec.lastShot);
  else if (changed.length) bug('debug-leak', `a debug ${game} changed ${changed.join(', ')}`);
  if (ep(back) !== ep(before)) bug('debug-leak', `a debug ${game} changed the episode: ${ep(before)} -> ${ep(back)}`);
  if (await tag()) bug('debug-tag', 'the DEBUG tag stayed after debug mode was off');
}

/**
 * Item 089: at the recap and THE END, every button, Dad's 1, dad lock and F9 and
 * back mashed before Dad's 2: nothing may leave THE END but 2, nothing may
 * change the store; then 2 to the title.
 */
export async function endMash(page: Page, rec: Recorder, log: Record<string, unknown>[]): Promise<void> {
  await until(page, (s) => s.scene === 'Victory' || s.scene === 'Ending', 60_000, 'the recap');
  // During the recap: Dad's buttons and her own, which must not cut it short or skip THE END.
  for (const k of ['Digit2', 'Digit1', 'Digit0', 'Escape', 'Tab', 'Digit3']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(250);
  }
  const mid = await state(page);
  if (!['Victory', 'Ending', 'TheEnd'].includes(mid.scene)) rec.add([{ kind: 'end-leak', severity: 'bug', scene: 'Victory', detail: `a press during the recap left it for ${mid.scene}`, key: 'endleak:recap' }], rec.lastShot);
  if (mid.scene !== 'TheEnd') await toTheEnd(page);
  await until(page, (s) => s.scene === 'TheEnd', 30_000, 'THE END');
  await rec.capture('theend');
  const was = await store(page);
  for (const k of ['Space', 'Enter', 'Tab', 'Escape', 'Digit3', 'Digit1', 'Digit0', 'ArrowLeft', 'ArrowUp', 'Backquote', 'Backquote', 'KeyA']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(300);
    const s = await state(page);
    if (s.scene !== 'TheEnd') {
      rec.add([{ kind: 'end-leak', severity: 'bug', scene: 'TheEnd', detail: `${k} left THE END for ${s.scene}`, key: `endleak:${k}` }], rec.lastShot);
      log.push({ key: k, left: s.scene });
      return;
    }
  }
  await page.keyboard.press('F9');
  await until(page, (s) => s.scene === 'Parent', 20_000, 'the grown-ups page from THE END');
  await page.waitForTimeout(600);
  await page.keyboard.press('F9');
  const back = await until(page, (s) => s.scene !== 'Parent' && s.scene !== 'Wait', 30_000, 'back from the grown-ups page to THE END');
  await page.waitForTimeout(500);
  await rec.capture('theend_after_f9');
  if (back.scene !== 'TheEnd') rec.add([{ kind: 'parent-return', severity: 'bug', scene: 'TheEnd', detail: `F9 and back from THE END came back to ${back.scene}`, key: 'parentback:theend' }], rec.lastShot);
  const now = await store(page);
  const changed = storeChanges(was, now);
  log.push({ point: 'theend', back: back.scene, changed });
  if (changed.length) rec.add([{ kind: 'end-store', severity: 'bug', scene: 'TheEnd', detail: `presses at THE END changed ${changed.join(', ')}`, key: 'endstore' }], rec.lastShot);
  if (back.scene === 'TheEnd') {
    await until(page, (s) => Boolean(s.theEnd?.dad), 30_000, "THE END's Dad cue");
    await page.keyboard.press('Digit2');
  }
  await until(page, (s) => s.scene === 'Title', 30_000, 'the title again');
}

/** Where the episode stands, as far as a press could move it (item 080's dad lock probe). */
function where(s: WWState): string {
  const r = s.room;
  return JSON.stringify([s.scene, s.episode.stepIndex, r?.round, r?.sentence?.pass, r?.sentence?.index, r?.machine?.index, r?.machine?.phase, r?.grab?.phase, r?.grab?.misses, r?.charge?.phase === 'cast', r?.charge?.round, r?.bridge?.index, r?.bridge?.misses, r?.shifter?.index, r?.shifter?.misses, r?.rhyme?.index, r?.rhyme?.misses, s.battle?.choice?.misses, s.battle?.movePicks, s.episode.read.length]);
}

/** Thrown by the reload probe: the episode in play is gone, the next starts at the title. */
export class Reloaded extends Error {}

/**
 * Item 080's probes at a point of an episode: dad lock (every button pressed
 * while locked, nothing may move, lines started while locked are listed), the
 * grown-ups page and back (the same scene, the store untouched), a reload
 * (the store the same after it, the game back at the title).
 */
export function probes(page: Page, sc: Scenario, rec: Recorder, reloadAt: Point | null, log: Record<string, unknown>[]): (p: Point) => Promise<void> {
  let debugs = 0;
  return async (p) => {
    if (sc.debugAt?.includes(p)) await debugProbe(page, rec, p, DEBUG_GAMES[debugs++ % DEBUG_GAMES.length]!, log);
    if (sc.lockAll) {
      const before = await state(page);
      const t0 = (await qaSince(page, 0)).now;
      await page.keyboard.press('Backquote');
      for (const b of ['green', 'yellow', 'blue', 'red', 'green', 'yellow']) {
        await press(page, b);
        await page.waitForTimeout(300);
      }
      await page.waitForTimeout(2500);
      await rec.capture(`lock_${p}`);
      const after = await state(page);
      const said = (await qaSince(page, t0)).voice.map((v) => v.id);
      const badge = await page.evaluate(() => Boolean(document.getElementById('dad-lock')?.isConnected));
      log.push({ point: p, scene: before.scene, moved: where(after) !== where(before), before: where(before), after: where(after), said, badge });
      // The bedroom's wake-up, the warm-up's intro and the victory scene run on by themselves (W10): a look there.
      // So does the fight up to its frozen move choice (hunt 10): the choice opening, nothing picked, is not a press.
      const opened = Boolean(before.battle && !before.battle.choice && after.battle?.choice?.misses === 0 && after.battle.movePicks === before.battle.movePicks);
      const flows = p === 'bedroom' || p === 'entry' || p === 'victory' || p === 'ending' || opened;
      if (where(after) !== where(before)) rec.add([{ kind: flows ? 'dadlock-flow' : 'dadlock-leak', severity: flows ? 'look' : 'bug', scene: before.scene, detail: `${p}: ${where(before)} -> ${where(after)}`, key: `dadlock:${p}` }], rec.lastShot);
      if (!badge) rec.add([{ kind: 'dadlock-badge', severity: 'bug', scene: before.scene, detail: `${p}: no DAD LOCK badge while locked`, key: `dadbadge:${p}` }], rec.lastShot);
      await page.keyboard.press('Backquote');
    }
    if (sc.eraseAt?.includes(p)) {
      // Hunt 9: Dad erases all progress mid-episode (F9, F8 twice, back): the episode in play must go on.
      const before = await state(page);
      await page.keyboard.press('F9');
      await until(page, (s) => s.scene === 'Parent', 20_000, `the grown-ups page from ${p}`);
      await page.waitForTimeout(500);
      await page.keyboard.press('F8');
      await page.waitForTimeout(300);
      await page.keyboard.press('F8');
      await page.waitForTimeout(700);
      await rec.capture(`erase_${p}`);
      const erased = await state(page);
      await page.keyboard.press('F9');
      const back = await until(page, (s) => s.scene !== 'Parent' && s.scene !== 'Wait', 30_000, `back from erasing at ${p}`);
      log.push({ point: p, erased: true, scene: before.scene, back: back.scene, episodes: [before.progress.episodes, erased.progress.episodes] });
      if (back.scene !== before.scene) rec.add([{ kind: 'erase-return', severity: 'bug', scene: before.scene, detail: `${p}: erasing came back to ${back.scene}`, key: `eraseback:${p}` }], rec.lastShot);
    }
    if (sc.parentAll) {
      const before = await state(page);
      const was = await store(page);
      await page.keyboard.press('F9');
      await until(page, (s) => s.scene === 'Parent', 20_000, `the grown-ups page from ${p}`);
      await page.waitForTimeout(700);
      await rec.capture(`parent_${p}`);
      await page.keyboard.press('F9');
      const back = await until(page, (s) => s.scene !== 'Parent' && s.scene !== 'Wait', 30_000, `back from the grown-ups page to ${p}`);
      await page.waitForTimeout(500);
      const now = await store(page);
      const changed = storeChanges(was, now);
      log.push({ point: p, scene: before.scene, back: back.scene, changed });
      if (back.scene !== before.scene) rec.add([{ kind: 'parent-return', severity: 'bug', scene: before.scene, detail: `${p}: F9 and back came back to ${back.scene}`, key: `parentback:${p}` }], rec.lastShot);
      if (changed.length) rec.add([{ kind: 'parent-store', severity: 'look', scene: before.scene, detail: `${p}: the grown-ups page and back changed ${changed.join(', ')}`, key: `parentstore:${p}` }], rec.lastShot);
    }
    if (reloadAt === p) {
      await rec.capture(`reload_${p}`);
      // Read right before the reload: a live room (Charge's runes) records on its own meanwhile.
      const before = await state(page);
      const was = await store(page);
      // Bounded (hunt 7: one reload at hub part 2 never came back, and the scenario sat silent for its
      // whole 30-minute timeout; not seen again in a rerun): a hang is a stall with its shot.
      await page.reload({ timeout: 60_000 });
      await page.waitForFunction(() => Boolean((window as unknown as { __ww?: unknown }).__ww), undefined, { timeout: 60_000 });
      await page.mouse.click(20, 20);
      rec.reloaded();
      const s = await until(page, (st) => st.scene === 'Title', 60_000, `the title after reloading at ${p}`);
      const now = await store(page);
      const changed = storeChanges(was, now);
      log.push({ point: p, scene: before.scene, episodes: [before.progress.episodes, s.progress.episodes], bag: [before.progress.bag, s.progress.bag], changed, was, now });
      if (changed.length) rec.add([{ kind: 'reload-store', severity: 'look', scene: before.scene, detail: `${p}: a reload changed ${changed.join(', ')}`, key: `reloadstore:${p}` }]);
      throw new Reloaded(p);
    }
  };
}

/**
 * Item 080: the tab switched away and back every `HIDE_EVERY_MS` for `HIDE_MS`
 * (`setHidden`, the harness's: as a real tab switch tells the page).
 */
const HIDE_EVERY_MS = 9000;
const HIDE_MS = 2500;
export function hider(page: Page): { stop(): Promise<void>; count: () => number } {
  let on = true;
  let n = 0;
  const set = (h: boolean) => setHidden(page, h).catch(() => undefined);
  const loop = (async () => {
    while (on) {
      await page.waitForTimeout(HIDE_EVERY_MS).catch(() => undefined);
      if (!on) break;
      await set(true);
      n++;
      await page.waitForTimeout(HIDE_MS).catch(() => undefined);
      await set(false);
    }
  })();
  return { stop: async () => ((on = false), await loop, await set(false)), count: () => n };
}

/** Item 080: the window resized every `RESIZE_EVERY_MS` through these sizes. */
const RESIZE_EVERY_MS = 7000;
const SIZES = [[800, 600], [1920, 1080], [640, 900], [1024, 768], [1366, 640], [1280, 720]] as const;
export function resizer(page: Page): { stop(): Promise<void> } {
  let on = true;
  const loop = (async () => {
    for (let i = 0; on; i++) {
      await page.waitForTimeout(RESIZE_EVERY_MS).catch(() => undefined);
      const [width, height] = SIZES[i % SIZES.length]!;
      if (on) await serial(page, async () => (await page.setViewportSize({ width, height }), await page.waitForTimeout(150))).catch(() => undefined);
    }
  })();
  return { stop: async () => ((on = false), await loop, await page.setViewportSize({ width: 1280, height: 720 }).catch(() => undefined)) };
}

/** Item 080: voice and art fetches slowed by 0.3 to 1.5 s each (`slow`), or one in seven failing (`flaky`; never the voice manifest). */
export async function network(page: Page, kind: 'slow' | 'flaky', log: { failed: string[] }): Promise<void> {
  let n = 0;
  await page.route(/\/(voice-gen|art)\//, async (route) => {
    n++;
    const url = route.request().url();
    if (kind === 'flaky' && !url.endsWith('manifest.json') && n % 7 === 0) {
      log.failed.push(url.replace(/^.*?\/(voice-gen|art)\//, '$1/'));
      return route.abort('failed');
    }
    if (kind === 'slow') await new Promise((r) => setTimeout(r, 300 + ((n * 137) % 1200)));
    return route.continue();
  });
}
