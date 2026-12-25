/**
 * The ice palace's giant snow globe. Shaking it makes it snow on everything:
 * the toys and the floor whiten press by press, and a snowman builds himself,
 * a ball a press, and waddles after her. After that each shake brings
 * something else: a snowball fight, a floor of ice she slides on, a little
 * snowman too, a giant snowball, a whirl of snow that lifts everybody.
 */

import Phaser from 'phaser';

import { bedsetArt } from '../../../content/house/bedrooms';
import { sfxBoing, sfxFreeze, sfxKnock, sfxPoof, sfxShout, sfxStomp, sfxSummon, sfxTwinkle, sfxWhoosh } from '../../audio/sfx';
import { DEPTH, GAME_WIDTH } from '../../config';
import { burst, shake, squash } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import type { Spot } from '../RoomScene';
import { Follower, Showpiece, lerp, rnd, run, smooth, type Actor, type Toy } from './show';

/** Where the snowmen build themselves. */
const BUILD = [{ x: 418, y: 612 }, { x: 560, y: 640 }];
const FIRST = ['ball', 'ball', 'alive', 'fight', 'ice', 'little', 'giant', 'whirl'] as const;
const AGAIN = ['fight', 'ice', 'giant', 'whirl'] as const;
type Act = (typeof FIRST)[number];

export class SnowGlobe extends Showpiece {
  private globe!: Spot;
  private flakes: { img: Phaser.GameObjects.Image; a: number; d: number; s: number }[] = [];
  private glass = { x: 0, y: 0, r: 0 };
  /** How stirred up the globe is, 1 just shaken. */
  private stir = 0.15;
  private snow!: Phaser.GameObjects.Particles.ParticleEmitter;
  private drifts!: Phaser.GameObjects.Graphics;
  private caps = new Map<Toy, Phaser.GameObjects.Graphics>();
  private calm: Phaser.Time.TimerEvent | null = null;
  private depth = 0;
  private balls: Phaser.GameObjects.Image[] = [];
  private slideFor = 0;
  private slide = new Phaser.Math.Vector2();
  private act: Act | 'idle' = 'idle';

  build(): void {
    const { r, scene } = this;
    const img = r.piece('globe');
    const [gx, gy, gr] = r.at.glass;
    this.glass = { x: (gx - 0.5) * img.displayWidth, y: (gy - 1) * img.displayHeight, r: gr * img.displayWidth * 0.92 };
    this.flakes = Array.from({ length: 34 }, () => ({ img: scene.add.image(0, 0, TEX.spark).setScale(rnd(0.5, 1.1)), a: rnd(0, 7), d: Math.sqrt(Math.random()), s: rnd(0.6, 1.4) }));
    this.globe = r.spot('globe', r.show.x, r.show.y, [img, ...this.flakes.map((f) => f.img)]);
    this.drifts = scene.add.graphics().setDepth(DEPTH.floor + 5);
    this.snow = scene.add
      .particles(0, -20, TEX.snowball, { x: { min: -40, max: GAME_WIDTH + 40 }, speedY: { min: 120, max: 260 }, speedX: { min: -50, max: 50 }, scale: { min: 0.22, max: 0.62 }, rotate: { min: 0, max: 360 }, lifespan: 5200, frequency: 40, quantity: 1, alpha: { min: 0.75, max: 1 } })
      .setDepth(DEPTH.fx - 20);
    this.snow.stop();
  }

  press(): void {
    const act: Act = this.turn < FIRST.length ? FIRST[this.turn]! : AGAIN[(this.turn - FIRST.length) % AGAIN.length]!;
    this.turn++;
    this.act = act;
    this.shakeIt();
    this.snowfall(act === 'whirl' ? 90 : 30 + Math.min(4, this.turn) * 12);
    this.whiten();
    if (act === 'ball') {
      this.ballRolls(this.balls.length);
      this.hold(1250);
    } else if (act === 'alive') this.wake();
    else if (act === 'fight') this.fight();
    else if (act === 'ice') this.ice();
    else if (act === 'little') this.little();
    else if (act === 'giant') this.giant();
    else this.whirl();
  }

