/**
 * Charge the Spell: a side room where she says letter SOUNDS with the helper,
 * then casts the word they spell. Her real gap is sounds (she knows the names).
 *
 * A visit is CHARGE.words rounds, a word each (src/rules/charge.ts: 3-4
 * sound units, every one a rune). The round's word is shown at the top from
 * its start, one slot per unit. Matt's shape for a round (item 207), each sound
 * heard twice and never a third time:
 *
 * 1. The helper says all the word's sounds, in order, alone, each slot lit as
 *    its sound plays (a beat between them, never blended, never the word).
 * 2. Each rune lights on the altar in turn (its slot at the top pulses); the
 *    helper shows its gesture (Jolly Phonics style, content/phonics/runes.ts)
 *    and its sound is said once more, with her ("Say it with me!" on the
 *    visit's first rune only), then a short beat (CHARGE.withMeMs) and the rune
 *    fires into its slot. Nothing is pressed per rune: Matt found the per-rune
 *    presses slow and frustrating (item 059).
 * 3. The whole word lights and she presses green once to cast it: at once the
 *    word is said and its picture flies into her bag. With no press it casts
 *    itself after CHARGE.castMs (dad lock holds that).
 *
 * Nobody judges what she says (no Dad buttons, item 207), so the sounds and the
 * word are recorded as modelled (`progress.model`), never as her reads; the
 * word is a battle item all the same (`episode.fetched`).
 *
 * Each charged rune becomes a move her hero fires in the next battle
 * (`episode.charged`, `useCharged` in src/battle/volleys.ts).
 *
 * Speech rule: letter SOUNDS only, each its own `letter_<x>_sound` line, never
 * captioned (the rune lights instead); the word itself only as it is cast.
 */

import Phaser from 'phaser';

import { RUNE_BY_SOUND, runeArt, type GestureMotion } from '../../content/phonics/runes';
import { letterSoundLine, narratorLine, wordLine } from '../../content/voice/ids';
import { variant } from '../episode/lineVariants';
import { voiceBus } from '../voice/VoiceBus';
import { sfxBoom, sfxRight, sfxSelect, sfxSummon, sfxWhoosh, sfxZap } from '../audio/sfx';
import { CHARGE, DEPTH, FONT_COMIC, GAME_WIDTH, RUNE_SOUND_BEAT_MS, SOUND_GAP_MS } from '../config';
import { castFace, currentStep, episode, helper, narrator, type Slot, type Step } from '../episode/Episode';
import { bob, burst, fitImage, fitPicture, floatText, popIn, pulse, punch, settle, shake, shockwave, squash } from '../fx/juice';
import { TEX } from '../fx/textures';
import { dadLock } from '../input/dadLock';
import type { ChargePlan, ChargeWord } from '../rules/charge';
import { progress } from '../state/progress';
import type { RoomInfo } from '../hookState';
import { Bag } from '../ui/Bag';
import { makeButtonDot } from '../ui/ButtonDot';
import type { KeepOut } from '../ui/Caption';
import { voiceBank } from '../voice/VoiceBank';
import type { Spot } from '../world/RoomScene';
import { ARRIVE_MS, HouseSideRoom, INK, LIT, sidePlan } from '../world/SideRoom';
import type { SceneKey } from './keys';

/**
 * `sounds`: the helper says all the round's sounds first (item 140).
 * `prompt`: a rune is lit and its sound is said with her. `sayback`: the beat
 * after it, her voice finishing. `charging`: the rune flies to its slot.
 * `cast`: every rune charged, her green casts the word. `casting`: its payoff.
 * `done`: back to the hub.
 */
type Phase = 'sounds' | 'prompt' | 'sayback' | 'charging' | 'cast' | 'casting' | 'done';

const ALTAR = { x: GAME_WIDTH / 2 + 60, y: 600, w: 340, h: 250 };
/** The rune stands on the altar's top. */
const RUNE = { x: ALTAR.x, y: 330, size: 200 };
/** The picture letter on the stone's face (item 103): big enough that its letter reads at a glance. */
const LETTER = 150;
/** The helper stands at the altar's left and performs the gestures there. */
const HELPER = { x: ALTAR.x - 330, y: 620 };
/**
 * The word at the top: her face, then a slot per sound unit; its picture shows at the right once cast.
 * Below the bag's row of fetched things (hunt 11): at y 78 the bar sat over the row from its sixth thing
 * (the warm-up's and four of the word machine's, then the first word's here), hiding them under the plate.
 */
