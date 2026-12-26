/**
 * The base of every walking room: bedroom, entry hall, hub, every side room's
 * game (SideRoom), the debug room, the Pick scene (choice mode) and the parked Retreat.
 *
 * Navigation is by walking (Matt, 2026-10-18): her character is the cursor,
 * Stardew-style. Answers are *spots*: things standing in the room. The nearest
 * spot within reach lights up and grows a green dot; pressing green chooses
 * it. Yellow is always "say it again" (subclasses decide what that means: the
 * prompt, or a hint). Green is ignored while an instruction is being spoken,
 * so mashing cannot skip one (Seraphina's book rule).
 *
 * Subclasses build their spots in `build()` and react in `choose()`.
 * Dev keys: F2 skips this step, F4 answers correctly, F9 opens the parent page.
 */

import Phaser from 'phaser';

import { DEPTH, GAME_HEIGHT, GAME_WIDTH, IDLE_REPROMPT_MS, REACH, STICK_HINT_MS } from '../config';
import { narratorLine } from '../../content/voice/ids';
import { startMusic } from '../audio/music';
import { voiceBus, type Utterance } from '../voice/VoiceBus';
import { sfxWrong } from '../audio/sfx';
import { advance, castArt, castScale, episode, narrator, walkArt, type Slot, type Step } from '../episode/Episode';
import { outfitFor } from '../../content/battle/outfits';
import { FreePlay } from '../fx/freePlay';
import { backdrop, fitPicture, floatText, pulse, wiggle } from '../fx/juice';
import { SceneGen, isLeaving, markLeaving } from '../sceneGen';
import { TEX } from '../fx/textures';
import type { DebugOrigin } from '../episode/debug';
import { variant } from '../episode/lineVariants';
import { Controls } from '../input/Controls';
import { dadLock } from '../input/dadLock';
import { hookState, type SpotInfo } from '../hookState';
import { makeButtonDot } from '../ui/ButtonDot';
import { Bubbles } from '../ui/Bubbles';
import { Caption, type CaptionMode, type KeepOut } from '../ui/Caption';
import type { Speaker } from '../ui/Portrait';
import { makeStickHint, placeStickHint } from '../ui/stickHint';
import { PLAYER_HEIGHT, Player } from './Player';
import { openParent } from '../scenes/ParentScene';
import { keyOf } from '../scenes/keys';
import { gameNow } from '../menu/pause';

/** The giggle's words on a miss, in turn (`giggle`). */
const GIGGLES = ['OOPS!', 'HEE HEE!', 'SILLY!', 'BOING!'];
/** The beat between a miss's fizzle-and-giggle (`giggle`) and its line, so the giggle is heard (hunt 11). */
export const GIGGLE_BEAT_MS = 350;
/** How much the spot she stands next to grows. */
export const NEAR_SCALE = 1.1;
/** She has set off once she is this far from where a line found her, px: what it leads to need not be said. */
const SET_OFF = 50;

export interface Spot {
  id: string;
  x: number;
  y: number;
  obj: Phaser.GameObjects.Container;
  /** Is this the right answer for the current item? null when it is not a question. */
  correct: boolean | null;
  enabled: boolean;
  /** Called when she walks into reach (e.g. say a name, sound a tile). */
  onNear?: () => void;
  /** Where she stood the first frame this spot was published (`SpotInfo.from`, hunt 9). */
  from?: { x: number; y: number };
  /**
   * The green dot's height over the spot's feet, when its bounds move (hunt 11: the gift plate's rising
   * steam lifted the dot and dropped it back every half second); unset, it sits over the spot's top.
   */
  dotAbove?: number;
}

export abstract class RoomScene extends Phaser.Scene {
  protected controls!: Controls;
  /** The dialogue box: rooms tell it who stands where (`track`). */
  protected caption!: Caption;
  protected player!: Player;
  /** Her jumps and casts when she is free to play (item 060). */
  protected play!: FreePlay;
  protected spots: Spot[] = [];
  protected floor = new Phaser.Geom.Rectangle(80, 300, GAME_WIDTH - 160, GAME_HEIGHT - 430);
  protected step!: Step;
  /** True while input must be ignored (instructions playing, celebrations). */
  protected locked = false;
  protected round = '';
  private dot!: Phaser.GameObjects.Container;
  private lastNear: Spot | null = null;
  private idleMs = 0;
  private hasMoved = false;
  private stickHint: Phaser.GameObjects.Container | null = null;
  /** False in rooms where she does not walk (spelling): no stick hint there. */
  protected walking = true;
  private helpDot!: Phaser.GameObjects.Container;
  /** When green pressed during narration may hop again (scene clock ms). */
  private ignoredHopAt = 0;

