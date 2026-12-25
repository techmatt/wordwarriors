/**
 * What her next episodes would have her read, from a copy of her own save (item
 * 198): how soon the words she has never read come up, and how often the
 * well-read ones and the ones she still misses do, how soon a word she misses comes back, and how often each game
 * does (hunt 14). Many short runs from the
 * same save, each its own seed, through the episode's own draws, answered as
 * the scenes record it.
 *
 *   npm run variety:save -- --save=<copy of progress.json> [--episodes=30] [--runs=30] [--seed=1] [--meet=100] [--jobs=5] [--new-first=<JSON>] [--json=<file>]
 *
 * She reads a word right first time as often as her record says: her recent
 * tries, shrunk toward 0.81 (her average). `--meet` plays each run on, up to
 * that many episodes, until every word unread in the save has been read.
 * Run r is seeded `seed + r`, so neighbouring seeds share their runs: space seeds at least `--runs` apart
 * (100, 200, 300) or they are one sample.
 * Reads a file only: the store has no storage here, so nothing is ever saved.
 */

import './clock';

import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

import { ACTIONS, BANK_BY_WORD, LIVE, THINGS } from '../../content/phonics/bank';
import * as config from '../../src/config';
import { resetEpisode, rememberCast, setCastOptions } from '../../src/episode/draws';
import * as plans from '../../src/episode/plans';
import { progress } from '../../src/state/progress';
import { seeded, spread } from '../unit/seeds';
import { sentenceRounds } from '../../src/rules/rooms';
import { answerFixed, answerSentences, answerPads, answerReads, answerThrows, modelCharge, readTag } from './answer';

const arg = (name: string, fallback: string): string => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const SAVE = arg('save', '');
if (!SAVE) throw new Error('--save=<copy of her progress.json>');
const RAW = readFileSync(SAVE, 'utf8');
const EPISODES = Number(arg('episodes', '30'));
const RUNS = Number(arg('runs', '30'));
const SEED = Number(arg('seed', '1'));
const MEET = Math.max(EPISODES, Number(arg('meet', '100')));
const JSON_OUT = arg('json', '');
const JOBS = Math.min(RUNS, Number(arg('jobs', '5')));
/** Set in a child process: it plays the runs from this one on, every JOBS-th, and prints them as JSON. */
const PART = arg('part', '');

// Try other knobs without editing config.ts: --new-first='{"unread":8}'.
Object.assign((config as { NEW_FIRST?: object }).NEW_FIRST ?? {}, JSON.parse(arg('new-first', '{}')));

if (!progress.replace(RAW)) throw new Error(`${SAVE}: not a save this build reads`);
const AVERAGE = 0.81;
const start = new Map(LIVE.map((w) => [w.word, progress.stat('words', w.word)]));
/** Her odds of reading a word right first time, by her record in the save. */
const odds = new Map([...start].map(([w, s]) => [w, (s.recent.filter(Boolean).length + 4 * AVERAGE) / (s.recent.length + 4)]));

const seen = (w: string) => start.get(w)!.seen;
const missed = (w: string) => start.get(w)!.recent.includes(false);
const words = LIVE.map((w) => w.word);
const MATT = ['mat', 'cat', 'bat', 'map', 'cap'];
const GROUPS: Record<string, string[]> = {
  'never read': words.filter((w) => !seen(w)),
  'read 1 or 2 times': words.filter((w) => seen(w) > 0 && seen(w) <= 2),
  'read 3 or more, missed lately': words.filter((w) => seen(w) > 2 && missed(w)),
  'read 3 to 5, right lately': words.filter((w) => seen(w) > 2 && seen(w) <= 5 && !missed(w)),
  'read 6 or more, right lately': words.filter((w) => seen(w) > 5 && !missed(w)),
  'MAT CAT BAT MAP CAP': MATT,
};

/** The words missed in the episode `play` just played, and the games it played. */
let missedNow = new Set<string>();
let gamesNow: string[] = [];