  private shakeIt(): void {
    const { scene, globe } = this;
    this.stir = 1;
    sfxWhoosh();
    sfxTwinkle();
    const { x } = globe;
    run(scene, 620, (k) => globe.obj.setAngle(Math.sin(k * Math.PI * 7) * 9 * (1 - k)).setX(x + Math.sin(k * Math.PI * 9) * 12 * (1 - k)), () => globe.obj.setAngle(0).setX(x));
    burst(scene, x, globe.y + this.glass.y, { count: 30, colors: this.r.show.colors, speed: 380, gravity: 200 });
  }

  private snowfall(rate: number): void {
    this.snow.setFrequency(1000 / rate);
    this.snow.start();
    this.calm?.remove();
    this.calm = this.scene.time.delayedCall(5200, () => this.snow.setFrequency(170));
  }

  /** White on every toy, the floor's edges and the bed, a little more each shake. */
  private whiten(): void {
    const { scene, r } = this;
    this.depth = Math.min(5, this.depth + 1);
    const d = this.depth;
    for (const t of r.toys) {
      let g = this.caps.get(t);
      if (!g) {
        g = scene.add.graphics().setAlpha(0);
        t.putOn(g);
        this.caps.set(t, g);
        scene.tweens.add({ targets: g, alpha: 1, duration: 900, delay: 500 });
      }
      const w = t.box.w * 0.3;
      const y = -t.box.h + 6;
      g.clear().fillStyle(0xd4ecff, 1).fillEllipse(0, y + 3, w * 2 + d * 2, 7 + d * 3).fillStyle(0xffffff, 1);
      g.fillEllipse(0, y, w * 2, 6 + d * 3);
      g.fillCircle(-w * 0.45, y - d, 3 + d * 1.8).fillCircle(w * 0.4, y - d * 0.8, 3 + d * 1.6).fillCircle(0, y - d * 1.6, 3 + d * 2);
    }
    const g = this.drifts.clear();
    for (let i = 0; i < 12; i++) {
      const x = 30 + i * 112;
      const w = 170 + ((i * 37) % 70);
      g.fillStyle(0xcfe9ff, 0.7).fillEllipse(x, 722, w * 1.05, 14 + d * 11);
      g.fillStyle(0xffffff, 0.95).fillEllipse(x, 727, w, 12 + d * 11);
    }
    for (const [x, y, w] of [[90, 545, 150], [380, 505, 130], [770, 470, 150], [1185, 560, 120]] as const) g.fillStyle(0xffffff, 0.55).fillEllipse(x, y, w * (0.5 + d * 0.12), 8 + d * 3);
  }

  // -- the snowman --

  /** One of the snowman's three balls: a piece of the whole picture, so they meet exactly when stacked. */
  private ball(n: number): Phaser.GameObjects.Image {
    const { r, scene } = this;
    const key = bedsetArt(r.spec.id, 'snowman');
    const tex = scene.textures.get(key);
    const { width: w, height: h } = tex.get('__BASE');
    const cuts = [1, r.at.balls[0], r.at.balls[1], 0];
    const name = `ball${n}`;
    const y = Math.round(cuts[n + 1]! * h);
    if (!tex.has(name)) tex.add(name, 0, 0, y, w, Math.round(cuts[n]! * h) - y);
    return scene.add.image(0, 0, key, name);
  }

