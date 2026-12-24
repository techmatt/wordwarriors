/**
 * The battle's run of fetched things (src/rules/volleys.ts).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { NO_BAG_COPY } from '../../content/phonics/sentences';
import { firstSound } from '../../src/rules/bank';
import { seededRand } from '../../src/rules/random';
import { fetchBeats, planThrows } from '../../src/rules/volleys';
import { ProgressStore } from '../../src/state/ProgressStore';
import { memory } from './seeds';

test("fetchBeats: each room's words one volley, the entry hall's two as well (item 207); a word from no room its own", () => {
  // The warm-up (LAMP, KING), a bridge (3) and a Shape-Shifter (4): nine things, three beats.
  const fetched = ['lamp', 'king', 'sun', 'map', 'fish', 'bat', 'bag', 'bug', 'mug'];
  const rooms = [['lamp', 'king'], ['sun', 'map', 'fish'], ['bat', 'bag', 'bug', 'mug']];
  assert.deepEqual(fetchBeats(fetched, rooms), rooms);
  // A word she has not fetched (the runes' own, MOM) is not in its room's volley.
  assert.deepEqual(fetchBeats(['lamp', 'king', 'net'], [['lamp', 'king'], ['net', 'cat']]), [['lamp', 'king'], ['net']]);
  // Words the plans do not know (a `?fetched=` URL) each keep their beat.
  assert.deepEqual(fetchBeats(['hat', 'pig'], []), [['hat'], ['pig']]);
});

const store = () => new ProgressStore(memory());

test("planThrows (item 209): each volley asks for one of its own words, beside others still in her bag", () => {
  const beats = [['lamp', 'king'], ['sun', 'map', 'fish'], ['bat', 'jug']];
  const sizes = new Set<number>();
  for (let seed = 1; seed <= 60; seed++) {
    const s = store();
    const one = planThrows(s, beats, [], seededRand(seed));
    assert.equal(one.length, beats.length);
    for (const [i, { words, right }] of one.entries()) {
      assert.ok(beats[i]!.includes(right));
      assert.ok(words.includes(right));
      assert.equal(new Set(words).size, words.length);
      assert.ok(words.length === 2 || words.length === 3);
      sizes.add(words.length);
      // Nothing thrown already is offered again; the last volley alone may have too few left for three pads.
      const bag = beats.slice(i).flat();
      const other = words.filter((w) => !bag.includes(w));
      assert.equal(other.length, Math.max(0, words.length - bag.length), `${words} from ${bag}`);
      assert.ok(!other.some((w) => beats.flat().includes(w)), 'a word already thrown');
    }
    // Part 2 asks for other words than part 1.
    const asked = one.map((t) => t.right);
    for (const t of planThrows(s, beats, asked, seededRand(seed + 1000))) assert.ok(!asked.includes(t.right));
  }
  assert.deepEqual([...sizes].sort(), [2, 3]);
});

test("planThrows (hunt 15): a last volley that starts alike (NET, NEST) goes past the bag for its wrong pads, until the word is firm", () => {
  const starts = (s: ProgressStore) => {
    let alike = 0;
    for (let seed = 1; seed <= 60; seed++) {
      for (const beat of [['net', 'nest'], ['bat', 'bag', 'bug', 'mug']]) {
        const [t] = planThrows(s, [beat], [], seededRand(seed));
        assert.ok(t!.words.length >= 2);
        alike += t!.words.filter((w) => w !== t!.right && firstSound(w) === firstSound(t!.right)).length;
      }
    }
    return alike;
  };
  assert.equal(starts(store()), 0);
  const s = store();
  for (const w of ['net', 'nest', 'bat', 'bag', 'bug', 'mug']) for (let i = 0; i < 6; i++) s.record('words', w, true, 0);
  assert.ok(starts(s) > 0, 'a firm word keeps its look-alike');
});

test('planThrows: one thing in her bag stands beside words she has read; a new store still has a choice', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = store();
    for (const w of ['pig', 'cup', 'mom', 'dad']) s.record('words', w, true, 0);
    const [t] = planThrows(s, [['flag']], ['flag'], seededRand(seed));
    assert.equal(t!.right, 'flag');
    for (const w of t!.words) assert.ok(['flag', 'pig', 'cup'].includes(w), w);
    const [fresh] = planThrows(store(), [['flag']], [], seededRand(seed));
    assert.ok(fresh!.words.length >= 2);
    assert.ok(!fresh!.words.some((w) => NO_BAG_COPY.has(w)));
  }
});

test("planThrows: Charge's words, still in the bag, stand as wrong pads and are never asked for", () => {
  let stood = 0;
  for (let seed = 1; seed <= 40; seed++) {
    for (const { words, right } of planThrows(store(), [['sun', 'map']], [], seededRand(seed), ['flag', 'vet'])) {
      assert.ok(['sun', 'map'].includes(right));
      for (const w of words) assert.ok(['sun', 'map', 'flag', 'vet'].includes(w), w);
      if (words.some((w) => ['flag', 'vet'].includes(w))) stood++;
    }
  }
  assert.ok(stood > 0);
});
