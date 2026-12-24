/**
 * The bug-hunt checker (item 039). Not a test: it plays whole episodes at
 * speed across casts, places, fight styles and games, shoots only at
 * meaningful moments (a scene change, each line, each new round or choice,
 * each battle phase, the recap and the victory scene) and runs the automatic checks
 * in `checks.ts` and `wording.ts` at each. This file plays the scenarios; beside it:
 * `scenarios.ts` what they are, `episode.ts` the driver, `probes.ts` what is done to an
 * episode meanwhile, `recorder.ts` the shots and checks, `across.ts` the checks between
 * episodes; `battles.pw.ts` (`qa help`, `qa fight`, `qa status`) and `flags.pw.ts`
 * (`qa flags`, `qa devkeys`) are its other tests. Run it with its own config:
 *
 *   QA_TAG=<tag> npm run qa [-- -g <scenario>]
 *
 * and read `qa/<tag>/` in the scratch home (`tools/scratch.ts`, item 149;
 * `qa.config.ts` prunes older hunts there as a sweep starts): one folder of shots per scenario, its
 * `<scenario>.json` (issues, counts, lock and frame stats), then
 * `npx tsx tests/qa/report.ts <tag>` for `summary.md` and contact sheets.
 * `QA_SET=quick` plays three scenarios, `QA_SET=<batch>` one later batch (what each
 * plays: `Scenario.batch`, `scenarios.ts`), `all` every batch; the default plays the first.
 * A scenario that stalls records a `stall` issue with its last shot and the
 * next one runs. docs/tools.md, "The bug-hunt checker"; findings: docs/qa-findings.md.
 */

import { writeFileSync } from 'node:fs';

import { test } from '@playwright/test';

import { SPEED, boot, collectErrors, playAgain, press, seedProgress, state, storedBlob } from '../harness';
import { VARIANT_BASES, chainIssues, varietyIssues, type Drawn } from './across';
import { episode } from './episode';
import { qaSince } from './probe';
import { Reloaded, busyChild, endMash, hider, mashHold, network, probes, resizer } from './probes';
import { NO_SINCE, OUT, Recorder, VOICE_BUILD, bounded } from './recorder';
import { LOOK, SCENARIOS, inSet, seededProgress } from './scenarios';
import { slowChild } from './slowChild';
import { repeatedLines, tauntIssues, variantIssues } from './wording';

/**
 * A look at one moment instead of a sweep: `QA_LOOK='scene=house&cast=default'`
 * boots that URL and records `QA_LOOK_S` seconds (default 30) of shots and
 * checks, pressing green every few seconds, into `qa/<tag>/look/` in the scratch home.
 */
if (LOOK) {
  test('qa look', async ({ page }) => {
    await boot(page, `?${LOOK}&qa=1`, SPEED);
    const dir = `${OUT}/look`;
    const rec = new Recorder(page, dir);
    const end = Date.now() + Number(process.env.QA_LOOK_S ?? 30) * 1000;
    while (Date.now() < end) {
      await page.waitForTimeout(3000);
      if (process.env.QA_LOOK_GREEN !== '0') await press(page, 'green');
    }
    await rec.stop();
    const last = await state(page);
    writeFileSync(`${OUT}/look.json`, JSON.stringify({ scenario: { name: 'look', query: LOOK }, seconds: 0, stalled: null, shots: rec.shots, cast: null, heapMB: [], frames: {}, locks: [], issues: [...rec.issues.values()], last: { scene: last.scene, room: last.room, voice: last.voice } }, null, 1));
  });
}

