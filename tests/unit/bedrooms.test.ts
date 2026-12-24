/**
 * Her bedrooms (item 215): the draw (src/rules/bedrooms.ts, and through the
 * episode's own, src/episode/draws.ts), the shared layout of the magic rooms,
 * and their looks (`npm run art:bedroom`) against the pictures there are.
 */

import { existsSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ART_BY_ID } from '../../content/art/assets';
import { personOf } from '../../content/battle/roster';
import { BEDROOM_LOOKS } from '../../content/house/bedroomLooks';
import { BEDROOM_BY_ID, BEDROOMS, bedroomPictures, setPieces } from '../../content/house/bedrooms';
import { REACH } from '../../src/config';
import { rememberCast, resetEpisode, setCastOptions } from '../../src/episode/draws';
import { episode } from '../../src/episode/state';
import { BEDROOM_ROTATION, drawBedroom, liveBedrooms, OWN_ROOM } from '../../src/rules/bedrooms';
import { seededRand } from '../../src/rules/random';
import { progress } from '../../src/state/progress';

const MAGIC = BEDROOMS.filter((b) => b.show);
const ALL = BEDROOMS.map((b) => b.id);

/** `n` rooms in a row, each remembered as she wakes in it. */
function nights(n: number, recent: string[], live: readonly string[], seed = 1): string[] {
  const rand = seededRand(seed);
  const had = [...recent];
  for (let i = 0; i < n; i++) had.push(drawBedroom(had, rand, live));
  return had.slice(recent.length);
}

test('eight magic rooms and her own', () => {
  assert.ok(MAGIC.length >= 8);
  assert.equal(new Set(ALL).size, MAGIC.length + 1);
  assert.equal(BEDROOM_BY_ID[OWN_ROOM]!.show, undefined);
});

test('a room joins the draw by its promoted set alone', () => {
  assert.deepEqual(liveBedrooms({}), [OWN_ROOM]);
  assert.deepEqual(liveBedrooms({ ice_palace: { look: 1, picked: false, at: {} } }), [OWN_ROOM]);
  assert.deepEqual(liveBedrooms({ ice_palace: { look: 2, picked: true, at: {} } }), [OWN_ROOM, 'ice_palace']);
});

test('she goes round every room before one comes back, none twice running', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const had = nights(ALL.length * 5, [], ALL, seed);
    // Her own room is the one she has just been in.
    assert.notEqual(had[0], OWN_ROOM, `seed ${seed}`);
    for (let i = 0; i + ALL.length <= had.length; i++) assert.equal(new Set(had.slice(i, i + ALL.length)).size, ALL.length, `seed ${seed}, night ${i}`);
  }
});

test('two rooms take turns, one is always there, and a new one comes at once', () => {
  assert.deepEqual(nights(5, [], [OWN_ROOM, 'ice_palace']), ['ice_palace', OWN_ROOM, 'ice_palace', OWN_ROOM, 'ice_palace']);
  assert.deepEqual(nights(3, [], [OWN_ROOM]), [OWN_ROOM, OWN_ROOM, OWN_ROOM]);
  const had = nights(20, [], ALL.slice(0, 5));
  assert.equal(nights(1, had, ALL.slice(0, 6))[0], ALL[5]);
});