/** One episode, planned and answered; the words read in it, by where. */
function play(): Record<string, string[]> {
  resetEpisode();
  rememberCast();
  const grab = plans.grabPlan();
  const house = plans.housePlan();
  const moves = plans.movePlan();
  const gift = plans.giftWord();
  missedNow = new Set();
  gamesNow = house.filter((p) => p.slot !== 'counter').map((p) => p.kind);
  const right = (w: string) => {
    const ok = Math.random() < (odds.get(w) ?? AVERAGE);
    if (!ok) missedNow.add(w);
    return ok;
  };
  const out: Record<string, string[]> = { 'key words': [], counter: [], 'side games': [], 'little gaps': [], 'little pads': [], gift: [], pads: [], throws: [], 'warm-up': [...grab.words] };
  for (const p of house) {
    if (p.kind === 'sentence') {
      out['little gaps']!.push(...sentenceRounds(p).flatMap((r) => (r.gap ? [r.gap.right] : [])));
      out[p.slot === 'counter' ? 'counter' : 'key words']!.push(...answerSentences(p, right, () => Math.random() < 0.9));
      continue;
    }
    if (p.kind === 'charge') {
      modelCharge(p);
      continue;
    }
    if (p.kind === 'machine') for (const r of p.machine.rounds) {
      progress.record('rimes', r.rime, true, 0);
      progress.record('onsets', r.onset, true, 0);
    }
    if (p.kind === 'rhyme') for (const r of p.rhyme.rounds) progress.record('rimes', r.rime, true, 0);
    if (p.kind === 'shifter') answerFixed(p.shifter.links, right);
    const reads = p.kind === 'shifter' ? p.shifter.links.filter((l) => l.beat === 'read').map((l) => l.to) : p.fetches;
    out['side games']!.push(...reads);
    answerReads(reads, right, readTag(p));
  }
  // The gift opens both parts.
  const choices = [...moves.part1, ...moves.part2];
  for (const c of choices) out[c.little ? 'little pads' : c.right === gift ? 'gift' : 'pads']!.push(c.right);
  answerPads(choices, right);
  out.throws!.push(...answerThrows(right));
  for (const w of grab.words) progress.record('grabs', w, Math.random() < 0.7, 0);
  progress.remember('ending', plans.drawEnding());
  progress.episodeDone();
  return out;
}

const unread = GROUPS['never read']!;
/** Per group: reads an episode in the first EPISODES (the warm-up apart: a grab is no read). */
const reads: Record<string, number> = {};
const byPlace: Record<string, Record<string, number>> = {};
const firstRead = new Map<string, number[]>(unread.map((w) => [w, []]));
const allMet: number[] = [];
/** Reads of a word the episode before also had her read, and all reads (runs' first episodes apart). */
const again = [0, 0];
const metBy: number[][] = [];
/** Episodes from a miss until the word is read again; one not read again by the run's end counts as NEVER. */
const back: number[] = [];
/** How often each move word was the one to find on the pads, the gift's too (M94). */
const asked: Record<string, number> = {};
/** Rooms a game had in the first EPISODES, and the longest wait between two, over the runs. */
const games: Record<string, { rooms: number; gap: number }> = {};

/** As the words stand when each episode starts, not in the save: [reads, words that stood so], summed over episodes. */
const NOW: Record<string, (w: string) => boolean> = {
  'never read': (w) => !progress.stat('words', w).seen,
  'read 1 or 2 times': (w) => progress.stat('words', w).seen > 0 && progress.stat('words', w).seen <= 2,
  'read 3 or more, missed lately': (w) => progress.stat('words', w).seen > 2 && progress.stat('words', w).recent.includes(false),
  'read 3 to 5, right lately': (w) => progress.stat('words', w).seen > 2 && progress.stat('words', w).seen <= 5 && !progress.stat('words', w).recent.includes(false),
  'read 6 or more, right lately': (w) => progress.stat('words', w).seen > 5 && !progress.stat('words', w).recent.includes(false),
};
const standing: Record<string, [number, number]> = Object.fromEntries(Object.keys(NOW).map((k) => [k, [0, 0]]));

