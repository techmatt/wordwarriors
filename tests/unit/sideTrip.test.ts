/**
 * One game by itself from the escape menu (item 225, src/episode/sideTrip.ts): her answers there are recorded, marked, and her
 * next episodes are drawn as if there had been no trip. `WW_SAVE=<a copy of her progress.json>` starts from her own save
 * (read only: the store has no storage here); without it, from a few played episodes.
 */

import '../variety/clock';

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { FIGHTS } from '../../content/battle/fights';
import { personOf } from '../../content/battle/roster';
import { ASIDE_GAMES, asideGame, type AsideId } from '../../src/episode/asideGames';
import { rememberCast, resetEpisode, seedRands, setCastOptions } from '../../src/episode/draws';
import { dropWaiting, goOn, resumeWaiting } from '../../src/episode/keep';
import { variant } from '../../src/episode/lineVariants';
import * as plans from '../../src/episode/plans';
import { beginTrip, endTrip, onSideTrip, tripFromTitle, underWay } from '../../src/episode/sideTrip';
import { currentStep, episode, steps, type Slot } from '../../src/episode/state';
import { choiceVillains } from '../../src/rules/cast';
import { difficulty, helpLevel, pickedLevel, setDifficulty } from '../../src/rules/difficulty';
import { skipsListening } from '../../src/rules/sentences';
import { ProgressStore, STORE_KEY } from '../../src/state/ProgressStore';
import { progress } from '../../src/state/progress';
import { readTries } from '../../src/state/tries';
import { answerFixed, answerPads, answerReads, answerSentences, answerThrows, modelCharge, readTag } from '../variety/answer';
import { memory } from './seeds';

/** She misses every fourth word asked. */
const reader = (from = 0) => {
  let n = from;
  return () => ++n % 4 !== 0;
};

function answerRoom(slot: Slot, right: () => boolean): void {
  const p = plans.planFor(slot);
  if (p.kind === 'sentence') answerSentences(p, right, () => true);
  else if (p.kind === 'charge') modelCharge(p);
  else {
    if (p.kind === 'shifter') answerFixed(p.shifter.links, right);
    answerReads(p.kind === 'shifter' ? p.shifter.links.filter((l) => l.beat === 'read').map((l) => l.to) : p.fetches, right, readTag(p));
  }
}

/** One episode drawn and answered; all it drew. */
function playEpisode(right: () => boolean): unknown {
  resetEpisode();
  rememberCast();
  episode.stepIndex = steps().findIndex((s) => s.kind === 'house');
  const drawn = structuredClone({ grab: plans.grabPlan(), house: plans.housePlan(), moves: plans.movePlan(), gift: plans.giftPads(), fight: plans.fightStyle().id, ending: plans.drawEnding() });
  for (const s of ['a', 'b', 'counter'] as const) answerRoom(s, right);
  const moves = plans.movePlan();
  answerPads([...moves.part1, ...moves.part2], right);
  answerThrows(right);
  for (const w of plans.grabPlan().words) progress.record('grabs', w, right(), 0, 'warmup');
  const { hero, ally, villain, primary, secondary, place, bedroom, look, story, lines, house } = structuredClone(episode);
  const said = [variant('right'), variant('room_find')];
  progress.remember('ending', plans.drawEnding());
  progress.episodeDone();
  return { drawn, hero, ally, villain, primary, secondary, place, bedroom, look, story, lines, throws: house.throws, said };
}

/** The trip's game answered as its scene would. */
function answerTrip(id: AsideId, right: () => boolean): void {
  const { room } = asideGame(id);
  if (room) return answerRoom(room.slot, right);
  if (id === 'warmup') {
    for (const w of plans.grabPlan().words) {
      progress.record('grabs', w, right(), 0, 'warmup');
      progress.setRampLevel('grab', w, 3);
    }
    return;
  }
  answerPads(plans.movePlan().part2, right);
  answerReads(plans.throwPlan(2).map((t) => t.right), right, 'throw');
}

const SAVE = process.env.WW_SAVE ? readFileSync(process.env.WW_SAVE, 'utf8') : null;

