/**
 * The art gate (item 065): every scene starts through `startScene`, which
 * starts it at once when its art (`artFor`) is loaded and otherwise holds it
 * behind the Wait scene, a short friendly transition, until it is. No scene
 * shows a gap because loading lagged.
 *
 * Once a scene has opened, the art of the scenes that can follow it loads in
 * the background (`prefetch`), so the gate is nearly always open by the time
 * she gets there.
 */

import Phaser from 'phaser';

import { ROSTER } from '../../content/battle/roster';
import { cardArt, charArt } from '../../content/art/assets';
import { currentStep, episode, onSideTrip, planFor, sceneForStep, steps, type Slot, type Step } from '../episode/Episode';
import { markLeaving } from '../sceneGen';
import type { SceneKey } from '../scenes/keys';
import type { WaitData } from '../scenes/WaitScene';
import { voiceBank } from '../voice/VoiceBank';
import { artBank } from './ArtBank';
import { artFor, isParkedScene } from './needs';

/** The scene a step opens on, or null for none to prefetch: a parked scene's `artFor` is every picture. */
function sceneOf(step: Step | undefined): SceneKey | null {
  if (!step) return null;
  const scene = sceneForStep(step);
  return isParkedScene(scene) ? null : scene;
}

/** The art of the scenes that may come after `key`, for the background queue. */
function upcoming(key: SceneKey): string[] {
  // One game by itself (item 225): after it she is back where she was, and that art is loaded.
  if (onSideTrip()) return [];
  const next = steps()[episode.stepIndex + 1];
  const out: string[] = [];
  const add = (scene: SceneKey | null, draw = false) => {
    if (scene) out.push(...artFor(scene, draw));
  };
  switch (key) {
    case 'Title':
      add(sceneOf(next));
      add('Bedroom');
      // The duel under the logo picks from what has loaded (TitleScene): every form, in the background.
      out.push(...ROSTER.flatMap((c) => [cardArt(c.id), charArt(c.id, false), ...(c.evil ? [charArt(c.id, true)] : [])]));
      break;
    case 'Bedroom':
      // The warm-up's words and pictures are drawn here, early: the bedroom has no
      // reading, so her progress is what the hall would have drawn from.
      add(sceneOf(next), next?.kind === 'grab');
      break;
    case 'Journey':
      add(sceneOf(currentStep()));
      break;
    case 'Hub':
      for (const slot of ['a', 'b', 'counter'] as Slot[]) if (episode.house.plan) add(planFor(slot).scene);
      add('Battle');
      add('Journey');
      break;
    case 'Battle':
      add(sceneOf(next));
      // After the second battle come the recap and the victory scene: drawn here, early, so its art can load during the fight.
      if (next?.kind === 'victory') add('Ending', true);
      add('Journey');
      break;
    case 'Victory':
      add('Ending', true);
      break;
    case 'Ending':
      add('TheEnd');
      break;
    case 'TheEnd':
      add('Title');
      break;
    default:
      if (key.endsWith('Room') || key === 'WordMachine') add('Hub');
      else add(sceneOf(next));
  }
  return out;
}

/** Start scene `key` from `from` once its art is loaded; meanwhile the Wait scene shows. */
export function startScene(from: Phaser.Scene, key: SceneKey, data?: object): void {
  const need = artFor(key, true);
  // Art lost to a passing network error is asked again, in the background (M25).
  artBank.retryFailed(need);
  const missing = artBank.missing(need);
  const target = from.game.scene.getScene(key);
  // Its await chains stop now, not when Phaser stops it on the next step (item 089).
  markLeaving(from);
  target?.events.once(Phaser.Scenes.Events.CREATE, () => artBank.prefetch(upcoming(key)));
  // The scene before it is gone and its own images not made yet: a picture held for a magenta square takes its place (M25).
  target?.events.once(Phaser.Scenes.Events.START, () => artBank.applyHeld());
  if (!missing.length) {
    from.scene.start(key, data);
    return;
  }
  // Nothing is said while it waits: the art goes first, the voice queue after (VoiceBank.pauseWhile).
  voiceBank.pauseWhile(artBank.ensure(missing));
  from.scene.start('Wait' satisfies SceneKey, { key, data, ids: missing } satisfies WaitData);
}
