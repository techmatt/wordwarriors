/**
 * Charge the Spell (item 053) as Matt set it in item 207: per word the helper says all the
 * sounds once, each rune lights and its sound is said once more with her, and her one green
 * casts the word (it casts itself without one). Nobody judges the read, so it is recorded as
 * modelled. In the battle each word's runes fire in spelling order, then the word itself.
 * Untagged (`npm run test:browser`): the battle's order and its 250 ms beats, the word's bar,
 * the battle's rune row. Slow lane: the visits (10-20 s each), F9 and back, F4. Its whole drawn
 * episodes are the soak's (tests/soak.spec.ts, item 081). Screenshots land in
 * tests/screenshots/ (ignored) for a look.
 */

import { test, expect, type Page } from '@playwright/test';

import { SLOW, boot, collectErrors, dadLock, expectNoErrors, pastPicks, press, shotIn, state, texts, toParentAndBack, until, type WW, type WWState, setSpeed, SPEED } from './harness';
import { qaLayout, qaSince } from './qa/probe';
import { soundGapIssues } from './qa/checks';
import { RUNE_SOUND_BEAT_MS } from '../src/config';
import { CHARGE_WORDS } from '../src/rules/charge';
import { letterSoundLine, wordLine } from '../content/voice/ids';
import { RUNE_BY_SOUND } from '../content/phonics/runes';
import { BANK_BY_WORD } from '../content/phonics/bank';

/** The timed visit's limit, game time from a cold boot, one worker: two 4-sound words, the longest there are, each cast at once (item 207). */
const LIMIT_VISIT = 36_000;

/** A word's runes (its sounds: every unit of a charge word is one). */
const runesOf = (w: string): string[] => [...BANK_BY_WORD[w]!.sounds];

/** The letter sounds and charge words said, in order. */
const heard = (h: readonly string[], words: readonly string[]): string[] => h.filter((id) => id.startsWith('letter_') || words.some((w) => id === wordLine(w)));

/** What a visit says of its words: all a word's sounds, all of them once more, then the word (never a third time). */
const visitSays = (words: readonly string[]): string[] => words.flatMap((w) => [...runesOf(w), ...runesOf(w)].map(letterSoundLine).concat(wordLine(w)));

const shot = shotIn('053');

interface WordSizes {
  word: string;
  sizes: { slot: number; letter: number }[];
}

/** Keep, every frame, the sizes at the top (item 200) for `expectTrueSizes`: each round's last. */
async function watchSizes(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as WW & { __sizes: WordSizes[] };
    w.__sizes = [];
    const tick = () => {
      const c = (w.__ww.state() as WWState).room?.charge;
      if (c?.sizes.length) w.__sizes[c.round] = { word: c.word, sizes: c.sizes };
      requestAnimationFrame(tick);
    };
    tick();
  });
}

/** Item 200: the last letter was left bigger on words of four sounds: these lean the draw to them (`?words=`). */
const FOUR = CHARGE_WORDS.filter((w) => runesOf(w).length === 4).join(',');

/** Item 200: the last letter was left bigger. Every slot and letter ends its word at its true size. */
async function expectTrueSizes(page: Page): Promise<void> {
  const all = await page.evaluate(() => (window as unknown as { __sizes: WordSizes[] }).__sizes);
  expect(all).toHaveLength(2);
  for (const r of all) for (const [i, s] of r.sizes.entries()) expect([s.slot, s.letter], `${r.word}, letter ${i + 1}`).toEqual([1, 1]);
}

const casting = (round: number) => (st: WWState) => st.room?.charge?.round === round && st.room.charge.phase === 'cast';

