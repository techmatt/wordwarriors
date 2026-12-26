/**
 * One game by itself from the escape menu (item 225, src/episode/sideTrip.ts) and home again, by its end, by *Back to her episode*
 * and by a reload; and a new episode from every screen. The menu itself: tests/menu.spec.ts.
 *
 * `WW_EVERY=1`: every fight style at each of its levels, not at one.
 */

import { expect, test, type Page } from '@playwright/test';

import { ASIDE_GAMES, asideGame, type AsideGame, type AsideId } from '../src/episode/asideGames';
import type { HelpLevel } from '../src/rules/difficulty';
import { BATTLE_SPEED, SLOW, SPEED, boot, choose, chooseWrong, collectErrors, debugTagShown, entryClue, expectNoErrors, hubGo, leaveBedroom, pickPad, playEntry, playRoom, press, readToKeyWord, setSpeed, slideAcross, state, until, type WW, type WWState } from './harness';
import { click, keepOn, open } from './menu';

interface Trip { id: AsideId; level: HelpLevel }
const isFight = (id: AsideId) => id.startsWith('fight:');
const TRIPS: Trip[] = ASIDE_GAMES.flatMap(({ id, levels }, i) => levels.filter((l) => !isFight(id) || process.env.WW_EVERY || l === levels[i % levels.length]).map((level) => ({ id, level })));

/** The scene a game is played in. */
const sceneOf = ({ id, room }: AsideGame): string =>
  !room ? (id === 'warmup' ? 'Entry' : 'Battle') : { sentence: 'SentenceRoom', machine: 'WordMachine', charge: 'ChargeRoom', bridge: 'BridgeRoom', shifter: 'ShifterRoom', rhyme: 'RhymeRoom' }[room.kind];

/** The level it is played at, where the room says it. */
const levelIn = ({ room }: WWState): number | undefined => room?.grab?.level ?? room?.bridge?.level ?? room?.shifter?.level ?? room?.rhyme?.level;

const card = (page: Page, { id, level }: Trip) => page.locator('#menu .card', { has: page.getByText(asideGame(id).name, { exact: true }) }).getByRole('button', { name: String(level), exact: true });

/** *Pick a game*, from an open menu. */
async function pickGame(page: Page, trip: Trip): Promise<WWState> {
  await click(page, 'Pick a game');
  await card(page, trip).click();
  const scene = sceneOf(asideGame(trip.id));
  return until(page, (s) => s.sideTrip && s.menu === null && s.scene === scene && Boolean(scene === 'Battle' ? s.battle : s.room?.round), 60_000, `${trip.id}:${trip.level}`);
}

/** The game played to its end, right first time, and home: the menu again. */
async function playOut(page: Page, { id, level }: Trip): Promise<WWState> {
  if (isFight(id)) {
    await setSpeed(page, BATTLE_SPEED);
    for (;;) {
      const s = await until(page, (x) => !x.sideTrip || Boolean(x.battle?.choice?.open), 180_000, 'a choice, or home');
      if (!s.sideTrip) break;
      const { right } = s.battle!.choice!;
      expect(s.battle!.fight).toBe(id.slice('fight:'.length));
      await pickPad(page, right);
      await until(page, (x) => !x.sideTrip || x.battle?.choice?.right !== right, 30_000, 'choice closed');
    }
    await setSpeed(page, SPEED);
  } else if (id === 'warmup') {
    expect((await entryClue(page)).room!.grab!.level).toBe(level);
    await playEntry(page);
  } else {
    const s = await until(page, (x) => Boolean(x.room?.sentence ?? x.room?.machine ?? x.room?.charge ?? x.room?.bridge ?? x.room?.shifter ?? x.room?.rhyme), 30_000, 'the game');
    expect(levelIn(s) ?? level, `${id}'s level`).toBe(level);
    await playRoom(page);
  }
  return until(page, (s) => !s.sideTrip && s.menu === 'menu', 30_000, 'home, at the menu');
}

/** How many tries are in the log: hers, and a side trip's. */
function tries({ progress }: WWState): { own: number; trip: number } {
  const all = Object.values(progress.tries ?? {}).flatMap((d) => Object.values(d)).flatMap((t) => t.split(' '));
  return { own: all.filter((t) => t.at(-2) !== '~').length, trip: all.filter((t) => t.at(-2) === '~').length };
}

