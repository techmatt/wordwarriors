/**
 * Her progress as chart data (item 205, tests/progress/readout.ts): the five tables from a run of saves
 * the store itself made, and that they add up to the last one.
 * `npx tsx --test tests/unit/readout.test.ts`.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LITTLE_WORDS } from '../../content/phonics/little';
import { ProgressStore, STORE_KEY } from '../../src/state/ProgressStore';
import { mismatches, readout, sinceErase, type Save } from '../progress/readout';
import { memory } from './seeds';

/** The save as each morning found it, then as it stands: two play days, a day with a save and no play between them. */
function history(): Save[] {
  let t = new Date(2026, 10, 16, 21).getTime();
  const store = new ProgressStore(memory(), () => t);
  const saves: Save[] = [];
  const save = () => void saves.push({ ...structuredClone(store.snapshot()), savedAt: t });
  store.record('words', 'cat', false, 3);
  store.episodeDone();
  save();
  t = new Date(2026, 10, 17, 9).getTime();
  store.record('words', 'cat', true, 0);
  store.record('words', 'dog', false, 2);
  store.record('words', 'dog', true, 0);
  store.record('frames', 'we_need_a', true, 0);
  store.record('grabs', 'sun', false, 1);
  store.record('little', 'they', false, 1);
  store.record('little', 'they', true, 0);
  store.episodeDone();
  save();
  t = new Date(2026, 10, 18, 9).getTime();
  save();
  t = new Date(2026, 10, 19, 23, 30).getTime();
  for (let i = 0; i < 7; i++) store.record('words', 'pig', i !== 0, i ? 0 : 1);
  store.record('spelling', 'pig', true, 0);
  store.episodeDone();
  store.episodeDone();
  save();
  return saves;
}

test('readout: a row a word, the unmet live ones after her own, tries oldest first by `recent` alone; the little words in their own table', () => {
  const r = readout(history(), ['dog', 'zoo', 'ant']);
  assert.deepEqual(r.words, [
    { word: 'pig', letters: 3, reads: 7, tries: '111111', last: '2026-11-19' },
    { word: 'cat', letters: 3, reads: 2, tries: '01', last: '2026-11-17' },
    { word: 'dog', letters: 3, reads: 2, tries: '01', last: '2026-11-17' },
    { word: 'ant', letters: 3, reads: 0, tries: '', last: null },
    { word: 'zoo', letters: 3, reads: 0, tries: '', last: null },
  ]);
  assert.deepEqual(r.little[0], { word: 'they', letters: 4, reads: 2, tries: '01', last: '2026-11-17' });
  assert.deepEqual(r.little.map((w) => w.word).sort(), [...LITTLE_WORDS].sort(), 'each little word once, met or not');
});

test('readout: a row a play day, by the later save\'s own local date; a try `recent` no longer holds is unjudged, not guessed', () => {
  const r = readout(history(), []);
  assert.deepEqual(r.days, [
    { date: '2026-11-17', met: 2, right: 2, missed: 1, episodes: 1, new_words: 'dog', missed_words: 'dog' },
    { date: '2026-11-19', met: 3, right: 6, missed: 0, episodes: 2, new_words: 'pig', missed_words: '' },
  ]);
  assert.deepEqual(r.unjudged, ['2026-11-19 words pig: 1']);
});

test('readout: the games since the first save, and every total agrees with her save', () => {
  const saves = history();
  const r = readout(saves, ['zoo']);
  assert.deepEqual(r.games, [
    { game: 'Reading a word', right: 8, tried: 9, percent: 89 },
    { game: 'Little words', right: 1, tried: 2, percent: 50 },
    { game: 'Sentences', right: 1, tried: 1, percent: 100 },
    { game: 'Rhymes and word building', right: 0, tried: 0, percent: null },
    { game: 'Shape-Shifter fix-its', right: 1, tried: 1, percent: 100 },
    { game: 'Hallway warm-up', right: 0, tried: 1, percent: 0 },
  ]);
  assert.deepEqual(mismatches(saves, r), []);
  r.words[0]!.reads++;
  assert.deepEqual(mismatches(saves, r), ['reads in words: 12, her save has 11']);
});

test('readout (item 224): first tries by game and day from the save\'s own log; an old try has no game, and its record is untouched', () => {
  const saves = history();
  assert.deepEqual(readout(saves, []).tries, [], 'a save from before the log');
  const m = memory();
  m.setItem(STORE_KEY, JSON.stringify(saves.at(-1)));
  let t = new Date(2026, 10, 22, 9).getTime();
  const store = new ProgressStore(m, () => t);
  const was = saves.at(-1)!;
  assert.deepEqual({ ...store.snapshot(), ...was }, store.snapshot(), 'her save loads with every field as it was');
  store.record('words', 'cat', true, 0, 'bridge');
  store.record('words', 'sled', false, 2, 'bridge');
  store.record('spelling', 'pig', true, 0, 'shifter_fix');
  store.record('little', 'they', false, 1, 'little_attic');
  // The same answer's second record gives no game: one try, counted once.
  store.record('rimes', 'at', true, 0);
  t = new Date(2026, 10, 23, 9).getTime();
  // In a game picked by itself from the escape menu (item 225): marked, and counted all the same.
  store.aside(true);
  store.record('words', 'cat', true, 0, 'bridge');
  store.aside(false);
  store.episodeDone();
  const now = new ProgressStore(m).snapshot();
  assert.deepEqual(now.tries, { '2026-11-22': { bridge: 'cat+ sled-', shifter_fix: 'pig+', little_attic: 'they-' }, '2026-11-23': { bridge: 'cat~+' } });
  const all = [...saves, { ...now, savedAt: t }];
  const r = readout(all, []);
  assert.deepEqual(r.tries, [
    { date: '2026-11-22', game: 'Stretchy Bridge', right: 1, tried: 2, percent: 50, side_trip: 0 },
    { date: '2026-11-22', game: 'Shape-Shifter, fix it', right: 1, tried: 1, percent: 100, side_trip: 0 },
    { date: '2026-11-22', game: "Little words, attic", right: 0, tried: 1, percent: 0, side_trip: 0 },
    { date: '2026-11-23', game: 'Stretchy Bridge', right: 1, tried: 1, percent: 100, side_trip: 1 },
  ]);
  assert.deepEqual(mismatches(all, r), []);
  for (const [w, s] of Object.entries(was.words)) assert.ok(now.words[w]!.seen >= s.seen, w);
});

test('readout: after an erase the tables start again from it', () => {
  const saves = history();
  assert.equal(sinceErase(saves), saves, 'never erased: every save');
  let t = new Date(2026, 10, 21, 10).getTime();
  const store = new ProgressStore(memory(), () => t);
  store.record('words', 'cat', true, 0);
  store.episodeDone();
  const since = sinceErase([...saves, { ...store.snapshot(), savedAt: t }]);
  const r = readout(since, []);
  assert.deepEqual(r.days, [{ date: '2026-11-21', met: 1, right: 1, missed: 0, episodes: 1, new_words: 'cat', missed_words: '' }]);
  assert.deepEqual(mismatches(since, r), []);
});
