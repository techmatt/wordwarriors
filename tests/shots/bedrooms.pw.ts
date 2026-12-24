/**
 * The picker cards of the magic bedrooms (item 215): each look of each room as it is in the
 * game, its bed, door and showpiece together. Not a test; run it with
 *   npm run art:bedroom -- --cards [<room>…]
 * which sets `BEDROOM_CARDS` (the round) and writes the picker's manifest after it.
 *
 * Nothing is installed: the look's pictures and measures are handed to the page in place of the
 * game's own, and the villain's mood stays out, so a card shows the room and nothing else. A card is
 * the room at rest (she is up, the door is there), and below it her asleep and two moments of play.
 */

import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { test, type Page } from '@playwright/test';
import sharp from 'sharp';

import { BEDROOMS, type ShowKind } from '../../content/house/bedrooms';
import { cardFile, cardLooks, gamePicture, needed, readMeasures } from '../../tools/art/bedroom';
import { boot, place, press, stick, until } from '../harness';

const ROUND = process.env.BEDROOM_CARDS ?? '';
const ONLY = process.env.BEDROOM_CARDS_ROOMS?.split(',').filter(Boolean) ?? [];

/** Two moments of each showpiece: the spot pressed, which press of the visit it is, how long after it (ms), and where she steers meanwhile. */
const MOMENTS: Record<ShowKind, { spot: string; press: number; after: number; steer?: [number, number] }[]> = {
  snow_globe: [{ spot: 'globe', press: 4, after: 1500 }, { spot: 'globe', press: 5, after: 1300 }],
  cauldron: [{ spot: 'cauldron', press: 1, after: 1700 }, { spot: 'cauldron', press: 3, after: 1600 }],
  robot: [{ spot: 'robot', press: 3, after: 1300 }, { spot: 'robot', press: 6, after: 1200 }],
  egg: [{ spot: 'egg', press: 4, after: 900 }, { spot: 'egg', press: 6, after: 1500 }],
  jetpack: [{ spot: 'jetpack', press: 1, after: 2200, steer: [-0.7, -0.7] }, { spot: 'jetpack', press: 3, after: 2400, steer: [0.8, -0.6] }],
  vine: [{ spot: 'vine', press: 2, after: 1300 }, { spot: 'vine', press: 3, after: 2100 }],
  carpet: [{ spot: 'carpet', press: 1, after: 2200, steer: [-0.7, -0.5] }, { spot: 'lamp_magic', press: 2, after: 1500 }],
  clock: [{ spot: 'clock', press: 1, after: 1000 }, { spot: 'clock', press: 3, after: 1000 }],
};

const W = 1200;
const H = 675;
const GAP = 6;

async function wear(page: Page, room: string, look: number): Promise<void> {
  const b = BEDROOMS.find((r) => r.id === room)!;
  const at = (await readMeasures(ROUND))[`${room}-${look}`] ?? {};
  const art = new Map(await Promise.all(needed(b, look, false, ROUND).map(async ([id, f]) => [id, await gamePicture(id, f)] as const)));
  const js = (body: string) => ({ contentType: 'text/javascript', body });
  await page.route('**/art/*.png*', async (r) => {
    const png = art.get(path.basename(new URL(r.request().url()).pathname, '.png'));
    await (png ? r.fulfill({ contentType: 'image/png', body: png }) : r.continue());
  });
  await page.route('**/content/house/bedroomLooks.ts*', (r) => r.fulfill(js(`export const BEDROOM_LOOKS = ${JSON.stringify({ [room]: { look, picked: false, at } })};`)));
  await page.route('**/src/world/houseMood.ts*', (r) => r.fulfill(js('export const roomSeed = () => 1; export const applyHouseMood = () => ({ revealed: Promise.resolve() });')));
}

test.skip(!ROUND, 'npm run art:bedroom -- --cards');
// One file is one worker's unless told.
test.describe.configure({ mode: 'parallel' });

for (const b of BEDROOMS.filter((r) => r.show && ROUND && (!ONLY.length || ONLY.includes(r.id)))) {
  for (const look of ROUND ? cardLooks(b, ROUND) : []) {
    test(`${b.id} look ${look}`, async ({ page }) => {
      await wear(page, b.id, look);
      const shot = () => page.screenshot({ type: 'png' });
      await boot(page, `?scene=bedroom&bedroom=${b.id}&nojourney=1`, 2);
      await until(page, (s) => s.room?.scene === 'Bedroom', 30_000, 'the bedroom');
      await page.waitForTimeout(600);
      const asleep = await shot();
      await until(page, (s) => s.room?.round === 'bedroom:door' && !s.room.locked, 60_000, 'the door');
      // A step puts the stick hint away; then somewhere with nothing in reach.
      await stick(page, 1, 0, 250);
      await place(page, 385, 565);
      // The last line's box is gone by then.
      await page.waitForTimeout(3500);
      const rest = await shot();
      const play: Buffer[] = [];
      let n = 0;
      for (const m of MOMENTS[b.show!.kind]) {
        while (n < m.press) {
          n++;
          const s = await until(page, (st) => !st.room!.bedroom!.busy && st.room!.spots.some((x) => x.id === m.spot), 40_000, `${m.spot} for press ${n}`);
          const sp = s.room!.spots.find((x) => x.id === m.spot)!;
          await place(page, sp.x, sp.y + 40);
          await press(page, 'green');
          if (n < m.press) await page.waitForTimeout(150);
        }
        // At real speed the picture would be half a ride later on a slow machine: the wait is the game's own ms.
        if (m.steer) await stick(page, ...m.steer);
        await page.waitForTimeout(m.after / 2);
        play.push(await shot());
        if (m.steer) await stick(page, 0, 0);
      }
      const w = Math.round((W - 2 * GAP) / 3);
      const h = Math.round((w * 9) / 16);
      const small = await Promise.all([asleep, ...play].map((p) => sharp(p).resize(w, h).toBuffer()));
      const out = cardFile(b.id, look, ROUND);
      mkdirSync(path.dirname(out), { recursive: true });
      await sharp({ create: { width: W, height: H + GAP + h, channels: 3, background: '#ffffff' } })
        .composite([{ input: await sharp(rest).resize(W, H).toBuffer(), left: 0, top: 0 }, ...small.map((input, i) => ({ input, left: i * (w + GAP), top: H + GAP }))])
        .png({ palette: true, quality: 90 })
        .toFile(out);
    });
  }
}