  init(data: { step?: Step }): void {
    this.step = data.step ?? { kind: 'title' };
    this.spots = [];
    this.locked = false;
    this.round = '';
    this.lastNear = null;
    this.ignoredHopAt = 0;
    this.fading = false;
    this.heard.clear();
  }

  /** The room's background art id. */
  protected abstract background(): string;
  /** Build spots and start the room's flow. */
  protected abstract build(): void;
  /** Which music loop plays here. */
  protected music(): 'room' | 'title' {
    return 'room';
  }

  /** She pressed green next to a spot. */
  protected abstract choose(spot: Spot): void;
  /**
   * Yellow: say it again / hint. `idle` is true when the room offers it
   * after a long quiet spell rather than because she pressed yellow.
   */
  protected hint(_idle = false): void {}
  /** Whether a green at `spot` is taken now: no dot over one that is not. */
  protected takes(_spot: Spot): boolean {
    return true;
  }
  /**
   * Green, before any spot is chosen. A room that has no use for green at
   * times (the sentence room before the find) returns true to
   * consume the press; the default lets the nearest spot be chosen.
   */
  protected onGreen(): boolean {
    return false;
  }

  /**
   * Free play (item 060): may she jump and cast now? Not while a question
   * waits for her answer (a room overrides with its phases), and not where she
   * does not walk.
   */
  protected playOpen(): boolean {
    return this.walking;
  }

  /** How high her free-play jump may lift her here (the rhyme room's cards draw over her, hunt 11). */
  protected liftCap(): number {
    return Infinity;
  }

  /** Does yellow have something to say again now? Then yellow keeps that meaning and does not cast. */
  protected hasHint(): boolean {
    return true;
  }

  create(): void {
    this.runs.begin(() => voiceBus.hush());
    hookState.scene = keyOf(this);
    backdrop(this, this.background(), DEPTH.ground);
    this.controls = new Controls(this);
    this.player = new Player(this, this.floor.centerX, this.floor.bottom - 10, this.playerArt(), this.floor);
    this.play = new FreePlay(this, outfitFor(this.playerCharacter(), episode)?.id ?? null);
    this.dot = makeButtonDot(this, 0, 0, 'green', 18).setDepth(DEPTH.prompt).setVisible(false);
    // Yellow is always "say it again": a yellow dot with an ear, top right.
    // Item 085 (Matt): the ear sits on the dot, in front of it, whole. The
    // text gets padding: an emoji's glyph overhangs Phaser's measured box, which
    // cut its edges off.
    const ear = this.add.text(0, 1, '👂', { fontSize: '30px', padding: { x: 6, y: 6 } }).setOrigin(0.5);
    this.helpDot = this.add.container(GAME_WIDTH - 60, 60, [makeButtonDot(this, 0, 0, 'yellow', 26, false), ear]).setDepth(DEPTH.hud);
    this.idleMs = 0;
    this.telling = false;
    this.hasMoved = false;
    this.stickHint = null;
    this.caption = new Caption(this, { avoid: () => this.keepOut(), mode: (u) => this.captionMode(u), showName: (s) => this.showSpeakerName(s), narrow: (u) => this.narrowLine(u), hideWord: (u) => this.hideWord(u) });
    new Bubbles(this);
    this.cameras.main.fadeIn(250, 0, 0, 0);
    startMusic(this.music());
    this.build();
  }

  /** Who walks: the hero, or Julia before a hero is chosen. */
  protected playerCharacter(): string {
    return episode.hero;
  }

  /** What she looks like walking: her form in this episode (Julia the chef with Dada Jason). */
  protected playerArt(): string {
    return walkArt(this.playerCharacter());
  }

  /** Add a choosable thing standing in the room. */
  protected addSpot(id: string, x: number, y: number, children: Phaser.GameObjects.GameObject[], correct: boolean | null = null, onNear?: () => void): Spot {
    // `qaTarget`: the bug-hunt checker's probe reports its bounds, so nothing may cover it (item 059).
    const obj = this.add.container(x, y, children).setDepth(y).setData('qaTarget', id);
    const spot: Spot = { id, x, y, obj, correct, enabled: true, ...(onNear ? { onNear } : {}) };
    this.spots.push(spot);
    return spot;
  }

