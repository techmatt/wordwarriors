/**
 * The hero base's jetpack: she puts it on and really flies round the room,
 * steering; green is a burst of speed. Each flight has a trail of its own and
 * other things hanging in the air to catch. It sets her down by itself and
 * hops back onto its stand.
 */

import Phaser from 'phaser';

import { sfxFire, sfxGrow, sfxNote, sfxStomp, sfxSummon, sfxTwinkle, sfxWhoosh } from '../../audio/sfx';
import { DEPTH } from '../../config';
import { burst, dustPuff, shake, squash } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { Flight } from './flight';
import type { Spot } from '../RoomScene';
import { Showpiece, lerp, rnd, run } from './show';
import { gameNow } from '../../menu/pause';

interface Trail {
  id: string;
  tex: string;
  tint: number[];
  size: number;
  up: number;
  glow: boolean;
  catch: string[];
}

const TRAILS: Trail[] = [
  { id: 'flame', tex: TEX.smoke, tint: [0xffe27a, 0xff9a2a, 0xff5a2a], size: 0.75, up: 260, glow: true, catch: ['⭐', '⭐', '⭐', '⭐', '⭐'] },
  { id: 'bubbles', tex: TEX.bubble, tint: [0xffffff, 0x9adfff, 0xffb0e0], size: 0.4, up: -30, glow: false, catch: ['🎈', '🎈', '🎈', '🎈', '🎈', '🎈'] },
  { id: 'stars', tex: TEX.star, tint: [0xffd23f, 0xffffff, 0xff9ad5], size: 1, up: 160, glow: false, catch: ['🍩', '🍓', '🍩', '🍓', '🍩'] },
  { id: 'rainbow', tex: TEX.smoke, tint: [0xff5a5a, 0xffa030, 0xffe040, 0x50e060, 0x40b0ff, 0xb070ff], size: 0.9, up: 40, glow: false, catch: ['🌈', '☀️', '🌈', '☀️', '🌈'] },
  { id: 'hearts', tex: TEX.heart, tint: [0xff5a7a, 0xff9ab8, 0xffffff], size: 0.8, up: 90, glow: false, catch: ['🦋', '🐝', '🦋', '🐝', '🦋', '🐝'] },
];

export class Jetpack extends Showpiece {
  private spot!: Spot;
  private pack!: Phaser.GameObjects.Image;
  private rest = { x: 0, y: 0, scale: 1 };
  private worn: Phaser.GameObjects.Image | null = null;
  private flight: Flight | null = null;
  private puffs: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private hueT = 0;
  private get trail(): Trail {
    return TRAILS[(this.turn - 1 + TRAILS.length) % TRAILS.length]!;
  }

  build(): void {
    const { r } = this;
    const stand = r.piece('stand');
    const [hx, hy] = r.at.hang;
    this.rest = { x: (hx - 0.5) * stand.displayWidth, y: (hy - 1) * stand.displayHeight, scale: 1 };
    this.pack = r.piece('jetpack', this.rest.x, this.rest.y);
    this.rest.scale = this.pack.scale;
    this.spot = r.spot('jetpack', r.show.x, r.show.y, [stand, this.pack]);
  }

  /** On it goes, three puffs, and up. */
  press(): void {
    const { r, scene } = this;
    this.turn++;
    this.busy = true;
    const { hero } = r;
    const from = { x: this.spot.x + this.rest.x, y: this.spot.y + this.rest.y };
    this.pack.setVisible(false);
    sfxSummon();
    const fly = r.piece('jetpack', from.x, from.y).setDepth(DEPTH.fx - 20);
    run(
      scene,
      330,
      (k) => fly.setPosition(lerp(from.x, hero.x, k), lerp(from.y, hero.y - 22, k) - Math.sin(k * Math.PI) * 70).setScale(lerp(this.rest.scale, this.rest.scale * 0.92, k)),
      () => {
        fly.destroy();
        this.riding = true;
        const worn = r.piece('jetpack').setScale(this.rest.scale * 0.92);
        this.worn = worn;
        hero.wear(worn, true);
        squash(scene, worn, worn.scaleX, worn.scaleY, 0.2, 90);
        for (let i = 0; i < 3; i++) this.after(i * 170, () => { sfxNote(i * 2); dustPuff(scene, hero.x, hero.y, 60 + i * 30, [0xffffff, 0xe0e8f8], 6); });
        this.after(560, () => this.lift());
      },
    );
  }

