/**
 * What a magic bedroom's showpiece is made of (item 215): the room it may
 * touch (`ShowRoom`), everything in it that can jump (`Actor`: toys, people,
 * the bed), a friend who follows her about (`Follower`), and the base class
 * every showpiece extends (`Showpiece`, one file per kind beside this one).
 *
 * The bedroom drives it all: `press` for a green at one of the showpiece's own
 * spots, `update` every frame. The news goes on being told meanwhile, so a
 * show never stops the scene's clock, never locks green, keeps off the way out
 * and the grown-ups (`clearOf`), and draws under the dialogue box.
 */

import Phaser from 'phaser';

import type { BedroomAt } from '../../../content/house/bedroomAt';
import type { BedroomSpec, BedroomShow } from '../../../content/house/bedrooms';
import { DEPTH } from '../../config';
import { burst, fitImage, squash } from '../../fx/juice';
import type { Controls } from '../../input/Controls';
import type { Player } from '../Player';
import type { Spot } from '../RoomScene';

export type Point = { x: number; y: number };

/** `t` from 0 to 1 over `ms`. */
export function run(scene: Phaser.Scene, ms: number, step: (t: number) => void, end?: () => void, ease = 'Linear', delay = 0): Phaser.Tweens.Tween {
  return scene.tweens.addCounter({ from: 0, to: 1, duration: ms, delay, ease, onUpdate: (tw) => step(tw.getValue() ?? 0), onComplete: () => end?.() });
}

/** 0 to 1, slow at both ends. */
export const smooth = (k: number): number => k * k * (3 - 2 * k);
export const lerp = Phaser.Math.Linear;
export const rnd = Phaser.Math.FloatBetween;
/** Move `v` toward `to`, at most `by`. */
export const toward = (v: number, to: number, by: number): number => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

/**
 * Something in the room that can leave the floor: a toy, a grown-up, the bed.
 * `home` is where its feet are and what moves when it walks; `rise` lifts it.
 * Its idle bob is worked out here, not tweened, so a show can lift it, hold it
 * mid-air or run it backwards (`rate`) and it always comes back to its place.
 */
export class Actor {
  rise = 0;
  /** How fast its own time runs: 1 as ever, 0 stopped, below 0 backwards. */
  rate = 1;
  private t = Math.random() * 1000;

  constructor(
    readonly scene: Phaser.Scene,
    readonly obj: Phaser.GameObjects.Container | Phaser.GameObjects.Image,
    readonly home: Point,
    /** Its height from the floor, for what lands or sits on it. */
    readonly tall: number,
    /** Its idle bob: how high, and how long up. 0 for a toy. */
    private bob = { high: 0, ms: 800 },
    /** Whether its draw order follows its feet. */
    private readonly sorts = true,
  ) {}

  setBob(high: number, ms: number): void {
    this.bob = { high, ms };
  }

  update(dt: number): void {
    if (!this.obj.active) return;
    this.t += dt * 1000 * this.rate;
    const { high, ms } = this.bob;
    const bob = high ? high * (0.5 - 0.5 * Math.cos((this.t / ms) * Math.PI)) : 0;
    this.obj.setPosition(this.home.x, this.home.y - this.rise - bob);
    if (this.sorts) this.obj.setDepth(this.home.y);
  }

  /** Up and down again. */
  jump(high: number, ms: number, delay = 0): void {
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({ targets: this, rise: { from: this.rise, to: high }, duration: ms, delay, yoyo: false, ease: 'Quad.easeOut', onComplete: () => this.scene.tweens.add({ targets: this, rise: 0, duration: ms, ease: 'Quad.easeIn' }) });
  }

  /** Walk somewhere: its bob goes on, its feet move. */
  walk(to: Point, ms: number): Promise<void> {
    this.scene.tweens.killTweensOf(this.home);
    return new Promise((resolve) => this.scene.tweens.add({ targets: this.home, x: to.x, y: to.y, duration: ms, ease: 'Sine.easeInOut', onComplete: () => resolve() }));
  }

  /** Down on the floor again at once, its own time running as ever. */
  settle(): void {
    this.scene.tweens.killTweensOf(this);
    this.rise = 0;
    this.rate = 1;
  }
}

/** The room as a showpiece sees it. */
export interface ShowRoom {
  scene: Phaser.Scene;
  spec: BedroomSpec;
  show: BedroomShow;
  /** Where things are in this look's pictures. */
  at: BedroomAt;
  hero: Player;
  controls: Controls;
  floor: Phaser.Geom.Rectangle;
  /** The toys (their pictures can be changed for a while: `Toy.dress`). */
  toys: Toy[];
  /** Everybody else in the room now: the grown-ups and the helper. */
  people: () => Actor[];
  /** All that can jump: the toys, the people, the bed. */
  crowd: () => Actor[];
  /** A place she can press green at, standing against the back wall. */
  spot: (id: string, x: number, y: number, children: Phaser.GameObjects.GameObject[]) => Spot;
  /** One picture of the room's set, fitted to its box, standing on (x, y). */
  piece: (name: string, x?: number, y?: number) => Phaser.GameObjects.Image;
  /** Off the way out and off whoever is talking: a friend of hers may stand here. */
  clearOf: (x: number, y: number) => boolean;
}