test('Charge the Spell: each sound twice, then her one green casts the word; it is modelled, not read', SLOW, async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await boot(page, `?scene=room&slot=a&room=charge&qa=1&words=${FOUR}`);
  const s0 = await until(page, (st) => st.scene === 'ChargeRoom' && Boolean(st.room?.charge), 60_000, 'charge room');
  await watchSizes(page);
  const { words, runes } = s0.room!.charge!;
  expect(words).toHaveLength(2);
  for (const w of words) expect(CHARGE_WORDS).toContain(w);
  expect(s0.episode.house.plan!.find((p) => p.slot === 'a')!.fetches).toEqual(words);
  // Every frame from here: when each letter sound starts and stops (game clock), for the gaps below.
  await page.evaluate(() => {
    const w = window as unknown as WW & { __sounds: { id: string; from: number; to: number }[] };
    w.__sounds = [];
    let cur: { id: string; from: number; to: number } | null = null;
    const tick = () => {
      const id = (w.__ww.state() as WWState).voice.speaking;
      const now = performance.now();
      if (cur && cur.id !== id) cur = null;
      if (!cur && id?.startsWith('letter_')) w.__sounds.push((cur = { id, from: now, to: now }));
      if (cur) cur.to = now;
      requestAnimationFrame(tick);
    };
    tick();
  });
  // She stands beside the altar, not inside it (item 069: the altar was drawn over her arm and dress all round).
  const altar = (await qaLayout(page)).images.find((im) => im.key === 'prop_rune_altar')!;
  expect(s0.room!.player.x).toBeLessThan(altar.b[0]);
  // The word's units are upper case in the bar at the top; the sound is never captioned.
  const shown = (await texts(page)).map((t) => t.text);
  for (const r of runes) expect(shown).toContain(r.toUpperCase());
  // Hunt 10: each rune's gesture glyph plays beside the helper, never on her (it sat on her face, M's cake slice).
  const glyphs = new Set(runes.map((r) => RUNE_BY_SOUND[r]?.gesture.glyph));
  let seen = 0;
  for (let i = 0; i < 60 && (await state(page)).room?.charge?.phase !== 'cast'; i++) {
    const { texts: ts, heroes } = await qaLayout(page);
    const her = heroes?.find((h) => h.scene === 'ChargeRoom')?.b;
    for (const t of ts.filter((x) => glyphs.has(x.text))) {
      seen++;
      if (her) expect(t.b[2] <= her[0] || t.b[0] >= her[2] || t.b[3] <= her[1] || t.b[1] >= her[3], `${t.text} at ${t.b.join(',')} on her ${her.join(',')}`).toBe(true);
    }
    await page.waitForTimeout(150);
  }
  expect(seen, 'a gesture glyph seen').toBeGreaterThan(0);
  const cast = await until(page, casting(0), 60_000, 'the first word ready to cast');
  expect(cast.room!.charge!.charged).toEqual(runes);
  expect(cast.voice.history).not.toContain(wordLine(words[0]!));
  await shot(page, 'cast');
  await press(page, 'green');
  await until(page, (st) => st.voice.history.includes(wordLine(words[0]!)), 5_000, 'cast, and the word said');
  await until(page, casting(1), 60_000, 'the second word ready to cast');
  await press(page, 'green');
  let ms = 0;
  const hub = await until(page, (st) => {
    if (st.room?.charge) ms = st.room.charge.elapsedMs;
    return st.scene === 'Hub';
  }, 30_000, 'back in the hub');
  const h = hub.voice.history;
  // Each sound twice in all, never a third time; the word only as it is cast; "Say it with me!" once a visit.
  expect(heard(h, words)).toEqual(visitSays(words));
  expect(h.filter((id) => id.endsWith('_charge_with_me'))).toHaveLength(1);
  // Battle items, charged for the next battle, runes in spelling order.
  expect(hub.episode.house.done).toContain('a');
  expect(hub.episode.fetched).toEqual(words);
  expect(hub.episode.charged).toMatchObject({ part: 1, spells: words.map((word) => ({ word, runes: runesOf(word) })) });
  // Modelled, never her read: no seen, no recent, so no shakiness moves.
  for (const w of words) expect(hub.progress.words[w], w).toMatchObject({ seen: 0, recent: [], modelled: 1 });
  for (const r of runes) expect(hub.progress.sounds[r], r).toMatchObject({ seen: 0, recent: [] });
  // A beat between the sounds up front, never back to back (item 069: they ran toward a blend).
  const sounds = await page.evaluate(() => (window as unknown as { __sounds: { id: string; from: number; to: number }[] }).__sounds);
  // The second word's, and the first of its runes', which follow with no line between (hunt 15).
  const upFront = sounds.slice(-2 * runesOf(words[1]!).length).slice(0, runesOf(words[1]!).length + 1);
  expect(upFront.map((x) => x.id)).toEqual([...runesOf(words[1]!), runesOf(words[1]!)[0]!].map(letterSoundLine));
  for (let i = 1; i < upFront.length; i++) expect(upFront[i]!.from - upFront[i - 1]!.to, `gap before ${upFront[i]!.id}`).toBeGreaterThan(250);
  await expectTrueSizes(page);
  // Asserted only by a one-worker timing run (`--workers=1`, item 072): beside other workers the load stretches the game time.
  const timing = `charge visit: ${words.join(' ')} ${ms / 1000} s in all (game time)`;
  console.log(timing);
  if (test.info().config.workers === 1) expect(ms).toBeLessThan(LIMIT_VISIT);
  else test.info().annotations.push({ type: 'timing', description: `${timing}; limit asserted only with --workers=1` });
  expectNoErrors(errors);
});

