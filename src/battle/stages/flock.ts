/**
 * The dragon tug (item 199, Evil Seraphina's): the rope pull's contest with a
 * flock of little dragons in place of the rope.
 *
 * Nine dragonlets hover in the middle and each side calls them over. Each has
 * its own mind: as the lead passes its place in the flock it turns round and
 * flaps across to the side that is winning, so where they hover is the score.
 * The calls are rings of sound from whoever is calling, on the pull's own
 * rhythm (`TugStage`'s heave).
 *
 * Beats: a super or the combo is one great call, and the flock swings her way;
 * part 1's ultimate sends them swooping low past the heroes (everybody tumbles)
 * and round the villain; part 2's counter calls them back, and the finish
 * brings every last one flying round her hero.
 */

import Phaser from 'phaser';

import { fightPropArt } from '../../../content/battle/fights';
import type { AbilitySpec } from '../../../content/battle/types';
import { sfxFanfare, sfxShout, sfxWhoosh } from '../../audio/sfx';
import { DEPTH, GAME_WIDTH } from '../../config';
import { bright } from '../../fx/colour';
import { burst, fitImage, floatText, fxQuality, shockwave } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { FLOOR_TOP, type Fighter } from '../Fighter';
import type { Box } from '../padPlace';
import { ease, type Pt } from './stage';
import { TugStage } from './tug';

const COLOURS = ['dragonlet_gold', 'dragonlet_blue', 'dragonlet_violet'] as const;
const COUNT = 9;
const SIZE = { w: 104, h: 86 };
const MID = GAME_WIDTH / 2;
/** How far from the middle a dragon that has made up its mind hovers, and the flock's height. */
const SIDE = 205;
const HOVER_Y = 285;
/** The hardest dragon to win: past what the fight itself reaches, so one or two always dither until the beats settle it. */
const MIND = 0.96;

interface Dragonlet {
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  scale: number;
  /** The lead at which it changes sides, -MIND..MIND. */
  mind: number;
  /** Its place within its group. */
  off: Pt;
  phase: number;
  x: number;
  y: number;
  /** Which way it looks, -1..1: turning round is a flip of the card. */
  look: number;
}

/** A ring of sound on its way from a caller to the flock. */
interface Call {
  x: number;
  y: number;
  dir: 1 | -1;
  at: number;
  color: number;
  big: boolean;
}

export class FlockStage extends TugStage {
  private flock: Dragonlet[] = [];
  private calls: Call[] = [];
  private callG!: Phaser.GameObjects.Graphics;
  private marker: Phaser.GameObjects.Image | null = null;
  /** Circling somebody: the villain after the ultimate, her hero at the finish. */
  private round: Fighter | null = null;
  /** The ultimate's low swoop past the heroes: when it started. */
  private swoopAt = -1;

  /** Nobody is dragged about: it is the dragons that move. */
  protected override get shift(): number {
    return 0;
  }

  protected override dress(): void {
    const s = this.scene;
    this.callG = s.add.graphics().setDepth(DEPTH.fx - 60);
    for (let i = 0; i < COUNT; i++) {
      const key = fightPropArt(COLOURS[i % COLOURS.length]!);
      const shadow = s.add.ellipse(MID, 500, 54, 13, 0x000000, 0.22).setDepth(FLOOR_TOP - 4);
      // Behind everybody on the floor: no dragon ever hides a fighter.
      const img = fitImage(s.add.image(MID, -80, key), SIZE.w, SIZE.h).setDepth(FLOOR_TOP - 1 + i * 0.05);
      // Spread evenly over the lead, the colours mixed.
      const mind = -MIND + (2 * MIND * ((i * 4) % COUNT)) / (COUNT - 1);
      this.flock.push({ img, shadow, scale: img.scale, mind, off: { x: ((i % 3) - 1) * 74 + (Math.floor(i / 3) - 1) * 22, y: (Math.floor(i / 3) - 1) * 62 + ((i % 2) * 16 - 8) }, phase: i * 1.7, x: MID + (i - 4) * 150, y: -120 - i * 25, look: i % 2 ? 1 : -1 });
    }
    this.marker = fitImage(s.add.image(MID, 90, fightPropArt('dragonlet_gold')), 54, 46).setDepth(DEPTH.hud + 1);
  }

