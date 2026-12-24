/**
 * The car chase (item 208, EvilRilla's): a race with `scenery: 'city'`, staged by itself. Her side drives Dada
 * Jason's car through the city, to the left, with the hungry robot stomping after them on the right, so
 * everybody keeps their usual side. The street sweeps past the other way; the gap between them is the score.
 *
 * The car is two copies of one picture: the whole of it behind whoever sits in it, the doors and wheels over
 * their legs. Person-sized allies drive, with her hero standing in the back; the big ones and the flyers
 * (`rides`) come along beside it in the far lane, and she drives. Her stick sways the whole car.
 *
 * Beats: a super is a turbo; the combo a great honk; part 1's ultimate catches them and bites off the bumper
 * (a snack: nobody is hurt, and the car putters home); part 2's car wears a plaster there. Its counter is the
 * turbo, and the finish a traffic light: they zoom through on green, and it turns red on the robot, who stops.
 * Then the armour drops off him and her hero hops out to Bluerilla (`reformed`).
 */

import Phaser from 'phaser';

import { fightPropArt } from '../../../content/battle/fights';
import type { AbilitySpec } from '../../../content/battle/types';
import { sfxBoing, sfxFanfare, sfxPoof, sfxStomp, sfxTwinkle, sfxWhoosh } from '../../audio/sfx';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../../config';
import { burst, dustPuff, fitImage, floatText, fxQuality, shake, shockwave, speedLines } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { FLOOR_TOP, type Fighter } from '../Fighter';
import type { Box } from '../padPlace';
import { ARENA_LEFT } from '../movement';
import { SpotStage } from './spots';
import { ease, lerpPt, type Pt } from './stage';

/** The car's box on screen, the floor line under its wheels, and the depth its riders sit at. */
const CAR = { w: 460, h: 200, ground: 682, depth: 664 };
/** Where its tyres meet the road: the picture has a little air under them. */
const SHADE_Y = CAR.ground - 14;
/** Places on the car's picture, as shares of its width and height from its top left. */
const ON = {
  /** The line of the doors' tops: the front copy starts here. */
  door: 0.3,
  front: 0.41,
  back: 0.68,
  wheels: [
    { x: 0.176, y: 0.733 },
    { x: 0.795, y: 0.733 },
  ],
  hub: 0.05,
  bumper: { x: 0.94, y: 0.665 },
  bonnet: { x: 0.12, y: 0.32 },
};
/** The car's middle: far left with everybody in it, further in with somebody big beside it. */
const CAR_X = { full: 245, beside: 335 };
/** Somebody beside the car: their place in the far lane. */
const BESIDE: Pt = { x: 150, y: 540 };
/** How deep in the car a person's feet are, up from the floor line; a small one stands on the seat. */
const SEAT_LIFT = 70;
/** The arena's pavement, its back edge, the kerb and where the road starts, and its colours (public/art/arena_city_street.png). */
const PAVE = { top: 392, kerb: 426, road: 442, slab: 0xfff1dd, face: 0x8b82a3, line: 0x30303f, joint: 0xaf9191 };
/** The city sweeping past: pixels a second at speed 1. */
const SWEEP = { house: 300, street: 370, road: 640 };
const METER = { x: 640, y: 92, near: 46, far: 205 };
const LAMPS = { red: { y: 0.16, color: 0xff3b30 }, amber: { y: 0.373, color: 0xffb020 }, green: { y: 0.585, color: 0x35e06a } } as const;
const METAL = [0xd62828, 0xb8bcc8, 0x8a8fa0, 0xff5a3a];

/** One house, lamp post or tree going by, wrapping round. */
interface Passing {
  img: Phaser.GameObjects.Image;
  speed: number;
  span: number;
}

/** The grabbing arm: how far out it is (0 at his shoulder, 1 at the target), and what it is doing. */
interface Arm {
  hand: Phaser.GameObjects.Image;
  scale: number;
  out: number;
  /** Stage seconds the grab under way began, or -1. */
  at: number;
  next: number;
  /** A beat's own hold on it, in place of the grabs. */
  fixed: number | null;
}

export class ChaseStage extends SpotStage {
  protected override readonly heroSpots: readonly Pt[] = [];
  protected override get villainSpot(): Pt {
    return { x: 985 + this.lead * 75, y: 640 };
  }

  private back!: Phaser.GameObjects.Image;
  private front!: Phaser.GameObjects.Image;
  private plaster: Phaser.GameObjects.Image | null = null;
  private wheelG!: Phaser.GameObjects.Graphics;
  private shade!: Phaser.GameObjects.Ellipse;
  private roadG!: Phaser.GameObjects.Graphics;
  private armG!: Phaser.GameObjects.Graphics;
  private exhaust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private wind!: Phaser.GameObjects.Particles.ParticleEmitter;
  private passing: Passing[] = [];
  private arm!: Arm;
  private cone: Phaser.GameObjects.Image | null = null;
  /** The cone on its way to his mouth. */
  private snack: Phaser.GameObjects.Image | null = null;
  private nextCone = 3;
  private light: { img: Phaser.GameObjects.Image; g: Phaser.GameObjects.Graphics; lamp: keyof typeof LAMPS } | null = null;
  private icons!: { car: Phaser.GameObjects.Image; robot: Phaser.GameObjects.Image };

