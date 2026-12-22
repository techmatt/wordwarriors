/**
 * What her next episodes would have her read, from a copy of her own save (item
 * 198): how soon the words she has never read come up, and how often the
 * well-read ones and the ones she still misses do. Many short runs from the
 * same save, each its own seed, through the episode's own draws, answered as
 * the scenes record it.
 *
 *   npm run variety:save -- --save=<copy of progress.json> [--episodes=30] [--runs=30] [--seed=1] [--meet=100] [--jobs=5] [--new-first=<JSON>] [--json=<file>]
 *
 * She reads a word right first time as often as her record says: her recent
 * tries, shrunk toward 0.81 (her average). `--meet` plays each run on, up to
 * that many episodes, until every word unread in the save has been read.
 * Reads a file only: the store has no storage here, so nothing is ever saved.
 */

import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

import { ACTIONS, BANK_BY_WORD, LIVE, THINGS } from '../../content/phonics/bank';
import * as config from '../../src/config';
import { resetEpisode, rememberCast, setCastOptions } from '../../src/episode/draws';
import * as plans from '../../src/episode/plans';
import { chargeRunes } from '../../src/rules/charge';
import { progress } from '../../src/state/progress';
import { seeded, spread } from '../unit/seeds';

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

/** One episode, planned and answered; the words read in it, by where. */
function play(): Record<string, string[]> {
  resetEpisode();
  rememberCast();
  const grab = plans.grabPlan();
  const house = plans.housePlan();
  const moves = plans.movePlan();
  const gift = plans.giftWord();
  const right = (w: string) => Math.random() < (odds.get(w) ?? AVERAGE);
  const out: Record<string, string[]> = { 'key words': [], counter: [house[2]!.key], 'side games': [], gift: [], pads: [], 'warm-up': [grab.word] };
  for (const p of house) {
    if (p.kind === 'sentence') progress.record('frames', p.sentence.frame, Math.random() < 0.9, 0);
    if (p.kind === 'charge') for (const r of chargeRunes(p.charge)) progress.record('sounds', r, true, 0);
    if (p.kind === 'machine') for (const r of p.machine.rounds) progress.record('rimes', r.rime, true, 0);
    if (p.kind === 'machine') for (const r of p.machine.rounds) progress.record('onsets', r.onset, true, 0);
    if (p.kind === 'rhyme') for (const r of p.rhyme.rounds) progress.record('rimes', r.rime, true, 0);
    // As ShifterRoom's recordFixed: a fixed word is spelling, no read, but leans back like one.
    if (p.kind === 'shifter') for (const l of p.shifter.links) if (l.beat !== 'read' && right(l.to)) progress.remember('words', l.to, config.VARIETY.words);
    // As SideRoom's recordRead: the Shape-Shifter's read beats only.
    const reads = p.kind === 'shifter' ? p.shifter.links.filter((l) => l.beat === 'read').map((l) => l.to) : p.fetches;
    if (p.slot !== 'counter') out[p.kind === 'sentence' ? 'key words' : 'side games']!.push(...reads);
    for (const w of reads) {
      const ok = right(w);
      progress.record('words', w, ok, ok ? 0 : 1);
      if (ok) progress.takeFromBag(w);
      else progress.returnToBag(w);
    }
  }
  // As BattleScene records the pads; the gift opens both parts.
  for (const c of [...moves.part1, ...moves.part2]) {
    out[c.right === gift ? 'gift' : 'pads']!.push(c.right);
    const ok = right(c.right);
    progress.record('words', c.right, ok, ok ? 0 : 1);
    if (ok) progress.takeFromBag(c.right, 'moves');
    else progress.returnToBag(c.right, 'moves');
    for (const w of c.words) if (w !== c.right) progress.takeFromBag(w, 'pads');
  }
  progress.record('grabs', grab.word, Math.random() < 0.7, 0);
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

/** As the words stand when each episode starts, not in the save: [reads, words that stood so], summed over episodes. */
const NOW: Record<string, (w: string) => boolean> = {
  'never read': (w) => !progress.stat('words', w).seen,
  'read 1 or 2 times': (w) => progress.stat('words', w).seen > 0 && progress.stat('words', w).seen <= 2,
  'read 3 or more, missed lately': (w) => progress.stat('words', w).seen > 2 && progress.stat('words', w).recent.includes(false),
  'read 3 to 5, right lately': (w) => progress.stat('words', w).seen > 2 && progress.stat('words', w).seen <= 5 && !progress.stat('words', w).recent.includes(false),
  'read 6 or more, right lately': (w) => progress.stat('words', w).seen > 5 && !progress.stat('words', w).recent.includes(false),
};
const standing: Record<string, [number, number]> = Object.fromEntries(Object.keys(NOW).map((k) => [k, [0, 0]]));

let clock = 0;
function playRun(run: number): void {
  Math.random = seeded(spread(SEED + run) % 2147483647 || 1);
  // `last` orders the refill and the grabs: a clock that ticks, whatever the machine's speed.
  Date.now = () => 1_900_000_000_000 + ++clock * 1000;
  progress.replace(RAW);
  setCastOptions({ fixed: false, rand: Math.random, overrides: {} });
  const left = new Set(unread);
  const curve: number[] = [];
  let before: Set<string> | null = null;
  for (let e = 1; e <= MEET && (e <= EPISODES || left.size); e++) {
    const stood = new Map(words.map((w) => [w, Object.keys(NOW).find((k) => NOW[k]!(w))!]));
    const got = play();
    const read = Object.entries(got).filter(([k]) => k !== 'warm-up').flatMap(([, v]) => v);
    for (const w of new Set(read)) if (left.delete(w)) firstRead.get(w)!.push(e);
    curve.push(unread.length - left.size);
    if (e > EPISODES) continue;
    if (before) for (const w of new Set(read)) { again[1]! += 1; if (before.has(w)) again[0]! += 1; }
    before = new Set(read);
    for (const k of stood.values()) standing[k]![1] += 1;
    for (const w of read) if (stood.has(w)) standing[stood.get(w)!]![0] += 1;
    for (const [g, ws] of Object.entries(GROUPS)) {
      reads[g] = (reads[g] ?? 0) + read.filter((w) => ws.includes(w)).length;
      for (const [k, v] of Object.entries(got)) (byPlace[k] ??= {})[g] = (byPlace[k]![g] ?? 0) + v.filter((w) => ws.includes(w)).length;
    }
  }
  for (const w of left) firstRead.get(w)!.push(NEVER);
  metBy.push(curve);
}

/** Not read within MEET episodes (JSON has no Infinity). */
const NEVER = 9999;
if (PART) {
  for (let run = Number(PART); run < RUNS; run += JOBS) playRun(run);
  console.log(`PART ${JSON.stringify({ reads, byPlace, standing, again, metBy, firstRead: Object.fromEntries(firstRead) })}`);
  process.exit(0);
}
interface Part { reads: typeof reads; byPlace: typeof byPlace; standing: typeof standing; again: number[]; metBy: number[][]; firstRead: Record<string, number[]> }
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
  const t = names.reduce((s, g) => s + row[g]!, 0);
  console.log(`| ${k} | ${names.map((g) => `${((100 * row[g]!) / t).toFixed(0)}%`).join(' | ')} |`);
}
console.log('\n| Words, as they stand that episode | Reads per word per 10 episodes |\n| --- | --- |');
for (const [k, [r, w]] of Object.entries(standing)) console.log(`| ${k} | ${((10 * r) / Math.max(1, w)).toFixed(2)} |`);
console.log(`\nWords the episode before also had her read: ${((100 * again[0]!) / again[1]!).toFixed(1)}%.`);
const at = (e: number) => (metBy.reduce((s, c) => s + (c[Math.min(e, c.length) - 1] ?? 0), 0) / RUNS).toFixed(1);
console.log(`\nOf the ${unread.length} never read, read by episode: ${[1, 2, 3, 5, 10, 15, 20, 30, 50].filter((e) => e <= MEET).map((e) => `${e}: ${at(e)}`).join(', ')}.`);
const slow = [...allMet].sort((a, b) => a - b);
console.log(`Every one read: median episode ${median(allMet)}, nine runs in ten by ${slow[Math.floor(RUNS * 0.9)]} (${NEVER}: not within ${MEET}).`);
const rows = unread.map((w) => ({ w, at: median(firstRead.get(w)!) })).sort((a, b) => a.at - b.at);
console.log(`Median first read: ${rows.map((r) => `${r.w.toUpperCase()} ${r.at}`).join(', ')}.`);
const since = unread.filter((w) => BANK_BY_WORD[w]!.since === '198');
if (since.length) {
  const each = everyone(since).sort((a, b) => a - b);
  console.log(`Item 198's ${since.length} words: median first read ${median(since.map((w) => rows.find((r) => r.w === w)!.at))}. All read: median episode ${median(each)}, nine runs in ten by ${each[Math.floor(RUNS * 0.9)]}.`);
}
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ save: SAVE, runs: RUNS, episodes: EPISODES, seed: SEED, reads, byPlace, groups: GROUPS, metBy, allMet, firstRead: Object.fromEntries(firstRead) }, null, 1) + '\n');
