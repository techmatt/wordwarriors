/**
 * The mirror match (item 219, Evil Julia's): Julia against her own reflection.
 *
 * The hall is split down the middle by a shining golden edge: her side as it is,
 * the other the same hall as a violet reflection. Evil Julia stands where Julia's
 * reflection would and copies her: she walks when Julia walks, jumps when she
 * jumps (free play's green) and throws the same move back in her own colors. The
 * edge is the contest: it slides towards whoever is losing.
 *
 * As each volley of the bag flies she twirls into one tall magic mirror and out
 * of another in her next costume (`lookOrder`), and once it has landed she
 * answers with that costume's own move (`VillainLook.move`): shadows that bow and
 * rush, a toy robot parade, a storm of feathers, falling stars and a moonbeam.
 * Her word is the one thing she cannot copy: the copy of a super pops on the edge.
 *
 * Beats: part 1's ultimate is every costume at once, stamping out of the mirrors;
 * part 2's counter shows its thing in every glass; the finish is rainbow light
 * from all of them, and she is good again in the costume the battle began in.
 */

import Phaser from 'phaser';

import { fightPropArt } from '../../../content/battle/fights';
import { abilityCallout } from '../../../content/battle/roster';
import type { AbilitySpec, VillainLook } from '../../../content/battle/types';
import { sfxBoom, sfxFanfare, sfxPew, sfxPoof, sfxSelect, sfxStep, sfxStomp, sfxSummon, sfxTwinkle, sfxWhoosh } from '../../audio/sfx';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../../config';
import { counterArt, episode } from '../../episode/Episode';
import { burst, fitImage, fitPicture, floatText, fxQuality, popIn, shake, shockwave } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { lookOrder } from '../../rules/looks';
import { cast } from '../abilities';
import { FLOOR_BOTTOM, FLOOR_TOP, type Fighter } from '../Fighter';
import { ARENA_RIGHT } from '../movement';
import { SpotStage } from './spots';
import { ease, type Pt } from './stage';

/** The mirror's edge: the middle of the hall, and how far the lead slides it. */
const MID = GAME_WIDTH / 2;
const SLIDE = 170;
/** The reflection's side of the hall, tinted. */
const GLASS_TINT = 0xa58cf0;
/** The tall mirrors along the back wall, two a side, and the glass's middle above their feet. */
const MIRROR = { xs: [118, 430, 850, 1162], y: 436, h: 262, glass: 122, inside: 150 } as const;
/** A costume change, ms: into a mirror, and out of the other. */
const CHANGE = { into: 210, out: 250 } as const;
/** How long an answer takes, s, before the next beat: its last hit has landed. */
const ANSWER_S = 1.45;
/** A word that leaves something on her (a pig, a block of ice) is given this long to land, s: a slam's thing drops for 0.87. */
const LANDS_S = 0.7;
/** What her word did to her (a pig, a block of ice) is seen at most this much longer, s, before she answers. */
const HELD_S = 1.1;
const NOT_COPIED: ReadonlySet<AbilitySpec['kind']> = new Set(['shield', 'heal', 'summon', 'clones']);
const RAINBOW = [0xff4a4a, 0xff9a3c, 0xffe14a, 0x4fd36a, 0x4a9aff, 0xb05aff, 0xff7ac8];

interface Glass {
  x: number;
  img: Phaser.GameObjects.Image;
  shine: Phaser.GameObjects.Image;
  scale: number;
  /** What shows in it for a beat (a costume, the counter's thing). */
  inside: Phaser.GameObjects.Image | null;
}

export class MirrorStage extends SpotStage {
  protected override readonly heroSpots: readonly Pt[] = [
    { x: 400, y: 575 },
    { x: 205, y: 505 },
  ];
  protected override readonly villainSpot: Pt = { x: GAME_WIDTH - 400, y: 575 };

  private readonly order: VillainLook[] = this.lineUp();
  /** Which of `order` she wears. */
  private at = 0;
  /** The costumes worn and the moves done, for the tests. */
  private readonly worn: string[] = [this.order[0]!.id];
  private readonly done: string[] = [];
  private changing = false;
  /** Her opening costume's move has been seen: her answer to the first super. */
  private opened = false;
  /** She copies nothing till then, ms of the fight's clock: a word she read is on its way. */
  private still = 0;

