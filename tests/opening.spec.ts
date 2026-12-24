/**
 * Hunt 6, M28: the battle's opening run of fetched things. With the warm-up,
 * a bridge (3) and a Shape-Shifter (4), eight things fired one by one took
 * about 34 s before battle 1's first PICK A MOVE!; a room's earlier words now
 * fly out as one volley, each room's last word its own beat
 * (src/rules/volleys.ts), opened by her picking the word of the thing asked for (item 209). Real voice, full
 * battle beats: slow (~15 s).
 *
 * Hunt 11, M63: with Charge the Spell its two words wait for their runes, after
 * the second choice (their order and beats: tests/charge.spec.ts); part 1's
 * villain floor starts high and steps down with each super and the combo
 * (`PART1_VILLAIN_FLOOR`), so her first super takes a visible bite.
 */

import { test, expect } from '@playwright/test';

import { PART1_VILLAIN_FLOOR } from '../src/config';
import { STORE_KEY } from '../src/state/ProgressStore';
import { SLOW, SPEED, boot, collectErrors, expectNoErrors, moveOpen, pickPad, state, throwAtOnce, until } from './harness';

for (const seed of [1, 2]) {
  test(`battle 1 with Charge (seed ${seed}): her gift opens the fight and bites; the bag, then PICK A MOVE! again within 25 s; the runes after it`, SLOW, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await boot(page, `?scene=battle&part=1&room=charge&games=all&warmup=1&seed=${seed}&villain=tiamat&nojourney=1`, SPEED, { voice: 'real' });
    const s0 = await until(page, (st) => st.scene === 'Battle' && st.episode.fetched.length > 0, 60_000, 'the battle');
    expect(s0.episode.house.plan!.map((p) => p.kind)).toContain('charge');
    const open = await until(page, (st) => Boolean(st.battle?.choice?.open), 90_000, 'the first move choice');
    const b = open.battle!;
    expect(b.choice!.right).toBe(s0.episode.gift);
    expect(b.itemsUsed + b.runesFired).toBe(0);
    // The opening rests on the start floor, never lower.
    expect(b.villains[0]!.hp).toBeGreaterThanOrEqual(Math.floor(PART1_VILLAIN_FLOOR.start * 100));
    await throwAtOnce(page);
    await pickPad(page, b.choice!.right);
    const picked = await until(page, (st) => !st.battle?.choice, 30_000, 'choice closed');
    const after = await until(page, (st) => (st.battle?.t ?? 0) >= picked.battle!.t + 3, 30_000, 'three seconds on');
    console.log(`seed ${seed}: villain ${b.villains[0]!.hp}%, then ${after.battle!.villains[0]!.hp}% three seconds after her super`);
    expect(after.battle!.villains[0]!.hp).toBeLessThan(b.villains[0]!.hp);
    const next = await until(page, moveOpen, 90_000, 'the second move choice');
    const took = next.battle!.t - picked.battle!.t;
    console.log(`seed ${seed}: ${next.battle!.itemsUsed} things; the second PICK A MOVE! ${took.toFixed(1)} s after the first`);
    // The charged words wait for their runes, which come after this choice.
    expect(next.battle!.itemsUsed).toBe(s0.episode.fetched.length - 2);
    expect(next.battle!.runesFired).toBe(0);
    // A throw choice opens each volley (item 209), answered at once.
    expect(took).toBeLessThan(25);
    await pickPad(page, next.battle!.choice!.right);
    const last = await until(page, (st) => moveOpen(st) && st.battle!.movePicks === 2, 90_000, 'the third move choice');
    expect(last.battle!.runesFired).toBeGreaterThan(0);
    expectNoErrors(errors);
  });
}

