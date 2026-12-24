/**
 * The treehouse's vine: she swings on it, higher each time, till she sails
 * off the top into a heap of leaves; green lets go sooner. Two monkeys toss
 * bananas back and forth across her way all the while, one more for each
 * swing, and later some of them come her way.
 */

import Phaser from 'phaser';

import { sfxBoing, sfxNote, sfxPoof, sfxShout, sfxStep, sfxStomp, sfxTwinkle, sfxWhoosh } from '../../audio/sfx';
import { DEPTH, GAME_WIDTH } from '../../config';
import { burst, shake, squash } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import type { Spot } from '../RoomScene';
import { Showpiece, lerp, rnd, run, smooth, type Point } from './show';

const RIDES = ['swing', 'higher', 'leap', 'bungee', 'storm', 'leap'] as const;
type Ride = (typeof RIDES)[number];
/** How far each swing goes, in degrees. */
const FAR: Record<Ride, number> = { swing: 24, higher: 40, leap: 56, bungee: 14, storm: 46 };
/** Where her shadow is while she hangs on. */
const GROUND = 500;
const FRUIT_MAX = 5;

export class Vine extends Showpiece {
  private spot!: Spot;
  private vine!: Phaser.GameObjects.Image;
  private monkeys: { img: Phaser.GameObjects.Image; at: Point; scale: number }[] = [];
  /** Bananas in the air: how far across, and which way. */
  private fruit: { img: Phaser.GameObjects.Image; t: number; dir: 1 | -1; high: number }[] = [];
  private ride: Ride | '' = '';
  private t = 0;
  private angle = 0;
  private spin = 0;
  private stretch = 1;
  private idle = 0;
  private seatY = 0;
  private long = 0;
  private pivot: Point = { x: 0, y: 0 };
  private flying = false;
  private half = 0;

  build(): void {
    const { r, scene } = this;
    this.vine = r.piece('vine').setOrigin(0.5, 0);
    this.long = this.vine.displayHeight;
    this.pivot = { x: r.show.x, y: -40 };
    this.vine.setPosition(0, this.pivot.y - r.show.y);
    this.seatY = this.long * r.at.seat[1];
    this.spot = r.spot('vine', r.show.x, r.show.y, [this.vine]);
    // The dot sits over the seat, not up at the roof the vine hangs from.
    this.spot.dotAbove = r.show.y - (this.pivot.y + this.seatY) + 60;
    for (const [name, dx] of [['monkey_a', -172], ['monkey_b', 158]] as const) {
      const at = { x: r.show.x + dx, y: r.show.y - 4 };
      const img = r.piece(name, at.x, at.y).setDepth(2);
      this.monkeys.push({ img, at, scale: img.scale });
    }
    scene.add.ellipse(this.monkeys[0]!.at.x, this.monkeys[0]!.at.y - 2, 90, 16, 0x000000, 0.22).setDepth(1);
    scene.add.ellipse(this.monkeys[1]!.at.x, this.monkeys[1]!.at.y - 2, 90, 16, 0x000000, 0.22).setDepth(1);
    this.more();
  }

  /** One more banana in play. */
  private more(): void {
    if (this.fruit.length >= FRUIT_MAX) return;
    const dir = this.fruit.length % 2 ? -1 : 1;
    this.fruit.push({ img: this.r.piece('banana').setOrigin(0.5).setDepth(4), t: -0.3, dir, high: 120 + this.fruit.length * 26 });
  }

  press(): void {
    this.ride = RIDES[this.turn % RIDES.length]!;
    this.turn++;
    this.busy = true;
    this.riding = true;
    this.t = 0;
    this.half = 0;
    this.more();
    const { hero } = this.r;
    const from = { x: hero.x, y: hero.y };
    sfxBoing();
    // A hop onto the seat.
    this.flying = true;
    const seat = this.seat();
    run(
      this.scene,
      260,
      (k) => this.put(lerp(from.x, seat.x, k), lerp(from.y, seat.y, k) - Math.sin(k * Math.PI) * 55, lerp(from.y, GROUND, k)),
      () => {
        this.flying = false;
        burst(this.scene, seat.x, seat.y, { count: 14, texture: TEX.leaf, colors: [0x7be04a, 0x3aa83a], speed: 200, blend: false });
        this.monkeys.forEach((m, i) => this.after(i * 120, () => this.cheer(m)));
      },
    );
  }

  /** Where the seat is now. */
  private seat(): Point {
    const a = Phaser.Math.DegToRad(this.angle);
    const l = this.seatY * this.stretch;
    return { x: this.pivot.x + Math.sin(a) * l, y: this.pivot.y + Math.cos(a) * l };
  }