  /** The car's middle now, its bounce off the road, and a push along the road (a jolt, the bite's tug). */
  private carX = CAR_X.full;
  private hop = 0;
  private hopV = 0;
  private jolt = 0;
  /** Along the road since the start, px; and how fast, 1 = cruising. */
  private road = 0;
  private speed = 0;
  private turboUntil = 0;
  /** A beat's own speed, in place of cruising. */
  private pace: number | null = null;
  private stepped = 0;
  private bitten = false;
  private gone = false;
  /** Who is in their seat now; anybody else of the riders is on the way back to it. */
  private seated = new Set<Fighter>();
  /** Out of the car for good: her hero at the end. */
  private out = new Set<Fighter>();
  /** With no ally, the narrator who drops in for the combo: in the back of the car. */
  private guest: Fighter | null = null;

  /** Does `f` sit in the car? Anybody person-sized on their own two feet; the big ones, the riders and the flyers go beside it. */
  private rides(f: Fighter): boolean {
    const { init } = f;
    return this.host.heroes.includes(f) && init.style !== 'fly' && !init.mount && !init.rider && init.size <= 1.35;
  }

  private get beside(): boolean {
    return this.host.heroes.some((f) => !this.rides(f));
  }

  override setup(): void {
    const s = this.scene;
    this.carX = this.beside ? CAR_X.beside : CAR_X.full;
    // The city: houses along the back of the pavement, lamps and trees on its edge.
    const houses = ['city_flats', 'city_bakery', 'city_toyshop', 'city_flats', 'city_toyshop', 'city_bakery'];
    houses.forEach((id, i) => this.pass(id, i, houses.length, 285, PAVE.top + 12, id === 'city_flats' ? [200, 262] : [262, 236], SWEEP.house, DEPTH.floor + 2));
    const street = ['street_lamp', 'city_tree', 'street_lamp', 'city_tree'];
    street.forEach((id, i) => this.pass(id, i, street.length, 420, PAVE.kerb - 8, id === 'street_lamp' ? [80, 215] : [150, 175], SWEEP.street, DEPTH.floor + 4));
    this.roadG = s.add.graphics().setDepth(DEPTH.floor + 3);

    const key = fightPropArt('chase_car');
    this.back = fitImage(s.add.image(this.carX, CAR.ground, key).setOrigin(0.5, 1), CAR.w, CAR.h).setDepth(CAR.depth - 2);
    this.front = s.add.image(this.carX, CAR.ground, key).setOrigin(0.5, 1).setScale(this.back.scale).setDepth(CAR.depth + 2);
    this.cropFront();
    this.shade = s.add.ellipse(this.carX, SHADE_Y, CAR.w * 0.96, 30, 0x000000, 0.3).setDepth(CAR.depth - 2.2);
    this.wheelG = s.add.graphics().setDepth(CAR.depth + 2.1);
    if (this.host.part === 2) {
      this.plaster = fitImage(s.add.image(0, 0, fightPropArt('car_plaster')), 78, 34).setDepth(CAR.depth + 2.2);
    }
    this.exhaust = s.add
      .particles(0, 0, TEX.smoke, { speedX: { min: 160, max: 330 }, speedY: { min: -40, max: 10 }, scale: { start: 0.2, end: 0.75 }, alpha: { start: 0.55, end: 0 }, lifespan: 620, frequency: 70, tint: [0xffffff, 0xdfe4ea], emitting: false })
      .setDepth(CAR.depth - 3);
    this.wind = s.add
      .particles(-80, 0, TEX.streak, { y: { min: 140, max: GAME_HEIGHT - 20 }, speedX: { min: 900, max: 1500 }, scaleX: { min: 1.5, max: 4 }, scaleY: { min: 0.25, max: 0.5 }, alpha: { start: 0.35, end: 0 }, lifespan: 1400, frequency: 90, tint: 0xffffff, blendMode: Phaser.BlendModes.ADD, emitting: false })
      .setDepth(FLOOR_TOP - 4);

    this.armG = s.add.graphics().setDepth(CAR.depth + 3);
    const hand = fitImage(s.add.image(0, 0, fightPropArt('grab_hand')).setOrigin(0.5, 0.5), 128, 118).setDepth(CAR.depth + 3.1).setVisible(false);
    this.arm = { hand, scale: hand.scale, out: 0, at: -1, next: 1.6, fixed: null };

    const v = this.host.villain;
    this.icons = {
      car: fitImage(s.add.image(METER.x, METER.y, key), 74, 34).setDepth(DEPTH.hud + 2),
      robot: fitImage(s.add.image(METER.x, METER.y, v.init.card ?? v.init.art), 46, 46).setDepth(DEPTH.hud + 2),
    };
  }

  /** The front copy: only the doors and wheels, over the riders' legs. */
  private cropFront(): void {
    const { width, height } = this.front;
    this.front.setCrop(0, height * ON.door, width, height * (1 - ON.door));
  }

  private pass(id: string, i: number, n: number, gap: number, y: number, [w, h]: number[], speed: number, depth: number): void {
    const img = this.prop(id, i * gap - 200, y, w!, h!, depth);
    this.passing.push({ img, speed, span: Math.max(n * gap, GAME_WIDTH + 420) });
  }

  // -- the car ------------------------------------------------------------------------

