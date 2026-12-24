/**
 * The home warm-up (item 033): "Before we head out, let's take the ..." Pure:
 * no Phaser, unit-tested.
 *
 * After the quest's setup line she walks into the entry hall, where nine
 * pictured bank words stand, with no words on them (item 059). The narrator
 * asks for two of them, one after the other (item 207), and gives a phonics clue
 * for each, never the word itself (amendment
 * 1549), at the word's own level on a ramp (GRAB in src/config.ts; `clue`):
 *
 *   1, 2. the sounds, unit by unit, the letters shown;
 *   3. the sounds, blank boxes.
 *
 * Never a letter's name (item 137, Matt: names and sounds together confused her).
 *
 * Right first time moves the word up a level, a miss on its first try moves
 * it down: recorded always, but the hall gives `helpLevel` of it (item 067:
 * level 1 at base, DIFFICULTY in src/config.ts). After GRAB.helpAfter misses the clue is the slow sound-out with
 * the letters shown, still never blended.
 *
 * Both are the episode's answers, so no room or pad asks for one again (src/episode/plans.ts
 * `planInput`, `warmup`). The other seven pictures are any the hall can show: one she reads
 * later is fine (Matt, 2026-12-22, docs/rulings.md). A grab is exposure, not a read:
 * ProgressStore `grabs`, never `words` or the word bag.
 */

import { BANK, BANK_BY_WORD, THINGS } from '../../content/phonics/bank';
import { heardAs } from '../../content/phonics/letters';
import { NO_BAG_COPY, lookalikesOf } from '../../content/phonics/sentences';
import { GRAB, RECENT_GRABS } from '../config';
import type { ProgressStore } from '../state/ProgressStore';
import { coverage, distractorsFor, firstSound, isFirm, met, need } from './bank';
import { pickWeighted, shuffle, type Rand } from './random';
import { clampLevel, helpLevel, type HelpLevel } from './difficulty';
import { soundOut } from './soundOut';

export type GrabLevel = HelpLevel;

/**
 * Words the hall can ask for: the bank's short pictured words (each has a battle item), GRAB.maxUnits sound
 * units at most (item 067). Not MOM or DAD (NO_BAG_COPY, hunt 10, M45): the grab goes into her bag and is
 * fired in battle, and neither is ever a battle item.
 */
export const GRAB_WORDS: string[] = THINGS.filter((w) => w.units.length <= GRAB.maxUnits && !NO_BAG_COPY.has(w.word)).map((w) => w.word);

/** Every picture the hall can show, the asked-for word included: any pictured word (she does not read the others). */
const HALL_WORDS: string[] = THINGS.map((w) => w.word);

/**
 * The bank words `word`'s sounds hold (hunt 10, M57): the word, and every bank word heard whole
 * inside it as the word plus one sound unit, before or after (CLOCK: LOCK; BRUSH: RUSH; TENT: TEN; BELT:
 * BELL; LEG: EGG; BLOCK: LOCK). The hall shows no picture holding the word it asks for (`hallObjects`):
 * the clue's sounds fit both. A rule on sounds, not a list or letters:
 * KITE (K, long I, T, a silent E) holds no KIT, and a doubled letter is its single sound (BELL is B E L).
 */
export function grabSays(word: string): string[] {
  let says = SAYS.get(word);
  if (!says) {
    const own = heard(word);
    const less = new Set(own.length < 3 ? [] : [own.slice(1).join(' '), own.slice(0, -1).join(' ')]);
    says = [word, ...BANK.filter((b) => b.word !== word && less.has(SOUNDS[b.word]!)).map((b) => b.word)];
    SAYS.set(word, says);
  }
  return [...says];
}
/** A word's sounds as heard: C, K and CK are one sound (the bank keeps them apart as spellings). */
const heard = (w: string): string[] => (BANK_BY_WORD[w]?.sounds ?? []).filter(Boolean).map(heardAs);
/** Every bank word's sounds as heard, and each answer of `grabSays`, worked out once (item 202: the hall's draw asks for every picture's). */
const SOUNDS: Record<string, string> = Object.fromEntries(BANK.map((b) => [b.word, heard(b.word).join(' ')]));
const SAYS = new Map<string, string[]>();

/** The level her grabs of a word have reached (the ramp, recorded for the grown-ups page). */
export function recordedGrabLevel(store: ProgressStore, word: string): GrabLevel {
  return clampLevel(store.rampLevel('grab', word, GRAB.startLevel));
}

/** The level the hall gives a word now: GRAB.startLevel at base, else her recorded level up to DIFFICULTY (item 067). */
export function grabLevel(store: ProgressStore, word: string): GrabLevel {
  return helpLevel(recordedGrabLevel(store, word), GRAB.startLevel);
}

