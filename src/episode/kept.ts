/**
 * The episode put away and brought back as it stood: a copy of its state, of what the draws remember of it and of the
 * taunts said. For minigame debug mode's sandbox (./debug.ts), one game played by itself (./sideTrip.ts) and the episode kept in
 * her save meanwhile (./keep.ts). Plain data, so it can be saved. No Phaser.
 */

import { drawsMemory, restoreDraws, type DrawsMemory } from './draws';
import { tauntsSaid } from './lineVariants';
import { episode, type EpisodeState } from './state';

export interface KeptState {
  episode: EpisodeState;
  draws: DrawsMemory;
  taunts: [id: string, said: string[]][];
}

export const keepState = (): KeptState => structuredClone({ episode, draws: drawsMemory(), taunts: [...tauntsSaid] });

/** The episode is `was` again; what it did not have yet is gone. */
export function putBack(was: KeptState): void {
  const { episode: saved, draws, taunts } = structuredClone(was);
  const ep = episode as unknown as Record<string, unknown>;
  for (const k of Object.keys(ep)) if (!(k in saved)) delete ep[k];
  Object.assign(ep, saved);
  restoreDraws(draws);
  tauntsSaid.clear();
  for (const [id, said] of taunts) tauntsSaid.set(id, said);
}
