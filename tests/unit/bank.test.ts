/**
 * Item 037: the word bank's tags, and the one weighting every draw goes
 * through (src/rules/bank.ts): every level in play and the recency lean
 * (item 067), coverage, and distractors chosen for reading.
 * `npx tsx --test tests/unit/bank.test.ts` (also part of `npm run test:unit`).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ACTIONS, BANK, BANK_BY_WORD, LIVE, THINGS, tag, unitsOf } from '../../content/phonics/bank';
import { SOUND_BY_UNIT } from '../../content/phonics/letters';
import { NEW_FIRST, VARIETY } from '../../src/config';
import { PICTURE_WORDS } from '../../content/phonics/words';
import { BAG_WORDS, VOWEL_ONSET, bagPool, coverage, coverageTable, distractorsFor, drawWords, firstSound, isFirm, need, recentWords, refill, sharesSound, wordWeight } from '../../src/rules/bank';
import { BRIDGE_PICTURES, CROSS_WORDS } from '../../src/rules/bridge';
import { CHARGE_WORDS } from '../../src/rules/charge';
import { GRAB_WORDS } from '../../src/rules/grab';
import { SHIFT_WORDS } from '../../src/rules/shifter';
import { ProgressStore } from '../../src/state/ProgressStore';
import { withDifficulty } from './difficulty';
import { memory, seededLcg as seeded } from './seeds';

/** Read `word` right first time `n` times. */
function solid(store: ProgressStore, word: string, n = 4): void {
  for (let i = 0; i < n; i++) store.record('words', word, true, 0);
}

test('tags come from the spelling: units, level, vowel, onset, rime', () => {
  assert.deepEqual(unitsOf('ship'), ['sh', 'i', 'p']);
  assert.deepEqual(unitsOf('duck'), ['d', 'u', 'ck']);
  assert.deepEqual(unitsOf('frog'), ['f', 'r', 'o', 'g']);
  assert.deepEqual(unitsOf('chick'), ['ch', 'i', 'ck']);
  const t = (w: string) => {
    const b = BANK_BY_WORD[w]!;
    return [b.level, b.vowel, b.onset, b.rime];
  };
  assert.deepEqual(t('cat'), [1, 'a', 'c', 'at']);
  assert.deepEqual(t('frog'), [2, 'o', 'fr', 'og']);
  assert.deepEqual(t('jump'), [2, 'u', 'j', 'ump']);
  assert.deepEqual(t('ant'), [2, 'a', '', 'ant']);
  assert.deepEqual(t('ship'), [3, 'i', 'sh', 'ip']);
  assert.deepEqual(t('duck'), [3, 'u', 'd', 'uck']);
  assert.throws(() => tag({ word: 'rain', role: 'thing' }), /one-short-vowel/);
});

test('the bank: unique words, every vowel and level present, things and actions split by role; every unit has a sound', () => {
  assert.equal(new Set(BANK.map((w) => w.word)).size, BANK.length);
  for (const v of ['a', 'e', 'i', 'o', 'u']) assert.ok(THINGS.some((w) => w.vowel === v), `a pictured short ${v}`);
  for (const l of [1, 2, 3]) assert.ok(THINGS.some((w) => w.level === l), `a pictured level ${l} word`);
  for (const w of BANK) {
    // Item 040: an `odd` word (YAK) is no picture to match. Item 127: a stored word is in no pool.
    assert.equal(THINGS.includes(w), w.role !== 'action' && !w.odd && !w.stored, w.word);
    assert.equal(ACTIONS.includes(w), w.role !== 'thing' && !w.stored, w.word);
    // Item 056: a silent letter (the E of KITE) has no sound, ``.
    for (const u of w.sounds) assert.ok(u === '' || SOUND_BY_UNIT[u], `${w.word}: no sound for ${u}`);
  }
});

