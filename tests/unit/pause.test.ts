/** The clock the escape menu stops (src/menu/pause.ts): no time passes on it, and every wait goes on with what it had left. */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clockStarts, gameNow, gameTimeout, isStopped, startClock, stopClock } from '../../src/menu/pause';

test('while the clock is stopped no time passes and nothing goes off; then each wait has what it had left', (t) => {
  let real = 1000;
  t.mock.method(performance, 'now', () => real);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const pass = (ms: number) => {
    real += ms;
    t.mock.timers.tick(ms);
  };
  const from = gameNow();
  const starts = clockStarts();
  const off: string[] = [];
  gameTimeout(() => off.push('early'), 100);
  gameTimeout(() => off.push('late'), 500);
  pass(200);
  assert.deepEqual(off, ['early']);
  stopClock();
  stopClock();
  assert.ok(isStopped());
  // One set meanwhile waits too.
  gameTimeout(() => off.push('meanwhile'), 50);
  pass(60_000);
  assert.deepEqual([off, gameNow() - from], [['early'], 200]);
  startClock();
  startClock();
  assert.deepEqual([isStopped(), clockStarts() - starts], [false, 1]);
  pass(50);
  assert.deepEqual(off, ['early', 'meanwhile']);
  pass(249);
  assert.deepEqual(off, ['early', 'meanwhile']);
  pass(1);
  assert.deepEqual([off, gameNow() - from], [['early', 'meanwhile', 'late'], 500]);
  // Stopped again: only the new stretch is lost.
  stopClock();
  pass(1000);
  startClock();
  pass(10);
  assert.equal(gameNow() - from, 510);
});