  /** A ball rolls out of the globe across the floor and up onto the pile. */
  private ballRolls(n: number): void {
    const { scene, r } = this;
    const whole = r.piece('snowman');
    const scale = whole.scale;
    const tall = whole.displayHeight;
    whole.destroy();
    const cuts = [1, r.at.balls[0], r.at.balls[1], 0];
    const img = this.ball(n).setScale(scale).setDepth(BUILD[0]!.y + n);
    const mid = tall * (1 - (cuts[n]! + cuts[n + 1]!) / 2);
    const to = { x: BUILD[0]!.x, y: BUILD[0]!.y - mid };
    this.balls.push(img);
    const from = { x: r.show.x, y: r.show.y - 20 };
    // It rolls as a plain ball, growing, and is itself as it lands.
    const roll = scene.add.image(from.x, from.y, TEX.snowball).setDepth(DEPTH.fx - 30);
    img.setVisible(false);
    run(
      scene,
      1000,
      (k) => {
        const up = k > 0.72 ? smooth((k - 0.72) / 0.28) : 0;
        const floorY = lerp(from.y, BUILD[0]!.y - 26, Math.min(1, k * 1.5));
        roll.setPosition(lerp(from.x, to.x + (k < 0.72 ? 70 * (1 - k) : 0), Math.min(1, k * 1.2)), lerp(floorY, to.y, up) - Math.sin(up * Math.PI) * 50 - Math.abs(Math.sin(k * 14)) * 14 * (1 - up));
        roll.setScale(0.8 + k * (2.6 - n * 0.5)).setAngle(-k * 900);
      },
      () => {
        roll.destroy();
        img.setVisible(true).setPosition(to.x, to.y);
        squash(scene, img, scale, scale, 0.25, 110);
        burst(scene, to.x, to.y, { count: 22, texture: TEX.snowball, colors: [0xffffff], speed: 220, gravity: 500, scale: 0.5, blend: false });
        sfxKnock(260 - n * 40);
        sfxPoof();
        this.r.toys.forEach((t, i) => i % 3 === n && t.jump(26, 120));
      },
    );
  }

  /** His head goes on, and he is alive: a jump, a shout, and after her. */
  private wake(): void {
    this.ballRolls(2);
    this.busy = true;
    this.after(1350, () => {
      const { scene, r } = this;
      const at = BUILD[0]!;
      for (const b of this.balls) b.destroy();
      this.balls = [];
      const man = new Follower(r, r.piece('snowman'), at.x, at.y, 120, 230);
      this.followers.push(man);
      man.hop(90, 240);
      sfxSummon();
      this.after(200, () => sfxShout(1.5));
      burst(scene, at.x, at.y - 90, { count: 46, texture: TEX.star, colors: [0xffffff, 0xffd23f, 0x7ad9ff], speed: 380 });
      this.allJump(50, 190);
      this.busy = false;
    });
  }

  private little(): void {
    const { r, scene } = this;
    const at = BUILD[1]!;
    const img = r.piece('snowman');
    img.setScale(img.scale * 0.58);
    const small = new Follower(r, img, at.x, at.y, 185, 290);
    this.followers.push(small);
    small.obj.setScale(0);
    small.held = true;
    scene.tweens.add({ targets: small.obj, scale: 1, duration: 700, ease: 'Back.easeOut' });
    burst(scene, at.x, at.y - 40, { count: 40, texture: TEX.snowball, colors: [0xffffff], speed: 260, scale: 0.6, blend: false });
    this.after(300, () => { sfxShout(2.1); });
    this.after(750, () => { small.held = false; small.hop(80, 200); this.followers[0]?.hop(60, 200); sfxBoing(); });
    this.hold(1300);
  }

  // -- the rest of it --