const BAR = { x: GAME_WIDTH / 2, y: 160, slot: 104, gap: 14 };
const PICTURE = 120;

/** The word's bar at its full size, for a word of `n` sound units: its plate, her face card on it (makeBar). */
function barBox(n: number): Phaser.Geom.Rectangle {
  const w = n * BAR.slot + (n - 1) * BAR.gap + 150;
  const h = BAR.slot + 24;
  return new Phaser.Geom.Rectangle(BAR.x + 20 - w / 2, BAR.y - h / 2, w, h);
}
/**
 * The quiet around each rune, in ms (item 207 trimmed them again; the sounds themselves are not here).
 * `lead`: the gesture before its sound; `fly`: the rune into its slot; `sounds`: after the round's sounds up front, with
 * `lead` 250 ms between the helper's last sound and the first with her, the battle runes' beat (Matt; at 150 ms TOP's P
 * ran into the T that starts its runes, hunt 15).
 */
const RUNE_BEATS = { lead: 60, fly: 200, sounds: RUNE_SOUND_BEAT_MS - 60 };
/** The cast dot's place, over the altar's empty top. */
const CAST_DOT = { x: ALTAR.x, y: RUNE.y + 30 };

export class ChargeRoom extends HouseSideRoom {
  /** Nothing to walk to here: no stick hint (item 059 review). */
  protected override walking = false;
  private plan!: ChargePlan;
  /** The round on now (item 140: a word each; `round` is the hooks' label); `index` the rune lit in it. */
  private wordIndex = 0;
  private index = 0;
  private phase: Phase = 'sounds';
  private finished = false;
  /** Scene time at the start of the visit (-1 until the first frame), for the tests' `elapsedMs`. */
  private startedAt = 0;
  /** The cast line said this visit: yellow says the same words again. */
  private castLine = 'charge_cast';
  /** The timed beat running now (after a rune's sound, or before the word casts itself): its time left (it stands still under dad lock). */
  private beat: { left: number; done: () => void } | null = null;
  private altar!: Phaser.GameObjects.Image;
  private stone!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Image;
  /** The rune's picture letter (`runeArt`) on the stone; `runeScale` its fitted scale. */
  private runePic!: Phaser.GameObjects.Image;
  private runeScale = 1;
  private friend!: Phaser.GameObjects.Image;
  private bar!: Phaser.GameObjects.Container;
  private bag!: Bag;
  private barSlots: Phaser.GameObjects.Rectangle[] = [];
  private barTexts: Phaser.GameObjects.Text[] = [];
  /** The pulse on the slot of the rune lit now. */
  private slotPulse: Phaser.Tweens.Tween | null = null;
  /** The green dot over the altar while the word waits for her cast. */
  private castDot: Phaser.GameObjects.Container | null = null;
  /** The gesture playing now, to stop it at once when the room moves on. */
  private stopGesture: (() => void) | null = null;
  /** The helper's scale at rest: every gesture's squash starts and ends there. */
  private friendScale = { x: 1, y: 1 };

  constructor() {
    super('ChargeRoom' satisfies SceneKey);
  }

  override init(data: { step?: Step; slot?: Slot }): void {
    super.init(data);
    const p = sidePlan('ChargeRoom', this.slot, 'charge');
    this.plan = p.charge;
    this.roomId = p.room;
    // Back from the parent page (F9) mid-visit: on from the first word not yet cast, its first rune not yet charged, or its cast.
    const left = this.plan.rounds.findIndex((r) => !episode.read.includes(r.word));
    this.finished = left < 0 || episode.house.done.includes(this.slot);
    this.wordIndex = left < 0 ? this.plan.rounds.length - 1 : left;
    const at = episode.charged?.at;
    this.index = at?.word === this.cur.word ? Math.min(at.index, this.cur.runes.length) : 0;
    this.phase = 'sounds';
    this.castLine = 'charge_cast';
    this.flow++;
    this.stopGesture = null;
    this.castDot = null;
    this.beat = null;
    this.barSlots = [];
    this.barTexts = [];
    this.slotPulse = null;
  }

  /** This round's word, its units and runes. */
  private get cur(): ChargeWord {
    return this.plan.rounds[this.wordIndex]!;
  }

  private get lastRound(): boolean {
    return this.wordIndex >= this.plan.rounds.length - 1;
  }

  private get rune(): string {
    return this.cur.runes[this.index] ?? '';
  }

