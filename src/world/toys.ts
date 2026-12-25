/**
 * What a bedroom toy does on green (`Reaction`, content/house/bedrooms.ts):
 * the six shared ones, and one of its own for each toy a magic room brings
 * (item 215). No penalty, no reading: just fun, and each is over in about two
 * seconds with the toy back in its place.
 *
 * A reaction moves the toy's picture (`t.img`, standing on (0, 0) of its
 * spot), returns how long it takes in ms, and leaves the tidying to `react`.
 */

import Phaser from 'phaser';

import type { Reaction, ReactionSound } from '../../content/house/bedrooms';
import {
  sfxBoing,
  sfxBoom,
  sfxFire,
  sfxHit,
  sfxKey,
  sfxKnock,
  sfxNote,
  sfxOink,
  sfxPew,
  sfxPoof,
  sfxShout,
  sfxSummon,
  sfxTick,
  sfxTwinkle,
  sfxWhoosh,
  sfxZap,
} from '../audio/sfx';
import { DEPTH, GAME_WIDTH } from '../config';
import { burst, dustPuff, flash, shockwave, squash, wiggle } from '../fx/juice';
import { TEX } from '../fx/textures';
import type { Player } from './Player';
import { lerp, rnd, run, smooth, type Actor, type Point, type Toy } from './showpieces/show';

const SOUND: Record<ReactionSound, () => void> = {
  boing: sfxBoing,
  zap: sfxZap,
  summon: sfxSummon,
  pew: sfxPew,
  oink: sfxOink,
  shout: () => sfxShout(1.3),
  poof: sfxPoof,
  key: sfxKey,
  whoosh: sfxWhoosh,
};

/** What a toy may touch. */
export interface ToyRoom {
  scene: Phaser.Scene;
  hero: Player;
  toys: Toy[];
  crowd: () => Actor[];
  /** Everybody but her and the toys. */
  people: () => Actor[];
  /** How often each toy has been pressed, for those that do something new each time. */
  presses: Map<string, number>;
}

/** The toy's middle, top and size in the room. */
function box(t: Toy) {
  const h = t.img.displayHeight;
  // From where it is, afloat in a bubble too.
  const y = t.home.y - t.rise;
  return { x: t.home.x, y, top: y - h, mid: y - h / 2, h, w: t.img.displayWidth };
}

/** Turn a picture that stands on its feet about its own middle, `a` in radians. */
function turnAbout(img: Phaser.GameObjects.Image, a: number, h: number): void {
  img.setRotation(a).setPosition(-Math.sin(a) * (h / 2), -h / 2 + Math.cos(a) * (h / 2));
}