  /** A place on the car's picture, on screen. */
  private at(p: Pt): Pt {
    return { x: this.back.x + (p.x - 0.5) * this.back.displayWidth, y: this.back.y - (1 - p.y) * this.back.displayHeight };
  }

  /** A rider's seat: an ally drives and she stands in the back; on her own, or with somebody beside the car, she drives. */
  private seat(f: Fighter): Pt {
    const drives = f !== this.guest && (f !== this.host.heroes[0] || this.host.heroes.filter((h) => this.rides(h)).length < 2);
    return { x: this.carX + this.jolt + ((drives ? ON.front : ON.back) - 0.5) * CAR.w, y: CAR.depth };
  }

  private seatLift(f: Fighter): number {
    // Sat down dizzy they are shorter: up a little, so their faces stay over the doors.
    return SEAT_LIFT + this.hop + Math.max(0, 150 - f.height) * 0.6 + (f.floored ? 26 : 0);
  }

  protected override spot(f: Fighter): Pt | null {
    if (f === this.host.villain) return super.spot(f);
    if (!this.host.heroes.includes(f)) return null;
    if (this.rides(f)) return this.seat(f);
    // Clear of where the battle stops a giant at the edge (`stepFighters`), with room to sway.
    return { x: Math.max(BESIDE.x, f.bodyHalf + 20, f.giant ? ARENA_LEFT + f.height * 0.45 + 10 : 0), y: BESIDE.y };
  }

  /** The combo leaves everybody where they are: the ally drives on or runs beside; a guest climbs in the back. */
  override pairSpot(_a: Fighter, b: Fighter): Pt {
    if (!this.host.heroes.includes(b)) this.guest = b;
    return this.spot(b) ?? this.seat(b);
  }

  override holds(f: Fighter): boolean {
    return f === this.guest || super.holds(f);
  }

  override steer(f: Fighter, dt: number): boolean {
    const h = this.host;
    if (this.out.has(f) || f === this.guest) return true;
    if (f === h.villain) return super.steer(f, dt);
    if (!h.heroes.includes(f)) return false;
    if (h.choosing) return f !== h.heroes[0];
    if (f.floored) return true;
    f.vx = 0;
    f.vy = 0;
    f.lean = 0;
    const to = this.spot(f)!;
    if (this.rides(f)) {
      const d = Math.hypot(f.x - to.x, f.y - to.y);
      if (h.phase !== 'intro') {
        if (this.seated.has(f) && d < 60) {
          f.x = to.x;
          f.y = to.y;
        } else {
          // Back from a pad, or from a leap at the robot: a run and a hop in.
          this.seated.delete(f);
          f.x += (to.x - f.x) * ease(7, dt);
          f.y += (to.y - f.y) * ease(7, dt);
          if (d < 14) this.seated.add(f);
        }
      } else if (d < 14) this.seated.add(f);
      // In over the door on the last stretch.
      const u = Phaser.Math.Clamp(1 - d / 150, 0, 1);
      f.lift = this.seatLift(f) * u + Math.sin(u * Math.PI) * 46;
      return true;
    }
    const wave = Math.sin(this.t * 2.2 + f.uid);
    if (f.init.style === 'fly') f.lift += ((f.growUntil > f.now ? 20 : 62) + wave * 12 - f.lift) * ease(4, dt);
    else if (f.init.mount) f.lift += (30 + wave * 8 - f.lift) * ease(4, dt);
    // Bounding along, as fast as the street goes by.
    else f.lift = Math.abs(Math.sin(this.t * 6)) * 24 * Math.min(1, this.speed);
    if (h.phase === 'intro') return true;
    f.x += (to.x + wave * 8 - f.x) * ease(3.5, dt);
    f.y += (to.y - f.y) * ease(3.5, dt);
    return true;
  }