/** Her episode, and what of her save the next ones are drawn from: nothing of it is a trip's to change. Her own screen, begun again, says its line again, in its next wording. */
function hers(s: WWState) {
  const { recent, bag, moveBag, padBag, bagKnown, due, littleDue, grabLevels, bridgeLevels, shifterLevels, rhymeLevels, episodes, waiting } = s.progress;
  const rotations = Object.fromEntries(Object.entries(recent).filter(([k]) => !k.startsWith('line:')));
  return { episode: s.episode, rotations, bag, moveBag, padBag, bagKnown, due, littleDue, grabLevels, bridgeLevels, shifterLevels, rhymeLevels, episodes, waiting, own: tries(s).own };
}

const F2 = async (page: Page, to: (s: WWState) => boolean, what: string): Promise<WWState> => {
  await until(page, (s) => s.scene !== 'Wait' && (s.scene !== 'Battle' || Boolean(s.battle)), 60_000, 'ready');
  await page.keyboard.press('F2');
  return until(page, to, 60_000, what);
};
const atTitle = (page: Page) => until(page, (s) => s.scene === 'Title', 30_000, 'the title').then(() => page.waitForTimeout(150));
const inHub = (part: 1 | 2) => (s: WWState) => s.scene === 'Hub' && s.room?.round?.startsWith(`hub:${part}:`) === true;

/** From the bedroom's door to a place she may be when the menu opens, what it looks like there, and the scene a reload goes on from. */
const HOMES: readonly { name: string; go: (page: Page) => Promise<unknown>; there: (s: WWState) => boolean; scene: string; step: string }[] = [
  { name: 'the bedroom', go: async () => undefined, there: (s) => s.scene === 'Bedroom' && Boolean(s.room?.round), scene: 'Bedroom', step: 'Bedroom' },
  { name: 'the warm-up, one thing found', go: async (page) => {
    await leaveBedroom(page, { grab: false });
    await entryClue(page);
    await choose(page, `grab_${(await state(page)).room!.grab!.word}`);
    await entryClue(page, 1);
  }, there: (s) => s.scene === 'Entry' && s.episode.grab?.at === 1, scene: 'Entry', step: 'Entry' },
  { name: 'the hub', go: async (page) => {
    await leaveBedroom(page);
    await until(page, (s) => s.room?.round === 'hub:1:circle', 90_000, 'the circle');
    await hubGo(page, 'circle');
    await until(page, (s) => s.room?.round === 'hub:1:doors', 90_000, 'the doors');
  }, there: (s) => s.scene === 'Hub' && s.episode.house.taught, scene: 'Hub', step: 'Hub' },
  { name: 'a side room, one of its sentences done and a miss in the next', go: async (page) => {
    await leaveBedroom(page);
    await until(page, (s) => s.room?.round === 'hub:1:circle', 90_000, 'the circle');
    await hubGo(page, 'circle');
    await hubGo(page, 'door_a');
    await readToKeyWord(page);
    await choose(page);
    await until(page, (s) => s.room?.sentence?.nth === 1, 60_000, 'the second sentence');
    await readToKeyWord(page);
    await chooseWrong(page);
  }, there: (s) => s.scene === 'SentenceRoom' && s.room?.sentence?.nth === 1 && Object.keys(s.episode.house.misses ?? {}).length > 0, scene: 'SentenceRoom', step: 'Hub' },
  { name: 'the battle, a choice done', go: async (page) => {
    await F2(page, (s) => s.scene === 'Entry', 'the entry hall');
    await F2(page, inHub(1), 'the hub');
    await F2(page, (s) => s.scene === 'Battle' && Boolean(s.battle), 'the battle');
    const s = await until(page, (x) => Boolean(x.battle?.choice?.open), 90_000, 'the first choice');
    await pickPad(page, s.battle!.choice!.right);
    await until(page, (x) => x.battle?.choice?.right !== s.battle!.choice!.right, 30_000, 'choice closed');
  }, there: (s) => s.scene === 'Battle' && Boolean(s.battle), scene: 'Battle', step: 'Battle' },
];