  private get allCharged(): boolean {
    return this.index >= this.cur.runes.length;
  }

  /** The rune and the word are what she watches: the box keeps off both. */
  protected override keepOut(): KeepOut[] {
    const out = super.keepOut();
    for (const o of [this.stone, this.friend]) {
      if (!o?.active) continue;
      const b = o.getBounds();
      out.push({ x: b.x, y: b.y, w: b.width, h: b.height, weight: o === this.friend ? 4 : 8 });
    }
    // The bar at its full size: a new round's pops in from nothing, and its bounds then are nothing, so the box
    // would take the top over the new word.
    if (this.bar?.active) {
      const b = barBox(this.cur.units.length);
      out.push({ x: b.x, y: b.y, w: b.width, h: b.height, weight: 8 });
    }
    return out;
  }

  protected build(): void {
    this.floor.setTo(80, 420, GAME_WIDTH - 160, 260);
    // The villain's mess keeps off the word's bar and the picture beside it (hunt 11: a wall decal showed through
    // its see-through cells, behind the letter she was sounding), the altar, the helper and her; and its floor
    // pieces keep to the upper floor (in the boulder yard the bottom of the floor is the stream).
    const widest = Math.max(...this.plan.rounds.map((r) => r.units.length));
    const bar = barBox(widest);
    const avoid = [
      new Phaser.Geom.Rectangle(bar.x, bar.y, bar.width + PICTURE + 60, bar.height),
      new Phaser.Geom.Rectangle(ALTAR.x - ALTAR.w / 2, RUNE.y - RUNE.size / 2, ALTAR.w, ALTAR.y + ALTAR.h / 2 - (RUNE.y - RUNE.size / 2)),
      new Phaser.Geom.Rectangle(HELPER.x - 80, HELPER.y - 170, 160, 190),
      new Phaser.Geom.Rectangle(ALTAR.x - ALTAR.w / 2 - 130, ALTAR.y - 150, 160, 190),
    ];
    this.houseMood(avoid, new Phaser.Geom.Rectangle(80, 420, GAME_WIDTH - 160, 160));
    // She stands beside the altar from the start: nothing to walk to or press. Clear of its
    // footprint (item 069: 20 px inside it, the altar was drawn over her arm and dress all round).
    this.enter(ALTAR.x - ALTAR.w / 2 - 50, Math.min(this.spec.entry.y, this.floor.bottom - 10));

    // The helper beside the altar, who performs the gestures.
    this.friend = this.castSprite(helper(), HELPER.x, HELPER.y).setDepth(HELPER.y);
    this.friendScale = { x: this.friend.scaleX, y: this.friend.scaleY };
    this.caption.track(helper(), () => (this.friend.active ? { x: this.friend.x, y: this.friend.y } : null));
    bob(this, this.friend, 4, 1300);

    this.altar = this.art('prop_rune_altar', ALTAR.w, ALTAR.h, ALTAR.x, ALTAR.y).setDepth(ALTAR.y);
    popIn(this, this.altar, this.altar.scale);
    this.glow = this.add.image(RUNE.x, RUNE.y, TEX.glow).setDepth(ALTAR.y - 2).setScale(2.6).setAlpha(0).setTint(0xb28dff).setBlendMode(Phaser.BlendModes.ADD);
    this.stone = fitImage(this.add.image(RUNE.x, RUNE.y, 'prop_rune_stone'), RUNE.size, RUNE.size).setDepth(ALTAR.y - 1).setVisible(false);
    // Back from the grown-ups page with every rune charged there is no rune at the index: the
    // word's first stands in (hunt 7: 'm' did, not loaded for a word with no M, so "art: not ready").
    this.runePic = this.add.image(RUNE.x, RUNE.y, runeArt(this.rune || this.cur.runes[0]!)).setDepth(ALTAR.y).setVisible(false);
    this.makeBar();
    this.bag = new Bag(this);
    for (const r of this.plan.rounds) void voiceBank.ensure(wordLine(r.word));

    this.locked = true;
    // Set on the first frame: in build() the scene clock has not caught up with the game's yet.
    this.startedAt = -1;
    if (this.finished) {
      this.phase = 'done';
      this.backToHubSoon();
      return;
    }
    const f = this.flow;
    void (async () => {
      await this.wait(ARRIVE_MS);
      if (f !== this.flow) return;
      await this.startRound(false);
    })();
  }