for (const sc of SCENARIOS.filter((x) => !LOOK && inSet(x))) {
  test(`qa ${sc.name}`, async ({ page }) => {
    test.skip(sc.progress === 'save' && !process.env.QA_SAVE, 'QA_SAVE=<a copy of her progress.json>');
    const errors = collectErrors(page);
    if (sc.progress) await seedProgress(page, seededProgress(sc.progress));
    // Before boot, which loads the manifest (item 092: after it, `voiceless` played with every voice).
    if (sc.voiceless) await page.route(/\/voice-gen\/manifest\.json/, (route) => route.fulfill({ status: 404, body: 'not built' }));
    await boot(page, `?${sc.query}&qa=1`, SPEED);
    const dir = `${OUT}/${sc.name}`;
    // 400 shots an episode (hunt 7: `variants6` ran out in its third and looked like a hang).
    const rec = new Recorder(page, dir, 400 * Math.max(1, sc.episodes ?? 1, (sc.reloadAt?.length ?? 0) + 1));
    rec.wrong = Boolean(sc.wrong);
    rec.voiceless = Boolean(sc.voiceless);
    const started = Date.now();
    const counts: Record<string, number>[] = [];
    const heap: number[] = [];
    let stalled: string | null = null;
    const drawn: Drawn[] = [];
    // Hunt 8: the store's kept chains after each episode.
    const chains: string[][] = [];
    mashHold.title = true;
    const masher = sc.mash ? busyChild(page, Boolean(sc.keys)) : null;
    const slow = sc.slow ? slowChild(page, rec, [...sc.name].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 100_000) : null;
    const hiding = sc.hide ? hider(page) : null;
    const resizing = sc.resize ? resizer(page) : null;
    const net = { failed: [] as string[] };
    if (sc.net) await network(page, sc.net, net);
    // Where each episode's transcript ends (item 089's taunt check), as voice lines so far.
    const cuts: number[] = [];
    // Item 080's probes: one record per point, and one episode per reload point plus one played through.
    const probeLog: Record<string, unknown>[] = [];
    const reloads = sc.reloadAt ?? [];
    const total = reloads.length ? reloads.length + 1 : (sc.episodes ?? 1);
    try {
      for (let e = 0; e < total; e++) {
        rec.endingId = '';
        rec.fight = '';
        try {
          await episode(page, sc, rec, probes(page, sc, rec, reloads[e] ?? null, probeLog));
        } catch (err) {
          if (err instanceof Reloaded) continue;
          throw err;
        }
        const ep = (await state(page)).episode;
        const plan = ep.house.plan ?? [];
        drawn.push({ ally: ep.ally, villain: ep.villain, fight: rec.fight, ending: rec.endingId, games: plan.map((p) => p.game), rooms: plan.filter((p) => p.slot !== 'counter').map((p) => p.room).sort(), words: [...ep.read] });
        chains.push((JSON.parse((await storedBlob(page)) ?? '{}') as { recent?: Record<string, string[]> }).recent?.chains ?? []);
        counts.push(await page.evaluate(() => (window as unknown as { __wwqa: { counts(): Record<string, number> } }).__wwqa.counts()));
        heap.push(await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0));
        cuts.push((await qaSince(page, 0)).voice.length);
        // The recap by itself, then only Dad's 2 leaves THE END (items 082, 085, 214).
        if (e + 1 < total) await (sc.endMash ? endMash(page, rec, probeLog) : playAgain(page));
      }
    } catch (err) {
      stalled = await rec.stall(err, sc.name);
    }
    slow?.();
    await masher?.stop();
    await hiding?.stop();
    await resizing?.stop();
    await bounded(rec.stop(), 20_000, undefined);
    // Rotations only where the URL forces nothing they rotate.
    if (!/(^|&)(seed|ally|villain|place|fight|game|room)=|cast=default/.test(sc.query)) rec.add(varietyIssues(drawn));
    rec.add(chainIssues(chains));
    if (sc.mash && rec.shotsFired === 0) rec.add([{ kind: 'mash-dead', severity: 'bug', scene: '', detail: 'a busy child pressed blue, red and yellow all episode and free play never fired a shot', key: 'mash-dead' }]);
    const q = await bounded(qaSince(page, 0), 20_000, NO_SINCE);
    rec.wholeLog(q);
    rec.add(VOICE_BUILD);
    // Item 089: line variants in turn over the run, taunts at most twice an episode (item 087).
    const ids = q.voice.map((v) => v.id);
    // Not with debug games in the run: their sandbox puts the store back, variant rounds too, so they repeat on purpose (item 092).
    // An idle or a busy child (yellow mashed) hears a line again on purpose (hunt 7: `shifter_fix` three times under mash).
    if (!sc.debugAt) rec.add(variantIssues(ids, VARIANT_BASES, Boolean(sc.idle || sc.mash || sc.slow)));
    rec.add(tauntIssues([...cuts, ids.length].map((c, i, all) => ids.slice(i ? all[i - 1] : 0, c)).filter((x) => x.length)));
    rec.errors(errors, '');
    // Growth from one episode to the next.
    for (let i = 1; i < counts.length; i++) {
      for (const [k, v] of Object.entries(counts[i]!)) {
        const was = counts[i - 1]![k]!;
        if (k !== 'textures' && v > was * 1.25 + 20) rec.add([{ kind: 'growth', severity: 'look', scene: sc.endMash ? 'Victory' : 'Ending', detail: `${k} ${was} -> ${v} after episode ${i + 1}`, key: `growth:${k}:${i}` }]);
      }
    }
    const end = rec.last;
    writeFileSync(
      `${OUT}/${sc.name}.json`,
      JSON.stringify(
        {
          scenario: sc,
          seconds: Math.round((Date.now() - started) / 1000),
          stalled,
          shots: rec.shots,
          cast: end ? { hero: end.episode.hero, ally: end.episode.ally, villain: end.episode.villain, fight: end.battle?.fight, read: end.episode.read, fetched: end.episode.fetched } : null,
          drawn,
          counts,
          heapMB: heap.map((h) => Math.round(h / 1e6)),
          frames: q.frames,
          locks: q.locks.filter((l) => l.ms > 6000 || l.silentMs > 1500),
          voiceLines: q.voice.length,
          // Item 087: the transcript, line ids in order, and each id said more than twice.
          said: q.voice.map((v) => v.id),
          choices: rec.choices,
          repeated: repeatedLines(q.voice.map((v) => v.id)),
          ...(probeLog.length ? { probes: probeLog } : {}),
          ...(sc.net ? { netFailed: net.failed } : {}),
          ...(hiding ? { hidden: hiding.count() } : {}),
          issues: [...rec.issues.values()],
        },
        null,
        1,
      ),
    );
  });
}
