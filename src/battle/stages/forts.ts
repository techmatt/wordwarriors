/**
 * The snowball fight (item 199, Evil Anna's): both sides behind snow forts on
 * a sunny village square, trading snowballs until hers falls down.
 *
 * Each side stands behind its own fort, heads and arms over the top, and
 * throws in arcs at the other's; the side ahead throws faster. How much of
 * each fort is left is the contest, steered by the battle's health, and the
 * two rows of snow blocks along the top say the same. Play in the snow, not
 * magic: no beam and no ice palace, so it is nothing like Evil Elsa's clash.
 *
 * Beats: a super is one big glowing snowball; the combo a whole volley; part
 * 1's ultimate is an avalanche of a snowball that buries the heroes' fort;
 * part 2's counter pops the fort back up, and the finish is one enormous
 * snowball from everybody that knocks the villain's fort into a heap.
 */

import Phaser from 'phaser';

import { fightPropArt } from '../../../content/battle/fights';
import type { AbilitySpec } from '../../../content/battle/types';
import { sfxBoing, sfxBoom, sfxGrow, sfxPoof, sfxStep, sfxWhoosh } from '../../audio/sfx';
import { DEPTH } from '../../config';
import { burst, fitImage, floatText, fxQuality, popIn, shake, shockwave } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { pick } from '../../rules/random';
import type { Fighter } from '../Fighter';
import { SpotStage } from './spots';
import { ease, type Pt } from './stage';

type FortState = 'whole' | 'cracked' | 'heap';

/** One side's fort. */
interface Fort {
  team: 'hero' | 'villain';
  x: number;
  /** The floor line it stands on. */
  y: number;
  img: Phaser.GameObjects.Image;
  state: FortState;
  /** How much of it is left, 0..1, eased; `fixed` is a beat's own. */
  left: number;
  fixed: number | null;
  /** A hit's shudder, fading. */
  wob: number;
  nextThrow: number;
}

const FORT_W = 320;
const FORT_H = 185;
const HEAP_H = 110;
const SNOW = [0xffffff, 0xe8f2ff, 0xcfe2ff];
/** The snow blocks along the top, a side: how much fort is left. */
const BLOCKS = 8;
const BLOCK = { w: 30, h: 24, gap: 4, y: 78 };

export class FortStage extends SpotStage {
  protected override readonly heroSpots: readonly Pt[] = [
    { x: 345, y: 560 },
    { x: 195, y: 505 },
  ];
  protected override readonly villainSpot: Pt = { x: 985, y: 555 };

  private forts: Fort[] = [];
  private thrown = 0;
  /** Loose snow left on the villain and the heroes after a burying, falling off. */
  private flurry!: Phaser.GameObjects.Particles.ParticleEmitter;

  private get hero(): Fort {
    return this.forts[0]!;
  }
  private get villainFort(): Fort {
    return this.forts[1]!;
  }

  override setup(): void {
    const v = this.host.villain;
    const vs = this.spot(v)!;
    this.forts = [this.makeFort('hero', 290, 655), this.makeFort('villain', Math.min(vs.x - 10, 990), Math.max(655, vs.y + 30))];
    this.flurry = this.scene.add
      .particles(0, 0, TEX.smoke, { speedX: { min: -60, max: 60 }, speedY: { min: 40, max: 160 }, scale: { start: 0.35, end: 0.05 }, alpha: { start: 0.95, end: 0 }, lifespan: 900, tint: SNOW, emitting: false })
      .setDepth(DEPTH.fx);
  }

  private makeFort(team: Fort['team'], x: number, y: number): Fort {
    // In front of whoever stands behind it, and behind nobody else's feet.
    const img = this.prop(team === 'hero' ? 'snow_fort' : 'ice_fort', x, y, FORT_W, FORT_H, y - 40);
    return { team, x, y, img, state: 'whole', left: 1, fixed: null, wob: 0, nextThrow: 0.6 + Math.random() };
  }

  /** The texture for a fort's state, popped in with a squash when it changes. */
  private setFort(f: Fort, state: FortState): void {
    if (f.state === state) return;
    f.state = state;
    const art = state === 'heap' ? 'snow_heap' : f.team === 'hero' ? 'snow_fort' : state === 'cracked' ? 'ice_fort_cracked' : 'ice_fort';
    fitImage(f.img.setTexture(fightPropArt(art)), FORT_W, state === 'heap' ? HEAP_H : FORT_H);
    f.img.setData('scale', f.img.scale);
    f.wob = 1;
  }

  /** What is left of a side's fort: its health above the battle's floor, so the last blocks fall only at the end. */
  private target(f: Fort): number {
    if (f.fixed !== null) return f.fixed;
    const frac = f.team === 'hero' ? this.host.heroFrac() : this.host.villainFrac();
    return Phaser.Math.Clamp(0.18 + 0.82 * frac + (f.team === 'hero' ? 0.25 : -0.25) * this.kick, 0.15, 1);
  }

