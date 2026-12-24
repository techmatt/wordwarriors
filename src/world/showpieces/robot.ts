/**
 * The workshop's robot in pieces: each press a part flies in and clunks on
 * (legs, body, arms, head), then it wakes up and dances with her. After that
 * it copies whatever she does, and each press is another dance; one of them
 * shakes it to bits, and it puts itself together all wrong first.
 */

import Phaser from 'phaser';

import { bedsetArt } from '../../../content/house/bedrooms';
import { sfxBoing, sfxFanfare, sfxHit, sfxKnock, sfxNote, sfxPew, sfxStomp, sfxSummon, sfxWhoosh, sfxZap } from '../../audio/sfx';
import { DEPTH } from '../../config';
import { burst, shake, shockwave } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { Showpiece, lerp, rnd, run, smooth, type Point } from './show';

type Part = 'legs' | 'body' | 'armL' | 'armR' | 'head';
const PARTS: Part[] = ['legs', 'body', 'armL', 'armR', 'head'];
const DANCES = ['wave', 'disco', 'jump', 'apart'] as const;
type Dance = (typeof DANCES)[number];

/** A tune per dance, a note a beat. */
const TUNE: Record<Dance, number[]> = {
  wave: [0, 2, 4, 2, 5, 4, 2, 0, 0, 2, 4, 5, 7, 5, 4, 7],
  disco: [0, 0, 7, 0, 5, 0, 4, 2, 0, 0, 7, 0, 9, 7, 5, 4],
  jump: [4, 7, 4, 9, 4, 7, 5, 2, 4, 7, 4, 9, 10, 9, 7, 5],
  apart: [0, 1, 0, 1, 2, 1, 2, 3, 2, 3, 4, 3, 5, 6, 7, 8],
};

export class Robot extends Showpiece {
  /** Its feet are at (0, 0). */
  private bot!: Phaser.GameObjects.Container;
  private parts = {} as Record<Part, Phaser.GameObjects.Image>;
  private home = {} as Record<Part, Point>;
  private feet: Point = { x: 0, y: 0 };
  private built = 0;
  private awake = false;
  private tall = 0;
  private lamps: Phaser.GameObjects.Image[] = [];
  private dusk: Phaser.GameObjects.Image[] = [];
  private lookT = 0;
  private dance: Dance | '' = '';