  /** Where a dragon wants to be now. */
  private place(d: Dragonlet, i: number): Pt {
    const bob = Math.sin(this.t * 2.6 + d.phase) * 9;
    const r = this.round;
    if (r) {
      const a = this.t * 2.1 + (i / COUNT) * Math.PI * 2;
      const rx = Math.max(150, r.bodyHalf + 85);
      return { x: Phaser.Math.Clamp(r.x + Math.cos(a) * rx, 50, GAME_WIDTH - 50), y: Math.max(175, r.cy - 40 + Math.sin(a) * 78) + bob };
    }
    const side = Phaser.Math.Clamp((this.lead - d.mind) * 2.4, -1, 1);
    return { x: MID - side * SIDE + d.off.x, y: HOVER_Y + d.off.y - Math.cos(side * Math.PI * 0.5) * 26 + bob };
  }

  protected override draw(dt: number): void {
    const h = this.host;
    // Part 2's ultimate charging calls them away, until the counter calls them back.
    if (h.part === 2 && this.lock === null && (h.phase === 'ultimate' || h.phase === 'counter')) this.kick = Math.max(-1.5, this.kick - dt * 2.5);
    const fade = h.choosing ? 0.3 : 1;
    const swoop = this.swoopAt >= 0 ? (this.t - this.swoopAt) / 0.8 : 2;
    this.flock.forEach((d, i) => {
      let to = this.place(d, i);
      let k = this.round ? 4.5 : 3.2;
      if (swoop < 1) {
        // Low over the heroes' heads and back up again.
        const u = Phaser.Math.Clamp(swoop * 1.25 - i * 0.025, 0, 1);
        to = { x: 640 - Math.sin(u * Math.PI) * 420 + d.off.x * 0.6 + u * 260, y: 320 + Math.sin(u * Math.PI) * 170 + d.off.y * 0.7 };
        k = 13;
      }
      const e = ease(k, dt);
      const vx = to.x - d.x;
      d.x += vx * e;
      d.y += (to.y - d.y) * e;
      // Flying, it looks where it goes; hovering, at whoever it has chosen.
      const want = Math.abs(vx) > 26 ? Math.sign(vx) : d.x < MID ? -1 : 1;
      d.look += (want - d.look) * ease(9, dt);
      const flip = Math.abs(d.look) < 0.12 ? 0.12 * (Math.sign(d.look) || 1) : d.look;
      // Wingbeats: a stretch up and a squash down, never a turn of the art.
      const beat = Math.sin(this.t * (Math.abs(vx) > 60 ? 19 : 11) + d.phase);
      d.img.setPosition(d.x, d.y).setScale(d.scale * flip * (1 - 0.06 * beat), d.scale * (1 + 0.1 * beat));
      d.img.alpha += (fade - d.img.alpha) * (h.choosing ? 0.25 : Math.min(1, dt * 8));
      if (this.round) d.img.setDepth(Math.sin(this.t * 2.1 + (i / COUNT) * Math.PI * 2) > 0 ? this.round.y + 3 : FLOOR_TOP - 1);
      else d.img.setDepth(FLOOR_TOP - 1 + i * 0.05);
      d.shadow.setPosition(d.x, 470 + (i % 3) * 26).setAlpha(0.22 * d.img.alpha);
    });
    this.drawCalls();
    this.marker?.setVisible(!h.choosing);
  }

  /** The rings of sound, three to a call, widening and fading on their way. */
  private drawCalls(): void {
    const g = this.callG.clear().setAlpha(this.host.choosing ? 0.25 : 1);
    this.calls = this.calls.filter((c) => this.t - c.at < 0.75);
    for (const c of this.calls) {
      for (let i = 0; i < 3; i++) {
        const p = (this.t - c.at) / 0.6 - i * 0.14;
        if (p <= 0 || p >= 1) continue;
        const r = (c.big ? 60 : 30) + p * (c.big ? 230 : 130);
        const mid = c.dir > 0 ? -0.35 : Math.PI + 0.35;
        g.lineStyle(c.big ? 9 : 6, c.color, 0.85 * (1 - p));
        g.beginPath();
        g.arc(c.x, c.y, r, mid - 0.5, mid + 0.5);
        g.strokePath();
      }
    }
  }

  private call(f: Fighter, big = false): void {
    if (!f.active || f.floored) return;
    const dir = f.team === 'hero' ? 1 : -1;
    this.calls.push({ x: f.x + dir * f.height * 0.2, y: f.top + f.height * 0.3, dir, at: this.t, color: bright(f.init.palette[1]), big });
  }

  // -- the rope pull's hooks, called for the flock -------------------------------------

  protected override appear(): void {
    sfxWhoosh();
  }

