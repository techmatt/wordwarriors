/**
 * The bank words a line or a printed text holds, for the content tests (`shouts`, `stored`,
 * `storyFight`): no draw reads it since item 205 (docs/rulings.md, *Words are used broadly*).
 */

import { BANK, BANK_BY_WORD } from '../../content/phonics/bank';

/** The words of a text, lower case. */
export const wordsOf = (s: string | undefined): string[] => (s ?? '').toLowerCase().split(/[^a-z]+/).filter(Boolean);

/**
 * `said` plus every bank word heard inside one of them (item 039): a plural
 * (LEGS: LEG, FOXES: FOX), an ending on a doubled last letter (PIGGY, PIGGIES,
 * BIGGEST, TOPPING, YUMMIEST), a plain ending (JUMPING), or a compound whose
 * other half is a word (CUPCAKES, PANCAKES, SUNSHINE, PIGLETS, PIGGYBACK), or
 * a compound's second half after a listed first half (DUMBBELL: BELL). Exact-word
 * matching let Smaug's "piggy bank" threat come before PIG as a key word.
 * Not any prefix: FIND, FIGHT, HATES, KITCHEN, BATTLES, CAPTAIN stay clear.
 */
export function withStems(said: Iterable<string>): string[] {
  const out = new Set(said);
  for (const w of [...out]) for (const s of stemsOf(w)) out.add(s);
  return [...out];
}

/** Every answer of `stemsOf` so far: the cast's lines say the same words at every plan (item 202). */
const STEMS = new Map<string, string[]>();

/** The bank words heard inside one said word (`withStems`). */
function stemsOf(w: string): string[] {
  let stems = STEMS.get(w);
  if (!stems) {
    const out = new Set<string>();
    for (const b of BANK) {
      if (w === b.word || !w.startsWith(b.word)) continue;
      const rest = w.slice(b.word.length);
      const last = b.word.at(-1)!;
      // -ES only after a hiss (FOXES: FOX), so HATES is not HAT's plural.
      const plural = rest === 's' || (rest === 'es' && /(s|x|z|ch|sh)$/.test(b.word));
      // An ending on a doubled last letter (PIG-GY, TOP-PING), or a plain one
      // after two consonants (JUMP-ING); a plain one after a vowel and a
      // consonant is another word's (HAT-ING is HATE's).
      const ending =
        new RegExp(`^${last}(y|ie|ies|ing|er|est|iest|ed)$`).test(rest) || (/[^aeiou]{2}$/.test(b.word) && /^(y|ies|ing|er|est|ed)$/.test(rest));
      const half = rest.replace(/s$/, '');
      // A pet form inside a compound (item 069: PIG-GY-BACK, from "Piggyback Charge").
      const pet = new RegExp(`^${last}(?:y|ie)([a-z]{3,})$`).exec(rest)?.[1]?.replace(/s$/, '');
      const compound = (rest.length >= 3 && (Boolean(BANK_BY_WORD[half]) || COMPOUND_HALVES.has(half))) || Boolean(pet && (BANK_BY_WORD[pet] || COMPOUND_HALVES.has(pet)));
      if (plural || ending || compound) out.add(b.word);
      // Item 056: a compound's other half when it is a bank word too (CUP-CAKES says CAKE).
      if (compound && BANK_BY_WORD[half]) out.add(half);
    }
    for (const h of COMPOUND_HEADS) {
      const tail = w.startsWith(h) ? w.slice(h.length).replace(/s$/, '') : '';
      if (tail && BANK_BY_WORD[tail]) out.add(tail);
    }
    stems = [...out];
    STEMS.set(w, stems);
  }
  return stems;
}

/** Second halves of compounds the game says, beyond bank words (CUP-CAKES, SUN-SHINE, PIG-LETS). */
// Item 056: DOM, so KINGDOM says KING.
// HOUSE (item 121): TREE-HOUSE, Dada Matt's workshop, says TREE.
// NOT (hunt 10): Evil Bavmorda's "You cannot stop my magic" says CAN, readable since M40. WORK and DOOR
// (hunt 10): Moriarty's CLOCKWORK gadgets and TRAPDOORS say CLOCK and TRAP.
const COMPOUND_HALVES = new Set(['cake', 'shine', 'let', 'ball', 'fish', 'man', 'box', 'dom', 'back', 'house', 'not', 'work', 'door']);

/**
 * First halves of compounds the game says whose second half is a bank word
 * (item 069): DUMB-BELL says BELL, BROOM-STICK STICK, BATH-TUB TUB. Listed,
 * not any ending: HERSELF, LISTEN and KITCHEN do not say ELF, TEN or HEN.
 */
// LOLLI (item 071, M16): a LOLLIPOP says POP. COPY (hunt 10): Moriarty's COPYCATS says CAT.
const COMPOUND_HEADS = ['bath', 'broom', 'dumb', 'kettle', 'ear', 'hand', 'hazel', 'snow', 'war', 'lolli', 'copy'];
