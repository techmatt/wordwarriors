/**
 * The Stretchy Bridge (item 054): which words a visit crosses, the pictures
 * on the far bank, and how much help each word gets. Pure: no Phaser,
 * unit-tested (tests/unit/bridge.test.ts).
 *
 * She slides over the word's letters, each stone's sound held while she is on
 * it, and walks to the picture she read. Nothing here can be won from the
 * first letter: the other pictures share the word's start and differ later
 * (MAP beside MAT and MAN, or MOP and MUG), so she has to blend the whole
 * word. Where the bank has one, a picture differs from the word only in its last
 * sound (PLUM beside PLUG, TENT beside TEN: `lastSoundPictures`, item 224), so she
 * reads to the end; every visit has a word with one. Only where the bank has no
 * picture that starts like the word do they share its rime (CAT, HAT, BAT).
 *
 * The draw is the bank's (src/rules/bank.ts `drawWords`: `wordWeight`,
 * new words first) over every short word
 * (BRIDGE.maxUnits sound units at most; item 067: no tier or level gate, so
 * every one is in play from the start). Words still in her word bag lean
 * ahead, a word the episode before had her read is drawn only when no other
 * fits (`unreadFirst`, hunt 11, M77). Most of a visit's words, BRIDGE.longer at
 * least, are the longer ones (`isLonger`: a blend or a digraph, SLED, SHIP, NEST),
 * and they come in no order of ease (item 224, Matt: the bridge had become easy).
 *
 * Each word has a help level on a ramp, like the warm-up's:
 *   1. the stones sound themselves as she slides;
 *   2. the stones are silent until a hint (her yellow) or a wrong picture;
 *   3. the stones are silent, with no hint, until a wrong picture.
 * The pictures show from the start at every level (item 207: nothing waits for Dad).
 * Right first time with no help moves it up a level; a hint or a
 * wrong picture moves it down one. The level is recorded always; the room
 * gives `bridgeLevel`, level 1 at base (item 067, DIFFICULTY in src/config.ts).
 */

import { BANK, BANK_BY_WORD, THINGS, type BankWord } from '../../content/phonics/bank';
import { SOUND_BY_UNIT, heardAs } from '../../content/phonics/letters';
import { lookalikesOf } from '../../content/phonics/sentences';
import { BRIDGE } from '../config';
import type { ProgressStore } from '../state/ProgressStore';
import { drawWords } from './bank';
import { shuffle, type Rand } from './random';
import { unreadFirst } from './recent';
import { clampLevel, helpLevel, type HelpLevel } from './difficulty';

export type BridgeLevel = HelpLevel;

export interface BridgeRound {
  word: string;
  /** Its stones: the word's sound units (SH one stone), and each one's sound (the SOUND_BY_UNIT key). */
  units: string[];
  sounds: string[];
  /** The far bank's pictures, the word's among them, in their order top to bottom. */
  pictures: string[];
}

export interface BridgePlan {
  rounds: BridgeRound[];
}

/** A word the bridge can cross: a pictured thing with a short vowel (KEY and YOYO have none). */
const bridgeable = (w: BankWord) => w.vowel !== null;

/** Every picture the bridge can show: the bank's familiar things with a short vowel (the words she crosses, CROSS_WORDS, are the short ones). */
export const BRIDGE_PICTURES: string[] = THINGS.filter(bridgeable).map((w) => w.word);

/**
 * Hunt 12, M78 (Matt's option c): a word whose `whole` sound (letters.ts, item
 * 162's "fuh") stands anywhere but directly before a vowel is not crossed while
 * that sound is played whole: its "uh" would land inside a blend or past the
 * word's end (FROG "fuh-rrr-o-g", GIFT, ELF). FAN, FOX and FISH keep Matt's
 * "fuh". Follows the flag, not a word list: a sound made `whole` (or no longer)
 * moves its words off (or back on) by itself.
 */
function wholeFits(sounds: readonly string[]): boolean {
  return sounds.every((s, i) => !SOUND_BY_UNIT[s]?.whole || SOUND_BY_UNIT[sounds[i + 1] ?? '']?.cls === 'vowel');
}

/** Every word she can cross: the short ones, BRIDGE.maxUnits sound units at most (item 067), each `whole` sound before a vowel (hunt 12, M78). */
export const CROSS_WORDS: string[] = THINGS.filter((w) => bridgeable(w) && w.units.length <= BRIDGE.maxUnits && wholeFits(w.sounds)).map((w) => w.word);

