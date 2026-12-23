/**
 * Words a cast's own lines say first (Elsa's ICE castle, Smaug's DRAGON mountain, Blade Matt's
 * SWORD, Jasmine's SAND) are words like any other (docs/rulings.md, *Words are used broadly*).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BANK_BY_WORD } from '../../content/phonics/bank';
import { BAG_WORDS } from '../../src/rules/bank';

// Not a stored word (hunt 13: SWORD waited for its art; item 191: such a word is stored by derivation).
const CAST_SAID = ['ice', 'castle', 'dragon', 'sword', 'shield', 'crown', 'sand'].filter((w) => !BANK_BY_WORD[w]?.stored);

// A sign's glyph keeps nothing out (item 191, Matt 2026-11-17); the bed she wakes in still keeps its glyph's
// word out of the key words (`planInput`'s `notKeys`), so no other live word may share it.
test("no live word but BED has the bed's glyph (item 178: QUILT's 🛏️ was the bed)", async () => {
  const { THINGS } = await import('../../content/phonics/bank');
  const { ART_BY_ID } = await import('../../content/art/assets');
  const bed = ART_BY_ID.prop_bed?.glyph;
  for (const w of THINGS) if (w.word !== 'bed') assert.ok(!w.glyph || w.glyph !== bed, `${w.word}'s ${w.glyph} is the bed's`);
});

test('cast-said words are live, in her word bag', () => {
  for (const w of CAST_SAID) assert.ok(BAG_WORDS.includes(w), w);
});
