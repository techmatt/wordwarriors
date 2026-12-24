/**
 * Item 031: every fight style plays a battle through (item 083: one part each, alternating) with the episode's
 * shape kept: the part 1 ultimate still wins the round (heroes floored, then
 * they retreat), part 2's counter and finish still win, the move choices
 * still fire, and a contest takes about as long as the brawl. Screenshots
 * land in tests/screenshots/ (ignored) for a look. Hunt 10's clash rings in a move choice (item 161 moved it here).
 */

import { test, expect } from '@playwright/test';

import { FIGHTS } from '../content/battle/fights';
import { ROSTER } from '../content/battle/roster';
import { ownFight } from '../src/rules/fights';
import { BATTLE_SPEED, SLOW, boot, collectErrors, expectFightLength, expectNoErrors, playBattle, setSpeed, shotIn, state, until, pastPicks } from './harness';
import { EPISODE_VILLAINS } from './episodeVillains';
import { qaLayout } from './qa/probe';

/** Each style against its own villain, but the cook-off: its villain is family, so Evil Tiamat. */
const AGAINST = (fight: string) => (fight === 'cook_off' ? 'tiamat' : (ROSTER.find((c) => c.fight === fight)?.id ?? 'tiamat'));

/**
 * One battle part per style (item 083), the parts alternating across the styles: the race
 * plays part 2 (its finish line), the rope pull 1, the beam clash 2, the cook-off 1. Each
 * part keeps the shape checks; the brawl's both parts are every default episode's.
 */
const PART: Record<string, 1 | 2> = { sky_race: 2, sea_tug: 1, spell_clash: 2, cook_off: 1 };

/** The contests a villain's whole episode already plays, both parts with these checks (item 202: tests/villains.spec.ts). */
const IN_EPISODES = new Set(EPISODE_VILLAINS.map(([v]) => ownFight(v)));

const shot = shotIn('fights');

test('the cast draw picks the villain\'s own style; ?fight= fixes another', async ({ page }) => {
  // The style and its staging are made with the scene, so the versus intro need not play out.
  await boot(page, '?scene=battle&part=1&villain=smaug&nojourney=1');
  const race = await until(page, (s) => s.scene === 'Battle' && Boolean(s.battle), 30_000, 'the race set up');
  expect(race.battle?.fight).toBe('sky_race');
  expect(typeof race.battle?.stage.lead).toBe('number');
  await boot(page, '?scene=battle&part=1&villain=smaug&fight=cook_off&nojourney=1');
  const cook = await until(page, (s) => s.scene === 'Battle' && Boolean(s.battle), 30_000, 'the cook-off set up');
  expect(cook.battle?.fight).toBe('cook_off');
});

// The brawl is the default episode's style (Evil Tiamat has none of her own), so every
// default whole episode and smoke's Battle part 2 already play it with these checks,
// the length too (`expectFightLength` in playEpisode): only the contests are swept here.
// So is a brawl with its own id (item 115, Evil Moriarty's magic show): tests/villains.spec.ts
// plays his whole episode (booted straight into part 2, a brawl ran 44.5 s, under the 45 s floor then; the floor is 40 s since hunt 12).
// A story fight (item 107) is not a contest: tests/storyFight.spec.ts plays it.
for (const f of FIGHTS.filter((x) => x.kind !== 'brawl' && x.kind !== 'story' && !IN_EPISODES.has(x.id))) {
  test(`${f.id}: battle ${PART[f.id] ?? 1} keeps the episode's shape`, SLOW, async ({ page }) => {
    test.setTimeout(600_000);
    // Page errors, art drawn before it loaded (on since item 090), and voice lines asked for that are not there.
    const problems = collectErrors(page, { voice: true });
    const villain = AGAINST(f.id);
    const part: 1 | 2 = PART[f.id] ?? 1;
    await boot(page, `?scene=battle&part=${part}&villain=${villain}&fight=${f.id}&nojourney=1`, BATTLE_SPEED);
    await pastPicks(page);
    const going = await until(page, (s) => s.scene === 'Battle' && (s.battle?.abilitiesFired ?? 0) >= 4, 60_000, `${f.id} part ${part} under way`);
    expect(going.battle?.fight).toBe(f.id);
    await shot(page, `${f.id}_${part}_a`);
    // Shots of the big beats, taken alongside the play (a move choice holds until answered).
    const watch = (phase: string, delay: number, name: string) =>
      until(page, (s) => s.scene !== 'Battle' || s.battle?.phase === phase, 240_000, phase)
        .then(async (s) => {
          if (s.scene !== 'Battle') return;
          await page.waitForTimeout(delay);
          await shot(page, `${f.id}_${part}_${name}`);
        })
        .catch(() => undefined);
    const shots = part === 1 ? [watch('combo', 400, 'combo'), watch('ultimate', 1400, 'ultimate')] : [watch('counter', 900, 'counter'), watch('finish', 1500, 'finish')];
    // The race's finish line is on the floor while the narrator names it (item 069: it came 3.5 s later).
    const flagged =
      f.id === 'sky_race' && part === 2
        ? until(page, (s) => s.scene !== 'Battle' || Boolean(s.voice.speaking?.endsWith('_fight_sky_race_finish')), 240_000, 'the finish line said').then(async (s) => {
            if (s.scene !== 'Battle') return true;
            // The battle's state is published once a frame and the voice's is live, so the line can
            // show a frame before the flag it raised (item 081: 1 run in 3 at clock speed 8-10); the
            // flag never comes down, and the line lasts well past a frame.
            await page.waitForTimeout(60);
            const now = await state(page);
            return now.scene !== 'Battle' || now.battle?.stage.flag === true;
          })
        : Promise.resolve(true);
    const end = await playBattle(page, part);
    await Promise.all(shots);
    expect(await flagged, 'the finish flag is up as the line names it').toBe(true);
    expect(end.battle?.ultimates).toBe(1);
    expect(end.battle?.movePicks).toBe(3);
    if (part === 1) expect(end.battle?.heroes.every((h) => h.status !== 'floored')).toBe(true);
    // About as long as the brawl (each part is ~70-80 s of simulation time there).
    expectFightLength(end);
    expect(problems).toEqual([]);
  });
}

