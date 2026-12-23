/**
 * The flipping row (item 199): a row of things between the two sides, each
 * turned to one side or the other, and how many each side has is the contest.
 * Two fights share it (`row` on the fight):
 *
 *   - `targets`, Evil Meryl's archery contest: her side's sparkly arrows turn a
 *     target to its gold star face, the villain's sooty ones to its black face.
 *   - `lamps`, Evil Scar's lights out: he has switched off the factory's
 *     hanging lamps, and her side's sparks switch them back on. The dark is a
 *     soft blue over the backdrop only, with fireflies in it: the fighters, the
 *     floor pads and the words stay as bright as in any other fight, and it
 *     lifts with every lamp that is lit.
 *
 * The front line runs along the row from her side (left) to the villain's: it
 * sits at the lead (the battle's steered health plus the beats' pushes), and
 * the thing it has just passed is shot at and turns over. So the outcome stays
 * the director's: the ultimate turns the whole row the villain's way, the
 * counter turns it back, and the finish turns every last one to the heroes.
 */

import Phaser from 'phaser';

import { fightPropArt } from '../../../content/battle/fights';
import type { AbilitySpec } from '../../../content/battle/types';
import { sfxBoing, sfxFanfare, sfxPoof, sfxSelect, sfxTwinkle, sfxWhoosh } from '../../audio/sfx';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../../config';
import { burst, fitImage, floatText, fxQuality, shockwave } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { pick } from '../../rules/random';
import { FLOOR_TOP, type Fighter } from '../Fighter';
import { SpotStage } from './spots';
import { ease, type Pt } from './stage';

/** Whose a thing in the row is; `none` is a target nobody has hit yet. */
type Owner = 'hero' | 'villain' | 'none';

interface Item {
  x: number;
  /** Its bottom middle (a target's feet) or its top middle (a lamp's chain). */
  y: number;
  img: Phaser.GameObjects.Image;
  scale: number;
  owner: Owner;
  /** Being shot at for this side, so nobody else shoots at it. */
  aim: Owner | null;
  /** 1 as it starts to turn over, 0 when it has. */
  turn: number;
  /** What the turn shows from its middle on. */
  next: Owner;
  /** A lamp's glow, its light on the floor, and how lit it is, 0..1. */
  glow: Phaser.GameObjects.Image | null;
  pool: Phaser.GameObjects.Image | null;
  lit: number;
  wob: number;
}

const N = 7;
const ROW = { x0: 335, x1: 885 };
const TARGET = { w: 88, h: 122, y: FLOOR_TOP + 14 };
const LAMP = { w: 104, h: 122, y: 128 };
/** The dark over the backdrop with every lamp out, and at most this much of it in a move choice. */
const DARK = { color: 0x101a4a, alpha: 0.62, choosing: 0.3 };
const GOLD = 0xffd23f;
const METER_Y = 92;

export class FlipStage extends SpotStage {
  protected override readonly heroSpots: readonly Pt[] = [
    { x: 330, y: 590 },
    { x: 195, y: 510 },
  ];
  protected override readonly villainSpot: Pt = { x: 1030, y: 575 };

  private items: Item[] = [];
  private nextShot = 0.8;
  /** Seconds between flips; a beat's sweep runs quicker. */
  private gap = 0.55;
  private flips = 0;
  private dark: Phaser.GameObjects.Rectangle | null = null;
  private flies: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private trophyUp = false;

  private get lamps(): boolean {
    return this.host.fight.row === 'lamps';
  }