/** Her save, and an episode she is in the middle of. */
function begin(seed: number): () => boolean {
  if (SAVE) assert.ok(progress.replace(SAVE));
  else progress.reset();
  setDifficulty(2);
  setCastOptions({ fixed: false, always: {}, overrides: {}, fight: null, ...seedRands(seed) });
  const right = reader(seed);
  if (!SAVE) for (let i = 0; i < 3; i++) playEpisode(right);
  resetEpisode();
  rememberCast();
  episode.stepIndex = steps().findIndex((s) => s.kind === 'house');
  plans.grabPlan();
  answerRoom('a', right);
  return right;
}

const trips = ASIDE_GAMES.flatMap((g) => g.levels.map((level) => ({ id: g.id, level })));

test('the next episodes are the same with and without side trips before them, and between them', () => {
  // Each seed's own share of the games, so that all are played.
  const SEEDS = 6;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const next = (going: boolean): unknown[] => {
      const right = begin(seed * 101);
      const mine = trips.filter((_, i) => i % SEEDS === seed - 1);
      const away = (list: typeof trips) => {
        for (const { id, level } of going ? list : []) {
          const was = structuredClone(episode);
          beginTrip(id, level, { key: 'Hub' });
          answerTrip(id, reader(1));
          endTrip();
          assert.deepEqual(episode, was, `${id}: her episode as it stood`);
        }
      };
      away(mine);
      const out = [];
      for (let i = 0; i < 4; i++) {
        out.push(playEpisode(right));
        // At THE END, the episode over.
        away(mine.slice(i, i + 1));
      }
      const { recent, bag, moveBag, padBag, due, littleDue, grabLevels, bridgeLevels, episodes } = progress.snapshot();
      return [...out, { recent, bag, moveBag, padBag, due, littleDue, grabLevels, bridgeLevels, episodes }];
    };
    const without = next(false);
    const tries = JSON.stringify(progress.snapshot().tries).length;
    assert.deepEqual(next(true), without, `seed ${seed}`);
    assert.ok(JSON.stringify(progress.snapshot().tries).length > tries, 'her answers on the trips are in the log');
  }
});

test('a side trip is recorded as ever, marked in the log, and the grown-ups page shows it; the draws do not', () => {
  begin(7);
  const before = progress.snapshot();
  beginTrip('bridge', 3, { key: 'Hub' });
  const [word] = plans.planFor('a').fetches;
  const was = before.words[word!]?.seen ?? 0;
  answerReads([word!], () => false, 'bridge');
  assert.equal(progress.stat('words', word!).recent.at(-1), false, 'the game she plays sees her answer');
  assert.equal(progress.outsideHold(() => progress.stat('words', word!).seen), was + 1);
  endTrip();
  const now = progress.snapshot();
  assert.equal(now.words[word!]!.seen, was + 1);
  assert.equal(progress.stat('words', word!).seen, was);
  assert.equal(progress.outsideHold(() => progress.stat('words', word!).seen), was + 1);
  assert.equal(progress.stat('words', word!, 'session').recent.at(-1), false);
  const log = Object.values(now.tries!).map((d) => d.bridge ?? '').join(' ');
  assert.deepEqual(readTries(log).at(-1), { id: word, right: false, trip: true });
  assert.deepEqual(now.due, before.due);
  // Asked again in her own episode, both records have it.
  progress.record('words', word!, true, 0, 'move');
  assert.equal(progress.stat('words', word!).seen, was + 1);
  assert.equal(progress.snapshot().words[word!]!.seen, was + 2);
  // And it is all there when the save is read again.
  const storage = memory();
  storage.setItem(STORE_KEY, JSON.stringify(progress.snapshot()));
  assert.equal(new ProgressStore(storage).stat('words', word!).seen, was + 1);
});

