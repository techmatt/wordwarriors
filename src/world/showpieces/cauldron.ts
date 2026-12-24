/**
 * The wizard's cauldron: each press zaps the room another way, and all of it
 * wears off. The toys turn into frogs that hop about or cupcakes she can eat;
 * she goes tiny, or a stamping giant, or every colour of the rainbow; or
 * everything floats off in bubbles. Once she has had all six, two at a time.
 */

import Phaser from 'phaser';

import { bedsetArt } from '../../../content/house/bedrooms';
import { sfxBoing, sfxGrow, sfxHeal, sfxKnock, sfxNote, sfxPoof, sfxShout, sfxStomp, sfxSummon, sfxTwinkle, sfxZap } from '../../audio/sfx';
import { DEPTH } from '../../config';
import { burst, dustPuff, shake, shockwave, squash } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { Showpiece, rnd, run, toward, type Toy } from './show';

type Spell = 'frogs' | 'tiny' | 'cupcakes' | 'giant' | 'rainbow' | 'float';
const FIRST: Spell[] = ['frogs', 'tiny', 'cupcakes', 'giant', 'rainbow', 'float'];
const PAIRS: [Spell, Spell][] = [['frogs', 'giant'], ['cupcakes', 'tiny'], ['float', 'rainbow'], ['frogs', 'float'], ['cupcakes', 'giant'], ['rainbow', 'tiny']];
const RAINBOW = [0xff5a5a, 0xffa030, 0xffe040, 0x50e060, 0x40b0ff, 0xb070ff];
const COLOR: Record<Spell, number> = { frogs: 0x7be04a, tiny: 0x7ad9ff, cupcakes: 0xff8ad0, giant: 0xff9a3a, rainbow: 0xffffff, float: 0xc8a0ff };
/** How long a spell lasts. */
const LASTS = 8;

export class Cauldron extends Showpiece {
  private img!: Phaser.GameObjects.Image;
  private brew = { x: 0, y: 0, w: 0 };
  private bubbleIn = 0;
  /** Seconds each spell has left. */
  private left: Partial<Record<Spell, number>> = {};
  private hopIn = new Map<Toy, number>();
  private bubbles = new Map<Toy | 'hero', Phaser.GameObjects.Image>();
  private arc: Phaser.GameObjects.Graphics | null = null;
  private wasAt = 0;
  private stepped = 0;
  private clock = 0;

  build(): void {
    const { r } = this;
    this.img = r.piece('cauldron');
    r.spot('cauldron', r.show.x, r.show.y, [this.img]);
    const [x, y, w] = r.at.brew;
    this.brew = { x: r.show.x + (x - 0.5) * this.img.displayWidth, y: r.show.y + (y - 1) * this.img.displayHeight, w: w * this.img.displayWidth };
  }

  press(): void {
    const spells = this.turn < FIRST.length ? [FIRST[this.turn]!] : PAIRS[(this.turn - FIRST.length) % PAIRS.length]!;
    this.turn++;
    const { scene, brew, img } = this;
    squash(scene, img, img.scale, img.scale, 0.18, 130);
    sfxZap();
    const color = COLOR[spells[0]!];
    burst(scene, brew.x, brew.y, { count: 50, texture: TEX.bubble, colors: [color, 0xffffff], speed: 460, gravity: 500, life: 1000, scale: 0.5, blend: false });
    shockwave(scene, brew.x, brew.y, color, 700, 700);
    // The zap reaches everything a moment later: every toy gets a bolt of its own.
    const g = scene.add.graphics().setDepth(DEPTH.fx - 2).setBlendMode(Phaser.BlendModes.ADD);
    for (const to of [...this.r.toys.map((t) => ({ x: t.home.x, y: t.home.y - t.tall / 2 })), { x: this.r.hero.x, y: this.r.hero.y - 60 }]) this.bolt(g, to, color);
    scene.tweens.add({ targets: g, alpha: 0, duration: 420, onComplete: () => g.destroy() });
    this.after(160, () => spells.forEach((s) => this.cast(s)));
    this.hold(1300);
  }

  private bolt(g: Phaser.GameObjects.Graphics, to: { x: number; y: number }, color: number): void {
    const { brew } = this;
    for (const [w, c, a] of [[9, color, 0.5], [3, 0xffffff, 0.95]] as const) {
      g.lineStyle(w, c, a).beginPath().moveTo(brew.x, brew.y);
      for (let i = 1; i < 7; i++) g.lineTo(Phaser.Math.Linear(brew.x, to.x, i / 7) + rnd(-16, 16), Phaser.Math.Linear(brew.y, to.y, i / 7) + rnd(-16, 16));
      g.lineTo(to.x, to.y).strokePath();
    }
  }

