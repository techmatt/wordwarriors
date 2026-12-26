/**
 * The bedroom: where every episode starts. She is asleep; somebody comes in
 * to wake her with the news.
 *
 * She is lying on her bed (drawn in front of it) and breathing; any button
 * puffs a 💤.
 * The dad who wakes her (the cast draw's primary, `waker()`, in his form for
 * the episode) walks in from the door: "Wake up, wake up!" A green dot shows over the bed and she presses green to
 * jump out (or she pops out by herself after WAKE_WAIT_MS, so nothing stalls).
 * "Good news!" Some mornings the other dad follows him in. The helper pops in. Then the room goes dark, the villain's mood
 * thumps in over the room (EvilRilla's footprints, a cracked window:
 * `CharacterSpec.house`, so it is data), and a far-off taunt. The door pops back
 * out of the wall, glowing and hers at once (it is not there while she cannot use
 * it), the grown-ups step over beside it, and the helper says where they will
 * train; "Find the door!" comes after only if she has not set off (item 207).
 *
 * Which bedroom it is, the episode drew (`episode.bedroom`; item 215): her own,
 * or a magic one with its own bed, door and toys and one big showpiece
 * (src/world/showpieces/) that takes over the room on green.
 *
 * No reading here, and no text: it is the room she explores for fun first.
 * Every toy is a spot that does something silly on green (Stardew's "poke
 * everything" pleasure; src/world/toys.ts), from the moment she is out of bed,
 * while the news is told (nothing here is a question, so no line locks green
 * once she is up), and the door is the one way on. If she has not found
 * it a while after the news, it sparkles too. Yellow says the door line again.
 *
 * Dad's 2 starts choice mode instead (item 174), any time until she leaves: a
 * Dad key, because blue is hers here (a 💤 puff, then a cast) and a button she
 * can mash must not end the episode. The game never offers it to her.
 */

import Phaser from 'phaser';

import { cardArt } from '../../content/art/assets';
import { ABOUT, type BedroomAt } from '../../content/house/bedroomAt';
import { BEDROOM_LOOKS } from '../../content/house/bedroomLooks';
import { BEDROOM_BY_ID, bedroomArt, bedsetArt, setPieces, type BedroomSpec } from '../../content/house/bedrooms';
import { hoHos } from '../../content/battle/cries';
import { personOf } from '../../content/battle/roster';
import { fighterId, tauntLine, wakeCastKey, wakeLine } from '../../content/voice/ids';
import { voiceBus } from '../voice/VoiceBus';
import { sfxBoing, sfxBoom, sfxHoHo, sfxSelect, sfxSummon, sfxWhoosh } from '../audio/sfx';
import { DEPTH, DOOR_SPARKLE_MS, GAME_HEIGHT, GAME_WIDTH, WAKE_WAIT_MS } from '../config';
import { bedroomTaunt, episode, helper, questSetupLine, startChoice, wakeKey, walkArt, waker as wakerId, type Step } from '../episode/Episode';
import { tauntsSaid } from '../episode/lineVariants';
import { burst, fitImage, flash, popIn, shake, squash } from '../fx/juice';
import type { hookState } from '../hookState';
import { isLeaving, markLeaving } from '../sceneGen';
import { openDadButtons, type DadAnswer } from '../input/dadButtons';
import { OWN_ROOM } from '../rules/bedrooms';
import { applyHouseMood } from '../world/houseMood';
import type { KeepOut } from '../ui/Caption';
import { RoomScene, type Spot } from '../world/RoomScene';
import { SHOWPIECES } from '../world/showpieces';
import { Actor, Toy, type Showpiece } from '../world/showpieces/show';
import { react, type ToyRoom } from '../world/toys';
import type { SceneKey } from './keys';
import { gameNow } from '../menu/pause';

/** Where the other dad stands: at the foot of her bed, clear of the toys and the door. */
const SECOND_SPOT = { x: 140, y: 690 };

