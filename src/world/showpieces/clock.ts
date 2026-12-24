/**
 * The clock tower's lever, which does things to time. Everything bounces and
 * flies out of the clock, and stops dead in mid-air; the next pull runs it
 * all backwards (she too, by her echoes), then in fast forward with the days
 * going by; then very slowly; then it strikes, and round again.
 *
 * Every bounce here is worked out from one time (`tau`) that runs at any rate,
 * so it can stand still or go back. The room's own clock is never touched: the
 * news goes on being told, and she walks about among the frozen things.
 */

import Phaser from 'phaser';

import { sfxBoom, sfxFreeze, sfxNote, sfxTick, sfxTwinkle, sfxWhoosh } from '../../audio/sfx';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../../config';
import { burst, shake, shockwave, squash } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import type { Spot } from '../RoomScene';
import { Showpiece, Toy, lerp, toward, type Actor, type Point } from './show';

const MODES = ['freeze', 'back', 'fast', 'slow', 'strike'] as const;
type Mode = (typeof MODES)[number];
/** How fast time runs in each. */
const RATE: Record<Mode, number> = { freeze: 0, back: -1.25, fast: 3.4, slow: 0.22, strike: 1 };
/** What flies out of the clock, by turns. */
const THINGS = [
  ['⏰', '⭐', '🍩', '🌟'],
  ['🎈', '🍪', '🐠', '⭐'],
  ['🍎', '🦋', '⏰', '🌻'],
];
/** One flight out of the clock and down, in `tau` seconds. */
const FLIGHT = 1.9;
const FLYING = 15;
/** Frozen, it thaws by itself after this long. */
const FROZEN_FOR = 10;

interface Flown {
  img: Phaser.GameObjects.Text;
  dx: number;
  high: number;
  land: number;
  at: number;
}

export class Clock extends Showpiece {
  private spot!: Spot;
  private lever!: Phaser.GameObjects.Image;
  private hands!: Phaser.GameObjects.Graphics;
  private face = { x: 0, y: 0, r: 0 };
  /** The hands' own time; it ticks along by itself. */
  private shown = 7.2;
  private mode: Mode | '' = '';
  private tau = 0;
  private rate = 1;
  /** How much of the bouncing shows, 0 to 1. */
  private gain = 0;
  private left = 0;
  private flown: Flown[] = [];
  private veil!: Phaser.GameObjects.Rectangle;
  private sky: Phaser.GameObjects.Text[] = [];
  private trail: { x: number; y: number; rise: number; face: number }[] = [];
  private trailT = 0;
  private echoes: Phaser.GameObjects.Image[] = [];
  private echoT = 0;
  private ticked = 0;
  private lit = new Set<Actor>();
  private leapT = 0;
  /** It has the room's things in hand; let go once, when it is done. */
  private driving = false;

