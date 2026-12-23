/**
 * A contest that holds each side to a spot of its own (item 199: the snowball
 * fight's forts, the flipping row): her hero in front, the ally beside and a
 * step back, the villain across from them. Everybody faces the contest, sways
 * a little on the spot and is eased back after a knock; her stick still sways
 * her hero (`nudge`). Minions, clones and the combo's cameo roam as in the brawl.
 */

import Phaser from 'phaser';

import { fightPropArt } from '../../../content/battle/fights';
import { fitImage } from '../../fx/juice';
import { FLOOR_BOTTOM, type Fighter } from '../Fighter';
import { ARENA_LEFT, ARENA_RIGHT } from '../movement';
import { BaseStage, ease, type Pt } from './stage';

export abstract class SpotStage extends BaseStage {
  override readonly anchored = true;

  /** The stage's own clock, simulation seconds: it all but stops in a move choice. */
  protected t = 0;
  /** Who is winning, -1 (the villain) .. 1 (the heroes), eased; `kick` is a beat's push that fades. */
  protected lead = 0;
  protected kick = 0;
  /** A beat's fixed lead (the ultimate, the counter, the finish) and how fast the contest runs to it. */
  protected lock: number | null = null;
  protected leadRate = 2.5;
  /** The combo's pair stay where the battle put them until then. */
  private hold: { pair: Fighter[]; until: number } | null = null;

  /** Where the i-th hero stands (0 is hers), and the villain. */
  protected abstract readonly heroSpots: readonly Pt[];
  protected abstract readonly villainSpot: Pt;

  protected spot(f: Fighter): Pt | null {
    if (f === this.host.villain) {
      const { x, y } = this.villainSpot;
      // A giant stands at the front, kept wholly on screen; everybody else at the spot.
      return { x: Math.min(x, ARENA_RIGHT - f.height * 0.45 - 10), y: f.giant ? FLOOR_BOTTOM - 25 : y };
    }
    const i = this.host.heroes.indexOf(f);
    if (i < 0) return null;
    const s = this.heroSpots[Math.min(i, this.heroSpots.length - 1)]!;
    // A big rider or dragon stands in far enough that its card is whole.
    return { x: Math.max(s.x, ARENA_LEFT + f.bodyHalf * 0.75), y: s.y };
  }

  override home(f: Fighter, _i: number): Pt | null {
    return this.spot(f);
  }

  override holds(f: Fighter): boolean {
    return f === this.host.villain || this.host.heroes.includes(f);
  }

  /** The combo's two stay together for `s` seconds (the battle has tweened them side by side). */
  protected holdPair(a: Fighter, b: Fighter, s: number): void {
    this.hold = { pair: [a, b], until: this.t + s };
  }

  override steer(f: Fighter, dt: number): boolean {
    const h = this.host;
    if (h.choosing && f === h.heroes[0]) return false;
    const spot = this.spot(f);
    if (!spot) return false;
    if (f.floored) return true;
    f.vx = 0;
    f.vy = 0;
    // The rest hold where the choice found them: the pads were placed off them there (hunt 11).
    if (h.choosing || h.phase === 'intro') return true;
    if (this.hold && this.t < this.hold.until && this.hold.pair.includes(f)) return true;
    const k = ease(3.5, dt);
    const n = this.nudge(f);
    f.x += (spot.x + Math.sin(this.t * 1.7 + f.uid) * 6 + n.x - f.x) * k;
    f.y += (spot.y + n.y - f.y) * k;
    // The villain's scare leap at the counter is the battle's own lift.
    if (!(f === h.villain && (h.phase === 'counter' || h.phase === 'finish'))) {
      const air = f.init.style === 'fly' ? 70 : f.init.style === 'hover' ? 34 : 0;
      // Grown for the ultimate a big flyer sinks, or its head leaves the top.
      const want = f.growUntil > f.now ? air * 0.3 : air;
      f.lift += (want + (air ? Math.sin(this.t * 2 + f.uid) * 10 : 0) - f.lift) * k;
    }
    f.lean += (Math.sin(this.t * 5 + f.uid) * 0.05 - f.lean) * k;
    return true;
  }

  /** The clock and the lead, each frame: the steered health plus a beat's fading push, or a beat's own fixed lead. */
  protected stepLead(dt: number): void {
    const h = this.host;
    this.t += dt;
    this.kick += (0 - this.kick) * ease(0.35, dt);
    // Either ultimate leans the contest the villain's way while it charges.
    const charging = h.phase === 'ultimate' || h.phase === 'counter';
    const base = charging ? -0.5 : Phaser.Math.Clamp((h.heroFrac() - h.villainFrac()) * 1.5, -0.7, 0.7) + this.kick;
    const want = Phaser.Math.Clamp(this.lock ?? base, -1, 1);
    this.lead += (want - this.lead) * ease(this.lock === null ? 2 : this.leadRate, dt);
  }

  /** A prop's picture, fitted to its box, its bottom middle at (x, y). */
  protected prop(id: string, x: number, y: number, w: number, h: number, depth: number): Phaser.GameObjects.Image {
    return fitImage(this.scene.add.image(x, y, fightPropArt(id)).setOrigin(0.5, 1), w, h).setDepth(depth);
  }

  /** Throw `obj` in an arc to a place that may move, over `ms` of the fight's clock; then `land`. `turn`: point it along its path (0 for art facing right). */
  protected lob(obj: Phaser.GameObjects.Image, from: Pt, to: () => Pt, arc: number, ms: number, land: () => void, turn: number | null = null): void {
    let last = from;
    obj.setPosition(from.x, from.y);
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      onUpdate: (tw) => {
        if (!obj.active) return;
        const v = tw.getValue() ?? 0;
        const b = to();
        const at = { x: from.x + (b.x - from.x) * v, y: from.y + (b.y - from.y) * v - Math.sin(v * Math.PI) * arc };
        if (turn !== null && (at.x !== last.x || at.y !== last.y)) obj.setRotation(Math.atan2(at.y - last.y, at.x - last.x) + turn);
        last = at;
        obj.setPosition(at.x, at.y);
      },
      onComplete: () => {
        if (!obj.active) return;
        this.scene.tweens.killTweensOf(obj);
        obj.destroy();
        land();
      },
    });
  }
}