/** The corner cue for Dad's 2 (item 174), as THE END's. */
const CHOOSE_CUE = 'PRESS <b>2</b> TO CHOOSE';

export class BedroomScene extends RoomScene {
  private asleep = true;
  /** Where she last began to walk by herself, once the door is there: `setOff` measures from it. */
  private walkedFrom = { x: 0, y: 0 };
  private newsDone = false;
  /** Her yellow's door line is being said. */
  private hinting = false;
  private leaving = false;
  private doorSpot: Spot | null = null;
  private doorImg: Phaser.GameObjects.Image | null = null;
  private zzz: Phaser.Time.TimerEvent | null = null;
  private bedSpot: Spot | null = null;
  private breathing: Phaser.Tweens.Tween | null = null;
  /** Set while "Wake up!" waits for her green on the bed. */
  private wakeResolve: (() => void) | null = null;
  private puffAt = 0;
  private toys: Toy[] = [];
  /** The grown-ups and the helper, as they come in. */
  private people: Actor[] = [];
  private bed: Actor | null = null;
  private bedImg: Phaser.GameObjects.Image | null = null;
  private show: Showpiece | null = null;
  private showSpots: Spot[] = [];
  private toyRoom!: ToyRoom;

  constructor() {
    super('Bedroom' satisfies SceneKey);
  }

  override init(data: { step?: Step }): void {
    super.init(data);
    this.asleep = true;
    this.newsDone = false;
    this.hinting = false;
    this.leaving = false;
    this.doorSpot = null;
    this.doorImg = null;
    this.zzz = null;
    this.bedSpot = null;
    this.breathing = null;
    this.wakeResolve = null;
    this.puffAt = 0;
    this.toys = [];
    this.people = [];
    this.bed = null;
    this.bedImg = null;
    this.show = null;
    this.showSpots = [];
    // Tucked in: no "walk about" stick hint until she is up.
    this.walking = false;
    // The floor runs right down to the toys at the front of the room.
    this.floor = new Phaser.Geom.Rectangle(70, 400, GAME_WIDTH - 140, 300);
  }

  private get room(): BedroomSpec {
    return BEDROOM_BY_ID[episode.bedroom] ?? BEDROOM_BY_ID[OWN_ROOM]!;
  }

  /** Where things are in this room's pictures, as they are drawn now. */
  private get at(): BedroomAt {
    return { ...ABOUT, ...BEDROOM_LOOKS[this.room.id]?.at };
  }

  /** The bed or the door: a magic room's own, or the house's. */
  private prop(name: 'bed' | 'door', w: number, h: number): Phaser.GameObjects.Image {
    const own = setPieces(this.room)[name];
    return own ? fitImage(this.add.image(0, 0, bedsetArt(this.room.id, name)).setOrigin(0.5, 1), own.w, own.h) : this.art(`prop_${name}`, w, h);
  }

  protected background(): string {
    return bedroomArt(this.room.id);
  }

  /** Asleep in bed she is in her default images; wakeUp() puts her outfit on. */
  protected override playerArt(): string {
    return cardArt(episode.hero);
  }

