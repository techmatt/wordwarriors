/**
 * Hunt 15's slow child: before each answer the driver gives (`driver.before` in the harness), a child of four
 * instead: presses green too early, wanders off and presses there, stands still past the re-prompt, asks with
 * yellow, and misses up to three times. Then the driver answers right, so a stall is the game's.
 */

import type { Page } from '@playwright/test';

import { SPEED, choose, driver, pickPad, press, state, stick, until, type WWState } from '../harness';
import type { Recorder } from './recorder';

/** How long she stands still at a choice, seconds of game time: past every re-prompt. */
const STILL_S = 24;
/** Rooms whose wrong answer holds the same choice open (the bridge's sends her back across: its own `wrongFirst`). */
const MISSABLE = ['Entry', 'Hub', 'SentenceRoom', 'WordMachine', 'ShifterRoom', 'RhymeRoom'];

const wrongSpots = (s: WWState): string[] =>
  (s.room?.spots ?? []).filter((x) => x.correct === false && x.id !== 'door' && !s.room?.grab?.words.some((w) => x.id === `grab_${w}`)).map((x) => x.id);

/** Installs the slow child on the driver; the returned function takes it off. */
export function slowChild(page: Page, rec: Recorder, seed: number): () => void {
  let r = seed;
  const roll = () => ((r = (r * 48271) % 2147483647) / 2147483647);
  let inside = false;
  const still = new Set<string>();

  /** Beside something she could take: a green there would be an answer (a door gone through), and the driver answers. */
  const beside = (s: WWState): boolean => {
    const at = s.battle?.me ?? s.room?.player;
    return !at || (s.battle?.choice?.spots ?? s.room?.spots ?? []).some((t) => Math.hypot(t.x - at.x, t.y - at.y) < 280);
  };

  /** Off somewhere with the stick, and green there. */
  const wander = async () => {
    const a = roll() * Math.PI * 2;
    await stick(page, Math.cos(a), Math.sin(a));
    await page.waitForTimeout(300 + roll() * 500);
    await stick(page, 0, 0);
    if (!beside(await state(page))) await press(page, 'green');
  };

  /** Still for a while: something must speak to her meanwhile. */
  const wait = async (s: WWState, where: string) => {
    if (still.has(where) && roll() < 0.6) return void (await page.waitForTimeout(((3 + roll() * 6) * 1000) / SPEED));
    still.add(where);
    // The last lines, not how many: the history keeps 200.
    const said = s.voice.history.slice(-8).join();
    await page.waitForTimeout((STILL_S * 1000) / SPEED);
    const now = await state(page);
    if (now.scene === s.scene && now.voice.history.slice(-8).join() === said) {
      await rec.capture('no_reprompt');
      rec.add([{ kind: 'no-reprompt', severity: 'bug', scene: s.scene, detail: `${where}: nothing said in ${STILL_S} s of standing still`, key: `no-reprompt:${where}` }], rec.lastShot);
    }
  };

  driver.before = async (kind) => {
    if (inside) return;
    inside = true;
    try {
      let s = await state(page);
      if (kind === 'room') {
        // Not in the hub: a door that pops out beside her would be gone through.
        if (s.room?.locked && s.scene !== 'Hub' && !beside(s)) for (let i = 0; i < 3; i++) await press(page, 'green');
        s = await until(page, (x) => Boolean(x.room && !x.room.locked && x.room.spots.length), 90_000, 'something to do');
        await wait(s, `${s.scene} ${s.room!.round?.replace(/\d+/g, '#')}`);
        if (roll() < 0.5) await wander();
        if (roll() < 0.4) await press(page, 'yellow');
        const misses = MISSABLE.includes(s.scene) ? Math.floor(roll() * 3.99) : 0;
        for (let i = 0; i < misses; i++) {
          s = await until(page, (x) => Boolean(x.room && !x.room.locked), 60_000, 'the room open again');
          const wrong = wrongSpots(s);
          if (!wrong.length || !s.room!.spots.some((x) => x.correct)) break;
          await choose(page, wrong[Math.floor(roll() * wrong.length)]);
          await page.waitForTimeout(400);
        }
      } else {
        const c = s.battle!.choice!;
        const same = (x: WWState) => x.battle?.choice?.right === c.right;
        await wait(s, `Battle ${c.kind}`);
        if (roll() < 0.4) await wander();
        if (roll() < 0.4) await press(page, 'yellow');
        const misses = Math.floor(roll() * 3.99);
        for (let i = 0; i < misses; i++) {
          s = await until(page, (x) => !same(x) || x.battle!.choice!.open, 60_000, 'the pads open again');
          if (!same(s)) break;
          const wrong = c.words.filter((w) => w !== c.right);
          await pickPad(page, wrong[Math.floor(roll() * wrong.length)]!);
        }
      }
    } finally {
      inside = false;
    }
  };
  return () => {
    driver.before = undefined;
  };
}
