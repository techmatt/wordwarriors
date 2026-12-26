/**
 * What this game has in the escape menu (./Menu.ts): keep playing, a new game, one game by itself, choice mode, the
 * grown-ups page. What each does to her episode is src/episode/Episode.ts's.
 */

import Phaser from 'phaser';

import { leaveTrip, newGame, onSideTrip, onSideTripOver, pickCharacters, playAside, tripFromTitle, underWay, type Place } from '../episode/Episode';
import { ASIDE_GAMES } from '../episode/asideGames';
import { isLeaving } from '../sceneGen';
import { keyOf } from '../scenes/keys';
import { openParent } from '../scenes/ParentScene';
import type { WaitData } from '../scenes/WaitScene';
import { EscapeMenu, type MenuButton, type MenuPage } from './Menu';
import { freeze, thaw } from './pause';

export function installMenu(game: Phaser.Game): EscapeMenu {
  /** The scene that is on; none while the game boots. */
  const here = (): Phaser.Scene | undefined => game.scene.getScenes(true).find((s) => keyOf(s) !== 'Boot');
  /** Something picked is about to happen. */
  let going = false;
  // On the grown-ups page Esc is the way back.
  const mayOpen = () => {
    const s = here();
    return !going && s !== undefined && keyOf(s) !== 'Parent';
  };

  const menu: EscapeMenu = new EscapeMenu({ first: () => first(), mayOpen, freeze: () => freeze(game), thaw: () => void thaw(game) });

  /** Close the menu and do `go` before anything moves; a scene already on its way out goes first, as what she did there counts. */
  const leave = (go: (from: Phaser.Scene) => void) => {
    const step = () => {
      const s = here();
      if (!s || isLeaving(s) || (s as { onItsWay?: boolean }).onItsWay) return;
      game.events.off(Phaser.Core.Events.PRE_STEP, step);
      going = false;
      go(s);
    };
    game.events.on(Phaser.Core.Events.PRE_STEP, step);
    going = true;
    menu.close();
  };

  /** `go`, once she may leave the episode she is in the middle of. */
  const asking = (go: (from: Phaser.Scene) => void) => () => {
    const s = here();
    // On the title with green pressed, one is about to begin.
    const begins = s !== undefined && keyOf(s) === 'Title' && (s as { onItsWay?: boolean }).onItsWay;
    if (!underWay() && !begins) return leave(go);
    menu.show({ id: 'leave', title: 'Leave this episode?', buttons: [{ label: 'Leave it', onPick: () => leave(go) }, back] });
  };

  const games = (): MenuPage => ({
    id: 'games',
    title: 'Pick a game and its level',
    cards: ASIDE_GAMES.map(({ id, name, glyph, levels }) => ({
      picture: glyph,
      name,
      picks: levels.map((l) => ({ label: String(l), onPick: () => leave((from) => playAside(from, id, l, placeOf(from))) })),
    })),
    buttons: [back],
  });

  const first = (): MenuPage => ({
    id: 'menu',
    buttons: [
      { label: 'Keep playing', onPick: () => menu.close() },
      // Only while one game is being played by itself.
      ...(onSideTrip() ? [{ label: tripFromTitle() ? 'Back to the title' : 'Back to her episode', onPick: () => leave(leaveTrip) }] : []),
      { label: 'New game', onPick: asking(newGame) },
      { label: 'Pick a game', onPick: () => menu.show(games()) },
      { label: 'Pick characters', onPick: asking(pickCharacters) },
      { label: 'Grown-ups page', onPick: () => leave((from) => void (keyOf(from) !== 'Parent' && openParent(from, toParent(placeOf(from))))) },
    ],
  });
  const back: MenuButton = { label: 'Back', onPick: () => menu.show(first()) };

  menu.install();
  game.events.on(Phaser.Core.Events.POST_STEP, () => menu.showGear(mayOpen()));
  // A side trip is over: the menu again, over her own screen, before a word is said there.
  onSideTripOver((key) => {
    const scene = game.scene.getScene(key);
    scene?.events.once(Phaser.Scenes.Events.CREATE, () => {
      // Not the black it fades in from.
      scene.cameras.main.resetFX();
      menu.open();
    });
  });
  return menu;
}

/** Where `scene` is to be come back to: itself, or the one it only waits for. */
function placeOf(scene: Phaser.Scene): Place {
  const data = scene.sys.getData() as object | undefined;
  if (keyOf(scene) !== 'Wait') return { key: keyOf(scene), ...(data ? { data } : {}) };
  const held = data as WaitData;
  return { key: held.key, ...(held.data ? { data: held.data } : {}) };
}

const toParent = ({ key, data }: Place) => ({ back: key, ...(data ? { data } : {}) });
