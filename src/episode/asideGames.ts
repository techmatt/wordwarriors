/**
 * What the escape menu's *Pick a game* offers (item 225): every learning game, then every fight style, each with its
 * picture, its short name and the levels it has. A new minigame or fight style in the pool gets its card by itself.
 *
 * A level is a help ramp's (src/rules/difficulty.ts): 1 the most help. A game with nothing that changes has one; the
 * rhyme room plays its 2 and 3 alike, so it shows two. The attic's sentence and a battle's words get harder by their wrong answers.
 */

import { FIGHTS } from '../../content/battle/fights';
import type { HelpLevel } from '../rules/difficulty';
import { MINIGAMES, type MinigameKind } from '../rules/minigames';
import type { Slot } from './state';

/** `warmup`, `attic`, a minigame's kind, or `fight:<style>`. */
export type AsideId = 'warmup' | 'attic' | MinigameKind | `fight:${string}`;

export interface AsideGame {
  id: AsideId;
  glyph: string;
  name: string;
  levels: readonly HelpLevel[];
  /** The side room it is played in, and what is played there; none for the warm-up and the battles, steps of their own. */
  room?: { kind: MinigameKind; slot: Slot };
}

const ALL: readonly HelpLevel[] = [1, 2, 3];

const ROOMS: Readonly<Record<MinigameKind, { name: string; levels: readonly HelpLevel[] }>> = {
  sentence: { name: 'Sentences', levels: ALL },
  machine: { name: 'Word machine', levels: [1] },
  charge: { name: 'Charge the Spell', levels: [1] },
  bridge: { name: 'Stretchy Bridge', levels: ALL },
  shifter: { name: 'Shape-Shifter', levels: ALL },
  rhyme: { name: 'Rhyme room', levels: [1, 2] },
};

const glyphOf = new Map(MINIGAMES.map((g) => [g.kind, g.glyph]));

export const ASIDE_GAMES: readonly AsideGame[] = [
  { id: 'warmup', glyph: '🎒', name: 'Warm-up', levels: ALL },
  ...[...glyphOf].map(([kind, glyph]): AsideGame => ({ id: kind, glyph, ...ROOMS[kind], room: { kind, slot: 'a' } })),
  { id: 'attic', glyph: '🕸️', name: 'Attic sentence', levels: ALL, room: { kind: 'sentence', slot: 'counter' } },
  ...FIGHTS.map((f): AsideGame => ({ id: `fight:${f.id}`, ...f.card, levels: ALL })),
];

export const asideGame = (id: AsideId): AsideGame => ASIDE_GAMES.find((g) => g.id === id)!;