  /** An image standing at (x, y) by its feet, fitted to `w` x `h`; a word picture by its own shape (`fitPicture`, M48). */
  protected art(key: string, w: number, h: number, x = 0, y = 0, max?: { w: number; h: number }): Phaser.GameObjects.Image {
    return fitPicture(this.add.image(x, y, key).setOrigin(0.5, 1), w, h, max);
  }

  /** A cast member standing in the room, as tall beside her as their size says (item 028: Scar just under her; a dad grown-up height, item 034). */
  protected castSprite(id: string, x = 0, y = 0): Phaser.GameObjects.Image {
    const h = PLAYER_HEIGHT * castScale(id);
    return this.art(castArt(id), h * 0.95, h, x, y);
  }

  /**
   * The no-fail giggle on a miss: the fizzle, `target` wiggles, she wobbles,
   * and a funny word floats up at (x, y), the `n`th of `words` in turn.
   */
  protected giggle(target: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject, x: number, y: number, n: number, words: readonly string[] = GIGGLES): void {
    sfxWrong();
    wiggle(this, target);
    this.player.wobble();
    floatText(this, x, y, words[n % words.length]!, '#7ad9ff', 34);
  }

  protected clearSpots(): void {
    for (const s of this.spots) s.obj.destroy();
    this.spots = [];
    this.lastNear = null;
    this.dot.setVisible(false);
  }

  /**
   * Scene generation (`SceneGen`): a room's flow is a chain of awaits that
   * must stop when the scene shuts down rather than carry on building stones
   * in the next run. Every await in a room goes through `guard`, which never
   * resolves once the generation it started in is over. That stops a chain at
   * scene end only: a room whose yellow or green can interrupt its own chain
   * within one run also bumps `flow` with each new chain and checks it after
   * its awaits (`if (f !== this.flow) return;`; see ShifterRoom).
   */
  private runs = new SceneGen(this);

  /** The room's chain token (see `runs`): a room that interrupts its own chain bumps it per chain. */
  protected flow = 0;

  protected guard<T>(p: Promise<T>): Promise<T> {
    return this.runs.guard(p);
  }

  /** Say a line as an instruction (guarded). */
  protected say(id: string): Promise<boolean> {
    return this.guard(voiceBus.say(id));
  }

  /** Say narrator line(s) as instructions, locking input until done; a key with variants says its next (item 087). */
  protected async narrate(...keys: string[]): Promise<void> {
    // Resolved before the first await, so a subclass's narrate() wrapping this one keeps `again`.
    return this.instruct(this.lineIds(keys));
  }

  /**
   * Narrator line(s) she may act over (item 207): the way out is open as it is told, so she is not held for
   * the telling. Not for a question's instruction, which locks (`narrate`). False when her yellow cut them
   * short: it has said the instruction itself, so the flow says nothing more.
   */
  protected tell(...keys: string[]): Promise<boolean> {
    return this.tellLines(...this.lineIds(keys));
  }

  /** `tell` for line ids. */
  protected async tellLines(...ids: string[]): Promise<boolean> {
    this.telling = true;
    const n = this.cutTells;
    await this.guard(voiceBus.sequence(ids));
    if (n !== this.cutTells) return false;
    this.telling = false;
    return true;
  }

  /** Lines she may act over are playing (`tell`), and how often her yellow has cut them short. */
  private telling = false;
  private cutTells = 0;

  private lineIds(keys: string[]): string[] {
    const ids = keys.map((k) => {
      const v = (this.again && this.heard.get(k)) || variant(k);
      this.heard.set(k, v);
      return narratorLine(narrator(), v);
    });
    this.again = false;
    return ids;
  }

  /** The variant of each narrator key last said in this run (item 089), for `narrateAgain`. */
  private heard = new Map<string, string>();
  private again = false;

  /**
   * Narrator line(s) again as she heard them (yellow, an idle re-prompt; item
   * 089): "say it again" is the same words, not the key's next variant.
   */
  protected narrateAgain(...keys: string[]): Promise<void> {
    this.again = true;
    return this.narrate(...keys);
  }

  /** Say arbitrary line ids as instructions, locking input until done. */
  protected speak(...ids: string[]): Promise<void> {
    return this.instruct(ids);
  }

