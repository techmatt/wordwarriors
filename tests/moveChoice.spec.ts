/**
 * The battle's move choice: what holds still, what gets out of the way and what the caption
 * shows while she picks. Gathered in item 202 from hunt5, hunt11 and rulings (docs/rulings.md's
 * M1, M5-M7, M17). How the pads sit on the floor is tests/unit/padPlace.test.ts; the caption and
 * bubbles against the pads, tests/cover.spec.ts.
 */

import { test, expect } from '@playwright/test';

import { BATTLE_SPEED, SLOW, boot, collectErrors, expectNoErrors, pastPicks, state, stick, texts, until } from './harness';
import { area, inter } from './qa/checks';

test('M1, M5, M6: the move choice hides its word in the caption, shows the stick hint, and the team stands clear of the signs', SLOW, async ({ page }) => {
  const errors = collectErrors(page);
  // A brawl: Jason's fightNudge makes most of his fights a cook-off, whose staging holds the
  // team in place (teamStepBack skips contests), so M6's step-back is checked where it runs.
  await boot(page, '?scene=battle&part=1&battle=short&ally=dada_jason&fight=brawl&nojourney=1', undefined, { voice: 'real' });
  // M1: as the prompt is said (item 202: the choice opens as it ends, its caption already going); the box never prints the right word.
  const said = await until(page, (st) => Boolean(st.battle?.choice) && /_use_move_[a-z]+$/.test(st.voice.speaking ?? ''), 90_000, 'the USE prompt');
  const right = said.battle!.choice!.right;
  // Real voice (item 202): an instant line ends as `until` reads it, its caption with it, before the texts are read.
  // Polled: on a loaded machine (the slow lane beside a sweep) the pads could be up a frame before the caption.
  let battleTexts: string[] = [];
  await expect
    .poll(async () => {
      battleTexts = (await texts(page)).filter((t) => t.scene === 'Battle').map((t) => t.text);
      return battleTexts.some((t) => t.includes('…'));
    }, { message: 'USE …! is in the caption', timeout: 5_000 })
    .toBe(true);
  // The word stands on its pad's sign, once; nowhere else.
  expect(battleTexts.filter((t) => t === right.toUpperCase()).length).toBe(1);
  const s = await until(page, (st) => Boolean(st.battle?.choice?.open), 30_000, 'choice open');
  const c = s.battle!.choice!;
  // M6: no teammate hidden behind the signs: clear of them where the floor allows,
  // and with three signs across the row, most of the body still shows.
  for (const m of c.team) {
    const under = c.signs.reduce((n, sg) => n + inter(m.box, sg), 0);
    expect(under / area(m.box), `${m.id}: share of the body behind signs`).toBeLessThanOrEqual(0.3);
  }
  // M5: standing still brings the stick hint; walking clears it.
  const hinted = await until(page, (st) => Boolean(st.battle?.choice?.stickHint), 15_000, 'stick hint');
  expect(hinted.battle!.choice!.stickHint).toBe(true);
  await stick(page, 1, 0);
  await until(page, (st) => st.battle?.choice?.stickHint === false, 5_000, 'stick hint gone');
  await stick(page, 0, 0);
  expectNoErrors(errors);
});

// Item 071 (hunt 2's M7, M17): in a contest the team holds its stations, so the pads keep off them,
// and off the villain, on her side of him (the cook-off's Dada Jason was a third covered; the
// rope pull's third pad went past the serpent).
for (const [name, query] of [
  ['the cook-off, Dada Jason behind her', '?scene=battle&part=1&battle=short&ally=dada_jason&fight=cook_off&nojourney=1'],
  ['the rope pull, Jormungandr', '?scene=battle&part=1&battle=short&villain=jormungandr&fight=sea_tug&nojourney=1'],
] as const) {
  test(`M7, M17: ${name}: no sign covers a teammate or the villain, and the pads stay on her side`, SLOW, async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page, query, BATTLE_SPEED);
    const s = await until(page, (st) => Boolean(st.battle?.choice?.open), 90_000, 'choice open');
    const c = s.battle!.choice!;
    const under = (box: number[]) => c.signs.reduce((n, sg) => n + inter(box, sg), 0) / area(box);
    for (const m of c.team) expect(under(m.box), `${m.id} behind the signs`).toBe(0);
    expect(c.villain, 'the villain stands').toBeTruthy();
    expect(under(c.villain!), 'the villain behind the signs').toBe(0);
    const me = s.battle!.me!;
    const vx = (c.villain![0]! + c.villain![2]!) / 2;
    for (const p of c.spots) expect(Math.sign(p.x - vx), `${p.word} on her side`).toBe(Math.sign(me.x - vx));
    expectNoErrors(errors);
  });
}