  protected build(): void {
    const room = this.room;
    this.round = 'bedroom:sleep';

    // The bed, with her lying on it. Item 085 (Matt): she is drawn in front
    // of the bed, never behind it. The room sorts by feet (depth = y) and
    // hers in bed (`tuckIn`) are above the bed's, which hid her behind the
    // cover; so the bed, against the wall, sits at the bottom of the sorted
    // band and everyone on the floor (her, asleep or walking past, and the
    // grown-ups) draws over it. The bed is a spot (off until "Wake up!") so
    // green on it jumps her out.
    this.bedSpot = this.addSpot('bed', room.bed.x, room.bed.y, [(this.bedImg = this.prop('bed', 280, 190))], true);
    this.bedSpot.obj.setDepth(0);
    this.bedSpot.enabled = false;
    this.bed = new Actor(this, this.bedSpot.obj, { ...room.bed }, this.bedImg.displayHeight, undefined, false);
    this.tuckIn();
    this.breathing = this.tweens.add({ targets: this.player.root, scaleY: 0.95, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.zzz = this.time.addEvent({ delay: 900, loop: true, callback: () => this.floatZ() });

    // The toys: every one does something on green.
    for (const o of room.objects) {
      const img = this.art(`obj_${o.id}`, o.w, o.h);
      this.toys.push(new Toy(this, this.addSpot(o.id, o.x, o.y, [img], null), img, o));
    }
    this.toyRoom = { scene: this, hero: this.player, toys: this.toys, crowd: () => this.crowd(), people: () => this.people, presses: new Map() };
    this.buildShow();

    // The door: the way on, there only once the news is told (a door she
    // cannot use yet is not there at all), and for a moment as the waker comes in.
    this.doorImg = this.prop('door', 130, 200);
    this.doorSpot = this.addSpot('door', room.door.x, room.door.y, [this.doorImg], true);
    this.doorSpot.enabled = false;
    this.doorSpot.obj.setVisible(false);

    // Her own choices are already in this episode: nothing to offer.
    if (!episode.choice) this.events.once(Phaser.Scenes.Events.SHUTDOWN, openDadButtons((a) => this.dadChoice(a), CHOOSE_CUE));

    void this.run();
  }

  /** Dad's 2 (item 174): this episode gives way to choice mode. His 1 does nothing. */
  private dadChoice(a: DadAnswer): void {
    if (a !== 'yes' || this.leaving || this.fadingOut || isLeaving(this)) return;
    this.leaving = true;
    // Hunt 13: the wake-up stops here, so its next beat (a boom, the start of a line) is not heard over the fade.
    markLeaving(this);
    voiceBus.hush();
    sfxSelect();
    this.fadeOutThen(() => startChoice(this));
  }

  private async run(): Promise<void> {
    const room = this.room;
    // The dad who wakes her (src/rules/cast.ts), drawn in his form for this
    // episode and speaking in his own voice (`w` is the person).
    const wForm = wakerId();
    const w = personOf(wForm);
    const { places } = this;
    await this.wait(800);

    // The waker comes in through the door, which goes again behind them.
    this.showDoor();
    this.doorOpens();
    const waker = this.enter(wForm, room.door);
    await this.guard(waker.walk(places.waker, 900));
    this.hideDoor();
    waker.setBob(5, 800);
    await this.speak(wakeLine(w, wakeKey('up')));

    // Up she pops: on her green (the dot over the bed), or by herself.
    await this.awaitWake();
    this.wakeUp();
    await this.wait(500);
    // From here on she plays while they talk: every line is one she may act over (item 215).
    await this.tellLines(wakeLine(w, wakeKey('good')));

    // The other dad, some mornings (item 025): he comes in too, says hello
    // half the time, and is otherwise just there.
    // He walks round to the foot of her bed and stays there.
    if (episode.secondary) {
      const sp = personOf(episode.secondary);
      this.showDoor();
      this.doorOpens();
      const s2 = this.enter(episode.secondary, room.door);
      this.time.delayedCall(600, () => this.hideDoor());
      await this.guard(s2.walk(places.second, 1600));
      s2.setBob(5, 820);
      if (Math.random() < 0.5) await this.tellLines(wakeLine(sp, 'hi'));
    }

    // The helper pops in beside the waker.
    const h = helper();
    let friend: Actor | null = null;
    if (personOf(h) !== w) {
      const { x: hx, y: hy } = places.helper;
      const f = (friend = this.enter(h, places.helper));
      popIn(this, f.obj, f.obj.scale);
      burst(this, hx, hy - 70, { count: 50, colors: [0xffffff, 0xff9ad5, 0x7ad9ff, 0xffd23f] });
      sfxSummon();
      if (hoHos(h)) sfxHoHo();
      this.time.delayedCall(400, () => f.setBob(7, 650));
      await this.tellLines(wakeLine(w, wakeCastKey('helper', personOf(h))));
    }

    // The bad news: the room goes dark and the villain's mess thumps in.
    this.round = 'bedroom:news';
    flash(this, 0x220022, 450);
    sfxBoom(2);
    shake(this, 5, 600);
    // Never under the grown-ups: where they stand now and where they step to.
    const feet = (x: number, y: number) => new Phaser.Geom.Rectangle(x - 70, y - 130, 140, 150);
    const toys = room.objects.map((o) => new Phaser.Geom.Rectangle(o.x - o.w / 2, o.y - o.h, o.w, o.h + 20));
    const show = room.show ? [new Phaser.Geom.Rectangle(room.show.x - 190, room.show.y - 340, 380, 360)] : [];
    const avoid = [...toys, ...show, ...Object.values(places).map((p) => feet(p.x, p.y))];
    const mood = applyHouseMood(this, episode.villain, { reveal: true, seed: 11, floor: this.floor, avoid });
    await Promise.all([this.tellLines(wakeLine(w, wakeCastKey('bad', episode.villain))), this.guard(mood.revealed)]);

    // A far-off taunt: heard, not seen.
    const taunt = bedroomTaunt();
    // A new episode's taunts start uncounted; this one counts toward the battle's (item 087).
    tauntsSaid.clear();
    if (taunt) {
      shake(this, 2, 300);
      const id = fighterId(episode.villain, true);
      tauntsSaid.set(id, [taunt.key]);
      await this.guard(voiceBus.say(tauntLine(id, taunt.key), 'bark'));
    }

    // The door pops out and is hers at once; the helper says where they will train as she goes
    // (item 025's quest line; item 207: she waited out this line and "Find the door!" too).
    if (this.doorSpot) {
      this.showDoor();
      sfxSummon();
      this.doorSpot.enabled = true;
      burst(this, this.doorSpot.x, this.doorSpot.y - 100, { count: 30 });
      // A warm glow behind the door straight away (the hub's front door look).
      this.doorGlow(this.doorSpot, -100);
    }
    this.newsDone = true;
    // The grown-ups step over beside the door, off the toys: the way out.
    this.stepAside(waker, places.wakerAside);
    if (friend) this.stepAside(friend, places.helperAside);
    this.time.delayedCall(DOOR_SPARKLE_MS, () => this.sparkleDoor());
    this.walkedFrom = { x: this.player.x, y: this.player.y };
    const quest = this.tellLines(questSetupLine());
    this.round = 'bedroom:door';
    const heard = await quest;
    // Not told to find a door she is already walking to, or has just asked about; carried off by a ride is not walking.
    if (heard && !this.leaving && !this.setOff(this.walkedFrom)) await this.tellLines(wakeLine(w, wakeKey('door')));
  }

  /** Somebody comes into the room, standing at `at`; what they say shows by them. */
  private enter(id: string, at: { x: number; y: number }): Actor {
    const img = this.castSprite(id, at.x, at.y);
    const who = new Actor(this, img, { x: at.x, y: at.y }, img.displayHeight);
    this.people.push(who);
    // By where they stand, not by where a show has just thrown them.
    this.caption.track(personOf(id), () => (img.active ? who.home : null));
    return who;
  }

  private stepAside(who: Actor, to: { x: number; y: number }): void {
    who.setBob(6, 750);
    void who.walk(to, 1000);
  }

  /** Hold "Wake up!" until green on the bed, or WAKE_WAIT_MS. */
  private async awaitWake(): Promise<void> {
    if (!this.bedSpot) return;
    this.bedSpot.enabled = true;
    await this.guard(Promise.race([new Promise<void>((resolve) => (this.wakeResolve = resolve)), this.wait(WAKE_WAIT_MS)]));
    this.wakeResolve = null;
    this.bedSpot.enabled = false;
  }

  /** In bed, on the pillow end. */
  private tuckIn(): void {
    const { x, y } = this.room.bed;
    if (!this.room.show || !this.bedImg) return this.player.place(x - 30, y - 30);
    const [lx, ly] = this.at.lie;
    this.player.place(x + (lx - 0.5) * this.bedImg.displayWidth, y + (ly - 1) * this.bedImg.displayHeight);
  }

  /** A little 💤 rising off the bed while she sleeps. */
  private floatZ(): void {
    if (!this.asleep) return;
    const { x, y } = this.room.bed;
    const z = this.add.text(x + 40 + Math.random() * 30, y - 150, '💤', { fontSize: '34px' }).setOrigin(0.5).setDepth(DEPTH.fx);
    z.setScale(0.5);
    this.tweens.add({ targets: z, y: z.y - 80, scale: 1.1, alpha: { from: 1, to: 0 }, duration: 1800, ease: 'Sine.easeOut', onComplete: () => z.destroy() });
  }

  private wakeUp(): void {
    const { x, y } = this.room.bed;
    this.asleep = false;
    this.walking = true;
    this.zzz?.remove();
    this.breathing?.remove();
    this.breathing = null;
    this.player.place(x + 170, y + 50);
    // Out of bed in her form for this episode (chef Julia when Dada Jason is
    // the ally), dressed in the burst: asleep she is in her default images.
    this.player.setArt(walkArt(episode.hero));
    this.player.root.setScale(1, 0.3);
    this.tweens.add({ targets: this.player.root, scaleY: 1, duration: 260, ease: 'Back.easeOut' });
    this.player.hop();
    sfxBoing();
    burst(this, x + 170, y - 20, { count: 40 });
  }

  /** The door pops out of the wall. */
  private showDoor(): void {
    const obj = this.doorSpot?.obj;
    if (!obj) return;
    this.tweens.killTweensOf(obj);
    obj.setVisible(true);
    popIn(this, obj);
  }

  /** The door shrinks back into the wall. */
  private hideDoor(): void {
    const obj = this.doorSpot?.obj;
    if (!obj) return;
    this.tweens.killTweensOf(obj);
    this.tweens.add({ targets: obj, scale: 0, duration: 260, ease: 'Back.easeIn', onComplete: () => obj.setVisible(false) });
  }

  private doorOpens(): void {
    if (!this.doorImg) return;
    const s = this.doorImg.scale;
    squash(this, this.doorImg, s, s, 0.18, 140);
    sfxWhoosh();
  }

  /** She has not found the door for a while: it sparkles, gently. */
  private sparkleDoor(): void {
    const spot = this.doorSpot;
    if (!spot || this.leaving || spot.obj.getData('sparkling')) return;
    spot.obj.setData('sparkling', true);
    const b = spot.obj.getBounds();
    this.sparkleSpot(spot, b.centerY, b.width, b.height, spot.obj.depth + 1, 0.8, 80);
  }

  override update(time: number, deltaMs: number): void {
    super.update(time, deltaMs);
    const dt = Math.min(0.05, deltaMs / 1000);
    for (const o of this.crowd()) o.update(dt);
    if (this.show) {
      const rode = this.show.riding;
      this.show.update(dt);
      // Where a ride puts her down is where her own walk starts.
      if (rode || this.show.riding) this.walkedFrom = { x: this.player.x, y: this.player.y };
      for (const f of this.show.followers) f.update(dt);
      for (const s of this.showSpots) s.enabled = !this.asleep && !this.show.busy;
    }
    if (!this.asleep) return;
    // Tucked in: she stays in bed until she is woken.
    this.tuckIn();
    // Any button while asleep: a puff of 💤 and a little boing (green on the
    // bed while "Wake up!" waits is the wake-up itself, not a puff).
    const waking = this.wakeResolve && !this.locked && this.controls.pressed('green');
    if (this.controls.anyFace() && !waking && gameNow() >= this.puffAt) {
      this.puffAt = gameNow() + 250;
      for (let i = 0; i < 3; i++) this.time.delayedCall(i * 120, () => this.floatZ());
      sfxBoing();
    }
  }

  protected override hint(): void {
    // The door line she heard, its variant too (item 069: yellow always said variant 1).
    if (!this.newsDone) return;
    this.hinting = true;
    void this.tellLines(wakeLine(personOf(wakerId()), wakeKey('door'))).then(() => (this.hinting = false));
  }

  /** Free play (item 060): not while she is tucked in (any button is the 💤 puff then); once she is up, yes. */
  protected override playOpen(): boolean {
    return !this.asleep && this.walking;
  }

  /** Yellow says the door line only once the news is done, and does not cut itself short; else it casts. */
  protected override hasHint(): boolean {
    return this.newsDone && !this.hinting;
  }

  /**
   * In a magic room the news stays at the top, over the showpiece's head: weighed with the rest, a tall one
   * (the clock) sent it down over the toys and the dad who was talking (hunt 16).
   */
  protected override keepOut(): KeepOut[] {
    return this.room.show ? [{ x: 0, y: GAME_HEIGHT / 2, w: GAME_WIDTH, h: GAME_HEIGHT / 2 }] : super.keepOut();
  }

  /** Clear of three lines of news (hunt 16: at the egg, the globe and the door the dot was hidden behind them). */
  protected override readonly dotTop = 224;

  /** On a ride she goes where it takes her, nothing else is in reach, and green is the ride's own. */
  protected override moveScale(): number {
    return this.show?.riding ? 0 : 1;
  }

  protected override nearestSpot(): Spot | null {
    return this.show?.riding ? null : super.nearestSpot();
  }

  protected override onGreen(): boolean {
    if (!this.show?.riding) return false;
    this.show.green();
    return true;
  }

  protected override takes(spot: Spot): boolean {
    return !this.toys.some((t) => t.spot === spot && t.busy);
  }

  protected choose(spot: Spot): void {
    if (spot.id === 'bed') {
      if (this.asleep && !this.locked) this.wakeResolve?.();
      return;
    }
    if (this.locked || this.asleep) return;
    if (spot.id === 'door') {
      if (!this.newsDone || this.leaving) return;
      this.leaving = true;
      this.doorOpens();
      sfxSelect();
      burst(this, spot.x, spot.y - 100, { count: 50 });
      this.done();
      return;
    }
    if (this.show && this.showSpots.includes(spot)) {
      if (!this.show.busy) this.show.press(spot);
      return;
    }
    const toy = this.toys.find((t) => t.spot === spot);
    if (toy) react(this.toyRoom, toy);
  }

  /** The magic room's showpiece, with all it may touch. */
  private buildShow(): void {
    const { room } = this;
    if (!room.show) return;
    const pieces = setPieces(room);
    this.show = new SHOWPIECES[room.show.kind]({
      scene: this,
      spec: room,
      show: room.show,
      at: this.at,
      hero: this.player,
      controls: this.controls,
      floor: this.floor,
      toys: this.toys,
      people: () => this.people,
      crowd: () => this.crowd(),
      spot: (id, x, y, children) => {
        const spot = this.addSpot(id, x, y, children);
        // Against the wall, over the bed: everybody on the floor draws over it.
        spot.obj.setDepth(1);
        spot.enabled = false;
        this.showSpots.push(spot);
        return spot;
      },
      // '__BASE': a showpiece cuts its picture into frames (the snowman's balls), and Phaser's default is then the first cut.
      piece: (name, x = 0, y = 0) => fitImage(this.add.image(x, y, bedsetArt(room.id, name), '__BASE').setOrigin(0.5, 1), pieces[name]!.w, pieces[name]!.h),
      clearOf: (x, y) => this.clearOf(x, y),
    });
    this.show.build();
  }

  /** Everything that can jump. */
  private crowd(): Actor[] {
    return [...this.toys, ...this.people, ...(this.bed ? [this.bed] : [])];
  }

  /** Where the grown-ups stand to talk and step aside to, and the helper; named once: decals and her friends keep off them. */
  private get places() {
    const { waker, door } = this.room;
    return {
      waker,
      helper: { x: waker.x - 140, y: waker.y + 20 },
      // The waker just below the door's sill, the helper between the toys and the door: no toy and no part of the door covered.
      wakerAside: { x: door.x, y: door.y + 180 },
      helperAside: { x: door.x - 140, y: door.y + 50 },
      second: SECOND_SPOT,
    };
  }

  /** May a friend of hers stand at (x, y)? Not in the way out, nor where it would hide a talker's face. */
  private clearOf(x: number, y: number): boolean {
    const { door } = this.room;
    if (Math.abs(x - door.x) < 105) return false;
    return Object.values(this.places).every((p) => Math.abs(x - p.x) > 85 || y < p.y - 30 || y > p.y + 110);
  }

  /** What is not as it stands at rest (hunt 16): once every show and toy is done, nothing should be. */
  private loose(): string[] {
    const { player } = this;
    const off = (o: Actor) => [Math.abs(o.rise) > 1 ? `rise ${Math.round(o.rise)}` : '', o.rate === 1 ? '' : `rate ${o.rate}`];
    const say = (id: string, what: string[]) => (what.some(Boolean) ? [`${id}: ${what.filter(Boolean).join(', ')}`] : []);
    return [
      ...this.toys.flatMap((t) => {
        const { img, spot, home } = t;
        return say(t.spec.id, [
          ...off(t),
          Math.hypot(home.x - spot.x, home.y - spot.y) > 2 ? `moved ${Math.round(home.x - spot.x)},${Math.round(home.y - spot.y)}` : '',
          Math.hypot(img.x, img.y) > 2 ? `picture off ${Math.round(img.x)},${Math.round(img.y)}` : '',
          Math.abs(img.angle) > 1 ? `turned ${Math.round(img.angle)}` : '',
          Math.abs(img.scaleX / t.scale - 1) > 0.03 || Math.abs(img.scaleY / t.scale - 1) > 0.03 ? 'out of shape' : '',
          img.isTinted ? 'tinted' : '',
          t.dressed ? 'dressed' : '',
        ]);
      }),
      ...this.people.flatMap((p, i) => say(`person ${i}`, off(p))),
      ...(this.bed ? say('bed', off(this.bed)) : []),
      ...say('hero', [Math.abs(player.rise) > 1 ? `rise ${Math.round(player.rise)}` : '', Math.abs(player.size - 1) > 0.02 ? `size ${player.size.toFixed(2)}` : '', player.over === null ? '' : `over ${player.over}`]),
    ];
  }

  protected override extraHooks(): Partial<NonNullable<typeof hookState.room>> {
    const { show, player } = this;
    return {
      bedroom: {
        id: this.room.id,
        asleep: this.asleep,
        turn: show?.turn ?? 0,
        busy: show?.busy ?? false,
        riding: show?.riding ?? false,
        state: show?.state() ?? '',
        followers: show?.followers.length ?? 0,
        hero: { rise: player.rise, size: player.size },
        toys: this.toys.map((t) => ({ id: t.spec.id, busy: t.busy, dressed: t.dressed })),
        people: this.people.map((p) => ({ id: p.obj instanceof Phaser.GameObjects.Image ? p.obj.texture.key : '', x: Math.round(p.obj.x), y: Math.round(p.obj.y), h: Math.round(p.tall) })),
        loose: this.loose(),
      },
    };
  }
}
