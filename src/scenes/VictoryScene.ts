/**
 * Victory: fireworks, confetti, the heroes bouncing on a podium, the villain
 * turned good again and bouncing with them, and the recap: the words she read,
 * a card each, dealt as words alone, then turned over to their pictures one
 * after another, each word said as its card turns. It runs by itself (item
 * 214): nothing here is a question, so no press is waited for. After a short
 * look at the finished recap it fades and goes on to the victory scene
 * (EndingScene, item 027), where the villain says its own line, and THE END.
 */

import Phaser from 'phaser';

import { WORD_BY_ID, pictureFor } from '../../content/phonics/words';
import { narratorLine, wordLine } from '../../content/voice/ids';
import { startMusic } from '../audio/music';
import { voiceBus } from '../voice/VoiceBus';
import { sfxBoom, sfxRight, sfxVictory, sfxWhoosh } from '../audio/sfx';
import { DEPTH, FONT_COMIC, FONT_HEAVY, GAME_HEIGHT, GAME_WIDTH, RECAP_LOOK_MS } from '../config';
import { castArt, castFace, castScale, counterWord, countWin, episode, narrator, podiumCheer, podiumCheerRight, podiumSecond, villainSpec } from '../episode/Episode';
import { variant } from '../episode/lineVariants';
import { burst, fitImage, fitPicture, shockwave } from '../fx/juice';
import { SceneGen } from '../sceneGen';
import { TEX } from '../fx/textures';
import { Controls } from '../input/Controls';
import { startScene } from '../art/gate';
import { hookState } from '../hookState';
import { INK } from '../ui/banner';
import { Bubbles } from '../ui/Bubbles';
import { Caption, type KeepOut } from '../ui/Caption';
import { fitText } from '../ui/fitText';
import { recapWords } from '../rules/recap';
import type { SceneKey } from './keys';
import { openParent } from './ParentScene';

/** The recap's row of cards: along the bottom, a little smaller than full size. */
const CARD_Y = 628;
const CARD_SCALE = 0.82;
/** A recap card's picture room (the card is 130 x 170, its word under the picture). */
const CARD_PIC_MAX = { w: 120, h: 112 };
/** Where the dad who woke her cheers with an ally on the podium (M50): his feet, on the grass left of it, clear of the cards' row. */
const CHEER_SPOT = { x: 168, y: 546 };
/** Where the other dad cheers when he came in too (hunt 11, M70): on the grass right of the podium, the left spot's mirror. */
const CHEER_SPOT_RIGHT = { x: GAME_WIDTH - CHEER_SPOT.x, y: CHEER_SPOT.y };

/** The cards are dealt this far apart, and the last stands this long before the first turns over (ms). */
const DEAL = { gap: 70, look: 450 };

/** A recap card on the table, its word alone till it turns. */
interface Card {
  word: string;
  pic: string | null;
  box: Phaser.GameObjects.Container;
  back: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
}

/** A card's room at its biggest, for the caption to keep off. */
function cardBox(x: number): KeepOut {
  const w = 130 * CARD_SCALE * 1.12 + 12;
  const h = 170 * CARD_SCALE * 1.12 + 20;
  return { x: x - w / 2, y: CARD_Y - h / 2, w, h, weight: 8 };
}

export class VictoryScene extends Phaser.Scene {
  private controls!: Controls;
  /** The recap is fading out. */
  private leaving = false;
  private confetti: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private fireworks: Phaser.Time.TimerEvent | null = null;
  private runs = new SceneGen(this);
  /** The recap's cards: the caption keeps off them. */
  private cards: Phaser.GameObjects.Container[] = [];

  constructor() {
    super('Victory' satisfies SceneKey);
  }