  /** `narrate` and `speak`: input locked while the lines play, then as `stayLocked` says. */
  private async instruct(ids: string[]): Promise<void> {
    this.locked = true;
    const n = ++this.instructions;
    const f = this.flow;
    await this.guard(voiceBus.sequence(ids));
    this.locked = this.stayLocked(n !== this.instructions || f !== this.flow);
  }

  private instructions = 0;

  /**
   * Whether input stays locked when an instruction (`narrate`, `speak`) ends:
   * the room's flow has more to do before she may answer. `superseded`: a
   * later instruction or a new `flow` chain started while this one played.
   */
  protected stayLocked(_superseded: boolean): boolean {
    return false;
  }

  /**
   * What the dialogue box must not cover: the things she can walk to (the
   * ones she can choose now count most) and her character. Rooms add their
   * reading targets (the sentence banner, the spell scroll).
   */
  protected keepOut(): KeepOut[] {
    const out: KeepOut[] = [];
    for (const s of this.spots) {
      if (!s.obj.active || !s.obj.visible) continue;
      // At its full size: a thing popping in as a line starts measures nothing
      // yet, and the box used to settle over it (item 039).
      const { scaleX, scaleY } = s.obj;
      s.obj.setScale(1);
      const b = s.obj.getBounds();
      s.obj.setScale(scaleX, scaleY);
      out.push({ x: b.x, y: b.y, w: b.width, h: b.height, weight: s.enabled ? 3 : 1 });
    }
    if (this.player?.root.active) {
      const b = this.player.root.getBounds();
      out.push({ x: b.x, y: b.y, w: b.width, h: b.height, weight: 2 });
    }
    return out;
  }

  /** Whether the dialogue box prints the speaker's name under their face. */
  protected showSpeakerName(_s: Speaker): boolean {
    return true;
  }

  /** How a line shows in the dialogue box; undefined keeps the box's own rules. */
  protected captionMode(_u: Utterance): CaptionMode | undefined {
    return undefined;
  }

  /** A word a line says that the box must not print (Caption's `hideWord`). */
  protected hideWord(_u: Utterance): string | undefined {
    return undefined;
  }

  /** Whether a line takes the narrow dialogue box, which keeps off her (item 071, M13). */
  protected narrowLine(_u: Utterance): boolean {
    return false;
  }

  protected wait(ms: number): Promise<void> {
    return this.guard(new Promise((resolve) => this.time.delayedCall(ms, resolve)));
  }

  protected done(): void {
    this.locked = true;
    this.fadeOutThen(() => advance(this));
  }

  /** Fading out to leave (`fadeOutThen`): F2, F9 and key 0 wait for the next room. */
  private fading = false;

  /** `fadingOut`, for the menu, which waits for the next room. */
  get onItsWay(): boolean {
    return this.fadingOut;
  }

  /** On its way out (`fadeOutThen`): key 0 leaves it be (item 092). */
  get fadingOut(): boolean {
    return this.fading;
  }

  /** Fade to black, then (just after the fade ends) `then`: leaving the room. */
  protected fadeOutThen(then: () => void): void {
    this.fading = true;
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.time.delayedCall(320, then);
  }

  /**
   * Dev F4 in a room whose answer is not a spot (Charge the Spell: her
   * cast). Return true when it answered; false lets F4 choose `correctSpot()`.
   */
  protected autoAnswer(): boolean {
    return false;
  }

  /** Her speed now, a share of walking (the Stretchy Bridge's stones are slower, item 054). */
  protected moveScale(): number {
    return 1;
  }

  /** Tests (`__ww.place`, item 083): put her at (x, y) without walking there. */
  placeHero(x: number, y: number): boolean {
    if (!this.player?.root.active) return false;
    this.player.place(x, y);
    return true;
  }

  /** The spot a correct answer is at (dev F4 and tests). */
  protected correctSpot(): Spot | undefined {
    return this.spots.find((s) => s.correct === true && s.enabled);
  }

  /** New things to pick stand in her reach: she steps to the nearest place clear of them all, or a green mashed through the clue picks one she never walked to. */
  protected stepOff(): void {
    const { x, y } = this.player;
    const clear = (px: number, py: number) => this.spots.every((s) => !s.enabled || Phaser.Math.Distance.Between(px, py, s.x, s.y) > REACH + 10);
    for (let r = 0; r <= 400; r += 20)
      for (let i = 0; i < 16; i++) {
        const px = x + r * Math.cos((i * Math.PI) / 8);
        const py = y + r * Math.sin((i * Math.PI) / 8);
        if (!this.floor.contains(px, py) || !clear(px, py)) continue;
        if (r) this.player.place(px, py);
        return;
      }
  }

