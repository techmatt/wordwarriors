/**
 * Item 033: the home warm-up in the entry hall, "Before we head out, let's
 * grab the ...". All slow lane (each over 10 s): a new player's clue (the
 * sounds, never a letter's name (item 137) and never the word: amendment 1549), the right
 * pick, the level up, and out to the hub; levels 2 and 3's clues; three
 * misses (the slow sound-out as help, the level down);
 * F9 out and back; and a sweep of drawn casts from the bedroom, checking the
 * grab word is not read again that episode, and (item 025's checks, once
 * their own walk through the same bedroom) that the drawn cast wakes her and
 * the door leads to the quest place. Screenshots land in
 * tests/screenshots/ (ignored).
 */

import { test, expect } from '@playwright/test';
import { BANK_BY_WORD, THINGS } from '../content/phonics/bank';
import { DEPTH } from '../src/config';
import { inter } from './qa/checks';
import { qaLayout } from './qa/probe';

import { SLOW, boot, choose, collectErrors, entryClue, expectNoErrors, grabSecond, leaveBedroom, playEntry, press, seedProgress, shotIn, state, texts, until, type WWState } from './harness';
import { letterSoundLine, wordLine } from '../content/voice/ids';

const shot = shotIn('033');

/** The warm-up's own lines, in order: its narrator lines, letter sounds, word lines. */
const clueLines = (s: WWState) => s.voice.history.filter((id) => /^letter_|^word_|_grab_/.test(id));

// By sound unit: a long-vowel word spells its own (KEY is K, long E: item 048); a silent letter says nothing.
const unitSounds = (w: string) => BANK_BY_WORD[w]!.units.map((u, i) => [u, BANK_BY_WORD[w]!.sounds[i] ?? u] as const);
const sounds = (w: string) => unitSounds(w).flatMap(([, s]) => (s ? [letterSoundLine(s)] : []));
// Every word the hall can ask for (the bank's things), each at one ramp level. Read from the
// bank, not listed: a hand list missed VET and BIN, so a draw of either started at 2 (item 047).
const allAt = (level: number) => Object.fromEntries(THINGS.map((w) => [w.word, level]));

test('warm-up, a new player: the sounds, never a letter name (item 137) nor the word, nine pictures with no words; right first time moves the word up to 2; out to the hub', SLOW, async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=grab&nojourney=1');
  const s = await entryClue(page);
  const g = s.room!.grab!;
  expect(g.level).toBe(1);
  expect(g.objects).toHaveLength(9);
  expect(g.objects).toContain(g.word);
  expect(s.room!.spots.map((sp) => sp.id).sort()).toEqual(g.objects.map((w) => `grab_${w}`).sort());
  expect(s.room!.spots.filter((sp) => sp.correct).map((sp) => sp.id)).toEqual([`grab_${g.word}`]);
  // No picture carries its word (item 059: she matched the letters instead of sounding it out).
  const shown = (await texts(page)).map((t) => t.text);
  for (const w of g.objects) expect(shown).not.toContain(w.toUpperCase());
  // The door is not there until she has the thing.
  expect(s.room!.shown).not.toContain('door');
  // A phonics task, never a listening one (amendment 1549): the word is not said before she has it.
  expect(clueLines(s)).toEqual([`nar_ellie_grab_ask`, ...sounds(g.word)]);
  expect(s.voice.history).not.toContain(wordLine(g.word));
  await shot(page, 'clue');

  await choose(page, `grab_${g.word}`);
  // The second thing (item 207): straight to its sounds, no line before them.
  const next = await entryClue(page, 1);
  const w2 = next.room!.grab!.word;
  expect(clueLines(next).slice(-1 - sounds(w2).length)).toEqual([wordLine(g.word), ...sounds(w2)]);
  expect(next.room!.shown).not.toContain('door');
  expect(next.room!.spots.map((sp) => sp.id)).not.toContain(`grab_${g.word}`);
  await grabSecond(page);
  const out = await until(page, (st) => st.room?.round === 'entry:door' && st.voice.history.includes('nar_ellie_grab_door'), 60_000, 'door open');
  expect(out.room!.locked, 'the way out is open while it is told').toBe(false);
  expect(out.room!.shown).toContain('door');
  expect(out.episode.fetched).toEqual([g.word, w2]);
  expect(clueLines(out).slice(-2)).toEqual([wordLine(w2), 'nar_ellie_grab_door']);
  const p = out.progress;
  expect(p.grabs[g.word]).toMatchObject({ seen: 1, recent: [true] });
  expect(p.grabLevels[g.word]).toBe(2);
  // Exposure, not a read.
  expect(p.words[g.word]).toBeUndefined();
  expect(out.episode.read).not.toContain(g.word);
  await shot(page, 'door');
  await choose(page, 'door');
  await until(page, (st) => st.scene === 'Hub', 30_000, 'hub');
  expectNoErrors(errors);
});

