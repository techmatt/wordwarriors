/**
 * What each villain sounds like round a big attack (item 206): a sound, never a spoken line
 * (interjections are SFX), made by src/audio/sfx.ts `sfxCry`. By person, so a dad's forms share
 * his; anybody not listed growls. `pitch`: 1 is a grown-up's voice, lower is bigger.
 */

import { personOf } from './roster.js';

export type CryKind = 'roar' | 'cackle' | 'growl';

export interface Cry {
  kind: CryKind;
  pitch: number;
}

const CRIES: Record<string, Cry> = {
  smaug: { kind: 'roar', pitch: 0.85 },
  tiamat: { kind: 'roar', pitch: 1 },
  jormungandr: { kind: 'roar', pitch: 0.7 },
  rilla: { kind: 'roar', pitch: 1.15 },
  bavmorda: { kind: 'cackle', pitch: 1.15 },
  moriarty: { kind: 'cackle', pitch: 0.8 },
  elsa: { kind: 'cackle', pitch: 1.3 },
  jasmine: { kind: 'cackle', pitch: 1.25 },
  meryl: { kind: 'cackle', pitch: 1.2 },
  seraphina: { kind: 'cackle', pitch: 1.6 },
  ozymandias: { kind: 'cackle', pitch: 0.95 },
  julia: { kind: 'cackle', pitch: 1.7 },
  ellie: { kind: 'cackle', pitch: 1.9 },
  kronos: { kind: 'growl', pitch: 0.7 },
  scar: { kind: 'growl', pitch: 1.1 },
  anna: { kind: 'growl', pitch: 1.4 },
};

/** Whose shout is a jolly "Ho ho ho!" and not "Ha!" (`sfxHoHo`): Santa (item 223). */
export const hoHos = (character: string): boolean => character === 'santa';

export function cryOf(character: string): Cry {
  return CRIES[personOf(character)] ?? { kind: 'growl', pitch: 1 };
}
