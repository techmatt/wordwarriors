/**
 * The dragon's egg: it wobbles, cracks a little more each press, and a baby
 * dragon bursts out and follows her round the room. After that the nest calls
 * the dragon to a new trick each time: hearts of smoke, a flight round the
 * room, toasting marshmallows, a shower of treasure.
 */

import Phaser from 'phaser';

import { bedsetArt } from '../../../content/house/bedrooms';
import { sfxBoom, sfxFanfare, sfxFire, sfxHit, sfxKnock, sfxNote, sfxPoof, sfxShout, sfxSummon, sfxTwinkle, sfxWhoosh } from '../../audio/sfx';
import { DEPTH } from '../../config';
import { burst, shake, shockwave, squash } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import type { Spot } from '../RoomScene';
import { Follower, Showpiece, lerp, rnd, run, smooth, type Point } from './show';
import { gameNow } from '../../menu/pause';

const TRICKS = ['hearts', 'fly', 'toast', 'treasure'] as const;
type Trick = (typeof TRICKS)[number];
/** Presses until it hatches: a wobble, three cracks, out. */
const HATCH = 5;

export class Egg extends Showpiece {
  private nest!: Spot;
  private img!: Phaser.GameObjects.Image;
  private cracks!: Phaser.GameObjects.Graphics;
  private dragon: Follower | null = null;
  private knockIn = 3;
  private what: Trick | 'egg' | 'hatched' = 'egg';
  /** The shell, from the picture's feet: its middle, half width, top and the line it opens at. */
  private shell = { x: 0, half: 0, top: 0, open: 0 };

  build(): void {
    const { r, scene } = this;
    this.img = r.piece('egg');
    this.cracks = scene.add.graphics();
    this.nest = r.spot('egg', r.show.x, r.show.y, [this.img, this.cracks]);
    const [mid, half, top, open] = r.at.shell;
    const { displayWidth: w, displayHeight: h } = this.img;
    this.shell = { x: (mid - 0.5) * w, half: half * w, top: (top - 1) * h, open: (open - 1) * h };
  }

  press(): void {
    const n = this.turn++;
    if (n < HATCH - 1) this.crack(n);
    else if (n === HATCH - 1) this.hatch();
    else this.trick(TRICKS[(n - HATCH) % TRICKS.length]!);
  }

  private rock(ms: number, by: number): void {
    const { nest, scene } = this;
    run(scene, ms, (k) => nest.obj.setAngle(Math.sin(k * Math.PI * 6) * by * (1 - k)), () => nest.obj.setAngle(0));
  }

  /** The points of the crack round the egg, left to right along the line it opens at. */
  private zigzag(): Point[] {
    const { x, half, open } = this.shell;
    return Array.from({ length: 13 }, (_, i) => ({ x: x + half * (-1 + (i * 2) / 12) * 0.98, y: open + (i % 2 ? -13 : 13) * (i === 0 || i === 12 ? 0.2 : 1) }));
  }

  private crack(n: number): void {
    const { scene, r } = this;
    const at = { x: r.show.x + this.shell.x, y: r.show.y + this.shell.open };
    this.rock(850 + n * 120, 7 + n * 3);
    this.beats(3, 150, (i) => sfxKnock(250 + i * 40 + n * 50));
    const z = this.zigzag();
    if (n > 0) {
      sfxHit(n);
      shake(scene, 1 + n * 0.7, 200);
      // From the middle out, further round each time.
      const reach = [0, 2, 4, 6][n]!;
      const line = z.slice(6 - reach, 7 + reach);
      const light = n === 3 ? 0xfff2a0 : 0xffffff;
      const g = this.cracks.clear();
      for (const [w, c, a] of [[9, light, 0.55], [5, 0x3a2010, 1]] as const) {
        g.lineStyle(w, c, a).beginPath().moveTo(line[0]!.x, line[0]!.y);
        for (const p of line.slice(1)) g.lineTo(p.x, p.y);
        g.strokePath();
        // And little ones running up and down from it.
        line.forEach((p, i) => i % 3 === 1 && g.lineBetween(p.x, p.y, p.x + (i % 2 ? 9 : -9), p.y - 16 - n * 7));
        line.forEach((p, i) => i % 4 === 2 && g.lineBetween(p.x, p.y, p.x + 8, p.y + 12 + n * 5));
      }
      for (let i = 0; i < n; i++) this.after(i * 130, () => burst(scene, at.x + rnd(-60, 60), at.y, { count: 16, texture: TEX.square, colors: [0xffffff, ...r.show.colors], speed: 330, gravity: 800, blend: false }));
      shockwave(scene, at.x, at.y, 0xffe27a, 160 + n * 110, 480);
    }
    // The room jumps with it, higher each time.
    r.crowd().forEach((o, i) => o.jump(16 + n * 14 + (i % 3) * 8, 130, i * 18));
    // Somebody in there is getting excited.
    this.after(420, () => { sfxShout(2 + n * 0.12); this.drift(['❗', '💛', '⭐', '✨'][n]!, at.x + 90, at.y - 90, 50); });
    if (n === 3) this.after(500, () => burst(scene, at.x, at.y, { count: 40, colors: [0xfff2a0, 0xffffff], speed: 300, gravity: 0 }));
    this.hold(900 + n * 100);
  }