  /** Her feet at (x, y) on the screen, her shadow at `ground`. */
  private put(x: number, y: number, ground = GROUND): void {
    const { hero } = this.r;
    hero.place(Phaser.Math.Clamp(x, 80, GAME_WIDTH - 80), ground);
    hero.rise = ground - y;
    hero.over = 3;
  }

  private cheer(m: { img: Phaser.GameObjects.Image; at: Point; scale: number }): void {
    this.scene.tweens.add({ targets: m.img, y: m.at.y - 36, duration: 130, yoyo: true, ease: 'Quad.easeOut', onComplete: () => m.img.setY(m.at.y) });
    sfxShout(rnd(1.7, 2.2));
  }

  /** Green on the swing: let go now, and off she sails. */
  override green(): void {
    if (this.flying || this.t < 0.5) return;
    this.leap();
  }

  /** Off the swing in a great arc the way it was going, into a heap of leaves. */
  private leap(): void {
    const { scene, r } = this;
    this.flying = true;
    const from = this.seat();
    const dir = Math.abs(this.spin) > 5 ? Math.sign(this.spin) : from.x < this.pivot.x ? -1 : 1;
    // Never onto the grown-ups or the way out.
    const land = { x: Phaser.Math.Clamp(from.x + dir * (210 + Math.abs(this.spin) * 1.4), 150, 860), y: 606 };
    const heap = scene.add.container(land.x, land.y + 16).setDepth(land.y + 1).setScale(0);
    for (let i = 0; i < 20; i++) heap.add(scene.add.image(rnd(-85, 85), -rnd(0, 34) * (1 - i / 40), TEX.leaf).setTint([0x7be04a, 0x3aa83a, 0xffb03a, 0xff7a3a][i % 4]!).setScale(rnd(1.4, 2.3)).setAngle(rnd(0, 360)));
    scene.tweens.add({ targets: heap, scale: 1, duration: 240, ease: 'Back.easeOut' });
    sfxWhoosh();
    sfxShout(1.6);
    r.hero.face(dir);
    let drop = 0;
    run(
      scene,
      1050,
      (k) => {
        this.put(lerp(from.x, land.x, k), lerp(from.y, land.y, k * k) - Math.sin(k * Math.PI) * 210, lerp(GROUND, land.y, k));
        r.hero.over = k < 0.8 ? 3 : null;
        if (k * 14 > drop) { drop++; burst(scene, r.hero.x, r.hero.y - r.hero.rise - 40, { count: 4, texture: TEX.star, colors: r.show.colors, speed: 80, life: 700 }); }
      },
      () => {
        this.down();
        sfxPoof();
        sfxStomp();
        shake(scene, 1.6, 180);
        for (let i = 0; i < 2; i++) burst(scene, land.x, land.y - 20, { count: 40, texture: TEX.leaf, colors: [0x7be04a, 0x3aa83a, 0xffb03a, 0xff7a3a], speed: 460 + i * 120, gravity: 500, life: 1300, scale: 1.2, blend: false });
        scene.tweens.add({ targets: heap, scale: 1.4, alpha: 0, duration: 380, onComplete: () => heap.destroy() });
        r.crowd().forEach((o, i) => o.jump(50 + (i % 3) * 14, 180, i * 16));
        this.monkeys.forEach((m) => this.cheer(m));
      },
    );
  }

  /** Off the vine, on the floor again. */
  private down(): void {
    const { hero } = this.r;
    hero.rise = 0;
    hero.over = null;
    hero.hop();
    this.flying = false;
    this.riding = false;
    this.ride = '';
    this.after(420, () => (this.busy = false));
  }

  override update(dt: number): void {
    const { r } = this;
    this.idle += dt;
    const was = this.angle;
    if (this.ride && !this.flying) {
      this.t += dt;
      const far = FAR[this.ride];
      const beat = 1.55;
      // Up to its full swing over the first few, and steering pushes it a little further.
      const push = 1 + Math.min(0.18, Math.abs(r.controls.move.x) * 0.18);
      this.angle = Math.sin((this.t * Math.PI * 2) / beat) * far * Math.min(1, this.t / (beat * 1.2)) * push;
      if (this.ride === 'bungee') {
        this.stretch = 1 + Math.sin(this.t * 5.2) * 0.34 * Math.min(1, this.t) ;
        if (Math.floor(this.t * 1.655) !== this.half) { this.half = Math.floor(this.t * 1.655); sfxBoing(); r.toys.forEach((o, i) => o.jump(34 + (i % 3) * 12, 180)); }
      } else if (Math.sign(was) !== Math.sign(this.angle) && this.t > 0.3) {
        // Whoosh through the middle: the toys bob in the wind of it, and leaves come down.
        sfxWhoosh();
        sfxStep(this.half++ % 6);
        r.toys.forEach((o, i) => i % 2 === this.half % 2 && o.jump(far * 0.7, 160));
        this.leaves(3 + Math.round(far / 9));
      }
      const s = this.seat();
      this.put(s.x, s.y);
      r.hero.face(this.angle >= was ? 1 : -1);
      if (this.ride === 'storm') this.storm(dt);
      const long = { swing: 3.7, higher: 4.2, leap: 3.55, bungee: 4.3, storm: 4.6 }[this.ride];
      if (this.t >= long) {
        if (this.ride === 'leap') this.leap();
        else this.stepOff();
      }
    } else {
      this.angle += (Math.sin(this.idle * 1.1) * 3 - this.angle) * Math.min(1, dt * 2.5);
      this.stretch += (1 - this.stretch) * Math.min(1, dt * 6);
    }
    this.spin = dt > 0 ? (this.angle - was) / dt : 0;
    this.vine.setAngle(-this.angle).setScale(this.vine.scaleX, (this.long / this.vine.height) * this.stretch);
    this.toss(dt);
  }

