/**
 * Her character, walking: the cursor in every room.
 *
 * A card sprite with a soft shadow. Motion is only bob and squash/scale: a
 * walking bounce while moving, a squash when she stops, a little hop on a
 * green press. Movement is substepped one axis at a time against the room's
 * floor rectangle, so she slides along the edge rather than sticking.
 */

import Phaser from 'phaser';

import { WALK_SPEED } from '../config';
import { fitImage } from '../fx/juice';
import { outfitTall } from '../rules/heights';

const MAX_STEP = 6;

/** Her height in rooms, design pixels; everybody else in a room stands to it (`castScale`). */
export const PLAYER_HEIGHT = 130;

export class Player {
  readonly root: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private walkT = 0;
  private moving = false;
  private baseScale: number;
  /** Her picture's fit, before `size`. */
  private fit: number;
  private grown = 1;
  facing = 1;
  /** Drawn at this depth instead of by her feet: on a ride (item 215). */
  over: number | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    art: string,
    private readonly floor: Phaser.Geom.Rectangle,
  ) {
    this.shadow = scene.add.ellipse(0, 0, PLAYER_HEIGHT * 0.6, PLAYER_HEIGHT * 0.16, 0x000000, 0.3);
    this.sprite = fitImage(scene.add.image(0, 0, art).setOrigin(0.5, 1), PLAYER_HEIGHT * 0.8, PLAYER_HEIGHT * outfitTall(art));
    this.fit = this.baseScale = this.sprite.scale;
    // The bug-hunt checker's probe: her figure, for words she stands in front of (`text-under-hero`, hunt 9).
    this.sprite.setData('qaHero', true);
    this.root = scene.add.container(x, y, [this.shadow, this.sprite]);
  }

  /** Change what she looks like (her outfit, as she gets out of bed). */
  setArt(art: string): void {
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.setTexture(art);
    // Her own height in every outfit (hunt 6, M32: a chef's hat is not her height).
    fitImage(this.sprite, PLAYER_HEIGHT * 0.8, PLAYER_HEIGHT * outfitTall(art));
    this.fit = this.sprite.scale;
    this.size = this.grown;
  }

  /** How big she is, 1 her own size: the wizard's cauldron makes her tiny or a giant (item 215). */
  get size(): number {
    return this.grown;
  }
  set size(k: number) {
    this.grown = k;
    this.baseScale = this.fit * k;
    this.shadow.setScale(k);
    if (!this.wobbling) this.sprite.setScale(this.baseScale * this.facing, this.baseScale);
  }

  /** Colour her, from the head's colour down to the feet's, or null for her own colours. */
  tint(head: number | null, feet = head ?? 0): void {
    if (head === null) this.sprite.clearTint();
    else this.sprite.setTint(head, head, feet, feet);
  }

  /** Turn her to face left (-1) or right (1). */
  face(dir: number): void {
    this.facing = dir < 0 ? -1 : 1;
    if (!this.wobbling) this.sprite.setScale(this.baseScale * this.facing, this.baseScale);
  }

  /** Something she wears, behind her or in front, drawn at her feet's middle and moving with her body. */
  wear(thing: Phaser.GameObjects.Image, behind: boolean): void {
    if (behind) this.root.addAt(thing, 1);
    else this.root.add(thing);
  }
  /** How far her body is off its shadow now, px up. */
  get up(): number {
    return -this.sprite.y;
  }

  get x(): number {
    return this.root.x;
  }
  get y(): number {
    return this.root.y;
  }
  /** Her figure's height on screen now, from her feet (`y`) to the top of her head. */
  get height(): number {
    return this.sprite.displayHeight;
  }

  /** The image she is drawn with (test hooks). */
  get art(): string {
    return this.sprite.texture.key;
  }

  /** Teleport (tests and room setup). */
  place(x: number, y: number): void {
    this.root.setPosition(x, y);
  }

  update(move: Phaser.Math.Vector2, dt: number): void {
    const len = move.length();
    const was = this.moving;
    this.moving = len > 0.05;
    if (this.moving) {
      const distance = WALK_SPEED * len * dt;
      const steps = Math.max(1, Math.ceil(distance / MAX_STEP));
      const step = distance / steps;
      const dx = move.x / len;
      const dy = move.y / len;
      for (let i = 0; i < steps; i++) {
        this.root.x = Phaser.Math.Clamp(this.root.x + dx * step, this.floor.left, this.floor.right);
        this.root.y = Phaser.Math.Clamp(this.root.y + dy * step, this.floor.top, this.floor.bottom);
      }
      if (Math.abs(dx) > 0.2) this.facing = dx > 0 ? 1 : -1;
      this.walkT += dt * 11;
      // Walking bounce: hop and a slight squash at the bottom of each step.
      const hop = Math.abs(Math.sin(this.walkT));
      this.sprite.y = -hop * 10 + this.hopY;
      // A wobble (a wrong pick on the move) has the scale while it plays.
      if (!this.wobbling) this.sprite.setScale(this.baseScale * this.facing * (1 + (1 - hop) * 0.05), this.baseScale * (1 - (1 - hop) * 0.05));
    } else {
      if (was) this.land();
      this.walkT += dt * 2.5;
      this.sprite.y = -Math.abs(Math.sin(this.walkT)) * 3 + this.hopY;
    }
    // Draw order follows the feet.
    this.root.setDepth(this.over ?? this.root.y);
  }

  private land(): void {
    this.scene.tweens.add({
      targets: this.sprite,
      scaleX: this.baseScale * this.facing * 1.12,
      scaleY: this.baseScale * 0.88,
      duration: 90,
      yoyo: true,
      onComplete: () => this.sprite.setScale(this.baseScale * this.facing, this.baseScale),
    });
  }

  /** The press: a happy little hop. */
  hop(): void {
    // Its own offset: update() sets the sprite's y every frame (the walk and
    // idle bob), which wrote over a tween on y, so the hop never showed (item 039).
    this.scene.tweens.killTweensOf(this.hopper);
    this.hopper.y = 0;
    this.scene.tweens.add({ targets: this.hopper, y: -40, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
  }

  private readonly hopper = { y: 0 };
  private wobbling = false;

  /** Free play's jump height (item 060), set by the room each frame; her shadow stays on the floor. */
  lift = 0;
  /** How high a ride or a show holds her (item 215), its own to set and to put back to 0. */
  get rise(): number {
    return this.held;
  }
  set rise(px: number) {
    // At once, so she and her shadow move in the same frame.
    this.sprite.y -= px - this.held;
    this.held = px;
  }
  private held = 0;

  private get hopY(): number {
    return this.hopper.y - this.lift - this.rise;
  }

  /** A no-penalty bump: sheepish wobble. */
  wobble(): void {
    // A sheepish squash-wobble (no rotation: sprites only bob and squash).
    const b = this.baseScale;
    this.wobbling = true;
    this.scene.tweens.add({
      targets: this.sprite,
      scaleX: { from: b * this.facing * 1.15, to: b * this.facing * 0.9 },
      scaleY: { from: b * 0.88, to: b * 1.1 },
      duration: 90,
      yoyo: true,
      repeat: 3,
      // She may turn while it plays: keep her facing the way she walks.
      onUpdate: () => this.sprite.setScale(Math.abs(this.sprite.scaleX) * this.facing, this.sprite.scaleY),
      onComplete: () => {
        this.wobbling = false;
        this.sprite.setScale(this.baseScale * this.facing, this.baseScale);
      },
    });
  }
}
