/**
 * Hunt 14's own probes beside its scenarios (`QA_SET=hunt14`): help at every waiting choice (`qa help`), every new
 * villain's fight against every kind of ally (`qa fight`), every word that leaves a status in every fight style (`qa status`).
 */

import { writeFileSync } from 'node:fs';

import { test } from '@playwright/test';

import { BANK_BY_WORD } from '../../content/phonics/bank';
import { EFFECT_BY_WORD } from '../../content/phonics/effects';
import { SPEED, boot, castLands, choose, collectErrors, inTheFight, place, playBattle, press, seedProgress, slideAcross, state, until, type WWState } from '../harness';
import { qaSince } from './probe';
import { OUT, Recorder } from './recorder';
import { hunt14, seededProgress } from './scenarios';

/** The families of sound a hint may play: a letter's sound, or (the rhyme room's miss) a word she may hear. */
const HELPS = /^(letter_|word_)|x_name/;

/**
 * Hunt 14: help at every waiting choice. Each game at difficulty 2, every ramp recorded at level 2: at each round her yellow, then a wrong answer, must each sound something out before she is asked
 * again, else `no-help` (the Stretchy Bridge's silent stones had neither). `QA_SET=hunt14`, `-g "qa help"`.
 */
const HELP_ROOMS: Record<string, string> = {
  bridge: 'scene=room&slot=a&room=bridge',
  shifter: 'scene=room&slot=a&room=shifter',
  rhyme: 'scene=room&slot=a&room=rhyme',
  machine: 'scene=room&slot=a&game=word_machine',
  sentence: 'scene=room&slot=a&games=sentence',
  attic: 'scene=room&slot=counter',
  hall: 'scene=grab',
};
for (const [name, query] of Object.entries(HELP_ROOMS)) {
  if (!hunt14) break;
  test(`qa help ${name}`, async ({ page }) => {
    const errors = collectErrors(page);
    await seedProgress(page, seededProgress('level2'));
    await boot(page, `?${query}&seed=1450&difficulty=2&qa=1`, SPEED);
    const rec = new Recorder(page, `${OUT}/help_${name}`);
    const asked = (s: WWState) => Boolean(s.room && !s.room.locked && (s.room.spots.some((x) => x.correct === true) || s.room.bridge?.phase === 'slide' || s.room.sentence?.pass === 'read'));
    const levels: (number | undefined)[] = [];
    let stalled: string | null = null;
    try {
      const first = await until(page, asked, 60_000, `${name}'s first choice`);
      const scene = first.scene;
      const seen = new Set<string>();
      /** What was said while `act` played out and the room asked again. */
      const heard = async (act: () => Promise<unknown>): Promise<string[]> => {
        const t0 = (await qaSince(page, 0)).now;
        await act();
        await page.waitForTimeout(500);
        await until(page, (s) => s.scene !== scene || asked(s), 60_000, 'asked again');
        return (await qaSince(page, t0)).voice.map((v) => v.id);
      };
      const check = (what: string, round: string, said: string[], little?: string) => {
        // A little word is said whole again, never sounded out (docs/rulings.md).
        if (!said.some((id) => HELPS.test(id) || (little && id.endsWith(`_find_move_${little}`)))) rec.add([{ kind: 'no-help', severity: 'bug', scene, detail: `${round}: ${what} sounds nothing out (${said.join(', ') || 'silence'})`, key: `nohelp:${name}:${what}` }], rec.lastShot);
      };
      for (;;) {
        const s = await until(page, (x) => x.scene !== scene || asked(x), 90_000, `${name}'s next choice`);
        if (s.scene !== scene || s.room?.round === 'entry:door') break;
        const round = `${s.room!.round}`;
        // The warm-up asks for two words under one round name (item 207).
        const asking = s.room!.grab ? `${round}:${s.room!.grab.word}` : round;
        if (seen.has(asking)) throw new Error(`${asking} asked again after its right answer`);
        seen.add(asking);
        const little = s.room!.sentence?.gap?.word;
        if (s.room!.sentence?.pass === 'read') {
          await press(page, 'green');
          await until(page, (x) => x.room?.sentence?.pass === 'find' && !x.room.locked, 60_000, 'the pictures awake');
        }
        levels.push(s.room!.bridge?.level ?? s.room!.shifter?.level ?? s.room!.rhyme?.level);
        const wrong = () => state(page).then((x) => x.room!.spots.find((p) => p.correct === false && p.id !== 'door')!);
        // A stone is sounded by standing at it (the fix-it beat, the machine's tiles).
        const stone = s.room!.shifter?.beat === 'fix' || s.room!.machine ? await wrong() : null;
        if (stone) {
          await place(page, stone.x, stone.y + 12);
          await page.waitForTimeout(150);
        }
        // Not over the word's own sounds: yellow adds nothing to those (hunt 15).
        await until(page, (x) => x.scene !== scene || (asked(x) && !x.voice.busy), 60_000, 'quiet');
        await page.waitForTimeout(200);
        check('yellow', round, await heard(() => press(page, 'yellow')), little);
        if (s.room!.bridge) await slideAcross(page);
        const picked = await until(page, (x) => Boolean(x.room && !x.room.locked && x.room.spots.some((p) => p.correct === true)), 60_000, 'something to pick').then(wrong);
        // A press the room never took is the probe's (or a dropped green), not a miss without help: said apart.
        const misses = () => state(page).then((x) => x.room?.rhyme?.misses ?? x.room?.shifter?.misses ?? null);
        const before = await misses();
        const said = await heard(() => choose(page, picked.id));
        if (!said.length && before !== null && (await misses()) === before) {
          const at = await state(page);
          rec.add([{ kind: 'green-ignored', severity: 'look', scene, detail: `${round}: green at ${picked.id} (${Math.round(picked.x)},${Math.round(picked.y)}) from ${JSON.stringify(at.room?.player)} did nothing`, key: `ignored:${name}` }], rec.lastShot);
          check('a miss', round, await heard(() => choose(page, picked.id)), little);
        } else check('a miss', round, said, little);
        if (s.room!.bridge) await slideAcross(page);
        await choose(page);
        await until(page, (x) => x.scene !== scene || !asked(x) || x.room?.round !== round, 60_000, `${round} answered`);
      }
    } catch (err) {
      stalled = await rec.stall(err, name);
    }
    await rec.stop();
    rec.errors(errors, '');
    const q = await qaSince(page, 0);
    writeFileSync(`${OUT}/help_${name}.json`, JSON.stringify({ scenario: { name: `help_${name}`, query }, stalled, levels, shots: rec.shots, said: q.voice.map((v) => v.id), issues: [...rec.issues.values()] }, null, 1));
  });
}