// Item 208: the car chase. Its whole episode, with Tiamat beside the car, is tests/villains.spec.ts's.
test('the car chase: a small ally rides in the car, she hops out to pick and is back in it after; a big one goes beside it', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&villain=rilla&ally=ellie&nojourney=1&voice=instant', BATTLE_SPEED);
  const pick = await until(page, (s) => Boolean(s.battle?.choice?.open), 60_000, 'the first move choice');
  expect(pick.battle?.fight).toBe('car_chase');
  expect(pick.battle?.stage.riders).toEqual(['julia', 'ellie']);
  await pastPicks(page);
  // Real time from here: the bag's next choice, and her hop out for it, come 2 s on.
  await setSpeed(page, 1);
  const back = await until(page, (s) => (s.battle?.stage.seated as string[] | undefined)?.length === 2, 10_000, 'both in their seats');
  // In her seat: over the car, not where the pad was.
  const car = Number(back.battle!.stage.car);
  expect(Math.abs(back.battle!.me!.x - car)).toBeLessThan(200);
  await boot(page, '?scene=battle&part=2&villain=rilla&ally=tiamat&nojourney=1&voice=instant', BATTLE_SPEED);
  const big = await until(page, (s) => s.scene === 'Battle' && Boolean(s.battle), 30_000, 'the chase with Tiamat');
  expect(big.battle?.stage.riders).toEqual(['julia']);
  expectNoErrors(errors);
});

// Moved from hunt10.spec.ts (item 161; hunt 10, fix 146).
test('a spell clash adds no rings at the clash point while a move choice is open (they pulsed over the pads)', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&cast=default&fight=spell_clash&voice=instant&qa=1', BATTLE_SPEED);
  await until(page, (s) => s.scene === 'Battle' && Boolean(s.battle?.choice), 60_000, 'the first move choice');
  // At the clash point, not anywhere (hunt 11: the fight runs on at its slow clock through a choice, and a move's
  // ring at a fighter's feet, her ally's or the villain's, made this fail about one run in three).
  const clash = Number((await until(page, (s) => typeof s.battle?.stage.clash === 'number', 5_000, 'the clash point')).battle!.stage.clash);
  const atClash = async () =>
    (await qaLayout(page)).images.filter((im) => im.scene === 'Battle' && im.key === 'fx_ring' && Math.abs((im.b[0] + im.b[2]) / 2 - clash) < 120 && (im.b[1] + im.b[3]) / 2 < 560).length;
  // The rings from before it fade in under 2 s at the test clock, but on a busy lane one was still there
  // (item 161: "1 1 0 0 ..." in item 160's run): wait for them to go, then watch for new ones.
  // Before hunt 10's fix one came about every 38 s of the page's clock: under 4 s here, so it shows in the samples.
  await expect.poll(atClash, { timeout: 10_000, intervals: [250] }).toBe(0);
  const counts: number[] = [];
  for (let i = 0; i < 10; i++) {
    counts.push(await atClash());
    await page.waitForTimeout(400);
  }
  expect((await until(page, () => true, 5_000, 'state')).battle?.choice, 'still choosing').toBeTruthy();
  expect(counts.filter((n) => n > 0), counts.join(' ')).toEqual([]);
  expectNoErrors(errors);
});
