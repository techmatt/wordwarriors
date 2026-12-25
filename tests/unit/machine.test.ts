/**
 * Item 026: the word machine's families and rounds, its place in the pool and
 * the room plans, and its lines under the speech rule.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BANK } from '../../content/phonics/bank';
import { FAMILIES, FAMILY_BY_RIME, FAMILY_WORDS, isCluster, partsOf, sillyWord } from '../../content/phonics/families';
import { FETCH_BY_WORD } from '../../content/phonics/sentences';
import { MOVE_WORDS } from '../../content/battle/roster';
import { PICTURE_WORDS } from '../../content/phonics/words';
import { narratorLine, rimeLine, sillyLine } from '../../content/voice/ids';
import { NARRATOR_LINES } from '../../content/voice/script';
import { WORD_MACHINE } from '../../src/config';
import { MINIGAMES, MINIGAME_BY_ID, SENTENCE_GAMES, WORD_MACHINE_GAME, drawGames } from '../../src/rules/minigames';
import { episodePlans } from '../../src/rules/rooms';
import { soundOut } from '../../src/rules/soundOut';
import { machineWords, planMachine } from '../../src/rules/wordMachine';
import { ProgressStore } from '../../src/state/ProgressStore';
import { composeLines } from '../../tools/voice/compose';
import { houseInput } from './plans';
import { memory, seededLcg as seeded, spread } from './seeds';

const rimeOf = (w: string) => partsOf(w).rime;
const onsetOf = (w: string) => partsOf(w).onset;
const clustered = (w: string) => isCluster(onsetOf(w));

test('families: every bank rime in RIMES with two or more pictured words, and FLAME alone; make mode builds only the pictured ones', () => {
  const pictured = new Set(PICTURE_WORDS.filter((w) => w.decodable).map((w) => w.word));
  // Item 037: the bank's new rimes joined 035's seven. Item 040: a family needs two
  // familiar pictures, so -AM -EG -IG -IN -OD -OP -UB -UT left (WIG, PEG, ROD... are odd).
  // Item 043: PIN is familiar again, so -IN (PIN BIN) is back; -IG still has only PIG.
  // Item 056: -ING -OCK (KING RING WING, ROCK SOCK LOCK). Item 157: -UB (TUB CUB) and -UT (NUT HUT) are back.
  // Item 178: the odd words live again bring back -EG (LEG PEG), -IG (PIG WIG FIG), -IN (PIN BIN FIN),
  // -OD (ROD POD) and -OP (MOP TOP).
  // Item 224: the blend and digraph words' families, FLAME's of one.
  assert.deepEqual(FAMILIES.map((f) => f.rime).sort(), ['ag', 'ain', 'ake', 'am', 'ame', 'an', 'ap', 'ar', 'at', 'ed', 'eep', 'eg', 'ell', 'en', 'est', 'et', 'ib', 'ick', 'ig', 'in', 'ing', 'ip', 'ock', 'od', 'og', 'op', 'ox', 'ub', 'ug', 'um', 'un', 'ut']);
  assert.deepEqual(FAMILIES.filter((f) => f.lone).map((f) => [f.rime, ...f.words]), [['ame', 'flame']]);
  for (const f of FAMILIES) {
    assert.ok(f.words.length >= (f.lone ? 1 : 2), `${f.rime} has two pictures to build: ${f.words.join(', ')}`);
    for (const w of f.all) {
      assert.ok(onsetOf(w), `${w} has a tile`);
      assert.equal(onsetOf(w) + rimeOf(w), w);
      assert.equal(rimeOf(w), f.rime);
    }
    for (const w of f.words) {
      assert.ok(f.all.includes(w));
      assert.ok(pictured.has(w), `${w} is a pictured word`);
      assert.ok(FETCH_BY_WORD[w], `${w} is a battle item`);
    }
  }
  // Item 054's MAT joined -AT by itself; item 127 stored MAT and RAT, and JUG and MUG; item 178 made them
  // (and VAT, odd since 040) live again.
  assert.deepEqual(FAMILY_BY_RIME.at!.words.sort(), ['bat', 'cat', 'hat', 'mat', 'rat', 'vat']);
  assert.deepEqual(FAMILY_BY_RIME.ug!.words.sort(), ['bug', 'jug', 'mug', 'plug', 'rug', 'slug']);
  assert.deepEqual(FAMILY_BY_RIME.ug!.all.sort(), ['bug', 'hug', 'jug', 'mug', 'plug', 'rug', 'slug', 'tug']);
  // A blend or digraph is one tile, a long-vowel word split before its vowel sound.
  assert.deepEqual(partsOf('star'), { onset: 'st', rime: 'ar' });
  assert.deepEqual(partsOf('snake'), { onset: 'sn', rime: 'ake' });
  assert.deepEqual(partsOf('chick'), { onset: 'ch', rime: 'ick' });
});

test('silly onsets make nonsense: no bank word, no move word, never the family\'s own onsets, nothing on the block list', () => {
  // Every word the bank has, from any rime: no silly word may be one of them.
  const real = new Set<string>([...BANK.map((w) => w.word), ...PICTURE_WORDS.map((w) => w.word), ...MOVE_WORDS]);
  // Real words, names, homophones and slurs a careless list could make; none may be a silly word.
  const blocked = [
    'zap', 'yap', 'jap', 'fap', 'dap', 'bap', 'wap', 'zen', 'yen', 'fen', 'wen', 'sen', 'jen', 'ken', 'ben', 'len', 'ren', 'den', 'ten', 'men',
    'jan', 'dan', 'nan', 'han', 'yan', 'gan', 'kan', 'wan', 'kat', 'nat', 'wat', 'gat', 'jat', 'vat', 'fat', 'yet', 'fet', 'ret', 'het',
    'fog', 'hog', 'jog', 'bog', 'cog', 'kog', 'nog', 'pog', 'tog', 'gog', 'vog', 'zog', 'mog', 'wog', 'set', 'get', 'let', 'met', 'pet', 'vet', 'wet',
    'dug', 'lug', 'pug', 'vug', 'fug', 'hug', 'tug', 'nug', 'zug', 'cug', 'gug', 'sug',
    // Item 037's rimes.
    'nig', 'big', 'dig', 'gig', 'jig', 'rig', 'zig', 'cig', 'mig', 'tig', 'lig', 'sig', 'vig', 'yig',
    'bin', 'din', 'gin', 'kin', 'sin', 'tin', 'win', 'yin', 'jin', 'lin', 'rin', 'min', 'vin', 'zin', 'cin',
    'beg', 'keg', 'meg', 'reg', 'veg', 'neg', 'feg', 'deg', 'geg',
    'bam', 'cam', 'dam', 'ham', 'lam', 'tam', 'yam', 'pam', 'sam', 'gam', 'fam', 'nam', 'kam',
    'wop', 'vop', 'bop', 'hop', 'pop', 'cop', 'lop', 'sop', 'fop', 'kop', 'gop', 'dop',
    'jox', 'nox', 'rox', 'mox', 'hox', 'dox', 'kox', 'lox', 'pox', 'sox', 'vox', 'cox', 'tox',
    'cod', 'god', 'hod', 'nod', 'sod', 'tod', 'bod', 'mod', 'kod', 'zod', 'yod', 'lod', 'vod', 'wod',
    'run', 'dun', 'fun', 'gun', 'nun', 'pun', 'tun', 'hun', 'jun', 'yun', 'kun', 'mun', 'wun', 'lun',
    'but', 'cut', 'gut', 'jut', 'put', 'rut', 'tut', 'mut', 'kut', 'wut', 'zut', 'yut', 'fut', 'sut',
    'cub', 'dub', 'hub', 'nub', 'pub', 'rub', 'bub', 'lub', 'yub', 'gub', 'wub',
    // Item 224's rimes, one letter then blends.
    'fag', 'gag', 'hag', 'jag', 'kag', 'lag', 'mag', 'nag', 'rag', 'sag', 'tag', 'wag', 'yag', 'zag', 'dag', 'vag',
    'brag', 'crag', 'drag', 'shag', 'slag', 'snag', 'stag', 'swag', 'skag', 'clag',
    'fain', 'gain', 'lain', 'main', 'pain', 'vain', 'wain', 'zain', 'cain', 'dain', 'jain', 'bain', 'sain',
    'brain', 'chain', 'drain', 'grain', 'plain', 'slain', 'spain', 'stain', 'swain', 'twain', 'blain', 'shain', 'thain', 'crain',
    'bake', 'fake', 'hake', 'jake', 'lake', 'make', 'rake', 'sake', 'take', 'wake', 'brake', 'drake', 'flake', 'shake', 'slake', 'spake', 'stake', 'blake', 'crake',
    'blame', 'frame', 'shame', 'clame', 'grame', 'crame',
    'bar', 'far', 'jar', 'mar', 'par', 'tar', 'gar', 'war', 'zar', 'yar', 'har', 'lar', 'nar', 'dar', 'sar', 'char', 'scar', 'spar', 'snar',
    'fed', 'led', 'med', 'ned', 'ted', 'wed', 'jed', 'zed', 'ged', 'ped', 'ded', 'hed', 'sed', 'bled', 'bred', 'fled', 'fred', 'sped', 'pled', 'cred', 'tred', 'dred', 'thred', 'sned', 'sted', 'gled', 'shred',
    'beep', 'deep', 'keep', 'leep', 'peep', 'reep', 'seep', 'veep', 'weep', 'heep', 'neep', 'geep', 'meep', 'teep', 'yeep', 'steep', 'sweep', 'creep', 'cheep', 'bleep', 'dreep',
    'sell', 'tell', 'well', 'yell', 'fell', 'dell', 'hell', 'cell', 'smell', 'spell', 'swell', 'dwell', 'knell', 'quell', 'snell', 'grell', 'stell', 'frell',
    'best', 'fest', 'gest', 'jest', 'lest', 'pest', 'rest', 'test', 'west', 'zest', 'hest', 'yest', 'mest', 'cest', 'breast', 'brest', 'crest', 'blest', 'drest', 'prest', 'trest', 'strest',
    'dib', 'fib', 'jib', 'nib', 'rib', 'lib', 'sib', 'tib', 'gib', 'hib', 'mib', 'glib', 'drib', 'snib', 'chib', 'trib',
    'dick', 'hick', 'lick', 'mick', 'nick', 'pick', 'rick', 'sick', 'tick', 'wick', 'vick', 'fick', 'brick', 'click', 'crick', 'flick', 'slick', 'snick', 'thick', 'trick', 'prick', 'plick', 'spick', 'glick', 'blick', 'shick',
    'dip', 'gip', 'hip', 'jip', 'kip', 'nip', 'pip', 'rip', 'sip', 'tip', 'vip', 'wip', 'yip', 'blip', 'chip', 'clip', 'crip', 'grip', 'slip', 'snip', 'trip', 'strip', 'whip', 'quip', 'plip', 'twip',
    'bum', 'cum', 'dum', 'fum', 'kum', 'lum', 'mum', 'num', 'rum', 'sum', 'tum', 'chum', 'glum', 'scum', 'slum', 'strum', 'swum', 'grum', 'crum', 'thum', 'brum', 'blum', 'stum', 'spum',
    'brig', 'prig', 'sprig', 'swig', 'trig', 'whig', 'stig', 'frig', 'spig', 'grig', 'chig',
    'blog', 'clog', 'flog', 'grog', 'slog', 'smog', 'snog', 'glog', 'spog', 'swog', 'drog', 'prog', 'trog',
    'chug', 'drug', 'shrug', 'smug', 'snug', 'thug', 'glug', 'trug', 'frug', 'grug', 'prug',
    'crock', 'flock', 'frock', 'shock', 'smock', 'stock', 'knock', 'chock', 'glock', 'spock', 'brock',
  ];
  for (const f of FAMILIES) {
    assert.ok(f.silly.length >= 1, `${f.rime} has a silly tile`);
    for (const s of f.silly) {
      const w = sillyWord(s.letter, f.rime);
      assert.ok(!real.has(w), `${w} is a real word in the game`);
      assert.ok(!blocked.includes(w), `${w} is blocked`);
      assert.ok(!f.all.some((x) => onsetOf(x) === s.letter), `${w}: ${s.letter} is a real onset of -${f.rime}`);
    }
  }
});

test('planMachine: several words of one family, then another; one or two start with a blend or digraph (item 224); tiles are the right one and silly ones, all as long', () => {
  const builds = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    const store = new ProgressStore(memory());
    const plan = planMachine(store, { avoid: ['can'] }, seeded(spread(seed)));
    const words = machineWords(plan);
    assert.equal(plan.mode, 'make');
    assert.equal(words.length, WORD_MACHINE.rounds, `seed ${seed}: ${words.join(' ')}`);
    assert.equal(new Set(words).size, words.length);
    assert.ok(!words.includes('can'), 'never an avoided word');
    const rimes = words.map(rimeOf);
    assert.equal(rimes[0], rimes[1], 'at least two of the first family');
    const firstRun = rimes.findIndex((r) => r !== rimes[0]);
    assert.ok(firstRun === -1 || firstRun <= WORD_MACHINE.perFamily, `no more than ${WORD_MACHINE.perFamily} of the first family`);
    assert.ok(firstRun > 0, `seed ${seed}: switches family (${rimes.join(' ')})`);
    const n = words.filter(clustered).length;
    assert.ok(n >= WORD_MACHINE.clusters[0] && n <= WORD_MACHINE.clusters[1], `seed ${seed}: ${words.join(' ')}`);
    // A family's plain words before its blends; FLAME, a family of one, only last.
    words.forEach((w, i) => assert.ok(!(i && rimes[i - 1] === rimes[i] && clustered(words[i - 1]!) && !clustered(w)), `seed ${seed}: ${words.join(' ')}`));
    assert.ok([-1, words.length - 1].includes(words.indexOf('flame')), `seed ${seed}: ${words.join(' ')}`);
    for (const w of words) builds.add(w);
    for (const r of plan.rounds) {
      // Three tiles, or two where the family has only one clean silly onset (-AP); all single letters or none.
      const like = FAMILY_BY_RIME[r.rime]!.silly.filter((s) => isCluster(s.letter) === clustered(r.word));
      assert.ok(like.length, r.word);
      assert.equal(r.tiles.length, Math.min(WORD_MACHINE.tiles, 1 + like.length));
      assert.equal(new Set(r.tiles.map((t) => isCluster(t.letter))).size, 1, r.word);
      assert.equal(r.tiles.filter((t) => t.makes === r.word && t.real).length, 1);
      assert.equal(new Set(r.tiles.map((t) => t.letter)).size, r.tiles.length);
      for (const t of r.tiles.filter((x) => x.makes !== r.word)) assert.equal(t.real, false);
    }
  }
  assert.ok([...builds].filter(clustered).length > 10, [...builds].filter(clustered).join(' '));
});

test('every family word has silly tiles of its own kind, each tile only sounds with a line', () => {
  for (const f of FAMILIES) {
    for (const w of f.words) assert.ok(f.silly.some((s) => isCluster(s.letter) === clustered(w)), w);
    for (const l of [...f.silly.map((s) => s.letter), ...f.words.map(onsetOf)]) for (const s of soundOut(l)) assert.ok(s.id, `${f.rime}: ${l}`);
  }
  assert.deepEqual(soundOut('fl').map((s) => s.sound), ['f', 'l']);
  assert.deepEqual(soundOut('sh').map((s) => s.sound), ['sh']);
});

test('planMachine leans to shaky families and shaky first sounds, and keeps to the bag', () => {
  let og = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const store = new ProgressStore(memory());
    // Every rime solid but -OG.
    for (const f of FAMILIES) for (let i = 0; i < 4; i++) store.record('rimes', f.rime, f.rime !== 'og', 0);
    if (rimeOf(machineWords(planMachine(store, { avoid: [] }, seeded(spread(seed))))[0]!) === 'og') og++;
  }
  assert.ok(og > 200 / FAMILIES.length * 2, `the shaky family came first ${og}/200`);

  // A bag without -AT: no AT word unless the bag has to refill.
  const store = new ProgressStore(memory());
  store.refillBag(FAMILY_WORDS.filter((w) => rimeOf(w) !== 'at'));
  for (let seed = 1; seed <= 30; seed++) assert.ok(!machineWords(planMachine(store, { avoid: [] }, seeded(spread(seed)))).some((w) => rimeOf(w) === 'at'));
});

test('planMachine never starts a new round of the shared bag while other words are still in it', () => {
  const store = new ProgressStore(memory());
  // One word left per family, and sentence words still to come.
  store.refillBag(['rat', 'can', 'cap', 'pen', 'jet', 'log', 'sun', 'fox', 'bug']);
  const round = store.bag().round;
  const plan = planMachine(store, { avoid: [] }, seeded(3));
  assert.equal(machineWords(plan).length, WORD_MACHINE.rounds, 'still a full visit, from outside the bag');
  assert.equal(store.bag().round, round, 'no refill');
  assert.ok(store.bag().left.includes('sun'));
  // An empty bag refills.
  const empty = new ProgressStore(memory());
  planMachine(empty, { avoid: [] }, seeded(3));
  assert.equal(empty.bag().round, 1);
});

test('the pool: the machine is a fetch game, drawn about every other episode, never the counter', () => {
  assert.equal(MINIGAME_BY_ID.word_machine, WORD_MACHINE_GAME);
  assert.deepEqual(WORD_MACHINE_GAME.slots, ['fetch']);
  assert.ok(!SENTENCE_GAMES.includes(WORD_MACHINE_GAME));
  const store = new ProgressStore(memory());
  const rand = seeded(5);
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const games = drawGames(store, rand);
    assert.notEqual(games[2].id, 'word_machine');
    if (games.slice(0, 2).some((g) => g.kind === 'machine')) n++;
  }
  assert.ok(n > 120 && n < 300, `machine drawn in ${n}/400 episodes`);
  // The word machine, Charge the Spell (item 053), the Stretchy Bridge (item 054), the Shape-Shifter (item 096) and the rhyme room (item 139).
  assert.equal(MINIGAMES.length, SENTENCE_GAMES.length + 5);
});

test('episodePlans with the machine: its words are the room\'s fetches, kept out of every other room and the counter', () => {
  const machineGame = WORD_MACHINE_GAME;
  for (let seed = 1; seed <= 80; seed++) {
    const store = new ProgressStore(memory());
    const fetchSentence = SENTENCE_GAMES.find((g) => g.slots.includes('fetch'))!;
    const counter = SENTENCE_GAMES.find((g) => g.slots.includes('counter'))!;
    const plans = episodePlans(store, houseInput({ gift: 'pop', games: [machineGame, fetchSentence, counter] }), seeded(spread(seed)));
    const [a, b, c] = plans;
    assert.equal(a.kind, 'machine');
    assert.equal(a.scene, 'WordMachine');
    if (a.kind !== 'machine' || b.kind !== 'sentence' || c.kind !== 'sentence') throw new Error('kinds');
    assert.deepEqual(a.fetches, machineWords(a.machine));
    assert.equal(a.key, a.fetches.at(-1));
    assert.ok(!a.fetches.includes(b.key), `${b.key} is the machine's`);
    assert.ok(!a.fetches.includes(c.key), `the counter ${c.key} is the machine's`);
    assert.ok(!a.fetches.includes('pop'), 'not the gift word');
  }
});

test('voice: rime and silly lines exist for every family; no machine narrator line says a word the machine builds', () => {
  const ids = new Set(composeLines().map((l) => l.id));
  for (const f of FAMILIES) {
    assert.ok(ids.has(rimeLine(f.rime)), rimeLine(f.rime));
    for (const s of f.silly) assert.ok(ids.has(sillyLine(sillyWord(s.letter, f.rime))));
  }
  const keys = ['machine_intro', 'machine_go', 'machine_change', 'machine_switch', 'machine_makes', 'machine_silly_1', 'machine_silly_2', 'machine_silly_3', 'machine_done'];
  for (const k of keys) {
    const t = NARRATOR_LINES.find((l) => l.key === k);
    assert.ok(t, k);
    assert.ok(ids.has(narratorLine('ellie', k)), `${k} composed for Ellie`);
    const words = `${t.text} ${t.say ?? ''}`.toLowerCase().split(/[^a-z]+/);
    for (const w of FAMILY_WORDS) assert.ok(!words.includes(w), `${k} says ${w}`);
  }
});