  override update(dt: number): void {
    this.stepLead(dt);
    const h = this.host;
    // Shrunk or turned into a pig, the villain stands on the wall: behind it, the flag hid what the word did.
    const kind = h.villain.status?.kind;
    h.villain.depthOver = !h.choosing && (kind === 'tiny' || kind === 'pig') ? this.villainFort.img.depth + 1 : null;
    for (const f of [...h.heroes, h.villain]) this.riderOver(f, this.spot(f), (f.team === 'hero' ? this.hero : this.villainFort).img.depth + 1);
    for (const f of this.forts) {
      f.left += (this.target(f) - f.left) * ease(f.fixed === null ? 2 : 6, dt);
      // Cracked is cracked: a push that fades never mends it.
      if (f.team === 'villain' && f.state === 'whole' && f.fixed === null && f.left < 0.66) this.setFort(f, 'cracked');
      f.wob *= Math.exp(-5 * dt);
      const s = (f.img.getData('scale') as number | undefined) ?? f.img.scale;
      f.img.setData('scale', s);
      const j = Math.sin(this.t * 34) * f.wob;
      f.img.setPosition(f.x + j * 8, f.y).setScale(s * (1 + 0.05 * j), s * (1 - 0.05 * j));
      // See-through while the pads are out; the clock is nearly frozen then, so by frames.
      const a = h.choosing ? 0.3 : 1;
      f.img.alpha += (a - f.img.alpha) * (h.choosing ? 0.25 : Math.min(1, dt * 8));
      this.trade(f, dt);
    }
  }

  /** A side's next plain snowball at the other fort, sooner for the side ahead. */
  private trade(f: Fort, dt: number): void {
    const h = this.host;
    if ((h.phase !== 'fight' && h.phase !== 'combo') || h.choosing) return;
    f.nextThrow -= dt;
    if (f.nextThrow > 0) return;
    const ahead = f.team === 'hero' ? this.lead : -this.lead;
    f.nextThrow = Phaser.Math.Clamp(0.85 - ahead * 0.4, 0.4, 1.3) * (0.8 + Math.random() * 0.4);
    const arms = (f.team === 'hero' ? h.team() : [h.villain]).filter((x) => x.active && !x.floored && x.canAct(x.now));
    const by = pick(arms, Math.random);
    if (by) this.throwAt(by, f === this.hero ? this.villainFort : this.hero, 46);
  }

  private other(f: Fighter): Fort {
    return f.team === 'hero' ? this.villainFort : this.hero;
  }

  /** `by` throws a snowball `size` px across at a fort; it lands in a soft splat, a big one with a shudder. */
  private throwAt(by: Fighter, at: Fort, size: number, tint: number | null = null, onLand?: () => void): void {
    const s = this.scene;
    const ball = fitImage(s.add.image(0, 0, fightPropArt('snowball')), size, size).setDepth(DEPTH.fx - 1); // in a move choice's veil
    if (tint !== null) ball.setTint(Phaser.Display.Color.GetColor(...mix(tint)));
    const spin = by.team === 'hero' ? 1 : -1;
    s.tweens.add({ targets: ball, angle: 360 * spin, duration: 900, repeat: -1 });
    by.squash(size > 60 ? 0.22 : 0.08);
    this.thrown++;
    const dx = (Math.random() - 0.5) * FORT_W * 0.65;
    const dy = 60 + Math.random() * 90;
    const from = { x: by.x + spin * by.height * 0.25, y: by.top + by.height * 0.25 };
    this.lob(ball, from, () => ({ x: at.x + dx, y: at.y - dy }), size > 60 ? 190 : 110 + Math.random() * 90, size > 60 ? 620 : 700, () => {
      const p = { x: at.x + dx, y: at.y - dy };
      this.splat(p, size / 46);
      at.wob = Math.min(1.4, at.wob + 0.25 + size / 160);
      onLand?.();
    });
  }

  /** Snow bursting where a ball lands. */
  private splat(p: Pt, size: number): void {
    if (this.host.choosing) return;
    burst(this.scene, p.x, p.y, { count: Math.round(12 * size), speed: 160 + 70 * size, gravity: 620, blend: false, scale: 1 + 0.25 * size, colors: SNOW });
    const puff = this.scene.add.image(p.x, p.y, TEX.smoke).setTint(0xffffff).setScale(0.4 * size).setAlpha(0.9).setDepth(DEPTH.fx - 1);
    this.scene.tweens.add({ targets: puff, scale: 1.1 * size, alpha: 0, duration: 380, onComplete: () => puff.destroy() });
  }