  private reflection!: Phaser.GameObjects.Image;
  private edge!: Phaser.GameObjects.Graphics;
  private glint!: Phaser.GameObjects.Particles.ParticleEmitter;
  private line = MID;
  private glasses: Glass[] = [];
  /** Things of a move still about: see-through while she picks. */
  private readonly loose = new Set<Phaser.GameObjects.Image>();
  /** The costumes out of the mirrors in the ultimate. */
  private copies: Phaser.GameObjects.Image[] = [];

  /** Part 2 opens in the same costume and goes on with the last of the four, so a part 1 with few volleys leaves none unseen. */
  private lineUp(): VillainLook[] {
    const all = lookOrder(episode.villain, episode.look);
    const [first, ...rest] = all;
    return this.host.part === 1 || !first ? all : [first, rest[rest.length - 1]!, ...rest.slice(0, -1)];
  }

  private get look(): VillainLook {
    return this.order[this.at]!;
  }

  override setup(): void {
    const s = this.scene;
    this.reflection = s.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, `arena_${this.host.fight.arena}`).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setTint(GLASS_TINT).setDepth(DEPTH.ground + 1);
    this.edge = s.add.graphics().setDepth(DEPTH.ground + 3);
    this.glint = s.add
      .particles(0, 0, TEX.star, {
        speedX: { min: -30, max: 30 },
        speedY: { min: -50, max: -10 },
        scale: { start: 0.55, end: 0 },
        lifespan: 900,
        frequency: 90,
        tint: [0xffffff, 0xffe89a, 0xd8c8ff],
        blendMode: Phaser.BlendModes.ADD,
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-8, 130, 16, 540) } as never,
      })
      .setDepth(DEPTH.ground + 4);
    this.glasses = MIRROR.xs.map((x, i) => {
      const img = this.prop('magic_mirror', x, MIRROR.y, 180, MIRROR.h, FLOOR_TOP - 9);
      if (i > 1) img.setTint(0xd8c8ff);
      const shine = s.add.image(x, MIRROR.y - MIRROR.glass, TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(1.6, 3).setDepth(FLOOR_TOP - 3);
      return { x, img, shine, scale: img.scale, inside: null };
    });
    this.drawEdge();
  }

  // -- the copying ---------------------------------------------------------------

  private get copying(): boolean {
    const h = this.host;
    return (h.phase === 'fight' || h.phase === 'combo') && !h.choosing;
  }

  override steer(f: Fighter, dt: number): boolean {
    const h = this.host;
    const me = h.heroes[0];
    // Mid-change she waits where her picture will come out of the glass to.
    if (f === h.villain && this.changing) {
      f.vx = 0;
      f.vy = 0;
      return true;
    }
    if (f !== h.villain || !this.copying || !me?.active) return super.steer(f, dt);
    f.vx = 0;
    f.vy = 0;
    const k = ease(9, dt);
    // Where her reflection stands; never past the edge into her side.
    f.x += (Phaser.Math.Clamp(GAME_WIDTH - me.x, MID + 90, ARENA_RIGHT - 60) - f.x) * k;
    f.y += (me.y - f.y) * k;
    f.lift += (me.lift - f.lift) * k;
    f.lean += (-me.lean - f.lean) * k;
    return true;
  }

  /** Her hop is Julia's hop, frame for frame, and so is a twirl. */
  private copyPose(): void {
    const h = this.host;
    const me = h.heroes[0];
    const v = h.villain;
    const can = this.copying && me?.active && v.active && !v.floored && !v.status && !this.changing;
    if (can) {
      v.hop = me.hop;
      if (Math.abs(me.spin) > 0.3) v.spin = -me.spin;
    } else if (h.choosing) {
      // Julia's own hop ends as a choice opens; her reflection hung in the air until the right word (hunt 16).
      v.hop = 0;
      v.lift = 0;
    } else if (v.hop) v.hop = Math.max(0, v.hop - 12);
  }

  /** Julia's own move, thrown straight back in her colors. Never a shield: it would swallow the word Julia read. */
  override onCast(f: Fighter, ab: AbilitySpec): void {
    const h = this.host;
    const v = h.villain;
    if (f !== h.heroes[0] || !this.copying || this.changing || h.now < this.still || !v.canAct(h.now) || NOT_COPIED.has(ab.kind)) return;
    const { status: _status, duration: _duration, ...plain } = ab;
    cast(h, v, { ...plain, color: this.look.palette[1], color2: 0x6a3aa8 }, f, 0.5);
    v.squash(0.12);
  }

  // -- the costumes --------------------------------------------------------------

  /** A glass lights up for a moment. */
  private shine(g: Glass, color: number, ms = 420): void {
    g.shine.setTint(color).setAlpha(0.95);
    this.scene.tweens.killTweensOf(g.shine);
    this.scene.tweens.add({ targets: g.shine, alpha: 0, duration: ms });
    this.scene.tweens.killTweensOf(g.img);
    g.img.setScale(g.scale);
    this.scene.tweens.add({ targets: g.img, scaleX: g.scale * 1.06, scaleY: g.scale * 0.97, duration: 90, yoyo: true });
  }

  /** A picture as wide as nothing and back as it travels: a twirl by scale alone. */
  private twirl(img: Phaser.GameObjects.Image, from: Pt & { s: number }, to: Pt & { s: number }, ms: number, done: () => void): void {
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        if (!img.active) return;
        const u = tw.getValue() ?? 0;
        const s = from.s + (to.s - from.s) * u;
        img.setPosition(from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u).setScale(s * Math.cos(u * Math.PI * 2), s);
      },
      onComplete: () => {
        img.destroy();
        done();
      },
    });
  }

  /** Into one of her side's mirrors, and out of the other in her next costume. */
  private change(): void {
    const v = this.host.villain;
    if (this.changing || !v.active || this.order.length < 2) return;
    this.changing = true;
    // Whatever the last word did to her is left behind in the glass.
    v.clearStatus();
    v.spin = 0;
    const s = this.scene;
    const [a, b] = this.at % 2 ? [this.glasses[3]!, this.glasses[2]!] : [this.glasses[2]!, this.glasses[3]!];
    const small = (h: number) => MIRROR.inside / h;
    const feet = MIRROR.y - MIRROR.glass + MIRROR.inside / 2;
    const place = (): Pt => ({ x: v.x, y: v.y - v.lift - v.hop });
    const picture = (art: string) => s.add.image(0, 0, art).setOrigin(0.5, 1).setDepth(v.y + 2);
    const old = picture(v.init.art);
    v.root.setVisible(false);
    sfxWhoosh();
    burst(s, v.cx, v.cy, { count: 22, speed: 240, texture: TEX.star, colors: [this.look.palette[1], 0xffffff] });
    this.twirl(old, { ...place(), s: v.baseScale }, { x: a.x, y: feet, s: small(old.height) }, CHANGE.into, () => {
      this.shine(a, 0xffffff);
      this.at = (this.at + 1) % this.order.length;
      const look = this.look;
      this.worn.push(look.id);
      v.wear(look);
      this.shine(b, look.palette[1]);
      sfxTwinkle();
      const next = picture(look.art);
      this.twirl(next, { x: b.x, y: feet, s: small(next.height) }, { ...place(), s: v.baseScale }, CHANGE.out, () => {
        this.changing = false;
        if (!v.alive) return;
        v.root.setVisible(true);
        v.squash(0.22);
        shockwave(s, v.x, v.y, look.palette[1], 150);
        burst(s, v.cx, v.cy, { count: 34, speed: 330, texture: TEX.star, colors: [look.palette[1], 0xffffff, 0xffd23f] });
      });
    });
  }

  override volley(): void {
    this.still = this.host.now + 1600;
    this.change();
  }

  override answer(last?: AbilitySpec): number {
    if (!last?.status || this.host.villain.status) return this.signature() + ANSWER_S;
    // Still on its way to her: her move waits for it, or a pig called it (hunt 16).
    const look = this.look;
    const until = this.host.now + LANDS_S * 1000;
    const check = () => {
      if (!this.copying || look !== this.look || this.changing) return;
      if (this.host.villain.status || this.host.now >= until) this.signature();
      else this.later(80, check);
    };
    this.later(80, check);
    return LANDS_S + HELD_S + ANSWER_S;
  }

  /** The costume's own move, once what her word did to her has been seen; how long that takes, s. */
  private signature(): number {
    const h = this.host;
    const v = h.villain;
    const look = this.look;
    const held = v.status ? Math.min(HELD_S, (v.status.until - h.now) / 1000) : 0;
    if (held > 0) {
      this.later(held * 1000, () => {
        if (!this.copying || look !== this.look || this.changing) return;
        if (v.status) {
          v.clearStatus();
          v.squash(0.25);
          sfxPoof();
          burst(this.scene, v.cx, v.cy, { count: 20, speed: 240, texture: TEX.star, colors: [look.palette[1], 0xffffff] });
        }
        this.signature();
      });
      return held;
    }
    if (!v.active || v.floored || h.choosing || !h.team().length) return 0;
    if (this.worn.length === 1) this.opened = true;
    this.done.push(look.move.id);
    h.banner(abilityCallout(look.move).toUpperCase(), look.move.color, false);
    h.callMove(v, look.move);
    v.squash(0.25);
    if (look.id === 'shadow') this.shadows(v, look.move);
    else if (look.id === 'robot') this.robots(v, look.move);
    else if (look.id === 'raven') this.feathers(v, look.move);
    else this.stars(v, look.move);
    return 0;
  }

  /** A move's picture, see-through while she picks. */
  private thing(id: string, x: number, y: number, size: number, depth: number): Phaser.GameObjects.Image {
    const img = fitImage(this.scene.add.image(x, y, fightPropArt(id)), size, size).setDepth(depth);
    this.loose.add(img);
    img.once(Phaser.GameObjects.Events.DESTROY, () => this.loose.delete(img));
    return img;
  }

  /** The i-th thing's target among the heroes standing. */
  private aim(i: number): Fighter | null {
    const team = this.host.team().filter((f) => !f.floored);
    return team[i % Math.max(1, team.length)] ?? null;
  }

  private land(i: number, ab: AbilitySpec, power = 0.7): void {
    const f = this.aim(i);
    if (f && !this.host.choosing) this.host.hit(f, power, ab.color, this.host.villain);
  }

  /** Shadow Queen: shadows rise out of the floor, bow to her, then rush. */
  private shadows(v: Fighter, ab: AbilitySpec): void {
    const s = this.scene;
    const n = 5;
    sfxSummon();
    for (let i = 0; i < n; i++) {
      const x = v.x - 105 - i * 62;
      const y = Phaser.Math.Clamp(v.y + (i % 2 ? 34 : -18), FLOOR_TOP + 40, FLOOR_BOTTOM);
      const pool = s.add.ellipse(x, y, 74, 18, 0x2a0a4a, 0.75).setDepth(y - 2).setScale(0);
      s.tweens.add({ targets: pool, scale: 1, duration: 160, delay: i * 35, yoyo: true, hold: 420, onComplete: () => pool.destroy() });
      const img = this.thing('shadow_up', x, y, 88, y).setOrigin(0.5, 1);
      const up = img.scale;
      img.setScale(up, 0);
      s.tweens.add({ targets: img, scaleY: up, duration: 220, delay: 40 + i * 35, ease: 'Back.easeOut' });
      // They stand between the two and face her.
      this.later(430, () => {
        if (!img.active) return;
        fitImage(img.setTexture(fightPropArt('shadow_bow')), 96, 74);
        s.tweens.add({ targets: img, scaleY: img.scaleY * 0.82, duration: 120, yoyo: true });
      });
      this.later(760 + i * 45, () => {
        if (!img.active) return;
        fitImage(img.setTexture(fightPropArt('shadow_up')), 88, 88);
        if (i === 0) sfxWhoosh();
        const rest = img.scale;
        s.tweens.add({ targets: img, scaleX: rest * 1.25, scaleY: rest * 0.8, duration: 90, yoyo: true, repeat: -1 });
        this.rush(img, i, ab, 430);
      });
    }
  }

  /** Along the floor into the i-th hero, and gone in a puff. */
  private rush(img: Phaser.GameObjects.Image, i: number, ab: AbilitySpec, ms: number, step?: (u: number) => void): void {
    const to = this.aim(i);
    const from = { x: img.x, y: img.y };
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      ease: 'Quad.easeIn',
      onUpdate: (tw) => {
        if (!img.active) return;
        const u = tw.getValue() ?? 0;
        img.setPosition(from.x + ((to?.x ?? 300) + 30 - from.x) * u, from.y + ((to?.y ?? from.y) + 6 - from.y) * u).setDepth(img.y + 1);
        step?.(u);
      },
      onComplete: () => {
        if (!img.active) return;
        this.scene.tweens.killTweensOf(img);
        burst(this.scene, img.x, img.y - 30, { count: 16, speed: 220, texture: TEX.smoke, blend: false, scale: 0.6, colors: [ab.color, 0x3a1a5a] });
        img.destroy();
        this.land(i, ab);
      },
    });
  }

  /** Robot Commander: a press of the big red button, and her toy robots march. */
  private robots(v: Fighter, ab: AbilitySpec): void {
    const s = this.scene;
    sfxSelect();
    shockwave(s, v.x - 30, v.cy, ab.color, 110, 320);
    for (let i = 0; i < 4; i++) {
      const x = v.x - 95 - i * 82;
      const y = Phaser.Math.Clamp(v.y + (i % 2 ? 30 : -14), FLOOR_TOP + 40, FLOOR_BOTTOM);
      const img = this.thing('toy_robot', x, y, 92, y).setOrigin(0.5, 1);
      popIn(s, img, img.scale, i * 60, 200);
      this.later(330 + i * 40, () => {
        if (!img.active) return;
        const rest = img.scale;
        const base = { n: 0 };
        this.rush(img, i, ab, 900, (u) => {
          // A stiff little march: up on one foot, down on the other.
          const p = Math.abs(Math.sin(u * Math.PI * 5));
          img.setScale(rest * (1 + 0.06 * (1 - p)), rest * (1 - 0.1 * (1 - p)));
          img.y -= p * 16;
          if (i === 0 && Math.floor(u * 5) > base.n) sfxStep((base.n = Math.floor(u * 5)) % 3);
        });
      });
    }
  }

  /** Raven Girl: a storm of black feathers, swirling across. */
  private feathers(v: Fighter, ab: AbilitySpec): void {
    const s = this.scene;
    const n = Math.max(12, Math.round(26 * fxQuality.level));
    sfxWhoosh();
    this.later(300, () => sfxWhoosh());
    for (let i = 0; i < n; i++) {
      const img = this.thing('raven_feather', v.cx, v.cy, 40 + Math.random() * 34, DEPTH.fx - 2).setAlpha(0);
      // Its alpha is its own flight's.
      this.loose.delete(img);
      const from = { x: v.cx + 30, y: v.cy - 20 };
      const drop = (Math.random() - 0.5) * 230;
      const swirl = 40 + Math.random() * 70;
      const turns = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random());
      s.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 780 + Math.random() * 160,
        delay: i * 20,
        onUpdate: (tw) => {
          if (!img.active) return;
          const u = tw.getValue() ?? 0;
          img
            .setPosition(from.x + (150 - from.x) * u, from.y + drop * u + Math.sin(u * Math.PI * 3 + i) * swirl * Math.min(1, u * 3))
            .setRotation(turns * u * Math.PI * 2)
            .setAlpha(Math.min(1, u * 8) * Math.min(1, (1 - u) * 6) * (this.host.choosing ? 0.25 : 1));
        },
        onComplete: () => img.destroy(),
      });
    }
    for (let i = 0; i < 4; i++) this.later(560 + i * 130, () => this.land(i, ab));
  }

  /** Midnight Princess: stars fall on them, and a moonbeam from her wand. */
  private stars(v: Fighter, ab: AbilitySpec): void {
    const s = this.scene;
    // The beam first: from the wand's moon, on her left, down to Julia.
    const me = this.aim(0);
    const wand = { x: v.x - v.height * 0.36, y: v.y - v.lift - v.height * 0.74 };
    if (me) {
      const g = s.add.graphics().setDepth(DEPTH.fx - 3).setBlendMode(Phaser.BlendModes.ADD);
      const beam = (w: number, color: number, a: number) => g.fillStyle(color, a).fillPoints([new Phaser.Math.Vector2(wand.x, wand.y - 5), new Phaser.Math.Vector2(me.cx, me.cy - w), new Phaser.Math.Vector2(me.cx, me.cy + w), new Phaser.Math.Vector2(wand.x, wand.y + 5)], true);
      beam(85, 0x6a8aff, 0.22);
      beam(55, 0xc8d8ff, 0.3);
      beam(24, 0xffffff, 0.45);
      s.tweens.add({ targets: g, alpha: 0, duration: 520, delay: 330, onUpdate: () => g.setVisible(!this.host.choosing), onComplete: () => g.destroy() });
      const moon = s.add.image(wand.x, wand.y, TEX.glow).setTint(0xe8f0ff).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx - 2).setScale(0.4);
      s.tweens.add({ targets: moon, scale: 2.2, alpha: 0, duration: 700, onComplete: () => moon.destroy() });
    }
    sfxTwinkle();
    for (let i = 0; i < 9; i++) {
      const to = this.aim(i);
      const x = (to?.x ?? 300) + ((i * 67) % 230) - 115;
      const y = (to?.y ?? 560) - 20 + ((i * 31) % 50);
      const img = this.thing('night_star', x + 260, -60, 56 + (i % 3) * 10, DEPTH.fx - 1);
      const rest = img.scale;
      s.tweens.add({ targets: img, x, y, duration: 430, delay: 120 + i * 80, ease: 'Quad.easeIn', onStart: () => i % 3 === 0 && sfxPew(), onComplete: () => {
        if (!img.active) return;
        burst(s, x, y, { count: 14, speed: 240, texture: TEX.star, colors: [0xffffff, 0xc8d8ff, 0x3a5ae0] });
        if (i % 2 === 0) this.land(i, ab, 0.6);
        s.tweens.add({ targets: img, scaleX: rest * 1.3, scaleY: 0, duration: 140, onComplete: () => img.destroy() });
      } });
    }
  }

  // -- the edge ------------------------------------------------------------------

  private drawEdge(): void {
    const x = this.line;
    const g = this.edge.clear();
    // The reflection starts at the edge: the picture's own pixels from there on.
    const tex = this.reflection.frame.realWidth;
    const from = (x / GAME_WIDTH) * tex;
    this.reflection.setCrop(from, 0, tex - from, this.reflection.frame.realHeight);
    g.fillStyle(0xffffff, 0.1).fillRect(x, 0, 60, GAME_HEIGHT);
    g.fillStyle(0xffffff, 0.12).fillRect(x, 0, 30, GAME_HEIGHT);
    g.fillStyle(0x6a3a08, 1).fillRect(x - 9, 0, 18, GAME_HEIGHT);
    g.fillStyle(0xf2b21c, 1).fillRect(x - 7, 0, 14, GAME_HEIGHT);
    g.fillStyle(0xffe89a, 1).fillRect(x - 4, 0, 4, GAME_HEIGHT);
    this.glint.setPosition(x, 0);
  }

  override update(dt: number): void {
    this.stepLead(dt);
    this.copyPose();
    // Hers when the heroes lead: the reflection's side gets smaller.
    this.line += (MID + this.lead * (this.lock === null ? SLIDE : 660) - this.line) * ease(6, dt);
    this.drawEdge();
    const choosing = this.host.choosing;
    const step = this.fadeStep(dt);
    for (const img of this.loose) if (choosing) img.alpha += (0.22 - img.alpha) * step;
    else if (img.alpha < 1) img.alpha += (1 - img.alpha) * step;
    for (const g of this.glasses) g.img.alpha += ((choosing ? 0.55 : 1) - g.img.alpha) * step;
  }

  // -- the big moments -----------------------------------------------------------

  override superMove(_f: Fighter, ab: AbilitySpec, word: string): void {
    const s = this.scene;
    const v = this.host.villain;
    this.kick = Math.min(0.8, this.kick + 0.4);
    this.still = this.host.now + 1800;
    // The one thing she cannot copy is a word Julia read: her copy pops on the glass.
    const key = `pic_${word}`;
    if (s.textures.exists(key) && v.active) {
      for (let i = 0; i < 3; i++) {
        const img = fitPicture(s.add.image(v.cx - 40, v.cy, key), 64, 64).setTint(0x8a5ad0).setDepth(DEPTH.fx - 1);
        const rest = img.scale;
        const to = { x: this.line + 14, y: v.cy + (i - 1) * 85 };
        s.tweens.add({ targets: img, ...to, duration: 300, delay: 120 + i * 70, ease: 'Quad.easeIn', onComplete: () => {
          burst(s, to.x, to.y, { count: 16, speed: 230, texture: TEX.star, colors: [0xffffff, 0xd8c8ff, ab.color] });
          s.tweens.add({ targets: img, scaleX: rest * 1.6, scaleY: 0, duration: 130, onComplete: () => img.destroy() });
        } });
      }
      this.later(560, () => sfxPoof());
    }
    // Her opening costume's move is her answer to the first one.
    if (!this.opened && this.worn.length === 1 && this.host.phase !== 'finish') {
      this.later(900, () => this.copying && this.worn.length === 1 && this.signature());
    }
  }

  override combo(a: Fighter, b: Fighter): void {
    this.holdPair(a, b, 1.9);
    this.kick = Math.min(0.8, this.kick + 0.3);
    for (const g of this.glasses) this.shine(g, 0xffffff, 700);
  }

  /** A picture in a glass, popping in. */
  private show(g: Glass, art: string, size: number, delay = 0): void {
    g.inside?.destroy();
    const img = fitImage(this.scene.add.image(g.x, MIRROR.y - MIRROR.glass + size / 2, art).setOrigin(0.5, 1), 96, size).setDepth(FLOOR_TOP - 2);
    g.inside = img;
    popIn(this.scene, img, img.scale, delay, 240);
  }

  private clearGlasses(): void {
    for (const g of this.glasses) {
      const img = g.inside;
      g.inside = null;
      if (img?.active) this.scene.tweens.add({ targets: img, scale: 0, duration: 200, onComplete: () => img.destroy() });
    }
  }

  override async ultimate1(v: Fighter, ult: AbilitySpec): Promise<void> {
    this.lock = -0.6;
    this.leadRate = 3;
    const s = this.scene;
    // Every costume in a glass of its own, then all of them out on the floor, stamping.
    this.glasses.forEach((g, i) => {
      const look = this.order[i % this.order.length]!;
      this.show(g, look.art, MIRROR.inside, i * 90);
      this.later(i * 90, () => this.shine(g, look.palette[1], 600));
    });
    sfxTwinkle();
    this.later(820, () => {
      sfxWhoosh();
      const others = this.order.filter((l) => l !== this.look);
      const size = v.height * 0.92;
      others.forEach((look, i) => {
        // Out of the glass it is seen in, however many changes she has made (hunt 16).
        const g = this.glasses[this.order.indexOf(look)]!;
        const img = s.add.image(g.x, MIRROR.y, look.art).setOrigin(0.5, 1);
        fitImage(img, size, size);
        const full = img.scale;
        const to = { x: [v.x - 175, v.x - 60, v.x + 150][i]!, y: [v.y + 30, v.y - 62, v.y - 30][i]! };
        img.setScale(full * 0.5).setDepth(to.y);
        this.copies.push(img);
        s.tweens.add({ targets: img, ...to, duration: 260, ease: 'Quad.easeOut' });
        s.tweens.add({ targets: img, scale: full, duration: 260, ease: 'Back.easeOut', onComplete: () => {
          // Stamp, stamp, stamp.
          s.tweens.add({ targets: img, scaleY: full * 0.82, scaleX: full * 1.1, duration: 110, yoyo: true, repeat: 4, delay: i * 45 });
        } });
      });
      this.clearGlasses();
    });
    for (let i = 0; i < 4; i++) {
      this.later(1130 + i * 220, () => {
        sfxStomp();
        shake(s, 3, 140);
        shockwave(s, v.x - 60, v.y, ult.color, 260 + i * 60, 420);
        if (v.active) v.squash(0.2);
      });
    }
    await this.host.wait(2.2);
  }

  private dropCopies(): void {
    for (const img of this.copies.splice(0)) {
      if (!img.active) continue;
      this.scene.tweens.killTweensOf(img);
      burst(this.scene, img.x, img.y - 60, { count: 24, speed: 260, texture: TEX.star, colors: [0xffffff, 0xd8c8ff] });
      this.scene.tweens.add({ targets: img, scaleX: 0, duration: 200, onComplete: () => img.destroy() });
    }
  }

  override retreat(): void {
    // The others go back where they came from.
    this.later(500, () => {
      sfxPoof();
      this.dropCopies();
      for (const g of this.glasses) this.shine(g, 0xd8c8ff);
    });
  }

  override async counter2(): Promise<void> {
    this.lock = 0.45;
    // The thing that did it, looking out of every glass.
    this.glasses.forEach((g, i) => {
      this.show(g, counterArt(), 100, i * 80);
      this.later(i * 80, () => this.shine(g, 0xfff3a0, 700));
    });
    sfxTwinkle();
    await this.host.wait(1.1);
  }

  override async finish(v: Fighter): Promise<void> {
    this.lock = 1;
    this.leadRate = 5;
    const s = this.scene;
    this.clearGlasses();
    sfxFanfare();
    // Knocked to the edge by everybody's finishers: back in, where her good self is seen whole.
    s.tweens.add({ targets: v, x: 900, y: 560, duration: 420, ease: 'Quad.easeOut' });
    // Every mirror pours a stripe of rainbow light at her; the edge sweeps right across the hall.
    RAINBOW.forEach((c, i) => {
      const g = this.glasses[i % this.glasses.length]!;
      const from = { x: g.x, y: MIRROR.y - MIRROR.glass };
      this.later(i * 90, () => {
        this.shine(g, c, 500);
        const beam = s.add.graphics().setDepth(DEPTH.fx - 3).setBlendMode(Phaser.BlendModes.ADD);
        beam.lineStyle(26, c, 0.35).lineBetween(from.x, from.y, v.cx, v.cy);
        beam.lineStyle(10, 0xffffff, 0.5).lineBetween(from.x, from.y, v.cx, v.cy);
        s.tweens.add({ targets: beam, alpha: 0, duration: 520, delay: 160, onComplete: () => beam.destroy() });
        burst(s, v.cx, v.cy, { count: 14, speed: 300, texture: TEX.star, colors: [c, 0xffffff] });
      });
    });
    // Back in the costume she came in: she is good again in that one.
    this.later(520, () => {
      if (!v.alive || this.at === 0) return;
      this.at = 0;
      this.worn.push(this.look.id);
      v.wear(this.look);
      v.squash(0.3);
      sfxPoof();
    });
    this.later(900, () => sfxBoom(1));
    await this.host.wait(1.3);
  }

  override reformed(good: Phaser.GameObjects.Image): void {
    // All her costumes in their new colors, one in each glass.
    this.glasses.forEach((g, i) => {
      this.show(g, this.order[i % this.order.length]!.goodArt, MIRROR.inside, 150 + i * 110);
      this.shine(g, RAINBOW[i * 2]!, 900);
    });
    sfxTwinkle();
    RAINBOW.forEach((c, i) => this.later(i * 70, () => good.active && shockwave(this.scene, good.x, good.y - 80, c, 110 + i * 34, 600)));
    floatText(this.scene, good.x, good.y - 260, '🌈', '#ffffff', 64);
  }

  override info(): Record<string, unknown> {
    const r = (n: number) => Math.round(n * 100) / 100;
    return { lead: r(this.lead), line: Math.round(this.line), look: this.look.id, worn: [...this.worn], moves: [...this.done], up: Math.round(this.host.villain.hop + this.host.villain.lift) };
  }
}
