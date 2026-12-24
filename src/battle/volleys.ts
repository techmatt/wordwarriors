/**
 * The battle's volleys: the things she fetched
 * in the house flying out of her bag (`useAllFetched`, in beats by
 * `bagBeats`, src/episode/plans.ts: a room's words are one volley, opened by her picking the written word
 * of the one her partner asks for, item 209), and Charge the Spell's words, each its
 * runes and then the word itself (`useCharged`). Both parts' directors and the story fight call them; the
 * counter's reveal (beats.ts) finds its spot with `revealSpot` too.
 */

import Phaser from 'phaser';

import type { AbilitySpec } from '../../content/battle/types';
import { RUNE_BY_SOUND, runeArt } from '../../content/phonics/runes';
import { FETCH_BY_WORD } from '../../content/phonics/sentences';
import { letterSoundLine, wordLine } from '../../content/voice/ids';
import { voiceBus } from '../voice/VoiceBus';
import { sfxBoom, sfxSummon, sfxWhoosh } from '../audio/sfx';
import { DEPTH, FONT_COMIC, GAME_WIDTH, RUNE_SOUND_BEAT_MS } from '../config';
import { bagBeats, episode, throwPlan } from '../episode/Episode';
import { burst, fitImage, fitPicture, popIn, slowmo, speedLines } from '../fx/juice';
import { TEX } from '../fx/textures';
import type { ThrowAsk } from '../rules/volleys';
import { cast, type BattleWorld } from './abilities';
import type { BattleCalls } from './calls';
import { FLOOR_TOP, type Fighter } from './Fighter';
import type { BattleSim, BattleStats } from './sim';
import { INK } from '../ui/banner';
import { makeButtonDot } from '../ui/ButtonDot';
import { fitText } from '../ui/fitText';

/** A volley of fetched things (hunt 6, M28): its pictures this far apart over the bag, px. */
const VOLLEY_SPREAD = 136;
/** A word's plate: written big enough to read across the arena. */
const PLATE = { w: 126, h: 72, font: 46 };

/** A white move's banner is outlined in blue: white on white does not read. */
const bannerColor = (c: number): number => (c === 0xffffff ? 0x7ad9ff : c);

/** What the volleys use from the battle (BattleScene). */
export interface VolleyHost extends BattleWorld {
  readonly part: 1 | 2;
  readonly heroes: readonly Fighter[];
  readonly villain: Fighter;
  readonly fighters: readonly Fighter[];
  readonly sim: BattleSim;
  readonly stats: BattleStats;
  /** The names said aloud (item 206). */
  readonly calls: BattleCalls;
  wait(s: number): Promise<void>;
  /** `ms` of the page clock from now, for a silence she hears (BattleScene `waitHeard`, M83). */
  waitHeard(ms: number): Promise<void>;
  say(key: string): Promise<boolean>;
  guard<T>(p: Promise<T>): Promise<T>;
  /** Her green, or a few seconds without it (BattleScene): `word` is up for her to read. */
  herGreen(word: string): Promise<void>;
  /** The volley's word choice, the part's `n`-th: resolves once she has picked the right one. */
  throwChoice(ask: ThrowAsk, n: number): Promise<void>;
  readyThrows(asks: readonly ThrowAsk[]): void;
}

/** A thing on its way out of the bag, hanging in the air before it is used. */
interface Flying {
  word: string;
  pic: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
  x: number;
  y: number;
  scale: number;
}

/**
 * A word written on a plate at (`x`, `y`), for her to read before her green uses it (item 207), with the
 * green dot over it, shown by `ready` once a press counts; `down` takes both away.
 */
export function wordPlate(scene: Phaser.Scene, word: string, x: number, y: number): { ready(): void; down(): void } {
  const card = scene.add.rectangle(0, 0, PLATE.w, PLATE.h, 0xfffaf0).setStrokeStyle(6, 0x5a4a8a);
  const text = fitText(scene.add.text(0, 0, word.toUpperCase(), { fontFamily: FONT_COMIC, fontSize: `${PLATE.font}px`, color: INK }).setOrigin(0.5), PLATE.w - 14, PLATE.h - 8);
  const plate = scene.add.container(x, y, [card, text]).setDepth(DEPTH.fx + 9);
  popIn(scene, plate, 1, 0, 240);
  const dot = makeButtonDot(scene, x, y - PLATE.h / 2 - 34, 'green', 20).setDepth(DEPTH.fx + 9).setVisible(false);
  return {
    ready: () => void dot.setVisible(true),
    down: () => {
      dot.destroy();
      plate.destroy();
    },
  };
}

/**
 * Where a reveal `w` wide whose bottom edge sits `bottomGap` above her head
 * and reaches `ht` up can go, clear of every other fighter's body (item 034:
 * the bag over Julia's head hid a small ally standing just behind her). Over
 * her head when that is clear, else stepped sideways, away from the villain
 * first. Returns the reveal's bottom-centre.
 */