test('battle 1 with nine fetched things: every one used, the second PICK A MOVE! within 28 s of the first', SLOW, async ({ page }) => {
  test.setTimeout(120_000);
  // A bridge and a Shape-Shifter, and the warm-up's two words first (`warmup=1`): nine things. The first
  // warm-up word is KING: drawn, a fresh store's is MAN since MOM and DAD left the hall (hunt 10, M45), and the
  // Shifter's chains, most through MAN, then fall short of four links; and seeded (`seed=1`), as about one
  // visit in seven draws a two- or three-link chain.
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&room=bridge&games=all&warmup=1&grab=king&seed=1&villain=tiamat&nojourney=1', SPEED, { voice: 'real' });
  const s0 = await until(page, (st) => st.scene === 'Battle' && st.episode.fetched.length > 0, 60_000, 'the battle');
  const plan = s0.episode.house.plan!;
  expect(plan.map((p) => p.kind).slice(0, 2).sort()).toEqual(['bridge', 'shifter']);
  const fetched = s0.episode.fetched;
  expect(fetched).toEqual([...s0.episode.grab!.words, ...plan.slice(0, 2).flatMap((p) => p.fetches)]);
  expect(fetched).toHaveLength(9);
  const first = await until(page, (st) => Boolean(st.battle?.choice?.open), 90_000, 'the first move choice');
  await throwAtOnce(page);
  await pickPad(page, first.battle!.choice!.right);
  const picked = await until(page, (st) => !st.battle?.choice, 30_000, 'choice closed');
  const s = await until(page, moveOpen, 90_000, 'the second move choice');
  expect(s.battle!.itemsUsed).toBe(9);
  const took = s.battle!.t - picked.battle!.t;
  console.log(`battle 1: the second PICK A MOVE! ${took.toFixed(1)} s after the first (game time), nine things`);
  // Three volleys, each opened by a throw choice (item 209) answered at once.
  expect(took).toBeLessThan(28);
  expectNoErrors(errors);
});

test("a throw is a reading choice: the asked-for word out of her bag, a miss named and asked again, and it records (item 209)", async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&fetched=nest,rug,flag&villain=tiamat&nojourney=1&seed=4', SPEED);
  await until(page, moveOpen, 60_000, 'the gift');
  await pickPad(page, (await state(page)).battle!.choice!.right);
  const up = await until(page, (st) => Boolean(st.battle?.choice?.open) && st.battle!.choice!.kind === 'throw', 60_000, 'the throw choice');
  const { right, words } = up.battle!.choice!;
  // Her own bag's words, nothing thrown yet, and no picture of any of them: only the asked-for one has been said.
  for (const w of words) expect(['nest', 'rug', 'flag']).toContain(w);
  expect(words.length).toBeGreaterThanOrEqual(2);
  expect(up.battle!.itemsUsed).toBe(0);
  expect(up.voice.history.filter((id) => id.endsWith(`_throw_it_${right}`)).length).toBe(1);
  expect(words.filter((w) => up.voice.history.includes(`word_${w}`))).toEqual([]);
  const seen = () => page.evaluate(([key, w]) => (JSON.parse(localStorage.getItem(key!) ?? '{}') as { words?: Record<string, { seen: number }> }).words?.[w!]?.seen ?? 0, [STORE_KEY, right]);
  const before = await seen();
  const wrong = words.find((w) => w !== right)!;
  await pickPad(page, wrong);
  const missed = await until(page, (st) => st.battle?.choice?.misses === 1 && st.battle.choice.open, 20_000, 'the miss, and open again');
  // What she picked, named, then the ask again; nothing thrown.
  const since = missed.voice.history.slice(missed.voice.history.lastIndexOf(`word_${wrong}`));
  expect(since.some((id) => id.endsWith(`_throw_it_${right}`))).toBe(true);
  expect(missed.battle!.itemsUsed).toBe(0);
  await pickPad(page, right);
  const thrown = await until(page, (st) => (st.battle?.itemsUsed ?? 0) >= 1, 20_000, 'thrown');
  expect(thrown.battle!.throwPicks).toBe(1);
  expect(thrown.battle!.movePicks).toBe(1);
  expect(await seen()).toBe(before + 1);
  expectNoErrors(errors);
});
