/** Every URL flag booted (`qa flags`) and the dev keys through a whole episode (`qa devkeys`): `QA_SET=lenses`. */

import { mkdirSync, writeFileSync } from 'node:fs';

import { test } from '@playwright/test';

import { SPEED, boot, collectErrors, playAgain, press, state, until } from '../harness';
import { episode } from './episode';
import { qaSince } from './probe';
import { OUT, Recorder } from './recorder';
import { flagSet, type Scenario } from './scenarios';

/**
 * Item 080: every URL the code reads, odd values too, each booted and watched
 * for `FLAG_S` seconds with green pressed now and then: page errors, console
 * warnings, a boot that never leaves Boot or Wait, and the usual layout checks
 * at each shot. `QA_SET=lenses` (or `all`), or `-g "qa flags"`.
 */
const FLAG_S = 9;
const FLAGS = [
  'scene=title', 'scene=bedroom', 'scene=grab', 'scene=house', 'scene=house&part=2', 'scene=room', 'scene=room&slot=b', 'scene=room&slot=counter',
  'scene=room&room=charge', 'scene=room&room=bridge', 'scene=room&room=shifter', 'scene=room&game=word_machine', 'scene=battle', 'scene=battle&part=2', 'scene=victory', 'scene=parent',
  'scene=sound', 'scene=blend', 'scene=picture', 'scene=pick', 'scene=alarm', 'scene=retreat', 'scene=spell', 'scene=bogus',
  'seed=abc', 'seed=-5', 'seed=1e99', 'difficulty=0', 'difficulty=9', 'difficulty=abc', 'ally=bogus', 'villain=bogus', 'ally=ellie&villain=ellie',
  'ally=none&primary=none', 'hero=evil_tiamat', 'form=bogus', 'form=lifter,warlock', 'place=bogus', 'fight=bogus', 'game=bogus', 'room=bogus', 'ending=bogus',
  'scene=battle&fetched=bogus,zzz', 'scene=battle&charged=zz', 'scene=victory&read=', 'read=cat,dog', 'prep=bogus', 'scene=room&slot=bogus', 'part=7&scene=battle',
  // Item 092: the flags added since (THE END, the warm-up's word, the short battle, the cast and pool switches).
  'scene=theend', 'scene=theend&ally=none', 'grab=cat', 'grab=bogus', 'scene=grab&grab=sheep', 'scene=battle&battle=short', 'battle=bogus', 'cast=bogus', 'games=bogus', 'scene=room&games=bogus',
  // Hunt 7 (item 116): the Shape-Shifter beside the pool switches (hunt 6's list), the story fight, the new cast.
  'room=shifter&game=word_machine', 'room=shifter&games=all', 'scene=room&slot=b&room=shifter&games=all', 'scene=room&room=shifter&difficulty=3',
  'fight=smaug_story', 'scene=battle&fight=smaug_story', 'scene=battle&part=2&fight=smaug_story', 'scene=battle&fight=smaug_story&villain=tiamat', 'scene=battle&fight=smaug_story&ally=none',
  'scene=room&room=bridge&difficulty=3',
  'scene=battle&fight=frost_clash', 'scene=battle&fight=space_race&villain=smaug', 'scene=battle&fight=magic_show', 'villain=elsa&ally=elsa', 'ally=moriarty&villain=moriarty', 'scene=house&ally=rilla&villain=ozymandias',
  // Hunt 8 (item 125): item 121's favoured words, odd values and beside the room switches.
  'words=new', 'words=', 'words=bogus,zzz', 'words=TREE,Bee', 'scene=room&room=shifter&words=new', 'scene=grab&words=new', 'scene=parent&words=new',
  // Hunt 9 (item 129): item 126's words where she meets them, the story fight drawn, item 128's widest banners.
  'scene=grab&grab=cow', 'scene=grab&grab=dad', 'scene=room&slot=a&sentence=we_need_a:mom', 'scene=room&slot=counter&sentence=scared_of_the:dad',
  'scene=battle&fetched=cow,mom,dad', 'scene=battle&part=2&fetched=dad', 'scene=victory&read=cow,mom,dad', 'seed=976&scene=battle', 'sentence=bogus', 'sentence=we_need_a:zzz',
  'scene=room&slot=a&sentence=no_match_for_the:octopus', 'scene=room&game=word_machine&words=cow',
  // Hunt 10 (item 135): item 134's ambience in its two arenas (Matt's picks, item 136); item 130's RUN and CAN; the grown-ups page without its art.
  // `fight=brawl`: an ally's fightNudge (a cook-off) would move the fight to the cook show's arena.
  'scene=battle&villain=ellie&fight=brawl', 'scene=battle&villain=rilla&fight=brawl',
  'scene=room&room=shifter&words=run,can', 'scene=room&slot=counter&words=can', 'scene=parent&ally=none',
  // Hunt 11 (item 142): the rhyme room and Charge's two words beside the room switches; the battle with Charge's runes.
  'scene=room&room=rhyme', 'scene=room&slot=b&room=rhyme', 'scene=room&room=rhyme&difficulty=3', 'room=rhyme&games=sentence', 'room=rhyme&game=word_machine',
  'scene=room&room=rhyme&words=new', 'scene=room&room=charge&difficulty=3', 'scene=battle&room=charge', 'scene=battle&part=2&room=charge', 'scene=battle&room=charge&fight=smaug_story',
  'scene=battle&charged=bat,dog', 'scene=house&ally=rilla', 'scene=house&ally=ozymandias', 'scene=house&ally=jasmine',
  // Hunt 12 (item 164): the F bridge (item 162) and item 155's ?bridge= with odd values; item 157's words; item 156's
  // summon and Comet Crash; Evil Tiamat's run-in at each part.
  'scene=room&room=bridge&bridge=frog,flag', 'scene=room&room=bridge&bridge=gift,elf&difficulty=3', 'scene=room&room=bridge&bridge=fig,bogus', 'scene=room&room=bridge&bridge=',
  'scene=room&room=bridge&bridge=fan,fox,fish,frog', 'scene=room&slot=b&room=bridge&bridge=fan', 'scene=room&room=shifter&words=pup,cub,cot,kid,dot',
  'scene=battle&villain=elsa&fight=brawl', 'scene=battle&villain=ozymandias&fight=brawl', 'scene=battle&part=2&villain=tiamat&fight=brawl', 'scene=battle&ally=tiamat&villain=smaug',
  // Hunt 16 (item 220): the magic bedrooms' flag; Evil Julia at each step, beside every way to ask for her or against her.
  'scene=bedroom&bedroom=bogus', 'scene=bedroom&bedroom=', 'scene=bedroom&bedroom=clock_tower&difficulty=3', 'bedroom=desert_palace&nojourney=1', 'scene=bedroom&bedroom=ice_palace&ally=none&villain=julia',
  'villain=julia', 'ally=julia', 'ally=julia&villain=julia', 'hero=julia&villain=julia', 'scene=battle&villain=julia', 'scene=battle&part=2&villain=julia', 'scene=battle&villain=julia&ally=none',
  'scene=battle&villain=julia&fight=brawl', 'scene=battle&villain=julia&fight=smaug_story', 'scene=battle&fight=mirror_match', 'scene=battle&fight=mirror_match&villain=smaug', 'scene=battle&part=2&villain=julia&room=charge',
  'scene=battle&villain=julia&battle=short', 'scene=house&villain=julia&ally=rilla', 'scene=house&part=2&villain=julia', 'scene=room&slot=counter&villain=julia', 'scene=victory&villain=julia', 'scene=theend&villain=julia',
];
for (const flag of flagSet ? FLAGS : []) {
  test(`qa flags ${flag}`, async ({ page }) => {
    const errors = collectErrors(page);
    // `boot` adds cast=default and games=sentence only where the flag says nothing of them.
    await boot(page, `?${flag}&qa=1`, SPEED);
    const name = `flag_${flag.replace(/[^\w]+/g, '_')}`;
    const rec = new Recorder(page, `${OUT}/flags/${name}`, 12);
    const scenes = new Set<string>();
    const end = Date.now() + FLAG_S * 1000;
    while (Date.now() < end) {
      await page.waitForTimeout(1500);
      scenes.add((await state(page)).scene);
      await press(page, 'green');
    }
    await rec.stop();
    const last = await state(page);
    if (['Boot', 'Wait'].includes(last.scene)) rec.add([{ kind: 'flag-stuck', severity: 'bug', scene: last.scene, detail: `?${flag}: still in ${last.scene} after ${FLAG_S} s`, key: `flagstuck:${flag}` }], rec.lastShot);
    rec.errors(errors, '', `?${flag}: `);
    mkdirSync(`${OUT}/flags`, { recursive: true });
    writeFileSync(`${OUT}/flags/${name}.json`, JSON.stringify({ scenario: { name, query: flag }, scenes: [...scenes], last: { scene: last.scene, step: last.step, room: last.room?.round ?? null, battle: last.battle?.phase ?? null }, shots: rec.shots, issues: [...rec.issues.values()] }, null, 1));
  });
}

