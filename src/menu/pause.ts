/**
 * The whole game held still under the escape menu, and let go again exactly where it was: frames, tweens, voices,
 * music and every wait. Nothing here is about what the game teaches.
 *
 * What runs on Phaser's frames stops with them. What does not (a line's length, a flash, hit-stop) goes by
 * `gameNow` and `gameTimeout` instead of `performance.now` and `setTimeout`: they stand still meanwhile. Waits on real work
 * (a fetch, a decode) go on: src/realTime.ts.
 */

import type Phaser from 'phaser';

import { holdAudio, releaseAudio } from '../audio/context';

/** When the clock was stopped, or null while it runs; and all the time it has stood still, ms. */
let stoppedAt: number | null = null;
let lost = 0;
/** How often it has started again: `Controls` takes whatever is held then as held, not pressed. */
let starts = 0;

export const isStopped = (): boolean => stoppedAt !== null;
export const clockStarts = (): number => starts;

/** `performance.now()`, less the time the menu was open. */
export const gameNow = (): number => (stoppedAt ?? performance.now()) - lost;

interface Timer {
  fn: () => void;
  /** When it goes off, on `gameNow`. */
  due: number;
  id: ReturnType<typeof setTimeout> | undefined;
}
const timers = new Set<Timer>();

const arm = (t: Timer): void => {
  t.id = setTimeout(() => {
    timers.delete(t);
    t.fn();
  }, Math.max(0, t.due - gameNow()));
};

/** `setTimeout` on `gameNow`. */
export function gameTimeout(fn: () => void, ms: number): void {
  const t: Timer = { fn, due: gameNow() + ms, id: undefined };
  timers.add(t);
  if (!isStopped()) arm(t);
}

export function stopClock(): void {
  if (isStopped()) return;
  stoppedAt = performance.now();
  for (const t of timers) clearTimeout(t.id);
}

export function startClock(): void {
  if (stoppedAt === null) return;
  lost += performance.now() - stoppedAt;
  stoppedAt = null;
  starts++;
  for (const t of timers) arm(t);
}

/** Phaser's tweens go by `Date.now()`, whatever its loop does. */
type TweenClock = { startTime: number; prevTime: number };
let frozenAt = 0;
/** Bumped by each hold and each letting go: a slow letting go that was overtaken does nothing. */
let turn = 0;

/** Everything stands still. */
export function freeze(game: Phaser.Game): void {
  turn++;
  holdAudio('menu');
  // Held again before the last letting go had ended.
  if (isStopped()) return;
  frozenAt = Date.now();
  stopClock();
  game.pause();
}

/** On from where it stood: the sound first, then the picture, so no word is lost between them. */
export async function thaw(game: Phaser.Game): Promise<void> {
  const mine = ++turn;
  await releaseAudio('menu');
  if (turn !== mine || !isStopped()) return;
  const gone = Date.now() - frozenAt;
  for (const scene of game.scene.scenes) {
    const clock = scene.tweens as unknown as TweenClock | null;
    if (!clock) continue;
    clock.startTime += gone;
    clock.prevTime += gone;
  }
  startClock();
  game.resume();
}
