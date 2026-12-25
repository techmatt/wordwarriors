/**
 * The word machine's rounds (item 026): which families and words a visit
 * builds, and which letter tiles lie on the floor. Pure: no Phaser,
 * unit-tested.
 *
 * A visit is `WORD_MACHINE.rounds` rounds: up to `perFamily` words of one
 * family (CAT, then HAT, then BAT: the rime stays, the first sound changes),
 * then a switch to a second family for the rest. One or two of its words
 * start with a blend or a digraph (`WORD_MACHINE.clusters`, item 224), each after its
 * family's plain ones; FLAME, a family of one, is only ever the visit's last. The family is weighted
 * toward shaky rimes (ProgressStore `rimes`) and the word in it she most needs
 * (`need`, item 198: a new word leads its family's turn), each word by the one word
 * weighting (`wordWeight`, src/rules/bank.ts: shakiness × coverage ×
 * recency × need) times how shaky its first sound is (`onsets`). Only words of
 * WORD_MACHINE.maxUnits sounds or fewer (item 067: a decoding game).
 *
 * The words come out of her word bag (item 015) like any key word: a word
 * still in the bag or missed lately (`inReach`), never one in `avoid` (the gift
 * word, the right pads, the warm-up's word, the villain's named counter word). It is planned before
 * the other rooms, which keep clear of its words. When no family has two words left in the bag, the machine uses
 * every eligible word instead (the bag, shared with the sentence rooms, refills
 * only when it is empty). A word the episode before had her read waits while a
 * family of two is left without it (`unreadFirst`, hunt 11, M77). Building a word right first time spends it
 * (`takeFromBag`), a miss puts it back.
 *
 * Modes. Only `make` (make the picture) is played today: a picture and a
 * fixed rime, onset tiles on the floor, wrong tiles make silly words. Each
 * tile already says what it makes and whether that is a real word, which is
 * what the later modes need: `flip` (a built word, change its first sound to
 * reach the next picture) and `real_or_silly` (is ZAT a word?). A new mode is
 * a new `MachineMode`, a plan for it here, and its handler in the scene.
 */

import { BANK_BY_WORD } from '../../content/phonics/bank';
import { FAMILIES, FAMILY_BY_RIME, isCluster, partsOf, sillyWord, type Family } from '../../content/phonics/families';
import { WORD_MACHINE } from '../config';
import type { ProgressStore } from '../state/ProgressStore';
import { BAG_WORDS, LEGACY_BAG_WORDS, inReach, met, need, recentWords, refill, wordWeight as bankWeight } from './bank';
import { pickWeighted, shuffle, type Rand } from './random';
import { unreadFirst } from './recent';

export type MachineMode = 'make' | 'flip' | 'real_or_silly';

export interface MachineTile {
  /** Lower case: one letter, or a blend or digraph (`fl`, `sh`), which is one tile. */
  letter: string;
  /** The word this tile makes with the rime, lower case: `bat` or the silly `zat`. */
  makes: string;
  /** A real (pictured) word, or a silly one. Mode 1 lays only the right tile and silly ones. */
  real: boolean;
}

export interface MachineRound {
  rime: string;
  /** The word to build: the picture shown. */
  word: string;
  onset: string;
  /** Left to right on the floor; exactly one makes `word`. */
  tiles: MachineTile[];
}

export interface MachinePlan {
  mode: MachineMode;
  rounds: MachineRound[];
}

export interface MachineInput {
  /** Words she reads elsewhere this episode (never built). */
  avoid: Set<string> | string[];
}

export interface MachineRules {
  rounds: number;
  perFamily: number;
  tiles: number;
  /** The longest word it builds, in sounds (item 067); absent: no limit. */
  maxUnits?: number;
  /** The fewest and most words of a visit that start with a blend or digraph (item 224). */
  clusters: [number, number];
}

const starts = (w: string): boolean => isCluster(partsOf(w).onset);
/** A word's sounds, FLAME's silent E none of them. */
const soundsIn = (w: string): number => BANK_BY_WORD[w]!.sounds.filter(Boolean).length;

/** The words of `fam` in `pool`. */
function inFamily(fam: Family, pool: string[]): string[] {
  return fam.words.filter((w) => pool.includes(w));
}

/** The tiles for building `word`: its own onset and silly ones, shuffled; all single letters, or all blends and digraphs. */
function tilesFor(word: string, n: number, rand: Rand): MachineTile[] {
  const { onset, rime } = partsOf(word);
  const fam = FAMILY_BY_RIME[rime]!;
  const silly = pickWeighted(fam.silly.map((s) => s.letter).filter((l) => isCluster(l) === isCluster(onset)), () => 1, Math.max(1, n - 1), rand);
  const tiles: MachineTile[] = [
    { letter: onset, makes: word, real: true },
    ...silly.map((l) => ({ letter: l, makes: sillyWord(l, fam.rime), real: false })),
  ];
  return shuffle(tiles, rand);
}

/**
 * One visit's rounds. Every word it builds is in the returned plan, in order;
 * the caller keeps them out of the episode's other rooms.
 */