export function revealSpot(b: { readonly fighters: readonly Fighter[]; readonly villain: Fighter }, h: Fighter, w: number, ht: number, bottomGap: number): { x: number; y: number } {
  const others = b.fighters.filter((f) => f !== h && f.active && f.init.kind !== 'minion');
  const y = Math.max(ht + 12, h.top - bottomGap);
  const clear = (x: number) =>
    others.every((f) => f.x + f.bodyHalf < x - w / 2 || f.x - f.bodyHalf > x + w / 2 || f.y < y - ht || f.top > y);
  const away = h.x < b.villain.x ? -1 : 1;
  for (const dx of [0, 70, -70, 140, -140, 210, -210, 280, -280]) {
    const x = Phaser.Math.Clamp(h.cx + dx * away, w / 2 + 10, GAME_WIDTH - w / 2 - 10);
    if (clear(x)) return { x, y };
  }
  return { x: h.cx, y };
}

/** The last fetched beat's gap as a share of the others' (hunt 11, M62). */
const LAST_VOLLEY_SHARE = 0.6;

export class BattleVolleys {
  constructor(private readonly b: VolleyHost) {}

  /**
   * Every key word she fetched in the house, `gap` seconds apart: a room's words fly out of the
   * bag as one volley, the entry hall's two as well (item 207; hunt 6, M28: eight things took 34 s). Charge's
   * words not in the part its runes fire in: there each word lands after its own runes (`useCharged`).
   * Before each volley she picks one of its things by its word (item 209): that one flies first, the rest after it.
   */
  async useAllFetched(gap: number): Promise<void> {
    const beats = bagBeats(this.b.part);
    const asks = throwPlan(this.b.part, beats);
    this.b.readyThrows(asks);
    for (const [i, words] of beats.entries()) {
      const h = this.b.heroes[0];
      if (!h?.active || h.floored) return;
      const ask = asks[i];
      if (ask) await this.b.throwChoice(ask, i + 1);
      await this.useFetched(ask ? [ask.right, ...words.filter((w) => w !== ask.right)] : words);
      // The last beat's gap is short: the runes (or the move choice's own pause) come next (hunt 11, M62).
      await this.b.wait(i === beats.length - 1 ? gap * LAST_VOLLEY_SHARE : gap);
    }
  }

  /**
   * Charge the Spell's words (item 053), if they were charged for this part, one after the other: the word's
   * runes in spelling order, every one of them even if the other word shares it, and then the word itself as
   * its own bigger hit (Matt, item 207: "F-L-A-G, FLAG! V-E-T, VET!"). Each is written up first, and goes on
   * her green: she reads it before it is spelled, and the runes are not one long show.
   */
  async useCharged(gap: number): Promise<void> {
    const b = this.b;
    const c = episode.charged;
    if (!c || c.part !== b.part) return;
    const up = () => Boolean(b.heroes[0]?.active && !b.heroes[0].floored);
    if (!c.spells.length || !up()) return;
    // Each word is hers to read, then its runes' sounds: no power's name or taunt over them, nor cut off by them (hunt 15).
    const release = b.calls.hold();
    // Said first, so each rune's sound comes with its own stone, not under the next (item 069).
    await b.say('use_runes');
    for (const { word, runes } of c.spells) {
      if (up()) await this.readFirst(word);
      for (const sound of runes) if (up()) await this.fireRune(sound, gap);
      if (up()) await this.landWord(word);
    }
    release();
  }

  /** A charged word, written over her hero's head till her green. */
  private async readFirst(word: string): Promise<void> {
    const b = this.b;
    const spot = revealSpot(b, b.heroes[0]!, PLATE.w, PLATE.h + 60, 10);
    const plate = wordPlate(b.stage, word, spot.x, spot.y - PLATE.h / 2);
    plate.ready();
    await b.herGreen(word);
    plate.down();
  }