/**
 * Hunt 14: every new villain's own fight against every kind of ally, both parts, the battle alone: small, a grown-up,
 * a giant, a big flyer, a rider, a broom, a snake, nobody. A shot every `BEAT_MS` besides the usual moments, since a
 * stage's beats are silent. Every other battle answers wrong first. `QA_SET=hunt14`, `-g "qa fight"`.
 */
const FIGHT_VILLAINS = ['jasmine', 'seraphina', 'anna', 'meryl', 'scar', 'kronos', 'rilla'];
const FIGHT_ALLIES = ['ellie', 'dada_matt_lifter', 'kronos', 'smaug', 'meryl', 'bavmorda', 'jormungandr', 'none'];
const BEAT_MS = 700;
FIGHT_VILLAINS.forEach((villain, v) => {
  if (!hunt14) return;
  FIGHT_ALLIES.forEach((ally, a) => {
    if (ally === villain) return;
    test(`qa fight ${villain} ${ally}`, async ({ page }) => {
      const errors = collectErrors(page);
      const name = `fight_${villain}_${ally}`;
      const rec = new Recorder(page, `${OUT}/${name}`);
      rec.beatMs = BEAT_MS;
      let stalled: string | null = null;
      const parts: unknown[] = [];
      for (const part of [1, 2]) {
        try {
          await boot(page, `?scene=battle&part=${part}&villain=${villain}&ally=${ally}&seed=${1500 + v * 10 + a}&games=all&qa=1`, SPEED);
          rec.reloaded();
          await until(page, (s) => s.scene === 'Battle' && s.battle?.part === part, 60_000, `battle ${part}`);
          await playBattle(page, part, (v + a + part) % 2 === 0);
          const s = await state(page);
          parts.push({ part, fight: rec.fight, frames: (await qaSince(page, 0)).frames, next: s.scene });
        } catch (err) {
          stalled = await rec.stall(`part ${part}: ${String(err)}`, `${name}:${part}`, 'Battle');
        }
      }
      await rec.stop();
      rec.errors(errors, 'Battle');
      writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ scenario: { name, query: `villain=${villain}&ally=${ally}` }, stalled, parts, choices: rec.choices, shots: rec.shots, issues: [...rec.issues.values()] }, null, 1));
    });
  });
});