  private cast(s: Spell): void {
    const { r, scene } = this;
    if (s === 'frogs' || s === 'cupcakes') {
      this.end(s === 'frogs' ? 'cupcakes' : 'frogs');
      const key = bedsetArt(r.spec.id, s === 'frogs' ? 'frog' : 'cupcake');
      r.toys.forEach((t, i) =>
        this.after(i * 55, () => {
          sfxPoof();
          burst(scene, t.home.x, t.home.y - t.tall / 2, { count: 16, texture: TEX.smoke, colors: [COLOR[s], 0xffffff], speed: 170, gravity: -60, scale: 0.6, blend: false });
          t.dress(key);
          squash(scene, t.img, t.scale, t.scale, 0.3, 110);
          this.hopIn.set(t, rnd(0.2, 1.2));
        }),
      );
    } else if (s === 'tiny' || s === 'giant') {
      this.end(s === 'tiny' ? 'giant' : 'tiny');
      if (s === 'tiny') for (let i = 0; i < 4; i++) this.after(i * 90, () => sfxNote(6 + i * 2, 'sine'));
      else sfxGrow();
      this.grow(s === 'tiny' ? 0.42 : 1.85);
    } else if (s === 'rainbow') {
      sfxSummon();
      this.rainbow();
    } else {
      sfxHeal();
      for (const who of [...r.toys, 'hero' as const]) {
        if (this.bubbles.has(who)) continue;
        const b = scene.add.image(0, 0, TEX.bubble).setDepth(DEPTH.fx - 30).setTint(0xf0e0ff).setScale(0);
        this.bubbles.set(who, b);
        scene.tweens.add({ targets: b, scale: who === 'hero' ? 2 * r.hero.size : 1.45, duration: 420, ease: 'Back.easeOut' });
      }
    }
    this.left[s] = LASTS;
  }

  private grow(size: number): void {
    const { hero, scene } = { hero: this.r.hero, scene: this.scene };
    burst(scene, hero.x, hero.y - 60, { count: 26, texture: TEX.star, colors: this.r.show.colors });
    scene.tweens.add({ targets: hero, size, duration: 480, ease: 'Back.easeOut' });
    // Her bubble stretches with her.
    const b = this.bubbles.get('hero');
    if (b) scene.tweens.add({ targets: b, scale: 2 * size, duration: 480, ease: 'Back.easeOut' });
  }

  /** A rainbow over the whole room, drawn from one side to the other. */
  private rainbow(): void {
    const { scene } = this;
    this.arc?.destroy();
    const g = (this.arc = scene.add.graphics().setDepth(-20).setAlpha(0.85));
    run(scene, 900, (k) => {
      if (!g.active) return;
      g.clear();
      RAINBOW.forEach((c, i) => g.lineStyle(17, c, 0.85).beginPath().arc(560, 560, 480 - i * 16, Math.PI, Math.PI + Math.PI * k, false).strokePath());
    });
  }

  /** A spell wears off, with a pop. */
  private end(s: Spell): void {
    if (this.left[s] === undefined) return;
    delete this.left[s];
    const { r, scene } = this;
    if (s === 'frogs' || s === 'cupcakes') {
      for (const t of r.toys) if (t.dressed) this.back(t);
      sfxPoof();
    } else if (s === 'tiny' || s === 'giant') {
      sfxBoing();
      this.grow(1);
    } else if (s === 'rainbow') {
      r.hero.tint(null);
      const g = this.arc;
      this.arc = null;
      if (g) scene.tweens.add({ targets: g, alpha: 0, duration: 500, onComplete: () => g.destroy() });
    } else {
      for (const [who, b] of this.bubbles) {
        const at = { x: b.x, y: b.y };
        b.destroy();
        burst(scene, at.x, at.y, { count: 9, texture: TEX.bubble, colors: [0xffffff, 0xe0c8ff], speed: 160, scale: 0.3, blend: false });
        if (who === 'hero') scene.tweens.add({ targets: r.hero, rise: 0, duration: 380, ease: 'Bounce.easeOut' });
        else scene.tweens.add({ targets: who, rise: 0, duration: 420, ease: 'Bounce.easeOut' });
      }
      this.bubbles.clear();
      sfxTwinkle();
    }
  }

  private back(t: Toy): void {
    burst(this.scene, t.home.x, t.home.y - t.tall / 2, { count: 12, texture: TEX.smoke, colors: [0xffffff, 0xe8d8ff], speed: 140, gravity: -60, scale: 0.55, blend: false });
    t.undress();
  }