/**
 * The word to grab this episode: a short word (GRAB_WORDS), weighted toward
 * the shaky ones (she has missed, or never grabbed), times the bank's
 * coverage (src/rules/bank.ts: the vowels and first sounds she has met
 * least), never one in `avoid`, and none of her last RECENT_GRABS grabs while
 * another will do (across episodes: by when each was grabbed). Its shakiness
 * is her grabs', not her reads': a grab is exposure. Words she has hardly read
 * lead here too (`need`, item 198). Every level is in play (item 067).
 */
export function pickGrab(store: ProgressStore, avoid: Iterable<string> = [], rand: Rand = Math.random): string {
  const out = new Set(avoid);
  const pool = GRAB_WORDS.filter((w) => !out.has(w));
  const all = pool.length ? pool : GRAB_WORDS;
  const recent = new Set(
    GRAB_WORDS.filter((w) => store.stat('grabs', w).last > 0)
      .sort((a, b) => store.stat('grabs', b).last - store.stat('grabs', a).last)
      .slice(0, RECENT_GRABS),
  );
  const fresh = all.filter((w) => !recent.has(w));
  const from = fresh.length ? fresh : all;
  const m = met(store);
  const weight = (w: string) => store.shakiness('grabs', w) * coverage(store, w, m) * need(store, w);
  return pickWeighted(from, weight, 1, rand)[0]!;
}

/** Can both be asked for in one hall? Another first sound, no look-alikes, and neither the other plus a sound (`grabSays`). */
export function grabsApart(a: string, b: string): boolean {
  return firstSound(a) !== firstSound(b) && !lookalikesOf(a).includes(b) && !grabSays(a).includes(b) && !grabSays(b).includes(a);
}

/**
 * The two words to grab, in order (item 207): `pickGrab` twice, the second one that can share the hall
 * with the first (`grabsApart`: each stands there while she is asked for the other). `first`: that word first.
 */
export function pickGrabs(store: ProgressStore, avoid: Iterable<string> = [], rand: Rand = Math.random, first?: string): [string, string] {
  const out = [...avoid];
  const a = first ?? pickGrab(store, out, rand);
  return [a, pickGrab(store, [...out, a, ...GRAB_WORDS.filter((w) => !grabsApart(a, w))], rand)];
}

/**
 * The hall's pictures, left to right and back to front: the grab `words` and others up to `n`, no
 * look-alike of either (no MOP beside the MAP she is asked for). Chosen for
 * reading (`distractorsFor`): while a grab word is new no other starts with its
 * first sound; once her grabs of the first are firm, one shares its first sound or
 * rime (HAT among CAT's neighbours), so she reads past the start.
 */
export function hallObjects(store: ProgressStore, words: readonly string[], rand: Rand = Math.random, n = GRAB.objects): string[] {
  const [word, ...more] = words as [string, ...string[]];
  // Never a grab word plus a sound (hunt 11: TENT by TEN, CLOCK by LOCK: a miss there says the word she is
  // finding, and the clue's sounds fit both).
  const plus = HALL_WORDS.filter((w) => words.some((g) => w !== g && grabSays(w).includes(g)));
  const alike = more.flatMap((g) => (isFirm(store, g, 'grabs') ? [] : HALL_WORDS.filter((w) => firstSound(w) === firstSound(g))));
  const avoid = [...plus, ...words.flatMap(lookalikesOf), ...more, ...alike];
  return shuffle([...words, ...distractorsFor(store, word, HALL_WORDS, n - words.length, rand, avoid, isFirm(store, word, 'grabs'))], rand);
}

/**
 * One part of a clue: a line, and which letters of the word it lights: from
 * `index`, `span` letters (2 for a digraph's sound). `show`: the step writes
 * its letters into the board's boxes (at levels 1-2 and in the help, never at
 * level 3, where the boxes stay blank).
 */
export interface ClueStep {
  /** The line to say; `` for a silent letter (item 056), which only lights. */
  id: string;
  index: number;
  span: number;
  show: boolean;
}

/**
 * The clue at a level (amendment 1549: a phonics task, never a listening
 * one, so no step ever says the word; its `word_` line is the confirmation
 * after she has it). Sound by sound unit (SH, I, P: the bank's `units` and
 * `spelled` sounds), one at a time and never blended, so a digraph is one
 * sound lighting both its letters. Only sounds, never a letter's name (item
 * 137: the names, and item 096's bridges from them, are gone):
 *
 *   1, 2. each unit's letters appearing on the board with its sound;
 *   3. the sounds over blank boxes.
 *
 * `help` (after GRAB.helpAfter misses, any level) is the sound-out with the
 * letters on the board, which the scene gives a longer beat per sound.
 */
export function clue(word: string, level: GrabLevel, help = false): ClueStep[] {
  const out: ClueStep[] = [];
  const show = help || level <= 2;
  // By sound unit (src/rules/soundOut.ts): a long-vowel word spells its sounds out (KEY is K, then long E on EY).
  // A silent letter (KITE's E, item 056) lights in its turn and says nothing: no line id.
  for (const s of soundOut(word)) if (s.id || s.sound === '') out.push({ id: s.id, index: s.index, span: s.span, show });
  return out;
}