test('warm-up levels (at ?difficulty=3): 2 gives the sounds with the letters shown, 3 the sounds only; never the word; a first-time right at 2 moves up to 3; at ?difficulty=1 a word recorded at 3 still gets level 1', SLOW, async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await seedProgress(page, { grabLevels: allAt(2) });
  await boot(page, '?scene=grab&nojourney=1&difficulty=3');
  const two = await entryClue(page);
  const w2 = two.room!.grab!.word;
  expect(two.room!.grab!.level).toBe(2);
  expect(clueLines(two)).toEqual([`nar_ellie_grab_ask`, ...sounds(w2)]);
  // The board shows the letters as they are sounded.
  const shown = (await texts(page)).map((t) => t.text);
  for (const c of w2.toUpperCase()) expect(shown).toContain(c);
  await shot(page, 'level2');
  await choose(page, `grab_${w2}`);
  const got = await entryClue(page, 1);
  expect(got.progress.grabLevels[w2]).toBe(3);

  const page3 = await page.context().newPage();
  // A tab behind another gets no animation frames on the GPU channel, so the game never boots in it.
  await page3.bringToFront();
  await seedProgress(page3, { grabLevels: allAt(3) });
  await boot(page3, '?scene=grab&nojourney=1&difficulty=3');
  const three = await entryClue(page3);
  const w3 = three.room!.grab!.word;
  expect(three.room!.grab!.level).toBe(3);
  expect(clueLines(three)).toEqual([`nar_ellie_grab_ask`, ...sounds(w3)]);
  await shot(page3, 'level3');

  // Base difficulty (item 067): the ramp is recorded but held at its start.
  const base = await page.context().newPage();
  await base.bringToFront();
  await seedProgress(base, { grabLevels: allAt(3) });
  await boot(base, '?scene=grab&nojourney=1&difficulty=1');
  const one = await entryClue(base);
  const w1 = one.room!.grab!.word;
  expect(one.room!.grab!.level).toBe(1);
  expect(clueLines(one)).toEqual([`nar_ellie_grab_ask`, ...sounds(w1)]);
  await choose(base, `grab_${w1}`);
  const held = await entryClue(base, 1);
  // Right first time: her recorded level stays at the top (3), the hall gave 1.
  expect(held.progress.grabLevels[w1]).toBe(3);
  expectNoErrors(errors);
});

