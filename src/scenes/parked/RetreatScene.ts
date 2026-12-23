/**
 * The retreat: after the ultimate floors them, the heroes regroup at a hidden
 * campfire. Framed as "too strong, get ready", never as losing: everybody is
 * bouncy and fine, and the narrator names the counter-item that will win.
 *
 * She walks to the anvil-sparkle and presses green to go and make it, so the
 * transition into Spell the Spell is her choice.
 *
 * Parked (CLAUDE.md): out of the episode, kept on purpose; reach it with ?scene=retreat (BootScene).
 */

import Phaser from 'phaser';

import { fighterId, narratorLine, tauntLine, villainKey } from '../../../content/voice/ids';
import { voiceBus } from '../../voice/VoiceBus';
import { sfxSelect } from '../../audio/sfx';
import { GAME_WIDTH } from '../../config';
import { castArt, episode, narrator, villainSpec } from '../../episode/Episode';
import { bob, burst } from '../../fx/juice';
import { TEX } from '../../fx/textures';
import { RoomScene, type Spot } from '../../world/RoomScene';
import type { SceneKey } from '../keys';

export class RetreatScene extends RoomScene {
  constructor() {
    super('Retreat' satisfies SceneKey);
  }

  protected background(): string {
    return 'room_camp';
  }

  protected build(): void {
    // The campfire: a column of flickering sparks.
    this.add.particles(GAME_WIDTH / 2, 470, TEX.spark, {
      speedY: { min: -160, max: -60 },
      speedX: { min: -30, max: 30 },
      scale: { start: 1.6, end: 0 },
      lifespan: 900,
      frequency: 30,
      tint: [0xff7b00, 0xffd23f, 0xff3d00],
      blendMode: Phaser.BlendModes.ADD,
    }).setDepth(470);
    this.art('prop_tent', 260, 200, 230, 430).setDepth(430);

    const friends = [episode.ally ?? narrator()];
    friends.forEach((id, i) => {
      const img = this.art(castArt(id), 110, 140, 860 + i * 130, 520);
      img.setDepth(520);
      bob(this, img, 6, 700);
    });

    const item = villainSpec().counter;
    const img = this.art(`item_${item.id}`, 120, 120);
    img.setAlpha(0.45);
    const glow = this.add.circle(0, -60, 70, 0xffd23f, 0.25);
    this.tweens.add({ targets: glow, scale: 1.3, alpha: 0.5, duration: 600, yoyo: true, repeat: -1 });
    const spot = this.addSpot('forge', 1100, 560, [glow, img], true);
    spot.enabled = false;
    this.player.place(520, 560);

    // The villain looms small on a far hill, waiting.
    const vs = villainSpec();
    const looming = this.art(castArt(vs.id, true), 70, 88, 1150, 300).setDepth(10);
    looming.setTint(0x9a8aaa);
    this.tweens.add({ targets: looming, y: 294, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    void (async () => {
      const gloat = vs.evil.taunts[1] ?? vs.evil.taunts[0];
      if (gloat) await this.say(tauntLine(fighterId(vs.id, true), gloat.key));
      await this.narrate('retreat_1', 'retreat_2', villainKey('need_item', episode.villain));
      spot.enabled = true;
      burst(this, spot.x, spot.y - 60, { count: 40 });
      void voiceBus.say(narratorLine(narrator(), 'forge_intro'));
    })();
  }

  protected override hint(): void {
    void this.narrate(villainKey('need_item', episode.villain));
  }

  protected choose(_spot: Spot): void {
    if (this.locked) return;
    sfxSelect();
    this.done();
  }
}
