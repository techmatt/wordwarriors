/**
 * The battle's run of fetched things (src/rules/volleys.ts).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fetchBeats } from '../../src/rules/volleys';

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