/** Each home's share of the games: none played in the scene she left, which the drivers would mistake for it. */
const shares: Trip[][] = HOMES.map(() => []);
for (const trip of TRIPS) {
  const fits = HOMES.map((h, i) => ({ h, i })).filter(({ h }) => h.scene !== sceneOf(asideGame(trip.id)));
  shares[fits.sort((a, b) => shares[a.i]!.length - shares[b.i]!.length)[0]!.i]!.push(trip);
}

for (const [i, { name, go, there, step }] of HOMES.entries()) {
  test(`a game by itself, from ${name}: she comes back to the menu, and her episode goes on as it was, after a reload too`, SLOW, async ({ page }) => {
    test.setTimeout(process.env.WW_EVERY ? 1_200_000 : 480_000);
    const errors = collectErrors(page);
    await boot(page, `?seed=${30 + i}&games=sentence&nojourney=1`);
    await atTitle(page);
    await press(page, 'green');
    await until(page, (s) => s.scene === 'Bedroom' && Boolean(s.room?.round), 30_000, 'the bedroom');
    await go(page);
    const first = await open(page);
    expect(there(first)).toBe(true);
    const was = hers(first);
    let answers = tries(first).trip;
    for (const trip of shares[i]!) {
      const what = `${trip.id}:${trip.level}`;
      await pickGame(page, trip);
      const s = await playOut(page, trip);
      expect(s.scene, what).toBe(first.scene);
      expect(hers(s), what).toEqual(was);
      // Charge the Spell is modelled, nothing in it is tried.
      if (trip.id !== 'charge') expect(tries(s).trip, `${what} recorded`).toBeGreaterThan(answers);
      answers = tries(s).trip;
      await keepOn(page);
      await until(page, there, 30_000, `${name}, after ${what}`);
      await open(page);
    }
    // The page closed in the middle of one more, and opened again: her own episode, at the start of its step.
    const last: Trip = { id: step === 'Battle' ? 'bridge' : 'fight:brawl', level: 1 };
    const away = await pickGame(page, last);
    expect(away.progress.waiting).toBeTruthy();
    const { episode: own } = first;
    await boot(page, '?cast=random&games=sentence&nojourney=1');
    await atTitle(page);
    const title = await state(page);
    expect([title.sideTrip, title.step.kind]).toEqual([false, 'title']);
    expect({ ...title.episode, stepIndex: own.stepIndex }).toEqual(own);
    await open(page);
    await click(page, 'New game');
    expect((await state(page)).menu, 'an episode is waiting').toBe('leave');
    await page.keyboard.press('Escape');
    await press(page, 'green');
    const back = await until(page, (s) => s.scene === step, 30_000, `${step} again`);
    expect(back.episode).toEqual(own);
    expect(back.progress.waiting).toBeUndefined();
    expect(tries(back).own).toBe(tries(first).own);
    // And from there it is played on.
    if (step === 'Hub' && first.scene === 'SentenceRoom') {
      await hubGo(page, 'door_a');
      await playRoom(page);
      const hub = await until(page, inHub(1), 60_000, 'the hub, that room done');
      expect(hub.episode.house.done).toEqual(['a']);
      expect(new Set(hub.episode.fetched).size).toBe(hub.episode.fetched.length);
      expect(new Set(hub.episode.read).size).toBe(hub.episode.read.length);
    }
    expectNoErrors(errors);
  });
}

test('a side trip from the title: home to the same cast', async ({ page }) => {
  await boot(page, '?seed=6&nojourney=1');
  await atTitle(page);
  const { episode, progress } = await open(page);
  const trip: Trip = { id: 'charge', level: 1 };
  await pickGame(page, trip);
  const s = await playOut(page, trip);
  expect(s.scene).toBe('Title');
  expect(s.episode).toEqual(episode);
  expect(s.progress.recent).toEqual(progress.recent);
  expect(s.progress.waiting).toBeUndefined();
  await keepOn(page);
  await atTitle(page);
  await press(page, 'green');
  expect((await until(page, (x) => x.scene === 'Bedroom', 30_000, 'the bedroom')).episode).toMatchObject({ villain: episode.villain, ally: episode.ally, primary: episode.primary });
});

