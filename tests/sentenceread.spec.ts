/**
 * The sentence room's pass 2 starts by itself (Matt, item 216; it was one green, item 085):
 * told it is her turn, each frame
 * word is lit and said in order; the key word lights in silence and is sounded
 * out unit by unit, never said whole. Her green takes the picture she
 * stands at: a wrong one retries gently, the right one gets the full read
 * with the key word.
 */

import { test, expect } from '@playwright/test';
import { tokenWord } from '../content/phonics/sentences';
import { boot, choose, collectErrors, expectNoErrors, place, press, seedSolidFrames, until } from './harness';
import { wordLine } from '../content/voice/ids';

test('sentence room: her turn reads the sentence by itself and sounds out the key word; her green on a picture answers', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  // Solid frames at difficulty 2 skip the listening pass: straight to her turn.
  await seedSolidFrames(page);
  await boot(page, '?scene=room&slot=a&nojourney=1&difficulty=2');
  const start = await until(page, (st) => Boolean(st.room?.sentence), 30_000, 'sentence room');
  const sent = start.room!.sentence!;
  const key = sent.key;
  const keyIndex = sent.tokens.length - 1;
  expect(sent.readLit).toEqual([]);
  expect(start.room!.spots.length).toBe(0);

  // Nothing pressed: the whole read, then the pedestals wake as the sounds begin.
  const find = await until(page, (st) => st.room?.sentence?.pass === 'find' && (st.room.spots.length ?? 0) === 3 && !st.room.locked && st.voice.history.some((id) => /_room_find/.test(id)), 30_000, 'find pass, the sounds and the find line said');
  const heard = find.voice.history;
  const turn = heard.findIndex((id) => /_room_your_turn(_\d+)?$/.test(id));
  expect(turn, 'told it is her turn').toBeGreaterThanOrEqual(0);
  expect(heard.findIndex((id) => id.startsWith('word_'))).toBeGreaterThan(turn);
  // Every token lit in order, the key word last.
  expect(find.room!.sentence!.readLit).toEqual(sent.tokens.map((_, i) => i));
  expect(find.room!.sentence!.index).toBe(keyIndex);
  // Every frame word's own line, in order, and never the key word.
  const frameLines = sent.tokens.slice(0, -1).map((t) => wordLine(tokenWord(t)));
  expect(heard.filter((id) => id.startsWith('word_'))).toEqual(frameLines);
  expect(heard).not.toContain(wordLine(key));
  // Then the key word's sounds, after the last frame word: letter sounds only.
  const lastWord = heard.lastIndexOf(frameLines.at(-1)!);
  const sounds = heard.slice(lastWord + 1).filter((id) => /^letter_.*_sound$/.test(id));
  expect(sounds.length).toBeGreaterThan(0);
  expect(heard.slice(0, lastWord).some((id) => /^letter_/.test(id))).toBe(false);

  // A wrong picture: the gentle retry, still finding, nothing fetched, key word unsaid.
  const wrong = find.room!.spots.find((sp) => sp.correct === false)!;
  const h1 = find.voice.history.length;
  await choose(page, wrong.id);
  const soundsSince = (h: string[]) => h.slice(h1).filter((id) => /^letter_.*_sound$/.test(id));
  // At the picture she just missed, no green dot till its sounds are done: a green there does nothing yet (hunt 15).
  const sounding = await until(page, (st) => soundsSince(st.voice.history).length === 1 && !st.room?.locked, 30_000, 'the sounds again after a miss');
  expect(sounding.room!.dot).toBeNull();
  const after = await until(
    page,
    (st) => st.voice.history.some((id) => /^nar_.*_wrong_\d$/.test(id)) && soundsSince(st.voice.history).length >= sounds.length && !st.room?.locked,
    30_000,
    'wrong line, sounded out again, retry open',
  );
  expect(after.room?.sentence?.pass).toBe('find');
  // The miss sounds the key word out again: the same units as the read's.
  expect(soundsSince(after.voice.history)).toEqual(sounds);
  expect(after.episode.fetched).not.toContain(key);
  expect(after.voice.history).not.toContain(wordLine(key));
  await until(page, (st) => st.room?.dot === wrong.id, 10_000, 'the dot back');

  // Yellow mashed: the sounds once more, whole, not the first of them once a press (hunt 15).
  const h2 = after.voice.history.length;
  for (let i = 0; i < 4; i++) await press(page, 'yellow');
  const again = await until(page, (st) => st.voice.history.slice(h2).filter((id) => /^letter_.*_sound$/.test(id)).length >= sounds.length, 30_000, 'the sounds again');
  // Its own lines only: the instruction may still be starting as she mashes.
  expect(again.voice.history.slice(h2).filter((id) => /^letter_.*_sound$/.test(id))).toEqual(sounds);

  // The right one: the whole sentence back, and only now the key word.
  await choose(page);
  const done = await until(page, (st) => st.voice.history.includes(wordLine(key)), 30_000, 'key word confirmation');
  const tail = done.voice.history;
  const at = tail.lastIndexOf(wordLine(key));
  expect(tail.slice(0, at).some((id) => id.startsWith('sent_'))).toBe(true);
  expect(done.room?.sentence?.pass).toBe('done');
  expectNoErrors(errors);
});

// Item 089's rule (hunt 4, fix 84), at the one instruction the room still says again: left alone, she hears the
// variant she heard, not the next.
test('standing still in the sentence room, she hears the same find line again, not the next variant', async ({ page }) => {
  const errors = collectErrors(page);
  await seedSolidFrames(page);
  await boot(page, '?scene=room&slot=a&nojourney=1&difficulty=2');
  const finds = (h: string[]) => h.filter((id) => /_room_find(_\d+)?$/.test(id));
  const s = await until(page, (st) => finds(st.voice.history).length === 2, 40_000, 'the find line twice');
  const [first, again] = finds(s.voice.history);
  expect(again).toBe(first);
  expectNoErrors(errors);
});

// Hunt 16: she walked to a picture while the sentence was read and waited there; after the sounds the room locked again
// to tell her to walk to it, and her green was refused.
test('already at the right picture when the sounds end: her green answers, and she is not told to walk to it', async ({ page }) => {
  const errors = collectErrors(page);
  const url = '?scene=room&slot=a&nojourney=1&difficulty=2&seed=1621';
  await seedSolidFrames(page);
  await boot(page, url);
  const first = await until(page, (st) => st.room?.sentence?.pass === 'find' && st.room.spots.length === 3, 30_000, 'where the pictures are');
  const right = first.room!.spots.find((sp) => sp.correct)!;
  await page.evaluate(() => localStorage.clear());
  await seedSolidFrames(page);
  await boot(page, url);
  await until(page, (st) => st.room?.sentence?.pass === 'read', 30_000, 'the read');
  await place(page, right.x, right.y + 30);
  const dot = await until(page, (st) => st.room?.sentence?.pass === 'find' && st.room.dot === right.id, 30_000, 'the dot, the sounds done');
  expect(dot.room!.locked).toBe(false);
  await press(page, 'green');
  const done = await until(page, (st) => st.room?.sentence?.pass !== 'find', 5000, 'answered at once');
  expect(done.voice.history.filter((id) => /_room_find/.test(id))).toEqual([]);
  expectNoErrors(errors);
});
