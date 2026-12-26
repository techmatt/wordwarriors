/**
 * The little words (item 206): one of the battles' word choices asks for one and her hero's own
 * super answers it, and a sentence room can have one missing. Both record it under `little`,
 * apart from the bank's words. The draws are tests/unit/little.test.ts.
 *
 * `WW_SHOTS=<dir>` keeps a picture of each step, to look at.
 */

import { test, expect, type Page } from '@playwright/test';

import { readTries, type TryLog } from '../src/state/tries';
import { BATTLE_SPEED, boot, choose, chooseWrong, collectErrors, expectNoErrors, hubGo, pickPad, playSentenceRoom, press, state, storedBlob, texts, toParentAndBack, until } from './harness';

const SHOTS = process.env.WW_SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.jpg`, type: 'jpeg', quality: 80 });
};
const littleStat = async (page: Page, word: string) => {
  const data = JSON.parse((await storedBlob(page)) ?? '{}') as { little?: Record<string, { seen: number; recent: boolean[] }>; words?: Record<string, unknown> };
  return { stat: data.little?.[word], asBankWord: data.words?.[word] };
};

test('the battle asks for a little word: "Quick, find THEY!", a hint and a miss light its pad, and her own super fires', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=battle&part=1&battle=short&little=they&nojourney=1', BATTLE_SPEED);
  for (;;) {
    const s = await until(page, (st) => Boolean(st.battle?.choice?.open), 60_000, 'a choice');
    if (s.battle!.choice!.kind === 'little') break;
    await pickPad(page, s.battle!.choice!.right);
    await until(page, (st) => st.battle?.choice?.right !== s.battle!.choice!.right, 30_000, 'choice closed');
  }
  const open = await state(page);
  const c = open.battle!.choice!;
  expect(c.right).toBe('they');
  expect(open.voice.history.filter((id) => /_find_quick_they$/.test(id)).length).toBe(1);
  expect(open.voice.history.some((id) => /_use_move_they$/.test(id))).toBe(false);
  // The word is on its sign once and nowhere else.
  expect((await texts(page)).filter((t) => t.scene === 'Battle' && /\bTHEY\b/.test(t.text)).length).toBe(1);
  await shot(page, 'battle-choice');

  // Yellow: the whole word again, never its letters, and its pad lit.
  const h = open.voice.history.length;
  await press(page, 'yellow');
  await until(page, (st) => Boolean(st.battle?.choice?.lit && st.battle.choice.open), 20_000, 'the hint lights the pad');
  await shot(page, 'battle-hint');
  const heard = (await state(page)).voice.history.slice(h);
  expect(heard.some((id) => /_find_quick_they$/.test(id))).toBe(true);
  expect(heard.some((id) => id.startsWith('letter_'))).toBe(false);

  await pickPad(page, c.words.find((w) => w !== 'they')!);
  await until(page, (st) => st.battle?.choice?.misses === 1 && Boolean(st.battle.choice.lit), 30_000, 'the miss lights it');
  const h2 = (await state(page)).voice.history.length;
  await pickPad(page, 'they');
  await shot(page, 'battle-found');
  await until(page, (st) => st.voice.history.slice(h2).includes('ult_julia'), 20_000, "her super's name");
  const { stat, asBankWord } = await littleStat(page, 'they');
  expect(stat).toMatchObject({ seen: 1, recent: [false] });
  expect(asBankWord).toBeUndefined();
  expect((await state(page)).episode.read).not.toContain('they');
  expectNoErrors(errors);
});

test('a sentence with a little word missing: read whole, the word found among written ones, the last word fetched but not counted as read', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=room&slot=a&nojourney=1&games=sentence&blank=have&seed=1');
  const listen = await until(page, (st) => Boolean(st.room?.sentence?.gap), 30_000, 'a sentence with a gap');
  const { key, gap } = listen.room!.sentence!;
  expect(gap!.word).toBe('have');
  await until(page, (st) => st.voice.history.includes(`word_${key}`), 30_000, 'the whole sentence, its last word too');
  const find = await until(page, (st) => st.room?.sentence?.pass === 'find' && !st.room.locked, 30_000, 'the find');
  expect(find.voice.history.some((id) => /_find_move_have$/.test(id))).toBe(true);
  expect(find.room!.spots.map((s) => s.id).sort()).toEqual([...gap!.words].sort());
  // Written once, on its sign: the blank and the caption keep it back.
  expect((await texts(page)).filter((t) => /\bHAVE\b/.test(t.text)).length).toBe(1);
  await shot(page, 'gap-find');

  await press(page, 'yellow');
  await until(page, (st) => Boolean(st.room?.sentence?.gap?.lit) && !st.room!.locked, 20_000, 'the hint lights the word');
  await shot(page, 'gap-hint');
  await chooseWrong(page);
  await choose(page);
  await until(page, (st) => st.room?.sentence?.gap?.open === false, 20_000, 'the word back in its place');
  await shot(page, 'gap-found');
  // The visit's second sentence is a read (item 207): a room has one gap at most.
  const second = await until(page, (st) => st.room?.sentence?.nth === 1, 30_000, 'the second sentence');
  expect(second.room!.sentence!.gap).toBeFalsy();
  await playSentenceRoom(page);
  const after = await state(page);
  expect(after.episode.fetched).toContain(key);
  expect(after.episode.read).not.toContain(key);
  expect(after.episode.house.done).toContain('a');
  expect((await littleStat(page, 'have')).stat).toMatchObject({ seen: 1, recent: [false] });
  expect((await littleStat(page, key)).asBankWord).toBeUndefined();
  // The try log (item 224) has it under the side room's little words, and the second sentence's key word under sentences.
  const { tries } = JSON.parse((await storedBlob(page))!) as { tries: TryLog };
  const [day] = Object.values(tries);
  expect(day!.little_sentence).toBe('have-');
  expect(readTries(day!.sentence!).map((t) => t.id)).toEqual([second.room!.sentence!.key]);
  expectNoErrors(errors);
});

test('the attic mends the note, then reads it (amendment 7057): the last word smudged and unsaid until she reads it, no second listening', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=room&slot=counter&nojourney=1&seed=4');
  const fix = await until(page, (st) => st.room?.sentence?.pass === 'find' && !st.room.locked, 40_000, 'the note read to her, up to its smudge');
  const { key, gap, smudged, of, frame } = fix.room!.sentence!;
  expect([of, smudged]).toEqual([2, true]);
  // The little word is said with the rest; nothing says, shows or sounds out what is under the smudge.
  const quiet = async () => {
    const s = await state(page);
    expect(s.voice.history).not.toContain(`word_${key}`);
    expect(s.voice.history.some((id) => id.startsWith('letter_'))).toBe(false);
    expect(await shown(key)).toBe(0);
  };
  const shown = async (w: string) => (await texts(page)).filter((t) => new RegExp(`\\b${w.toUpperCase()}\\b`).test(t.text)).length;
  expect(fix.voice.history.some((id) => id.startsWith('sent_'))).toBe(true);
  expect(fix.room!.spots.map((s) => s.id).sort()).toEqual([...gap!.words].sort());
  await quiet();
  await shot(page, 'attic-smudged');
  await press(page, 'yellow');
  await until(page, (st) => Boolean(st.room?.sentence?.gap?.lit) && !st.room!.locked, 20_000, 'the hint lights the word');
  await chooseWrong(page);
  await quiet();

  const h = (await state(page)).voice.history.length;
  await choose(page);
  const read = await until(page, (st) => st.room?.sentence?.nth === 1 && st.room.sentence.pass === 'find' && !st.room.locked, 30_000, 'the smudge clear, the last word hers');
  expect(read.room!.sentence).toMatchObject({ key, frame, smudged: false });
  expect(read.room!.spots.length).toBe(3);
  await shot(page, 'attic-clear');
  // Her answer may come over the sounds; the sentence is not read to her again before it.
  const since = (await state(page)).voice.history.slice(h);
  expect(since.some((id) => id.startsWith('sent_'))).toBe(false);
  expect(since).not.toContain(`word_${key}`);
  // F9 and back between the two: the note stays mended.
  await toParentAndBack(page);
  const back = await until(page, (st) => st.scene === 'Hub' || Boolean(st.room?.sentence), 15_000, 'back');
  if (back.scene === 'Hub') await hubGo(page, 'door_counter');
  const again = await until(page, (st) => st.room?.sentence?.pass === 'find' && !st.room.locked, 30_000, 'the last word again');
  expect(again.room!.sentence).toMatchObject({ nth: 1, key, smudged: false });
  await choose(page);
  const after = await until(page, (st) => st.scene !== 'SentenceRoom', 40_000, 'out of the attic');
  expect(after.voice.history).toContain(`word_${key}`);
  expect(after.episode.made.item).toBe(true);
  expect(after.episode.read).toContain(key);
  expect(after.episode.fetched).not.toContain(key);
  expect((await littleStat(page, gap!.word)).stat).toMatchObject({ seen: 1, recent: [false] });
  expect(after.progress.words[key]).toMatchObject({ seen: 1, recent: [true] });
  expectNoErrors(errors);
});
