/**
 * The episode a side trip left in her save (item 225, src/episode/keep.ts), as a new page finds it: nothing named by the URL, so the
 * title has it waiting. Its own file, as a seed lasts a session (`setCastOptions`).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bringCastBefore, forgetCast, rememberCast, resetEpisode, setCastOptions } from '../../src/episode/draws';
import { goOn, isWaiting, resumeWaiting } from '../../src/episode/keep';
import { grabPlan, housePlan, movePlan } from '../../src/episode/plans';
import { beginTrip, endTrip, underWay } from '../../src/episode/sideTrip';
import { currentStep, episode, steps, type EpisodeState } from '../../src/episode/state';
import { progress } from '../../src/state/progress';
import type { KeptState } from '../../src/episode/kept';

/** Away on a trip from house part 1, and the save as it is then. */
function saved(): { was: EpisodeState; blob: KeptState } {
  progress.reset();
  setCastOptions({ fixed: false, always: {} });
  resetEpisode();
  rememberCast();
  episode.stepIndex = steps().findIndex((s) => s.kind === 'house');
  grabPlan();
  housePlan();
  movePlan();
  episode.house.done = ['a'];
  episode.house.misses = { 'b:cat': 1 };
  const was = structuredClone(episode);
  beginTrip('bridge', 1, { key: 'Hub' });
  const blob = progress.waiting as KeptState;
  endTrip();
  return { was, blob };
}

test('the title has the waiting episode, its cast on it; green goes on at its step, and then nothing waits any more', () => {
  const { was, blob } = saved();
  progress.keepWaiting(blob);
  resetEpisode();
  assert.equal(resumeWaiting(), true);
  assert.equal(currentStep().kind, 'title');
  assert.deepEqual([episode.villain, episode.ally], [was.villain, was.ally]);
  assert.equal(underWay(), true);
  assert.equal(goOn(), true);
  assert.deepEqual(episode, was);
  assert.equal(progress.waiting, null);
  assert.equal(isWaiting(), false);
  // Met already: walking on does not count its cast twice.
  const recent = progress.snapshot().recent;
  rememberCast();
  assert.deepEqual(progress.snapshot().recent, recent);
});

test('waiting from the bedroom: Dad\'s 2 there still takes its cast out of her rotations; from further on it stays met', () => {
  progress.reset();
  setCastOptions({ fixed: false, always: {} });
  for (const [step, met] of [['bedroom', false], ['grab', true]] as const) {
    resetEpisode();
    const before = progress.snapshot().recent;
    rememberCast();
    episode.stepIndex = steps().findIndex((s) => s.kind === step);
    const walkedIn = progress.snapshot().recent;
    assert.notDeepEqual(walkedIn, before);
    beginTrip('charge', 1, { key: 'Hub' });
    const blob = JSON.parse(JSON.stringify(progress.waiting)) as KeptState;
    endTrip();
    // As a new page has it: another cast drawn, none met.
    resetEpisode();
    bringCastBefore(undefined);
    progress.keepWaiting(blob);
    assert.equal(resumeWaiting(), true);
    assert.equal(goOn(), true);
    forgetCast();
    assert.deepEqual(progress.snapshot().recent, met ? walkedIn : before, step);
  }
});

test('erased while it stood on the title, green starts a new one', () => {
  const { blob } = saved();
  progress.keepWaiting(blob);
  assert.equal(resumeWaiting(), true);
  progress.reset();
  assert.equal(goOn(), false);
  assert.equal(currentStep().kind, 'title');
  assert.equal(episode.house.plan, null);
});

test('one this build cannot play is no episode: somebody gone, a word gone, a room gone, or not one at all', () => {
  const { blob } = saved();
  const spoilt: ((k: KeptState) => void)[] = [
    (k) => (k.episode.villain = 'nobody'),
    (k) => (k.episode.ally = 'nobody'),
    (k) => (k.episode.bedroom = 'gone'),
    (k) => (k.episode.moves!.part1[0]!.words = ['notaword']),
    (k) => (k.episode.house.plan![0]!.room = 'gone'),
    (k) => (k.episode.house.plan![1]!.game = 'gone'),
    (k) => (k.episode.stepIndex = 0),
    (k) => delete (k.episode as Partial<EpisodeState>).house,
  ];
  for (const spoil of spoilt) {
    const kept = structuredClone(blob);
    spoil(kept);
    progress.keepWaiting(kept);
    assert.equal(resumeWaiting(), false, String(spoil));
  }
  for (const raw of ['x', 3, {}, { episode: {} }]) {
    progress.keepWaiting(raw);
    assert.equal(resumeWaiting(), false);
  }
  progress.keepWaiting(blob);
  assert.equal(resumeWaiting(), true);
});