  private lift(): void {
    const { r, scene } = this;
    const { hero } = r;
    sfxFire();
    sfxGrow();
    shake(scene, 2, 260);
    dustPuff(scene, hero.x, hero.y, 170, [0xffffff, 0xffe8c8], 16);
    const t = this.trail;
    this.puffs = scene.add
      .particles(0, 0, t.tex, {
        speedX: { min: -45, max: 45 },
        speedY: { min: t.up * 0.5, max: t.up * 1.2 },
        lifespan: { min: 450, max: 900 },
        scale: { start: t.size, end: t.id === 'bubbles' ? t.size * 1.3 : 0.1 },
        alpha: { start: 0.95, end: 0 },
        rotate: { min: 0, max: 360 },
        tint: t.tint,
        blendMode: t.glow ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL,
        emitting: false,
      })
      .setDepth(430.5);
    this.flight = new Flight(r, { ms: 9500 + Math.min(4, this.turn) * 500, speed: 480, prizes: t.catch });
    this.flight.vy = -420;
    // The gust lifts everything near.
    r.toys.forEach((o, i) => o.jump(30 + (i % 3) * 20, 190, i * 20));
  }

  override green(): void {
    this.flight?.boost();
    if (!this.flight) return;
    sfxFire();
    this.spray(16);
  }

  private spray(n: number): void {
    const { hero } = this.r;
    const y = hero.y - hero.rise - 6;
    const p = this.puffs;
    if (!p) return;
    if (this.trail.id === 'rainbow') this.trail.tint.forEach((c, i) => { p.setParticleTint(c); p.emitParticleAt(hero.x - 25 + i * 10, y, 1); });
    else for (let i = 0; i < n; i++) p.emitParticleAt(hero.x + (i % 2 ? 17 : -17) + rnd(-4, 4), y, 1);
  }

  override update(dt: number): void {
    const { hero } = this.r;
    // Worn: it moves with her body, and buzzes.
    this.worn?.setY(-hero.up - 18 + Math.sin(gameNow() / 25) * (this.flight ? 1.6 : 0.5));
    if (!this.flight) return;
    this.hueT += dt;
    if (this.hueT > 0.028) {
      this.hueT = 0;
      this.spray(2);
    }
    if (!this.flight.update(dt)) this.land();
  }

  /** Down: a stomp, and the jetpack hops home. */
  private land(): void {
    const { r, scene } = this;
    const { hero } = r;
    this.flight = null;
    this.riding = false;
    const p = this.puffs;
    this.puffs = null;
    this.after(1000, () => p?.destroy());
    sfxStomp();
    shake(scene, 1.5, 160);
    dustPuff(scene, hero.x, hero.y, 130, [0xffffff, 0xe0e8f8], 12);
    r.crowd().forEach((o, i) => o.jump(26 + (i % 3) * 9, 130, i * 14));
    this.worn?.destroy();
    this.worn = null;
    const home = { x: this.spot.x + this.rest.x, y: this.spot.y + this.rest.y };
    const from = { x: hero.x, y: hero.y - 20 };
    const back = r.piece('jetpack', from.x, from.y).setDepth(430.6);
    sfxWhoosh();
    let puff = 0;
    run(
      scene,
      950,
      (k) => {
        back.setPosition(lerp(from.x, home.x, k), lerp(from.y, home.y, k) - Math.sin(k * Math.PI) * 190);
        if (k * 12 > puff) { puff++; burst(scene, back.x, back.y, { count: 5, colors: this.trail.tint, speed: 90, gravity: 260, life: 400 }); }
      },
      () => {
        back.destroy();
        this.pack.setVisible(true);
        squash(scene, this.pack, this.rest.scale, this.rest.scale, 0.25, 110);
        sfxTwinkle();
        this.busy = false;
      },
    );
  }

  state(): string {
    return this.riding ? `fly:${this.trail.id}` : 'ready';
  }
}