function playRun(run: number): void {
  Math.random = seeded(spread(SEED + run) % 2147483647 || 1);
  progress.replace(RAW);
  setCastOptions({ fixed: false, always: {}, rand: Math.random, overrides: {} });
  const left = new Set(unread);
  const curve: number[] = [];
  let before: Set<string> | null = null;
  const waiting = new Map<string, number>();
  const last: Record<string, number> = {};
  for (let e = 1; e <= MEET && (e <= EPISODES || left.size); e++) {
    const stood = new Map(words.map((w) => [w, Object.keys(NOW).find((k) => NOW[k]!(w))!]));
    const got = play();
    const read = Object.entries(got).filter(([k]) => k !== 'warm-up').flatMap(([, v]) => v);
    for (const w of new Set(read)) if (left.delete(w)) firstRead.get(w)!.push(e);
    curve.push(unread.length - left.size);
    if (e > EPISODES) continue;
    if (before) for (const w of new Set(read)) { again[1]! += 1; if (before.has(w)) again[0]! += 1; }
    before = new Set(read);
    for (const w of before) {
      if (waiting.has(w)) back.push(e - waiting.get(w)!);
      waiting.delete(w);
    }
    // Missed in the first half only, so each has the other half to come back in.
    for (const w of missedNow) if (e <= EPISODES / 2) waiting.set(w, e);
    for (const k of gamesNow) {
      const g = (games[k] ??= { rooms: 0, gap: 0 });
      g.rooms++;
      g.gap = Math.max(g.gap, e - (last[k] ?? 0));
      last[k] = e;
    }
    for (const w of new Set([...got.pads!, ...got.gift!])) asked[w] = (asked[w] ?? 0) + 1;
    // The little words are no bank words: counted by word, not by group.
    for (const k of ['little gaps', 'little pads']) for (const w of got[k]!) (byPlace[k] ??= {})[w] = (byPlace[k]![w] ?? 0) + 1;
    for (const k of stood.values()) standing[k]![1] += 1;
    for (const w of read) if (stood.has(w)) standing[stood.get(w)!]![0] += 1;
    for (const [g, ws] of Object.entries(GROUPS)) {
      reads[g] = (reads[g] ?? 0) + read.filter((w) => ws.includes(w)).length;
      for (const [k, v] of Object.entries(got)) if (!k.startsWith('little')) (byPlace[k] ??= {})[g] = (byPlace[k]![g] ?? 0) + v.filter((w) => ws.includes(w)).length;
    }
  }
  back.push(...[...waiting].map(() => NEVER));
  for (const w of left) firstRead.get(w)!.push(NEVER);
  metBy.push(curve);
}

/** Not read within MEET episodes (JSON has no Infinity). */
const NEVER = 9999;
if (PART) {
  for (let run = Number(PART); run < RUNS; run += JOBS) playRun(run);
  console.log(`PART ${JSON.stringify({ reads, byPlace, standing, again, metBy, back, games, asked, firstRead: Object.fromEntries(firstRead) })}`);
  process.exit(0);
}
interface Part { reads: typeof reads; byPlace: typeof byPlace; standing: typeof standing; again: number[]; metBy: number[][]; back: number[]; games: typeof games; asked: typeof asked; firstRead: Record<string, number[]> }
const parts = await Promise.all(Array.from({ length: JOBS }, (_, i) => new Promise<Part>((done, fail) => {
  const child = spawn(process.execPath, ['--import', 'tsx', ...process.argv.slice(1), `--part=${i}`], { stdio: ['ignore', 'pipe', 'inherit'] });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.on('close', () => {
    const line = out.split('\n').find((l) => l.startsWith('PART '));
    if (line) done(JSON.parse(line.slice(5)) as Part);
    else fail(new Error(`part ${i} printed no result`));
  });
})));
for (const p of parts) {
  for (const [g, r] of Object.entries(p.reads)) reads[g] = (reads[g] ?? 0) + r;
  for (const [k, row] of Object.entries(p.byPlace)) for (const [g, r] of Object.entries(row)) (byPlace[k] ??= {})[g] = (byPlace[k]![g] ?? 0) + r;
  for (const [k, [r, w]] of Object.entries(p.standing)) { standing[k]![0] += r; standing[k]![1] += w; }
  for (const [w, at] of Object.entries(p.firstRead)) firstRead.get(w)!.push(...at);
  metBy.push(...p.metBy);
  back.push(...p.back);
  for (const [w, c] of Object.entries(p.asked)) asked[w] = (asked[w] ?? 0) + c;
  for (const [k, g] of Object.entries(p.games)) games[k] = { rooms: (games[k]?.rooms ?? 0) + g.rooms, gap: Math.max(games[k]?.gap ?? 0, g.gap) };
  again[0]! += p.again[0]!;
  again[1]! += p.again[1]!;
}
const everyone = (ws: string[]) => Array.from({ length: RUNS }, (_, r) => Math.max(...ws.map((w) => firstRead.get(w)![r]!)));
allMet.push(...everyone(unread));