  build(): void {
    const { r, scene } = this;
    const img = r.piece('clock');
    const [fx, fy, fr] = r.at.face;
    this.face = { x: (fx - 0.5) * img.displayWidth, y: (fy - 1) * img.displayHeight, r: fr * img.displayWidth };
    this.hands = scene.add.graphics().setPosition(this.face.x, this.face.y);
    // The lever stands in a brass box beside the clock, and tips over it.
    const at = img.displayWidth / 2 + 44;
    this.lever = r.piece('lever', at, -20);
    const box = scene.add.graphics();
    box.fillStyle(0x4a2410, 1).fillRoundedRect(at - 34, -36, 68, 38, 9).fillStyle(0xe8a030, 1).fillRoundedRect(at - 30, -32, 60, 30, 7).fillStyle(0xffd88a, 1).fillRoundedRect(at - 26, -29, 52, 8, 4).fillStyle(0x4a2410, 1).fillEllipse(at, -30, 26, 9);
    this.spot = r.spot('clock', r.show.x, r.show.y, [img, this.hands, this.lever, box]);
    this.veil = scene.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH * 1.2, GAME_HEIGHT * 1.2, 0x2a4ab0, 0).setDepth(-30);
    this.sky = ['☀️', '🌙'].map((g) => scene.add.text(0, 0, g, { fontSize: '84px', padding: { x: 8, y: 8 } }).setOrigin(0.5).setDepth(-25).setVisible(false));
  }

  press(): void {
    const mode = MODES[this.turn % MODES.length]!;
    this.turn++;
    this.pull();
    this.start(mode);
  }

  private pull(): void {
    const { scene, lever } = this;
    const to = lever.angle > 0 ? -32 : 32;
    scene.tweens.add({ targets: lever, angle: to, duration: 170, ease: 'Back.easeOut' });
    sfxTick(0);
    this.after(90, () => sfxTick(1));
    const at = { x: this.spot.x + this.face.x, y: this.spot.y + this.face.y };
    burst(scene, at.x, at.y, { count: 26, texture: TEX.star, colors: this.r.show.colors, speed: 360 });
    shockwave(scene, at.x, at.y, 0xffe27a, 420, 520);
  }

  /** Beats that are this pull's alone: the next one ends them. */
  private strokes(n: number, ms: number, beat: (i: number) => void): void {
    const { turn } = this;
    this.beats(n, ms, (i) => this.turn === turn && beat(i));
  }

  private start(mode: Mode): void {
    const { r, scene } = this;
    this.mode = mode;
    for (const e of this.echoes) e.destroy();
    this.echoes = [];
    if (this.leapT > 0) { this.leapT = 0; if (mode !== 'strike') this.heroUp(r.hero.rise, 1); }
    if (mode === 'freeze') {
      // All of it up and out, and then: stop.
      this.fling(THINGS[Math.floor((this.turn - 1) / MODES.length) % THINGS.length]!);
      this.tau = 0;
      this.rate = 1.25;
      this.busy = true;
      sfxWhoosh();
      for (let i = 0; i < 5; i++) this.after(i * 240, () => sfxNote(i * 2));
      this.after(1550, () => {
        this.rate = 0;
        this.left = FROZEN_FOR;
        this.busy = false;
        sfxFreeze();
        sfxBoom(1);
        for (const o of this.moving()) this.tint(o, 0xb8dcff);
        scene.tweens.add({ targets: this.veil, fillAlpha: 0.3, duration: 120 });
        shockwave(scene, 640, 380, 0xbfe6ff, 900, 600);
      });
      this.left = 99;
      return;
    }
    this.thaw();
    for (const s of this.sky) s.setVisible(false);
    if (!this.flown.length) this.fling(THINGS[Math.floor((this.turn - 1) / MODES.length) % THINGS.length]!);
    this.rate = RATE[mode];
    this.busy = true;
    this.after(1000, () => (this.busy = false));
    this.left = { back: 3.8, fast: 4.4, slow: 5, strike: 4.4 }[mode];
    if (mode === 'back') {
      sfxWhoosh();
      this.strokes(9, 330, (i) => sfxNote(9 - i, 'sine'));
      // Her last few seconds again, back to front, as three blue echoes.
      this.echoT = this.trail.length - 1;
      this.echoes = [0, 1, 2].map((i) => scene.add.image(r.hero.x, r.hero.y, r.hero.art).setOrigin(0.5, 1).setTint(0x8ac8ff).setAlpha(0.6 - i * 0.16));
    } else if (mode === 'fast') {
      this.strokes(16, 230, (i) => sfxNote([0, 2, 4, 5, 7, 5, 4, 2][i % 8]! + (i >> 3) * 2, 'square', 0.05));
    } else if (mode === 'slow') {
      this.strokes(6, 780, (i) => sfxNote(-3 - (i % 2) * 2, 'sine', 0.2));
      this.leapT = 0.001;
    } else {
      // It strikes: each stroke lifts the whole room higher.
      this.strokes(6, 640, (i) => {
        sfxBoom(1);
        sfxNote(2, 'sine', 0.22);
        sfxNote(-3, 'sine', 0.22);
        shake(scene, 1 + i * 0.4, 200);
        const at = { x: this.spot.x + this.face.x, y: this.spot.y + this.face.y };
        shockwave(scene, at.x, at.y, r.show.colors[i % r.show.colors.length]!, 380 + i * 130, 700);
        squash(scene, this.spot.obj, 1, 1, 0.1, 110);
        this.drift('🐦', at.x + (i % 2 ? 120 : -120), at.y - 110, 56, 1300);
        this.heroUp(50 + i * 26, 200);
        this.tau = 0;
      });
    }
  }

  /** What bounces: the toys, the people, the bed. */
  private moving(): Actor[] {
    return this.r.crowd();
  }

  private tint(o: Actor, color: number | null): void {
    if (!(o instanceof Toy)) return;
    if (color === null) o.img.clearTint();
    else o.img.setTint(color);
    if (color === null) this.lit.delete(o);
    else this.lit.add(o);
  }

  private thaw(): void {
    for (const o of [...this.lit]) this.tint(o, null);
    this.scene.tweens.add({ targets: this.veil, fillAlpha: 0, duration: 250 });
  }

  private fling(things: string[]): void {
    this.clear();
    for (let i = 0; i < FLYING; i++) {
      const img = this.glyph(things[i % things.length]!, 0, 0, 44).setVisible(false).setDepth(DEPTH.fx - 50);
      const side = i % 2 ? 1 : -1;
      this.flown.push({ img, dx: side * (70 + ((i * 61) % 390)), high: 90 + ((i * 47) % 130), land: 560 + ((i * 37) % 130), at: (i / FLYING) * FLIGHT });
    }
  }

  private clear(): void {
    for (const f of this.flown) f.img.destroy();
    this.flown = [];
  }

  /** The end of a mode: everything comes down and goes on as ever. */
  private stop(): void {
    this.mode = '';
    this.thaw();
    this.echoes.forEach((e) => e.destroy());
    this.echoes = [];
    for (const s of this.sky) s.setVisible(false);
    for (const f of this.flown) burst(this.scene, f.img.x, f.img.y, { count: f.img.visible ? 6 : 0, colors: this.r.show.colors, speed: 140, scale: 0.8 });
    this.clear();
    sfxTwinkle();
  }

  override update(dt: number): void {
    const { r, face } = this;
    const { hero } = r;
    // Her own last three seconds, for the echoes.
    this.trailT += dt;
    if (this.trailT > 0.05 && this.mode !== 'back') {
      this.trailT = 0;
      this.trail.push({ x: hero.x, y: hero.y, rise: hero.up, face: hero.facing });
      if (this.trail.length > 64) this.trail.shift();
    }

    if (this.mode) {
      this.tau += dt * this.rate;
      this.left -= dt;
      this.gain = toward(this.gain, this.left < 0.5 && this.rate !== 0 ? 0 : 1, dt * 3);
      if (this.rate === 0 && this.left <= 0) {
        // Nobody pulled it again: time starts by itself.
        this.thaw();
        this.rate = 1;
        this.left = 1.6;
      } else if (this.left <= 0) this.stop();
    } else this.gain = toward(this.gain, 0, dt * 3);

    const live = this.mode !== '';
    if (live || this.gain > 0) {
      this.driving = true;
      this.moving().forEach((o, i) => {
        // The people only a little, so they can be followed as they talk.
        const toy = o instanceof Toy;
        const high = (toy ? 74 : 20) + (i % 3) * (toy ? 26 : 5);
        o.rise = Math.abs(Math.sin(this.tau * (2.5 + (i % 4) * 0.35) + i * 0.8 * (this.mode === 'strike' ? 0 : 1))) * high * this.gain;
        o.rate = live ? this.rate : 1;
      });
    } else if (this.driving) {
      this.driving = false;
      for (const o of this.moving()) o.settle();
    }

    // Out of the clock, over, down; and with time running back, up again and in.
    const from: Point = { x: this.spot.x + face.x, y: this.spot.y + face.y };
    for (const f of this.flown) {
      const t = (this.tau - f.at * 0.7) / FLIGHT;
      const k = ((t % 1) + 1) % 1;
      f.img.setVisible(t > 0 || this.mode === 'back').setAlpha(Math.min(1, k * 8, (1 - k) * 6) * Math.max(this.gain, 0.01));
      f.img.setPosition(from.x + f.dx * k, lerp(from.y, f.land, k * k) - Math.sin(k * Math.PI) * f.high).setAngle(k * 300 * Math.sign(f.dx)).setScale(0.4 + Math.min(0.7, k * 2));
    }

    if (this.mode === 'back' && this.echoes.length) {
      this.echoT -= dt * 20;
      this.echoes.forEach((e, i) => {
        const p = this.trail[Phaser.Math.Clamp(Math.floor(this.echoT + i * 5), 0, this.trail.length - 1)];
        if (!p) return;
        // Back where she began, they fade into thin air.
        if (this.echoT + i * 5 < 0) e.setAlpha(Math.max(0, e.alpha - dt * 2));
        e.setPosition(p.x, p.y - p.rise).setDepth(p.y - 1);
        const s = hero.height / e.height;
        e.setScale(s * p.face, s);
      });
    }

    // The days go by: sun and moon over the room by turns, the light with them.
    if (this.mode === 'fast') {
      const day = (this.left / 4.4) * 2.5;
      this.sky.forEach((s, i) => {
        const k = 1 - ((day + i * 0.5) % 1);
        s.setVisible(k < 0.62).setPosition(lerp(-80, GAME_WIDTH + 80, k / 0.62), 210 - Math.sin((k / 0.62) * Math.PI) * 130);
      });
      this.veil.setFillStyle(0x182a80, 0.24 + 0.24 * Math.cos(day * Math.PI * 2));
    } else if (this.mode && this.mode !== 'freeze' && this.veil.fillAlpha > 0) this.veil.setFillStyle(0x2a4ab0, Math.max(0, this.veil.fillAlpha - dt * 2));

    // In slow time she sails up and down as if she weighed nothing.
    if (this.leapT > 0) {
      this.leapT += dt / 3.6;
      hero.rise = Math.sin(Math.min(1, this.leapT) * Math.PI) * 190;
      if (this.leapT >= 1) { this.leapT = 0; hero.rise = 0; }
    }

    // The hands: they tick along by themselves, and show what time is up to.
    const turn = this.mode ? this.rate * (this.mode === 'fast' ? 1.5 : 1) : 0.05;
    this.shown += dt * turn;
    const tick = Math.floor(this.shown * 2.4);
    if (tick !== this.ticked) {
      this.ticked = tick;
      if (this.mode) sfxTick(tick);
    }
    const g = this.hands.clear();
    const hand = (a: number, long: number, w: number, c: number) => {
      const tip = { x: Math.sin(a) * long, y: -Math.cos(a) * long };
      g.lineStyle(w + 4, 0x3a2010, 1).lineBetween(-tip.x * 0.15, -tip.y * 0.15, tip.x, tip.y).lineStyle(w, c, 1).lineBetween(-tip.x * 0.15, -tip.y * 0.15, tip.x * 0.96, tip.y * 0.96);
    };
    hand((this.shown / 12) * Math.PI * 2, face.r * 0.5, 6, 0x3a6ad0);
    hand(this.shown * Math.PI * 2, face.r * 0.76, 5, 0xe0402a);
    g.fillStyle(0x3a2010, 1).fillCircle(0, 0, 7).fillStyle(0xffd23f, 1).fillCircle(0, 0, 4);
  }

  state(): string {
    return this.mode || 'ready';
  }
}