test('Charge the Spell: with no press at all each word casts itself; dad lock holds its beats; picture letters on the stone and its door', SLOW, async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=room&slot=a&room=charge&qa=1&words=frog,ship');
  await until(page, (st) => st.room?.charge?.index === 0 && st.room.charge.phase === 'sayback', 60_000, 'rune 0 said with her');
  await dadLock(page, true);
  // The beat it is held in: that rune's, or on a slow box the next one's.
  const s0 = await until(page, (st) => st.room?.charge?.phase === 'sayback', 10_000, 'a rune said with her, held');
  const { words, runes, index } = s0.room!.charge!;
  await page.waitForTimeout(1500);
  const held = await state(page);
  expect([held.room!.charge!.phase, held.room!.charge!.index]).toEqual(['sayback', index]);
  // Item 103: the stone shows the rune's picture letter, big on its face, no painted letter.
  const room = await qaLayout(page);
  const stone = room.images.find((im) => im.key === 'prop_rune_stone')!;
  const pic = room.images.find((im) => im.key === `rune_${runes[index]}`)!;
  expect(pic, 'the picture letter on the stone').toBeTruthy();
  expect(Math.max(pic.b[2] - pic.b[0], pic.b[3] - pic.b[1])).toBeGreaterThanOrEqual(120);
  expect(pic.b[0]).toBeGreaterThanOrEqual(stone.b[0] - 10);
  expect(pic.b[2]).toBeLessThanOrEqual(stone.b[2] + 10);
  await shot(page, 'picture_rune');
  // The cast: held too, then by itself. At real speed: its beat is half a second at the suite's.
  await setSpeed(page, 1);
  await dadLock(page, false);
  await until(page, casting(0), 60_000, 'ready to cast');
  await dadLock(page, true);
  await page.waitForTimeout(3000);
  expect((await state(page)).room!.charge!.phase).toBe('cast');
  await setSpeed(page, SPEED);
  await dadLock(page, false);
  const hub = await until(page, (st) => st.scene === 'Hub', 60_000, 'both cast themselves');
  expect(hub.episode.fetched).toEqual(words);
  expect(heard(hub.voice.history, words)).toEqual(visitSays(words));
  // Its door wears the stone with the word's first rune as a picture letter.
  await page.waitForTimeout(600);
  expect((await qaLayout(page)).images.some((im) => im.scene === 'Hub' && im.key === `rune_${runes[0]}`)).toBe(true);
  expectNoErrors(errors);
});