  /** Snowballs both ways: his at the toys and at her, and every one that lands is a white puff and a jump. */
  private fight(): void {
    const { scene, r } = this;
    const throwers = this.followers;
    if (!throwers.length) return this.hold(600);
    this.beats(12, 230, (i) => {
      const who = throwers[i % throwers.length]!;
      const from = { x: who.x, y: who.y - who.tall * 0.55 };
      who.hop(26, 90);
      const back = i % 4 === 3;
      const toy = r.toys[(i * 5) % r.toys.length]!;
      const target: Actor | null = back ? null : toy;
      const at = target ? { x: target.home.x, y: target.home.y - target.tall / 2 } : { x: r.hero.x, y: r.hero.y - 70 };
      const ball = scene.add.image(from.x, from.y, TEX.snowball).setDepth(DEPTH.fx - 1).setScale(1.5);
      sfxWhoosh();
      run(scene, 480, (k) => ball.setPosition(lerp(from.x, at.x, k), lerp(from.y, at.y, k) - Math.sin(k * Math.PI) * 130), () => {
        ball.destroy();
        sfxPoof();
        burst(scene, at.x, at.y, { count: 24, texture: TEX.snowball, colors: [0xffffff, 0xdff4ff], speed: 260, gravity: 600, scale: 0.55, blend: false });
        if (target) target.jump(44, 140);
        else r.hero.hop();
      });
    });
    this.hold(3300);
  }

  /** The floor freezes: she slides wherever she goes, for a while. */
  private ice(): void {
    const { scene } = this;
    sfxFreeze();
    this.slideFor = 9;
    this.slide.set(this.r.controls.move.x, this.r.controls.move.y).scale(330);
    const sheen = scene.add.graphics().setDepth(DEPTH.floor + 4).setAlpha(0);
    sheen.fillStyle(0xbfeaff, 0.55).fillRect(0, 392, GAME_WIDTH, 330);
    for (let i = 0; i < 9; i++) sheen.fillStyle(0xffffff, 0.4).fillPoints([{ x: 60 + i * 150, y: 392 }, { x: 95 + i * 150, y: 392 }, { x: 20 + i * 150, y: 722 }, { x: -30 + i * 150, y: 722 }] as Phaser.Math.Vector2[], true);
    scene.tweens.add({ targets: sheen, alpha: 1, duration: 500 });
    this.after(8500, () => scene.tweens.add({ targets: sheen, alpha: 0, duration: 600, onComplete: () => sheen.destroy() }));
    // The toys skate a little way too.
    for (const [i, t] of this.r.toys.entries()) {
      const { x, y } = t.spot;
      scene.tweens.add({ targets: t.home, x: x + (i % 2 ? 46 : -46), y, duration: 700, delay: 200 + i * 60, yoyo: true, repeat: 1, ease: 'Sine.easeInOut', onComplete: () => { t.home.x = x; } });
    }
    this.hold(3400);
  }

  /** A snowball as tall as she is rolls the length of the room, and everything hops over it. */
  private giant(): void {
    const { scene, r } = this;
    const ball = scene.add.image(-80, 600, TEX.snowball).setDepth(600).setScale(1.5);
    const hopped = new Set<unknown>();
    sfxStomp();
    run(
      scene,
      2300,
      (k) => {
        const s = 2.5 + k * 4.5;
        ball.setScale(s).setAngle(k * 1100).setPosition(lerp(-80, 860, k), 640 - s * 13).setDepth(630);
        for (const t of [...r.toys, ...this.followers]) {
          const x = t instanceof Follower ? t.x : t.home.x;
          if (hopped.has(t) || Math.abs(x - ball.x) > 70) continue;
          hopped.add(t);
          if (t instanceof Follower) t.hop(150, 240);
          else t.jump(150, 240);
        }
        if (!hopped.has(r.hero) && Math.abs(r.hero.x - ball.x) < 80 && !this.riding) {
          hopped.add(r.hero);
          this.heroUp(170, 270);
          sfxBoing();
        }
      },
      () => {
        sfxPoof();
        sfxStomp();
        shake(scene, 2, 260);
        for (let i = 0; i < 3; i++) burst(scene, ball.x + (i - 1) * 40, ball.y, { count: 46, texture: TEX.snowball, colors: [0xffffff, 0xdff4ff], speed: 520, gravity: 700, scale: 0.9, life: 1000, blend: false });
        ball.destroy();
        this.allJump(60, 200);
      },
      'Quad.easeIn',
    );
    this.hold(2900);
  }

