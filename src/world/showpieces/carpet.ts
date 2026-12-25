/**
 * The desert palace's flying carpet and its lamp, two places to press. The
 * carpet takes her round the room, steering, somebody new aboard or something
 * new behind it each time. Out of the lamp comes a genie who does one silly
 * thing, never the same as last time, and is sucked back in.
 */

import Phaser from 'phaser';

import { sfxBoing, sfxFanfare, sfxGrow, sfxHeal, sfxKnock, sfxNote, sfxOink, sfxPoof, sfxShout, sfxStomp, sfxSummon, sfxTwinkle, sfxWhoosh } from '../../audio/sfx';
import { DEPTH, GAME_WIDTH } from '../../config';
import { burst, dustPuff, shake, shockwave, squash } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import type { Spot } from '../RoomScene';
import { Flight } from './flight';
import { Showpiece, lerp, rnd, run, smooth, type Point, type Toy } from './show';

const GAGS = ['sneeze', 'pizza', 'hats', 'shrink', 'upside', 'disco', 'ducks', 'parade', 'bubbles', 'muscles'] as const;
type Gag = (typeof GAGS)[number];
const RIDES = [
  { behind: 'stars', prizes: ['⭐', '⭐', '⭐', '⭐', '⭐'] },
  { behind: 'petals', prizes: ['🌙', '⭐', '🌙', '⭐', '🌙'] },
  { behind: 'coins', prizes: ['🍇', '🍉', '🍇', '🍉', '🍇'] },
  { behind: 'bubbles', prizes: ['🦋', '🎈', '🦋', '🎈', '🦋', '🎈'] },
] as const;
/** Where the genie comes to: over the middle of the room, his smoke down to the lamp. */
const STAGE: Point = { x: 640, y: 372 };

export class Carpet extends Showpiece {
  private spot!: Spot;
  private lampSpot!: Spot;
  private rug!: Phaser.GameObjects.Image;
  private lamp!: Phaser.GameObjects.Image;
  private spout: Point = { x: 0, y: 0 };
  private flight: Flight | null = null;
  /** Who rides with her: `x` how far beside her now, `side` the side it is making for (behind her as she flies). */
  private rider: { toy: Toy; x: number; side: number } | null = null;
  private rides = 0;
  private rubs = 0;
  private gag: Gag | '' = '';
  private t = 0;
  private trailT = 0;
  private genie: Phaser.GameObjects.Image | null = null;
  private genieScale = 1;
  private smoke: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  build(): void {
    const { r } = this;
    this.rug = r.piece('carpet');
    this.spot = r.spot('carpet', r.show.x - 65, r.show.y, [this.rug]);
    this.lamp = r.piece('lamp');
    this.lampSpot = r.spot('lamp_magic', r.show.x + 150, r.show.y, [this.lamp]);
    const [sx, sy] = r.at.spout;
    this.spout = { x: this.lampSpot.x + (sx - 0.5) * this.lamp.displayWidth, y: this.lampSpot.y + (sy - 1) * this.lamp.displayHeight };
  }

  press(spot: Spot): void {
    this.turn++;
    if (spot === this.lampSpot) this.rub();
    else this.board();
  }

  // -- the ride --

