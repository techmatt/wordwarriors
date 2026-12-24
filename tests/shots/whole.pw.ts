/**
 * One whole episode, title to THE END, as it is really played (item 219), to judge by eye. Not a test:
 *   SHOTS_TAG=<tag> SHOTS_QUERY='villain=julia&ally=ellie' npm run shots -- whole.pw
 * writes `whole_shots/<SHOTS_TAG>/<n>_<scene>_<round>.jpg` in the scratch home (`tools/scratch.ts`): a shot at
 * every new step, and one every `SHOTS_EVERY` ms (3000), plus `summary.json` (what the fight wore and did, the errors).
 */

import { mkdirSync, writeFileSync } from 'node:fs';

import { test } from '@playwright/test';

import { scratchPath } from '../../tools/scratch';
import { boot, collectErrors, playEpisode, press, state, until, VOICE } from '../harness';
import { SHOT_QUALITY } from '../sheets';

VOICE.mode = 'real';

const OUT = scratchPath('whole_shots', process.env.SHOTS_TAG ?? 'now');
const EVERY = Number(process.env.SHOTS_EVERY ?? 3000);
mkdirSync(OUT, { recursive: true });

test('whole: an episode', async ({ page }) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page, { voice: true });
  await boot(page, `?${process.env.SHOTS_QUERY ?? 'seed=1'}`);
  await until(page, (s) => s.scene === 'Title', 30_000, 'title');

  let running = true;
  let n = 0;
  const stages: Record<string, unknown> = {};
  const loop = (async () => {
    let step = '';
    let last = 0;
    while (running) {
      const s = await state(page).catch(() => null);
      const at = s ? `${s.scene}_${s.scene === 'Battle' && s.battle ? `p${s.battle.part}_${s.battle.phase}` : (s.room?.round ?? '')}`.replace(/[^\w-]+/g, '-') : step;
      if (s?.battle?.stage) stages[`p${s.battle.part}`] = s.battle.stage;
      if (at !== step || Date.now() - last > EVERY) {
        step = at;
        last = Date.now();
        await page.screenshot({ path: `${OUT}/${String(++n).padStart(3, '0')}_${at}.jpg`, quality: SHOT_QUALITY }).catch(() => undefined);
      }
      await page.waitForTimeout(120);
    }
  })();

  await page.waitForTimeout(600);
  await press(page, 'green');
  const { end } = await playEpisode(page);
  // The recap and the victory scene, green now and then as she would press it.
  for (let i = 0; i < 40 && (await state(page)).scene !== 'TheEnd'; i++) {
    await page.waitForTimeout(3000);
    await press(page, 'green');
  }
  await page.waitForTimeout(2500);
  running = false;
  await loop;
  writeFileSync(`${OUT}/summary.json`, JSON.stringify({ stages, episode: end.episode, errors }, null, 1));
});