  create(): void {
    const run = this.runs.begin();
    // Gone too once it is on its way out (F2 mid-recap): nothing more is said.
    const gone = () => run() || this.leaving;
    hookState.scene = 'Victory';
    countWin();
    // The battle's last state stays readable here, for tests asking how it ended.
    hookState.room = null;
    hookState.recap = [];
    hookState.recapDone = false;
    this.leaving = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (hookState.recapDone = false));
    this.cards = [];
    this.controls = new Controls(this);
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'room_victory').setDisplaySize(GAME_WIDTH, GAME_HEIGHT);
    // The recap cards light up as each word is said, so the box shows only
    // who says it; it keeps off the cards, the podium and the title.
    const keep = (o: { active: boolean; getBounds(): Phaser.Geom.Rectangle }, weight: number): KeepOut[] => {
      if (!o.active) return [];
      const b = o.getBounds();
      return [{ x: b.x, y: b.y, w: b.width, h: b.height, weight }];
    };
    const podium: Phaser.GameObjects.Image[] = [];
    let title: Phaser.GameObjects.Text | null = null;
    const caption = new Caption(this, {
      mode: (u) => (u.id.startsWith('word_') ? 'portrait' : undefined),
      // The cards weigh most: the closing lines' box sat over them (item 039); over the title is fine. At their
      // full size: one turning over is edge on, and the box settled under it (item 207).
      avoid: () => [...this.cards.filter((c) => c.active).map((c) => cardBox(c.x)), ...podium.flatMap((p) => keep(p, 2)), ...(title ? keep(title, 1) : [])],
    });
    new Bubbles(this);
    this.cameras.main.fadeIn(400, 255, 255, 255);

    this.confetti = this.add.particles(0, -20, TEX.square, {
      x: { min: 0, max: GAME_WIDTH },
      speedY: { min: 120, max: 260 },
      speedX: { min: -60, max: 60 },
      rotate: { min: 0, max: 360 },
      scale: { min: 0.6, max: 1.4 },
      lifespan: 5000,
      frequency: 25,
      tint: [0xff5ab4, 0xffd23f, 0x7ad9ff, 0x8aff8a, 0x9b5de5],
    }).setDepth(DEPTH.fx);

    this.fireworks = this.time.addEvent({
      delay: 650,
      loop: true,
      callback: () => {
        const x = Phaser.Math.Between(150, GAME_WIDTH - 150);
        const y = Phaser.Math.Between(80, 300);
        burst(this, x, y, { count: 70, speed: 420, gravity: 120, life: 1200, colors: [Phaser.Display.Color.RandomRGB().color, 0xffffff] });
        shockwave(this, x, y, 0xffffff, 120, 500);
        sfxBoom(1);
      },
    });

    // Everyone stands on a block of the podium in the art (item 039: they stood
    // in front of it, and her dad had the top step): she has the top one, her
    // ally the left, the villain, good again, the right.
    const blocks = { top: { x: 640, y: 450 }, left: { x: 405, y: 516 }, right: { x: 878, y: 528 } };
    // With no ally, the dad who woke her (and was there all along) has the left block.
    const second = podiumSecond();
    const places = [
      { id: episode.hero, at: blocks.top },
      ...(second ? [{ id: second, at: blocks.left }] : []),
      { id: episode.villain, at: blocks.right },
    ];
    places.forEach(({ id, at }, i) => {
      // Depth by feet, as in the rooms, so the speaker's glow sits under them.
      // Each as tall beside her as their size says (item 030: Scar just under her).
      const h = 150 * castScale(id);
      const img = fitImage(this.add.image(at.x, at.y, castArt(id)).setOrigin(0.5, 1), h * 0.95, h).setDepth(at.y);
      podium.push(img);
      caption.track(id, () => (img.active ? { x: img.x, y: at.y } : null));
      this.tweens.add({ targets: img, y: at.y - 30, duration: 300 + i * 40, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: img, scaleY: img.scaleY * 0.9, scaleX: img.scaleX * 1.08, duration: 300 + i * 40, yoyo: true, repeat: -1, delay: 300 + i * 40 });
    });
    // With an ally, the dad who woke her stands on the grass beside the podium,
    // cheering (hunt 10, M50): he is in the ending scene a moment later. No
    // block: quick little hops and squashes, a beat faster than the podium's.
    // The other dad, when he came in too, cheers on the right (hunt 11, M70).
    const cheers = [
      { id: podiumCheer(), at: CHEER_SPOT },
      { id: podiumCheerRight(), at: CHEER_SPOT_RIGHT },
    ];
    for (const { id: cheer, at } of cheers) {
      if (!cheer) continue;
      const h = 150 * castScale(cheer);
      const img = fitImage(this.add.image(at.x, at.y, castArt(cheer)).setOrigin(0.5, 1), h * 0.95, h).setDepth(at.y);
      podium.push(img);
      caption.track(cheer, () => (img.active ? { x: img.x, y: at.y } : null));
      this.tweens.add({ targets: img, y: at.y - 18, duration: 220, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: img, scaleY: img.scaleY * 0.92, scaleX: img.scaleX * 1.06, duration: 220, yoyo: true, repeat: -1, delay: 220 });
    }

    title = this.add
      .text(GAME_WIDTH / 2, 105, 'VICTORY!', { fontFamily: FONT_HEAVY, fontSize: '104px', color: '#ffd23f', stroke: '#5a1a7a', strokeThickness: 16 })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);
    title.setScale(0);
    this.tweens.add({ targets: title, scale: 1, duration: 600, ease: 'Elastic.easeOut' });

    sfxVictory();
    this.time.delayedCall(2200, () => startMusic('title'));
    void (async () => {
      const n = narrator();
      await voiceBus.say(narratorLine(n, variant('victory_1')));
      if (gone()) return;
      await this.recap(gone);
      if (gone()) return;
      await voiceBus.say(narratorLine(n, variant('victory_2')));
      if (gone()) return;
      hookState.recapDone = true;
      await this.wait(RECAP_LOOK_MS);
      if (gone()) return;
      this.toEnding();
    })();
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(ms, () => resolve()));
  }

  /** The fireworks stop, everything fades, and the victory scene opens. */
  private toEnding(): void {
    if (this.leaving) return;
    this.leaving = true;
    voiceBus.hush();
    this.fireworks?.remove();
    this.confetti?.stop();
    this.tweens.add({ targets: [...this.children.list], alpha: 0, duration: 450, ease: 'Sine.easeIn' });
    this.time.delayedCall(500, () => startScene(this, 'Ending'));
  }

  /**
   * The words she read this episode, dealt as words alone, all at once, so each
   * can be read before its turn; then one after another each turns over to its
   * picture and is said, the next as soon as it is. Shown, never counted: nothing
   * says "six words", and nobody judges a read, so nothing is recorded.
   * Order is the order she read them (episode.read); words show upper case.
   */
  private async recap(gone: () => boolean): Promise<void> {
    // Nine cards fit; which words stay when she read more: `recapWords`.
    const words = recapWords({
      read: episode.read,
      gift: episode.gift,
      moves: episode.moves ? [...episode.moves.part1, ...episode.moves.part2].map((c) => c.right) : [],
      counter: counterWord(),
      keys: (episode.house.plan ?? []).filter((p) => p.slot !== 'counter').map((p) => p.key),
    });
    if (!words.length) return;
    sfxWhoosh();
    const cards = words.map((w, i) => this.deal(w, i, words.length));
    await this.wait(words.length * DEAL.gap + DEAL.look);
    for (const card of cards) {
      if (gone()) return;
      await this.turnOver(card, gone);
    }
  }

  /** Card `i` of `n`, its word alone and big. */
  private deal(word: string, i: number, n: number): Card {
    const x = GAME_WIDTH / 2 + (i - (n - 1) / 2) * 132;
    const back = this.add.rectangle(0, 0, 130, 170, 0xfffaf0).setStrokeStyle(6, 0x5a4a8a);
    // Shrunk to the card if it is long (a name); never cut off.
    const label = fitText(this.add.text(0, 0, word.toUpperCase(), { fontFamily: FONT_COMIC, fontSize: '50px', color: INK }).setOrigin(0.5), 116, 60);
    // Along the bottom, in front of the podium's feet: in the middle of the
    // screen they hid the grown-ups' heads (item 039).
    // Over the dialogue box (DEPTH.hud + 5): the card being said is the highlighter.
    const box = this.add.container(x, CARD_Y, [back, label]).setDepth(DEPTH.hud + 6).setData('qaTarget', `card_${word}`).setScale(0);
    this.cards.push(box);
    this.tweens.add({ targets: box, scale: CARD_SCALE, duration: 300, delay: i * DEAL.gap, ease: 'Back.easeOut' });
    this.bobCard(box, 300 + i * 90);
    return { word, pic: this.pictureOf(word), box, back, label };
  }

  private bobCard(box: Phaser.GameObjects.Container, delay = 0): void {
    this.tweens.add({ targets: box, y: CARD_Y - 8, duration: 700, yoyo: true, repeat: -1, delay, ease: 'Sine.easeInOut' });
  }

  /** A card's turn: over to its picture, the word under it, lit gold and a little bigger while the word is said. */
  private async turnOver({ word, pic, box, back, label }: Card, gone: () => boolean): Promise<void> {
    const big = CARD_SCALE * 1.12;
    back.setStrokeStyle(10, 0xffd23f);
    this.tweens.killTweensOf(box);
    await new Promise<void>((resolve) => this.tweens.add({ targets: box, scaleX: 0, scaleY: big, duration: 110, onComplete: () => resolve() }));
    if (gone()) return;
    // A standing person or a wide picture by its own shape (M48: TUG was a thin band), inside the card above its word.
    if (pic) {
      box.add(fitPicture(this.add.image(0, -22, pic), 100, 100, CARD_PIC_MAX));
      label.setY(58);
      fitText(label.setScale(1).setFontSize(38), 120, 50);
    }
    hookState.recap.push({ word, picture: pic });
    this.tweens.add({ targets: box, scaleX: big, duration: 130, ease: 'Back.easeOut' });
    this.bobCard(box);
    sfxRight();
    burst(this, box.x, CARD_Y, { count: 30, speed: 300 });
    await voiceBus.say(wordLine(word));
    if (gone()) return;
    back.setStrokeStyle(6, 0x5a4a8a);
    this.tweens.add({ targets: box, scale: CARD_SCALE, duration: 200 });
  }

  /**
   * A recap word's picture: its own card (fetched key words and the counter
   * word are picture words too; move words have theirs, item 018), else the
   * counter-item card for a counter word without one, else none.
   */
  private pictureOf(w: string): string | null {
    const entry = WORD_BY_ID[w];
    if (entry && (entry.character || this.textures.exists(pictureFor(entry)))) return pictureFor(entry, castFace);
    if (this.textures.exists(`pic_${w}`)) return `pic_${w}`;
    const counter = villainSpec().counter;
    if (counter.word === w) return `item_${counter.id}`;
    return null;
  }

  override update(): void {
    this.controls.update();
    // Her buttons do nothing here; F2 (skip) goes on at any time.
    if (this.controls.dev('F2')) this.toEnding();
    // Not on the way out (item 089: back from the page, the whole recap played again).
    if (this.controls.dev('F9') && !this.leaving) openParent(this, { back: 'Victory' });
    this.controls.endFrame();
  }
}