/** A toy: its spot in the room, its picture, and the picture it wears for now. */
export class Toy extends Actor {
  busy = false;
  private readonly own: { key: string; scale: number };
  private worn: { key: string; scale: number } | null = null;

  constructor(
    scene: Phaser.Scene,
    readonly spot: Spot,
    readonly img: Phaser.GameObjects.Image,
    readonly spec: BedroomSpec['objects'][number],
  ) {
    super(scene, spot.obj, { x: spot.x, y: spot.y }, spec.h);
    this.own = { key: img.texture.key, scale: img.scale };
  }

  /** What it has on (snow, a hat), drawn for the picture at rest on (0, 0): goes wherever the picture goes. */
  private readonly has = new Set<Phaser.GameObjects.Container | Phaser.GameObjects.Graphics>();

  putOn(thing: Phaser.GameObjects.Container | Phaser.GameObjects.Graphics): void {
    this.spot.obj.add(thing);
    this.has.add(thing);
    thing.once(Phaser.GameObjects.Events.DESTROY, () => this.has.delete(thing));
  }

  /** The picture's size at rest, whatever it is doing now. */
  get box(): { w: number; h: number } {
    return { w: this.img.width * this.scale, h: this.img.height * this.scale };
  }

  override update(dt: number): void {
    super.update(dt);
    for (const o of this.has) o.setPosition(this.img.x, this.img.y).setRotation(this.img.rotation).setScale(this.img.scaleX / this.scale, this.img.scaleY / this.scale);
  }

  /** Its picture's size now, at rest. */
  get scale(): number {
    return (this.worn ?? this.own).scale;
  }

  get dressed(): boolean {
    return this.worn !== null;
  }

  /** Look like something else (a frog), about as tall as it was, until `undress`. */
  dress(key: string, tall = Math.max(76, this.spec.h * 0.9)): void {
    this.img.setTexture(key);
    fitImage(this.img, tall * 1.2, tall);
    this.worn = { key, scale: this.img.scale };
    this.rest();
  }

  undress(): void {
    if (!this.worn) return;
    this.worn = null;
    this.img.setTexture(this.own.key);
    this.rest();
  }

  /** Standing still as it should, whatever it was doing. */
  rest(): void {
    this.scene.tweens.killTweensOf(this.img);
    this.img.setPosition(0, 0).setAngle(0).setAlpha(1).setScale(this.scale).clearTint();
  }
}

/** Somebody small who follows her round the room, never onto the way out or the grown-ups. */
export class Follower {
  readonly obj: Phaser.GameObjects.Container;
  rise = 0;
  /** Set while a show moves it itself. */
  held = false;
  private walk = 0;
  /** Its picture's own size. */
  readonly scale: number;
  face = 1;

  constructor(
    private readonly r: ShowRoom,
    readonly img: Phaser.GameObjects.Image,
    public x: number,
    public y: number,
    /** How close it comes to her. */
    private readonly near = 105,
    readonly fast = 250,
  ) {
    this.scale = img.scale;
    const shadow = r.scene.add.ellipse(0, 0, img.displayWidth * 0.7, 18, 0x000000, 0.25);
    this.obj = r.scene.add.container(x, y, [shadow, img]);
  }

  get tall(): number {
    return this.img.displayHeight;
  }

  update(dt: number): void {
    const { hero, floor } = this.r;
    let up = 0;
    if (!this.held) {
      const d = Phaser.Math.Distance.Between(this.x, this.y, hero.x, hero.y);
      let moving = false;
      if (d > this.near) {
        const by = Math.min(this.fast, (d - this.near) * 3 + 40) * dt;
        const nx = Phaser.Math.Clamp(this.x + ((hero.x - this.x) / d) * by, floor.left, floor.right);
        const ny = Phaser.Math.Clamp(this.y + ((hero.y - this.y) / d) * by, floor.top + 40, floor.bottom);
        // Round the grown-ups and the door: along whichever way is free, else it waits here for her.
        const go = [{ x: nx, y: ny }, { x: this.x, y: Math.min(floor.bottom, this.y + by) }, { x: nx, y: this.y }].find((p) => this.r.clearOf(p.x, p.y));
        if (go) {
          moving = Math.hypot(go.x - this.x, go.y - this.y) > 0.2;
          this.x = go.x;
          this.y = go.y;
        }
      }
      if (Math.abs(hero.x - this.x) > 12) this.face = hero.x > this.x ? 1 : -1;
      this.walk += dt * (moving ? 10 : 2.4);
      const step = Math.abs(Math.sin(this.walk));
      up = step * (moving ? 12 : 3);
      const flat = moving ? (1 - step) * 0.09 : (1 - step) * 0.03;
      this.img.setScale(this.scale * this.face * (1 + flat), this.scale * (1 - flat));
    }
    this.obj.setPosition(this.x, this.y).setDepth(this.y);
    // Lifted off the floor its shadow stays down.
    this.img.y = -up - this.rise;
  }