test('an action word is never a picture she picks (item 137, amendment 4095): no picture pool holds one; DRIP stays a power', () => {
  const pools: Record<string, readonly string[]> = {
    'warm-up (GRAB_WORDS)': GRAB_WORDS,
    'bags, key words, pedestals, the machine (BAG_WORDS)': BAG_WORDS,
    'bridge pictures': BRIDGE_PICTURES,
    'bridge words': CROSS_WORDS,
    'Charge words': CHARGE_WORDS,
    'Shape-Shifter words': SHIFT_WORDS,
    'parked picture games (PICTURE_WORDS)': PICTURE_WORDS.map((w) => w.word),
  };
  for (const [name, words] of Object.entries(pools)) assert.deepEqual(words.filter((w) => BANK_BY_WORD[w]?.role === 'action'), [], name);
  assert.ok(ACTIONS.some((w) => w.word === 'drip') && !THINGS.some((w) => w.word === 'drip'));
});

test('drawWords (item 067): every level is in play from a fresh store, long words like OCTOPUS included', () => {
  const store = new ProgressStore(memory());
  const pool = THINGS.map((w) => w.word);
  const rand = seeded(3);
  const levels = new Set<number>();
  const drawn = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const w = drawWords(store, pool, 1, rand)[0]!;
    levels.add(BANK_BY_WORD[w]!.level);
    drawn.add(w);
  }
  assert.deepEqual([...levels].sort(), [1, 2, 3]);
  assert.ok([...drawn].some((w) => BANK_BY_WORD[w]!.units.length >= 5), 'a long word comes up');
  assert.deepEqual(drawWords(store, ['octopus'], 1, rand), ['octopus']);
});

test('recency (item 067): a word read right first time lately weighs VARIETY.wordWeight; a miss restores it', () => {
  const store = new ProgressStore(memory());
  const before = wordWeight(store, 'cat');
  store.record('words', 'cat', true, 0);
  const shakyAfter = store.shakiness('words', 'cat');
  assert.ok(recentWords(store).has('cat'));
  assert.ok(Math.abs(wordWeight(store, 'cat') - shakyAfter * coverage(store, 'cat') * NEW_FIRST.barely * VARIETY.wordWeight) < 1e-9);
  assert.ok(wordWeight(store, 'cat') < before);
  store.record('words', 'cat', false, 1);
  assert.ok(!recentWords(store).has('cat'), 'a miss leaves the recent list');
  // The list keeps only the latest VARIETY.words.
  for (const w of THINGS.slice(0, VARIETY.words + 5)) store.record('words', w.word, true, 0);
  assert.equal(store.recentOf('words').length, VARIETY.words);
});

test('need (item 198): unread words lead, well-read right ones step back but never vanish, missed ones never step back', () => {
  const store = new ProgressStore(memory());
  const read = (w: string, tries: string) => [...tries].forEach((t) => store.record('words', w, t === '1', t === '1' ? 0 : 1));
  read('hat', '1');
  read('van', '111');
  read('cat', '1111111111');
  read('bat', '1'.repeat(40));
  read('mat', '1'.repeat(20) + '011111');
  assert.equal(need(store, 'dragon'), NEW_FIRST.unread);
  assert.equal(need(store, 'hat'), NEW_FIRST.barely);
  assert.equal(need(store, 'mat'), NEW_FIRST.missed, 'one miss in the last six keeps it up, 26 reads or not');
  assert.ok(need(store, 'van') < 1 && need(store, 'cat') < need(store, 'van'), 'rarer the more she has read it');
  assert.equal(need(store, 'bat'), NEW_FIRST.least);
  read('mat', '1');
  assert.equal(need(store, 'mat'), NEW_FIRST.least, 'six right in a row: read well');
  assert.ok(wordWeight(store, 'dragon') > wordWeight(store, 'hat') && wordWeight(store, 'hat') > wordWeight(store, 'bat'));
});