  override update(dt: number): void {
    this.stepLead(dt);
    const h = this.host;
    const v = h.villain;
    const her = h.heroes[0];

    // How fast: parked while they climb in, cruising, turbo; a beat's own.
    const want = this.pace ?? (h.phase === 'intro' ? (her && this.seated.has(her) ? 0.6 : 0) : this.t < this.turboUntil ? 2.1 : 1);
    this.speed += (want - this.speed) * ease(this.pace === 0 ? 5 : 2.6, dt);
    this.road += SWEEP.road * this.speed * dt;
    for (const p of this.passing) {
      p.img.x += p.speed * this.speed * dt;
      if (p.img.x > GAME_WIDTH + 200) p.img.x -= p.span;
    }
    this.drawRoad();
    this.wind.emitting = this.speed > 0.5;
    this.wind.frequency = 90 / Math.max(0.3, this.speed * fxQuality.level);

    // The car: her stick sways it, a little ahead when they lead, bouncing with every stomp behind it.
    if (!this.gone) {
      const n = her ? this.nudge(her) : { x: 0, y: 0 };
      const base = (this.beside ? CAR_X.beside : CAR_X.full) + (this.lead < 0 ? -this.lead * 18 : 0);
      if (!h.choosing) this.carX += (base + n.x * 0.7 - this.carX) * ease(5, dt);
    }
    this.jolt *= Math.exp(-3.2 * dt);
    this.hopV -= 900 * dt;
    this.hop = Math.max(0, this.hop + this.hopV * dt);
    if (this.hop === 0) this.hopV = Math.max(0, this.hopV);
    const rumble = Math.sin(this.t * 38) * 1.4 * Math.min(1.5, this.speed);
    const a = h.choosing ? 0.45 : 1;
    for (const img of [this.back, this.front]) {
      img.setPosition(this.carX + this.jolt, CAR.ground - this.hop + rumble);
      img.alpha += (a - img.alpha) * this.fadeStep(dt);
    }
    this.shade.setPosition(this.back.x, SHADE_Y).setAlpha(this.back.alpha);
    this.drawWheels();
    this.plaster?.setPosition(this.at(ON.bumper).x - 6, this.at(ON.bumper).y).setAlpha(this.back.alpha);
    const pipe = this.at({ x: 0.93, y: 0.86 });
    this.exhaust.setPosition(pipe.x, pipe.y);
    this.exhaust.emitting = (this.speed > 0.3 || this.gone) && !h.choosing;

    // She is off to the pads: her seat is empty till she is back in it.
    if (h.choosing && her) this.seated.delete(her);
    for (const f of h.heroes) {
      if (this.out.has(f) || (h.choosing && f === her)) f.shadow.setVisible(true);
      if (!this.rides(f) || this.out.has(f) || (h.choosing && f === her)) continue;
      const to = this.seat(f);
      const held = f.floored || this.gone || this.seated.has(f);
      if (held) this.sit(f, to);
      // Off the seat (the hop in) they are drawn over the car, not cut by its doors.
      const off = !held && (Math.abs(f.x - to.x) > 26 || Math.abs(f.y - to.y) > 26);
      f.depthOver = off ? Math.max(f.y, CAR.depth + 3) : null;
      // In the car the shadow on the road is the car's.
      f.shadow.setVisible(off);
    }

    this.stepGuest();
    this.stomp();
    this.stepArm(dt);
    this.stepCone(dt);
    this.drawLight(dt);
    this.armG.setAlpha(this.front.alpha);
    for (const i of [this.icons.car, this.icons.robot]) i.setVisible(!h.choosing && v.active);
  }

  /**
   * In the car `f` goes where it goes, whatever they are doing: casting, dizzy or floored, `steer` is not asked.
   * After their own movement, so what is already drawn this frame moves too. A stomp's leap goes up from the seat,
   * never down through it.
   */
  private sit(f: Fighter, to: Pt): void {
    const lift = f.floored || this.gone ? this.seatLift(f) : Math.max(f.lift, this.seatLift(f));
    f.body.y -= lift - f.lift;
    f.lift = lift;
    f.x = to.x;
    f.y = to.y;
    f.root.setPosition(to.x, to.y).setDepth(to.y);
  }

  /** The guest hops up into the back seat as they come to it, and down again as they go. */
  private stepGuest(): void {
    const g = this.guest;
    if (!g?.active) return;
    const d = Math.abs(g.x - this.seat(g).x);
    const u = Phaser.Math.Clamp(1 - d / 150, 0, 1);
    const lift = this.seatLift(g) * u + Math.sin(u * Math.PI) * 46;
    g.body.y -= lift - g.lift;
    g.lift = lift;
    g.depthOver = d > 26 ? CAR.depth + 3 : CAR.depth;
    g.shadow.setVisible(d > 26);
  }

  /** The pavement's joints and the road's dashes, going by. */
  private drawRoad(): void {
    const g = this.roadG.clear();
    // The painted pavement stands still, so it is laid again here with joints that move.
    g.fillStyle(PAVE.slab, 1).fillRect(0, PAVE.top, GAME_WIDTH, PAVE.kerb - PAVE.top);
    g.fillStyle(PAVE.face, 1).fillRect(0, PAVE.kerb, GAME_WIDTH, PAVE.road - PAVE.kerb);
    g.lineStyle(3, PAVE.line, 1).lineBetween(0, PAVE.top, GAME_WIDTH, PAVE.top).lineBetween(0, PAVE.kerb, GAME_WIDTH, PAVE.kerb).lineBetween(0, PAVE.road, GAME_WIDTH, PAVE.road);
    const shift = ((this.road * SWEEP.street) / SWEEP.road) % 160;
    g.lineStyle(3, PAVE.joint, 1);
    for (let x = shift - 160; x < GAME_WIDTH + 160; x += 160) g.lineBetween(x + 14, PAVE.top + 2, x, PAVE.kerb).lineBetween(x, PAVE.kerb, x, PAVE.road);
    g.fillStyle(0xffffff, 0.85);
    for (let x = (this.road % 220) - 220; x < GAME_WIDTH; x += 220) g.fillRoundedRect(x, 566, 120, 12, 5);
  }

  /** The hubcaps' spokes, turning with the road. */
  private drawWheels(): void {
    const g = this.wheelG.clear().setAlpha(this.front.alpha);
    const r = ON.hub * this.back.displayWidth;
    for (const w of ON.wheels) {
      const c = this.at(w);
      const turn = -this.road / 34;
      g.lineStyle(3, 0x4a4f5c, 0.9);
      for (let i = 0; i < 5; i++) {
        const b = turn + (i / 5) * Math.PI * 2;
        g.lineBetween(c.x + Math.cos(b) * r * 0.35, c.y + Math.sin(b) * r * 0.35, c.x + Math.cos(b) * r, c.y + Math.sin(b) * r);
      }
    }
  }