  override drawHud(g: Phaser.GameObjects.Graphics): boolean {
    // "PICK A MOVE!" has this band during a choice.
    if (this.host.choosing) return true;
    const w = BLOCKS * (BLOCK.w + BLOCK.gap) - BLOCK.gap;
    for (const f of this.forts) {
      const hero = f.team === 'hero';
      const x0 = hero ? 340 : 940 - w;
      g.fillStyle(0x16324a, 0.6).fillRoundedRect(x0 - 8, BLOCK.y - 8, w + 16, BLOCK.h + 16, 12);
      const n = f.left * BLOCKS;
      for (let i = 0; i < BLOCKS; i++) {
        // Each side's blocks fall from the middle of the screen outwards.
        const k = hero ? i : BLOCKS - 1 - i;
        const x = x0 + k * (BLOCK.w + BLOCK.gap);
        const full = Phaser.Math.Clamp(n - i, 0, 1);
        g.fillStyle(0xffffff, 0.14).fillRoundedRect(x, BLOCK.y, BLOCK.w, BLOCK.h, 6);
        if (full < 0.15) continue;
        const bh = BLOCK.h * full;
        g.fillStyle(hero ? 0xfff6e4 : 0xa9d2ff, 1).fillRoundedRect(x, BLOCK.y + BLOCK.h - bh, BLOCK.w, bh, Math.min(6, bh / 2));
        g.fillStyle(hero ? 0xff8a4a : 0x2f5f9a, 1).fillRect(x + 3, BLOCK.y + BLOCK.h - 5, BLOCK.w - 6, 3);
      }
    }
    return true;
  }

  override onHit(target: Fighter, power: number): void {
    // A shot landing on the frozen clock: no flourish to hang over the faded fight while she picks (hunt 11).
    if (this.host.choosing || !this.holds(target)) return;
    const f = target === this.host.villain ? this.villainFort : this.hero;
    f.wob = Math.min(1.2, f.wob + 0.1 + power * 0.06);
  }

  override superMove(f: Fighter, ab: AbilitySpec, _word: string): void {
    this.kick = Math.min(0.8, this.kick + 0.4);
    sfxWhoosh();
    this.throwAt(f, this.other(f), 120, ab.color, () => {
      const v = this.villainFort;
      sfxBoing();
      shockwave(this.scene, v.x, v.y - 90, ab.color, 220);
      burst(this.scene, v.x, v.y - 90, { count: 40, speed: 420, texture: TEX.star, colors: [ab.color, 0xffd23f, 0xffffff] });
      floatText(this.scene, v.x, v.y - 220, 'WHUMP!', '#ffffff', 60);
    });
  }

  override combo(a: Fighter, b: Fighter): void {
    this.holdPair(a, b, 1.9);
    this.kick = Math.min(0.8, this.kick + 0.3);
    for (let i = 0; i < 10; i++) {
      this.later(i * 90, () => {
        const f = i % 2 ? b : a;
        if (f.active && !f.floored) this.throwAt(f, this.villainFort, 62);
      });
    }
    this.later(250, () => floatText(this.scene, (a.cx + b.cx) / 2, Math.min(a.top, b.top) - 30, 'WHEE!', '#ffffff', 56));
  }

  /** A fort knocked into a heap: blocks tumbling out of a great puff of snow. */
  private crumble(f: Fort): void {
    this.setFort(f, 'heap');
    f.fixed = 0;
    const s = this.scene;
    for (let i = 0; i < Math.round(14 * fxQuality.level); i++) {
      const bit = s.add.rectangle(f.x + (Math.random() - 0.5) * 220, f.y - 60 - Math.random() * 90, 34, 26, f.team === 'hero' ? 0xffffff : 0xcfe4ff).setStrokeStyle(3, 0x8fb4dc).setDepth(f.y + 20);
      const dx = (Math.random() - 0.5) * 420;
      s.tweens.add({ targets: bit, x: bit.x + dx, angle: dx, duration: 760 });
      s.tweens.add({ targets: bit, y: bit.y - 110 - Math.random() * 90, duration: 300, ease: 'Quad.easeOut', onComplete: () => s.tweens.add({ targets: bit, y: f.y + 10, duration: 460, ease: 'Bounce.easeOut', onComplete: () => s.tweens.add({ targets: bit, alpha: 0, duration: 500, onComplete: () => bit.destroy() }) }) });
    }
    burst(s, f.x, f.y - 70, { count: 70, speed: 460, texture: TEX.smoke, gravity: 260, scale: 0.9, life: 1000, blend: false, colors: SNOW });
    sfxBoom(2);
    shake(s, 4, 300);
  }

