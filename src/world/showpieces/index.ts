/** Every showpiece a magic bedroom can have (item 215), by its kind in content/house/bedrooms.ts. */

import type { ShowKind } from '../../../content/house/bedrooms';
import { Carpet } from './carpet';
import { Cauldron } from './cauldron';
import { Clock } from './clock';
import { Egg } from './egg';
import { Jetpack } from './jetpack';
import { Robot } from './robot';
import type { ShowRoom, Showpiece } from './show';
import { SnowGlobe } from './snowGlobe';
import { Vine } from './vine';

export const SHOWPIECES: Record<ShowKind, new (r: ShowRoom) => Showpiece> = {
  snow_globe: SnowGlobe,
  cauldron: Cauldron,
  robot: Robot,
  egg: Egg,
  jetpack: Jetpack,
  vine: Vine,
  carpet: Carpet,
  clock: Clock,
};