test("the move choice's caption clears as its line ends, and the stick hint's nub sways (item 092: both ran on the frozen fight's clock)", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&battle=short&nojourney=1');
  const caption = async () => (await texts(page)).some((t) => t.scene === 'Battle' && /^USE\b/.test(t.text));
  await until(page, (s) => Boolean(s.battle?.choice) && /_use_move_[a-z]+$/.test(s.voice.speaking ?? ''), 60_000, 'the USE prompt');
  expect(await caption(), 'the prompt captioned').toBe(true);
  await until(page, (s) => Boolean(s.battle?.choice?.open) && !s.voice.busy, 30_000, 'the prompt said');
  // The box lingers 250 ms and fades in 160 ms; on the frozen clock it stayed up about 10 s.
  await expect.poll(caption, { timeout: 1_000, intervals: [100] }).toBe(false);
  // Standing still brings the stick hint; its nub sways 28 px each way-and-back in 900 ms.
  await until(page, (s) => s.battle?.choice?.stickNub != null, 30_000, 'the stick hint');
  const at: number[] = [];
  for (let i = 0; i < 6; i++) {
    at.push((await state(page)).battle!.choice!.stickNub!);
    await page.waitForTimeout(40);
  }
  expect(Math.max(...at) - Math.min(...at), `the nub at ${at.map((x) => x.toFixed(1)).join(', ')}`).toBeGreaterThan(10);
  expectNoErrors(errors);
});

// Hunt 11: MASK's copies of her stood through the move choice, one on a pad's ring under its sign.
test('her clones poof as a move choice opens', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&cast=default&fetched=mask,mask,mask&battle=short', BATTLE_SPEED);
  await pastPicks(page);
  const before = await until(page, (st) => (st.battle?.heroClones ?? 0) > 0 || Boolean(st.battle?.choice?.open), 90_000, 'clones, or the choice');
  expect(before.battle!.heroClones, 'MASK made clones before the choice').toBeGreaterThan(0);
  const s = await until(page, (st) => Boolean(st.battle?.choice?.open), 90_000, 'the second move choice');
  expect(s.battle!.heroClones).toBe(0);
  expectNoErrors(errors);
});

// Hunt 11: in the sea tug's choice the serpent slid on under a sign (the stage easing him, a late bolt's knockback): a
// contest holds everyone but her where the pads were placed off them.
// Item 202: the tug (where it was found) and the clash in `npm run test:browser`, the other four slow.
for (const [fight, villain, tag] of [
  ['sea_tug', 'jormungandr', {}],
  ['spell_clash', 'bavmorda', {}],
  ['sky_race', 'smaug', SLOW],
  ['space_race', 'ozymandias', SLOW],
  ['cook_off', 'tiamat', SLOW],
  ['snowball_fight', 'anna', SLOW],
] as const) {
  test(`${fight}: everyone but her holds still through a move choice`, tag, async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page, `?scene=battle&part=1&battle=short&villain=${villain}&fight=${fight}&nojourney=1`, BATTLE_SPEED);
    const open = await until(page, (st) => Boolean(st.battle?.choice?.open && st.battle.choice.villain), 90_000, 'the first move choice');
    // 15 s of the page's clock.
    await page.waitForTimeout(15_000 / BATTLE_SPEED);
    const later = await until(page, (st) => Boolean(st.battle?.choice?.open), 5_000, 'still choosing');
    // Each body's middle (a squash on the beat may change its width).
    const mid = (b: number[]) => Math.round((b[0]! + b[2]!) / 2);
    const [a, b] = [mid(open.battle!.choice!.villain!), mid(later.battle!.choice!.villain!)];
    expect(Math.abs(a - b), `the villain from ${a} to ${b}`).toBeLessThan(4);
    for (const m of open.battle!.choice!.team) {
      const n = later.battle!.choice!.team.find((t) => t.id === m.id);
      if (n) expect(Math.abs(mid(m.box) - mid(n.box)), `${m.id} from ${mid(m.box)} to ${mid(n.box)}`).toBeLessThan(4);
    }
    expectNoErrors(errors);
  });
}