/**
 * Item 080: the dev keys through a whole episode. `skip`: F2 at every step from
 * the title to the victory, then one episode played through (what the skips left
 * in the store). `auto`: F4 (and green) every second until the recap.
 */
for (const mode of flagSet ? (['skip', 'auto'] as const) : []) {
  test(`qa devkeys ${mode}`, async ({ page }) => {
    const errors = collectErrors(page);
    const sc: Scenario = { name: `devkeys_${mode}`, query: `seed=${mode === 'skip' ? 407 : 408}&games=all` };
    await boot(page, `?${sc.query}&qa=1`, SPEED);
    const dir = `${OUT}/${sc.name}`;
    const rec = new Recorder(page, dir);
    const path: string[] = [];
    let stalled: string | null = null;
    try {
      const end = Date.now() + 8 * 60_000;
      for (let n = 0; Date.now() < end; n++) {
        const s = await state(page);
        const at = `${s.scene}:${s.room?.round ?? s.battle?.phase ?? ''}`;
        if (path.at(-1) !== at) path.push(at);
        if (s.scene === 'Victory' && (mode === 'skip' || (!s.voice.busy && s.recap.length > 0))) break;
        // The recap runs on to THE END by itself (item 214), where auto's next F4 would be Dad's yes.
        if (s.scene === 'TheEnd') break;
        if (mode === 'skip') {
          await page.waitForTimeout(2500);
          // The title has no F2 (nothing to skip): green starts the episode.
          if (s.scene === 'Title') await press(page, 'green');
          else await page.keyboard.press('F2');
        } else {
          await page.keyboard.press('F4');
          await page.waitForTimeout(1000);
          if (n % 2) await press(page, 'green');
        }
      }
      if (!['Victory', 'TheEnd'].includes((await state(page)).scene)) throw new Error(`devkeys ${mode}: no victory in 8 minutes; path ${path.slice(-6).join(' > ')}`);
      if (mode === 'skip') {
        // The recap, then only Dad's 2 leaves THE END (items 082, 085, 214). The last F2 may land on
        // the victory screen a frame after it was read (the ending runs into it by itself) and skip on
        // to THE END (hunt 7's stall): from there, Dad's 2.
        // (Its trip there is a fade, and the Wait scene if THE END's art lags: give it 3 s.)
        const ended = await until(page, (st) => st.scene === 'TheEnd' && Boolean(st.theEnd?.dad), 3_000, 'a late F2').catch(() => null);
        if (ended) {
          await page.keyboard.press('Digit2');
          await until(page, (st) => st.scene === 'Title', 30_000, 'the title again');
        } else await playAgain(page, { hush: true });
        await episode(page, sc, rec);
      }
    } catch (err) {
      stalled = await rec.stall(err, sc.name);
    }
    await rec.stop();
    rec.errors(errors, '');
    rec.wholeLog(await qaSince(page, 0));
    const last = await state(page);
    writeFileSync(`${OUT}/${sc.name}.json`, JSON.stringify({ scenario: sc, stalled, path, progress: last.progress, read: last.episode.read, shots: rec.shots, issues: [...rec.issues.values()] }, null, 1));
  });
}