  /** A gentle end: a hop down to the floor in front. */
  private stepOff(): void {
    this.flying = true;
    const from = this.seat();
    const to = { x: Phaser.Math.Clamp(from.x, 420, 760), y: 560 };
    run(this.scene, 330, (k) => this.put(lerp(from.x, to.x, k), lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * 50, lerp(GROUND, to.y, k)), () => { this.down(); sfxTwinkle(); });
  }

  private leaves(n: number): void {
    for (let i = 0; i < n; i++) {
      const l = this.scene.add.image(rnd(120, GAME_WIDTH - 120), -20, TEX.leaf).setTint([0x7be04a, 0x3aa83a, 0xffb03a][i % 3]!).setScale(rnd(1, 1.7)).setDepth(DEPTH.fx - 20);
      const x = l.x;
      run(this.scene, rnd(1900, 2900), (k) => l.setPosition(x + Math.sin(k * 9 + i) * 40, -20 + k * 740).setAngle(k * 400 + i * 50), () => l.destroy());
    }
  }

  private stormIn = 0;
  /** Bananas everywhere: at the toys and to her. */
  private storm(dt: number): void {
    this.stormIn -= dt;
    if (this.stormIn > 0) return;
    this.stormIn = 0.2;
    const { r } = this;
    const m = this.monkeys[Phaser.Math.Between(0, 1)]!;
    const t = r.toys[Phaser.Math.Between(0, r.toys.length - 1)]!;
    const b = r.piece('banana').setOrigin(0.5);
    squash(this.scene, m.img, m.scale, m.scale, 0.14, 70);
    this.lob(b, { x: m.at.x, y: m.at.y - 100 }, { x: t.home.x, y: t.home.y - t.tall * 0.7 }, 170, 620, () => { t.jump(40, 130); sfxNote(Phaser.Math.Between(0, 8)); }, 130);
  }

  /** The bananas' game: up out of one monkey's hand, over, and into the other's. */
  private toss(dt: number): void {
    const [a, b] = this.monkeys as [(typeof this.monkeys)[0], (typeof this.monkeys)[0]];
    this.fruit.forEach((f, i) => {
      const was = f.t;
      f.t += dt * (0.62 + i * 0.05);
      const from = f.dir > 0 ? a : b;
      const to = f.dir > 0 ? b : a;
      if (was < 0 && f.t >= 0) squash(this.scene, from.img, from.scale, from.scale, 0.12, 90);
      const k = Phaser.Math.Clamp(f.t, 0, 1);
      const hand = (m: { at: Point }) => ({ x: m.at.x + (m === a ? 22 : -22), y: m.at.y - 108 });
      const p = hand(from);
      const q = hand(to);
      f.img.setPosition(lerp(p.x, q.x, k), lerp(p.y, q.y, k) - Math.sin(k * Math.PI) * f.high).setAngle(smooth(k) * 540 * f.dir);
      if (f.t < 1) return;
      squash(this.scene, to.img, to.scale, to.scale, 0.16, 90);
      // The catch, heard only while she is up there with them.
      if (this.ride && i === 0) sfxNote(4, 'sine', 0.06);
      // Now and then one is for her, once the game is a big one.
      if (this.fruit.length > 2 && !this.riding && Math.random() < 0.16) {
        const { hero } = this.r;
        const gift = this.r.piece('banana').setOrigin(0.5);
        this.lob(gift, q, { x: hero.x, y: hero.y - 95 }, 150, 640, () => { hero.hop(); this.drift('😋', hero.x, hero.y - 150); }, 60);
      }
      f.dir = -f.dir as 1 | -1;
      f.t = -rnd(0.1, 0.35);
    });
  }

  state(): string {
    return `${this.ride || 'ready'}:bananas${this.fruit.length}`;
  }
}