test('in battle each charged word is its own sounds, every one, then the word; 250 ms between a sound and what comes next', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  // Real voice and the checker's probe (`?qa=1`): its voice log has each line's start (game clock) and clip length.
  // FLAG and BAG share two sounds: both words say all of theirs (Matt, item 207).
  const words = ['flag', 'bag'];
  await boot(page, `?scene=battle&part=1&battle=short&charged=${words.join(',')}&fetched=net,${words.join(',')}&nojourney=1&qa=1`, undefined, { voice: 'real' });
  // Every frame: how many runes had fired when each sound began (item 069: each sound came a rune late).
  await page.evaluate(() => {
    const w = window as unknown as WW & { __runeAt: number[] };
    w.__runeAt = [];
    let last: string | null = null;
    const tick = () => {
      const st = w.__ww.state() as WWState;
      const id = st.voice.speaking;
      if (id !== last && id?.startsWith('letter_')) w.__runeAt.push(st.battle?.runesFired ?? -1);
      last = id;
      requestAnimationFrame(tick);
    };
    tick();
  });
  const want = words.flatMap((w) => [...runesOf(w).map(letterSoundLine), wordLine(w)]);
  await pastPicks(page, 2);
  const s = await until(page, (st) => st.scene === 'Battle' && st.voice.history.filter((id) => want.includes(id)).length >= want.length && st.battle?.itemsUsed === 3, 60_000, 'both words landed');
  expect(s.battle!.runesFired).toBe(7);
  expect(s.voice.history.some((id) => id.endsWith('_use_runes'))).toBe(true);
  expect(await page.evaluate(() => (window as unknown as { __runeAt: number[] }).__runeAt)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  const q = await qaSince(page, 0);
  const said = q.voice.filter((v) => v.scene === 'Battle' && want.includes(v.id));
  expect(said.map((v) => v.id)).toEqual(want);
  expect(said.every((v) => !v.silent && v.dur !== undefined)).toBe(true);
  // Hers to read and hear: no power's name, taunt or super over them (hunt 15).
  const from = q.voice.findIndex((v) => v.id.endsWith('_use_runes'));
  expect(q.voice.slice(from, q.voice.indexOf(said.at(-1)!)).filter((v) => /^(move|taunt|combo)_/.test(v.id)).map((v) => v.id)).toEqual([]);
  // Hunt 12 measured F-R-O-G at -20 to 15 ms clip end to next start (M62's back to back).
  const gaps = said.slice(1).map((v, i) => v.t - said[i]!.t - said[i]!.dur! * 1000);
  console.log(`M83: rune sound gaps ${gaps.map((g) => Math.round(g)).join(', ')} ms (game time)`);
  for (const g of gaps) expect(g).toBeGreaterThanOrEqual(RUNE_SOUND_BEAT_MS - 10);
  // The checker's `sound-gap` takes the battle's volley in (M83 (b)).
  expect(soundGapIssues(q.voice, q.locks)).toEqual([]);
  await shot(page, 'battle');
  expectNoErrors(errors);
});

test('Charge the Spell: forced behind a door of a drawn episode; F4 casts the word, and does nothing before', SLOW, async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  // `games=all`: no test pool, so FORCE_PHONICS_ROOM puts a phonics room behind door a;
  // since item 054 it is this or the Stretchy Bridge at random, so `room=charge` pins it.
  await boot(page, '?scene=room&slot=a&seed=7&games=all&room=charge');
  const s = await until(page, (st) => st.scene === 'ChargeRoom' && st.room?.charge?.phase === 'prompt', 30_000, 'the forced charge room, a rune lit');
  expect(s.episode.house.plan!.filter((p) => p.kind === 'charge')).toHaveLength(1);
  await page.keyboard.press('F4');
  for (const round of [0, 1]) {
    const c = await until(page, casting(round), 60_000, `word ${round} ready`);
    expect(c.room!.charge!.charged.length).toBe(s.room!.charge!.words.slice(0, round + 1).flatMap(runesOf).length);
    await page.keyboard.press('F4');
  }
  const hub = await until(page, (st) => st.scene === 'Hub', 30_000, 'F4 cast them');
  expect(hub.episode.read).toEqual(s.room!.charge!.words);
  expectNoErrors(errors);
});