  /** The two halves of the picture, cut along the zigzag: the lid flies off, the nest and the lower shell stay. */
  private halves(): [string, string] {
    const { scene, r, img } = this;
    const key = bedsetArt(r.spec.id, 'egg');
    const src = scene.textures.get(key).getSourceImage() as HTMLImageElement;
    const s = img.scale;
    const w = src.width;
    const h = src.height;
    const line = this.zigzag().map((p) => ({ x: p.x / s + w / 2, y: p.y / s + h }));
    const names: [string, string] = [`${key}_lid`, `${key}_cup`];
    names.forEach((name, i) => {
      if (scene.textures.exists(name)) return;
      const t = scene.textures.createCanvas(name, w, h)!;
      const c = t.getContext();
      c.beginPath();
      // The lid is only the shell above the line; the cup is all the rest, straw at the sides and all.
      if (i === 0) {
        c.moveTo(line[0]!.x - 4, line[0]!.y);
        for (const p of line) c.lineTo(p.x, p.y);
        c.lineTo(line[12]!.x + 4, 0);
        c.lineTo(line[0]!.x - 4, 0);
      } else {
        c.moveTo(0, line[0]!.y);
        for (const p of line) c.lineTo(p.x, p.y);
        c.lineTo(w, line[12]!.y);
        c.lineTo(w, h);
        c.lineTo(0, h);
      }
      c.closePath();
      c.save();
      c.clip();
      c.drawImage(src, 0, 0);
      c.restore();
      // A broken edge, inked like the rest of the picture.
      c.lineWidth = 5;
      c.lineJoin = 'round';
      c.strokeStyle = '#3a2010';
      c.beginPath();
      c.moveTo(line[0]!.x, line[0]!.y);
      for (const p of line) c.lineTo(p.x, p.y);
      c.stroke();
      t.refresh();
    });
    return names;
  }

  private hatch(): void {
    const { scene, r, img, nest } = this;
    this.busy = true;
    this.rock(700, 13);
    this.beats(5, 110, (i) => sfxKnock(300 + i * 60));
    this.after(650, () => {
      const [lid, cup] = this.halves();
      const top = { x: r.show.x + this.shell.x, y: r.show.y + this.shell.open };
      this.cracks.clear();
      img.setTexture(cup);
      // Inside the shell, dark, behind its front edge.
      const inside = scene.add.ellipse(this.shell.x, this.shell.open + 4, this.shell.half * 1.84, 40, 0x5a3418);
      nest.obj.addAt(inside, 0);
      const hat = scene.add.image(r.show.x, r.show.y, lid).setOrigin(0.5, 1).setScale(img.scale).setDepth(DEPTH.fx - 30);
      run(scene, 1300, (k) => hat.setPosition(r.show.x - k * 190, r.show.y - Math.sin(k * Math.PI * 0.75) * 330 + k * 120).setAngle(-k * 200).setAlpha(Math.min(1, (1 - k) * 4)), () => hat.destroy());
      sfxBoom(1);
      sfxSummon();
      shake(scene, 3, 320);
      burst(scene, top.x, top.y, { count: 70, texture: TEX.square, colors: [0xffffff, ...r.show.colors], speed: 620, gravity: 900, life: 1100, blend: false });
      burst(scene, top.x, top.y - 60, { count: 50, texture: TEX.star, colors: r.show.colors, speed: 480 });
      this.allJump(110, 260);

      const d = (this.dragon = new Follower(r, r.piece('dragon'), top.x, r.show.y, 112, 270));
      this.followers.push(d);
      d.held = true;
      d.obj.setDepth(3);
      const land = { x: 440, y: 590 };
      run(
        scene,
        1000,
        (k) => {
          d.x = lerp(top.x, land.x, k);
          d.y = lerp(r.show.y, land.y, k);
          d.rise = Math.sin(k * Math.PI * 0.94 + 0.19) * 230 * (1 - k * 0.1) - 40 * k;
        },
        () => {
          d.rise = 0;
          d.held = false;
          squash(scene, d.obj, 1, 1, 0.25, 110);
          sfxShout(2);
          sfxFanfare();
          d.hop(60, 180);
          this.drift('❤️', d.x, d.y - 150, 54);
          this.what = 'hatched';
          this.busy = false;
        },
      );
    });
  }

