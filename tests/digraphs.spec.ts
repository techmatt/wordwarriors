/**
 * Item 085: a multi-letter sound unit is said once, as its one sound. The
 * entry hall's level-1 clue (a new player's, the default) named every letter
 * before each unit's sound, so KING came out "...en, gee, ng": the NG's
 * letters, then the NG. Now each unit is only sounded, never
 * named (item 137): "kuh, ih, ng". The rule over
 * every bank word is tests/unit/soundOut.test.ts; this plays it in the hall
 * (`?grab=` picks its word) from the voice log.
 */

import { test, expect } from '@playwright/test';
import { BANK_BY_WORD } from '../content/phonics/bank';
import { boot, collectErrors, entryClue, expectNoErrors } from './harness';
import { wordLine } from '../content/voice/ids';

// KING ends in NG; SHELL starts with SH and ends in a doubled LL (L's one sound).
// The sounds alone, never a letter's name (item 137).
const WORDS: Record<string, string[]> = {
  king: ['letter_k_sound', 'letter_i_sound', 'letter_ng_sound'],
  shell: ['letter_sh_sound', 'letter_e_sound', 'letter_l_sound'],
};

for (const [word, said] of Object.entries(WORDS)) {
  test(`entry hall clue: ${word.toUpperCase()}'s ${BANK_BY_WORD[word]!.units.filter((u) => u.length > 1).join(' and ').toUpperCase()} said once, as one sound, never as its letters`, async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page, `?scene=grab&nojourney=1&grab=${word}`);
    const s = await entryClue(page);
    expect(s.room!.grab!.word).toBe(word);
    expect(s.room!.grab!.level).toBe(1);
    const letters = s.voice.history.filter((id) => id.startsWith('letter_'));
    expect(letters).toEqual(said);
    expect(s.voice.history).not.toContain(wordLine(word));
    expectNoErrors(errors);
  });
}
