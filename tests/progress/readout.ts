/**
 * Her progress as chart data (item 205): five JSON files, each `{ "rows": [...] }`, from her save and
 * its dated backups (docs/storage.md).
 *
 *   npm run progress:readout [-- --from=<save folder> --out=<folder>]
 *
 * - `words.json`: `word`, `letters` (how many), `reads`, `tries` (her last six first tries, oldest first, 1
 *   right and 0 missed), `last` (date read, or null); then every live word she has not met, with 0 reads.
 * - `days.json`: a row per play day: `date`, `met` (words met so far), `right` and `missed` (first tries at
 *   reading a word that day), `episodes`, `new_words` and `missed_words` (the words, space between).
 * - `little.json`: the little words (item 206), as `words.json`: no bank words, so in neither table above.
 * - `games.json`: `game`, `right`, `tried`, `percent` of first tries since the first backup, by kind of record.
 * - `tries.json` (item 224): the same four by the game that asked and by `date`, a row each game played that
 *   day, from the store's own log (src/state/tries.ts): every try, none unjudged, but only since item 224;
 *   `side_trip`: how many of them came in a game picked by itself from the escape menu (item 225).
 *
 * Reads the save folder and writes only to `readout` beside it. A read is right only by `recent`: a stat's
 * `right` and `wrong` count every press. A dated save is the file as that day found it, so the play between
 * two neighbours is the later one's last day, by its own stamp. `recent` keeps six tries: an item answered
 * more than six times in a day leaves the rest unjudged, which is said. After her progress was erased (the
 * grown-ups page) the tables start again from the erase (`sinceErase`). The totals are checked against her
 * save; a mismatch writes nothing and exits 1.
 *
 * Under tests/ rather than tools/ because it reads the game's own modules, which tools/' NodeNext build
 * cannot import.
 */

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

import { LIVE } from '../../content/phonics/bank';
import { LITTLE_WORDS } from '../../content/phonics/little';
import { STORE_VERSION, type ItemKind, type ProgressData, type Stat } from '../../src/state/ProgressStore';
import { day } from '../../src/state/saveFile';
import { SAVE_FILE, saveDir } from '../../src/state/saveFileServer';
import { GAME_NAMES, GAME_TAGS, readTries, type GameTag, type TryLog } from '../../src/state/tries';
import { isMain } from '../../tools/shared';

/** The parts of a save the readout uses. */
export type Save = Pick<ProgressData, 'episodes' | 'words'> & Partial<Record<ItemKind, Record<string, Stat>>> & { savedAt?: number; tries?: TryLog };

interface WordRow {
  word: string;
  letters: number;
  reads: number;
  tries: string;
  last: string | null;
}
interface DayRow {
  date: string;
  met: number;
  right: number;
  missed: number;
  episodes: number;
  new_words: string;
  missed_words: string;
}
interface GameRow {
  game: string;
  right: number;
  tried: number;
  percent: number | null;
}

interface TryRow extends GameRow {
  date: string;
  side_trip: number;
}

/** What each kind of record is, as the page names it. */
const GAMES: [ItemKind, string][] = [
  ['words', 'Reading a word'],
  ['little', 'Little words'],
  ['frames', 'Sentences'],
  ['rimes', 'Rhymes and word building'],
  ['spelling', 'Shape-Shifter fix-its'],
  ['grabs', 'Hallway warm-up'],
];

/** The first tries at one item between two saves: right, missed, and how many `recent` no longer holds. */
function between(was: Stat | undefined, now: Stat): { right: number; missed: number; unjudged: number } {
  const n = now.seen - (was?.seen ?? 0);
  const tries = n ? now.recent.slice(-n) : [];
  const right = tries.filter(Boolean).length;
  return { right, missed: tries.length - right, unjudged: n - tries.length };
}

/** Whether `b`, saved after `a`, lost some of its answers or episodes: she was erased in between. */
const erased = (a: Save, b: Save): boolean => b.episodes < a.episodes || GAMES.some(([kind]) => Object.entries(a[kind] ?? {}).some(([id, s]) => (b[kind]?.[id]?.seen ?? 0) < s.seen));

/** The saves since her progress was last erased, an empty one first; all of them when it never was. */
export function sinceErase(saves: readonly Save[]): readonly Save[] {
  for (let i = saves.length - 1; i > 0; i--) if (erased(saves[i - 1]!, saves[i]!)) return [{ episodes: 0, words: {} }, ...saves.slice(i)];
  return saves;
}

const percent = (right: number, tried: number): number | null => (tried ? Math.round((100 * right) / tried) : null);