  /**
   * A round starts: its word at the top (`fresh`: the round before it is
   * done, so its word takes the bar), all its sounds said first (item 140),
   * then its runes one by one. Back mid-round (the parent page): straight on
   * from the rune she was on, or the cast.
   */
  private async startRound(fresh: boolean): Promise<void> {
    const f = ++this.flow;
    this.phase = 'sounds';
    if (fresh) {
      this.slotPulse?.stop();
      this.slotPulse = null;
      this.tweens.killTweensOf(this.bar);
      this.bar.destroy();
      this.barSlots = [];
      this.barTexts = [];
      this.makeBar();
      popIn(this, this.bar, 1);
    }
    if (this.index === 0) {
      sfxSummon();
      squash(this, this.altar, this.altar.scaleX, this.altar.scaleY, 0.12);
      burst(this, ALTAR.x, ALTAR.y - ALTAR.h * 0.8, { count: 50, speed: 360, texture: TEX.star, colors: [0xb28dff, 0xffd23f, 0xffffff] });
      shockwave(this, ALTAR.x, ALTAR.y - ALTAR.h * 0.6, 0xb28dff, 220);
      // A later round's new word pops in with the summon and goes straight to its sounds (hunt 11, M61, item 144:
      // "Here comes another spell!" went, dead time before them; the bar, the burst and the summon say it).
      // The bar's pop-in (380 ms) is over before its first slot lights with a sound.
      if (fresh) {
        await this.wait(400);
        if (f !== this.flow) return;
      }
      await this.sayAllSounds(f);
      if (f !== this.flow) return;
    }
    if (this.allCharged) await this.askCast();
    else await this.lightRune();
  }

  /**
   * Item 140: the word's sounds, all of them in order, straight away: each
   * slot lights as its sound plays, a beat between them (never blended, never
   * the word itself), then the slots go dim again for the runes.
   */
  private async sayAllSounds(f: number): Promise<void> {
    this.phase = 'sounds';
    this.locked = true;
    this.round = `charge:sounds:${this.cur.word}`;
    const runes = this.cur.runes;
    for (let k = 0; k < runes.length; k++) {
      if (f !== this.flow) return;
      const r = this.barSlots[k]!;
      const t = this.barTexts[k]!;
      r.setStrokeStyle(6, 0xffd23f, 1);
      t.setAlpha(1);
      for (const o of [r, t]) pulse(this, o, 1, 1.2, 180);
      await this.say(letterSoundLine(runes[k]!));
      r.setStrokeStyle(3, 0xffffff, 0.7);
      t.setAlpha(0.55);
      if (k < runes.length - 1) await this.wait(SOUND_GAP_MS);
    }
    await this.wait(RUNE_BEATS.sounds);
  }