test('refill (item 198): a new round holds every new, barely read and missed word, and a share of the well-read ones, longest unread first', () => {
  const store = new ProgressStore(memory());
  const words = THINGS.map((w) => w.word);
  const steady = words.slice(0, 30);
  const missed = words.slice(30, 40);
  for (const w of steady) for (let i = 0; i < 5; i++) store.record('words', w, true, 0);
  for (const w of missed) for (const ok of [true, true, true, false, true]) store.record('words', w, ok, ok ? 0 : 1);
  const at = new Map(steady.map((w, i) => [w, i]));
  const stat = store.stat.bind(store);
  store.stat = (kind, id, horizon) => ({ ...stat(kind, id, horizon), ...(at.has(id) ? { last: 1000 + at.get(id)! } : {}) });
  refill(store, words);
  const left = new Set(store.bag().left);
  for (const w of words.slice(30)) assert.ok(left.has(w), w);
  assert.deepEqual(steady.filter((w) => left.has(w)), steady.slice(0, Math.ceil(30 * NEW_FIRST.refill)));
  assert.equal(store.bag().round, 1);
});

test('bags (item 198): a word missed lately is in reach out of the bag; a round ends once only well-read words are left in it; the recency lean spares a missed word', () => {
  const store = new ProgressStore(memory());
  const read = (w: string, tries: string) => [...tries].forEach((t) => store.record('words', w, t === '1', t === '1' ? 0 : 1));
  read('mat', '0111');
  read('pan', '1111');
  read('sock', '1');
  store.refillBag(['pan', 'dragon']);
  assert.deepEqual(bagPool(store, 'keys', BAG_WORDS, ['mat', 'pan', 'sock', 'dragon']), ['mat', 'pan', 'dragon'], 'SOCK, right and out of the bag, waits; MAT does not');
  assert.equal(store.bag().round, 1);
  assert.ok(!bagPool(store, 'keys', BAG_WORDS, ['mat', 'pan', 'dragon'], ['mat']).includes('mat'), 'never one this episode has used');
  store.takeFromBag('dragon');
  read('dragon', '1');
  assert.ok(bagPool(store, 'keys', BAG_WORDS, ['mat', 'pan', 'sock']).includes('sock'), 'only PAN was left: a new round');
  assert.equal(store.bag().round, 2);
  // MAT and PAN are both among her latest right reads: only PAN leans back.
  assert.ok(recentWords(store).has('mat') && recentWords(store).has('pan'));
  const lean = (w: string) => wordWeight(store, w) / (store.shakiness('words', w) * coverage(store, w) * need(store, w));
  assert.ok(Math.abs(lean('mat') - 1) < 1e-9 && Math.abs(lean('pan') - VARIETY.wordWeight) < 1e-9);
});

test('isFirm (item 198): never right after a miss, however well read', () => {
  const store = new ProgressStore(memory());
  solid(store, 'cat', 6);
  store.record('words', 'cat', false, 1);
  withDifficulty(2, () => assert.equal(isFirm(store, 'cat'), false));
  store.record('words', 'cat', true, 0);
  withDifficulty(2, () => assert.equal(isFirm(store, 'cat'), true));
});

test('isFirm (item 067): never at base difficulty, from difficulty 2 as before', () => {
  const store = new ProgressStore(memory());
  solid(store, 'cat');
  withDifficulty(1, () => assert.equal(isFirm(store, 'cat'), false));
  withDifficulty(2, () => assert.equal(isFirm(store, 'cat'), true));
});

test('coverage favours unmet vowels and first sounds', () => {
  const store = new ProgressStore(memory());
  // Lots of short A, nothing else.
  for (const w of ['cat', 'hat', 'bat', 'map', 'van', 'can']) solid(store, w, 5);
  assert.ok(coverage(store, 'pig') > coverage(store, 'rat'), 'short I over short A');
  assert.ok(coverage(store, 'dog') > coverage(store, 'cap'), 'D over C, O over A');
  // So a draw leans away from A.
  let a = 0;
  const rand = seeded(9);
  const pool = ['rat', 'pig', 'dog', 'bug', 'hen'];
  for (let i = 0; i < 300; i++) if (drawWords(store, pool, 1, rand)[0] === 'rat') a++;
  assert.ok(a < 300 / pool.length, `short A drawn ${a}/300`);
});