  /** The green dot goes no higher than this: a room with tall things keeps it out from under the dialogue box. */
  protected readonly dotTop: number = 0;

  /** The nearest enabled spot within green's reach (`REACH`), the one green picks, or null. */
  protected nearestSpot(): Spot | null {
    let best: Spot | null = null;
    let bestD = REACH;
    for (const s of this.spots) {
      if (!s.enabled) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, s.x, s.y);
      if (d < bestD) {
        best = s;
        bestD = d;
      }
    }
    return best;
  }

  /** A spot's size when nothing else swells it: grown while she stands next to it. */
  protected restScale(spot: Spot): number {
    return this.nearestSpot() === spot ? NEAR_SCALE : 1;
  }

  /** Has she set off since she stood at `from`? Then the line that would send her is not needed. */
  protected setOff(from: { x: number; y: number }): boolean {
    return Phaser.Math.Distance.Between(from.x, from.y, this.player.x, this.player.y) > SET_OFF;
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    this.controls.update();
    const k = this.moveScale();
    this.player.update(k === 1 ? this.controls.move : this.controls.move.clone().scale(k), dt);

    const best = this.nearestSpot();
    if (best !== this.lastNear) {
      if (this.lastNear) this.tweens.add({ targets: this.lastNear.obj, scale: 1, duration: 120 });
      if (best) {
        this.tweens.add({ targets: best.obj, scale: NEAR_SCALE, duration: 120, ease: 'Back.easeOut' });
        best.onNear?.();
      }
      this.lastNear = best;
    }
    if (best) {
      const top = best.dotAbove === undefined ? best.obj.getBounds().top : best.y - best.dotAbove * best.obj.scale;
      this.dot.setPosition(best.x, Math.max(top - 26, this.dotTop)).setVisible(!this.locked && this.takes(best));
    } else this.dot.setVisible(false);

    // Free play: green jumps only when it means nothing else here, yellow casts
    // only when there is nothing to say again (item 060).
    const open = this.playOpen();
    let greenFree = false;
    if (this.controls.pressed('green') && !this.locked) {
      if (!this.onGreen()) {
        if (best) {
          this.player.hop();
          this.choose(best);
        } else greenFree = true;
      }
    } else if (this.controls.pressed('green') && this.locked && open) greenFree = true;
    else if (this.controls.pressed('green') && this.locked && this.walking && gameNow() >= this.ignoredHopAt) {
      // Buttons always answer: a little hop while an instruction plays. It
      // never chooses or skips anything; throttled so mashing does not stack.
      this.ignoredHopAt = gameNow() + 300;
      this.player.hop();
    }
    const yellowHints = !this.locked && this.hasHint();
    if (this.controls.pressed('yellow') && yellowHints) {
      pulse(this, this.helpDot, 1, 1.4, 120);
      // Over a line she may act over, the hint would queue behind it, locked, and the flow say it again after.
      if (this.telling) {
        this.telling = false;
        this.cutTells++;
        voiceBus.hush();
      }
      this.hint();
    }
    this.play.update(this.controls, dt, { x: this.player.x, y: this.player.y - this.player.rise, mid: PLAYER_HEIGHT * 0.55 * this.player.size, face: this.player.facing }, open, {
      green: greenFree,
      cast: yellowHints ? ['blue', 'red'] : ['blue', 'red', 'yellow'],
    });
    this.player.lift = Math.min(this.play.height, this.liftCap());
    this.idleHelp(deltaMs);

    // Not while the room fades out to leave (item 089): F2 skipped a second step, F9 came back to a room already left.
    if (this.controls.dev('F2') && !this.fading && !isLeaving(this)) advance(this);
    if (this.controls.dev('F4') && !this.autoAnswer()) {
      const c = this.correctSpot();
      if (c && !this.locked) this.choose(c);
    }
    if (this.controls.dev('F9') && !this.fading && !isLeaving(this)) {
      // Marked leaving as startScene marks it (item 092): a line ending, Dad's 1 / 2 or key 0
      // before Phaser stops the room ran one more step of it, or a second scene change.
      markLeaving(this);
      openParent(this, { back: keyOf(this), data: this.sceneData() });
    }
    this.controls.endFrame();

    this.publish();
  }

  /** Minigame debug mode (item 086, src/episode/debug.ts): what brings this room back, how it looks, and its door out. */
  debugOrigin(): DebugOrigin {
    const data = this.sceneData();
    const f = this.floor;
    return { key: keyOf(this), data, bg: this.background(), art: this.player.art, floor: [f.x, f.y, f.width, f.height], slot: (data as { slot?: Slot }).slot ?? null };
  }

  /** The start data that recreates this scene (the parent page comes back with it). */
  protected sceneData(): object {
    return { step: this.step };
  }

  /**
   * Help for a four-year-old who has stalled: if she has not moved at all in
   * this room, a pulsing stick appears beside her; if nothing has happened for
   * a while, the prompt is offered again (the same thing yellow does).
   */
  private idleHelp(deltaMs: number): void {
    const acting = this.controls.move.lengthSq() > 0.01 || this.controls.anyFace();
    if (acting) {
      this.idleMs = 0;
      if (this.controls.move.lengthSq() > 0.01 && !this.hasMoved) {
        this.hasMoved = true;
        this.stickHint?.destroy();
        this.stickHint = null;
      }
      return;
    }
    // Idle time counts from the last instruction's end (hunt 11: time idled before the bedroom's "Find the door!"
    // carried over, and it was said again 3 s after).
    // Nor while a line she may act over plays (`tell`, item 207).
    // Nor under dad lock: no re-prompt nags while a grown-up is talking with her.
    if (this.locked || voiceBus.busy || dadLock.locked) {
      this.idleMs = 0;
      return;
    }
    this.idleMs += deltaMs;
    if (this.walking && !this.hasMoved && this.idleMs > STICK_HINT_MS && !this.stickHint) this.stickHint = makeStickHint(this, this.player.x, this.player.y);
    if (this.stickHint) placeStickHint(this.stickHint, this.player.x, this.player.y);
    if (this.idleMs > IDLE_REPROMPT_MS) {
      this.idleMs = 0;
      this.hint(true);
    }
  }

  /** Something she did that is not a stick or a button (typing), for the idle timer. */
  protected noteActivity(): void {
    this.idleMs = 0;
  }

  private publish(): void {
    // A spot switched off and on again (a round's tiles) shows afresh: where she stands then.
    for (const s of this.spots) if (!s.enabled) s.from = undefined;
    const spots: SpotInfo[] = this.spots.filter((s) => s.enabled).map((s) => {
      s.from ??= { x: this.player.x, y: this.player.y };
      return { id: s.id, x: s.x, y: s.y, correct: s.correct, from: s.from };
    });
    hookState.room = {
      scene: keyOf(this),
      round: this.round,
      locked: this.locked,
      dot: this.dot.visible ? (this.lastNear?.id ?? null) : null,
      player: { x: this.player.x, y: this.player.y, art: this.player.art },
      spots,
      shown: this.spots.filter((s) => s.obj.visible).map((s) => s.id),
      ...this.extraHooks(),
    };
  }

  protected extraHooks(): Partial<NonNullable<typeof hookState.room>> {
    return {};
  }

  /** A door's warm glow behind it, pulsing (the hub's front door, the bedroom and entry hall doors): centred `y` above its feet. */
  protected doorGlow(spot: Spot, y: number): void {
    const light = this.add.image(0, y, TEX.glow).setTint(0xfff1a8).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2).setAlpha(0.6);
    spot.obj.addAt(light, 0);
    this.tweens.add({ targets: light, alpha: 0.95, scale: 2.6, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /**
   * A gentle sparkle over `spot` for as long as it stands: stars from a `w` x
   * `h` box centred at (spot.x, `cy`), drawn at `depth`. Any guard against a
   * second sparkle is the caller's. Returns the emitter, for a caller that stops it early.
   */
  protected sparkleSpot(spot: Spot, cy: number, w: number, h: number, depth: number, scale = 0.7, frequency = 90): Phaser.GameObjects.Particles.ParticleEmitter {
    const glow = this.add
      .particles(spot.x, cy, TEX.star, {
        speed: { min: 20, max: 70 },
        scale: { start: scale, end: 0 },
        lifespan: 900,
        frequency,
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h) } as never,
        tint: [0xffd23f, 0xffffff],
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(depth);
    spot.obj.once(Phaser.GameObjects.Events.DESTROY, () => glow.destroy());
    return glow;
  }
}