/** Something that floats up from (x, y) and is gone. */
function floatUp(scene: Phaser.Scene, g: string, x: number, y: number, size = 34, ms = 1100): void {
  const t = scene.add.text(x, y, g, { fontSize: `${size}px`, padding: { x: 6, y: 6 } }).setOrigin(0.5).setDepth(DEPTH.fx);
  if (/[♪♫]/.test(g)) t.setColor(['#f0288c', '#f08a00', '#1f8af0', '#1fa83a'][Phaser.Math.Between(0, 3)]!).setStroke('#ffffff', 5);
  scene.tweens.add({ targets: t, y: y - 100, x: x + rnd(-35, 35), alpha: { from: 1, to: 0 }, duration: ms, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
}

/** Three little tunes, turn about, as steps up the scale. */
const TUNES = [
  [0, 2, 4, 5, 4, 2, 3, 0],
  [4, 4, 5, 7, 5, 4, 2, 4],
  [0, 0, 5, 5, 6, 6, 5, 7],
];

const near = (toys: Toy[], x: number, y: number, r: number, but?: Toy): Toy | undefined => toys.find((o) => o !== but && Math.hypot(o.home.x - x, o.home.y - y) < r);

const REACTIONS: Record<Reaction, (r: ToyRoom, t: Toy, turn: number) => number> = {
  wiggle({ scene }, t) {
    const b = box(t);
    wiggle(scene, t.img);
    squash(scene, t.img, t.scale, t.scale, 0.12, 100);
    burst(scene, b.x, b.top, { count: 14, colors: [0xff9ad5, 0xffffff] });
    return 500;
  },
  pop({ scene }, t) {
    const b = box(t);
    scene.tweens.add({ targets: t.img, scale: t.scale * 1.5, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
    burst(scene, b.x, b.mid, { count: 40, texture: TEX.square, colors: [0xff5ab4, 0xffd23f, 0x7ad9ff, 0x44d95a], speed: 420, gravity: 600, blend: false, life: 900 });
    return 400;
  },
  alive({ scene }, t) {
    // It comes to life: a few hops about, squashing on each landing.
    [-28, 28, 0].forEach((dx, i) =>
      scene.time.delayedCall(i * 300, () => {
        scene.tweens.add({ targets: t.img, x: dx, duration: 280, ease: 'Sine.easeInOut' });
        scene.tweens.add({ targets: t.img, y: -40, duration: 140, yoyo: true, ease: 'Quad.easeOut', onComplete: () => squash(scene, t.img, t.scale, t.scale, 0.2, 70) });
      }),
    );
    return 1100;
  },
  bounce({ scene }, t) {
    let at = 0;
    for (const high of [70, 40, 18]) {
      scene.time.delayedCall(at, () =>
        scene.tweens.add({ targets: t.img, y: -high, duration: 90 + high * 1.5, yoyo: true, ease: 'Quad.easeOut', onComplete: () => squash(scene, t.img, t.scale, t.scale, 0.22, 60) }),
      );
      at += 2 * (90 + high * 1.5) + 130;
    }
    return at + 50;
  },
  glow({ scene }, t) {
    const b = box(t);
    const y = b.top + b.h * 0.4;
    const light = scene.add.image(b.x, y, TEX.glow).setTint(0xfff1a8).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.fx).setScale(0.5);
    scene.tweens.add({ targets: light, scale: 5, alpha: { from: 1, to: 0 }, duration: 900, ease: 'Cubic.easeOut', onComplete: () => light.destroy() });
    flash(scene, 0xfff4c0, 160);
    burst(scene, b.x, y, { count: 24, colors: [0xfff1a8, 0xffffff] });
    return 500;
  },
  squeak({ scene }, t) {
    const b = box(t);
    squash(scene, t.img, t.scale, t.scale, 0.4, 110);
    burst(scene, b.x, b.top, { count: 10, texture: TEX.star, colors: [0xffd23f, 0xffffff], speed: 200 });
    return 400;
  },

  // -- the ice palace --

  /** Wound up three clicks, then off for a waddle and back. */
  waddle({ scene }, t) {
    const b = box(t);
    for (let i = 0; i < 3; i++) scene.time.delayedCall(i * 130, () => { sfxTick(i); squash(scene, t.img, t.scale, t.scale, 0.14, 50); });
    const far = b.x > GAME_WIDTH / 2 ? -150 : 150;
    run(
      scene,
      2300,
      (k) => {
        const out = Math.sin(k * Math.PI);
        t.img.setPosition(out * far, -Math.abs(Math.sin(k * 34)) * 7);
        t.img.setScale((k < 0.5 ? 1 : -1) * Math.sign(far) * t.scale, t.scale).setAngle(Math.sin(k * 34) * 9);
        if (Math.random() < 0.12) burst(scene, b.x + t.img.x, b.y - 4, { count: 3, colors: [0xffffff], speed: 70, gravity: 160, life: 400 });
      },
      undefined,
      'Linear',
      420,
    );
    for (let i = 0; i < 9; i++) scene.time.delayedCall(420 + i * 250, () => sfxKnock(520 + (i % 2) * 130));
    return 2800;
  },
  /** It swings, and every ring makes the whole room hop. */
  chime(r, t, turn) {
    const { scene } = r;
    const b = box(t);
    run(scene, 1500, (k) => t.img.setAngle(Math.sin(k * Math.PI * 5) * 13 * (1 - k)));
    [0, 1, 2].forEach((i) =>
      scene.time.delayedCall(i * 300, () => {
        sfxNote(5 + ((turn + i * 2) % 5), 'sine', 0.2);
        shockwave(scene, b.x, b.top + 40, i % 2 ? 0xbfeaff : 0xffffff, 170 + i * 110, 650);
        r.toys.forEach((o, n) => n % 3 === i && o !== t && o.jump(34, 130));
        floatUp(scene, '❄️', b.x + rnd(-60, 60), b.top + 10, 32);
      }),
    );
    return 1550;
  },
  /** A snowball at another toy: it bounces, white all over. */
  snowshot(r, t, turn) {
    const { scene } = r;
    const b = box(t);
    const others = r.toys.filter((o) => o !== t);
    const at = others[(turn * 4 + 1) % others.length]!;
    t.img.setScale((at.home.x < b.x ? -1 : 1) * t.scale, t.scale);
    scene.tweens.add({ targets: t.img, x: at.home.x < b.x ? 24 : -24, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
    sfxBoom(1);
    const ball = scene.add.image(b.x, b.top + 15, TEX.snowball).setDepth(DEPTH.fx).setScale(2.4);
    const to: Point = { x: at.home.x, y: at.home.y - at.rise - at.tall / 2 };
    run(
      scene,
      520,
      (k) => ball.setPosition(lerp(b.x, to.x, k), lerp(b.top + 15, to.y, k) - Math.sin(k * Math.PI) * 170),
      () => {
        ball.destroy();
        sfxPoof();
        burst(scene, to.x, to.y, { count: 34, colors: [0xffffff, 0xdff4ff], speed: 300, gravity: 600, blend: false, texture: TEX.snowball, scale: 0.7 });
        at.jump(60, 170);
        at.img.setTint(0xbfe6ff);
        scene.time.delayedCall(1200, () => at.img.clearTint());
      },
    );
    return 700;
  },

  // -- the wizard's tower --

  /** Sparks out of its star, and one flies round her. */
  sparks({ scene, hero }, t) {
    const b = box(t);
    sfxSummon();
    run(scene, 900, (k) => t.img.setAngle(Math.sin(k * Math.PI * 6) * 14 * (1 - k)));
    for (let i = 0; i < 5; i++) scene.time.delayedCall(i * 130, () => burst(scene, b.x, b.top + 12, { count: 14, texture: TEX.star, colors: [0xffd23f, 0xff7ad0, 0x7ad9ff, 0xffffff], speed: 330, gravity: 420, life: 800 }));
    const star = scene.add.image(b.x, b.top, TEX.star).setDepth(DEPTH.fx).setTint(0xffe27a).setScale(2);
    run(
      scene,
      1500,
      (k) => {
        const e = smooth(Math.min(1, k * 3));
        const a = k * Math.PI * 5;
        star.setPosition(lerp(b.x, hero.x + Math.cos(a) * 80, e), lerp(b.top, hero.y - hero.rise - 70 + Math.sin(a) * 34, e)).setAngle(k * 900);
        if (Math.random() < 0.5) burst(scene, star.x, star.y, { count: 3, colors: [0xffe27a, 0xffffff], speed: 60, gravity: 80, life: 420 });
      },
      () => {
        burst(scene, star.x, star.y, { count: 26, texture: TEX.star, colors: [0xffd23f, 0xffffff] });
        star.destroy();
        hero.hop();
        sfxTwinkle();
      },
    );
    return 1500;
  },
  /** Something new swims up out of it each time. */
  visions({ scene }, t, turn) {
    const b = box(t);
    const g = ['🌈', '🐳', '🦋', '🎈', '🌻', '🍉', '⛵', '🦊'][turn % 8]!;
    sfxSummon();
    t.img.setTint([0xffb0f0, 0xa0ffd8, 0xfff0a0, 0xb0c8ff][turn % 4]!);
    squash(scene, t.img, t.scale, t.scale, 0.1, 200);
    const v = scene.add.text(b.x, b.top + 36, g, { fontSize: '84px', padding: { x: 8, y: 10 } }).setOrigin(0.5).setDepth(DEPTH.fx).setScale(0.1).setAlpha(0.9);
    run(
      scene,
      1700,
      (k) => v.setScale(0.1 + 0.95 * smooth(Math.min(1, k * 1.8))).setPosition(b.x + Math.sin(k * 9) * 18, b.top + 36 - smooth(k) * 150),
      () => {
        burst(scene, v.x, v.y, { count: 26, texture: TEX.bubble, colors: [0xffffff, 0xc86bff, 0x7ad9ff], speed: 240, blend: false, scale: 0.8 });
        v.destroy();
        sfxTwinkle();
      },
    );
    return 1750;
  },
  /** It laughs, and its pages flap up out of it like birds. */
  pages({ scene }, t) {
    const b = box(t);
    for (let i = 0; i < 4; i++) scene.time.delayedCall(i * 170, () => { sfxShout(1.6 + i * 0.1); squash(scene, t.img, t.scale, t.scale, 0.16, 70); });
    for (let i = 0; i < 9; i++) {
      const p = scene.add.image(b.x, b.top + 8, TEX.square).setTint(i % 3 ? 0xfff6dc : 0xffe2a8).setDepth(DEPTH.fx).setVisible(false);
      const turnBy = (i / 9) * Math.PI * 2;
      run(
        scene,
        1700,
        (k) => {
          const a = turnBy + k * 5;
          const out = 40 + k * 150;
          // Flapping: thin and wide by turns.
          p.setVisible(true).setPosition(b.x + Math.cos(a) * out, b.top - k * 190 + Math.sin(a) * out * 0.35).setScale(2.6 * Math.abs(Math.cos(k * 26 + i)) + 0.3, 1.9).setAlpha(Math.min(1, (1 - k) * 4));
        },
        () => p.destroy(),
        'Linear',
        i * 55,
      );
    }
    sfxWhoosh();
    return 2000;
  },

  // -- the robot workshop --

  /** Every other toy slides to it, and springs back. */
  pull(r, t) {
    const { scene } = r;
    const b = box(t);
    sfxZap();
    run(scene, 1300, (k) => t.img.setAngle(Math.sin(k * 60) * 5 * (1 - k)));
    for (let i = 0; i < 3; i++) scene.time.delayedCall(i * 160, () => shockwave(scene, b.x, b.top + 10, i % 2 ? 0xffffff : 0xff6a5a, 260 - i * 50, 420));
    for (const o of r.toys) {
      if (o === t) continue;
      const { x, y } = o.spot;
      const d = Math.hypot(x - b.x, y - b.y);
      const k = Math.max(0, (d - 74) / d) * Math.min(1, 260 / d);
      scene.tweens.killTweensOf(o.home);
      scene.tweens.chain({
        targets: o.home,
        tweens: [
          { x: x + (b.x - x) * k, y: y + (b.y - y) * k, duration: 420, ease: 'Quad.easeIn' },
          { x, y, duration: 520, delay: 330, ease: 'Back.easeOut' },
        ],
      });
    }
    scene.time.delayedCall(440, () => { sfxHit(1); burst(scene, b.x, b.mid, { count: 26, colors: [0xffffff, 0xffd23f] }); });
    scene.time.delayedCall(760, sfxBoing);
    return 1350;
  },
  /** It whirrs and steams, and a cog rolls out right across the floor. */
  crank({ scene, toys }, t) {
    const b = box(t);
    run(scene, 1200, (k) => t.img.setPosition(Math.sin(k * 90) * 3, -Math.abs(Math.sin(k * 45)) * 4));
    for (let i = 0; i < 8; i++) scene.time.delayedCall(i * 150, () => { sfxTick(i); burst(scene, b.x + rnd(-30, 30), b.top + 10, { count: 4, texture: TEX.smoke, colors: [0xffffff, 0xe0e0f0], speed: 70, gravity: -160, life: 700, scale: 0.6, blend: false }); });
    const cog = scene.add.text(b.x, b.y - 22, '⚙️', { fontSize: '50px', padding: { x: 6, y: 6 } }).setOrigin(0.5).setDepth(b.y + 60);
    const to = b.x > GAME_WIDTH / 2 ? 130 : GAME_WIDTH - 230;
    const knocked = new Set<Toy>();
    run(
      scene,
      1900,
      (k) => {
        const there = Math.sin(k * Math.PI);
        cog.setPosition(lerp(b.x, to, there), b.y + 34 * Math.min(1, k * 6) - 22 - Math.abs(Math.sin(k * 16)) * 26).setAngle(there * 1400);
        const o = near(toys, cog.x, b.y, 60, t);
        if (o && !knocked.has(o)) {
          knocked.add(o);
          o.jump(46, 150);
          sfxKnock(300);
        }
      },
      () => cog.destroy(),
    );
    return 1950;
  },
  /** Up it springs, much too far. */
  spring({ scene, hero }, t) {
    const b = box(t);
    sfxBoing();
    scene.tweens.chain({
      targets: t.img,
      tweens: [
        { scaleY: t.scale * 0.6, scaleX: t.scale * 1.2, duration: 110 },
        { scaleY: t.scale * 2.3, scaleX: t.scale * 0.8, duration: 170, ease: 'Quad.easeOut' },
        { scaleY: t.scale, scaleX: t.scale, duration: 900, ease: 'Elastic.easeOut' },
      ],
    });
    scene.time.delayedCall(250, () => {
      sfxShout(1.8);
      burst(scene, b.x, b.top - 110, { count: 34, texture: TEX.star, colors: [0xffd23f, 0xff9a3a, 0xffffff], speed: 380 });
      hero.hop();
    });
    return 1250;
  },

  // -- the dragon's nest --

  /** A fountain of coins that ring as they land. */
  coins({ scene }, t) {
    const b = box(t);
    squash(scene, t.img, t.scale, t.scale, 0.22, 130);
    for (let i = 0; i < 12; i++) {
      const c = scene.add.image(b.x, b.top + 20, TEX.coin).setDepth(DEPTH.fx).setVisible(false);
      const to = { x: b.x + rnd(-190, 190), y: b.y + rnd(-10, 40) };
      run(
        scene,
        760,
        (k) => c.setVisible(true).setPosition(lerp(b.x, to.x, k), lerp(b.top + 20, to.y, k) - Math.sin(k * Math.PI) * 200).setScale(Math.cos(k * 20), 1),
        () => {
          sfxNote(8 + (i % 5), 'sine', 0.07);
          scene.tweens.add({ targets: c, y: c.y - 20, alpha: 0, duration: 420, delay: 260, onComplete: () => c.destroy() });
        },
        'Linear',
        i * 70,
      );
    }
    return 1700;
  },
  /** A hiccup, then a little flame and a heart of smoke. */
  flame({ scene }, t, turn) {
    const b = box(t);
    const dir = b.x > GAME_WIDTH / 2 ? -1 : 1;
    t.img.setScale(t.scale * (dir < 0 ? -1 : 1), t.scale);
    scene.tweens.add({ targets: t.img, scaleY: t.scale * 0.82, duration: 140, yoyo: true });
    sfxShout(2);
    const hot = [[0xffd23f, 0xff8a2a, 0xff5a2a], [0x7ad9ff, 0x3a8af0, 0xffffff], [0x9cf05a, 0x3ac86a, 0xffffff]][turn % 3]!;
    scene.time.delayedCall(300, () => {
      sfxFire();
      const jet = scene.add
        .particles(b.x + dir * 22, b.y - b.h * 0.32, TEX.smoke, { speedX: { min: dir * 200, max: dir * 420 }, speedY: { min: -70, max: 40 }, lifespan: 560, scale: { start: 0.35, end: 1.4 }, alpha: { start: 0.95, end: 0 }, frequency: 14, tint: hot, blendMode: Phaser.BlendModes.ADD })
        .setDepth(DEPTH.fx);
      scene.time.delayedCall(700, () => jet.stop());
      scene.time.delayedCall(1400, () => jet.destroy());
    });
    scene.time.delayedCall(1150, () => floatUp(scene, '❤️', b.x + dir * 150, b.y - 60, 40));
    return 1500;
  },
  /** A tune, a different one each time; the toys take a note each. */
  tune(r, t, turn) {
    const { scene } = r;
    const b = box(t);
    const others = r.toys.filter((o) => o !== t);
    TUNES[turn % TUNES.length]!.forEach((n, i) =>
      scene.time.delayedCall(i * 190, () => {
        sfxNote(n + 3);
        squash(scene, t.img, t.scale, t.scale, 0.08, 60);
        floatUp(scene, i % 2 ? '♪' : '♫', b.x - 45 + (n % 6) * 18, b.top, 40, 900);
        others[(i * 3) % others.length]!.jump(30, 110);
      }),
    );
    return TUNES[0]!.length * 190 + 150;
  },

  // -- the hero base --

  /** The cape flies round the room by itself and comes home. */
  swoop({ scene, hero }, t) {
    const b = box(t);
    sfxWhoosh();
    run(
      scene,
      2200,
      (k) => {
        const a = k * Math.PI * 2;
        const e = Math.sin(k * Math.PI);
        // Round over her head, wherever she is.
        const x = lerp(0, hero.x - b.x + Math.sin(a) * 180, smooth(e));
        const y = lerp(0, hero.y - b.y - 210 + Math.cos(a) * 60, smooth(e));
        const dx = x - t.img.x;
        t.img.setPosition(x, y).setAngle(Phaser.Math.Clamp(dx * 2.5, -50, 50));
        if (Math.random() < 0.6) burst(scene, b.x + x, b.y + y - 30, { count: 2, texture: TEX.star, colors: [0xffd23f, 0xffffff, 0xff5a3a], speed: 60, gravity: 100, life: 600 });
      },
      () => { sfxTwinkle(); hero.hop(); },
    );
    return 2250;
  },
  /** Pow: it rocks over and bops back up, harder each time. */
  punch({ scene, hero }, t, turn) {
    const b = box(t);
    const side = hero.x < b.x ? 1 : -1;
    const hard = 1 + (turn % 3);
    sfxHit(hard);
    const pow = scene.add.image(b.x - side * 20, b.top + 30, TEX.star).setDepth(DEPTH.fx).setTint(0xffd23f).setScale(1);
    scene.tweens.add({ targets: pow, scale: 4 + hard * 1.5, angle: 40, alpha: { from: 1, to: 0 }, duration: 380, onComplete: () => pow.destroy() });
    burst(scene, b.x, b.top + 30, { count: 14 * hard, texture: TEX.star, colors: [0xffd23f, 0xff5a3a, 0xffffff], speed: 260 + hard * 70 });
    run(scene, 1300, (k) => t.img.setAngle(side * (26 + hard * 12) * Math.cos(k * Math.PI * 6) * (1 - k) * Math.min(1, k * 12)));
    scene.time.delayedCall(330, sfxBoing);
    return 1350;
  },
  /** A beam with a star in it sweeps the whole wall. */
  beam({ scene }, t, turn) {
    const b = box(t);
    const g = scene.add.graphics().setDepth(DEPTH.fx - 5).setBlendMode(Phaser.BlendModes.ADD);
    const star = scene.add.image(0, 0, TEX.star).setDepth(DEPTH.fx - 4).setTint([0xffe27a, 0xff9ad5, 0x9af0ff][turn % 3]!).setScale(5);
    const color = [0xfff4b0, 0xffc0e8, 0xc0f4ff][turn % 3]!;
    sfxZap();
    run(
      scene,
      1900,
      (k) => {
        const x = 640 + Math.cos(k * Math.PI * 2) * 470 * (b.x < 640 ? -1 : 1);
        const y = 190 + Math.sin(k * Math.PI * 4) * 50;
        const a = Math.min(1, k * 8, (1 - k) * 8);
        const from = { x: b.x + 14, y: b.top + 22 };
        g.clear().fillStyle(color, 0.2 * a).fillTriangle(from.x, from.y, x - 95, y, x + 95, y).fillStyle(color, 0.4 * a).fillEllipse(x, y, 200, 170);
        star.setPosition(x, y).setAlpha(a).setAngle(k * 90);
      },
      () => { g.destroy(); star.destroy(); },
    );
    return 1950;
  },

  // -- the jungle treehouse --

  /** Three squawks and a flight over her head. */
  parrot({ scene, hero }, t) {
    const b = box(t);
    for (let i = 0; i < 3; i++) scene.time.delayedCall(i * 190, () => { sfxShout(2.1 - i * 0.15); squash(scene, t.img, t.scale, t.scale, 0.18, 70); });
    burst(scene, b.x, b.mid, { count: 16, texture: TEX.leaf, colors: [0xff3a3a, 0xffd23f, 0x3a8af0], speed: 220, gravity: 160, life: 1100, blend: false });
    run(
      scene,
      1900,
      (k) => {
        const e = smooth(Math.sin(k * Math.PI));
        const a = k * Math.PI * 4;
        const x = lerp(0, hero.x - b.x + Math.cos(a) * 130, e);
        t.img.setScale((x < t.img.x ? -1 : 1) * t.scale, t.scale * (1 + Math.sin(k * 90) * 0.1));
        t.img.setPosition(x, lerp(0, hero.y - b.y - 150 + Math.sin(a) * 40, e));
      },
      sfxTwinkle,
      'Linear',
      560,
    );
    return 2500;
  },
  /** A beat, and the whole room keeps time. */
  bongos(r, t, turn) {
    const { scene } = r;
    const b = box(t);
    const beat = [[0, 1, 0, 0, 1, 0, 1, 1], [0, 0, 1, 0, 0, 1, 0, 1], [1, 0, 1, 1, 0, 1, 1, 0]][turn % 3]!;
    beat.forEach((hi, i) =>
      scene.time.delayedCall(i * 175, () => {
        sfxKnock(hi ? 330 : 190);
        scene.tweens.add({ targets: t.img, x: hi ? 9 : -9, y: -10, duration: 60, yoyo: true });
        shockwave(scene, b.x + (hi ? 24 : -24), b.top + 8, hi ? 0xffd23f : 0xff8a3a, 60, 260);
        r.crowd().forEach((o, n) => n % 2 === hi && o !== t && o.jump(24, 80));
        if (i % 4 === 3) r.hero.hop();
      }),
    );
    return beat.length * 175 + 100;
  },
  /** An enormous yawn, and it is catching: every toy droops, then wakes up. */
  yawn(r, t) {
    const { scene } = r;
    const b = box(t);
    scene.tweens.add({ targets: t.img, scaleY: t.scale * 1.25, scaleX: t.scale * 0.94, duration: 650, yoyo: true, ease: 'Sine.easeInOut' });
    for (let i = 0; i < 3; i++) scene.time.delayedCall(i * 260, () => { sfxNote(2 - i * 2, 'sine', 0.12); floatUp(scene, '💤', b.x + 20 + i * 8, b.top, 38, 1300); });
    for (const o of r.toys) {
      if (o === t || o.busy) continue;
      scene.tweens.add({ targets: o.img, scaleY: o.scale * 0.62, scaleX: o.scale * 1.14, duration: 600, delay: 450, hold: 450, yoyo: true, ease: 'Sine.easeInOut', onComplete: () => { if (!o.busy) o.rest(); } });
    }
    scene.time.delayedCall(2100, () => { sfxBoing(); r.toys.forEach((o) => o !== t && !o.busy && o.jump(40, 130)); });
    return 2150;
  },

  // -- the desert palace --

  /** Off at a gallop to the far side and home again. */
  gallop({ scene }, t) {
    const b = box(t);
    const far = b.x > 600 ? -420 : 420;
    run(scene, 2000, (k) => {
      const e = Math.sin(k * Math.PI);
      const step = Math.abs(Math.sin(k * 30));
      t.img.setPosition(e * far, e * 26 - step * 18).setScale(t.scale * Math.sign(far) * (k < 0.5 ? 1 : -1), t.scale * (0.95 + step * 0.08)).setAngle(Math.sin(k * 30) * 6);
    });
    for (let i = 0; i < 11; i++) scene.time.delayedCall(i * 180, () => { sfxKnock(i % 2 ? 240 : 320); dustPuff(scene, b.x + t.img.x, b.y + t.img.y, 40, [0xf0d8a0, 0xd8b878], 4); });
    return 2050;
  },
  /** Up it sways to a flute, very tall, and ducks back in. */
  charm({ scene }, t, turn) {
    const b = box(t);
    const tune = TUNES[(turn + 1) % TUNES.length]!;
    run(scene, 1700, (k) => {
      const up = smooth(Math.min(1, k * 3, (1 - k) * 5));
      t.img.setScale(t.scale * (1 - up * 0.12), t.scale * (1 + up * 0.75)).setAngle(Math.sin(k * 14) * 9 * up);
    });
    tune.forEach((n, i) => scene.time.delayedCall(i * 190, () => { sfxNote(n + 5, 'sine'); if (i % 2) floatUp(scene, '♪', b.x + rnd(-40, 40), b.top - 30, 36, 800); }));
    scene.time.delayedCall(1620, () => { sfxPoof(); squash(scene, t.img, t.scale, t.scale, 0.35, 90); });
    return 1900;
  },
  /** A cloud of coloured scent drifts to her, and she jumps. */
  puff({ scene, hero }, t, turn) {
    const b = box(t);
    const tint = [[0xff9ad5, 0xffd0ec], [0x9af0c8, 0xe0ffe8], [0xffe27a, 0xfff6d0], [0xa8c8ff, 0xe0ecff]][turn % 4]!;
    for (let i = 0; i < 3; i++)
      scene.time.delayedCall(i * 170, () => {
        sfxPoof();
        squash(scene, t.img, t.scale, t.scale, 0.24, 80);
        const cloud = scene.add.image(b.x + 25, b.top + 15, TEX.smoke).setDepth(DEPTH.fx).setTint(tint[i % 2]!).setScale(0.6);
        const from = { x: b.x + 25, y: b.top + 15 };
        run(scene, 1250, (k) => cloud.setPosition(lerp(from.x, hero.x + (i - 1) * 40, smooth(k)), lerp(from.y, hero.y - hero.rise - 80 - i * 14, smooth(k)) - Math.sin(k * Math.PI) * 60).setScale(0.6 + k * 3.4).setAlpha(Math.min(0.85, (1 - k) * 2.5)), () => cloud.destroy());
      });
    scene.time.delayedCall(1350, () => { sfxShout(1.9); hero.hop(); burst(scene, hero.x, hero.y - hero.rise - 80, { count: 30, texture: TEX.heart, colors: tint, speed: 260, blend: false }); });
    return 1450;
  },

  // -- the clock tower --

  /** The bird calls once, then twice, then three times… */
  cuckoo({ scene }, t, turn) {
    const b = box(t);
    const calls = 1 + (turn % 4);
    for (let i = 0; i < calls; i++)
      scene.time.delayedCall(i * 480, () => {
        sfxNote(7, 'sine', 0.18);
        scene.time.delayedCall(180, () => sfxNote(5, 'sine', 0.18));
        squash(scene, t.img, t.scale, t.scale, 0.12, 90);
        const bird = scene.add.text(b.x, b.top + 30, '🐦', { fontSize: '40px', padding: { x: 6, y: 6 } }).setOrigin(0.5).setDepth(DEPTH.fx);
        const side = i % 2 ? -1 : 1;
        run(scene, 1000, (k) => bird.setPosition(b.x + side * k * 170, b.top + 30 - Math.sin(k * Math.PI * 0.9) * 120).setScale(-side, 1 + Math.sin(k * 50) * 0.12).setAlpha(Math.min(1, (1 - k) * 4)), () => bird.destroy());
      });
    return calls * 480 + 350;
  },
  /** Over it goes, and while the sand runs everybody is slow. */
  sand(r, t) {
    const { scene } = r;
    const b = box(t);
    sfxWhoosh();
    run(scene, 520, (k) => turnAbout(t.img, smooth(k) * Math.PI, b.h));
    const all = r.crowd();
    for (const o of all) o.rate = 0.25;
    const fall = scene.add.particles(b.x, b.top + 10, TEX.spark, { x: { min: -70, max: 70 }, speedY: { min: 30, max: 90 }, lifespan: 1500, scale: { start: 1.1, end: 0.2 }, frequency: 16, tint: [0xffb03a, 0xffd88a] }).setDepth(DEPTH.fx);
    r.toys.forEach((o, i) => o !== t && !o.busy && o.jump(70, 750, i * 40));
    for (let i = 0; i < 6; i++) scene.time.delayedCall(i * 260, () => sfxTick(i));
    scene.time.delayedCall(1500, () => {
      fall.stop();
      for (const o of all) if (o.rate === 0.25) o.rate = 1;
      run(scene, 360, (k) => turnAbout(t.img, Math.PI + smooth(k) * Math.PI, b.h));
      sfxBoing();
    });
    scene.time.delayedCall(3100, () => fall.destroy());
    return 1950;
  },
  /** It spins away round the floor and knocks the others over. */
  spin(r, t) {
    const { scene } = r;
    const b = box(t);
    sfxWhoosh();
    const knocked = new Set<Toy>();
    let hum = 0;
    run(scene, 2300, (k) => {
      const e = Math.sin(k * Math.PI);
      const a = k * Math.PI * 4;
      const x = Phaser.Math.Clamp(b.x + Math.sin(a) * 260 * e, 110, 960);
      const y = Phaser.Math.Clamp(b.y + (1 - Math.cos(a)) * 40 * e, 560, 705);
      t.img.setPosition(x - b.x, y - b.y).setScale(t.scale * (0.55 + 0.45 * Math.abs(Math.cos(k * 70))), t.scale).setAngle(Math.sin(k * 22) * 8);
      const o = near(r.toys, x, y, 62, t);
      if (o && !knocked.has(o)) {
        knocked.add(o);
        o.jump(56, 160);
        sfxKnock(360);
        burst(scene, x, y - 30, { count: 10, texture: TEX.star, colors: [0xffd23f, 0xffffff], speed: 200 });
      }
      if (k * 14 > hum) sfxNote(hum++ % 7, 'sine', 0.06);
    });
    return 2350;
  },
};

/** Green at a toy: it does its thing, unless it is at it already. */
export function react(r: ToyRoom, t: Toy): void {
  if (t.busy) return;
  t.busy = true;
  const turn = r.presses.get(t.spec.id) ?? 0;
  r.presses.set(t.spec.id, turn + 1);
  if (t.spec.sound) SOUND[t.spec.sound]();
  t.rest();
  const ms = REACTIONS[t.spec.reaction](r, t, turn);
  r.scene.time.delayedCall(ms, () => {
    t.busy = false;
    t.rest();
  });
  // A slow frame can end the trick's own motion after that, and leave it tipped over or off its place (hunt 16).
  r.scene.time.delayedCall(ms + 200, () => {
    if (!t.busy) t.rest();
  });
}