  /** Round and up she goes with all the toys, in a whirl of snow, and floats down. */
  private whirl(): void {
    const { scene, r } = this;
    sfxWhoosh();
    sfxSummon();
    const c = { x: 560, y: 590 };
    const all = r.toys.map((t) => ({ t, a: Math.atan2(t.spot.y - c.y, t.spot.x - c.x), d: Math.hypot(t.spot.x - c.x, (t.spot.y - c.y) * 2) }));
    const ring = scene.add.particles(0, 0, TEX.snowball, { lifespan: 500, scale: { start: 0.7, end: 0.1 }, alpha: { start: 1, end: 0 }, speed: 30, emitting: false }).setDepth(DEPTH.fx - 10);
    for (const { t } of all) t.settle();
    run(
      scene,
      3000,
      (k) => {
        const e = Math.sin(k * Math.PI);
        for (const { t, a, d } of all) {
          const b = a + smooth(k) * Math.PI * 4;
          t.home.x = lerp(t.spot.x, c.x + Math.cos(b) * d, Math.min(1, e * 4));
          t.home.y = Phaser.Math.Clamp(lerp(t.spot.y, c.y + (Math.sin(b) * d) / 2, Math.min(1, e * 4)), 500, 715);
          t.rise = e * (90 + (d % 70));
        }
        for (let i = 0; i < 3; i++) {
          const b = k * 40 + i * 2.1;
          ring.emitParticleAt(c.x + Math.cos(b) * (120 + i * 90), c.y - 40 - i * 70 + Math.sin(b) * 40);
        }
        r.hero.rise = e * 150;
        for (const f of this.followers) f.rise = e * 110;
      },
      () => {
        for (const { t } of all) {
          t.home.x = t.spot.x;
          t.home.y = t.spot.y;
          t.rise = 0;
        }
        r.hero.rise = 0;
        for (const f of this.followers) f.rise = 0;
        r.hero.hop();
        sfxTwinkle();
        this.after(600, () => ring.destroy());
      },
    );
    this.hold(3300);
  }

  override update(dt: number): void {
    // The globe's own snow: flung round when shaken, then sinking.
    this.stir = Math.max(0.15, this.stir - dt * 0.22);
    const { x, y, r: rad } = this.glass;
    for (const f of this.flakes) {
      f.a += dt * f.s * (0.4 + this.stir * 7);
      const d = f.d * rad * 0.95;
      const low = (1 - this.stir) * 0.35;
      const fy = Math.sin(f.a) * d;
      f.img.setPosition(x + Math.cos(f.a * 0.9) * Math.sqrt(Math.max(0, rad * rad * 0.9 - fy * fy)) * f.d, y + fy * (1 - low) + rad * low);
    }
    if (this.slideFor > 0) {
      this.slideFor -= dt;
      const { hero, controls, floor } = this.r;
      const m = controls.move;
      this.slide.x += (m.x * 430 - this.slide.x) * Math.min(1, dt * 1.3);
      this.slide.y += (m.y * 430 - this.slide.y) * Math.min(1, dt * 1.3);
      // What she would have walked is already done; the rest of the slide is on top.
      const on = Math.min(1, this.slideFor);
      hero.place(Phaser.Math.Clamp(hero.x + (this.slide.x - m.x * 200) * dt * on, floor.left, floor.right), Phaser.Math.Clamp(hero.y + (this.slide.y - m.y * 200) * dt * on, floor.top, floor.bottom));
      if (this.slide.length() > 90 && Math.random() < 0.5) burst(this.scene, hero.x, hero.y, { count: 3, colors: [0xffffff, 0x9adfff], speed: 90, gravity: 200, life: 350, scale: 0.8 });
    }
  }

  state(): string {
    return `${this.act}:snow${this.depth}:balls${this.balls.length}`;
  }
}