  /**
   * One rune: its stone pops up over her hero with its picture letter (`runeArt`), its sound is said (never
   * captioned), and her hero fires the rune's move (content/phonics/runes.ts) at a little over normal power,
   * so eight of them (two words of up to four sounds) neither end the fight nor run it long (expectFightLength).
   */
  private async fireRune(sound: string, gap: number): Promise<void> {
    const b = this.b;
    const scene = b.stage;
    const rune = RUNE_BY_SOUND[sound];
    const h = b.heroes[0]!;
    if (!rune) return;
    const color = rune.move.color;
    const spot = revealSpot(b, h, 110, 110, 10);
    const at = { x: spot.x, y: spot.y - 55 };
    const stone = fitImage(scene.add.image(at.x, at.y, 'prop_rune_stone'), 100, 100).setDepth(DEPTH.fx + 6);
    // Its picture letter (item 103), as on the Charge room's stone.
    const letter = fitImage(scene.add.image(at.x, at.y, runeArt(sound)), 84, 84).setDepth(DEPTH.fx + 7);
    popIn(scene, stone, stone.scale, 0, 220);
    popIn(scene, letter, letter.scale, 60, 220);
    sfxSummon();
    burst(scene, at.x, at.y, { count: 40, speed: 340, texture: TEX.star, colors: [color, 0xffffff, 0xffd23f] });
    const heard = b.guard(voiceBus.say(letterSoundLine(sound)));
    // The gap runs from the stone's sound, so back to back is `gap` apart, not the 0.3 s below as well.
    const gapDone = b.wait(gap);
    await b.wait(0.3);
    b.banner(`${sound.toUpperCase()}!`, bannerColor(color), true);
    speedLines(scene, at.x, at.y, color, 400);
    h.castFrom = at;
    cast(b, h, rune.move, b.villain, 1.3);
    // Back to back, the next rune may already cast from its own stone: clear only this one's (item 144).
    b.after(700, () => h.castFrom === at && (h.castFrom = null));
    b.stats.abilitiesFired++;
    b.stats.runesFired++;
    scene.tweens.add({
      targets: [stone, letter],
      scale: 0,
      alpha: 0,
      delay: 350,
      duration: 260,
      ease: 'Back.easeIn',
      onComplete: () => {
        stone.destroy();
        letter.destroy();
      },
    });
    // What comes next waits for this one's sound and a beat after it (hunt 12, M83: back to back the word's
    // sounds ran together), as well as the gap (RUNE_GAP: hunt 11, M62). The beat on the page clock from the
    // clip's end, not the battle's frame clock, which ran it 185 to 225 ms (item 197).
    const beatDone = heard.then(() => b.waitHeard(RUNE_SOUND_BEAT_MS));
    await Promise.all([beatDone, gapDone]);
  }

  /**
   * The word its runes have just spelled lands (item 207): its picture pops up big where they were, its name
   * is said and on the banner, and her hero fires the word's own ability harder than anything out of the bag.
   */
  private async landWord(word: string): Promise<void> {
    const b = this.b;
    const scene = b.stage;
    const h = b.heroes[0]!;
    const item = FETCH_BY_WORD[word];
    if (!item) return;
    const color = item.ability.color;
    const spot = revealSpot(b, h, 170, 170, 10);
    const at = { x: spot.x, y: spot.y - 85 };
    const pic = fitPicture(scene.add.image(at.x, at.y, `pic_${word}`), 165, 165).setDepth(DEPTH.fx + 8);
    const ps = pic.scale;
    popIn(scene, pic, ps, 0, 240);
    const halo = scene.add.image(at.x, at.y, TEX.glow).setTint(0xfff3a0).setScale(3.2).setBlendMode(Phaser.BlendModes.ADD).setDepth(FLOOR_TOP - 4);
    scene.tweens.add({ targets: halo, scale: 4.4, alpha: 0.6, duration: 400, yoyo: true, repeat: 1, onComplete: () => halo.destroy() });
    sfxBoom(2);
    burst(scene, at.x, at.y, { count: 90, speed: 520, texture: TEX.star, colors: [0xfff3a0, color, 0xffffff] });
    b.banner(`${word.toUpperCase()}!`, bannerColor(color), true);
    const heard = b.guard(voiceBus.say(wordLine(word)));
    await b.wait(0.4);
    if (h.active && !h.floored) {
      slowmo(scene, 0.4, 600);
      speedLines(scene, at.x, at.y, color, 600);
      this.fire(h, at, item.ability, 2.2);
    }
    scene.tweens.add({ targets: pic, x: b.villain.cx, y: b.villain.cy, scale: ps * 0.6, alpha: 0, delay: 350, duration: 450, ease: 'Quad.easeIn', onComplete: () => pic.destroy() });
    // The next word's first rune keeps clear of this one's name.
    await Promise.all([heard.then(() => b.waitHeard(RUNE_SOUND_BEAT_MS)), b.wait(0.9)]);
  }

  /**
   * Her hero fires `ability` out of the picture at `from`, not out of her: a volley of big caps hid her (item
   * 034). A word she read, so the villain is open to it and its status lands.
   */
  private fire(h: Fighter, from: { x: number; y: number }, ability: AbilitySpec, mult: number): void {
    const b = this.b;
    h.castFrom = from;
    b.sim.openVillain();
    cast(b, h, { ...ability, sure: true }, b.villain, mult);
    // A volley's next picture may have taken over as the bolts' source: clear only this one.
    b.after(900, () => h.castFrom === from && (h.castFrom = null));
    b.stats.abilitiesFired++;
    b.stats.itemsUsed++;
  }

