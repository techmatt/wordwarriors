/**
 * The try log (item 224): every first try she makes, by day and by the game that asked, so the readout can
 * say how each game goes (`npm run progress:readout`). Kept in the store beside the per-word records, which
 * it does not change; a try from before the log has no game and is only in those. Pure.
 *
 * A day's tries at one game are one string, in order: `flag+ ship- nest+`, `+` right first time. That is
 * about 7 bytes a try, so an episode adds some 250 bytes to her save. A try in a game a grown-up picked from
 * the menu (a side trip, item 225) has a `~` before its mark: `flag~+`.
 */

/** Which game asked, in the order the readout lists them. */
export const GAME_NAMES = {
  warmup: 'Hallway warm-up',
  gift: 'Gift word',
  sentence: 'Sentences',
  attic: "The attic's sentence",
  machine: 'Word machine',
  bridge: 'Stretchy Bridge',
  shifter_read: 'Shape-Shifter, read it',
  shifter_fix: 'Shape-Shifter, fix it',
  rhyme: 'Rhyme room',
  move: 'Battle moves',
  throw: 'Battle throws',
  little_battle: 'Little words, battle',
  little_sentence: 'Little words, side room',
  little_attic: 'Little words, attic',
} as const;

export type GameTag = keyof typeof GAME_NAMES;
export const GAME_TAGS = Object.keys(GAME_NAMES) as GameTag[];

/** By local day (YYYY-MM-DD), then game: its tries in order, `word+` or `word-` (`word~+` on a side trip), a space between. */
export type TryLog = Record<string, Partial<Record<GameTag, string>>>;

export function logTry(log: TryLog, day: string, game: GameTag, id: string, right: boolean, trip = false): void {
  const games = (log[day] ??= {});
  const was = games[game];
  games[game] = `${was ? `${was} ` : ''}${id}${trip ? '~' : ''}${right ? '+' : '-'}`;
}

/** One day's tries at one game, in order. */
export function readTries(tries: string): { id: string; right: boolean; trip: boolean }[] {
  return tries.split(' ').filter(Boolean).map((t) => ({ id: t.slice(0, -1).replace(/~$/, ''), right: t.endsWith('+'), trip: t.at(-2) === '~' }));
}