/** Her first tries by day and game (the store's log), oldest day first. */
export function tryRows(log: TryLog = {}): TryRow[] {
  return Object.keys(log).sort().flatMap((date) => GAME_TAGS.filter((g) => log[date]![g]).map((g) => {
    const tries = readTries(log[date]![g]!);
    const right = tries.filter((t) => t.right).length;
    return { date, game: GAME_NAMES[g], right, tried: tries.length, percent: percent(right, tries.length), side_trip: tries.filter((t) => t.trip).length };
  }));
}

/** The record a game's tries are also counted in. */
const kindOf = (g: GameTag): ItemKind => (g === 'warmup' ? 'grabs' : g === 'shifter_fix' ? 'spelling' : g.startsWith('little_') ? 'little' : 'words');

/** The items the log has more tries of than her record has: none, unless one of the two is wrong. */
function overLogged(now: Save): string[] {
  const n = new Map<string, number>();
  for (const day of Object.values(now.tries ?? {})) for (const g of GAME_TAGS) for (const { id } of readTries(day[g] ?? '')) n.set(`${kindOf(g)} ${id}`, (n.get(`${kindOf(g)} ${id}`) ?? 0) + 1);
  return [...n].filter(([k, c]) => {
    const [kind, id] = k.split(' ') as [ItemKind, string];
    return c > (now[kind]?.[id]?.seen ?? 0);
  }).map(([k]) => k);
}

const sum = (ns: number[]): number => ns.reduce((a, b) => a + b, 0);
const reads = (s: Save): number => sum(Object.values(s.words).map((w) => w.seen));
const metIn = (s: Save): string[] => Object.keys(s.words).filter((w) => s.words[w]!.seen > 0);

/** A row per word: the met ones, most read first, then the rest of `live`. */
function wordRows(stats: Record<string, Stat>, live: readonly string[]): WordRow[] {
  const met = Object.keys(stats).filter((w) => stats[w]!.seen > 0).sort((a, b) => stats[b]!.seen - stats[a]!.seen || a.localeCompare(b));
  return [...met, ...live.filter((w) => !met.includes(w)).sort()].map((word) => {
    const s = stats[word];
    return { word, letters: word.length, reads: s?.seen ?? 0, tries: (s?.recent ?? []).map((r) => (r ? '1' : '0')).join(''), last: s?.last ? day(s.last) : null };
  });
}

/** The five tables from her saves, oldest first, the last her save as it stands. `live`: every word in play. */
export function readout(saves: readonly Save[], live: readonly string[]): { words: WordRow[]; little: WordRow[]; days: DayRow[]; games: GameRow[]; tries: TryRow[]; unjudged: string[] } {
  const now = saves.at(-1)!;
  const unjudged: string[] = [];
  const words = wordRows(now.words, live);
  const little = wordRows(now.little ?? {}, LITTLE_WORDS);

  const days: DayRow[] = [];
  const totals = new Map(GAMES.map(([kind]) => [kind, { right: 0, tried: 0 }]));
  for (let i = 1; i < saves.length; i++) {
    const [a, b] = [saves[i - 1]!, saves[i]!];
    if (!b.savedAt) throw new Error('a save after the first backup has no stamp');
    const date = day(b.savedAt);
    const row: DayRow = { date, met: metIn(b).length, right: 0, missed: 0, episodes: b.episodes - a.episodes, new_words: '', missed_words: '' };
    const missed: string[] = [];
    let answers = 0;
    for (const [kind] of GAMES) {
      for (const [id, s] of Object.entries(b[kind] ?? {})) {
        const d = between(a[kind]?.[id], s);
        const t = totals.get(kind)!;
        t.right += d.right;
        t.tried += d.right + d.missed;
        answers += d.right + d.missed + d.unjudged;
        if (d.unjudged) unjudged.push(`${date} ${kind} ${id}: ${d.unjudged}`);
        if (kind !== 'words') continue;
        row.right += d.right;
        row.missed += d.missed;
        if (d.missed) missed.push(id);
      }
    }
    // A save with no play in it (a page opened and closed) is no play day.
    if (!answers && !row.episodes) continue;
    const before = new Set(metIn(a));
    row.new_words = metIn(b).filter((w) => !before.has(w)).sort().join(' ');
    row.missed_words = missed.sort().join(' ');
    // Two saves of one day (a page left open past midnight, a restored save) are one row.
    const last = days.at(-1);
    if (last?.date === date) {
      const both = (x: string, y: string) => [...new Set(`${x} ${y}`.split(' ').filter(Boolean))].sort().join(' ');
      days[days.length - 1] = { date, met: row.met, right: last.right + row.right, missed: last.missed + row.missed, episodes: last.episodes + row.episodes, new_words: both(last.new_words, row.new_words), missed_words: both(last.missed_words, row.missed_words) };
    } else days.push(row);
  }

  const games = GAMES.map(([kind, game]): GameRow => {
    const t = totals.get(kind)!;
    return { game, right: t.right, tried: t.tried, percent: percent(t.right, t.tried) };
  });
  return { words, little, days, games, tries: tryRows(now.tries), unjudged };
}

