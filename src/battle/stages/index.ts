/** Each fight style's kind to its staging (item 031). */

import type { FightKind } from '../../../content/battle/fights';
import { ChaseStage } from './chase';
import { ClashStage } from './clash';
import { CookoffStage } from './cookoff';
import { FlipStage } from './flip';
import { FlockStage } from './flock';
import { FortStage } from './forts';
import { MirrorStage } from './mirror';
import { RaceStage } from './race';
import { BaseStage, type FightStage, type StageHost } from './stage';
import { StoryStage } from './story';
import { TugStage } from './tug';

export function makeStage(kind: FightKind, host: StageHost): FightStage {
  switch (kind) {
    case 'race':
      return host.fight.scenery === 'city' ? new ChaseStage(host) : new RaceStage(host);
    case 'tug':
      return host.fight.pull === 'dragons' ? new FlockStage(host) : new TugStage(host);
    case 'clash':
      return new ClashStage(host);
    case 'cookoff':
      return new CookoffStage(host);
    case 'forts':
      return new FortStage(host);
    case 'flip':
      return new FlipStage(host);
    case 'mirror':
      return new MirrorStage(host);
    case 'story':
      return new StoryStage(host);
    default:
      return new BaseStage(host);
  }
}