  /** The dragon flies up over the room and hangs there: where, for the trick. */
  private up(to: Point, ms: number, then: () => void): void {
    const d = this.dragon!;
    const from = { x: d.x, y: d.y };
    d.held = true;
    sfxWhoosh();
    run(this.scene, ms, (k) => this.fly(lerp(from.x, to.x, smooth(k)), from.y, smooth(k) * (from.y - to.y)), then);
  }

  /** Put the dragon in the air over (x, ground), flapping. */
  private fly(x: number, ground: number, rise: number): void {
    const d = this.dragon!;
    if (Math.abs(x - d.x) > 0.5) d.face = x > d.x ? 1 : -1;
    d.x = x;
    d.y = ground;
    d.rise = rise;
    const flap = Math.sin(gameNow() / 45);
    d.img.setScale(d.scale * d.face * (1 + flap * 0.08), d.scale * (1 - flap * 0.05));
  }

  private down(ms = 500): void {
    const d = this.dragon!;
    const from = d.rise;
    const land = this.r.clearOf(d.x, d.y) ? d.x : 560;
    const x = d.x;
    run(this.scene, ms, (k) => this.fly(lerp(x, land, k), d.y, from * (1 - k * k)), () => {
      d.rise = 0;
      d.held = false;
      d.hop(24, 110);
      this.busy = false;
      this.what = 'hatched';
    });
  }

