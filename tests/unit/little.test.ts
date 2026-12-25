/** The little words (item 206): their list, their draws, and where an episode asks for them. */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BANK_BY_WORD } from '../../content/phonics/bank';
import { FRAMES, FRAME_BY_ID, tokenWord } from '../../content/phonics/sentences';
import { LITTLE, LITTLE_BY_WORD, LITTLE_WORDS } from '../../content/phonics/little';
import { CHARACTER_BY_ID } from '../../content/battle/roster';
import { LITTLE as RULES } from '../../src/config';
import { difficulty, setDifficulty } from '../../src/rules/difficulty';
import { drawLittle, littleAsk, littleLevel, owedLittle } from '../../src/rules/little';
import { littlePad, planMoves, rightPads } from '../../src/rules/moves';
import { episodePlans, sentenceRounds } from '../../src/rules/rooms';
import { ProgressStore } from '../../src/state/ProgressStore';
import { houseInput } from './plans';
import { memory, seeded, spread } from './seeds';

test('the list: no little word or look-alike is a bank word, and every little word stands in a sentence frame', () => {
  for (const l of LITTLE) for (const w of [l.word, ...l.like]) assert.ok(!BANK_BY_WORD[w], `${w} is a bank word`);
  for (const l of LITTLE) assert.ok(l.like.length >= 2 && !l.like.includes(l.word), l.word);
  const printed = new Set(FRAMES.flatMap((f) => f.text.split(' ').map(tokenWord)));
  for (const w of LITTLE_WORDS) assert.ok(printed.has(w), `no frame says ${w}`);
});

test('new words lead and a missed one comes back before a well-read one', () => {
  const store = new ProgressStore(memory());
  const rand = seeded(3);
  const seen: string[] = [];
  // Asked and read right, twelve times: hardly one twice while others are new.
  for (let i = 0; i < 12; i++) {
    const w = drawLittle(store, rand);
    seen.push(w);
    store.record('little', w, true, 0);
  }
  assert.ok(new Set(seen).size >= 10, seen.join(' '));
  for (const w of LITTLE_WORDS) for (let i = 0; i < 4; i++) store.record('little', w, w !== 'was', w === 'was' ? 1 : 0);
  let was = 0;
  for (let i = 0; i < 400; i++) if (drawLittle(store, rand) === 'was') was++;
  assert.ok(was > 400 / 16 * 3, `WAS, missed four times, drawn ${was} of 400`);
});

test('a missed word is asked for again before any other (item 224), the soonest due first, until she gets it right first time', () => {
  const store = new ProgressStore(memory());
  const rand = seeded(5);
  store.record('little', 'the', false, 1);
  store.episodeDone();
  store.record('little', 'said', false, 1);
  assert.deepEqual(owedLittle(store), ['the', 'said']);
  assert.deepEqual(store.littleDues().due, { the: RULES.due, said: 1 + RULES.due });
  for (let i = 0; i < 20; i++) assert.equal(drawLittle(store, rand, LITTLE_WORDS, true), 'the');
  assert.equal(drawLittle(store, rand, ['said', 'was']), 'said', 'of the words a place can ask for');
  // Missed again: still owed. Right first time: owed no more.
  store.record('little', 'the', false, 2);
  assert.ok(owedLittle(store).includes('the'));
  store.record('little', 'the', true, 0);
  assert.deepEqual(owedLittle(store), ['said']);
  store.record('little', 'said', true, 0);
  assert.deepEqual([owedLittle(store), store.littleDues().due], [[], {}]);
});