  private board(): void {
    const { r, scene } = this;
    const ride = RIDES[this.rides % RIDES.length]!;
    // From the second ride on somebody comes too: the toy nearest the carpet, a different one each time.
    const near = [...r.toys].sort((a, b) => Math.hypot(a.home.x - this.spot.x, a.home.y - this.spot.y) - Math.hypot(b.home.x - this.spot.x, b.home.y - this.spot.y));
    this.rider = this.rides ? { toy: near[(this.rides - 1) % near.length]!, x: -74, side: -1 } : null;
    this.rides++;
    this.busy = true;
    this.riding = true;
    const { hero } = r;
    const from = { x: hero.x, y: hero.y };
    const toy = this.rider?.toy;
    const its = toy && { ...toy.home };
    toy?.settle();
    sfxBoing();
    // On she hops, and whoever comes too; up it wobbles.
    run(
      scene,
      300,
      (k) => {
        hero.place(lerp(from.x, this.spot.x, k), lerp(from.y, 500, k));
        hero.rise = lerp(0, 500 - (this.spot.y - 34), k) + Math.sin(k * Math.PI) * 60;
        hero.over = 431;
        if (!toy || !its) return;
        toy.home.x = lerp(its.x, this.spot.x - 74, k);
        toy.home.y = lerp(its.y, 500, k);
        toy.rise = hero.rise + Math.sin(k * Math.PI) * 50;
      },
      () => {
        sfxSummon();
        squash(scene, this.rug, this.rug.scale, this.rug.scale, 0.2, 120);
        burst(scene, this.spot.x, this.spot.y - 30, { count: 34, texture: TEX.star, colors: r.show.colors, speed: 340 });
        this.flight = new Flight(r, { ms: 10500, speed: 420, prizes: [...ride.prizes] });
        this.flight.x = this.spot.x;
        this.flight.y = this.spot.y - 34;
        this.flight.vy = -300;
      },
    );
  }

  override green(): void {
    if (!this.flight) return;
    this.flight.boost();
    const { hero } = this.r;
    burst(this.scene, hero.x, hero.y - hero.rise, { count: 20, texture: TEX.star, colors: this.r.show.colors, speed: 260 });
  }

  private sail(dt: number): void {
    const f = this.flight!;
    const { r, scene } = this;
    const on = f.update(dt);
    const { hero } = r;
    const feet = hero.y - hero.rise;
    const [rx, ry] = r.at.ride;
    // Under her feet: the carpet's place on the screen, whatever its spot's own.
    const wave = Math.sin(this.t * 7);
    const tilt = Phaser.Math.Clamp(f.vx / 32, -14, 14);
    this.spot.obj.setPosition(hero.x - (rx - 0.5) * this.rug.displayWidth, feet + (1 - ry) * this.rug.displayHeight + wave * 3).setDepth(430.8);
    this.rug.setAngle(tilt);
    if (this.rider) {
      const { rider } = this;
      const { toy } = rider;
      // It scuttles round behind her when she turns; hovering, it stays where it is.
      if (Math.abs(f.vx) > 40) rider.side = -Math.sign(f.vx);
      rider.x += (rider.side * 74 - rider.x) * Math.min(1, dt * 8);
      toy.home.x = hero.x + rider.x;
      toy.home.y = hero.y;
      toy.rise = hero.rise + wave * 3 - 6;
      toy.obj.setDepth(430.9);
    }
    this.trailT -= dt;
    if (this.trailT <= 0) {
      this.trailT = 0.05;
      const kind = RIDES[(this.rides - 1) % RIDES.length]!.behind;
      const at = { x: hero.x - Math.sign(f.vx || 1) * rnd(40, 120), y: feet + 14 };
      const look = {
        stars: { texture: TEX.star, colors: [0xffd23f, 0xffffff] },
        petals: { texture: TEX.leaf, colors: [0xff8a3a, 0xffd23f, 0xff6a8a] },
        coins: { texture: TEX.coin, colors: [0xffffff] },
        bubbles: { texture: TEX.bubble, colors: [0xffffff, 0x9af0e8], scale: 0.35 },
      }[kind];
      burst(scene, at.x, at.y, { count: 3, speed: 70, gravity: kind === 'bubbles' ? -80 : 170, life: 950, blend: false, depth: 430, ...look });
    }
    if (on) return;
    this.flight = null;
    this.alight();
  }

