/**
 * The villains whose whole episode tests/villains.spec.ts plays, each with the ally beside her where
 * the ally is one to check too (item 202: good Smaug, Jormungandr, Kronos and Bavmorda had whole
 * episodes of their own); with none the ally is the seed's draw. tests/fights.spec.ts skips these
 * villains' own fights: both their parts are played here.
 */
export const EPISODE_VILLAINS: readonly (readonly [villain: string, ally?: string])[] = [
  ['elsa', 'smaug'],
  ['ozymandias', 'jormungandr'],
  ['moriarty', 'kronos'],
  // Item 195: with the clock tower, his sand and his sorry.
  ['kronos', 'bavmorda'],
  // Item 199: five allies' evil sides, each in a fight of their own.
  ['seraphina'],
  ['scar'],
  ['meryl'],
  ['jasmine'],
  ['anna'],
  // Item 208: the car chase, with good Tiamat, the biggest ally, through a whole episode.
  ['rilla', 'tiamat'],
  // Item 219: the mirror match, all four costumes in each part.
  ['julia', 'ellie'],
];
