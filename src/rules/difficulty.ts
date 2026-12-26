/**
 * The difficulty knob (item 067; DIFFICULTY in src/config.ts). Pure: no
 * Phaser, unit-tested (tests/unit/variety.test.ts; through each ramp in the
 * grab, bridge, shifter, charge, sentences and bank tests).
 *
 * Nothing steps up by itself. Each help ramp (the warm-up's, the Stretchy
 * Bridge's, the Shape-Shifter's, the rhyme room's; Charge the Spell has none since
 * item 078) records her level as before, but the level a
 * game gives is `helpLevel`: the ramp's start at base, else her recorded level
 * up to the knob. The other success ramps (a solid frame skipping its
 * listening pass, sound-alike distractors for a firm word) ask `rampsAdvance`.
 */

import { DIFFICULTY } from '../config';

export type Difficulty = 1 | 2 | 3;

/** A help ramp's level (the warm-up's, the bridge's, the Shape-Shifter's, the rhyme room's): 1 the most help. */
export type HelpLevel = 1 | 2 | 3;

/** A stored level as a help level: 1 at most, 3 at least, anything between 2. */
export function clampLevel(l: number): HelpLevel {
  return l <= 1 ? 1 : l >= 3 ? 3 : 2;
}

/**
 * Every ramp's step from her recorded level, kept within 1..3: one up (less help)
 * when `up`, else one down from what the game gave, which is `recorded` capped by
 * the knob (item 198: at difficulty 2 a word recorded at 3 plays at 2, so 3 to 2
 * brought no help back).
 */
export function stepLevel(recorded: HelpLevel, up: boolean): HelpLevel {
  return Math.max(1, Math.min(3, up ? recorded + 1 : Math.min(recorded, current) - 1)) as HelpLevel;
}

let current: Difficulty = DIFFICULTY;

/** The level a grown-up picked for one game played by itself (item 225), or null: then every ramp gives it, whatever is recorded and whatever the knob says. */
let picked: HelpLevel | null = null;
export const pickedLevel = (): HelpLevel | null => picked;
export const pickLevel = (level: HelpLevel | null): void => void (picked = level);

/** The knob now: DIFFICULTY, or this session's `?difficulty=`. */
export function difficulty(): Difficulty {
  return current;
}

/** Set the knob for this session (`?difficulty=`, BootScene; tests). Anything but 1-3 is ignored. */
export function setDifficulty(n: number): void {
  if (n === 1 || n === 2 || n === 3) current = n;
}

/** May the success ramps advance at all (above base)? */
export function rampsAdvance(d: Difficulty = picked ?? current): boolean {
  return d > 1;
}

/**
 * The help level a game gives: `start` at base; above it her `recorded` level
 * (1..3), never past the knob. A word or sound she has never met records
 * nothing, so its recorded level is `start`.
 */
export function helpLevel(recorded: number, start: number, d: Difficulty = current): HelpLevel {
  if (picked) return picked;
  if (!rampsAdvance(d)) return clampLevel(start);
  return clampLevel(Math.min(recorded, d));
}