  // -- the robot ----------------------------------------------------------------------

  /** Stomp, stomp: a hop on the spot as the street goes by, dust at each landing, and the car bounces. */
  private stomp(): void {
    const h = this.host;
    const v = h.villain;
    const running = v.active && !h.choosing && this.speed > 0.35 && (h.phase === 'fight' || h.phase === 'combo' || h.phase === 'intro' || h.phase === 'finish') && v.canAct(v.now);
    const beat = this.t * 2.1;
    v.hop = running ? Math.abs(Math.sin(beat * Math.PI)) * 26 : 0;
    const n = Math.floor(beat);
    if (!running || n === this.stepped) return;
    this.stepped = n;
    v.squash(0.08);
    dustPuff(this.scene, v.x, v.y, 80, [0xd8d8dc, 0xa8a8b0], 6);
    if (this.hop === 0) this.hopV = 95;
  }

  private get shoulder(): Pt {
    const v = this.host.villain;
    return { x: v.x - v.height * v.scaleMul * 0.2, y: v.cy - v.hop - v.height * v.scaleMul * 0.04 };
  }

  /** Every few seconds the arm springs out at the bumper and snaps shut just short of it, further short the more they lead. */
  private stepArm(dt: number): void {
    const h = this.host;
    const v = h.villain;
    const arm = this.arm;
    const live = v.active && !v.status && (h.phase === 'fight' || h.phase === 'combo') && !h.choosing;
    // A grab the choice caught is called off: its snap would come in the middle of her reading.
    if (h.choosing && arm.fixed === null) {
      arm.at = -1;
      arm.out = 0;
      arm.next = Math.max(arm.next, this.t + 1.2);
    }
    if (arm.fixed !== null) arm.out += (arm.fixed - arm.out) * ease(9, dt);
    else if (arm.at >= 0) {
      const u = (this.t - arm.at) / 0.95;
      arm.out = u < 1 ? Math.sin(Math.min(1, u) * Math.PI) : 0;
      if (u >= 0.5 && arm.next <= this.t) {
        // Snap! Just short.
        arm.next = this.t + 2.4 + Math.random() * 1.6;
        this.scene.tweens.add({ targets: arm.hand, scaleX: arm.scale * 0.72, scaleY: arm.scale * 1.12, duration: 80, yoyo: true });
        burst(this.scene, arm.hand.x - 40, arm.hand.y, { count: 8, speed: 170, texture: TEX.star, scale: 0.6, colors: [0xffffff, 0xffd23f] });
        this.hopV = 150;
        this.jolt = -26;
      }
      if (u >= 1) arm.at = -1;
    } else if (live && this.t >= arm.next) arm.at = this.t;
    if (!live && arm.fixed === null) arm.out += (0 - arm.out) * ease(12, dt);
    this.drawArm();
  }

  /** What the hand is after: the bumper. */
  private get reach(): Pt {
    const b = this.at(ON.bumper);
    return this.arm.fixed === null ? { x: b.x + 88 + Math.max(0, this.lead) * 60, y: b.y - 26 } : { x: b.x + 42, y: b.y };
  }