test('every game is planned as itself at the level asked, whatever is recorded and whatever the knob says', () => {
  for (let k = 0; k < 2; k++) {
    begin(20 + k);
    setDifficulty(1);
    for (const { id, level } of trips) {
      const { slot } = beginTrip(id, level, { key: 'Hub' });
      assert.equal(pickedLevel(), level);
      assert.equal(helpLevel(3, 1), level);
      assert.equal(helpLevel(1, 1), level);
      assert.equal(skipsListening(progress, 'never_met'), level > 1);
      const { room } = asideGame(id);
      if (room) {
        assert.equal(slot, room.slot);
        const p = plans.planFor(room.slot);
        assert.equal(p.kind, room.kind, id);
        // A sentence visit shows both its kinds.
        if (p.kind === 'sentence') assert.equal(p.slot === 'counter' ? Boolean(p.gap) : !p.gap && Boolean(p.more?.gap), true, id);
      } else if (id === 'warmup') assert.equal(currentStep().kind, 'grab');
      else {
        const f = FIGHTS.find((x) => `fight:${x.id}` === id)!;
        assert.equal(plans.fightStyle().id, f.id);
        assert.deepEqual(currentStep(), { kind: 'battle', part: 2 });
        assert.ok(episode.fetched.length > 0 && plans.throwPlan(2).length > 0, 'something in her bag');
        assert.ok(plans.movePlan().part2.some((c) => c.little), 'its little word is in the part she plays');
        assert.ok(choiceVillains(episode.hero, episode.ally).includes(personOf(episode.villain)), `${id}: ${episode.villain} beside ${episode.ally}`);
        if (f.id === 'cook_off') assert.equal(episode.ally, 'dada_jason');
      }
      endTrip();
    }
    assert.equal(pickedLevel(), null);
    assert.equal(difficulty(), 1);
    assert.equal(helpLevel(3, 1), 1);
  }
  setDifficulty(2);
});

test('her episode waits in her save during a side trip only, and a reload goes on with it', () => {
  begin(3);
  const was = structuredClone(episode);
  assert.equal(progress.waiting, null);
  assert.equal(underWay(), true);
  beginTrip('rhyme', 2, { key: 'Hub' });
  assert.ok(progress.waiting);
  assert.equal(tripFromTitle(), false);
  const saved = progress.snapshot();
  // One game straight from another: still from where the first began.
  beginTrip('fight:brawl', 1, { key: 'Battle' });
  assert.deepEqual(endTrip(), { key: 'Hub' });
  assert.equal(progress.waiting, null);
  assert.equal(onSideTrip(), false);

  // The page closed on the way: the title has it. (The rands are a new page's: unseeded.)
  progress.replace(JSON.stringify(saved));
  resetEpisode();
  // The seed names an episode: nothing comes back over it.
  assert.equal(resumeWaiting(), false);
  assert.ok(progress.waiting);
  dropWaiting();
  assert.equal(goOn(), false);
  assert.notDeepEqual(episode, was);
});

test('every card has a picture Windows 10 can draw: no emoji newer than 2019', () => {
  const newer = /[\u{1FA74}-\u{1FA77}\u{1FA7B}-\u{1FA7F}\u{1FA83}-\u{1FA8F}\u{1FA96}-\u{1FAFF}]/u;
  assert.deepEqual(ASIDE_GAMES.filter((g) => !g.glyph || newer.test(g.glyph)).map((g) => g.id), []);
});

test('from the title and from THE END no episode is under way: out of the game is to the title', () => {
  begin(5);
  resetEpisode();
  assert.equal(underWay(), false);
  beginTrip('charge', 1, { key: 'Title' });
  assert.equal(progress.waiting, null);
  assert.equal(tripFromTitle(), true);
  endTrip();
  episode.stepIndex = steps().findIndex((s) => s.kind === 'victory');
  // On the map to the recap: the win counts as she leaves it, once.
  const { episodes } = progress.snapshot();
  beginTrip('charge', 1, { key: 'Journey' });
  assert.equal(tripFromTitle(), true);
  endTrip();
  plans.countWin();
  assert.equal(progress.snapshot().episodes, episodes + 1);
});

test('erased on the way (F8 twice), she comes home to an empty store', () => {
  begin(9);
  beginTrip('machine', 1, { key: 'Hub' });
  answerRoom('a', () => true);
  progress.reset();
  answerRoom('a', () => false);
  endTrip();
  assert.equal(progress.waiting, null);
  assert.equal(progress.snapshot().episodes, 0);
  assert.deepEqual(progress.recentOf('villain'), []);
});