const n = RUNS * EPISODES;
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? Infinity;
const total = Object.entries(reads).filter(([g]) => !g.startsWith('MAT')).reduce((s, [, r]) => s + r, 0);
console.log(`From ${SAVE}: ${RUNS} runs of ${EPISODES} episodes, seed ${SEED}; ${THINGS.length} things, ${ACTIONS.length} actions live; ${(total / n).toFixed(1)} words read an episode\n`);
console.log('| Words, as the save has them | How many | Reads an episode | Share | Reads per word per 10 episodes |\n| --- | --- | --- | --- | --- |');
for (const [g, ws] of Object.entries(GROUPS)) console.log(`| ${g} | ${ws.length} | ${(reads[g]! / n).toFixed(2)} | ${((100 * reads[g]!) / total).toFixed(0)}% | ${((10 * reads[g]!) / n / Math.max(1, ws.length)).toFixed(2)} |`);
const names = Object.keys(GROUPS).filter((g) => !g.startsWith('MAT'));
console.log(`\n| Where (share of its words) | ${names.join(' | ')} |\n| --- |${names.map(() => ' --- |').join('')}`);
for (const [k, row] of Object.entries(byPlace)) {
  if (k.startsWith('little')) continue;
  const t = names.reduce((s, g) => s + row[g]!, 0);
  console.log(`| ${k} | ${names.map((g) => `${((100 * row[g]!) / t).toFixed(0)}%`).join(' | ')} |`);
}
console.log('\n| Words, as they stand that episode | Reads per word per 10 episodes |\n| --- | --- |');
for (const [k, [r, w]] of Object.entries(standing)) console.log(`| ${k} | ${((10 * r) / Math.max(1, w)).toFixed(2)} |`);
const littles = (k: string) => Object.entries(byPlace[k] ?? {}).sort((a, b) => b[1] - a[1]);
const sum = (k: string) => littles(k).reduce((s, [, c]) => s + c, 0);
for (const k of ['little pads', 'little gaps']) console.log(`\n${k}: ${(sum(k) / n).toFixed(2)} an episode; ${littles(k).map(([w, c]) => `${w.toUpperCase()} ${((10 * c) / n).toFixed(1)}`).join(', ')} per 10 episodes.`);
console.log(`Sentences with a little word blank: ${((100 * sum('little gaps')) / (n + (games.sentence?.rooms ?? 0))).toFixed(0)}% of the attic's and the side rooms' sentences.`);
console.log(`\nWords the episode before also had her read: ${((100 * again[0]!) / again[1]!).toFixed(1)}%.`);
back.sort((a, b) => a - b);
const within = (e: number) => `${((100 * back.filter((x) => x <= e).length) / Math.max(1, back.length)).toFixed(0)}%`;
console.log(`\nA word she misses is read again after ${median(back)} episodes (median); within 3: ${within(3)}, 5: ${within(5)}, 10: ${within(10)}, ${EPISODES / 2}: ${within(EPISODES / 2)}.`);
const top = Object.entries(asked).sort((a, b) => b[1] - a[1]);
const mean = top.reduce((s, [, c]) => s + c, 0) / ACTIONS.length;
console.log(`Move words asked for, the most first: ${top.slice(0, 5).map(([w, c]) => `${w.toUpperCase()} in ${((100 * c) / n).toFixed(1)}% of episodes (${(c / mean).toFixed(1)}x the mean)`).join(', ')}.`);
console.log(`Games, rooms per 10 episodes (longest wait, episodes): ${Object.entries(games).sort((a, b) => b[1].rooms - a[1].rooms).map(([k, g]) => `${k} ${((10 * g.rooms) / n).toFixed(1)} (${g.gap})`).join(', ')}.`);
const at = (e: number) => (metBy.reduce((s, c) => s + (c[Math.min(e, c.length) - 1] ?? 0), 0) / RUNS).toFixed(1);
console.log(`\nOf the ${unread.length} never read, read by episode: ${[1, 2, 3, 5, 10, 15, 20, 30, 50].filter((e) => e <= MEET).map((e) => `${e}: ${at(e)}`).join(', ')}.`);
if (unread.length) {
  const slow = [...allMet].sort((a, b) => a - b);
  console.log(`Every one read: median episode ${median(allMet)}, nine runs in ten by ${slow[Math.floor(RUNS * 0.9)]} (${NEVER}: not within ${MEET}).`);
  const rows = unread.map((w) => ({ w, at: median(firstRead.get(w)!) })).sort((a, b) => a.at - b.at);
  console.log(`Median first read: ${rows.map((r) => `${r.w.toUpperCase()} ${r.at}`).join(', ')}.`);
  // The newest item's words still unread.
  const newest = String(Math.max(...LIVE.map((w) => Number(w.since ?? 0))));
  const since = unread.filter((w) => BANK_BY_WORD[w]!.since === newest);
  if (since.length) {
    const each = everyone(since).sort((a, b) => a - b);
    console.log(`Item ${newest}'s ${since.length} words: median first read ${median(since.map((w) => rows.find((r) => r.w === w)!.at))}. All read: median episode ${median(each)}, nine runs in ten by ${each[Math.floor(RUNS * 0.9)]}.`);
  }
}
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ save: SAVE, runs: RUNS, episodes: EPISODES, seed: SEED, reads, byPlace, groups: GROUPS, metBy, allMet, firstRead: Object.fromEntries(firstRead) }, null, 1) + '\n');