test('warm-up misses: "that\'s the CAT, we need the ...", the clue again at the same level; from 3 the slow sound-out, never the word; the level stays down', SLOW, async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=grab&nojourney=1');
  const s = await entryClue(page);
  const g = s.room!.grab!;
  const others = g.objects.filter((w) => !g.words.includes(w));
  const marks: number[] = [];
  for (let i = 0; i < 3; i++) {
    marks.push(clueLines(await state(page)).length);
    await choose(page, `grab_${others[i]}`);
    await until(page, (st) => st.room?.grab?.misses === i + 1, 30_000, `miss ${i + 1}`);
    await entryClue(page);
  }
  const after = await state(page);
  const lines = clueLines(after);
  const miss = (i: number) => lines.slice(marks[i], marks[i + 1] ?? lines.length);
  // The first clue: the sounds.
  expect(lines.slice(0, marks[0]).slice(-sounds(g.word).length)).toEqual(sounds(g.word));
  // Misses 1 and 2: the picked word is said, never the right one; the sounds again (level 1).
  for (const i of [0, 1]) expect(miss(i)).toEqual(['nar_ellie_grab_wrong', wordLine(others[i]), 'nar_ellie_grab_need', ...sounds(g.word)]);
  // Miss 3: the help sounds it out unit by unit, never the whole word (amendment 1549).
  expect(miss(2)).toEqual(['nar_ellie_grab_wrong', wordLine(others[2]), 'nar_ellie_grab_need', ...sounds(g.word)]);
  expect(lines).not.toContain(wordLine(g.word));
  expect(after.episode.fetched).toEqual([]);
  await shot(page, 'missed');

  await choose(page, `grab_${g.word}`);
  const got = await entryClue(page, 1);
  // The second word starts with no misses of its own.
  expect(got.room!.grab!.misses).toBe(0);
  const p = got.progress;
  expect(p.grabs[g.word]).toMatchObject({ seen: 1, wrong: 3, recent: [false] });
  expect(p.grabLevels[g.word]).toBe(1);
  expect(got.episode.fetched).toEqual([g.word]);
  expectNoErrors(errors);
});

test('F9 and back: a miss before it still counts; after the first grab it is on the second, after both the hall comes back done; nothing recorded twice', SLOW, async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=grab&nojourney=1');
  const s = await entryClue(page);
  const g = s.room!.grab!;
  await choose(page, `grab_${g.objects.find((w) => w !== g.word)!}`);
  await until(page, (st) => st.room?.grab?.misses === 1, 30_000, 'a miss');
  await entryClue(page);
  await page.keyboard.press('F9');
  await until(page, (st) => st.scene === 'Parent', 10_000, 'parent');
  await shot(page, 'parent');
  await press(page, 'red');
  const back = await entryClue(page);
  expect(back.room!.grab).toMatchObject({ word: g.word, level: 1, misses: 1 });
  await choose(page, `grab_${g.word}`);
  const w2 = (await entryClue(page, 1)).room!.grab!.word;
  await page.keyboard.press('F9');
  await until(page, (st) => st.scene === 'Parent', 10_000, 'parent between the two');
  await press(page, 'red');
  const between = await entryClue(page, 1);
  expect(between.room!.grab).toMatchObject({ word: w2, misses: 0 });
  expect(between.episode.fetched).toEqual([g.word]);
  await grabSecond(page);
  const got = await until(page, (st) => st.room?.round === 'entry:door' && !st.room.locked, 60_000, 'door open');
  expect(got.progress.grabs[g.word]).toMatchObject({ seen: 1, recent: [false] });
  expect(got.progress.grabLevels[g.word]).toBe(1);

  await page.keyboard.press('F9');
  await until(page, (st) => st.scene === 'Parent', 10_000, 'parent again');
  await shot(page, 'parent_levels');
  await press(page, 'red');
  const done = await until(page, (st) => st.scene === 'Entry' && st.room?.round === 'entry:door' && !st.room.locked, 30_000, 'back at the open door');
  expect(done.room!.shown).toContain('door');
  expect(done.room!.spots.map((sp) => sp.id)).toEqual(['door']);
  const p = done.progress;
  expect(p.grabs[g.word]!.seen).toBe(1);
  expect(p.grabLevels[g.word]).toBe(1);
  expect(done.episode.fetched).toEqual([g.word, w2]);
  expect(p.grabs[w2]!.seen).toBe(1);
  await choose(page, 'door');
  await until(page, (st) => st.scene === 'Hub', 30_000, 'hub');
  expectNoErrors(errors);
});