/** Into the middle of a question, something of an answer given: nothing of it is recorded yet. */
async function halfAnswered(page: Page, id: AsideId): Promise<void> {
  if (isFight(id)) return void (await until(page, (s) => Boolean(s.battle?.choice?.open), 90_000, 'the first choice'));
  await until(page, (s) => s.room?.bridge?.phase === 'slide' && !s.room.locked, 90_000, 'the bridge');
  await slideAcross(page);
  await until(page, (s) => s.room?.bridge?.phase === 'pick' && !s.room.locked, 60_000, 'the far bank');
  const { bridge } = (await state(page)).room!;
  await choose(page, bridge!.pictures.find((w) => w !== bridge!.word)!);
}

for (const trip of [{ id: 'bridge', level: 2 }, { id: 'fight:sky_race', level: 3 }] as const satisfies Trip[]) {
  test(`out of ${asideGame(trip.id).name} before its end, in the middle of a line and of a question: on with her episode, or to the title when there is none`, SLOW, async ({ page }) => {
    test.setTimeout(240_000);
    const labels = () => page.locator('#menu .buttons button').allTextContents();
    await boot(page, '?seed=6&nojourney=1', 2, { voice: 'real' });
    await atTitle(page);
    expect((await open(page)).sideTrip).toBe(false);
    expect(await labels()).toEqual(['Keep playing', 'New game', 'Pick a game', 'Pick characters', 'Grown-ups page']);
    const { episode } = await state(page);
    await pickGame(page, trip);
    await open(page);
    expect(await labels()).toEqual(['Keep playing', 'Back to the title', 'New game', 'Pick a game', 'Pick characters', 'Grown-ups page']);
    await click(page, 'Back to the title');
    const title = await until(page, (s) => s.scene === 'Title', 10_000, 'the title');
    expect([title.sideTrip, title.menu, title.episode, tries(title)]).toEqual([false, null, episode, { own: 0, trip: 0 }]);
    await atTitle(page);
    await press(page, 'green');
    await until(page, (s) => s.scene === 'Bedroom' && Boolean(s.room?.round), 30_000, 'the bedroom');
    await F2(page, (s) => s.scene === 'Entry', 'the entry hall');
    await F2(page, inHub(1), 'the hub');
    for (const when of ['a line', 'a question'] as const) {
      const first = await open(page);
      expect(await labels()).not.toContain('Back to her episode');
      await pickGame(page, trip);
      if (when === 'a line') await until(page, (s) => (s.voice.at ?? 0) > 0.4, 60_000, 'a line begun');
      else await halfAnswered(page, trip.id);
      await open(page);
      expect((await labels())[1]).toBe('Back to her episode');
      await click(page, 'Back to her episode');
      const back = await until(page, inHub(1), 10_000, 'her episode');
      expect([back.sideTrip, back.menu]).toEqual([false, null]);
      expect(hers(back), when).toEqual(hers(first));
      // The one she was in the middle of is not recorded.
      expect(back.progress.words).toEqual(first.progress.words);
      expect(tries(back)).toEqual(tries(first));
    }
  });
}

test('out of a game after one of its questions: that answer stays recorded; and from her own battle, back to it', SLOW, async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page, '?seed=6&nojourney=1');
  await atTitle(page);
  await press(page, 'green');
  await until(page, (s) => s.scene === 'Bedroom' && Boolean(s.room?.round), 30_000, 'the bedroom');
  await F2(page, (s) => s.scene === 'Entry', 'the entry hall');
  await F2(page, inHub(1), 'the hub');
  await F2(page, (s) => s.scene === 'Battle' && Boolean(s.battle), 'the battle');
  const first = await open(page);
  await pickGame(page, { id: 'rhyme', level: 1 });
  const { word } = (await until(page, (s) => s.room?.rhyme?.phase === 'pick' && !s.room.locked, 60_000, 'the first round')).room!.rhyme!;
  await choose(page, word);
  await until(page, (s) => (s.room?.rhyme?.index ?? 0) === 1, 60_000, 'the second round');
  await open(page);
  await click(page, 'Back to her episode');
  const back = await until(page, (s) => s.scene === 'Battle' && Boolean(s.battle) && !s.sideTrip, 90_000, 'her battle');
  expect(hers(back)).toEqual(hers(first));
  expect(tries(back)).toEqual({ own: tries(first).own, trip: 1 });
  expect(back.progress.words[word]!.seen).toBe((first.progress.words[word]?.seen ?? 0) + 1);
});

