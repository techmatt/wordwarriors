/**
 * Hunt 16's bedroom player (`QA_SET=hunt16`, `-g "qa bedroom"`): a child who plays in the room instead of leaving it.
 *
 * `qa bedroom <room>`: a dozen presses of the showpiece, a toy pressed in the middle of each, then every toy alone.
 * `qa bedmash <room>`: a minute of green, blue, red, yellow and the stick at random places, a grown-ups visit in the
 * middle, then hands off. Both end with the door. Beside the recorder's usual checks, bugs: `bed-loose` (something not
 * back in its place once the room is quiet: `room.bedroom.loose`), `bed-dead` (a green a ready showpiece or toy never
 * took), `bed-hero-off` (she is off the screen); a look: `bed-face-covered` (something drawn over the head of whoever is
 * talking).
 */

import { writeFileSync } from 'node:fs';

import { test, type Page } from '@playwright/test';

import { BEDROOMS } from '../../content/house/bedrooms';
import { GAME_HEIGHT, GAME_WIDTH } from '../../src/config';
import { seededRand } from '../../src/rules/random';
import { SPEED, boot, collectErrors, place, press, state, stick, toParentAndBack, until, type WWState } from '../harness';
import { area, inter, type Issue } from './checks';
import { qaLayout, qaSince } from './probe';
import { OUT, Recorder } from './recorder';
import { hunt16 } from './scenarios';

/** Who is in the room: small, giant, winged, a snake and grown-ups, under different villains' moods. */
const CASTS = [
  'ally=ellie&villain=tiamat&secondary=1', 'ally=kronos&villain=julia&secondary=1', 'ally=smaug&villain=elsa', 'ally=jormungandr&villain=rilla&secondary=1', 'ally=meryl&villain=bavmorda',
  'ally=dada_jason&villain=julia', 'ally=tiamat&villain=scar&secondary=1', 'ally=none&villain=moriarty&secondary=1', 'ally=rilla&villain=smaug&secondary=1',
];
const QUIET_MS = 14_000;

type Bed = NonNullable<NonNullable<WWState['room']>['bedroom']>;
const bedOf = (s: WWState): Bed | undefined => (s.scene === 'Bedroom' ? s.room?.bedroom : undefined);
/** Game-clock ms, as real ones. */
const pause = (page: Page, ms: number) => page.waitForTimeout(ms / SPEED);

class Watch {
  constructor(
    private readonly page: Page,
    private readonly rec: Recorder,
    private readonly room: string,
  ) {}

  bug(kind: string, detail: string, severity: Issue['severity'] = 'bug'): void {
    this.rec.add([{ kind, severity, scene: 'Bedroom', detail: `${this.room}: ${detail}`, key: `${kind}:${this.room}:${detail.replace(/-?\d+/g, 'n')}` }], this.rec.lastShot);
  }

  /** A shot of what is going on, and whether anything hides a talker's face or has sent her off the screen. */
  async look(label: string): Promise<void> {
    await this.rec.capture(label);
    const [s, l] = [await state(this.page), await qaLayout(this.page)];
    const bed = bedOf(s);
    if (!bed) return;
    const talking = s.voice.speaking ?? '';
    for (const p of bed.people) {
      if (!talking) break;
      const own = l.images.find((i) => i.scene === 'Bedroom' && i.key === p.id);
      if (!own) continue;
      const [x0, y0, x1, y1] = own.b;
      const head: [number, number, number, number] = [x0 + (x1 - x0) * 0.25, y0, x1 - (x1 - x0) * 0.25, y0 + (y1 - y0) * 0.4];
      for (const i of l.images) if (i.scene === 'Bedroom' && i.depth > own.depth && i.key !== p.id && !/^(fx|particle|__)/.test(i.key) && inter(i.b, head) / area(head) > 0.45) this.bug('bed-face-covered', `${i.key} over ${p.id}'s head`, 'look');
    }
    for (const h of l.heroes ?? []) if (h.scene === 'Bedroom' && (h.b[2] < 30 || h.b[0] > GAME_WIDTH - 30 || h.b[3] < 30 || h.b[1] > GAME_HEIGHT - 30)) this.bug('bed-hero-off', `she is at ${h.b.join(',')} (${bed.state})`);
  }

  /** Hands off: everything goes back to its place. */
  async quiet(after: string): Promise<void> {
    await stick(this.page, 0, 0);
    // Away from every toy, so none is grown by her standing at it.
    await place(this.page, 700, 505);
    await until(this.page, (s) => { const b = bedOf(s); return Boolean(b && !b.busy && !b.riding && b.toys.every((t) => !t.busy)); }, 40_000, `quiet after ${after}`);
    await pause(this.page, QUIET_MS);
    const loose = bedOf(await state(this.page))?.loose ?? [];
    if (loose.length) await this.rec.capture(`loose_${after}`);
    for (const x of loose) this.bug('bed-loose', `${x} (after ${after})`);
  }
}

const SHOW: Record<string, string[]> = { snow_globe: ['globe'], cauldron: ['cauldron'], robot: ['robot'], egg: ['egg'], jetpack: ['jetpack'], vine: ['vine'], carpet: ['carpet', 'lamp_magic'], clock: ['clock'] };