  build(): void {
    const { r, scene } = this;
    const stage = r.piece('platform');
    r.spot('robot', r.show.x, r.show.y, [stage]);
    const [sx, sy] = r.at.stage;
    this.feet = { x: r.show.x + (sx - 0.5) * stage.displayWidth, y: r.show.y + (sy - 1) * stage.displayHeight };
    // The whole picture, cut along this look's lines into the parts it comes in.
    const whole = r.piece('robot');
    const { scale } = whole;
    this.tall = whole.displayHeight;
    whole.destroy();
    const key = bedsetArt(r.spec.id, 'robot');
    const tex = scene.textures.get(key);
    const { width: w, height: h } = tex.get('__BASE');
    const [neck, waist, left, right, hands] = r.at.robot;
    const cut: Record<Part, [number, number, number, number]> = {
      head: [0, 0, 1, neck],
      armL: [0, neck, left, hands],
      armR: [right, neck, 1, hands],
      body: [left, neck, right, waist],
      legs: [0, waist, 1, 1],
    };
    // Its feet stand wider than its body, under its hands: the legs are a picture of their own, without the hands.
    const legsKey = `${key}_legs`;
    if (!scene.textures.exists(legsKey)) {
      const source = tex.getSourceImage() as HTMLImageElement;
      const [y0, y1, x0, x1] = [waist * h, hands * h, left * w, right * w].map(Math.round) as [number, number, number, number];
      const legs = scene.textures.createCanvas(legsKey, w, h - y0)!;
      legs.context.drawImage(source, x0, y0, x1 - x0, y1 - y0, x0, 0, x1 - x0, y1 - y0);
      legs.context.drawImage(source, 0, y1, w, h - y1, 0, y1 - y0, w, h - y1);
      legs.refresh();
    }
    // Blue dusk on the wall behind it, from its first part on: the picked look's boiler is as copper as it is (item 218).
    // Two on top of each other: one glow alone is dark only at its very middle.
    this.dusk = [2.3, 1.7].map((k) => scene.add.image(this.feet.x, this.feet.y - this.tall * 0.42, TEX.glow).setTint(0x0c1440).setDisplaySize(this.tall * k, this.tall * k).setDepth(0.5).setAlpha(0));
    this.bot = scene.add.container(this.feet.x, this.feet.y).setDepth(2);
    for (const p of PARTS) {
      const [x0, y0, x1, y1] = cut[p].map((v, i) => Math.round(v * (i % 2 ? h : w))) as [number, number, number, number];
      if (p !== 'legs' && !tex.has(p)) tex.add(p, 0, x0, y0, x1 - x0, y1 - y0);
      // An arm turns about its shoulder, the head about its neck, the rest about its middle.
      const arm = p === 'armL' || p === 'armR';
      const oy = arm ? 0.1 : p === 'head' ? 1 : 0.5;
      this.home[p] = { x: ((x0 + x1) / 2 - w / 2) * scale, y: (y0 + (y1 - y0) * oy - h) * scale };
      this.parts[p] = (p === 'legs' ? scene.add.image(this.home[p].x, this.home[p].y, legsKey) : scene.add.image(this.home[p].x, this.home[p].y, key, p)).setOrigin(0.5, oy).setScale(scale).setVisible(false);
    }
    // Arms behind, the head over the body.
    this.bot.add([this.parts.armL, this.parts.armR, this.parts.legs, this.parts.body, this.parts.head]);
    // Lights over the stage, for the waking and the disco.
    this.lamps = [0xff5a5a, 0xffe040, 0x50e060, 0x40b0ff, 0xff7ad0].map((c, i) => scene.add.image(this.feet.x + (i - 2) * 90, 130, TEX.glow).setTint(c).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx - 40).setScale(3).setAlpha(0));
  }

  press(): void {
    this.turn++;
    if (this.built < PARTS.length) {
      // The arms come together.
      if (!this.built) this.scene.tweens.add({ targets: this.dusk, alpha: 1, duration: 500 });
      const next: Part[] = this.built === 2 ? ['armL', 'armR'] : [PARTS[this.built]!];
      this.built += next.length;
      next.forEach((p, i) => this.fit(p, i * 160));
      this.hold(1150);
      return;
    }
    if (!this.awake) {
      this.wake();
      return;
    }
    const d = DANCES[(this.turn - 5) % DANCES.length]!;
    if (d === 'apart') this.apart();
    else this.jig(d);
  }

  /** A part flies in from high on one side, spinning, and clunks home. */
  private fit(p: Part, delay: number): void {
    const { scene, r } = this;
    const img = this.parts[p];
    const to = this.home[p];
    const side = p === 'armR' || p === 'body' ? 1 : -1;
    const from = { x: side * 430, y: -330 };
    img.setVisible(true).setPosition(from.x, from.y);
    sfxWhoosh();
    run(
      scene,
      620,
      (k) => img.setPosition(lerp(from.x, to.x, smooth(k)), lerp(from.y, to.y, k * k) - Math.sin(k * Math.PI) * 70).setAngle((1 - k) * side * 540),
      () => {
        img.setPosition(to.x, to.y).setAngle(0);
        sfxHit(2);
        sfxNote(this.built);
        const at = { x: this.feet.x + to.x, y: this.feet.y + to.y };
        burst(scene, at.x, at.y, { count: 30, colors: [0xffffff, 0xffe27a, 0xff9a3a], speed: 420, gravity: 700 });
        shockwave(scene, at.x, at.y, 0xffe27a, 190, 380);
        shake(scene, 1.5, 130);
        // The whole workshop feels it.
        r.crowd().forEach((o, i) => o.jump(18 + (i % 3) * 10 + this.built * 7, 110, i * 14));
        for (const l of Object.values(this.parts)) if (l.visible && l !== img) scene.tweens.add({ targets: l, y: `+=5`, duration: 60, yoyo: true });
      },
      'Linear',
      delay,
    );
  }

  private wake(): void {
    const { scene } = this;
    this.awake = true;
    this.busy = true;
    const head = this.parts.head;
    // Shivers, sparks, a rising tune; then up it jumps.
    sfxZap();
    run(scene, 900, (k) => this.bot.setX(this.feet.x + Math.sin(k * 90) * 5 * k));
    this.beats(5, 170, (i) => {
      sfxNote(i * 2);
      this.lamps[i]!.setAlpha(0.9);
      burst(scene, this.feet.x + rnd(-60, 60), this.feet.y - this.tall * rnd(0.3, 1), { count: 10, colors: [0x9af0ff, 0xffffff], speed: 260 });
    });
    scene.tweens.add({ targets: head, angle: { from: -16, to: 16 }, duration: 130, yoyo: true, repeat: 2, onComplete: () => head.setAngle(0) });
    this.after(950, () => {
      sfxSummon();
      sfxFanfare();
      for (let i = 0; i < 4; i++) this.after(i * 120, () => burst(scene, 330 + i * 190, 210 + (i % 2) * 60, { count: 34, texture: TEX.star, colors: this.r.show.colors, speed: 380 }));
      this.allJump(80, 230);
      this.jig('wave');
    });
  }

  private lights(alpha: number, ms: number): void {
    for (const l of this.lamps) this.scene.tweens.add({ targets: l, alpha, duration: ms });
  }

  /** A dance of sixteen beats, everybody in it. */
  private jig(d: Dance): void {
    const { scene, r } = this;
    const beat = 210;
    this.dance = d;
    this.busy = true;
    this.lights(d === 'disco' ? 0.95 : 0.35, 300);
    TUNE[d].forEach((n, i) =>
      this.after(i * beat, () => {
        sfxNote(n, 'square', 0.07);
        if (i % 2 === 0) sfxKnock(d === 'disco' ? 130 : 170);
        const side = i % 2 ? 1 : -1;
        const { armL, armR, head } = this.parts;
        const up = d === 'jump' ? 60 : d === 'disco' ? 22 : 30;
        scene.tweens.add({ targets: this.bot, y: this.feet.y - up, x: this.feet.x + side * (d === 'disco' ? 26 : 12), duration: beat * 0.45, yoyo: d !== 'disco', ease: 'Quad.easeOut', onComplete: () => this.bot.setY(this.feet.y) });
        const high = d === 'wave' ? [side > 0 ? 150 : 20, side > 0 ? 20 : 150] : d === 'disco' ? (i % 4 < 2 ? [140, 30] : [30, 140]) : side > 0 ? [160, 160] : [30, 30];
        scene.tweens.add({ targets: armL, angle: high[0], duration: beat * 0.8, ease: 'Sine.easeInOut' });
        scene.tweens.add({ targets: armR, angle: -high[1]!, duration: beat * 0.8, ease: 'Sine.easeInOut' });
        scene.tweens.add({ targets: head, angle: side * 11, duration: beat * 0.8, ease: 'Sine.easeInOut' });
        r.crowd().forEach((o, k) => k % 2 === i % 2 && o.jump(d === 'jump' ? 52 : 28, beat * 0.45));
        r.hero.face(side);
        if (!this.riding && i % 2 === 0) r.hero.hop();
        if (d === 'disco') this.lamps.forEach((l, k) => l.setPosition(640 + Math.cos(i * 0.9 + k * 1.3) * 480, 260 + Math.sin(i * 1.3 + k * 2) * 170));
        this.drift(i % 2 ? '♪' : '♫', this.feet.x + rnd(-130, 130), this.feet.y - this.tall - 6, 40, 900);
      }),
    );
    this.after(TUNE[d].length * beat + 60, () => this.stand());
  }

  /** Arms down, square on its stage again. */
  private stand(): void {
    const { scene } = this;
    const { armL, armR, head } = this.parts;
    this.lights(0, 500);
    this.lamps.forEach((l, i) => scene.tweens.add({ targets: l, x: this.feet.x + (i - 2) * 90, y: 130, duration: 500 }));
    scene.tweens.add({ targets: [armL, armR, head], angle: 0, duration: 200 });
    scene.tweens.add({ targets: this.bot, x: this.feet.x, y: this.feet.y, duration: 200, onComplete: () => { this.busy = false; this.dance = ''; } });
  }

  /** It dances itself to bits, comes back all muddled, looks at itself, and gets it right. */
  private apart(): void {
    const { scene } = this;
    this.dance = 'apart';
    this.busy = true;
    run(scene, 800, (k) => {
      this.bot.setX(this.feet.x + Math.sin(k * 110) * 9 * k);
      for (const p of PARTS) this.parts[p].setAngle(Math.sin(k * 60 + PARTS.indexOf(p)) * 14 * k);
    });
    this.beats(8, 100, (i) => sfxNote(i, 'square', 0.07));
    const far: Record<Part, Point> = { legs: { x: -330, y: 20 }, body: { x: 300, y: -20 }, armL: { x: -210, y: -250 }, armR: { x: 250, y: -240 }, head: { x: 0, y: -330 } };
    // Each part's place in the muddle: whose home it takes.
    const wrong: Record<Part, Part> = { legs: 'head', head: 'legs', armL: 'armR', armR: 'armL', body: 'body' };
    const fly = (p: Part, to: Point, angle: number, ms: number) => scene.tweens.add({ targets: this.parts[p], x: to.x, y: to.y, angle, duration: ms, ease: 'Quad.easeOut' });
    this.after(850, () => {
      sfxStomp();
      sfxPew();
      this.bot.setX(this.feet.x);
      burst(scene, this.feet.x, this.feet.y - this.tall / 2, { count: 60, colors: [0xffffff, 0xffe27a, 0xff9a3a], speed: 560 });
      for (const p of PARTS) fly(p, far[p], rnd(-200, 200), 520);
      this.allJump(70, 220);
    });
    this.after(1700, () => {
      sfxWhoosh();
      for (const p of PARTS) {
        const h = this.home[wrong[p]];
        // The legs on top, the head between where the feet were: set by their middles.
        const y = p === 'head' ? this.home.legs.y + this.parts.head.displayHeight / 2 : p === 'legs' ? this.home.head.y - this.parts.legs.displayHeight * 0.4 : h.y;
        fly(p, { x: h.x, y }, p === 'legs' ? 180 : p === 'armL' ? 170 : p === 'armR' ? -170 : 0, 420);
      }
    });
    this.after(2200, () => { sfxBoing(); this.drift('❓', this.feet.x, this.feet.y - this.tall - 30, 60, 1100); this.r.hero.hop(); });
    this.after(3000, () => {
      sfxWhoosh();
      for (const p of PARTS) fly(p, this.home[p], 0, 420);
    });
    this.after(3480, () => {
      sfxHit(2);
      sfxFanfare();
      burst(scene, this.feet.x, this.feet.y - this.tall / 2, { count: 46, texture: TEX.star, colors: this.r.show.colors, speed: 420 });
      this.allJump(50, 180);
    });
    this.after(3900, () => this.stand());
  }

  override update(dt: number): void {
    if (this.busy || !this.awake) return;
    // Awake and waiting, it does what she does: leans after her, and hops when she does.
    const { hero, controls } = this.r;
    this.lookT += dt;
    const lean = Phaser.Math.Clamp((hero.x - this.feet.x) / 500, -1, 1);
    const k = Math.min(1, dt * 6);
    this.bot.x += (this.feet.x + lean * 34 - this.bot.x) * k;
    this.bot.y = this.feet.y - Math.max(0, hero.up - 6) * 0.8 - Math.abs(Math.sin(this.lookT * 2.4)) * 3;
    const walking = controls.move.lengthSq() > 0.02;
    const { armL, armR, head } = this.parts;
    head.angle += (lean * 9 - head.angle) * k;
    armL.angle += ((walking ? 34 + Math.sin(this.lookT * 14) * 30 : 0) - armL.angle) * k;
    armR.angle += ((walking ? -34 + Math.sin(this.lookT * 14) * 30 : 0) - armR.angle) * k;
  }

  state(): string {
    return this.dance || (this.awake ? 'awake' : `built${this.built}`);
  }
}
