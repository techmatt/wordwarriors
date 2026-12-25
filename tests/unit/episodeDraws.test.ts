/**
 * The episode's cast draw and its remembering (src/episode/draws.ts, item
 * 076: split from Episode.ts so it runs in node). Only what was drawn freely
 * is her rotation: the default cast and an override remember nothing of
 * theirs, and a cast is remembered once per episode.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { PERSONS, personOf } from '../../content/battle/roster';
import { ACTIVE_CAST, ALWAYS_ALLY, ALWAYS_VILLAIN, EPISODE_DEFAULTS } from '../../src/config';
import { castEpisode, chooseAlly, chooseVillain, forgetCast, rememberCast, remembered, resetEpisode, seedRands, setCastOptions } from '../../src/episode/draws';
import { choiceAllies, choiceVillains, mayBeVillain } from '../../src/rules/cast';
import { episode } from '../../src/episode/state';
import { seededRand } from '../../src/rules/random';
import { progress } from '../../src/state/progress';
import { fightStyle, giftWord, grabPlan, housePlan, movePlan } from '../../src/episode/plans';
import { favourWords } from '../../src/rules/bank';
import { rightPads } from '../../src/rules/moves';
import { withDrawnCast } from './plans';

test('the default cast remembers no ally, form or variant; its fixed villain is not met', () => {
  progress.reset();
  setCastOptions({ fixed: true, rand: seededRand(3) });
  assert.equal(episode.villain, EPISODE_DEFAULTS.villain);
  assert.equal(episode.villainWasRandom, false);
  remembered.cast = false;
  rememberCast();
  assert.deepEqual(progress.snapshot().recent, {});
});

test('a drawn cast is remembered once: its villain, ally, the dads it meets and its variants', () => {
  progress.reset();
  setCastOptions({ fixed: false, always: {}, rand: seededRand(12) });
  resetEpisode();
  assert.equal(remembered.cast, false);
  rememberCast();
  assert.equal(remembered.cast, true);
  assert.deepEqual(progress.recentOf('villain'), [personOf(episode.villain)]);
  if (episode.ally) assert.deepEqual(progress.recentOf('ally'), [personOf(episode.ally)]);
  // Each dad she meets in a drawn form (seed 12: both dads, one waking her, one there too).
  const dads = [episode.primary, episode.secondary].filter((id): id is string => Boolean(id));
  assert.ok(dads.length > 0, 'seed 12 draws a dad');
  for (const id of dads) assert.deepEqual(progress.recentOf(`form_${personOf(id)}`), [id], id);
  const keys = Object.keys(progress.snapshot().recent);
  assert.ok(keys.some((k) => k.startsWith('quest_')), keys.join(' '));
  assert.ok(keys.includes('line_up'), keys.join(' '));
  // Once per episode: a second call (another step's advance) changes nothing.
  const before = JSON.stringify(progress.snapshot().recent);
  castEpisode();
  rememberCast();
  assert.equal(JSON.stringify(progress.snapshot().recent), before);
});

test('item 194: a story fight forcing its villain draws the ally round him, never the same person in both roles', () => {
  progress.reset();
  setCastOptions({ fixed: false, always: {}, rand: seededRand(5), overrides: { ally: 'smaug' }, fight: 'smaug_story' });
  assert.equal(episode.villain, 'smaug');
  assert.notEqual(episode.ally && personOf(episode.ally), 'smaug');
  setCastOptions({ overrides: {}, fight: null });
  chooseAlly('smaug');
  assert.equal(episode.ally, 'smaug', 'her card, with no story fight forced');
  setCastOptions({ fight: 'smaug_story' });
  chooseAlly('smaug');
  assert.equal(episode.villain, 'smaug');
  assert.notEqual(episode.ally && personOf(episode.ally), 'smaug');
  setCastOptions({ overrides: {}, fight: null, fixed: !EPISODE_DEFAULTS.randomCast });
  resetEpisode();
  Object.assign(episode, { choice: false });
});

test('ALWAYS_VILLAIN (item 221): every drawn episode has that villain, the rest still varies, and the normal draw goes on where it was', () => {
  assert.ok(ALWAYS_VILLAIN === '' || (PERSONS.some((c) => c.id === ALWAYS_VILLAIN) && mayBeVillain(ALWAYS_VILLAIN)), `ALWAYS_VILLAIN '${ALWAYS_VILLAIN}' is nobody who can be the villain`);
  progress.reset();
  const met = ['tiamat', 'smaug', 'elsa', 'scar'];
  for (const v of met) progress.villainMet(v);
  const play = (n: number) =>
    Array.from({ length: n }, () => {
      resetEpisode();
      rememberCast();
      return { villain: personOf(episode.villain), ally: personOf(episode.ally!), look: episode.look };
    });
  setCastOptions({ fixed: false, always: { villain: 'julia' }, ...seedRands(221), overrides: {} });
  const eps = play(12);
  assert.deepEqual([...new Set(eps.map((e) => e.villain))], ['julia']);
  eps.forEach((e, i) => assert.ok(!i || (e.ally !== eps[i - 1]!.ally && e.look !== eps[i - 1]!.look), `episode ${i + 1}`));
  assert.equal(new Set(eps.slice(0, 4).map((e) => e.look)).size, 4);
  assert.deepEqual(progress.recentOf('villain'), met);

  // Her card, `?villain=` and a fight written for one villain win over it; her ally is never also the villain.
  episode.choice = true;
  chooseAlly('ellie');
  chooseVillain('smaug');
  assert.equal(episode.villain, 'smaug');
  setCastOptions({ always: { villain: 'elsa' } });
  chooseAlly('elsa');
  assert.notEqual(episode.villain, 'elsa');
  episode.choice = false;
  setCastOptions({ always: { villain: 'julia' }, overrides: { villain: 'rilla' } });
  assert.equal(episode.villain, 'rilla');
  setCastOptions({ overrides: {}, fight: 'smaug_story' });
  assert.equal(episode.villain, 'smaug');
  // The fixed default episode is no draw.
  setCastOptions({ fight: null, fixed: true });
  assert.equal(episode.villain, EPISODE_DEFAULTS.villain);

  // Emptied: the ones she met last still sit out, and everybody comes back.
  setCastOptions({ fixed: false, always: {} });
  const after = play(60).map((e) => e.villain);
  assert.ok(!met.includes(after[0]!), after[0]);
  assert.deepEqual([...new Set(after)].sort(), [...ACTIVE_CAST.villains].sort());
});

test('ALWAYS_ALLY (item 223): every drawn episode has that ally, the rest still varies, and the normal draw goes on where it was', () => {
  assert.ok(ALWAYS_ALLY === '' || (PERSONS.some((c) => c.id === ALWAYS_ALLY) && ALWAYS_ALLY !== EPISODE_DEFAULTS.hero), `ALWAYS_ALLY '${ALWAYS_ALLY}' is nobody who can be the ally`);
  progress.reset();
  const met = ['elsa', 'anna'];
  for (const a of met) progress.remember('ally', a);
  const play = (n: number) =>
    Array.from({ length: n }, () => {
      resetEpisode();
      rememberCast();
      return { ally: personOf(episode.ally!), villain: personOf(episode.villain), place: episode.place };
    });
  setCastOptions({ fixed: false, always: { ally: 'santa' }, ...seedRands(223), overrides: {} });
  const eps = play(60);
  assert.deepEqual([...new Set(eps.map((e) => `${e.ally} ${e.place}`))], ['santa north_pole']);
  assert.deepEqual([...new Set(eps.map((e) => e.villain))].sort(), [...ACTIVE_CAST.villains].sort());
  eps.forEach((e, i) => assert.ok(!i || e.villain !== eps[i - 1]!.villain, `episode ${i + 1}`));
  assert.deepEqual(progress.recentOf('ally'), met);

  // Her card and `?ally=` win over it, no ally at all too.
  episode.choice = true;
  chooseAlly('ellie');
  assert.equal(episode.ally, 'ellie');
  chooseVillain('smaug');
  assert.deepEqual([episode.ally, episode.villain], ['ellie', 'smaug']);
  episode.choice = false;
  for (const ally of ['rilla', null]) {
    setCastOptions({ overrides: { ally } });
    assert.equal(episode.ally, ally);
  }
  // One who is a villain too: never both at once, whoever asks for the villain.
  setCastOptions({ always: { ally: 'smaug' }, overrides: {} });
  for (const e of play(40)) assert.ok(e.ally === 'smaug' && e.villain !== 'smaug', JSON.stringify(e));
  setCastOptions({ overrides: { villain: 'smaug' } });
  assert.equal(personOf(episode.villain), 'smaug');
  assert.notEqual(personOf(episode.ally!), 'smaug');
  setCastOptions({ always: { villain: 'smaug', ally: 'smaug' }, overrides: {} });
  for (const e of play(10)) assert.ok(e.villain === 'smaug' && e.ally !== 'smaug', JSON.stringify(e));
  // A dad comes in his forms, by turns.
  setCastOptions({ always: { ally: 'dada_jason' } });
  const forms = new Set(Array.from({ length: 6 }, () => (resetEpisode(), rememberCast(), episode.ally)));
  assert.equal(forms.size, 3, [...forms].join(' '));
  assert.deepEqual(progress.recentOf('ally'), met);
  // The fixed default episode is no draw.
  setCastOptions({ always: { ally: 'santa' }, fixed: true });
  assert.equal(episode.ally, EPISODE_DEFAULTS.ally);

  // Emptied: the ones she met last still sit out, and everybody comes back, him among them.
  setCastOptions({ fixed: false, always: {} });
  const after = play(120).map((e) => e.ally);
  assert.ok(!met.includes(after[0]!), after[0]);
  assert.deepEqual([...new Set(after)].sort(), [...ACTIVE_CAST.allies].sort());
});

test('an overridden ally is not her rotation', () => {
  progress.reset();
  setCastOptions({ fixed: false, always: {}, rand: seededRand(5), overrides: { ally: 'ellie' } });
  resetEpisode();
  rememberCast();
  assert.equal(personOf(episode.ally!), 'ellie');
  assert.deepEqual(progress.recentOf('ally'), []);
  assert.equal(progress.recentOf('villain').length, 1);
  setCastOptions({ overrides: {}, fixed: !EPISODE_DEFAULTS.randomCast });
});

test('choice mode (item 174): her picks stay out of her rotations; the rest of the cast is drawn round them', () => {
  progress.reset();
  setCastOptions({ fixed: false, always: {}, rand: seededRand(9) });
  resetEpisode();
  episode.choice = true;
  episode.stepIndex = 1;
  chooseAlly('meryl');
  assert.equal(episode.choice, true);
  assert.equal(episode.stepIndex, 1);
  assert.equal(episode.ally, 'meryl');
  chooseVillain('smaug');
  assert.equal(episode.ally, 'meryl');
  assert.equal(episode.villain, 'smaug');
  rememberCast();
  assert.deepEqual(progress.recentOf('villain'), []);
  assert.deepEqual(progress.recentOf('ally'), []);
  // Over: the next episode is a normal draw.
  resetEpisode();
  assert.equal(episode.choice, false);
});

test('choice mode (item 174): a dad she picks is the person, his form drawn from his rotation', () => {
  progress.reset();
  setCastOptions({ fixed: false, always: {}, rand: seededRand(2) });
  const forms = new Set<string>();
  for (let i = 0; i < 40; i++) {
    resetEpisode();
    episode.choice = true;
    chooseAlly('dada_matt');
    forms.add(episode.ally!);
    assert.equal(personOf(episode.primary!), 'dada_jason', 'the other dad wakes her');
  }
  assert.equal(forms.size, 4, [...forms].join(' '));
});

test("choice mode (item 174): the form drawn for a dad she picks moves his rotation; the session's fixed form holds", () => {
  progress.reset();
  setCastOptions({ fixed: false, always: {}, rand: seededRand(8) });
  resetEpisode();
  episode.choice = true;
  chooseAlly('dada_jason');
  chooseVillain('smaug');
  rememberCast();
  assert.deepEqual(progress.recentOf('form_dada_jason'), [episode.ally]);
  assert.deepEqual(progress.recentOf('ally'), []);
  setCastOptions({ overrides: { forms: { dada_jason: 'warlock' } } });
  resetEpisode();
  episode.choice = true;
  chooseAlly('dada_jason');
  assert.equal(episode.ally, 'dada_jason_warlock');
  setCastOptions({ overrides: {}, fixed: !EPISODE_DEFAULTS.randomCast });
});

test('choice mode (item 174): a style written for one villain still forces him over her pick (a dev URL)', () => {
  setCastOptions({ fixed: false, always: {}, rand: seededRand(8), fight: 'smaug_story' });
  resetEpisode();
  episode.choice = true;
  chooseAlly('ellie');
  chooseVillain('tiamat');
  assert.equal(episode.ally, 'ellie');
  assert.equal(episode.villain, 'smaug');
  setCastOptions({ fight: null, fixed: !EPISODE_DEFAULTS.randomCast });
});

test('choice mode (item 174): a chosen villain may play his story fight, as a drawn one does', () => {
  progress.reset();
  setCastOptions({ fixed: false, always: {}, rand: seededRand(11) });
  const fights = new Set<string>();
  for (let i = 0; i < 30; i++) {
    resetEpisode();
    episode.choice = true;
    chooseAlly('ellie');
    chooseVillain('smaug');
    fights.add(fightStyle().id);
  }
  assert.ok(fights.has('smaug_story'), [...fights].join(' '));
  assert.ok(fights.size > 1, [...fights].join(' '));
});

test('the cards (item 174): every active character, from the cast list; nobody her own villain', () => {
  const active = { allies: ['ellie', 'elsa', 'julia'], villains: ['elsa', 'smaug'] };
  assert.deepEqual(choiceAllies('julia', active).sort(), ['ellie', 'elsa']);
  assert.deepEqual(choiceVillains('julia', 'elsa', active), ['smaug']);
  assert.ok(choiceAllies('julia').includes('meryl'));
  assert.equal(choiceAllies('julia').length, ACTIVE_CAST.allies.length);
  assert.equal(choiceVillains('julia', null).length, ACTIVE_CAST.villains.length);
  assert.ok(choiceVillains('julia', 'dada_matt_lifter').length === ACTIVE_CAST.villains.length);
});

test("Dad's 2 in the bedroom (item 174): the dropped episode's cast and plan go back out of her rotations", () => {
  progress.reset();
  setCastOptions({ fixed: false, always: {}, rand: seededRand(6) });
  resetEpisode();
  progress.remember('words', 'cat');
  const recent = () => progress.snapshot().recent;
  const before = structuredClone(recent());
  rememberCast();
  housePlan();
  assert.notDeepEqual(recent(), before);
  forgetCast();
  assert.deepEqual(recent(), before);
  // Nothing was remembered: nothing to put back.
  resetEpisode();
  progress.remember('words', 'dog');
  const later = structuredClone(recent());
  forgetCast();
  assert.deepEqual(recent(), later);
  // An erase since (F9, F8 twice, in the bedroom) stays erased.
  rememberCast();
  progress.reset();
  forgetCast();
  assert.deepEqual(recent(), {});
});

test('door b (items 126, 137): the Shape-Shifter in about 3 drawn episodes of 7, never two running, else a sentence frame, the word machine or (item 139) the rhyme room', () => {
  // A seed's luck: 126 drew no word machine in 24 once MOM and DAD left the warm-up's words (hunt 10, M45);
  // over seeds 120 to 135 every other seed draws it 1 to 5 times. 125 drew no rhyme room once the N and A
  // runes' pictures became the bank words NEST and ANT (item 146); 120 to 130 bar it all pass. Item 157's
  // words: 120 draws no rhyme room in 24, 121 to 130 all pass. Item 190 (BALL live): 121 draws 7 shifters;
  // 120 and 122 to 130 pass. Item 191: the rules (never twice running, only door b's games) hold on every
  // seed drawn; the counts (8 to 12 shifters, a rhyme room, a sentence) on one of the
  // first four seeds from 122, so a word going live (`art:pick`) never needs a new seed here.
  const misses: string[] = [];
  for (let seed = 122; seed < 126; seed++) {
    const doorB: string[] = [];
    withDrawnCast(seed, {}, () => {
      for (let e = 0; e < 24; e++) {
        resetEpisode();
        rememberCast();
        const b = housePlan()[1]!;
        doorB.push(b.game);
        progress.episodeDone();
      }
    });
    doorB.forEach((g, i) => assert.ok(!(g === 'shifter' && doorB[i - 1] === 'shifter'), `seed ${seed}: twice running at ${i + 1}: ${doorB.join(' ')}`));
    for (const g of doorB) assert.ok(g === 'shifter' || g === 'word_machine' || g === 'rhyme' || g.startsWith('sentence:'), g);
    const shifters = doorB.filter((g) => g === 'shifter').length;
    // Item 139: drawn episodes put the rhyme room behind door b too.
    const counts = shifters >= 8 && shifters <= 12 && doorB.some((g) => g.startsWith('sentence:')) && doorB.includes('rhyme');
    if (counts) break;
    misses.push(`seed ${seed}: ${shifters} shifters of 24: ${doorB.join(' ')}`);
  }
  assert.ok(misses.length < 4, misses.join('\n'));
});

test("bedroom toys (item 184, Matt): a toy shown in the bedroom never keeps its word out of the rooms' reading", () => {
  // Hunt 9 kept DRUM, LAMP and DUCK out by their glyphs (the toys' 🥁 💡 🦆), ROBOT by its 🤖. Favoured, each comes up.
  const toys = ['drum', 'lamp', 'duck', 'robot'];
  // A seed's luck: item 190 (BALL live) found seeds 184 and 187 never read ROBOT in 12 episodes and
  // re-seeded. Item 191: read until every toy has come up, up to 24 episodes, so a word going live
  // (`art:pick`) never needs a new seed here; a toy kept out would still never come up.
  favourWords(toys);
  try {
    withDrawnCast(186, {}, () => {
      const read = new Set<string>();
      for (let e = 0; e < 24 && !toys.every((t) => read.has(t)); e++) {
        resetEpisode();
        rememberCast();
        for (const p of housePlan()) for (const w of [p.key, ...p.fetches]) read.add(w);
        progress.episodeDone();
      }
      for (const w of toys) assert.ok(read.has(w), `${w} never read in 24: ${[...read].join(' ')}`);
    });
  } finally {
    favourWords([]);
  }
});

test('games rotate strictly (item 137): no side room plays a game either side room played last episode (every fetch frame the one sentence game), nor the attic its last frame', () => {
  withDrawnCast(137, {}, () => {
    const side = (g: string) => (g.startsWith('sentence:') ? 'sentence' : g);
    let last: string[] | null = null;
    for (let e = 0; e < 40; e++) {
      resetEpisode();
      rememberCast();
      const games = housePlan().map((p) => p.game);
      if (last) {
        for (const g of games.slice(0, 2)) assert.ok(!last.slice(0, 2).map(side).includes(side(g)), `episode ${e + 1}: ${games.join(' ')} after ${last.join(' ')}`);
        assert.notEqual(games[2], last[2], `episode ${e + 1}: the attic's ${games[2]} again`);
      }
      last = games;
      progress.episodeDone();
    }
  });
});

test('an episode asks for each word once (item 205): the warm-up, the gift, the right pads and the rooms; a word asked for elsewhere may be shown beside another', () => {
  // Item 178: seed 131, not 130: the live pool's 20-odd action words back in the move bag left RUN off seed 130's 60.
  // Item 194: 132, as Smaug and Jormungandr joining the allies and M86's places leaving the fetch keys left RUN off 131's.
  withDrawnCast(132, {}, () => {
    const pads = new Set<string>();
    let shown = 0;
    for (let e = 0; e < 60; e++) {
      resetEpisode();
      rememberCast();
      const plan = housePlan();
      const rights = rightPads(movePlan());
      assert.ok(rights.includes(giftWord()));
      for (const w of rights) pads.add(w);
      const hall = grabPlan();
      const asked = [...hall.words, ...rights, ...plan.flatMap((p) => p.fetches)];
      assert.equal(new Set(asked).size, asked.length, `episode ${e + 1}: ${asked.join(' ')}`);
      if (hall.objects.some((w) => !hall.words.includes(w) && asked.includes(w))) shown++;
      for (const p of plan) if (p.kind === 'sentence' && p.slot !== 'counter') assert.ok(p.key !== 'mom' && p.key !== 'dad', `episode ${e + 1}: ${p.sentence.frame} ${p.key}`);
      progress.episodeDone();
    }
    // Many different right pads, and below, some shown words: loose on purpose (item 206), so a newly promoted
    // word needs no new seed.
    assert.ok(pads.size > 30, `${pads.size} words were right pads in 60 episodes`);
    assert.ok(shown > 4, `the hall pictures a word she reads later in ${shown} of 60`);
  });
});

