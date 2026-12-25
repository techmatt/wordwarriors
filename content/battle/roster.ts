/**
 * The roster: every character, good and evil, as data.
 *
 * Each character has a good version (a hero or ally) and, but for an ally only
 * (Santa), an evil version (a villain), and each version has its own fighting style, three or more
 * abilities, taunts and an ultimate. The evil version's ultimate is what floors
 * the heroes at the end of Part 1. What beats it in Part 2 is whatever the
 * attic's counter sentence draws from her word bag ("EVIL TIAMAT RUNS FROM THE
 * BUS", item 015): any pictured CVC word, flung at the villain as a swarm of
 * its pictures. The `counter` item here is flavour for when the draw lands on
 * its own word (HAT for Evil Tiamat: the Magic Hat swallows her storm).
 * The parked Spell the Spell game has its own words: content/phonics/spelling.ts.
 *
 * What a character says, is called or carries keeps no word out of play
 * (docs/rulings.md, *Words are used broadly*). A named counter word is a whole
 * word of its item's `name` (HAT → Magic Hat).
 *
 * `house` is how the villain colours the house: the threat in the wake-up
 * line ("Bad news, Evil Elsa is coming, and <threat>!"), a tint, decals and an
 * ambient effect. Threats are fun, not scary; they may say any word.
 * Decal ids are unique across the roster (prefixed with the character id),
 * because each is its own art asset `decal_<id>`.
 *
 * Elsa, Anna and Jasmine are written as original archetypes (an ice
 * sorceress, her brave sister, a desert princess with a flying carpet), not as
 * lookalikes of anybody's films. The art prompts in content/art/prompts.ts say the same.
 *
 * Move words (an ability's `words`) are flavour (see MOVE_WORDS): a pad word one of
 * them answers to fires that ability, styled. Taunts are short, because a bubble over a moving fighter has to be
 * readable at a glance.
 */

// The roster lives in ./roster/ (item 123): the helpers, the minions, the dads'
// looks, the characters in groups, combos and arenas. Everything imports it
// from here.
export { MOVE_WORDS, abilityCallout, abilityWords } from './roster/abilities.js';
export { MINIONS } from './roster/minions.js';
export { DAD_COLOURS, DADS, OWN_COLOURS } from './roster/dads.js';
export { ROSTER, CHARACTER_BY_ID, VILLAINS, VILLAIN_BY_ID, villainName, personOf, reformedId, twinOf, canFace, PERSONS, formsOf, formId } from './roster/index.js';
export { DEFAULT_COMBO, comboFor, comboPart } from './roster/combos.js';
export { ARENAS } from './roster/arenas.js';