// Two drawn casts (four until item 081: 17-18 s each; the soak and tests/drawn.spec.ts play three more through the warm-up).
for (const seed of [3, 25]) {
  test(`seed ${seed}: the drawn cast wakes her, the helper says the quest, through the warm-up to the quest place; the grab word is never read this episode`, SLOW, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    await boot(page, `?scene=bedroom&seed=${seed}&nojourney=1&games=all`);
    await leaveBedroom(page, { grab: false });
    const s = await entryClue(page);
    const g = s.room!.grab!;
    // The drawn cast (item 025): every role filled; the quest's setup line was
    // said (the helper's own, or the narrator's home one); the helper's wake-up
    // introduction is in the waker's voice and the bad news names this villain.
    const ep = s.episode;
    expect(ep.villain).toBeTruthy();
    expect(ep.ally).toBeTruthy();
    expect(s.voice.history.some((id) => /^quest_.+_\d$/.test(id) || /_quest_home_\d$/.test(id))).toBe(true);
    expect(s.voice.history.some((id) => id.startsWith('wake_') && id.endsWith(`_bad_${ep.villain}`))).toBe(true);
    await shot(page, `seed${seed}_hall`);
    // The narrator is the helper: its person's grab lines.
    expect(clueLines(s)[0]).toMatch(/^nar_.+_grab_ask$/);
    const t0 = Date.now();
    expect(await playEntry(page)).toEqual(g.words);
    const hub = await until(page, (st) => st.scene === 'Hub', 30_000, 'hub');
    expect(hub.episode.fetched).toEqual(g.words);
    // ...and the front door led to the quest place.
    const circle = await until(page, (st) => st.scene === 'Hub' && st.room?.round === 'hub:1:circle', 90_000, 'circle offered');
    // Neither of the warm-up's words is asked for again.
    const reading = [circle.episode.gift, ...circle.episode.house.plan!.flatMap((p) => p.fetches)];
    for (const w of g.words) expect(reading).not.toContain(w);
    await shotIn('025')(page, `seed${seed}_hub_${ep.place}`);
    test.info().annotations.push({ type: 'warm-up', description: `seed ${seed}: ${g.words.join(', ')} at level ${g.level}, ${Math.round((Date.now() - t0) / 100) / 10}s scaled` });
    expectNoErrors(errors);
  });
}

test('the letter board keeps clear of the dialogue on the miss lines (item 069)', SLOW, async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=grab&nojourney=1&qa=1');
  const s = await entryClue(page);
  const g = s.room!.grab!;
  await choose(page, `grab_${g.objects.find((w) => w !== g.word)!}`);
  // The miss lines ("We need the...") play now: at BOARD_Y 118 the board, drawn over the box, hid them.
  const hits = new Set<string>();
  const end = Date.now() + 4000;
  while (Date.now() < end) {
    const l = await qaLayout(page);
    const board = l.texts.filter((t) => t.scene === 'Entry' && t.depth === DEPTH.hud + 6 && t.text.trim());
    for (const c of l.covers.filter((c) => c.scene === 'Entry'))
      for (const t of board) if (inter(t.b, c.b) > 0) hits.add(`${t.text} under ${c.kind}`);
    await page.waitForTimeout(150);
  }
  expect([...hits]).toEqual([]);
  expectNoErrors(errors);
});

test("the villain's mess is no picture of a word she is to find: no dragon eggs beside EGG (hunt 15)", async ({ page }) => {
  test.setTimeout(60_000);
  const eggs = async (word: string) => {
    await boot(page, `?scene=grab&seed=1503&villain=seraphina&grab=${word}&voice=instant&qa=1`);
    const s = await until(page, (st) => st.scene === 'Entry' && Boolean(st.room?.grab), 30_000, 'the entry hall');
    expect(s.room!.grab!.words[0]).toBe(word);
    return { drawn: (await qaLayout(page)).images.filter((im) => im.key === 'decal_seraphina_egg').length, words: s.room!.grab!.words };
  };
  expect((await eggs('egg')).drawn).toBe(0);
  expect((await eggs('log')).drawn).toBeGreaterThan(0);
});