  private drawArm(): void {
    const g = this.armG.clear();
    const { hand, out } = this.arm;
    // Folded away while she picks: it would lie across the rings.
    const show = out > 0.04 && this.host.villain.active && !this.host.choosing;
    hand.setVisible(show).setAlpha(this.front.alpha);
    if (!show) return;
    const from = this.shoulder;
    const to = lerpPt(from, this.reach, out);
    hand.setPosition(to.x, to.y);
    // A springy arm: a zigzag from his shoulder to the cuff.
    const end = { x: to.x + 52, y: to.y };
    const n = 11;
    const len = Math.max(1, Math.hypot(end.x - from.x, end.y - from.y));
    const nx = -(end.y - from.y) / len;
    const ny = (end.x - from.x) / len;
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const p = lerpPt(from, end, i / n);
      const k = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * 17;
      return new Phaser.Math.Vector2(p.x + nx * k, p.y + ny * k);
    });
    g.lineStyle(17, 0x1a1a22, 1).strokePoints(pts);
    g.lineStyle(9, 0xc4c8d4, 1).strokePoints(pts);
  }

  private get mouth(): Pt {
    const v = this.host.villain;
    return { x: v.x, y: v.top - v.hop + v.height * v.scaleMul * 0.27 };
  }

  /** `obj` pops into his mouth: a chew, sparks and crumbs. */
  private eat(colors: number[]): void {
    const v = this.host.villain;
    if (!v.active) return;
    const m = this.mouth;
    v.squash(0.16);
    // No words or crumbs over the pads (hunt 12).
    if (this.host.choosing) return;
    this.later(170, () => v.active && v.squash(0.12));
    burst(this.scene, m.x, m.y, { count: 16, speed: 230, gravity: 600, blend: false, texture: TEX.square, scale: 0.6, colors });
    floatText(this.scene, m.x, v.top - 34, 'TASTY!', '#ffd23f', 46);
  }

  /** A traffic cone goes by now and then, and he snacks on it. */
  private stepCone(dt: number): void {
    const h = this.host;
    if (this.snack?.active) this.snack.setAlpha(h.choosing ? 0.25 : 1);
    if (!this.cone) {
      if (h.phase !== 'fight' || h.choosing || this.t < this.nextCone) return;
      this.nextCone = this.t + 9 + Math.random() * 4;
      this.cone = this.prop('traffic_cone', -60, 712, 62, 72, 712);
    }
    const c = this.cone;
    c.x += SWEEP.road * this.speed * dt;
    c.alpha += ((h.choosing ? 0.25 : 1) - c.alpha) * this.fadeStep(dt);
    const v = h.villain;
    if (c.x > GAME_WIDTH + 60) {
      c.destroy();
      this.cone = null;
    } else if (c.x > v.x - 130 && c.x < v.x && v.active && !v.status && h.phase === 'fight' && !h.choosing) {
      this.cone = null;
      this.snack = c;
      this.lob(c, { x: c.x, y: c.y - 30 }, () => this.mouth, 90, 360, () => this.eat([0xff7a1a, 0xffffff]));
    }
  }

  // -- the traffic light ----------------------------------------------------------------

  private drawLight(dt: number): void {
    const l = this.light;
    if (!l) return;
    l.img.alpha += ((this.host.choosing ? 0.5 : 1) - l.img.alpha) * this.fadeStep(dt);
    const { x, y, displayHeight: hgt } = l.img;
    const g = l.g.clear().setAlpha(l.img.alpha);
    const { y: ly, color } = LAMPS[l.lamp];
    const cy = y - hgt * (1 - ly);
    const r = hgt * 0.082;
    g.fillStyle(color, 0.22).fillCircle(x, cy, r * 2.1);
    g.fillStyle(color, 0.3).fillCircle(x, cy, r * 1.5);
    g.fillStyle(color, 1).fillCircle(x, cy, r);
    g.fillStyle(0xffffff, 0.55).fillEllipse(x - r * 0.3, cy - r * 0.35, r * 0.7, r * 0.5);
  }

  // -- the beats ------------------------------------------------------------------------

  private turbo(secs: number, colors: number[]): void {
    this.turboUntil = this.t + secs;
    this.jolt = -30;
    this.hopV = 210;
    const p = this.at({ x: 0.97, y: 0.7 });
    const fx = this.scene.add
      .particles(p.x, p.y, TEX.star, { speedX: { min: 260, max: 620 }, speedY: { min: -70, max: 60 }, scale: { start: 1.3, end: 0 }, lifespan: 480, frequency: Math.round(14 / fxQuality.level), quantity: 2, tint: colors, blendMode: Phaser.BlendModes.ADD })
      .setDepth(CAR.depth - 2.5);
    this.host.after(secs * 1000, () => fx.stop());
    this.host.after(secs * 1000 + 600, () => fx.destroy());
    shockwave(this.scene, p.x, p.y, colors[0]!, 170);
    sfxWhoosh();
  }

  /** Over the car, on screen, for a shout. */
  private shout(text: string, color: string, size: number): void {
    floatText(this.scene, Math.max(230, this.carX + 40), 380, text, color, size);
  }

  override superMove(_f: Fighter, ab: AbilitySpec, _word: string): void {
    this.kick = Math.min(0.8, this.kick + 0.4);
    this.turbo(1.6, [ab.color, 0xffd23f, 0xffffff]);
    this.shout('VROOM!', '#ffd23f', 58);
  }

  override combo(_a: Fighter, _b: Fighter): void {
    this.kick = Math.min(0.8, this.kick + 0.3);
    this.turbo(1.9, [0xffd23f, 0xff5ab4, 0x7ad9ff]);
    this.shout('BEEP BEEP!', '#ffffff', 56);
    // Honks: rings from the bonnet, the car hopping with each.
    for (let i = 0; i < 3; i++) {
      this.later(i * 260, () => {
        const p = this.at(ON.bonnet);
        shockwave(this.scene, p.x, p.y, 0xffd23f, 120 + i * 30);
        this.hopV = 170;
        sfxBoing();
      });
    }
  }

  override async ultimate1(v: Fighter, ult: AbilitySpec): Promise<void> {
    const h = this.host;
    // Caught: the arm springs out and has the bumper.
    this.lock = -1;
    this.leadRate = 5;
    this.arm.at = -1;
    this.arm.fixed = 1;
    this.pace = 1.6;
    sfxWhoosh();
    await h.wait(0.5);
    this.pace = 0;
    this.jolt = 34;
    this.hopV = 200;
    shake(this.scene, 4, 260);
    burst(this.scene, this.arm.hand.x, this.arm.hand.y, { count: 20, speed: 260, texture: TEX.star, colors: [ult.color, 0xffd23f, 0xffffff] });
    await h.wait(0.35);
    // Off it comes.
    this.bite();
    floatText(this.scene, this.at(ON.bumper).x + 20, 470, 'CLONK!', '#ffffff', 74);
    sfxBoing();
    this.jolt = -40;
    this.hopV = 260;
    this.arm.fixed = 0;
    for (const f of h.team()) f.squash(0.25);
    await h.wait(0.5);
    if (v.active) this.eat([0xc8ccd6, 0xffffff, 0xffd23f]);
    await h.wait(0.85);
  }

  /** The bumper is his: a bite out of the car's back end, and the piece on its way to his mouth. */
  private bite(): void {
    if (this.bitten) return;
    this.bitten = true;
    const s = this.scene;
    const whole = fightPropArt('chase_car');
    const key = this.bittenArt(whole);
    this.back.setTexture(key);
    this.front.setTexture(key);
    this.cropFront();
    // The snack: the bumper's own corner of the picture.
    const snack = s.add.image(0, 0, whole).setScale(this.back.scale).setDepth(CAR.depth + 3.2);
    const { width: w, height: hgt } = snack;
    const box = { x: w * 0.87, y: hgt * 0.55, w: w * 0.13, h: hgt * 0.23 };
    snack.setCrop(box.x, box.y, box.w, box.h).setOrigin((box.x + box.w / 2) / w, (box.y + box.h / 2) / hgt);
    this.lob(snack, this.at(ON.bumper), () => this.mouth, 120, 460, () => {});
    // Puffs from the bonnet: it has had enough for one day.
    for (let i = 0; i < 9; i++) {
      this.later(150 + i * 260, () => {
        if (this.gone) return;
        const p = this.at(ON.bonnet);
        burst(s, p.x, p.y, { count: 5, speed: 70, texture: TEX.smoke, gravity: -160, blend: false, scale: 0.8, life: 900, colors: [0xffffff, 0xd4d8de] });
      });
    }
  }

  /** The car with a comic bite out of its back end, cut from whichever picture of it is in use. */
  private bittenArt(whole: string): string {
    const key = `${whole}_bitten`;
    const tm = this.scene.textures;
    if (tm.exists(key)) return key;
    const src = tm.get(whole).getSourceImage() as HTMLImageElement;
    const canvas = tm.createCanvas(key, src.width, src.height);
    if (!canvas) return whole;
    const ctx = canvas.getContext();
    ctx.drawImage(src, 0, 0);
    const bites = [
      { x: 1.0, y: 0.52, r: 0.04 },
      { x: 0.975, y: 0.64, r: 0.042 },
      { x: 0.985, y: 0.77, r: 0.045 },
    ];
    const cut = (grow: number) => {
      for (const b of bites) {
        ctx.beginPath();
        ctx.arc(b.x * src.width, b.y * src.height, b.r * src.width + grow, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    // A bright bare-metal edge along the bite (ink is lost on the black paint), then the bite itself.
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = '#e8eef5';
    cut(src.width * 0.009);
    ctx.globalCompositeOperation = 'destination-out';
    cut(0);
    ctx.globalCompositeOperation = 'source-over';
    canvas.refresh();
    return key;
  }

  override async counter2(): Promise<void> {
    this.lock = 0.75;
    this.leadRate = 4;
    this.turbo(1.8, [0x7ad9ff, 0xffd23f, 0xffffff]);
    speedLines(this.scene, this.carX, CAR.depth - 80, 0x7ad9ff, 600);
    this.shout('TURBO!', '#7ad9ff', 62);
    await this.host.wait(1.2);
  }

  /** The traffic light comes into sight ahead of them as the narrator sees it: green. */
  override finishLine(): void {
    if (this.light || !this.scene.sys.isActive()) return;
    const img = this.prop('traffic_light', -110, PAVE.road - 6, 130, 300, DEPTH.floor + 5);
    this.light = { img, g: this.scene.add.graphics().setDepth(DEPTH.floor + 5.1), lamp: 'green' };
    this.scene.tweens.add({ targets: img, x: 76, duration: 900, ease: 'Quad.easeOut' });
  }

  override async finish(v: Fighter): Promise<void> {
    const h = this.host;
    this.finishLine();
    const l = this.light!;
    this.lock = 1;
    this.leadRate = 5;
    this.arm.at = -1;
    this.arm.next = Infinity;
    this.pace = 2.6;
    this.turbo(0.8, [0xffd23f, 0xff5ab4, 0x7ad9ff, 0x5ee35e]);
    this.shout('GO GO GO!', '#ffd23f', 58);
    // Under it on green: it goes by over their heads, and stops between them and him.
    this.scene.tweens.killTweensOf(l.img);
    this.scene.tweens.add({ targets: l.img, x: 700, duration: 620, ease: 'Quad.easeInOut' });
    await h.wait(0.5);
    l.lamp = 'amber';
    sfxTwinkle();
    await h.wait(0.22);
    // Red: even a hungry robot stops at a red light.
    l.lamp = 'red';
    this.pace = 0;
    if (v.active) {
      floatText(this.scene, v.x, Math.max(230, v.top - 20), 'SCREECH!', '#ffffff', 64);
      dustPuff(this.scene, v.x - 40, v.y, 150, [0xffffff, 0xc8c8d0], 18);
      v.squash(0.3);
      sfxStomp();
    }
    sfxFanfare();
    burst(this.scene, this.carX, CAR.depth - 110, { count: 60, speed: 460, texture: TEX.star, colors: [0xffd23f, 0xff5ab4, 0x7ad9ff, 0xffffff] });
    await h.wait(0.75);
  }

  /** Turned good: the armour clatters off him, hearts go up, and her hero hops out of the car to her own gorilla. */
  override reformed(good: Phaser.GameObjects.Image): void {
    const s = this.scene;
    this.pace = 0;
    // As big as he will stand: he is only just popping up.
    const { displayWidth: wide, displayHeight: tall } = good;
    for (let i = 0; i < 9; i++) {
      const w = 30 + Math.random() * 34;
      const plate = s.add.graphics().setDepth(good.depth + 2).setPosition(good.x + (Math.random() - 0.5) * 90, good.y - tall * (0.25 + Math.random() * 0.6));
      plate.fillStyle(0x14141c, 1).fillRoundedRect(-w / 2 - 3, -17, w + 6, 34, 8);
      plate.fillStyle(METAL[i % METAL.length]!, 1).fillRoundedRect(-w / 2, -14, w, 28, 6);
      plate.fillStyle(0xffffff, 0.8).fillCircle(-w / 2 + 7, -7, 2.5).fillCircle(w / 2 - 7, -7, 2.5);
      const dx = (i % 2 ? 1 : -1) * (90 + Math.random() * 130);
      const x0 = plate.x;
      const y0 = plate.y;
      const land = good.y + 6 + Math.random() * 26;
      s.tweens.add({ targets: plate, x: x0 + dx, angle: dx, duration: 720 });
      s.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 720,
        onUpdate: (tw) => {
          const u = tw.getValue() ?? 0;
          if (plate.active) plate.y = y0 + (land - y0) * u * u - Math.sin(u * Math.PI) * 60;
        },
        onComplete: () => plate.active && s.tweens.add({ targets: plate, alpha: 0, duration: 500, delay: 900, onComplete: () => plate.destroy() }),
      });
    }
    sfxPoof();
    this.later(420, () => sfxBoing());
    const hearts = (n: number) => burst(s, good.x, good.y - tall * 0.7, { count: n, speed: 230, texture: TEX.heart, gravity: -120, blend: false, life: 1300, colors: [0xff7eb6, 0xff5a7a, 0xffd23f] });
    this.later(300, () => hearts(26));
    const her = this.host.heroes[0];
    if (!her?.active) return;
    // Out of the car and over to him.
    this.out.add(her);
    her.depthOver = good.depth + 1;
    const from = { x: her.x, y: her.y, lift: her.lift };
    const to = { x: good.x - wide * 0.5 - her.bodyHalf * 0.55, y: good.y + 14 };
    s.tweens.addCounter({
      from: 0,
      to: 1,
      delay: 250,
      duration: 850,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const u = tw.getValue() ?? 0;
        her.x = from.x + (to.x - from.x) * u;
        her.y = from.y + (to.y - from.y) * u;
        her.lift = from.lift * (1 - u) + Math.abs(Math.sin(u * Math.PI * 2)) * 80;
      },
      onComplete: () => {
        if (!good.active) return;
        her.lift = 0;
        her.squash(0.2);
        const { scaleX, scaleY } = good;
        s.tweens.add({ targets: good, scaleX: scaleX * 1.08, scaleY: scaleY * 0.93, duration: 150, yoyo: true, repeat: 1, onComplete: () => good.setScale(scaleX, scaleY) });
        hearts(34);
      },
    });
  }

  override retreat(): void {
    // Bumper or no bumper, it still goes: off home to the left with everybody in it.
    this.gone = true;
    this.arm.fixed = 0;
    this.hopV = 220;
    this.scene.tweens.addCounter({ from: this.carX, to: -340, duration: 1000, delay: 180, ease: 'Quad.easeIn', onUpdate: (tw) => (this.carX = tw.getValue() ?? this.carX) });
  }

  // -- the meter ------------------------------------------------------------------------

  /** The gap: the car and the robot's face, as far apart as they are, the road between them green to red. */
  override drawHud(g: Phaser.GameObjects.Graphics): boolean {
    // "PICK A MOVE!" has this band during a choice; and with the robot beaten there is no gap to show.
    if (this.host.choosing || !this.host.villain.active) return true;
    const { x, y, near, far } = METER;
    const u = (this.lead + 1) / 2;
    const half = near + (far - near) * u;
    const { car, robot } = this.icons;
    car.setPosition(x - half, y);
    robot.setPosition(x + half, y);
    g.fillStyle(0x000000, 0.5).fillRoundedRect(x - far - 50, y - 30, far * 2 + 90, 60, 16);
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0xff4a3a), Phaser.Display.Color.ValueToColor(0x44d95a), 100, u * 100);
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
    for (let dx = x - half + 46; dx < x + half - 30; dx += 22) g.fillRoundedRect(dx, y - 4, 13, 8, 3);
    g.fillStyle(0x000000, 0.6).fillCircle(robot.x, robot.y, 27);
    g.lineStyle(3, 0xe8483f, 1).strokeCircle(robot.x, robot.y, 27);
    return true;
  }

  /** The rings keep off the parked car where they can: she starts beside it. */
  choiceKeepOff(): Box[] {
    return [[this.carX - CAR.w / 2, CAR.ground - CAR.h * (1 - ON.door), this.carX + CAR.w / 2, CAR.ground]];
  }

  override info(): Record<string, unknown> {
    const v = this.host.villain;
    return {
      lead: Math.round(this.lead * 100) / 100,
      speed: Math.round(this.speed * 100) / 100,
      gap: Math.round(v.x - v.bodyHalf - (this.carX + CAR.w / 2)),
      car: Math.round(this.carX),
      riders: this.host.heroes.filter((f) => this.rides(f)).map((f) => f.init.id),
      seated: [...this.seated].map((f) => f.init.id),
      bitten: this.bitten,
      light: this.light?.lamp ?? null,
      out: [...this.out].map((f) => f.init.id),
    };
  }
}