test('out of a game picked at THE END: to the title, and a new episode', async ({ page }) => {
  await boot(page, '?scene=theend&nojourney=1');
  await until(page, (s) => s.scene === 'TheEnd', 30_000, 'THE END');
  await open(page);
  await pickGame(page, { id: 'fight:brawl', level: 1 });
  await open(page);
  await click(page, 'Back to the title');
  const s = await until(page, (x) => x.scene === 'Title', 10_000, 'the title');
  expect([s.sideTrip, s.menu, s.episode.stepIndex, s.progress.waiting]).toEqual([false, null, 0, undefined]);
});

test('minigame debug mode (0): a game picked in it comes home to the room it was turned on in, and 0 does nothing on the way', async ({ page }) => {
  await boot(page, '?scene=house&nojourney=1');
  await until(page, inHub(1), 30_000, 'the hub');
  await page.waitForTimeout(300);
  await page.keyboard.press('Digit0');
  await until(page, (s) => s.scene === 'Debug', 20_000, 'the debug room');
  await page.waitForTimeout(300);
  await open(page);
  const trip: Trip = { id: 'charge', level: 1 };
  await pickGame(page, trip);
  expect(await debugTagShown(page)).toBe(false);
  await page.keyboard.press('Digit0');
  await page.waitForTimeout(300);
  expect(await state(page)).toMatchObject({ scene: 'ChargeRoom', sideTrip: true });
  const s = await playOut(page, trip);
  expect(s.scene).toBe('Hub');
});

// -- another episode -------------------------------------------------------------------

/** Every screen, and whether an episode is under way there. */
const SCREENS: readonly { name: string; query: string; scene: string; under: boolean }[] = [
  { name: 'the title', query: '?', scene: 'Title', under: false },
  { name: 'the bedroom', query: '?scene=bedroom&', scene: 'Bedroom', under: true },
  { name: 'the warm-up', query: '?scene=grab&', scene: 'Entry', under: true },
  { name: 'the hub', query: '?scene=house&', scene: 'Hub', under: true },
  { name: 'a sentence room', query: '?scene=room&slot=a&', scene: 'SentenceRoom', under: true },
  { name: 'the word machine', query: '?scene=room&slot=a&game=word_machine&', scene: 'WordMachine', under: true },
  { name: 'Charge the Spell', query: '?scene=room&slot=a&room=charge&', scene: 'ChargeRoom', under: true },
  { name: 'the Stretchy Bridge', query: '?scene=room&slot=a&room=bridge&', scene: 'BridgeRoom', under: true },
  { name: 'the Shape-Shifter', query: '?scene=room&slot=a&room=shifter&', scene: 'ShifterRoom', under: true },
  { name: 'the rhyme room', query: '?scene=room&slot=a&room=rhyme&', scene: 'RhymeRoom', under: true },
  { name: 'the attic', query: '?scene=room&slot=counter&', scene: 'SentenceRoom', under: true },
  { name: 'the battle', query: '?scene=battle&', scene: 'Battle', under: true },
  { name: 'the recap', query: '?scene=victory&', scene: 'Victory', under: false },
  { name: 'the victory scene', query: '?scene=victory&ending=picnic&', scene: 'Ending', under: false },
  { name: 'THE END', query: '?scene=theend&', scene: 'TheEnd', under: false },
];