  hop(high = 50, ms = 170): void {
    this.r.scene.tweens.killTweensOf(this);
    this.r.scene.tweens.add({ targets: this, rise: high, duration: ms, yoyo: true, ease: 'Quad.easeOut', onComplete: () => (this.rise = 0) });
  }
}

export abstract class Showpiece {
  /** Something is under way: no green dot on it, and green there is her jump. */
  busy = false;
  /** She is on it: it moves her, and green is its own. */
  riding = false;
  /** Greens taken so far. */
  turn = 0;
  followers: Follower[] = [];

  constructor(protected readonly r: ShowRoom) {}

  protected get scene(): Phaser.Scene {
    return this.r.scene;
  }

  /** Put it in the room, with its spots. */
  abstract build(): void;
  /** Green at one of its spots: it answers at once. */
  abstract press(spot: Spot): void;
  /** Green while she rides. */
  green(): void {}
  /** Every frame, `dt` in seconds. */
  update(_dt: number): void {}

  /** Off for `ms`; then ready again. */
  protected hold(ms: number): void {
    this.busy = true;
    this.scene.time.delayedCall(ms, () => (this.busy = false));
  }

  protected after(ms: number, then: () => void): void {
    this.scene.time.delayedCall(ms, then);
  }

  /** Every so often, `n` times, starting now. */
  protected beats(n: number, ms: number, beat: (i: number) => void): void {
    for (let i = 0; i < n; i++) this.after(i * ms, () => beat(i));
  }

  /** Everybody up in the air and down again, her too. */
  protected allJump(high: number, ms: number, gap = 25): void {
    this.r.crowd().forEach((o, i) => o.jump(high * (0.75 + (i % 3) * 0.15), ms, i * gap));
    for (const f of this.followers) if (!f.held) f.hop(high * 0.8, ms);
    if (!this.riding) this.heroUp(high * 0.7, ms);
  }

  protected heroUp(high: number, ms: number): void {
    const { hero } = this.r;
    this.scene.tweens.killTweensOf(hero);
    // Down to the floor, wherever this found her.
    this.scene.tweens.add({ targets: hero, rise: high, duration: ms, ease: 'Quad.easeOut', onComplete: () => this.scene.tweens.add({ targets: hero, rise: 0, duration: ms, ease: 'Quad.easeIn' }) });
  }

  /** A little picture or glyph thrown in an arc; it bounces where it lands, then pops. Resolves its landing with `end`. */
  protected lob(thing: Phaser.GameObjects.Image | Phaser.GameObjects.Text, from: Point, to: Point, high: number, ms: number, end?: () => void, stay = 420): void {
    const { scaleX, scaleY } = thing;
    const spin = Phaser.Math.Between(-1, 1) * 360;
    thing.setDepth(DEPTH.fx - 1);
    run(
      this.scene,
      ms,
      (k) => thing.setPosition(lerp(from.x, to.x, k), lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * high).setAngle(spin * k),
      () => {
        squash(this.scene, thing, scaleX, scaleY, 0.3, 90);
        end?.();
        this.after(stay, () => {
          burst(this.scene, thing.x, thing.y, { count: 7, colors: this.r.show.colors, speed: 150, scale: 0.7 });
          thing.destroy();
        });
      },
    );
  }

  protected glyph(g: string, x: number, y: number, size = 40): Phaser.GameObjects.Text {
    return this.scene.add.text(x, y, g, { fontSize: `${size}px`, padding: { x: 6, y: 6 } }).setOrigin(0.5).setDepth(DEPTH.fx);
  }

  /** A glyph that floats up and away. */
  protected drift(g: string, x: number, y: number, size = 36, ms = 1000): void {
    const t = this.glyph(g, x, y, size);
    this.scene.tweens.add({ targets: t, y: y - 90, x: x + rnd(-30, 30), alpha: { from: 1, to: 0 }, duration: ms, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
  }

  /** A place on the open floor, clear of the way out and the grown-ups. */
  protected floorSpot(): Point {
    const { floor } = this.r;
    for (let i = 0; i < 20; i++) {
      const p = { x: rnd(floor.left + 30, floor.right - 30), y: rnd(560, floor.bottom) };
      if (this.r.clearOf(p.x, p.y)) return p;
    }
    return { x: 520, y: 620 };
  }

  /** For the tests: what it is up to. */
  abstract state(): string;
}
