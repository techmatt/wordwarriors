/**
 * One ally in every place outside the fights (item 208: good Tiamat, the biggest), to judge by eye whether
 * they fit and hide neither her nor the words. Not a test: run it with its own config,
 *   SHOTS_TAG=<tag> SHOTS_ALLY=tiamat npm run shots -- ally.pw
 * (`SHOTS_VILLAIN='julia&look=raven'` for another villain's house, `rilla` unless set)
 * and it writes `ally_shots/<SHOTS_TAG>/<ally>_<place>_<n>.jpg` in the scratch home (`tools/scratch.ts`).
 * The fights are `polish.pw.ts`'s casts.
 */

import { mkdirSync } from 'node:fs';

import { test, type Page } from '@playwright/test';

import { ENDINGS } from '../../content/house/endings';
import { scratchPath } from '../../tools/scratch';
import { boot, choose, hubGo, press, until, VOICE } from '../harness';
import { SHOT_QUALITY } from '../sheets';

VOICE.mode = 'real';

const ALLY = process.env.SHOTS_ALLY ?? 'tiamat';
const OUT = scratchPath('ally_shots', process.env.SHOTS_TAG ?? 'now');
mkdirSync(OUT, { recursive: true });

const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${ALLY}_${name}.jpg`, quality: SHOT_QUALITY });

/** `n` shots `every` ms apart. */
async function run(page: Page, name: string, n: number, every: number): Promise<void> {
  for (let i = 1; i <= n; i++) {
    await page.waitForTimeout(every);
    await shot(page, `${name}_${i}`);
  }
}

const q = `ally=${ALLY}&villain=${process.env.SHOTS_VILLAIN ?? 'rilla'}&nojourney=1`;

test('ally: the bedroom and the hub', async ({ page }) => {
  await boot(page, `?scene=bedroom&${q}`, 2);
  await run(page, 'bedroom', 4, 2500);
  // Each hub scene of theirs is a seed's draw: three seeds show most of them.
  for (const seed of [1, 2, 3]) {
    await boot(page, `?scene=house&${q}&seed=${seed}`, 2);
    await until(page, (s) => s.scene === 'Hub', 30_000, 'the hub');
    await run(page, `hub${seed}`, 3, 1800);
    await until(page, (s) => s.room?.round === 'hub:1:circle', 90_000, 'the circle');
    await run(page, `hub${seed}_circle`, 1, 1200);
    if (seed > 1) continue;
    await hubGo(page, 'circle');
    await run(page, 'hub_gift', 2, 700);
    await until(page, (s) => s.room?.round === 'hub:1:doors', 90_000, 'the doors');
    await run(page, 'hub_doors', 1, 800);
  }
  await boot(page, `?scene=house&part=2&${q}`, 2);
  await until(page, (s) => s.scene === 'Hub' && s.room?.round === 'hub:2:secret', 90_000, 'the secret door');
  await run(page, 'hub2', 2, 800);
});

const ROOMS: { name: string; query: string }[] = [
  { name: 'sentence', query: 'slot=a&game=sentence' },
  { name: 'machine', query: 'slot=a&game=word_machine' },
  { name: 'charge', query: 'slot=a&room=charge' },
  { name: 'bridge', query: 'slot=a&room=bridge' },
  { name: 'shifter', query: 'slot=a&room=shifter' },
  { name: 'rhyme', query: 'slot=a&room=rhyme' },
  { name: 'attic', query: 'slot=counter' },
];
for (const r of ROOMS) {
  test(`ally: ${r.name}`, async ({ page }) => {
    await boot(page, `?scene=room&${r.query}&${q}`, 2);
    await until(page, (s) => Boolean(s.room), 60_000, r.name);
    await run(page, r.name, 5, 2600);
    // The right answer (dev key), so the room's happy end shows too.
    await page.keyboard.press('F4');
    await run(page, `${r.name}_right`, 3, 1200);
  });
}

test('ally: the entry hall, the recap, every victory scene and THE END', async ({ page }) => {
  test.setTimeout(600_000);
  await boot(page, `?scene=grab&${q}`, 2);
  await run(page, 'entry', 2, 2500);
  await boot(page, `?scene=victory&read=bug,hat,cup,zap&${q}`, 2);
  await run(page, 'recap', 6, 2200);
  for (const e of ENDINGS) {
    await boot(page, `?scene=victory&ending=${e.id}&${q}&read=bed`, 2);
    await until(page, (s) => (s.ending?.said.length ?? 0) >= 1, 30_000, 'a line said');
    await run(page, `ending_${e.id}`, 1, 500);
  }
  await boot(page, `?scene=theend&${q}`, 2);
  await run(page, 'theend', 2, 1500);
});

test('ally: choice mode and the title', async ({ page }) => {
  await boot(page, '?seed=208&nojourney=1');
  await until(page, (s) => s.scene === 'Title', 30_000, 'title');
  await run(page, 'title', 1, 800);
  await press(page, 'blue');
  await until(page, (s) => s.scene === 'Pick' && s.step.kind === 'pick' && s.step.what === 'ally' && !s.room?.locked, 30_000, 'the ally pick');
  await run(page, 'pick_ally', 1, 600);
  await choose(page, ALLY);
  await until(page, (s) => s.scene === 'Pick' && s.step.kind === 'pick' && s.step.what === 'villain' && !s.room?.locked, 30_000, 'the villain pick');
  await run(page, 'pick_villain', 1, 600);
});