for (const [k, screens] of [SCREENS.slice(0, 5), SCREENS.slice(5, 10), SCREENS.slice(10)].entries()) {
  test(`New game and Pick characters, from ${screens.map((s) => s.name).join(', ')}: another episode`, SLOW, async ({ page }) => {
    test.setTimeout(300_000);
    const errors = collectErrors(page);
    for (const { name, query, scene, under } of screens) {
      for (const what of ['New game', 'Pick characters'] as const) {
        await boot(page, `${query}cast=random&nojourney=1`);
        await until(page, (s) => s.scene === scene, 30_000, name);
        await page.waitForTimeout(150);
        const left = await open(page);
        await click(page, what);
        expect((await state(page)).menu, name).toBe(under ? 'leave' : null);
        if (under) {
          // Back is no answer.
          await click(page, 'Back');
          expect(hers(await state(page))).toEqual(hers(left));
          await click(page, what);
          await click(page, 'Leave it');
        }
        if (what === 'New game') {
          await until(page, (s) => s.scene === 'Title' && s.menu === null, 30_000, `the title, from ${name}`);
          await atTitle(page);
          await press(page, 'green');
        } else {
          for (const role of ['ally', 'villain'] as const) {
            const { room } = await until(page, (s) => s.scene === 'Pick' && s.step.what === role && Boolean(s.room?.spots.length) && !s.room!.locked, 30_000, `the ${role} cards, from ${name}`);
            await choose(page, room!.spots[k]!.id);
          }
        }
        const s = await until(page, (x) => x.scene === 'Bedroom' && Boolean(x.room?.round), 30_000, `the bedroom, from ${name}`);
        expect([s.episode.choice, s.episode.read, s.episode.fetched, s.episode.house.done, s.progress.waiting]).toEqual([what === 'Pick characters', [], [], [], undefined]);
        // Nothing she did is erased.
        expect(s.progress.words).toEqual(left.progress.words);
        // (A recap booted by its URL has not been counted yet; leaving it counts the win.)
        expect(s.progress.episodes).toBeGreaterThanOrEqual(left.progress.episodes);
      }
    }
    expectNoErrors(errors);
  });
}

test('Pick characters from the hub of a choice-mode episode: she wakes up in another bedroom', async ({ page }) => {
  await boot(page, '?cast=random&nojourney=1');
  const pickBoth = async (k: number): Promise<string> => {
    for (const role of ['ally', 'villain'] as const) {
      const { room } = await until(page, (s) => s.scene === 'Pick' && s.step.what === role && Boolean(s.room?.spots.length) && !s.room!.locked, 30_000, `the ${role} cards`);
      await choose(page, room!.spots[k]!.id);
    }
    return (await until(page, (s) => s.scene === 'Bedroom' && Boolean(s.room?.round), 30_000, 'the bedroom')).episode.bedroom;
  };
  await atTitle(page);
  await press(page, 'blue');
  const first = await pickBoth(0);
  await F2(page, (s) => s.scene === 'Entry', 'the entry hall');
  await F2(page, inHub(1), 'the hub');
  await open(page);
  await click(page, 'Pick characters');
  await click(page, 'Leave it');
  expect(await pickBoth(1)).not.toBe(first);
});

test('something picked over the Wait screen, whose picture comes meanwhile: one screen is on, the one that was picked', async ({ page }) => {
  let hold: (() => void) | null = null;
  const come = new Promise<void>((r) => (hold = r));
  await page.route(/\/art\/(?!.*title)/, async (route) => {
    await come;
    await route.continue();
  });
  await boot(page, '?scene=house&nojourney=1');
  await until(page, (s) => s.scene === 'Wait' || s.waits.length > 0, 30_000, 'the Wait screen');
  await open(page);
  hold!();
  await until(page, (s) => s.waits.at(-1)!.ms >= 0, 60_000, 'the pictures').catch(() => undefined);
  await click(page, 'New game');
  if ((await state(page)).menu === 'leave') await click(page, 'Leave it');
  await until(page, (s) => s.scene === 'Title', 30_000, 'the title');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as WW).__ww.scenes())).toEqual(['Title']);
});

test('New game while the title fades out asks too: an episode is about to begin', async ({ page }) => {
  await boot(page, '?seed=4&nojourney=1', 1);
  await atTitle(page);
  await press(page, 'green');
  await page.waitForTimeout(100);
  expect((await open(page)).scene).toBe('Title');
  await click(page, 'New game');
  expect((await state(page)).menu).toBe('leave');
});