/** Is it one of the longer words, with a blend or a digraph (SLED, SHIP, NEST), not a plain three-sound one (MAP)? */
export const isLonger = (word: string): boolean => (BANK_BY_WORD[word]?.level ?? 1) > 1;

/** The help level her crossings of a word have reached (the ramp, recorded for the grown-ups page). */
export function recordedBridgeLevel(store: ProgressStore, word: string): BridgeLevel {
  return clampLevel(store.rampLevel('bridge', word, BRIDGE.startLevel));
}

/** The help level the room gives a word now: BRIDGE.startLevel at base, else her recorded level up to DIFFICULTY (item 067). */
export function bridgeLevel(store: ProgressStore, word: string): BridgeLevel {
  return helpLevel(recordedBridgeLevel(store, word), BRIDGE.startLevel);
}

/** Every bank word's sounds as heard (`heardAs`), worked out once: `sharedStart` compares every pair of words at every plan (item 202). */
const HEARD = new Map<string, string[]>(BANK.map((w) => [w.word, w.sounds.map(heardAs)]));
const heard = (word: string): string[] => HEARD.get(word) ?? [...word].map(heardAs);

/** How many sound units two words share from the start, by sound (CAT and KIT share one). */
export function sharedStart(a: string, b: string): number {
  const x = heard(a);
  const y = heard(b);
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n++;
  return n;
}

/**
 * The far bank's other pictures for `word`: `n` from `pool`, never the word,
 * a look-alike of it or anything in `avoid`. Best first: pictures sharing
 * its first two sounds (MAP: MAT, MAN, MASK), then its first sound (MOP,
 * MUG), so the first letter is never enough; only then its rime (CAT: HAT),
 * then anything.
 */
export function bridgePictures(word: string, n: number, rand: Rand = Math.random, avoid: Iterable<string> = [], pool: string[] = BRIDGE_PICTURES): string[] {
  const out = new Set([word, ...lookalikesOf(word), ...avoid]);
  // Nor the word plus a sound (TEN: TENT, BELL: BELT): every stone is in it, so a miss has no stone to show (item 069).
  const len = heard(word).length;
  const rime = BANK_BY_WORD[word]?.rime;
  const groups: string[][] = [[], [], [], []];
  for (const w of new Set(pool)) {
    if (out.has(w)) continue;
    const n = sharedStart(word, w);
    if (n >= len) continue;
    if (n >= 2) groups[0]!.push(w);
    else if (n === 1) groups[1]!.push(w);
    else if (BANK_BY_WORD[w]?.rime !== rime) groups[3]!.push(w);
    else if (rime !== undefined) groups[2]!.push(w);
  }
  const picked: string[] = [];
  for (const g of groups) {
    if (picked.length >= n) break;
    picked.push(...shuffle(g, rand).slice(0, n - picked.length));
  }
  return picked;
}

/** `bridgePictures`' first two groups with nothing avoided: the pictures sharing `word`'s first sound at least. Worked out once a word (item 202). */
const STARTS = new Map<string, string[]>();
function startsLike(word: string): string[] {
  let ws = STARTS.get(word);
  if (!ws) {
    const like = lookalikesOf(word);
    const len = heard(word).length;
    ws = BRIDGE_PICTURES.filter((w) => w !== word && !like.includes(w) && sharedStart(word, w) >= 1 && sharedStart(word, w) < len);
    STARTS.set(word, ws);
  }
  return ws;
}

/** The pictures that differ from `word` only in its last sound: another one there (PLUM: PLUG), or none (TENT: TEN). Never the word plus a sound, nor a look-alike. Worked out once a word. */
const LASTS = new Map<string, string[]>();
export function lastSoundPictures(word: string): string[] {
  let ws = LASTS.get(word);
  if (!ws) {
    const len = heard(word).length;
    ws = startsLike(word).filter((p) => sharedStart(word, p) === len - 1 && heard(p).length <= len);
    LASTS.set(word, ws);
  }
  return ws;
}

/** Where `picked` first differs from `word`, by sound unit: the word's sound there and whether it is the start, the middle or the end. */
export function whereDiffers(word: string, picked: string): { where: 'start' | 'middle' | 'end'; index: number; sound: string } {
  const w = BANK_BY_WORD[word]!;
  const i = Math.min(sharedStart(word, picked), w.sounds.length - 1);
  return { where: i === 0 ? 'start' : i === w.sounds.length - 1 ? 'end' : 'middle', index: i, sound: w.sounds[i]! };
}