  /** One enormous snowball: it swells over `from`, then sails onto a fort. */
  private enormous(from: Pt, at: Fort, tint: number, growMs: number, flyMs: number, land: () => void): void {
    const s = this.scene;
    const ball = fitImage(s.add.image(from.x, from.y, fightPropArt('snowball')), 270, 270).setDepth(DEPTH.fx + 4);
    const full = ball.scale;
    const glow = s.add.image(from.x, from.y, TEX.glow).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx + 3).setScale(0.5);
    s.tweens.add({ targets: glow, scale: 5, duration: growMs });
    sfxGrow();
    // The little ones fly in and pack onto it.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bit = fitImage(s.add.image(from.x + Math.cos(a) * 230, from.y + Math.sin(a) * 150, fightPropArt('snowball')), 46, 46).setDepth(DEPTH.fx + 4);
      s.tweens.add({ targets: bit, x: from.x, y: from.y, duration: growMs * 0.8, delay: i * 25, ease: 'Quad.easeIn', onComplete: () => bit.destroy() });
    }
    popIn(s, ball, full, 0, growMs);
    this.later(growMs, () => {
      if (!ball.active) return;
      sfxWhoosh();
      glow.destroy();
      this.lob(ball, from, () => ({ x: at.x, y: at.y - 80 }), 90, flyMs, land);
    });
  }

  override async ultimate1(v: Fighter, ult: AbilitySpec): Promise<void> {
    this.lock = -1;
    this.leadRate = 3;
    this.enormous({ x: v.x - 60, y: Math.max(230, v.top - 30) }, this.hero, ult.color, 650, 600, () => {
      this.crumble(this.hero);
      floatText(this.scene, this.hero.x, 330, 'FLOOMP!', '#ffffff', 74);
      // Snowed on, softly: big flakes tumbling off everybody.
      for (const f of this.host.team()) this.flurry.emitParticleAt(f.x, f.top, Math.round(22 * fxQuality.level));
    });
    await this.host.wait(2.2);
  }

  override async counter2(): Promise<void> {
    this.lock = 0.6;
    const hf = this.hero;
    // Shaken by the ultimate, their fort pops up again, taller than before.
    hf.fixed = 1;
    hf.wob = 1;
    const s0 = hf.img.scale;
    this.scene.tweens.addCounter({ from: 0, to: 1, duration: 420, onUpdate: (tw) => hf.img.active && hf.img.setData('scale', s0 * (1 + 0.12 * Math.sin((tw.getValue() ?? 0) * Math.PI * 0.5))) });
    this.villainFort.fixed = 0.3;
    this.setFort(this.villainFort, 'cracked');
    sfxPoof();
    burst(this.scene, hf.x, hf.y - 90, { count: 50, speed: 380, texture: TEX.star, colors: [0xffd23f, 0xffffff, 0xff9a5a] });
    this.host.team().forEach((f, i) => this.later(250 + i * 160, () => f.active && this.throwAt(f, this.villainFort, 84)));
    const her = this.host.heroes[0];
    if (her?.active) floatText(this.scene, her.cx, her.top - 40, 'OUR TURN!', '#ffd23f', 54);
    await this.host.wait(1.2);
  }

  override async finish(v: Fighter): Promise<void> {
    this.lock = 1;
    this.leadRate = 5;
    const team = this.host.team();
    const x = team.length ? team.reduce((a, f) => a + f.x, 0) / team.length : 280;
    const top = team.length ? Math.min(...team.map((f) => f.top)) : 400;
    for (const f of team) f.squash(0.25);
    this.enormous({ x: x + 40, y: Math.max(235, top - 60) }, this.villainFort, 0xffd23f, 480, 480, () => {
      this.crumble(this.villainFort);
      sfxStep(4);
      if (!v.active) return;
      floatText(this.scene, this.villainFort.x, 420, 'FLOOMP!', '#ffffff', 84);
      this.flurry.emitParticleAt(v.x, v.top, Math.round(40 * fxQuality.level));
      v.squash(0.35);
    });
    await this.host.wait(1.4);
  }

  override retreat(): void {
    // A last cheeky snowball or three after them.
    const v = this.host.villain;
    for (let i = 0; i < 3; i++) this.later(150 + i * 220, () => v.active && this.throwAt(v, this.hero, 46));
  }

  override info(): Record<string, unknown> {
    const r = (n: number) => Math.round(n * 100) / 100;
    return { lead: r(this.lead), hero: r(this.hero.left), villain: r(this.villainFort.left), heroFort: this.hero.state, villainFort: this.villainFort.state, thrown: this.thrown };
  }
}

/** A colour most of the way to white, as red, green and blue: a snowball tinted, still snow. */
function mix(c: number): [number, number, number] {
  const pale = (v: number) => Math.round((v + 255 * 3) / 4);
  return [pale((c >> 16) & 255), pale((c >> 8) & 255), pale(c & 255)];
}