  override setup(): void {
    const s = this.scene;
    if (this.lamps) {
      // Over the backdrop and under everything that stands on the floor; past every edge for the shakes.
      this.dark = s.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH * 1.25, GAME_HEIGHT * 1.25, DARK.color, 1).setDepth(DEPTH.floor + 2).setAlpha(0);
      // Fireflies: the dark is a cosy one.
      this.flies = s.add
        .particles(0, 0, TEX.glow, {
          x: { min: 30, max: GAME_WIDTH - 30 },
          y: { min: 150, max: 480 },
          speed: { min: 6, max: 26 },
          scale: { min: 0.1, max: 0.24 },
          alpha: { values: [0, 1, 0.3, 1, 0] },
          lifespan: { min: 2200, max: 4200 },
          frequency: 130,
          tint: [0xfff3a0, 0xffd98a, 0xbff6ff],
          blendMode: Phaser.BlendModes.ADD,
        })
        .setDepth(DEPTH.floor + 4);
    }
    for (let i = 0; i < N; i++) {
      const x = ROW.x0 + (i * (ROW.x1 - ROW.x0)) / (N - 1);
      this.items.push(this.lamps ? this.makeLamp(x) : this.makeTarget(x));
    }
    // Every lamp is on as the fight opens; he switches them off along the row as the banner comes up.
    if (this.lamps) {
      this.items.forEach((it, i) => {
        it.owner = 'hero';
        it.next = 'hero';
        it.lit = 1;
        // Part 1 opens on the versus cards (2.3 s); part 2 straight on the run-in.
        this.later((this.host.part === 1 ? 2700 : 700) + (N - 1 - i) * 130, () => this.flip(it, 'villain'));
      });
    }
  }

  private makeTarget(x: number): Item {
    const img = this.prop('target_plain', x, TARGET.y, TARGET.w, TARGET.h, FLOOR_TOP - 2.5);
    return { x, y: TARGET.y, img, scale: img.scale, owner: 'none', aim: null, turn: 0, next: 'none', glow: null, pool: null, lit: 0, wob: 0 };
  }

  private makeLamp(x: number): Item {
    const s = this.scene;
    const y = LAMP.y;
    const glow = s.add.image(x, y + LAMP.h * 0.8, TEX.glow).setTint(0xffdf8a).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 5);
    const pool = s.add.image(x, FLOOR_TOP + 60, TEX.glow).setTint(0xffd27a).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 3);
    const img = fitImage(s.add.image(x, y, fightPropArt('factory_lamp')).setOrigin(0.5, 0), LAMP.w, LAMP.h).setDepth(DEPTH.floor + 6);
    return { x, y, img, scale: img.scale, owner: 'villain', aim: null, turn: 0, next: 'villain', glow, pool, lit: 0, wob: 0 };
  }

  /** Where a shot at `it` lands. */
  private mark(it: Item): Pt {
    return this.lamps ? { x: it.x, y: it.y + LAMP.h * 0.72 } : { x: it.x, y: it.y - TARGET.h * 0.62 };
  }

  private count(o: Owner): number {
    return this.items.filter((it) => it.owner === o).length;
  }

  /** The next thing the front line has passed and not turned over yet: from her side for the heroes, from his for the villain. */
  private due(): { it: Item; to: Owner } | null {
    // The last one is the finish's: until a beat takes over there is always one still to win.
    const front = Math.min(((this.lead + 1) / 2) * N, this.lock === null ? N - 0.5 : N);
    // A thing turns once the line is well past its middle, so a lead that wavers does not flicker it.
    for (let i = 0; i < N; i++) {
      const it = this.items[i]!;
      if (!it.aim && it.owner !== 'hero' && front > i + 0.75) return { it, to: 'hero' };
    }
    for (let i = N - 1; i >= 0; i--) {
      const it = this.items[i]!;
      if (!it.aim && it.owner !== 'villain' && front < i + 0.25) return { it, to: 'villain' };
    }
    return null;
  }

  override update(dt: number): void {
    this.stepLead(dt);
    const h = this.host;
    const live = h.phase !== 'intro' && h.phase !== 'end' && !h.choosing;
    this.nextShot -= dt;
    if (live && this.nextShot <= 0) {
      const d = this.due();
      if (d) {
        this.nextShot = this.gap;
        this.shoot(d.it, d.to);
      }
    }
    const fade = h.choosing ? 0.35 : 1;
    const k = h.choosing ? 0.25 : Math.min(1, dt * 8);
    for (const it of this.items) this.draw(it, dt, fade, k);
    if (this.dark) {
      const on = this.items.reduce((a, it) => a + it.lit, 0) / N;
      const want = Math.min(DARK.alpha * (1 - on) ** 0.8, h.choosing ? DARK.choosing : 1);
      this.dark.alpha += (want - this.dark.alpha) * (h.choosing ? 0.2 : ease(5, dt));
      if (this.flies) this.flies.setAlpha(h.choosing ? 0.25 : Math.min(1, 1.5 * (1 - on)));
    }
  }

  private draw(it: Item, dt: number, fade: number, k: number): void {
    // Turning over is a flip of the card, its other face from the middle on.
    if (it.turn > 0) {
      const was = it.turn;
      it.turn = Math.max(0, it.turn - dt / 0.34);
      if (was > 0.5 && it.turn <= 0.5) this.face(it);
    }
    it.wob *= Math.exp(-3.5 * dt);
    const j = Math.sin(this.t * 14 + it.x) * it.wob;
    it.img.alpha += (fade - it.img.alpha) * k;
    if (this.lamps) {
      const flick = it.owner === 'hero' ? 1 : 0;
      it.lit += (flick - it.lit) * (this.host.choosing ? 0 : ease(9, dt));
      it.img.setScale(it.scale * (1 + 0.06 * j), it.scale * (1 - 0.06 * j)).setX(it.x + j * 7);
      // Out, the same lamp in the dark: its bulb and shade dimmed blue.
      const d = Math.round(0x58 + (0xff - 0x58) * it.lit);
      it.img.setTint(Phaser.Display.Color.GetColor(d, Math.round(d * 0.98), Math.min(255, d + Math.round(50 * (1 - it.lit)))));
      const pulse = 1 + 0.06 * Math.sin(this.t * 3 + it.x);
      it.glow!.setAlpha(it.lit * it.img.alpha).setScale(3.4 * pulse).setX(it.img.x);
      it.pool!.setAlpha(0.3 * it.lit * it.img.alpha).setScale(1.9 * pulse, 0.9);
      return;
    }
    const flip = Math.max(0.04, Math.abs(Math.cos(it.turn * Math.PI)));
    it.img.setScale(it.scale * flip * (1 + 0.08 * j), it.scale * (1 - 0.08 * j)).setX(it.x + j * 5);
  }

  /** The face (a target) or the switch (a lamp) for its new owner. */
  private face(it: Item): void {
    if (this.lamps) return;
    it.img.setTexture(fightPropArt(it.next === 'hero' ? 'target_gold' : it.next === 'villain' ? 'target_soot' : 'target_plain'));
    it.scale = fitImage(it.img, TARGET.w, TARGET.h).scale;
  }

  /** One of `to`'s side shoots at it: an arrow at a target, a spark at a lamp. It turns over as the shot lands. */
  private shoot(it: Item, to: Owner, tint: number | null = null): void {
    const h = this.host;
    it.aim = to;
    const by = pick((to === 'hero' ? h.team() : [h.villain]).filter((f) => f.active), Math.random);
    // Nobody to shoot (floored, or reformed): it turns by itself.
    if (!by || by.floored) return this.flip(it, to);
    const s = this.scene;
    // All of it at or over DEPTH.fx - 1: a move choice veils that, so a shot in flight dims with the rest.
    const m = by.muzzle;
    const dir = to === 'hero' ? 1 : -1;
    const from = m ?? { x: by.x + dir * by.height * 0.2, y: by.cy - by.height * 0.1 };
    const land = () => this.flip(it, to);
    if (this.lamps) {
      const c = tint ?? (to === 'hero' ? GOLD : 0xff3355);
      const spark = s.add.image(from.x, from.y, TEX.glow).setTint(c).setBlendMode(Phaser.BlendModes.ADD).setScale(0.8).setDepth(DEPTH.fx);
      const core = s.add.image(from.x, from.y, TEX.star).setTint(to === 'hero' ? 0xffffff : 0xff9ab0).setDepth(DEPTH.fx);
      this.lob(spark, from, () => this.mark(it), 30, 300, land);
      this.lob(core, from, () => this.mark(it), 30, 300, () => undefined);
      return;
    }
    const arrow = fitImage(s.add.image(from.x, from.y, fightPropArt(to === 'hero' ? 'arrow_sparkle' : 'arrow_soot')), 84, 30).setDepth(DEPTH.fx);
    const trail = s.add
      .particles(0, 0, to === 'hero' ? TEX.star : TEX.smoke, { speed: { min: 5, max: 40 }, scale: { start: to === 'hero' ? 0.5 : 0.3, end: 0 }, alpha: { start: 0.9, end: 0 }, lifespan: 380, frequency: Math.round(22 / fxQuality.level), tint: to === 'hero' ? [tint ?? GOLD, 0xffffff, 0xff9ad5] : [0x4a3a5a, 0x2a1a2e], blendMode: to === 'hero' ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL })
      .setDepth(DEPTH.fx - 1);
    trail.startFollow(arrow);
    h.after(1100, () => trail.destroy());
    sfxWhoosh();
    // The sooty arrow's picture points left, the way it flies.
    this.lob(arrow, from, () => this.mark(it), 46, 380, () => {
      trail.stop();
      land();
    }, to === 'hero' ? 0 : Math.PI);
  }

  /** Turned over (or switched) to `to`, with a puff or a sparkle. */
  private flip(it: Item, to: Owner): void {
    it.aim = null;
    if (it.owner === to) return;
    it.owner = to;
    it.next = to;
    it.turn = 1;
    it.wob = 1;
    this.flips++;
    const { x, y } = this.mark(it);
    if (to === 'hero') {
      sfxTwinkle();
      if (!this.host.choosing) burst(this.scene, x, y, { count: 20, speed: 260, texture: TEX.star, scale: 0.8, colors: [GOLD, 0xffffff, this.lamps ? 0xffe9a8 : 0xff9ad5] });
    } else {
      if (this.lamps) sfxSelect();
      else sfxPoof();
      if (!this.host.choosing) burst(this.scene, x, y, { count: 14, speed: 150, texture: TEX.smoke, gravity: -40, blend: false, scale: 0.5, colors: this.lamps ? [0x8a94c8, 0x5a64a0] : [0x4a3a5a, 0x2a1a2e] });
    }
  }

  override drawHud(g: Phaser.GameObjects.Graphics): boolean {
    if (this.host.choosing) return true;
    // The row again, small: one pip each, in its owner's colour and shape.
    const step = 52;
    const x0 = GAME_WIDTH / 2 - ((N - 1) * step) / 2;
    g.fillStyle(0x0a0a28, 0.6).fillRoundedRect(x0 - 32, METER_Y - 23, (N - 1) * step + 64, 46, 20);
    this.items.forEach((it, i) => {
      const x = x0 + i * step;
      const pop = 1 + 0.35 * it.turn;
      if (it.owner === 'hero') {
        g.fillStyle(GOLD, 0.35).fillCircle(x, METER_Y, 20 * pop);
        g.fillStyle(GOLD, 1).fillPoints(star(x, METER_Y, 17 * pop), true);
        g.lineStyle(2, 0xffffff, 0.9).strokePoints(star(x, METER_Y, 17 * pop), true);
      } else if (it.owner === 'villain') {
        g.fillStyle(this.lamps ? 0x3a4684 : 0x2a1a2e, 1).fillCircle(x, METER_Y, 13 * pop);
        g.lineStyle(3, this.lamps ? 0x8a94d8 : 0xc04a5a, 1).strokeCircle(x, METER_Y, 13 * pop);
      } else g.lineStyle(3, 0xffffff, 0.8).strokeCircle(x, METER_Y, 12);
    });
    return true;
  }

  override onHit(target: Fighter, _power: number): void {
    if (this.host.choosing || !this.holds(target) || this.items.length === 0) return;
    // A hit rattles the thing nearest the side that was hit.
    const it = target.team === 'villain' ? this.items[N - 1]! : this.items[0]!;
    it.wob = Math.min(0.8, it.wob + 0.25);
  }

  override superMove(f: Fighter, ab: AbilitySpec, _word: string): void {
    this.kick = Math.min(0.9, this.kick + 0.55);
    this.quick(0.14, 1200);
    // The picker's own shot, in the move's colour, at the next one along.
    const it = this.items.find((x) => x.owner !== 'hero' && !x.aim);
    if (!it) return;
    this.shoot(it, 'hero', ab.color);
    this.later(420, () => {
      const p = this.mark(it);
      shockwave(this.scene, p.x, p.y, ab.color, 170);
      floatText(this.scene, Phaser.Math.Clamp(p.x, 260, 1020), p.y + (this.lamps ? 110 : 100), this.lamps ? 'CLICK!' : 'BULLSEYE!', '#ffd23f', 54);
    });
    f.squash(0.2);
  }

  override combo(a: Fighter, b: Fighter): void {
    this.holdPair(a, b, 1.9);
    this.kick = Math.min(0.9, this.kick + 0.5);
    this.quick(0.12, 1400);
    this.later(250, () => floatText(this.scene, (a.cx + b.cx) / 2, Math.min(a.top, b.top) - 30, 'TOGETHER!', '#ffd23f', 50));
  }

  /** Flips come `gap` seconds apart for `ms`. */
  private quick(gap: number, ms: number): void {
    this.gap = gap;
    this.nextShot = Math.min(this.nextShot, gap);
    this.later(ms, () => {
      if (this.lock === null) this.gap = 0.55;
    });
  }

  /** A beat runs the front line to `lead` and turns the row over as it goes. */
  private sweep(lead: number, gap: number): void {
    this.lock = lead;
    this.leadRate = 7;
    this.gap = gap;
    this.nextShot = 0;
  }

  override async ultimate1(v: Fighter, ult: AbilitySpec): Promise<void> {
    this.sweep(-1, 0.13);
    if (!this.lamps) {
      // A shower of sooty arrows as they go, and soft puffs of soot over the heroes.
      this.later(900, () => {
        for (const f of this.host.team()) burst(this.scene, f.cx, f.cy, { count: 18, speed: 200, texture: TEX.smoke, gravity: -50, blend: false, scale: 0.8, life: 1100, colors: [0x4a3a5a, 0x2a1a2e, 0x8a7a9a] });
      });
    }
    this.later(1250, () => {
      if (v.active) floatText(this.scene, GAME_WIDTH / 2, 300, this.lamps ? 'NIGHT NIGHT!' : 'ALL SOOTY!', this.lamps ? '#aab6ff' : '#ff9ad5', 60);
      shockwave(this.scene, GAME_WIDTH / 2, 300, ult.color, 300, 600);
    });
    await this.host.wait(2.2);
  }

  override async counter2(): Promise<void> {
    this.sweep(0.5, 0.12);
    const her = this.host.heroes[0];
    if (her?.active) floatText(this.scene, her.cx, her.top - 40, 'OUR TURN!', '#ffd23f', 54);
    await this.host.wait(1.3);
  }

  override async finish(v: Fighter): Promise<void> {
    this.sweep(1, 0.07);
    for (const f of this.host.team()) f.squash(0.25);
    await this.host.wait(0.95);
    // Whatever a slow frame left behind, the whole row is theirs now.
    for (const it of this.items) this.flip(it, 'hero');
    sfxFanfare();
    this.items.forEach((it, i) => {
      it.wob = 1;
      const p = this.mark(it);
      this.later(i * 50, () => burst(this.scene, p.x, p.y, { count: 16, speed: 320, texture: TEX.star, colors: [GOLD, 0xffffff, 0xff9ad5, 0x7ad9ff] }));
    });
    if (this.lamps) {
      // The whole place glows.
      const warm = this.scene.add.image(GAME_WIDTH / 2, 260, TEX.glow).setTint(0xffd98a).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 4).setScale(4, 3).setAlpha(0);
      this.scene.tweens.add({ targets: warm, scaleX: 16, scaleY: 9, alpha: 0.55, duration: 420, ease: 'Quad.easeOut' });
      floatText(this.scene, GAME_WIDTH / 2, 420, 'GLOW TIME!', '#ffe9a8', 66);
    } else {
      this.trophyUp = true;
      const cup = this.prop('trophy', GAME_WIDTH / 2, TARGET.y - TARGET.h - 6, 100, 110, FLOOR_TOP - 2);
      const full = cup.scale;
      cup.setScale(0);
      this.scene.tweens.add({ targets: cup, scale: full, duration: 380, ease: 'Back.easeOut' });
      sfxBoing();
    }
    if (v.active) v.squash(0.3);
    await this.host.wait(0.5);
  }

  override retreat(): void {
    // The winner's row takes a wiggle.
    this.items.forEach((it, i) => this.later(i * 70, () => (it.wob = 1)));
  }

  override info(): Record<string, unknown> {
    return { lead: Math.round(this.lead * 100) / 100, row: this.host.fight.row, hero: this.count('hero'), villain: this.count('villain'), none: this.count('none'), flips: this.flips, dark: this.dark ? Math.round(this.dark.alpha * 100) / 100 : 0, trophy: this.trophyUp };
  }
}

/** A five-pointed star's outline round (x, y). */
function star(x: number, y: number, r: number): Phaser.Math.Vector2[] {
  return Array.from({ length: 10 }, (_, i) => {
    const rr = i % 2 ? r * 0.46 : r;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    return new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  });
}
