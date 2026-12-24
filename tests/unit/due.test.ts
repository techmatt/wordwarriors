/**
 * Item 214 (Matt, M93 and M94): a word she misses is due back within a few episodes, at most
 * one read an episode for that alone; a move word read right three times running is read well again.
 * `npx tsx --test tests/unit/due.test.ts` (also part of `npm run test:unit`).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { NEW_FIRST } from '../../src/config';
import { STORY_BY_ID } from '../../content/battle/stories';
import { dueWords, missedLately, need } from '../../src/rules/bank';
import { planMoves, rightPads } from '../../src/rules/moves';
import { planStoryMoves, storyAnswers } from '../../src/rules/storyFight';
import { episodePlans, saidOnly, sentenceRounds } from '../../src/rules/rooms';
import { ProgressStore } from '../../src/state/ProgressStore';
import { houseInput, sentencePlans } from './plans';
import { memory, seededLcg as seeded, spread } from './seeds';

const read = (store: ProgressStore, w: string, tries: string) => [...tries].forEach((t) => store.record('words', w, t === '1', t === '1' ? 0 : 1));

test('M94: a move word read right three times running is read well again; a thing keeps its miss for six', () => {
  const store = new ProgressStore(memory());
  read(store, 'zap', '011');
  assert.ok(missedLately(store, 'zap'));
  read(store, 'zap', '1');
  assert.ok(!missedLately(store, 'zap'));
  assert.ok(need(store, 'zap') < 1);
  read(store, 'mat', '0111');
  assert.ok(missedLately(store, 'mat'));
  assert.equal(need(store, 'mat'), NEW_FIRST.missed);
  read(store, 'zap', '0');
  assert.ok(missedLately(store, 'zap'), 'missed again');
});

test('M93: a missed word is due back from the second episode after, the soonest due first, the late ones last; read right, it is not', () => {
  const kept = memory();
  const store = new ProgressStore(kept);
  const pass = (n: number) => { for (let i = 0; i < n; i++) store.episodeDone(); };
  read(store, 'cat', '0');
  assert.deepEqual(dueWords(store), [], 'the same episode');
  pass(1);
  assert.deepEqual(dueWords(store), [], 'the episode after: last episode\'s reads wait');
  pass(1);
  assert.deepEqual(dueWords(store), ['cat']);
  read(store, 'van', '0');
  pass(2);
  assert.deepEqual(dueWords(store), ['cat', 'van']);
  pass(1);
  assert.deepEqual(dueWords(store), ['cat', 'van'], 'the fifth episode is still in time');
  pass(1);
  assert.deepEqual(dueWords(store), ['van', 'cat'], 'late: behind the one that can still be in time');
  assert.deepEqual(dueWords(new ProgressStore(kept)), ['van', 'cat'], 'saved');
  read(store, 'van', '1');
  assert.deepEqual(dueWords(store), ['cat']);
  // Missed, then thrown right out of her bag the same episode: still due back.
  read(store, 'cat', '01');
  pass(2);
  assert.deepEqual(dueWords(store), ['cat']);
});

test('M93: the pads ask for a due move word once, in a story fight too', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const input = { hero: 'julia', team: ['julia', 'ellie'], helper: 'ellie', gift: 'zap' };
    const rights = rightPads(planMoves(new ProgressStore(memory()), { ...input, due: 'mud' }, seeded(spread(seed))));
    assert.equal(rights.filter((w) => w === 'mud').length, 1);
  }
  const story = Object.values(STORY_BY_ID)[0]!;
  const due = storyAnswers(story).find((w) => w !== 'zap')!;
  for (let seed = 1; seed <= 10; seed++) {
    const plan = planStoryMoves(new ProgressStore(memory()), story, { hero: 'julia', team: ['julia', 'ellie'], helper: 'ellie', gift: 'zap', due }, seeded(spread(seed)));
    assert.ok(rightPads(plan).includes(due), `${due}: ${rightPads(plan).join(', ')}`);
  }
});

test('M93: the rooms read one due word, not two; a word no fetch frame takes is the counter', () => {
  let one = 0;
  let two = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const store = new ProgressStore(memory());
    // With the sentences' gaps as an episode draws them: a gapped one's last word is said, not read.
    const plans = episodePlans(store, houseInput({ due: ['fox', 'van'], little: { avoid: [], sides: true } }), seeded(spread(seed)));
    const words = plans.flatMap((p) => (p.kind === 'sentence' ? sentenceRounds(p).filter((r) => !saidOnly(p, r)).map((r) => r.sentence.key) : p.fetches));
    if (words.includes('fox')) one++;
    if (words.includes('fox') && words.includes('van')) two++;
  }
  assert.ok(one >= 18, `FOX read in ${one} of 20 episodes`);
  assert.ok(two <= 3, `VAN too, by chance, in ${two}`);
  for (let seed = 1; seed <= 10; seed++) {
    const plans = sentencePlans(new ProgressStore(memory()), houseInput({ due: ['nose'] }), seeded(spread(seed)));
    assert.equal(plans[2].key, 'nose');
  }
});