/** What in the tables does not add up to her save: empty when all of it does. */
export function mismatches(saves: readonly Save[], r: ReturnType<typeof readout>): string[] {
  const [first, now] = [saves[0]!, saves.at(-1)!];
  const lost = sum(r.unjudged.filter((u) => u.split(' ')[1] === 'words').map((u) => Number(u.split(': ')[1])));
  const checks: [string, number, number][] = [
    ['reads in words', sum(r.words.map((w) => w.reads)), reads(now)],
    ['words met', r.words.filter((w) => w.reads > 0).length, metIn(now).length],
    ['first tries in days', sum(r.days.map((d) => d.right + d.missed)) + lost, reads(now) - reads(first)],
    ['episodes in days', sum(r.days.map((d) => d.episodes)), now.episodes - first.episodes],
    ['new words in days', sum(r.days.map((d) => d.new_words.split(' ').filter(Boolean).length)), metIn(now).length - metIn(first).length],
    ['words tried in games', r.games[0]!.tried, sum(r.days.map((d) => d.right + d.missed))],
  ];
  return [...checks.filter(([, got, want]) => got !== want).map(([what, got, want]) => `${what}: ${got}, her save has ${want}`), ...overLogged(now).map((k) => `tries by game: more of ${k} than her save has`)];
}

/** The dated saves of `dir`, oldest first, then the save itself; not the `aside-` and `merged-` copies. */
function loadSaves(dir: string): Save[] {
  const dated = readdirSync(dir).filter((f) => /^progress-\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
  return [...dated, SAVE_FILE].map((f) => {
    const d = JSON.parse(readFileSync(join(dir, f), 'utf8')) as ProgressData;
    if (d.version !== STORE_VERSION) throw new Error(`${f}: version ${d.version}, not ${STORE_VERSION}`);
    return d;
  });
}

function main(): void {
  const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const from = arg('from') ?? saveDir(process.cwd(), { ...process.env, WW_PROGRESS_MIRROR: '1' });
  if (!from) throw new Error('no save folder: give --from=, or set WW_DATA_DIR');
  const dir = resolve(from);
  const out = resolve(arg('out') ?? join(dirname(dir), 'readout'));
  if (`${out}${sep}`.toLowerCase().startsWith(`${dir}${sep}`.toLowerCase())) throw new Error(`${out} is inside the save folder, which this only reads`);
  const saves = sinceErase(loadSaves(dir));
  const r = readout(saves, LIVE.map((w) => w.word));
  const bad = mismatches(saves, r);
  if (bad.length) {
    console.error(`progress:readout: nothing written, the totals do not agree with her save:\n${bad.join('\n')}`);
    process.exitCode = 1;
    return;
  }
  mkdirSync(out, { recursive: true });
  for (const name of ['words', 'little', 'days', 'games', 'tries'] as const) writeFileSync(join(out, `${name}.json`), `{ "rows": [\n${r[name].map((row) => JSON.stringify(row)).join(',\n')}\n] }\n`, 'utf8');
  const now = saves.at(-1)!;
  console.log(`${reads(now)} reads of ${metIn(now).length} words, ${r.words.length - metIn(now).length} live words not met; ${r.days.length} play days, ${now.episodes} episodes: agrees with her save`);
  for (const g of r.games) console.log(`${g.game}: ${g.right} of ${g.tried} right first time${g.percent === null ? '' : ` (${g.percent}%)`}`);
  console.log(r.tries.length ? '\nBy game and day, right first time:' : '\nNo tries by game yet (kept since item 224).');
  for (const date of new Set(r.tries.map((t) => t.date))) console.log(`${date}: ${r.tries.filter((t) => t.date === date).map((t) => `${t.game} ${t.right} of ${t.tried}`).join('; ')}`);
  if (r.unjudged.length) console.log(`more than six tries in one day, the earlier ones not judged: ${r.unjudged.join('; ')}`);
  console.log(`written to ${out}`);
}

if (isMain(import.meta.url)) main();