export interface BridgeInput {
  /** Words she reads elsewhere this episode (the warm-up's, the gift, the right pads): never a bridge word. */
  avoid: string[];
  /** Words other rooms have planned already. */
  taken: string[];
  /** The visit's words, in place of the draw (`?bridge=mom,dad`, tests, item 155): its pictures are drawn as ever. */
  words?: string[];
  /** A word she missed that is due back (M93): crossed, where it can be. */
  due?: string;
}

/**
 * A visit's words: `n` short words (CROSS_WORDS) by the bank's weight (× 2
 * for a word still in her word bag), none of them the episode's other words,
 * BRIDGE.longer of them longer ones at least, in a drawn order; each with its
 * far-bank pictures, one word's at least with a last-sound picture.
 */
export function planBridge(store: ProgressStore, input: BridgeInput, rand: Rand = Math.random, n = BRIDGE.words): BridgePlan {
  const avoid = new Set([...input.avoid, ...input.taken]);
  // Hunt 10: only a word with a far-bank picture sharing its first sound, where the pool allows, so the first
  // sound is never enough (THUMB stood beside a thumbs-up, a dad and a pen: TH alone picked it).
  // The visit's other words stand on no bank of its own, so each is checked against those drawn before it.
  const eligible = CROSS_WORDS.filter((w) => !avoid.has(w));
  const sibling = (w: string, also: string[]) => startsLike(w).some((p) => !also.includes(p));
  const inBag = new Set(store.bag().left);
  const boost = (w: string) => (inBag.has(w) ? 2 : 1);
  const words: string[] = input.words ? [...input.words] : input.due && eligible.includes(input.due) && sibling(input.due, []) ? [input.due] : [];
  // Item 224: only the ones that pass, where any does.
  const lean = (ws: string[], ok: (w: string) => boolean) => (ws.some(ok) ? ws.filter(ok) : ws);
  /** Has one of a visit's words a last-sound picture that is not another of them? */
  const toTheEnd = (visit: string[]) => visit.some((x) => lastSoundPictures(x).some((p) => !visit.includes(p)));
  for (let k = words.length; k < n; k++) {
    const open = eligible.filter((w) => !words.includes(w));
    const fits = open.filter((w) => sibling(w, words) && words.every((x) => sibling(x, [...words, w])));
    // The longer words first, until the visit has its share; its last word sees that one can be read to the end.
    const longer = words.filter(isLonger).length < BRIDGE.longer ? lean(fits.length ? fits : open, isLonger) : fits.length ? fits : open;
    const far = k === n - 1 ? lean(longer, (w) => toTheEnd([...words, w])) : longer;
    // Hunt 11, M77: not a word the episode before had her read, where the pool allows.
    const pool = unreadFirst(store, far);
    if (!pool.length) break;
    words.push(drawWords(store, pool, 1, rand, boost)[0]!);
  }
  // No easy word first: in any order, but a visit told its words keeps theirs.
  const ordered = input.words ? words : shuffle(words, rand);
  // Hunt 10: nor a wrong picture an earlier crossing showed (SIX stood on all three of one visit), unless that
  // leaves none sharing the word's first sound.
  const shown: string[] = [];
  return {
    rounds: ordered.map((word) => {
      const b = BANK_BY_WORD[word]!;
      // The other pictures keep clear of this visit's other words. First one that differs only in the last sound
      // (one an earlier crossing showed, if that is all there is), then the rest.
      const lasts = lastSoundPictures(word).filter((p) => !ordered.includes(p));
      const last = shuffle(lean(lasts, (p) => !shown.includes(p)), rand).slice(0, 1);
      const rest = (clear: string[]) => [...last, ...bridgePictures(word, BRIDGE.pictures - 1 - last.length, rand, [...clear, ...last])];
      let others = rest([...ordered, ...shown]);
      if (!others.some((p) => sharedStart(word, p) >= 1)) {
        const again = rest(ordered);
        if (again.some((p) => sharedStart(word, p) >= 1)) others = again;
      }
      shown.push(...others);
      return { word, units: [...b.units], sounds: [...b.sounds], pictures: shuffle([word, ...others], rand) };
    }),
  };
}

/** Every word a visit reads, in order: its battle items. */
export const bridgeWords = (p: BridgePlan): string[] => p.rounds.map((r) => r.word);

/** How shaky the words she can cross are, on average: the room's lean in the minigame pool. */
export function bridgeShakiness(store: ProgressStore): number {
  return CROSS_WORDS.reduce((s, w) => s + store.shakiness('words', w), 0) / Math.max(1, CROSS_WORDS.length);
}