/**
 * Hunt 14: every word whose effect leaves a status (FREEZE, SMOKE, SHRINK...), cast at a super's power in every fight
 * style: the villain must show one, wherever the two stand (Matt's planner: a word she read always shows what it does).
 * The choices are answered as they open and the words cast in every stretch of fight between them, both parts (since item
 * 207 the first choice opens straight after the intro). A cast one cuts into is tried again. `status-missed` and
 * `status-untried` (a word never cast: nothing was checked), bugs. `QA_SET=hunt14`, `-g "qa status"`.
 */
const STATUS_WORDS = Object.keys(EFFECT_BY_WORD).filter((w) => EFFECT_BY_WORD[w]!.ability.status && !BANK_BY_WORD[w]?.stored);
const OWN_FIGHT: Record<string, string> = { carpet_race: 'jasmine', dragon_tug: 'seraphina', snowball_fight: 'anna', archery_contest: 'meryl', lights_out: 'scar', titan_showdown: 'kronos', sea_tug: 'jormungandr', frost_clash: 'elsa', space_race: 'ozymandias', car_chase: 'rilla' };
const STATUS_FIGHTS = ['brawl', 'sky_race', 'spell_clash', 'magic_show', 'cook_off', ...Object.keys(OWN_FIGHT)];
for (const fight of STATUS_FIGHTS) {
  if (!hunt14) break;
  test(`qa status ${fight}`, async ({ page }) => {
    const errors = collectErrors(page);
    const name = `status_${fight}`;
    const rec = new Recorder(page, `${OUT}/${name}`);
    let left = [...STATUS_WORDS];
    for (let round = 0; round < 12 && left.length; round++) {
      await boot(page, `?scene=battle&part=${1 + (round % 2)}&nojourney=1&villain=${OWN_FIGHT[fight] ?? 'tiamat'}&fight=${fight}&ally=smaug&seed=${round + 3}&qa=1`, 4);
      rec.reloaded();
      await until(page, (s) => s.scene === 'Battle' && Boolean(s.battle), 60_000, 'the battle');
      await inTheFight(page, async () => {
        const w = left[0]!;
        const end = await castLands(page, w, 2.4, EFFECT_BY_WORD[w]!.ability.status!);
        if (end === 'cut') return false;
        left = left.filter((x) => x !== w);
        if (end === 'missed') {
          await rec.capture(`no_${w}`);
          rec.add([{ kind: 'status-missed', severity: 'bug', scene: 'Battle', detail: `SUPER ${w.toUpperCase()} left nothing on the villain (${fight})`, key: `status:${fight}:${w}` }], rec.lastShot);
        }
        return !left.length;
      });
    }
    if (left.length) rec.add([{ kind: 'status-untried', severity: 'bug', scene: 'Battle', detail: `never cast in ${fight}: ${left.join(', ')}`, key: `untried:${fight}` }]);
    await rec.stop();
    // The hook casts words this battle never drew, so their pictures were never asked for: no finding. Nor is a thrown
    // thing's word beside its picture (`giveaway`): with no house before it, the checker cannot know she read it.
    rec.errors(errors.filter((x) => !x.startsWith('art: not ready pic_')), 'Battle');
    writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ scenario: { name, query: `fight=${fight}` }, stalled: null, shots: rec.shots, issues: [...rec.issues.values()].filter((x) => x.kind !== 'art-late' && x.kind !== 'giveaway') }, null, 1));
  });
}