/** Green just in front of `id`; false when the room was not ready for it. */
async function poke(page: Page, id: string): Promise<boolean> {
  const find = (s: WWState) => s.room?.spots.find((x) => x.id === id);
  // A showpiece's spot is listed again a frame after its show ends.
  const spot = find(await until(page, (s) => Boolean(find(s)), 500, id).catch(() => state(page)));
  if (!spot) return false;
  // Or the last ride's steering walks her off again.
  await stick(page, 0, 0);
  await place(page, spot.x, Math.min(700, spot.y + 20));
  await press(page, 'green');
  return true;
}

async function leave(page: Page): Promise<void> {
  await until(page, (s) => s.room?.round === 'bedroom:door' && !bedOf(s)?.riding, 60_000, 'the door');
  for (let i = 0; i < 5 && (await state(page)).scene === 'Bedroom'; i++) {
    await poke(page, 'door');
    await page.waitForTimeout(700);
  }
  await until(page, (s) => s.scene !== 'Bedroom', 20_000, 'out of the door');
}

/** One room played by `play`, its JSON as every scenario's. */
async function session(page: Page, name: string, query: string, play: (rec: Recorder, w: Watch) => Promise<void>): Promise<void> {
  const errors = collectErrors(page);
  await boot(page, `?${query}&qa=1`, SPEED);
  const rec = new Recorder(page, `${OUT}/${name}`);
  let stalled: string | null = null;
  try {
    await until(page, (s) => bedOf(s)?.asleep === false, 60_000, 'out of bed');
    await play(rec, new Watch(page, rec, name));
    await leave(page);
  } catch (err) {
    stalled = await rec.stall(err, name, 'Bedroom');
  }
  await rec.stop();
  rec.errors(errors, 'Bedroom');
  const q = await qaSince(page, 0);
  rec.wholeLog(q);
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ scenario: { name, query }, stalled, shots: rec.shots, frames: q.frames, said: q.voice.map((v) => v.id), issues: [...rec.issues.values()] }, null, 1));
}

BEDROOMS.forEach((b, n) => {
  if (!hunt16) return;
  const query = `scene=bedroom&bedroom=${b.id}&${CASTS[n % CASTS.length]}&seed=${1650 + n}`;
  const toys = b.objects.map((o) => o.id);

  test(`qa bedroom ${b.id}`, async ({ page }) => {
    await session(page, `bed_${b.id}`, query, async (rec, w) => {
      const spots = b.show ? SHOW[b.show.kind]! : [];
      const ready = (s: WWState) => Boolean(bedOf(s) && !bedOf(s)!.busy && !bedOf(s)!.riding);
      const turns = spots.length ? 12 * spots.length : 0;
      for (let i = 0; i < turns; i++) {
        const id = spots[i % spots.length]!;
        const s = await until(page, ready, 40_000, `${id} ready`);
        const was = bedOf(s)!.turn;
        await poke(page, id);
        await until(page, (x) => (bedOf(x)?.turn ?? was + 1) > was, 2500, 'taken').catch(() => w.bug('bed-dead', `${id}'s press ${i + 1} not taken (${bedOf(s)!.state})`));
        // In the thick of it: a shot, a toy, a shot.
        await pause(page, 700 + (i % 3) * 500);
        const mid = bedOf(await state(page))!;
        await w.look(`show${i}_${mid.state.replace(/\W+/g, '-')}`);
        if (mid.riding) await stick(page, i % 2 ? 0.9 : -0.7, -0.6, 900 / SPEED);
        else await poke(page, toys[i % toys.length]!);
        await pause(page, 900);
        await w.look(`with_${toys[i % toys.length]}`);
      }
      await w.quiet('the show');
      for (const id of toys) {
        for (let k = 0; k < 2; k++) {
          await until(page, (s) => bedOf(s)?.toys.find((t) => t.id === id)?.busy === false, 20_000, `${id} ready`);
          await poke(page, id);
          await until(page, (s) => bedOf(s)?.toys.find((t) => t.id === id)?.busy !== false, 1500, 'taken').catch(() => w.bug('bed-dead', `${id} not taken`));
          await pause(page, 600);
          if (!k) await w.look(`toy_${id}`);
        }
      }
      await w.quiet('the toys');
      void rec;
    });
  });

  test(`qa bedmash ${b.id}`, async ({ page }) => {
    await session(page, `bedmash_${b.id}`, query, async (_rec, w) => {
      const rand = seededRand(1700 + n);
      const all = [...toys, ...(b.show ? [...SHOW[b.show.kind]!, ...SHOW[b.show.kind]!, ...SHOW[b.show.kind]!] : [])];
      const mash = async (gameMs: number) => {
        const end = Date.now() + gameMs / SPEED;
        for (let i = 0; Date.now() < end; i++) {
          const s = await state(page);
          if (s.scene !== 'Bedroom') return;
          if (!bedOf(s)?.riding && rand() < 0.7) await poke(page, all[Math.floor(rand() * all.length)]!);
          else await press(page, ['green', 'green', 'blue', 'red', 'yellow'][Math.floor(rand() * 5)]!);
          if (rand() < 0.3) await stick(page, rand() * 2 - 1, rand() * 2 - 1);
          await pause(page, 100 + rand() * 500);
          if (i % 12 === 5) await w.look(`mash${i}`);
        }
      };
      await mash(60_000);
      await w.quiet('mashing');
      await toParentAndBack(page);
      await until(page, (s) => bedOf(s)?.asleep === false, 60_000, 'out of bed again');
      await mash(15_000);
      await w.quiet('mashing again');
    });
  });
});
