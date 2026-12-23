/**
 * The little words' draws (item 206, content/phonics/little.ts). Pure: unit-tested.
 *
 * She hears a little word and finds it among two or three written ones, in two places: one of
 * the battles' word choices (src/rules/moves.ts, storyFight.ts) and the gap in a sentence
 * (src/rules/rooms.ts). Both ask here for the word and its wrong answers.
 *
 * A word's weight is the bank's idea without the bank: a new one leads, a missed one keeps
 * coming back, a well-read one steps back (`need`), and the last few asked rest (LITTLE.rest).
 *
 * The wrong answers are plainly different words while a word is new or was just missed; as she
 * gets steadier they move to words written much like it (`like`), as far as DIFFICULTY allows.
 */

import { LITTLE_BY_WORD, LITTLE_WORDS } from '../../content/phonics/little';
import { LITTLE, VARIETY } from '../config';
import type { ProgressStore } from '../state/ProgressStore';
import { missedLately, need } from './bank';
import { helpLevel, type HelpLevel } from './difficulty';
import { pickWeighted, shuffle, type Rand } from './random';

/** A little word to find: the words on show, in order, and the one said. */
export interface LittleAsk {
  words: string[];
  right: string;
}

/** The little words asked most recently, which rest while another will do. */
function resting(store: ProgressStore): Set<string> {
  const met = LITTLE_WORDS.filter((w) => store.stat('little', w).seen > 0);
  return new Set(met.sort((a, b) => store.stat('little', b).last - store.stat('little', a).last).slice(0, LITTLE.rest));
}

/** One of `pool` (default: them all), new and missed ones first; never one of `avoid` while another is left. */
export function drawLittle(store: ProgressStore, rand: Rand, avoid: readonly string[] = [], pool: readonly string[] = LITTLE_WORDS): string {
  const open = pool.filter((w) => !avoid.includes(w));
  const rest = resting(store);
  const weight = (w: string) => store.shakiness('little', w) * need(store, w, 'little') * (rest.has(w) && !missedLately(store, w, 'little') ? VARIETY.wordWeight : 1);
  return pickWeighted(open.length ? open : [...pool], weight, 1, rand)[0]!;
}

/** How steady she is on it, as a help level: 1 plainly different wrong words, 2 one look-alike, 3 all look-alikes. Capped by DIFFICULTY. */
export function littleLevel(store: ProgressStore, word: string): HelpLevel {
  const { recent } = store.stat('little', word);
  let run = 0;
  while (run < recent.length && recent[recent.length - 1 - run]) run++;
  return helpLevel(run >= LITTLE.steady[1] ? 3 : run >= LITTLE.steady[0] ? 2 : 1, 1);
}

/** `right` among one or two wrong words, shuffled. */
export function littleAsk(store: ProgressStore, right: string, rand: Rand): LittleAsk {
  const n = rand() < 0.5 ? 1 : 2;
  const like = LITTLE_BY_WORD[right]!.like;
  const level = littleLevel(store, right);
  const alike = pickWeighted([...like], () => 1, level === 1 ? 0 : level === 2 ? 1 : n, rand);
  // Another first letter, and nothing on its look-alike list: the first letter is enough.
  const plain = LITTLE_WORDS.filter((w) => w !== right && w[0] !== right[0] && !like.includes(w) && !LITTLE_BY_WORD[w]!.like.includes(right));
  const wrong = [...alike, ...pickWeighted(plain, () => 1, n - alike.length, rand)];
  return { words: shuffle([right, ...wrong], rand), right };
}