test('a missed word comes back within LITTLE.due episodes (item 224): the attic and the battles ask in every one', () => {
  // Two the attic could ask for are due now: one of them on the pad too, before ARE (no attic frame has it), due later.
  const tight = new ProgressStore(memory());
  for (const w of ['the', 'said']) tight.record('little', w, false, 1);
  tight.episodeDone();
  tight.record('little', 'are', false, 1);
  assert.equal(drawLittle(tight, seeded(1)), 'are', 'while they can wait');
  tight.episodeDone();
  assert.equal(drawLittle(tight, seeded(1)), 'the');
  for (let run = 0; run < 6; run++) {
    const store = new ProgressStore(memory());
    const rand = seeded(spread(run + 1));
    const missed = new Map<string, number>();
    let back = 0;
    for (let e = 0; e < 25; e++) {
      const moves = planMoves(store, { hero: 'julia', team: ['julia', 'ellie'], helper: 'ellie', gift: 'zap' }, rand);
      const pads = [...moves.part1, ...moves.part2].filter((c) => c.little).map((c) => c.right);
      const gaps = episodePlans(store, houseInput({ moveWords: rightPads(moves) }), rand).flatMap((p) => (p.kind === 'sentence' ? sentenceRounds(p).flatMap((r) => (r.gap ? [r.gap.right] : [])) : []));
      for (const w of [...gaps, ...pads]) {
        if (missed.has(w)) {
          assert.ok(e - missed.get(w)! <= RULES.due, `run ${run}: ${w} missed in episode ${missed.get(w)}, asked again in ${e}`);
          back++;
          missed.delete(w);
        }
        const right = rand() < 0.6;
        if (!right) missed.set(w, e);
        store.record('little', w, right, right ? 0 : 1);
      }
      for (const [w, at] of missed) assert.ok(e - at < RULES.due || at === e, `run ${run}: ${w} still waiting in episode ${e}`);
      store.episodeDone();
    }
    assert.ok(back > 5, `${back} came back`);
  }
});

test('the wrong words: plainly different while a word is new or just missed, look-alikes as she gets steady, never past DIFFICULTY', (t) => {
  const base = difficulty();
  t.after(() => setDifficulty(base));
  const store = new ProgressStore(memory());
  const rand = seeded(5);
  const alike = (word: string) => {
    const n = { alike: 0, wrong: 0 };
    for (let i = 0; i < 200; i++) {
      const a = littleAsk(store, word, rand);
      assert.ok(a.words.includes(word) && new Set(a.words).size === a.words.length && a.words.length >= 2 && a.words.length <= 3, a.words.join(' '));
      for (const w of a.words) if (w !== word) {
        n.wrong++;
        if (LITTLE_BY_WORD[word]!.like.includes(w)) n.alike++;
        // Only look-alikes come from outside the list.
        else assert.ok(LITTLE_WORDS.includes(w) && w[0] !== word[0], `${word} beside ${w}`);
      }
    }
    return n.alike / n.wrong;
  };
  setDifficulty(3);
  assert.equal(alike('they'), 0);
  for (let i = 0; i < RULES.steady[0]; i++) store.record('little', 'they', true, 0);
  assert.equal(littleLevel(store, 'they'), 2);
  const some = alike('they');
  assert.ok(some > 0.4 && some < 1, `${some}`);
  for (let i = RULES.steady[0]; i < RULES.steady[1]; i++) store.record('little', 'they', true, 0);
  assert.equal(alike('they'), 1);
  setDifficulty(2);
  assert.equal(littleLevel(store, 'they'), 2);
  setDifficulty(1);
  assert.equal(alike('they'), 0);
  setDifficulty(3);
  store.record('little', 'they', false, 1);
  assert.equal(alike('they'), 0);
});

test('one of the six move choices, the last of its part, asks for a little word, never the gift, her hero\'s own super on it', () => {
  const parts = [0, 0];
  for (let seed = 1; seed <= 60; seed++) {
    const p = planMoves(new ProgressStore(memory()), { hero: 'julia', team: ['julia', 'ellie'], helper: 'ellie', gift: 'zap' }, seeded(spread(seed)));
    assert.equal(p.part1.length + p.part2.length, 6);
    const little = [...p.part1, ...p.part2].filter((c) => c.little);
    assert.equal(little.length, 1);
    assert.ok(!p.part1[0]!.little && !p.part2[0]!.little, 'the gift opens each part');
    assert.ok(p.part1[2]!.little ?? p.part2[2]!.little, 'a last choice');
    parts[p.part1[2]!.little ? 0 : 1]!++;
    assert.deepEqual(little[0]!.owner, { fighter: 'julia', ability: CHARACTER_BY_ID.julia!.good.ultimate.id, from: 'julia' });
    assert.ok(!rightPads(p).includes(little[0]!.right), 'no bank word, so no room keeps clear of it');
    assert.equal(littlePad(p), little[0]!.right);
  }
  assert.ok(Math.min(...parts) > 15, `parts ${parts}`);
});