export function planMachine(store: ProgressStore, input: MachineInput, rand: Rand = Math.random, rules: MachineRules = WORD_MACHINE): MachinePlan {
  const avoid = new Set(input.avoid);
  // Short words only (item 067: WORD_MACHINE.maxUnits sounds, a decoding game).
  const eligible = BAG_WORDS.filter((w) => FAMILIES.some((f) => f.words.includes(w)) && soundsIn(w) <= (rules.maxUnits ?? Infinity) && !avoid.has(w));
  const usable = (pool: string[]) => FAMILIES.filter((f) => inFamily(f, pool).length >= 2);

  // The bag is shared with the sentence rooms: it refills only once it is
  // empty (as `drawKey` refills only when nothing it can use is left). While
  // other words are still in it and no family has two left, the machine takes
  // eligible words from outside the bag, without spending the round. Words new
  // to the game join a round under way (`topUpBag`).
  store.topUpBag(BAG_WORDS, LEGACY_BAG_WORDS);
  let pool = inReach(store, 'keys', eligible);
  if (!usable(pool).length && !store.bag().left.length) {
    refill(store, BAG_WORDS);
    pool = store.bag().left.filter((w) => eligible.includes(w));
  }
  if (!usable(pool).length) pool = [...eligible];
  // Hunt 11, M77: not a word the episode before had her read, where a family of two is left without them.
  pool = unreadFirst(store, pool, (fresh) => usable(fresh).length > 0);

  const m = met(store);
  const recent = recentWords(store);
  const wordWeight = (w: string) => bankWeight(store, w, m, recent) * store.shakiness('onsets', partsOf(w).onset);
  const rimeWeight = (from: string[]) => (r: string) => store.shakiness('rimes', r) * Math.max(...inFamily(FAMILY_BY_RIME[r]!, from).map((w) => need(store, w)));
  const [least, most] = rules.clusters;
  const clusters = (ws: string[]) => ws.filter(starts).length;
  const words: string[] = [];
  /** `n` words of a family by weight, the visit's blend and digraph words `most` at most, those after the family's plain ones. */
  const take = (ws: string[], n: number) => {
    const got: string[] = [];
    while (got.length < n) {
      const full = clusters([...words, ...got]) >= most;
      const open = ws.filter((w) => !got.includes(w) && !(full && starts(w)));
      if (!open.length) break;
      got.push(pickWeighted(open, wordWeight, 1, rand)[0]!);
    }
    words.push(...got.filter((w) => !starts(w)), ...got.filter(starts));
  };

  const first = usable(pool);
  if (first.length) {
    const rime = pickWeighted(first.map((f) => f.rime), rimeWeight(pool), 1, rand)[0]!;
    take(inFamily(FAMILY_BY_RIME[rime]!, pool), Math.min(rules.perFamily, rules.rounds));
    // Then a new family for the rest of the visit, from the bag if it can.
    const left = rules.rounds - words.length;
    if (left > 0) {
      const short = Math.max(0, least - clusters(words));
      const room = most - clusters(words);
      // The words a family can still give: no more blends than the visit has room for, and one of its own (FLAME) only as the last.
      const gives = (f: Family, p: string[]) => {
        const ws = inFamily(f, p);
        const c = clusters(ws);
        return { n: ws.length - Math.max(0, c - room), clusters: Math.min(c, room) };
      };
      const others = (p: string[], ok: (g: { n: number; clusters: number }) => boolean) =>
        FAMILIES.filter((f) => f.rime !== rime && (!f.lone || left === 1) && ok(gives(f, p)));
      const rest = eligible.filter((w) => !words.includes(w));
      // Best first: enough words for the rest of the visit and the blend it still needs; enough words; any. The bag before the rest.
      const wants: ((g: { n: number; clusters: number }) => boolean)[] = [(g) => g.n >= left && g.clusters >= short, (g) => g.n >= left, (g) => g.n > 0];
      for (const ok of wants) {
        const from = others(pool, ok).length ? pool : unreadFirst(store, rest, (fresh) => others(fresh, ok).length > 0);
        const next = others(from, ok);
        if (!next.length) continue;
        const choice = FAMILY_BY_RIME[pickWeighted(next.map((f) => f.rime), rimeWeight(from), 1, rand)[0]!]!;
        const ws = inFamily(choice, from);
        // The blend it still needs, then the rest around it.
        const sure = short && ws.some(starts) ? pickWeighted(ws.filter(starts), wordWeight, Math.min(short, left), rand) : [];
        const at = words.length;
        words.push(...sure);
        take(ws.filter((w) => !sure.includes(w)), left - sure.length);
        const mine = words.splice(at);
        words.push(...mine.filter((w) => !starts(w)), ...mine.filter(starts));
        break;
      }
    }
  }

  return { mode: 'make', rounds: words.map((word) => ({ ...partsOf(word), word, tiles: tilesFor(word, rules.tiles, rand) })) };
}

/** A visit's words, in order: what she builds, fetches and reads there. */
export function machineWords(plan: MachinePlan): string[] {
  return plan.rounds.map((r) => r.word);
}