  /** Her face, then the round's word, a slot per sound unit (its letters dim until charged); slots charged this round are lit. */
  private makeBar(): void {
    const n = this.cur.units.length;
    const w = n * BAR.slot + (n - 1) * BAR.gap;
    const x0 = -w / 2 + BAR.slot / 2 + 40;
    const parts: Phaser.GameObjects.GameObject[] = [];
    const plate = this.add.rectangle(20, 0, w + 150, BAR.slot + 24, 0x1a1030, 0.6).setStrokeStyle(4, 0xffd23f, 0.9);
    parts.push(plate);
    const face = fitImage(this.add.image(x0 - BAR.slot - 6, 0, castFace(episode.hero)), BAR.slot * 0.8, BAR.slot * 0.8);
    parts.push(face);
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (BAR.slot + BAR.gap);
      const r = this.add.rectangle(x, 0, BAR.slot, BAR.slot, 0x000000, 0.45).setStrokeStyle(3, 0xffffff, 0.7);
      const unit = this.cur.units[i]!;
      const t = this.add
        .text(x, 0, unit.toUpperCase(), { fontFamily: FONT_COMIC, fontSize: unit.length > 1 ? '54px' : '72px', color: '#ffffff', stroke: '#1a1030', strokeThickness: 6 })
        .setOrigin(0.5)
        .setAlpha(0.55);
      this.barSlots.push(r);
      this.barTexts.push(t);
      parts.push(r, t);
    }
    this.bar = this.add.container(BAR.x, BAR.y, parts).setDepth(DEPTH.hud);
    for (let i = 0; i < Math.min(this.index, n); i++) this.fillSlot(i, false);
  }

  private slotPos(i: number): { x: number; y: number } {
    const r = this.barSlots[i]!;
    return { x: this.bar.x + r.x, y: this.bar.y + r.y };
  }

  /** The slot of the rune lit now pulses, so she sees where it goes in the word. */
  private markSlot(i: number): void {
    this.slotPulse?.stop();
    this.slotPulse = null;
    this.barSlots.forEach((r, k) => {
      settle(this, r, 1);
      if (k === i) r.setStrokeStyle(6, 0xffd23f, 1);
    });
    const r = this.barSlots[i];
    if (!r) return;
    this.barTexts[i]?.setAlpha(1);
    this.slotPulse = this.tweens.add({ targets: r, scale: 1.12, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** A slot takes its rune: the move's color, its letters lit. */
  private fillSlot(i: number, fresh: boolean): void {
    const r = this.barSlots[i];
    const t = this.barTexts[i];
    if (!r || !t) return;
    if (fresh && this.slotPulse) {
      this.slotPulse.stop();
      this.slotPulse = null;
      settle(this, r, 1);
    }
    const color = RUNE_BY_SOUND[this.cur.runes[i] ?? '']?.move.color ?? 0xffd23f;
    r.setFillStyle(color, 1).setStrokeStyle(4, 0xffffff, 1);
    t.setColor(INK).setStroke('#ffffff', 6).setAlpha(1);
    if (fresh) {
      popIn(this, t, 1);
      pulse(this, r, 1, 1.3, 140);
    }
  }

  /** Nothing to walk to: the room runs itself until the cast. */
  protected choose(_spot: Spot): void {}

  /** The word's next rune lights on the altar; the helper shows its gesture and its sound is said with her; a beat; it charges. */
  private async lightRune(): Promise<void> {
    const sound = this.rune;
    const f = ++this.flow;
    this.round = `charge:${this.index}:${sound}`;
    this.phase = 'prompt';
    this.locked = true;
    this.markSlot(this.index);
    this.runePic.setTexture(runeArt(sound)).clearTint().setAlpha(1).setVisible(true);
    this.runeScale = fitImage(this.runePic, LETTER, LETTER).scale;
    this.stone.setVisible(true).clearTint();
    popIn(this, this.stone, this.stone.scale);
    popIn(this, this.runePic, this.runeScale, 120);
    this.tweens.killTweensOf(this.glow);
    this.glow.setAlpha(0.5).setScale(2.6);
    this.tweens.add({ targets: this.glow, alpha: 0.85, scale: 3.1, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    sfxZap();
    burst(this, RUNE.x, RUNE.y, { count: 40, speed: 280, colors: [0xb28dff, 0xffffff] });
    // "Say it with me!" on the visit's first rune only (Matt, item 207).
    await this.gesture(sound, f, this.wordIndex === 0 && this.index === 0);
    if (f !== this.flow) return;
    // The rune glows a moment longer: her voice finishes after the helper's.
    this.phase = 'sayback';
    settle(this, this.runePic, this.runeScale);
    await this.waitUnlocked(CHARGE.withMeMs);
    if (f !== this.flow) return;
    await this.charge();
  }

  /** `ms` of scene time, paused under dad lock (a timed wait for her waits while Dad holds the game); counted in update(). */
  private waitUnlocked(ms: number): Promise<void> {
    return this.guard(
      new Promise<void>((resolve) => {
        this.beat = { left: ms, done: resolve };
      }),
    );
  }

  /**
   * The helper performs the rune's gesture: they bob and squash in its
   * rhythm while its glyph does the action beside them, and say the sound
   * (the rune lit while it plays); `withMe`: "Say it with me!" first.
   */
  private async gesture(sound: string, f: number, withMe: boolean): Promise<void> {
    const r = RUNE_BY_SOUND[sound];
    if (!r) return;
    // One gesture at a time, from the helper's rest scale.
    this.stopGesture?.();
    // On the helper's far side from her (hunt 10: on the near side it sat on her face as the sound played);
    // 150 px keeps even the widest action ('fly', 160 px each way) off her, and on screen.
    const at = { x: this.friend.x - 150, y: this.friend.y - this.friend.displayHeight * 0.6 };
    const prop = this.add.text(at.x, at.y, r.gesture.glyph, { fontSize: '84px', padding: { top: 14, bottom: 6 } }).setOrigin(0.5).setDepth(DEPTH.sparkles);
    popIn(this, prop, 1);
    const moves = this.motion(prop, r.gesture.motion, at);
    const { x: fx, y: fy } = this.friendScale;
    this.friend.setScale(fx, fy);
    const beat = this.tweens.add({ targets: this.friend, scaleX: fx * 1.06, scaleY: fy * 0.94, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const stop = () => {
      if (this.stopGesture === stop) this.stopGesture = null;
      beat.stop();
      this.friend.setScale(fx, fy);
      for (const t of moves) t.stop();
      this.tweens.killTweensOf(prop);
      this.tweens.add({ targets: prop, scale: 0, alpha: 0, duration: 220, onComplete: () => prop.destroy() });
    };
    this.stopGesture = stop;
    // A beat of the action before the sound, so she sees it.
    await this.wait(RUNE_BEATS.lead);
    if (withMe && f === this.flow) await this.narrate('charge_with_me');
    if (f === this.flow) await this.saySound(sound);
    if (this.stopGesture === stop) stop();
  }

  /** The glyph's action, by bob, squash, scale and path; returns its tweens so the gesture can stop them. */
  private motion(prop: Phaser.GameObjects.Text, m: GestureMotion, at: { x: number; y: number }): Phaser.Tweens.Tween[] {
    const t = (cfg: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'>) => this.tweens.add({ targets: prop, ...cfg });
    switch (m) {
      case 'weave':
        return [t({ x: at.x + 70, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }), t({ y: at.y - 24, duration: 220, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })];
      case 'fly':
        prop.x = at.x - 160;
        return [t({ x: at.x + 160, duration: 1100, repeat: -1, ease: 'Sine.easeInOut', yoyo: true }), t({ y: at.y - 30, duration: 550, yoyo: true, repeat: -1 })];
      case 'bounce':
        return [t({ x: at.x + 90, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }), t({ y: at.y - 50, duration: 210, yoyo: true, repeat: -1, ease: 'Quad.easeOut' })];
      case 'pulse':
        return [t({ scale: 1.3, duration: 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })];
      case 'shake':
        return [t({ x: at.x + 10, duration: 60, yoyo: true, repeat: -1 })];
      case 'blink':
        return [t({ alpha: 0.15, duration: 280, yoyo: true, repeat: -1, ease: 'Stepped' })];
      case 'puff':
        return [t({ scale: 1.4, duration: 500, yoyo: true, repeat: -1, ease: 'Quad.easeOut' })];
      case 'climb':
        prop.y = this.friend.y - 20;
        return [t({ y: this.friend.y - this.friend.displayHeight, duration: 1000, repeat: -1, ease: 'Sine.easeInOut' }), t({ x: at.x + 14, duration: 120, yoyo: true, repeat: -1 })];
    }
  }

  /** The sound itself, the rune's picture letter pulsing as it plays (never captioned). */
  private async saySound(sound: string): Promise<void> {
    pulse(this, this.runePic, this.runeScale, this.runeScale * 1.2, 160);
    await this.say(letterSoundLine(sound));
  }

  /** The rune charges: it fires into its slot in the word with heavy particles, and the next lights. */
  private async charge(): Promise<void> {
    const sound = this.rune;
    const i = this.index;
    const f = this.flow;
    this.phase = 'charging';
    this.locked = true;
    // They fire in the next battle: the house part's own number. `at` is where the round is, for F9 and back
    // (now, not once it lands: a trip mid-flight would model the sound twice).
    const step = currentStep();
    const charged = (episode.charged ??= { spells: [], part: step.kind === 'house' ? step.part : 1 });
    // Said with the helper, so modelled, never her own.
    progress.model('sounds', sound);
    charged.at = { word: this.cur.word, index: i + 1 };

    const color = RUNE_BY_SOUND[sound]?.move.color ?? 0xffd23f;
    sfxRight();
    sfxBoom(2);
    shake(this, 4, 220);
    punch(this, 0.04);
    shockwave(this, RUNE.x, RUNE.y, color, 260);
    burst(this, RUNE.x, RUNE.y, { count: 90, speed: 620, scale: 2.2, texture: TEX.star, gravity: 900, life: 1000, colors: [color, 0xffd23f, 0xffffff] });
    burst(this, RUNE.x, RUNE.y, { count: 40, speed: 300, scale: 2.6, texture: TEX.glow, gravity: 0, life: 700, colors: [color, 0xffffff] });
    // Over the word bar, which fix 165 brought down into its rise: under it, YES! showed dimly through the plate.
    floatText(this, RUNE.x, RUNE.y - 140, 'YES!', '#ffd23f', 40, DEPTH.hud + 2);

    // The rune flies up into its slot in the word, trailing sparks.
    const to = this.slotPos(i);
    const flyer = this.add.image(RUNE.x, RUNE.y, runeArt(sound)).setScale(this.runeScale).setDepth(DEPTH.sparkles);
    this.runePic.setVisible(false);
    this.stone.setTint(0x8a7aa8);
    const trail = this.add
      .particles(0, 0, TEX.spark, { speed: 60, scale: { start: 2, end: 0 }, lifespan: 600, frequency: 12, tint: [color, 0xffffff, 0xffd23f], blendMode: Phaser.BlendModes.ADD })
      .setDepth(DEPTH.sparkles - 1);
    trail.startFollow(flyer);
    sfxWhoosh();
    await this.guard(
      new Promise<void>((resolve) =>
        this.tweens.add({ targets: flyer, x: to.x, y: to.y, scale: this.runeScale * 0.5, duration: RUNE_BEATS.fly, ease: 'Cubic.easeIn', onComplete: () => resolve() }),
      ),
    );
    trail.stop();
    this.time.delayedCall(700, () => trail.destroy());
    flyer.destroy();
    this.fillSlot(i, true);
    burst(this, to.x, to.y, { count: 50, speed: 380, scale: 1.6, texture: TEX.star, gravity: 700, colors: [color, 0xffffff] });
    shockwave(this, to.x, to.y, color, 120);
    sfxSelect();
    this.player.hop();

    this.tweens.killTweensOf(this.glow);
    this.glow.setAlpha(0);
    this.stone.setVisible(false);
    this.index++;
    if (f !== this.flow) return;
    if (!this.allCharged) {
      await this.lightRune();
      return;
    }
    await this.askCast();
  }

  /** Every rune charged: the whole word lights and her one green casts it; with none, it casts itself. */
  private async askCast(): Promise<void> {
    const f = ++this.flow;
    this.round = `charge:cast:${this.cur.word}`;
    this.phase = 'cast';
    this.slotPulse?.stop();
    this.slotPulse = null;
    sfxSummon();
    this.barTexts.forEach((t, k) =>
      this.time.delayedCall(k * 60, () => {
        if (f !== this.flow) return;
        t.setColor(LIT);
        // The last slot and letter are still landing here (`fillSlot`), so the pulse takes over from that.
        for (const o of [t, this.barSlots[k]!]) pulse(this, o, 1, 1.25, 160);
        burst(this, this.slotPos(k).x, this.slotPos(k).y, { count: 20, speed: 260, texture: TEX.star });
      }),
    );
    this.tweens.add({ targets: this.bar, scale: 1.08, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.glow.setAlpha(0.6).setScale(2.8);
    this.tweens.add({ targets: this.glow, alpha: 0.95, scale: 3.4, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.castDot?.destroy();
    this.castDot = makeButtonDot(this, CAST_DOT.x, CAST_DOT.y, 'green', 44).setDepth(DEPTH.prompt);
    popIn(this, this.castDot, 1);
    // Her green casts at once, over the line too: nothing is skipped by it but a wait.
    this.locked = false;
    if (this.wordIndex === 0) {
      this.castLine = variant('charge_cast');
      await this.say(narratorLine(narrator(), this.castLine));
    }
    if (f !== this.flow) return;
    await this.waitUnlocked(CHARGE.castMs);
    if (f !== this.flow) return;
    await this.cast();
  }

  /** Green while the word waits: the cast. */
  protected override onGreen(): boolean {
    if (this.phase !== 'cast') return false;
    this.player.hop();
    void this.cast();
    return true;
  }

  /**
   * The spell is cast: at once the word is said and its picture shows and flies
   * into her bag (a battle item), then the next round (item 140), or after the
   * last back to the hub. Recorded first, so a skip mid-celebration loses
   * nothing, and as modelled: nobody judged a read (item 207).
   */
  private async cast(): Promise<void> {
    const word = this.cur.word;
    const f = ++this.flow;
    this.phase = 'casting';
    this.locked = true;
    this.beat = null;
    voiceBus.hush();
    this.recordModelled(word, this.lastRound);
    episode.charged?.spells.push({ word, runes: [...this.cur.runes] });
    this.tweens.killTweensOf(this.bar);
    this.bar.setScale(1);
    this.tweens.killTweensOf(this.glow);
    this.glow.setAlpha(0);
    this.castDot?.destroy();
    this.castDot = null;
    sfxRight();
    sfxBoom(2);
    shake(this, 5, 240);
    shockwave(this, RUNE.x, RUNE.y, 0xffd23f, 320);
    burst(this, RUNE.x, RUNE.y, { count: 90, speed: 640, scale: 2.2, texture: TEX.star, gravity: 700, colors: [0xb28dff, 0xffd23f, 0xffffff] });
    floatText(this, BAR.x, BAR.y + 110, 'WOW!', '#ffd23f');
    // Only now is the word said, and its picture shown.
    const n = this.barSlots.length;
    const px = this.slotPos(n - 1).x + BAR.slot / 2 + 30 + PICTURE / 2;
    // Its own shape for a standing person or a wide picture (M48), kept clear of the screen's top.
    const pic = fitPicture(this.add.image(px, BAR.y + 40, this.wordArt(word)), PICTURE, PICTURE, { w: PICTURE * 1.45, h: (BAR.y + 40 - 8) * 2 }).setDepth(DEPTH.hud + 1);
    popIn(this, pic, pic.scale);
    burst(this, pic.x, pic.y, { count: 60, speed: 460 });
    shockwave(this, pic.x, pic.y, 0xffd23f, 160);
    await this.say(wordLine(word));
    if (f !== this.flow) return;
    pic.setVisible(false);
    // The visit's last word: "Our spells are all charged up!" as it flies into the bag; an earlier one goes straight on.
    const last = this.lastRound;
    if (last) {
      this.phase = 'done';
      sfxSelect();
    }
    const cheer = last ? narratorLine(narrator(), this.doneVariant('charge_done', 'charge_done_2')) : null;
    await Promise.all([this.guard(this.bag.receive(this.wordArt(word), pic.x, pic.y)), cheer ? this.say(cheer) : Promise.resolve(true)]);
    pic.destroy();
    if (f !== this.flow) return;
    if (!last) {
      // The next word (item 140): its own round, all its sounds first.
      this.wordIndex++;
      this.index = 0;
      await this.startRound(true);
      return;
    }
    this.fadeToHub();
  }

  /** The timed beats run on scene time and stand still under dad lock. */
  override update(time: number, deltaMs: number): void {
    super.update(time, deltaMs);
    if (this.startedAt < 0) this.startedAt = this.time.now;
    if (this.beat && !dadLock.locked) {
      this.beat.left -= deltaMs;
      if (this.beat.left <= 0) {
        const { done } = this.beat;
        this.beat = null;
        done();
      }
    }
  }

  /**
   * Free play (item 060): only once the last word is cast. Never over the
   * sounds: she says them with the helper, so no SFX then. `walking` stays
   * false here (no stick hint), so it is not consulted.
   */
  protected override playOpen(): boolean {
    return this.phase === 'done';
  }

  /** Yellow has something to say only while the word waits for her cast. */
  protected override hasHint(): boolean {
    return this.phase === 'cast';
  }

  /** Yellow: what to press, again; the word still casts itself after a full beat. */
  protected override hint(idle = false): void {
    if (idle || this.phase !== 'cast' || voiceBus.busy) return;
    if (this.beat) this.beat.left = CHARGE.castMs;
    void this.say(narratorLine(narrator(), this.castLine));
  }

  /** F4: casts the word; otherwise nothing (the runes move on by themselves). */
  protected override autoAnswer(): boolean {
    if (this.phase === 'cast') void this.cast();
    return true;
  }

  /** The room stays locked after an instruction except while the word waits for her cast. */
  protected override stayLocked(): boolean {
    return this.phase !== 'cast';
  }

  protected override extraHooks(): Partial<RoomInfo> {
    return {
      charge: {
        words: this.plan.rounds.map((r) => r.word),
        round: this.wordIndex,
        word: this.cur.word,
        runes: [...this.cur.runes],
        index: this.index,
        sound: this.rune,
        phase: this.phase,
        charged: this.plan.rounds.flatMap((r, i) => (i < this.wordIndex || this.phase === 'done' ? r.runes : i === this.wordIndex ? r.runes.slice(0, this.index) : [])),
        elapsedMs: this.time.now - this.startedAt,
        sizes: this.barSlots.map((r, i) => ({ slot: r.scaleX, letter: this.barTexts[i]!.scaleX })),
      },
    };
  }
}