test('distractorsFor: a new word gets other first sounds; a firm word (from difficulty 2) one sharing its onset or rime; banned never', () => {
  const pool = THINGS.map((w) => w.word);
  const store = new ProgressStore(memory());
  const rand = seeded(5);
  assert.equal(isFirm(store, 'cat'), false);
  for (let i = 0; i < 50; i++) {
    const d = distractorsFor(store, 'cat', pool, 2, rand, ['hat']);
    assert.equal(d.length, 2);
    assert.ok(!d.includes('cat') && !d.includes('hat'));
    for (const w of d) assert.notEqual(firstSound(w), 'k', `${w} beside a new CAT`);
  }
  solid(store, 'cat');
  // At base (item 067) a solid CAT still gets other first sounds.
  withDifficulty(1, () => {
    for (let i = 0; i < 20; i++) for (const w of distractorsFor(store, 'cat', pool, 2, rand, ['hat'])) assert.notEqual(firstSound(w), 'k', `${w} beside CAT at base`);
  });
  withDifficulty(2, () => {
    assert.ok(isFirm(store, 'cat'));
    for (let i = 0; i < 50; i++) {
      const d = distractorsFor(store, 'cat', pool, 2, rand, ['hat']);
      assert.equal(d.filter((w) => sharesSound('cat', w)).length >= 1, true, d.join(' '));
      assert.ok(d.filter((w) => w[0] === 'c').length <= 1, `${d.join(' ')}: at most the one shares the C`);
      assert.ok(!d.includes('hat'));
    }
  });
  // The share is by sound unit: SHIP's onset is SH, so SOCK does not share it, SHED does.
  assert.equal(sharesSound('ship', 'sock'), false);
  assert.equal(sharesSound('ship', 'shed'), true);
  assert.equal(sharesSound('frog', 'log'), true);
  // ANT has no onset: only its rime counts.
  assert.equal(sharesSound('ant', 'ash'), false);
  // Too small a pool: the rule gives way rather than come up short.
  assert.equal(distractorsFor(new ProgressStore(memory()), 'cat', ['cap', 'can', 'dog'], 2, rand).length, 2);
});

test('coverageTable: per level, vowel and first sound, words · read · solid add up to the bank', () => {
  const store = new ProgressStore(memory());
  solid(store, 'cat');
  store.record('words', 'frog', false, 1);
  const t = coverageTable(store);
  for (const rows of [t.level, t.vowel, t.onset]) {
    // A long-vowel word (KEY) has no vowel row.
    assert.equal(rows.reduce((n, r) => n + r.words, 0), LIVE.filter((w) => rows !== t.vowel || w.vowel).length);
    assert.equal(rows.reduce((n, r) => n + r.readWords, 0), 2);
    assert.equal(rows.reduce((n, r) => n + r.solid, 0), 1);
  }
  assert.deepEqual(t.level.map((r) => r.tag), ['1', '2', '3']);
  assert.equal(t.level[1]!.readWords, 1);
  assert.equal(t.level[1]!.solid, 0, 'a missed FROG is read, not solid');
  assert.equal(t.vowel.find((r) => r.tag === 'a')!.solid, 1);
});

test('coverageTable: one first-sound row for every word starting with a vowel, ANT and APPLE alike (item 144)', () => {
  const t = coverageTable(new ProgressStore(memory()));
  assert.equal(t.onset[0]!.tag, VOWEL_ONSET);
  assert.equal(t.onset[0]!.words, LIVE.filter((w) => /^[aeiou]/.test(w.word)).length);
  assert.ok(t.onset[0]!.words >= 2);
  for (const tag of ['', 'a', 'e', 'i', 'o', 'u']) assert.equal(t.onset.some((r) => r.tag === tag), false, `no '${tag}' row`);
});