  /** She steps off, the carpet floats home, its rider hops back to its place. */
  private alight(): void {
    const { r, scene } = this;
    const { hero } = r;
    this.riding = false;
    hero.hop();
    sfxTwinkle();
    const from = { x: this.spot.obj.x, y: this.spot.obj.y };
    if (this.rider) {
      const { toy } = this.rider;
      this.rider = null;
      const at = { ...toy.home };
      toy.rise = 0;
      run(scene, 620, (k) => { toy.home.x = lerp(at.x, toy.spot.x, k); toy.home.y = lerp(at.y, toy.spot.y, k); toy.rise = Math.sin(k * Math.PI) * 110; }, () => { toy.rise = 0; toy.home.x = toy.spot.x; toy.home.y = toy.spot.y; sfxBoing(); });
    }
    this.rug.setAngle(0);
    run(
      scene,
      1000,
      (k) => this.spot.obj.setPosition(lerp(from.x, this.spot.x, smooth(k)), lerp(from.y, this.spot.y, smooth(k)) - Math.sin(k * Math.PI) * 70),
      () => {
        this.spot.obj.setPosition(this.spot.x, this.spot.y).setDepth(1);
        sfxPoof();
        dustPuff(scene, this.spot.x, this.spot.y, 110, [0xffe8b0, 0xffffff], 8);
        this.busy = false;
      },
    );
  }

  // -- the lamp --

  private rub(): void {
    const { r, scene } = this;
    const gag = GAGS[this.rubs++ % GAGS.length]!;
    this.gag = gag;
    this.busy = true;
    sfxSummon();
    run(scene, 420, (k) => this.lamp.setAngle(Math.sin(k * Math.PI * 8) * 8 * (1 - k)), () => this.lamp.setAngle(0));
    const smoke = (this.smoke = scene.add
      .particles(0, 0, TEX.smoke, { lifespan: 900, speed: { min: 10, max: 50 }, scale: { start: 0.7, end: 1.7 }, alpha: { start: 0.55, end: 0 }, tint: r.show.colors, frequency: -1 })
      .setDepth(3));
    const g = (this.genie = r.piece('genie', this.spout.x, this.spout.y).setDepth(4));
    this.genieScale = g.scale;
    const s = g.scale;
    run(
      scene,
      620,
      (k) => {
        const e = smooth(k);
        g.setPosition(lerp(this.spout.x, STAGE.x, e), lerp(this.spout.y, STAGE.y, e)).setScale(s * lerp(0.05, 1, e));
        smoke.emitParticleAt(g.x, g.y - 20, 2);
      },
      () => {
        sfxShout(0.8);
        squash(scene, g, s, s, 0.2, 130);
        burst(scene, g.x, g.y - 120, { count: 40, texture: TEX.star, colors: r.show.colors, speed: 400 });
        const ms = this.play(gag, g);
        this.after(ms, () => this.homeAgain());
      },
    );
  }

  /** Down the spout he goes, stretched thin. */
  private homeAgain(): void {
    const { scene } = this;
    const g = this.genie!;
    const s = this.genieScale;
    scene.tweens.killTweensOf(g);
    const from = { x: g.x, y: g.y };
    sfxWhoosh();
    this.genie = null;
    run(
      scene,
      480,
      (k) => {
        const e = k * k;
        g.setPosition(lerp(from.x, this.spout.x, e), lerp(from.y, this.spout.y, e)).setScale(s * lerp(1, 0.04, e), s * lerp(1, 0.2, e));
        this.smoke?.emitParticleAt(g.x, g.y - 10, 2);
      },
      () => {
        g.destroy();
        sfxPoof();
        squash(scene, this.lamp, this.lamp.scale, this.lamp.scale, 0.3, 120);
        burst(scene, this.spout.x, this.spout.y, { count: 20, colors: this.r.show.colors });
        const old = this.smoke;
        this.smoke = null;
        this.after(1000, () => old?.destroy());
        this.gag = '';
        this.busy = false;
      },
    );
  }

