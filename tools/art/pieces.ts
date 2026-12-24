/**
 * A drawing of several things side by side, cut into its pieces: a magic
 * bedroom's bed and showpiece (`art:freeform`'s `pieces`, `art:bedroom`).
 */

import sharp from 'sharp';

interface Group {
  px: number[];
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** The connected areas of a mask over 30 pixels, each with its box. */
function areas(mask: Uint8Array, w: number, h: number): Group[] {
  const seen = new Uint8Array(w * h);
  const out: Group[] = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || seen[s]) continue;
    const g: Group = { px: [s], x0: w, x1: 0, y0: h, y1: 0 };
    seen[s] = 1;
    for (let at = 0; at < g.px.length; at++) {
      const i = g.px[at]!;
      const x = i % w;
      const y = (i - x) / w;
      g.x0 = Math.min(g.x0, x);
      g.x1 = Math.max(g.x1, x);
      g.y0 = Math.min(g.y0, y);
      g.y1 = Math.max(g.y1, y);
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1])
        if (j >= 0 && mask[j] && !seen[j]) {
          seen[j] = 1;
          g.px.push(j);
        }
    }
    if (g.px.length > 30) out.push(g);
  }
  return out;
}

/** The `count` things drawn side by side in a keyed picture, left to right; specks go with the thing nearest them. */
export async function cutPieces(png: Buffer, count: number): Promise<Buffer[]> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3]! > 24) mask[i] = 1;
  const groups = areas(mask, w, h);
  const gap = (a: Group, b: Group) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
  while (groups.length > count) {
    const small = groups.reduce((p, q) => (q.px.length < p.px.length ? q : p));
    groups.splice(groups.indexOf(small), 1);
    const near = groups.reduce((p, q) => (gap(q, small) < gap(p, small) ? q : p));
    for (const i of small.px) near.px.push(i);
    near.x0 = Math.min(near.x0, small.x0);
    near.x1 = Math.max(near.x1, small.x1);
    near.y0 = Math.min(near.y0, small.y0);
    near.y1 = Math.max(near.y1, small.y1);
  }
  if (groups.length !== count) throw new Error(`${groups.length} things in the drawing, not ${count}`);
  groups.sort((a, b) => a.x0 + a.x1 - b.x0 - b.x1);
  return Promise.all(
    groups.map((g) => {
      const one = Buffer.alloc(w * h * 4);
      for (const i of g.px) data.copy(one, i * 4, i * 4, i * 4 + 4);
      return sharp(one, { raw: { width: w, height: h, channels: 4 } })
        .extract({ left: g.x0, top: g.y0, width: g.x1 - g.x0 + 1, height: g.y1 - g.y0 + 1 })
        .png()
        .toBuffer();
    }),
  );
}