  override update(dt: number): void {
    const { r, scene, brew } = this;
    this.clock += dt;
    // It bubbles away by itself.
    this.bubbleIn -= dt;
    if (this.bubbleIn <= 0) {
      this.bubbleIn = rnd(0.12, 0.34);
      const next = COLOR[this.turn < FIRST.length ? FIRST[this.turn]! : PAIRS[(this.turn - FIRST.length) % PAIRS.length]![0]];
      const b = scene.add.image(brew.x + rnd(-0.75, 0.75) * brew.w, brew.y, TEX.bubble).setTint(next).setDepth(2).setScale(0.08);
      scene.tweens.add({ targets: b, y: brew.y - rnd(60, 170), x: b.x + rnd(-24, 24), scale: rnd(0.2, 0.42), duration: rnd(900, 1600), ease: 'Sine.easeOut', onComplete: () => b.destroy() });
    }

    if (this.left.frogs !== undefined)
      for (const t of r.toys) {
        const n = (this.hopIn.get(t) ?? 1) - dt;
        this.hopIn.set(t, n > 0 ? n : rnd(0.7, 1.9));
        if (n > 0 || t.busy || this.bubbles.has(t)) continue;
        // About its own place, never off across the room.
        t.jump(rnd(36, 78), 190);
        scene.tweens.add({ targets: t.home, x: t.spot.x + rnd(-42, 42), duration: 380 });
        if (Math.random() < 0.4) sfxShout(rnd(0.55, 0.75));
      }
    else for (const t of r.toys) if (this.hopIn.has(t)) { this.hopIn.delete(t); scene.tweens.killTweensOf(t.home); scene.tweens.add({ targets: t.home, x: t.spot.x, duration: 260 }); }

    // A cupcake she walks up to is eaten, and there is the toy again.
    if (this.left.cupcakes !== undefined)
      for (const t of r.toys) {
        if (!t.dressed || t.busy || Math.hypot(t.home.x - r.hero.x, t.home.y - r.hero.y) > 62) continue;
        this.back(t);
        sfxKnock(500);
        this.after(110, () => sfxKnock(420));
        r.hero.hop();
        burst(scene, t.home.x, t.home.y - 60, { count: 18, texture: TEX.heart, colors: [0xff8ad0, 0xff5a7a, 0xffffff], speed: 220, blend: false });
        this.drift('😋', r.hero.x, r.hero.y - 150);
      }

    // A giant's steps shake the toys.
    if (this.left.giant !== undefined) {
      this.stepped += Math.abs(r.hero.x - this.wasAt);
      if (this.stepped > 95) {
        this.stepped = 0;
        sfxStomp();
        shake(scene, 1.2, 130);
        dustPuff(scene, r.hero.x, r.hero.y, 90, [0xffffff, 0xe0d0f0], 6);
        for (const t of r.toys) if (Math.hypot(t.home.x - r.hero.x, t.home.y - r.hero.y) < 270 && !this.bubbles.has(t)) t.jump(26, 110);
      }
    }
    this.wasAt = r.hero.x;

    if (this.left.rainbow !== undefined) {
      // Bright at her feet and pale by her head, so her face stays her own.
      const hue = (at: number, strong: number) => (Phaser.Display.Color.HSVToRGB((this.clock * 0.55 + at) % 1, strong, 1) as Phaser.Types.Display.ColorObject).color!;
      r.hero.tint(hue(0, 0.12), hue(0.3, 0.75));
      if (Math.random() < 0.45) burst(scene, r.hero.x, r.hero.y - r.hero.rise - 50 * r.hero.size, { count: 2, texture: TEX.star, colors: RAINBOW, speed: 90, gravity: 60, life: 800, blend: false, scale: 0.8 });
    }

    if (this.left.float !== undefined) {
      r.toys.forEach((t, i) => {
        t.rise = toward(t.rise, 90 + (i % 4) * 34 + Math.sin(this.clock * 1.7 + i) * 14, dt * 120);
        this.bubbles.get(t)?.setPosition(t.home.x, t.home.y - t.rise - t.tall / 2);
      });
      r.hero.rise = toward(r.hero.rise, 110 + Math.sin(this.clock * 2) * 16, dt * 150);
      this.bubbles.get('hero')?.setPosition(r.hero.x, r.hero.y - r.hero.rise - 62 * r.hero.size);
    }

    for (const s of Object.keys(this.left) as Spell[]) {
      this.left[s]! -= dt;
      if (this.left[s]! <= 0) this.end(s);
    }
  }

  state(): string {
    return Object.keys(this.left).sort().join('+') || 'idle';
  }
}