  /** What he does this time, over the whole room; how long it takes. */
  private play(gag: Gag, g: Phaser.GameObjects.Image): number {
    const { scene, r } = this;
    const s = this.genieScale;
    const mouth = () => ({ x: g.x, y: g.y - g.displayHeight * 0.62 });
    switch (gag) {
      case 'sneeze': {
        // Ah… ah… CHOO: every toy is blown across the floor, and scuttles back.
        [0, 1, 2].forEach((i) => this.after(i * 380, () => { sfxNote(i * 2, 'sine'); scene.tweens.add({ targets: g, scaleY: s * (1.06 + i * 0.07), scaleX: s * (0.98 - i * 0.03), y: STAGE.y - 8 - i * 8, duration: 300 }); }));
        this.after(1250, () => {
          sfxPoof();
          sfxStomp();
          sfxShout(1.1);
          shake(scene, 3, 300);
          squash(scene, g, s, s, 0.4, 130);
          for (let i = 0; i < 3; i++) this.after(i * 70, () => burst(scene, mouth().x, mouth().y, { count: 40, texture: TEX.smoke, colors: [0xffffff, ...r.show.colors], speed: 760, gravity: 200, life: 900, blend: false, scale: 0.9 }));
          for (const t of r.toys) {
            const away = Phaser.Math.Clamp(t.spot.x + (t.spot.x < 640 ? -1 : 1) * rnd(120, 230), 100, 1010);
            scene.tweens.chain({ targets: t.home, tweens: [{ x: away, duration: 420, ease: 'Quad.easeOut' }, { x: t.spot.x, duration: 700, delay: 500, ease: 'Sine.easeInOut' }] });
            t.jump(70, 210);
          }
          this.heroUp(90, 240);
        });
        return 3100;
      }
      case 'pizza':
      case 'ducks': {
        const things = gag === 'pizza' ? ['🍕', '🍟', '🍕', '🌭'] : ['🦆'];
        scene.tweens.add({ targets: g, x: { from: STAGE.x - 26, to: STAGE.x + 26 }, duration: 260, yoyo: true, repeat: 5, ease: 'Sine.easeInOut' });
        this.beats(22, 120, (i) => {
          const x = 90 + ((i * 211) % 900);
          const t = this.glyph(things[i % things.length]!, x, -50, 46);
          this.lob(t, { x: x + 60, y: -60 }, { x, y: 560 + ((i * 53) % 145) }, 10, 720, () => {
            if (gag === 'ducks') { if (i % 3 === 0) sfxOink(); } else sfxKnock(300 + (i % 5) * 40);
            if (Math.hypot(x - r.hero.x, 620 - r.hero.y) < 130) { r.hero.hop(); if (gag === 'pizza') this.drift('😋', r.hero.x, r.hero.y - 150); }
          }, 650);
        });
        return 3300;
      }
      case 'hats': {
        // A top hat for everybody but the talkers: every toy, the carpet, her.
        sfxFanfare();
        const hats: Phaser.GameObjects.Container[] = [];
        r.toys.forEach((t, i) =>
          this.after(i * 90, () => {
            const h = scene.add.text(0, -420, '🎩', { fontSize: '44px', padding: { x: 4, y: 6 } }).setOrigin(0.5, 0.82);
            const on = scene.add.container(0, 0, [h]);
            t.putOn(on);
            hats.push(on);
            scene.tweens.add({ targets: h, y: -t.box.h + 4, duration: 420, ease: 'Bounce.easeOut', onStart: sfxWhoosh, onComplete: () => { sfxNote(i); t.jump(18, 90); } });
          }),
        );
        const hers = scene.add.text(r.hero.x, -60, '🎩', { fontSize: '56px', padding: { x: 4, y: 6 } }).setOrigin(0.5, 0.82).setDepth(DEPTH.fx - 1);
        const from = -60;
        // It lands on her head and rides there, wherever she goes.
        run(scene, 9000, (k) => hers.setPosition(r.hero.x, lerp(from, r.hero.y - r.hero.up - r.hero.height * 0.93, Math.min(1, k * 14))), () => {
          for (const h of [...hats, hers]) { const m = h.getBounds(); burst(scene, m.centerX, m.centerY, { count: 8, colors: r.show.colors, speed: 160 }); h.destroy(); }
          sfxPoof();
        });
        return 1800;
      }
      case 'shrink':
        // Tiny, squeaky, off round the room like a bee; then far too big.
        sfxNote(9, 'sine');
        scene.tweens.add({ targets: g, scale: s * 0.24, duration: 260, ease: 'Back.easeIn' });
        run(scene, 1700, (k) => g.setPosition(STAGE.x + Math.sin(k * Math.PI * 4) * 420, STAGE.y - 90 + Math.sin(k * Math.PI * 8) * 90), undefined, 'Linear', 300);
        this.beats(7, 250, (i) => sfxShout(2 + (i % 3) * 0.2));
        this.after(2050, () => {
          sfxGrow();
          scene.tweens.add({ targets: g, scale: s * 1.55, x: STAGE.x, y: STAGE.y + 40, duration: 420, ease: 'Back.easeOut' });
        });
        this.after(2600, () => { sfxShout(0.55); sfxStomp(); shake(scene, 2, 300); this.allJump(90, 230); });
        this.after(3300, () => scene.tweens.add({ targets: g, scale: s, duration: 220 }));
        return 3600;
      case 'upside':
        // A snap of the fingers: every toy on its head. He bounces with glee.
        sfxKnock(600);
        squash(scene, g, s, s, 0.35, 130);
        scene.tweens.add({ targets: g, y: STAGE.y - 60, duration: 230, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
        // Not one that is in the middle of its own trick, then or as they turn back (hunt 16: it cut the trick short).
        r.toys.forEach((t, i) =>
          this.after(i * 70, () => {
            sfxNote(8 - i);
            if (t.busy) return;
            const h = t.img.displayHeight;
            scene.tweens.add({ targets: t.img, angle: 180, y: -h, duration: 330, ease: 'Back.easeOut' });
            t.jump(46, 170);
          }),
        );
        this.after(3000, () => { sfxBoing(); r.toys.filter((t) => !t.busy).forEach((t) => { scene.tweens.add({ targets: t.img, angle: 0, y: 0, duration: 300, ease: 'Back.easeOut', onComplete: () => { if (!t.busy) t.rest(); } }); t.jump(40, 150); }); });
        return 3500;
      case 'disco':
        this.beats(14, 220, (i) => {
          sfxNote([0, 0, 7, 5, 4, 2, 4, 0][i % 8]! + 2, 'square', 0.06);
          sfxKnock(i % 2 ? 240 : 130);
          scene.tweens.add({ targets: g, x: STAGE.x + (i % 2 ? 46 : -46), y: STAGE.y - (i % 4 ? 0 : 40), scaleX: (i % 4 < 2 ? 1 : -1) * s, duration: 200, ease: 'Sine.easeInOut' });
          r.crowd().forEach((o, k) => k % 2 === i % 2 && o.jump(34, 100));
          if (i % 2 === 0) r.hero.hop();
          shockwave(scene, 200 + ((i * 263) % 900), 160 + ((i * 97) % 220), r.show.colors[i % r.show.colors.length]!, 130, 420);
          this.drift(i % 2 ? '♪' : '♫', g.x + rnd(-120, 120), g.y - 230, 44, 900);
        });
        this.after(3150, () => scene.tweens.add({ targets: g, x: STAGE.x, y: STAGE.y, scaleX: s, duration: 150 }));
        return 3350;
      case 'parade': {
        // Animals march right through at the front, in step.
        const march = ['🐘', '🐪', '🦒', '🐒', '🦚', '🐢'].map((a, i) => this.glyph(a, -90 - i * 105, 640, i === 0 ? 92 : 74).setDepth(706));
        run(scene, 4200, (k) => march.forEach((m, i) => m.setPosition(-90 - i * 105 + k * (GAME_WIDTH + 760), 660 - Math.abs(Math.sin(k * 44 + i)) * 20).setScale(-1, 1)), () => march.forEach((m) => m.destroy()));
        this.beats(14, 290, (i) => { sfxKnock(i % 2 ? 190 : 140); sfxNote([0, 2, 4, 2, 5, 4, 2][i % 7]!, 'triangle', 0.09); r.toys.forEach((t, k) => k % 2 === i % 2 && t.jump(20, 120)); scene.tweens.add({ targets: g, y: STAGE.y - 16, duration: 130, yoyo: true }); });
        return 4100;
      }
      case 'bubbles':
        // The hiccups, each a bubble bigger than the last.
        this.beats(7, 400, (i) => {
          sfxShout(1.4 + i * 0.12);
          squash(scene, g, s, s, 0.2 + i * 0.02, 80);
          scene.tweens.add({ targets: g, y: STAGE.y - 26, duration: 90, yoyo: true });
          const m = mouth();
          const b = scene.add.image(m.x, m.y, TEX.bubble).setDepth(DEPTH.fx - 30).setTint(r.show.colors[i % r.show.colors.length]!).setScale(0.2);
          const to = { x: 120 + ((i * 383) % 800), y: rnd(120, 300) };
          scene.tweens.add({ targets: b, x: to.x, y: to.y, scale: 0.9 + i * 0.25, duration: 1300, ease: 'Sine.easeOut', onComplete: () => { sfxPoof(); burst(scene, b.x, b.y, { count: 22, texture: TEX.bubble, colors: [0xffffff, 0x9af0e8], speed: 260, scale: 0.35, blend: false }); b.destroy(); } });
        });
        return 3300;
      case 'muscles': {
        // He picks everybody up at once, very proud, and puts them down with a bump.
        sfxGrow();
        scene.tweens.add({ targets: g, scaleX: s * 1.25, scaleY: s * 1.1, duration: 500, ease: 'Back.easeOut' });
        for (const t of r.toys) { scene.tweens.killTweensOf(t); scene.tweens.add({ targets: t, rise: 190 + (t.spot.x % 60), duration: 800, ease: 'Sine.easeOut' }); }
        scene.tweens.killTweensOf(r.hero);
        scene.tweens.add({ targets: r.hero, rise: 150, duration: 800, ease: 'Sine.easeOut' });
        this.beats(5, 380, (i) => { this.after(500, () => { sfxHeal(); scene.tweens.add({ targets: g, y: STAGE.y - 18, duration: 170, yoyo: true }); this.drift('✨', g.x + (i % 2 ? 130 : -130), g.y - 190, 44); }); });
        this.after(2700, () => {
          sfxStomp();
          shake(scene, 2.5, 260);
          for (const t of r.toys) scene.tweens.add({ targets: t, rise: 0, duration: 420, ease: 'Bounce.easeOut' });
          scene.tweens.add({ targets: r.hero, rise: 0, duration: 420, ease: 'Bounce.easeOut' });
          scene.tweens.add({ targets: g, scale: s, duration: 200 });
        });
        return 3300;
      }
    }
  }

  override update(dt: number): void {
    this.t += dt;
    if (this.flight) {
      this.sail(dt);
      return;
    }
    // Waiting, it ripples and floats a little off the floor.
    if (!this.busy || this.gag) this.rug.setPosition(0, -9 - Math.sin(this.t * 2.2) * 6).setAngle(Math.sin(this.t * 1.4) * 1.6);
    // The genie bobs on his smoke, and it trails to the lamp.
    if (this.genie && this.smoke && Math.random() < 0.5) {
      const k = Math.random();
      this.smoke.emitParticleAt(lerp(this.spout.x, this.genie.x, k), lerp(this.spout.y, this.genie.y - 10, k), 1);
    }
  }

  state(): string {
    return this.riding ? `ride${this.rides}` : this.gag || 'ready';
  }
}
