/**
 * The battle's run of fetched things: a room's words fly out of the bag as one volley (item 207; the entry
 * hall's two are a room's), so her next PICK A MOVE! comes soon; a word from no room is its own beat.
 * Each volley opens with a choice (item 209, `planThrows`): her partner asks for one of its things, and she
 * picks its written word. Pure: no Phaser, unit-tested (tests/unit/volleys.test.ts).
 */

import { NO_BAG_COPY } from '../../content/phonics/sentences';
import type { ProgressStore } from '../state/ProgressStore';
import { BAG_WORDS, distractorsFor, drawWords, firstSound, isFirm } from './bank';
import { GRAB_WORDS } from './grab';
import { shuffle, type Rand } from './random';

/** One volley's choice: the words on the pads, left to right, and the one her partner asks for. */
export interface ThrowAsk {
  words: string[];
  right: string;
}

/**
 * `fetched` (in order) as the battle's beats: each a list of words fired
 * together. `rooms`: each room's fetched words.
 */
export function fetchBeats(fetched: readonly string[], rooms: readonly (readonly string[])[]): string[][] {
  const out: string[][] = [];
  for (const w of fetched) {
    const got = fetched.filter((x) => rooms.find((r) => r.includes(w))?.includes(x));
    if (!got.length) out.push([w]);
    else if (w === got[0]) out.push(got);
  }
  return out;
}

/**
 * A battle part's throw choices, one a volley (`beats`). The word asked for is one of the volley's own, by the
 * bank's weighting, not one asked for already (`asked`: the other part's) while it has another. The one or two
 * wrong pads are other things still in her bag: this volley's, the later ones' and `charged` (Charge's words, which
 * go after the volleys in the part their runes fire). Short of those, words she has read before, then the hall's short ones:
 * short too when what is left starts as a word she is not firm on does (NET beside NEST, hunt 15; Matt, item 211).
 */
export function planThrows(store: ProgressStore, beats: readonly (readonly string[])[], asked: readonly string[], rand: Rand = Math.random, charged: readonly string[] = []): ThrowAsk[] {
  const all = beats.flat();
  const others = (words: string[]) => words.filter((w) => !NO_BAG_COPY.has(w) && !all.includes(w));
  const known = others(BAG_WORDS.filter((w) => store.stat('words', w).seen > 0));
  return beats.map((beat, i) => {
    const fresh = beat.filter((w) => !asked.includes(w));
    const right = drawWords(store, fresh.length ? fresh : [...beat], 1, rand)[0]!;
    const n = rand() < 0.5 ? 1 : 2;
    const firm = isFirm(store, right);
    const wrong: string[] = [];
    for (const pool of [[...beats.slice(i).flat(), ...charged], known, others(GRAB_WORDS)]) {
      if (wrong.length < n) wrong.push(...distractorsFor(store, right, firm ? pool : pool.filter((w) => firstSound(w) !== firstSound(right)), n - wrong.length, rand, wrong));
    }
    return { words: shuffle([right, ...wrong], rand), right };
  });
}