  /** The heave's shimmer: the side on its beat calls. */
  protected override strain(_n: number): void {
    for (const f of this.host.team()) if (!this.host.choosing) this.call(f);
    const v = this.host.villain;
    if (!this.host.choosing) this.later(480, () => this.call(v));
  }

  protected override letGo(): void {
    // Nothing drops: turned good (or with the round won), they hover on.
    this.slackAt = this.t;
  }

  override drawHud(g: Phaser.GameObjects.Graphics): boolean {
    super.drawHud(g);
    return true;
  }

  protected override drawMarker(_g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    this.marker?.setPosition(x, y).setFlipX(this.lead > 0);
  }

  // -- the beats ----------------------------------------------------------------------

  /** One great call from everybody on her side: the flock swings over. */
  private callAll(push: number): void {
    this.kick = Phaser.Math.Clamp(this.kick + push, -0.6, 0.8);
    this.boost = 1;
    sfxShout(1.3);
    for (const f of this.host.team()) {
      if (f.floored) continue;
      f.squash(0.25);
      this.call(f, true);
    }
    for (const d of this.flock) if (Math.random() < 0.6 * fxQuality.level) burst(this.scene, d.x, d.y, { count: 5, speed: 120, texture: TEX.heart, gravity: -80, scale: 0.6, blend: false, colors: [0xff7eb6, 0xffd23f] });
  }

  override superMove(f: Fighter, _ab: AbilitySpec, _word: string): void {
    this.callAll(0.4);
    floatText(this.scene, Math.max(220, f.cx), f.top - 30, 'OVER HERE!', '#ffd23f', 50);
  }

  override combo(a: Fighter, b: Fighter): void {
    this.callAll(0.3);
    floatText(this.scene, (a.cx + b.cx) / 2, Math.min(a.top, b.top) - 30, 'YOO-HOO!', '#ffd23f', 54);
    this.later(500, () => this.callAll(0.2));
  }

  override async ultimate1(v: Fighter, ult: AbilitySpec): Promise<void> {
    this.lock = -0.6;
    this.leadRate = 3;
    this.call(v, true);
    await this.host.wait(0.45);
    // They swoop low past the heroes, who tumble over in the wind of it, and away to her.
    this.lock = -1;
    this.leadRate = 9;
    this.swoopAt = this.t;
    sfxWhoosh();
    this.later(330, () => {
      for (const f of this.host.team()) {
        if (f.floored) continue;
        f.spin = 3;
        f.squash(0.3);
        burst(this.scene, f.cx, f.cy, { count: 22, speed: 320, texture: TEX.smoke, gravity: 0, blend: false, scale: 0.6, colors: [0xffffff, 0xffe0c0] });
      }
      floatText(this.scene, 340, 300, 'WHOOSH!', '#ffffff', 66);
    });
    await this.host.wait(0.85);
    this.round = v;
    shockwave(this.scene, v.cx, v.cy, ult.color, 280, 600);
    await this.host.wait(0.9);
  }

  override async counter2(): Promise<void> {
    this.round = null;
    this.kick = 0;
    this.lock = 0;
    this.leadRate = 5;
    await this.host.wait(0.35);
    this.lock = 0.7;
    this.callAll(0);
    const h = this.host.heroes[0];
    if (h?.active) floatText(this.scene, Math.max(230, h.cx), h.top - 40, 'COME BACK!', '#ffd23f', 54);
    await this.host.wait(0.85);
  }

  override async finish(v: Fighter): Promise<void> {
    this.lock = 1;
    this.leadRate = 8;
    this.callAll(0);
    await this.host.wait(0.5);
    const her = this.host.heroes[0];
    if (her?.active) {
      // Every last one, round and round her.
      this.round = her;
      sfxFanfare();
      floatText(this.scene, her.cx, Math.max(250, her.top - 90), 'HOORAY!', '#ffd23f', 72);
      burst(this.scene, her.cx, her.cy, { count: 70, speed: 460, texture: TEX.heart, gravity: 120, blend: false, colors: [0xff7eb6, 0xffd23f, 0x7ad9ff, 0xb48cff] });
    }
    if (v.active) v.squash(0.3);
    await this.host.wait(0.9);
  }

  /** The flock hovers over the floor, behind everybody: nothing for the rings to keep off. */
  override choiceKeepOff(): Box[] {
    return [];
  }

  override info(): Record<string, unknown> {
    const hers = this.flock.filter((d) => d.x < MID).length;
    return { lead: Math.round(this.lead * 100) / 100, dragons: COUNT, hers, round: this.round?.init.id ?? null };
  }
}