  private trick(t: Trick): void {
    const { scene, r } = this;
    const d = this.dragon!;
    this.what = t;
    this.busy = true;
    // The nest calls it: a puff of straw, and a chirp.
    squash(scene, this.img, this.img.scale, this.img.scale, 0.14, 110);
    burst(scene, r.show.x, r.show.y + this.shell.open, { count: 22, texture: TEX.leaf, colors: [0xffd86a, 0xe0a030], speed: 300, gravity: 500, blend: false });
    sfxShout(2.2);
    if (t === 'hearts') {
      // Three rings of smoke, then a great heart; the toys jump through.
      d.hop(40, 140);
      this.beats(4, 380, (i) => {
        const last = i === 3;
        sfxPoof();
        squash(scene, d.obj, 1, 1, 0.2, 90);
        const ring = scene.add.image(d.x + d.face * 40, d.y - d.tall * 0.6, last ? TEX.heart : TEX.ring).setDepth(DEPTH.fx - 1).setTint(last ? 0xff5a7a : [0xffffff, 0xffe27a, 0x9af0d0][i]!).setScale(last ? 0.6 : 0.2);
        scene.tweens.add({ targets: ring, x: 560 + (i - 1.5) * 170, y: 250, scale: last ? 7 : 2.4, duration: 1100, ease: 'Sine.easeOut' });
        scene.tweens.add({ targets: ring, alpha: 0, duration: 400, delay: 1250, onComplete: () => ring.destroy() });
        if (last) this.after(1100, () => { sfxTwinkle(); this.allJump(60, 200); burst(scene, 560 + 255, 250, { count: 40, texture: TEX.heart, colors: [0xff5a7a, 0xffb0c8, 0xffffff], speed: 360, blend: false }); });
      });
      this.after(2900, () => { this.busy = false; this.what = 'hatched'; });
      return;
    }
    if (t === 'fly') {
      // Twice round the room over everybody's heads, dropping stars.
      const c = { x: 600, y: 235 };
      this.up({ x: c.x + 380, y: c.y }, 700, () => {
        let last = 0;
        run(scene, 2600, (k) => {
          const a = smooth(k) * Math.PI * 4;
          this.fly(c.x + Math.cos(a) * 380, d.y, d.y - c.y + Math.sin(a) * 75);
          if (k * 26 > last) {
            last++;
            burst(scene, d.x, d.y - d.rise - 40, { count: 5, texture: TEX.star, colors: r.show.colors, speed: 90, gravity: 220, life: 900 });
            if (last % 3 === 0) { sfxNote(last % 9, 'sine', 0.08); r.toys[last % r.toys.length]!.jump(40, 140); }
          }
        }, () => this.down());
      });
      return;
    }
    if (t === 'toast') {
      // Marshmallows on the wing, toasted in the air; one for her.
      this.up({ x: 470, y: 330 }, 550, () => {
        d.face = 1;
        this.beats(6, 330, (i) => {
          const m = scene.add.image(d.x + 30, 0, TEX.block).setScale(1.5);
          const at = { x: d.x + 150, y: d.y - d.rise - 40 - (i % 2) * 30 };
          run(scene, 260, (k) => m.setPosition(at.x, lerp(at.y + 190, at.y, k)).setDepth(DEPTH.fx - 1).setAngle(k * 180), () => {
            sfxFire();
            this.flame(d.x + 38, d.y - d.rise - d.tall * 0.55, at.x);
            m.setTint(0xe8b070);
            const hers = i % 3 === 2;
            const to = hers ? { x: r.hero.x, y: r.hero.y - 90 } : { x: r.toys[(i * 2) % 9]!.home.x, y: r.toys[(i * 2) % 9]!.home.y - 50 };
            this.lob(m, at, to, 120, 520, () => {
              sfxKnock(480);
              if (hers) { r.hero.hop(); this.drift('😋', r.hero.x, r.hero.y - 150); } else r.toys[(i * 2) % 9]!.jump(36, 130);
            }, 120);
          });
        });
        this.after(2500, () => this.down());
      });
      return;
    }
    // A shower of treasure over the whole room, ringing as it lands.
    this.up({ x: 590, y: 250 }, 600, () => {
      sfxFanfare();
      const gems = ['💎', '👑', '💍', '🌟'];
      this.beats(26, 85, (i) => {
        const x = 110 + ((i * 173) % 860);
        const big = i % 6 === 5;
        const thing = big ? this.glyph(gems[Math.floor(i / 6) % gems.length]!, d.x, -40, 46) : scene.add.image(d.x, -40, TEX.coin).setScale(1.15);
        this.lob(thing, { x: lerp(d.x, x, 0.4), y: d.y - d.rise - 60 }, { x, y: 560 + ((i * 47) % 140) }, 110, 700, () => sfxNote(5 + (i % 6), 'sine', 0.06), 700);
        if (i % 5 === 0) r.toys[(i * 2) % 9]!.jump(30, 120);
      });
      this.after(2500, () => this.down());
    });
  }

  private flame(x: number, y: number, to: number): void {
    const { scene } = this;
    const jet = scene.add.particles(x, y, TEX.smoke, { speedX: { min: (to - x) * 1.4, max: (to - x) * 2.6 }, speedY: { min: -40, max: 40 }, lifespan: 430, scale: { start: 0.3, end: 1.1 }, alpha: { start: 0.95, end: 0 }, frequency: 12, tint: [0xffe27a, 0xff9a2a, 0xff6a2a], blendMode: Phaser.BlendModes.ADD }).setDepth(DEPTH.fx);
    this.after(220, () => jet.stop());
    this.after(800, () => jet.destroy());
  }

  override update(dt: number): void {
    // Now and then it knocks from the inside, all by itself.
    if (this.dragon || this.busy) return;
    this.knockIn -= dt;
    if (this.knockIn > 0) return;
    this.knockIn = rnd(2.6, 4.5) - Math.min(1.5, this.turn * 0.4);
    this.rock(420, 3 + this.turn);
  }

  state(): string {
    return this.dragon || this.turn >= HATCH ? this.what : `cracks${Math.max(0, this.turn - 1)}`;
  }
}