test('drawn episodes, every set taken as promoted: all nine rooms in turn with every ally', () => {
  const was = structuredClone(BEDROOM_LOOKS);
  try {
    for (const b of MAGIC) BEDROOM_LOOKS[b.id]!.picked = true;
    progress.reset();
    setCastOptions({ fixed: false, rand: seededRand(7), planRand: seededRand(8), bedroomRand: seededRand(9), overrides: {} });
    const had: string[] = [];
    const allies = new Map<string, Set<string>>();
    for (let e = 0; e < ALL.length * 10; e++) {
      resetEpisode();
      rememberCast();
      had.push(episode.bedroom);
      const ally = episode.ally ? personOf(episode.ally) : 'none';
      allies.set(ally, (allies.get(ally) ?? new Set()).add(episode.bedroom));
    }
    for (let i = 0; i + ALL.length <= had.length; i++) assert.equal(new Set(had.slice(i, i + ALL.length)).size, ALL.length, `episode ${i}: ${had.slice(i, i + 9).join(' ')}`);
    assert.deepEqual(progress.recentOf(BEDROOM_ROTATION).slice(-9), had.slice(-9));
    // Whoever the ally is, the room is only the next in turn.
    for (const [ally, rooms] of allies) assert.ok(rooms.size > 1, `${ally}: ${[...rooms].join(' ')}`);
  } finally {
    for (const [id, look] of Object.entries(was)) BEDROOM_LOOKS[id]!.picked = look.picked;
    setCastOptions({ fixed: true, overrides: {} });
    progress.reset();
  }
});

test('the default cast wakes in her own room and `?bedroom=` in any; neither is her rotation', () => {
  progress.reset();
  setCastOptions({ fixed: true });
  assert.equal(episode.bedroom, OWN_ROOM);
  setCastOptions({ fixed: false, bedroom: 'clock_tower', rand: seededRand(2) });
  resetEpisode();
  assert.equal(episode.bedroom, 'clock_tower');
  rememberCast();
  assert.deepEqual(progress.recentOf(BEDROOM_ROTATION), []);
  setCastOptions({ fixed: true, bedroom: null });
  progress.reset();
});

test('a magic room: six of her nine toys and three of its own, every place clear', () => {
  const own = new Set(BEDROOM_BY_ID[OWN_ROOM]!.objects.map((o) => o.id));
  const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const seen = new Set<string>();
  for (const b of MAGIC) {
    const mine = b.objects.filter((o) => !own.has(o.id));
    assert.equal(b.objects.length, 9, b.id);
    assert.equal(mine.length, 3, b.id);
    for (const o of mine) {
      assert.ok(!seen.has(o.id), `${b.id}: ${o.id}`);
      seen.add(o.id);
    }
    assert.equal(new Set(mine.map((o) => o.reaction)).size, 3, `${b.id}: three reactions of their own`);
    const { waker, door, show } = b;
    const people = [waker, { x: waker.x - 140, y: waker.y + 20 }, { x: door.x, y: door.y + 180 }, { x: door.x - 140, y: door.y + 50 }, { x: 140, y: 690 }];
    const up = { x: b.bed.x + 170, y: b.bed.y + 50 };
    for (const o of b.objects) {
      for (const p of people) assert.ok(far(o, p) > 90, `${b.id}: ${o.id} stands clear of the grown-ups`);
      assert.ok(far(o, door) > REACH, `${b.id}: ${o.id} is out of the door's way`);
      // She can stand at the showpiece with no toy nearer than it.
      assert.ok(far(o, { x: show!.x, y: show!.y + 40 }) > 95, `${b.id}: ${o.id} leaves the showpiece's front free`);
      for (const q of b.objects) assert.ok(q === o || far(o, q) > 80, `${b.id}: ${o.id} and ${q.id}`);
    }
    assert.ok(far(show!, up) > REACH, `${b.id}: she gets up clear of the showpiece`);
    assert.deepEqual(Object.keys(show!.set).sort(), Object.keys(setPieces(b)).sort(), `${b.id}: a brief for every piece`);
  }
});

test('every picture a bedroom draws is an asset with a file, and every magic room wears a look', () => {
  for (const b of BEDROOMS)
    for (const id of bedroomPictures(b)) {
      assert.ok(ART_BY_ID[id], `${b.id}: ${id}`);
      assert.ok(existsSync(`public/art/${id}.png`), `${b.id}: public/art/${id}.png`);
    }
  assert.deepEqual(Object.keys(BEDROOM_LOOKS).sort(), MAGIC.map((b) => b.id).sort());
  for (const [id, { at }] of Object.entries(BEDROOM_LOOKS)) for (const [k, v] of Object.entries(at)) for (const n of v) assert.ok(n >= 0 && n <= 1, `${id}: ${k}`);
});
