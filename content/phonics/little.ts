/**
 * The little words (item 206, Matt 2026-12-23): the words that fill a page (WAS, THEY, SAID).
 * They have no picture and most cannot be sounded out, so she learns them by sight: she hears
 * one and finds it written, in the battle's word choice and in a sentence with a gap
 * (src/rules/little.ts has the draws). Never bank words: no room, bag or recap knows them,
 * and her tries are kept apart (`little` in ProgressStore).
 *
 * `like`: words written much like it, wrong answers only, for when she is steadier. One may be
 * another little word (THE for THEY) or not one at all (THEN). Never a bank word: she meets
 * those with their pictures (tests/unit/little.test.ts).
 */

export interface LittleWord {
  word: string;
  like: readonly string[];
}

const little = (word: string, ...like: string[]): LittleWord => ({ word, like });

export const LITTLE: readonly LittleWord[] = [
  little('the', 'they', 'then', 'she'),
  little('of', 'off', 'for'),
  little('is', 'it', 'his', 'this'),
  // Never OUR: said fast it is ARE, two right answers for "Find ARE!" (Matt, item 212).
  little('are', 'and', 'ate'),
  little('was', 'saw', 'has'),
  little('said', 'and', 'say'),
  little('they', 'then', 'the'),
  little('you', 'your', 'yes'),
  little('have', 'has', 'had'),
  little('what', 'that', 'was'),
  little('with', 'will', 'went'),
  little('this', 'that', 'his'),
  little('here', 'her', 'there'),
  little('come', 'came', 'some'),
  little('my', 'me', 'by'),
  little('she', 'he', 'see', 'the'),
];

/** The words she is asked for. */
export const LITTLE_WORDS: readonly string[] = LITTLE.map((l) => l.word);

export const LITTLE_BY_WORD: Readonly<Record<string, LittleWord>> = Object.fromEntries(LITTLE.map((l) => [l.word, l]));

/** Every word that can stand as an answer, right or wrong: each needs its "that was X!" line. */
export const LITTLE_SHOWN: readonly string[] = [...new Set(LITTLE.flatMap((l) => [l.word, ...l.like]))];