  /**
   * Fetched things, one beat: her bag pops up over her hero, and each thing's picture jumps out of it, a big
   * "THE NET!" banner and its name said, and her hero fires the item's own ability. The first is the one she
   * has just picked by its word (item 209: no picture till then); the next is on its way out as each lands.
   * Summon items (hens, the dog) fight on her side.
   */
  private async useFetched(items: string[]): Promise<void> {
    const b = this.b;
    const scene = b.stage;
    const h = b.heroes[0];
    if (!items.length || !h?.active || h.floored) return;
    // The bag: pops in over her head, or beside it, where it hides nobody; the things then stand 110 above
    // it, a volley's spread across a fan as wide as theirs.
    const fan = VOLLEY_SPREAD * (items.length - 1);
    const spot = revealSpot(b, h, 150 + fan, 86 + 110 + 72, 7);
    const bag = fitImage(scene.add.image(spot.x, spot.y - 43, 'prop_bag'), 86, 86).setDepth(DEPTH.fx + 5);
    popIn(scene, bag, bag.scale, 0, 260);
    sfxWhoosh();
    const out = (i: number) => this.jumpOut(items[i]!, bag, bag.x + (i - (items.length - 1) / 2) * VOLLEY_SPREAD, i > 0);
    let next: Promise<Flying> | null = out(0);
    for (let i = 0; next; i++) {
      const f: Flying = await next;
      const up = h.active && !h.floored;
      next = up && i + 1 < items.length ? out(i + 1) : null;
      if (up) await this.useItem(f, h);
      else {
        f.pic.destroy();
        f.halo.destroy();
      }
    }
    scene.tweens.add({ targets: bag, scale: 0, delay: 200, duration: 250, ease: 'Back.easeIn', onComplete: () => bag.destroy() });
  }

  /**
   * One fetched thing's picture jumps out of the bag to `x`: resolves 0.45 s on, as it hangs there. `squash`: the
   * bag squashes as it goes; not for the first, which comes as the bag itself pops in (its scale still nothing).
   */
  private async jumpOut(word: string, bag: Phaser.GameObjects.Image, x: number, squash: boolean): Promise<Flying> {
    const b = this.b;
    const scene = b.stage;
    const color = FETCH_BY_WORD[word]!.ability.color;
    const y = bag.y - 110;
    if (squash) scene.tweens.add({ targets: bag, scaleX: bag.scaleX * 1.3, scaleY: bag.scaleY * 0.7, duration: 90, yoyo: true });
    const pic = fitPicture(scene.add.image(bag.x, bag.y, `pic_${word}`), 120, 120).setDepth(DEPTH.fx + 6);
    const ps = pic.scale;
    pic.setScale(0.2 * ps);
    scene.tweens.add({ targets: pic, x, y, scale: ps * 1.2, duration: 380, ease: 'Back.easeOut' });
    // The glow behind the fighters, so it never washes one out.
    const halo = scene.add.image(x, y, TEX.glow).setTint(0xfff3a0).setScale(2.4).setBlendMode(Phaser.BlendModes.ADD).setDepth(FLOOR_TOP - 4);
    scene.tweens.add({ targets: halo, scale: 3.4, alpha: 0.6, duration: 400, yoyo: true, repeat: 1 });
    sfxSummon();
    burst(scene, x, y, { count: 50, speed: 380, colors: [0xfff3a0, color, 0xffffff] });
    await b.wait(0.45);
    return { word, pic, halo, x, y, scale: ps };
  }

  /** The thing hanging over the bag is really used: its name, big, and its ability. Resolves once its name is said. */
  private async useItem({ word, pic, halo, x, y, scale }: Flying, h: Fighter): Promise<void> {
    const b = this.b;
    const scene = b.stage;
    const item = FETCH_BY_WORD[word]!;
    const color = item.ability.color;
    b.banner(`THE ${word.toUpperCase()}!`, bannerColor(color), true);
    // Its name said as it lands: she has read it, or heard it in the hall.
    const heard = b.guard(voiceBus.sayNext(wordLine(word)));
    slowmo(scene, 0.4, 700);
    speedLines(scene, x, y, color, 600);
    this.fire(h, { x, y }, item.ability, 1.8);
    // The picture flies off towards the villain and fades.
    scene.tweens.add({ targets: pic, x: b.villain.cx, y: b.villain.cy, scale: scale * 0.6, alpha: 0, delay: 300, duration: 500, ease: 'Quad.easeIn', onComplete: () => pic.destroy() });
    scene.tweens.add({ targets: halo, alpha: 0, delay: 300, duration: 400, onComplete: () => halo.destroy() });
    await Promise.all([heard, b.wait(0.35)]);
  }
}