test('sentence gaps: always one in the attic, one in about LITTLE.sentence of the side rooms with a sentence game; a word the sentence prints, not the battle\'s, every word in time', () => {
  let rooms = 0;
  let gaps = 0;
  const second = [0, 0];
  const asked = new Set<string>();
  const store = new ProgressStore(memory());
  for (let seed = 1; seed <= 250; seed++) {
    const plans = episodePlans(store, houseInput({ little: { avoid: ['was'], sides: true } }), seeded(spread(seed)));
    const inEpisode: string[] = [];
    for (const p of plans) {
      if (p.kind !== 'sentence') continue;
      const all = sentenceRounds(p);
      const own = all.filter((r) => r.gap);
      if (p.slot === 'counter') assert.ok(all.length === 1 && own.length === 1, 'the attic: one sentence, its little word gone');
      else {
        rooms++;
        gaps += own.length;
        assert.ok(all.length === 2 && own.length <= 1, 'a side room: two sentences, one of them with a gap at most');
        assert.notEqual(all[0]!.sentence.frame, all[1]!.sentence.frame);
        assert.deepEqual(p.fetches, all.map((r) => r.sentence.key));
        assert.ok(!all[1]!.objects.includes(all[0]!.sentence.key), 'the first key is no picture beside the second');
        if (own.length) second[all.indexOf(own[0]!)]!++;
      }
      for (const { sentence, gap } of own) {
        assert.equal(tokenWord(sentence.tokens[gap!.at]!), gap!.right, sentence.tokens.join(' '));
        assert.ok(gap!.at < sentence.tokens.length - 1, 'never the last word');
        assert.equal(FRAME_BY_ID[sentence.frame]!.use, p.slot === 'counter' ? 'counter' : 'fetch');
        assert.notEqual(gap!.right, 'was');
        inEpisode.push(gap!.right);
        asked.add(gap!.right);
        store.record('little', gap!.right, true, 0);
      }
    }
    assert.equal(new Set(inEpisode).size, inEpisode.length, 'no word twice in an episode');
  }
  const share = gaps / rooms;
  assert.ok(Math.abs(share - RULES.sentence) < 0.12, `${gaps} of ${rooms}`);
  assert.ok(Math.min(...second) > gaps / 4, `in the first sentence ${second[0]}, in the second ${second[1]}`);
  assert.equal(asked.size, LITTLE_WORDS.length - 1, `never asked: ${LITTLE_WORDS.filter((w) => !asked.has(w))}`);
});

test('her save carries over: one from before the little words loads whole, and they are saved beside it', () => {
  const m = memory();
  const old = new ProgressStore(m);
  old.record('words', 'cat', true, 0);
  const key = [...m.data.keys()][0]!;
  const blob = JSON.parse(m.data.get(key)!) as Record<string, unknown>;
  delete blob.little;
  m.data.set(key, JSON.stringify(blob));
  const now = new ProgressStore(m);
  assert.equal(now.stat('words', 'cat').seen, 1);
  assert.equal(now.stat('little', 'was').seen, 0);
  now.record('little', 'was', false, 1);
  const after = JSON.parse(m.data.get(key)!) as Record<string, unknown> & { little: Record<string, unknown> };
  assert.deepEqual(Object.keys(after.little), ['was']);
  assert.deepEqual(after.words, blob.words);
});