// Hunt 11: with the bag's row long (the warm-up's thing and the word machine's four before Charge), the word's
// bar at the top sat over its sixth thing on, her face card and the plate over the pictures of what she read.
test("the word's bar stays below the bag's row of fetched things", async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page, '?scene=room&slot=a&room=charge&fetched=cup,hat,map,pen,bed,net,sun&qa=1');
  const s = await until(page, (st) => st.scene === 'ChargeRoom' && Boolean(st.room?.charge?.runes.length), 60_000, 'charge room');
  await page.waitForTimeout(600);
  const l = await qaLayout(page);
  const units = new Set(s.room!.charge!.runes.map((r) => r.toUpperCase()));
  const bar = l.texts.filter((t) => t.scene === 'ChargeRoom' && units.has(t.text) && t.size >= 50);
  expect(bar.length, 'the bar shows each unit').toBeGreaterThan(0);
  // The bag row's things are centred at y 62, 50 px tall; the bar's plate reaches 64 px above its letters' centre.
  const top = Math.min(...bar.map((t) => (t.b[1] + t.b[3]) / 2 - 64));
  expect(top, "the bar's plate under the bag row").toBeGreaterThan(90);
  expectNoErrors(errors);
});

// Hunt 11: the battle's rune row ran the visit's two words together (C R I B T E N, one CRIBTEN under the bars).
test("the battle's rune row parts the two words, and ends left of x 300", async ({ page }) => {
  const errors = collectErrors(page);
  // The longest row there is, with a sound in both words.
  await boot(page, '?scene=battle&part=1&charged=flag,frog&battle=short&nojourney=1&qa=1');
  await until(page, (st) => st.scene === 'Battle', 60_000, 'battle');
  await page.waitForTimeout(1500);
  const l = await qaLayout(page);
  const chips = l.images.filter((im) => im.scene === 'Battle' && im.key === 'prop_rune_stone' && im.b[1] < 300).sort((a, b) => a.b[0] - b.b[0]);
  expect(chips.length, 'rune chips').toBe(8);
  const gaps = chips.slice(1).map((c, i) => c.b[0] - chips[i]!.b[0]);
  expect(gaps.indexOf(Math.max(...gaps)), 'the wider gap is where the second word starts').toBe(3);
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThanOrEqual(10);
  expect(chips.at(-1)!.b[2]).toBeLessThanOrEqual(300);
  expectNoErrors(errors);
});

// Moved from hunt10.spec.ts and hunt7.spec.ts (item 202).
test('Charge the Spell: the grown-ups page and back mid-visit models each rune once, and asks for no rune art the word lacks', SLOW, async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await boot(page, '?scene=room&slot=a&room=charge&seed=7');
  const s0 = await until(page, (st) => st.scene === 'ChargeRoom' && (st.room?.charge?.charged.length ?? 0) >= 1, 60_000, 'a rune charged');
  const { runes, words } = s0.room!.charge!;
  // The missing-art bug showed for a word with no M ('m' stood in for the missing rune).
  expect(runes).not.toContain('m');
  await toParentAndBack(page);
  await until(page, casting(0), 60_000, 'ready to cast');
  await toParentAndBack(page);
  await until(page, casting(0), 30_000, 'back at the cast, the runes not again');
  const hub = await until(page, (st) => st.scene === 'Hub', 90_000, 'back in the hub');
  const all = words.flatMap(runesOf);
  for (const r of new Set(all)) expect(hub.progress.sounds[r]!.modelled, r).toBe(all.filter((x) => x === r).length);
  expect(hub.episode.charged!.spells.map((x) => x.word)).toEqual(words);
  expectNoErrors(errors);
});
