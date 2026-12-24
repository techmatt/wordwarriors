/**
 * Flying round a bedroom, steered with the stick (the hero base's jetpack, the
 * desert palace's carpet). She keeps a place on the floor (her shadow) and
 * `rise` holds her over it. She flies between the wall and the grown-ups:
 * over the bed and the door, behind whoever is talking, so no face is ever
 * covered. Things to catch hang in the air; none has to be.
 */

import Phaser from 'phaser';

import { sfxFanfare, sfxNote, sfxWhoosh } from '../../audio/sfx';
import { burst, popIn } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { toward, type ShowRoom } from './show';

/** Where her shadow runs while she flies. */
const GROUND = 575;
/** The highest and lowest her feet go. */
const TOP = 190;
/** Over the bed and the door (430), under the grown-ups (470 and more). */
const OVER = 431;

interface Prize {
  obj: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;
  x: number;
  y: number;
  t: number;
}

export class Flight {
  x: number;
  /** Her feet on the screen. */
  y: number;
  vx = 0;
  vy = 0;
  private left: number;
  private prizes: Prize[] = [];
  private caught = 0;
  private hung = 0;

  constructor(
    private readonly r: ShowRoom,
    private readonly o: { ms: number; speed: number; /** Glyphs hung in the air. */ prizes: string[] },
  ) {
    this.left = o.ms;
    this.x = r.hero.x;
    this.y = r.hero.y;
    // Spread over the room's air, each a little off the last.
    o.prizes.forEach((g, i) => {
      const n = o.prizes.length;
      const x = 170 + (i + 0.5) * (800 / n) + Phaser.Math.Between(-30, 30);
      const y = i % 2 ? Phaser.Math.Between(150, 210) : Phaser.Math.Between(270, 350);
      const t = r.scene.add.text(x, y, g, { fontSize: '50px', padding: { x: 8, y: 8 } }).setOrigin(0.5).setDepth(OVER - 1);
      popIn(r.scene, t, 1, 250 + i * 110);
      this.prizes.push({ obj: t, x, y, t: i });
    });
    this.hung = this.prizes.length;
  }

  /** A push the way she is steering, or up. */
  boost(): void {
    const m = this.r.controls.move;
    const by = m.lengthSq() > 0.04 ? m.clone().normalize() : new Phaser.Math.Vector2(0, -1);
    const most = this.o.speed * 1.5;
    this.vx = Phaser.Math.Clamp(this.vx + by.x * 520, -most, most);
    // Its time up, no push holds her in the air.
    this.vy = Phaser.Math.Clamp(this.vy + (this.left <= 0 ? Math.max(0, by.y) : by.y) * 460, -most, most);
    sfxWhoosh();
  }

  /** A frame of it; false once she is down. */
  update(dt: number): boolean {
    const { hero, controls, scene } = this.r;
    this.left -= dt * 1000;
    const landing = this.left <= 0;
    const m = controls.move;
    const { speed } = this.o;
    this.vx = toward(this.vx, m.x * speed, dt * speed * 3.2);
    // Not steering she hovers; at the end she sinks, still steering side to side.
    this.vy = toward(this.vy, landing ? 330 : m.y * speed * 0.85, dt * speed * 3);
    this.x = Phaser.Math.Clamp(this.x + this.vx * dt, 80, 1200);
    this.y = Phaser.Math.Clamp(this.y + this.vy * dt, TOP, GROUND);
    // Against a wall or the ceiling she stops: the next push of the stick takes her off it at once.
    if (this.x === 80 || this.x === 1200) this.vx = 0;
    if (this.y === TOP) this.vy = Math.max(0, this.vy);
    if (Math.abs(this.vx) > 40) hero.face(this.vx);
    hero.place(this.x, GROUND);
    hero.rise = GROUND - this.y;
    hero.over = OVER;
    for (const p of this.prizes) {
      p.t += dt;
      p.obj.y = p.y + Math.sin(p.t * 3) * 8;
      if (Math.hypot(p.x - this.x, p.obj.y - (this.y - 65)) > 78) continue;
      this.prizes = this.prizes.filter((o) => o !== p);
      p.obj.destroy();
      burst(scene, p.x, p.obj.y, { count: 26, texture: TEX.star, colors: this.r.show.colors, speed: 320 });
      sfxNote(3 + this.caught++ * 2);
      if (this.caught === this.hung) {
        sfxFanfare();
        for (let i = 0; i < 5; i++) scene.time.delayedCall(i * 160, () => burst(scene, 200 + i * 160, 130 + (i % 2) * 70, { count: 40, texture: TEX.star, colors: this.r.show.colors, speed: 380 }));
      }
    }
    if (!landing || this.y < GROUND) return true;
    this.end();
    return false;
  }

  private end(): void {
    const { hero, scene } = this.r;
    hero.rise = 0;
    hero.over = null;
    for (const p of this.prizes) scene.tweens.add({ targets: p.obj, y: '-=220', alpha: 0, duration: 700, ease: 'Quad.easeIn', onComplete: () => p.obj.destroy() });
    this.prizes = [];
  }
}
