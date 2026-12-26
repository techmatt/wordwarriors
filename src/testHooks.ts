/**
 * The only surface Playwright may touch: `window.__ww`.
 *
 * Installed only in dev builds or with `?hooks=1` in the URL (Seraphina's
 * were installed unconditionally, cheats included). Scenes publish what a
 * test needs to steer by (`room`, `battle`); tests drive input through the
 * virtual pad and `type()`, never through the keyboard diamond.
 */

import Phaser from 'phaser';

import { musicPlaying } from './audio/music';
import { playStats } from './fx/freePlay';
import { fxStats } from './fx/juice';
import { virtualPad, type Button } from './input/Controls';
import { dadButtonsOpen, dadPress, type DadAnswer } from './input/dadButtons';
import { dadLock, setDadLock } from './input/dadLock';
import { typeLetter } from './input/TextEntry';
import { artBank } from './art/ArtBank';
import { voiceBank } from './voice/VoiceBank';
import { voiceBus, type Priority, type VoiceWait } from './voice/VoiceBus';
import { episode, currentStep, onSideTrip, type EpisodeState } from './episode/Episode';
import type { EscapeMenu } from './menu/Menu';
import { progress } from './state/progress';
import type { ProgressData } from './state/ProgressStore';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { installProbe } from './qa/probe';
import { walkObjects } from './displayList';
import { cast as castAbility, type BattleWorld } from './battle/abilities';
import { EFFECT_BY_WORD } from '../content/phonics/effects';
import type { Fighter } from './battle/Fighter';
import { ARENA_LEFT, ARENA_RIGHT } from './battle/movement';
import { keyOf, type SceneKey } from './scenes/keys';
import { hookState, type BattleInfo, type EndingInfo, type RecapCard, type RoomInfo, type TheEndInfo, type WaitShown } from './hookState';

function hooksEnabled(): boolean {
  return import.meta.env.DEV || new URLSearchParams(location.search).has('hooks');
}

/** A visible Text in a running scene, with its world bounds; `offscreen` when it leaves the 1280×720 frame. */
export interface TextInfo {
  scene: SceneKey;
  text: string;
  bounds: [number, number, number, number];
  offscreen: boolean;
}

/**
 * Every visible text in the running scenes, flagged when it pokes past the
 * screen edge (item 020: nothing is ever cut off). Containers are walked;
 * bounds are world bounds, so a bubble or ribbon's own transform counts.
 */
function visibleText(game: Phaser.Game): TextInfo[] {
  const out: TextInfo[] = [];
  const walk = (scene: Phaser.Scene, objs: Phaser.GameObjects.GameObject[], shown: boolean) => {
    for (const o of objs) {
      const vis = shown && (o as unknown as { visible?: boolean }).visible !== false && ((o as unknown as { alpha?: number }).alpha ?? 1) > 0;
      if (o instanceof Phaser.GameObjects.Container) walk(scene, o.list, vis);
      else if (o instanceof Phaser.GameObjects.Text && vis && o.text.trim()) {
        const b = o.getBounds();
        const slack = 2;
        const offscreen = b.left < -slack || b.top < -slack || b.right > GAME_WIDTH + slack || b.bottom > GAME_HEIGHT + slack;
        out.push({ scene: keyOf(scene), text: o.text, bounds: [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)], offscreen });
      }
    }
  };
  for (const scene of game.scene.getScenes(true)) walk(scene, scene.children.list, true);
  return out;
}

/**
 * What `__ww.state()` reports: `snapshot()`'s declared return type, so the
 * snapshot and the shape the specs read (tests/harness.ts re-exports it) cannot drift.
 */
export interface WWState {
  /** The scene last opened (a `SceneKey`, so a spec's `s.scene === 'Hubb'` fails typecheck); '' before the first. */
  scene: SceneKey | '';
  /** The music playing (src/audio/music.ts), or null. */
  music: string | null;
  step: { kind: string; part?: number; game?: string; what?: string };
  /** The episode, JSON round-tripped (src/episode/state.ts). */
  episode: EpisodeState;
  /** The victory recap's cards so far (item 018: every one has a picture). */
  recap: RecapCard[];
  /** The victory scene (item 027): which, who is in it (villain last), its lines, what has been said. */
  ending: EndingInfo | null;
  /** The recap is said, and stands a moment before the victory scene (item 214). */
  recapDone: boolean;
  /** THE END (item 085): its background, the heroes on it, its words, whether Dad's 2 is waiting. */
  theEnd: TheEndInfo | null;
  /** The room in play and the battle (src/hookState.ts, the scenes' own types: item 122). */
  room: RoomInfo | null;
  battle: BattleInfo | null;
  /** `waits`: lines that came up before their clip was decoded (item 150, VoiceBus `VoiceWait`). */
  voice: { speaking: string | null; /** How far into it, s. */ at: number | null; busy: boolean; history: string[]; waits: VoiceWait[] };
  /** Every Wait screen so far (item 150, src/scenes/WaitScene.ts): the scene it held, the art it waited for, how long (wall clock). */
  waits: WaitShown[];
  fx: Record<string, number>;
  /** Free play (item 060, src/fx/freePlay.ts `playStats`): jumps, shots fired, big shots, shots live now and the most live at once. */
  play: { jumps: number; shots: number; big: number; live: number; maxLive: number };
  /** The progress store's snapshot (src/state/ProgressStore.ts). */
  progress: ProgressData;
  /** The escape menu's page (item 225), or null while it is closed. */
  menu: string | null;
  /** One game is being played by itself. */
  sideTrip: boolean;
}

/** What `__ww.state()` reports. */
function snapshot(menu: EscapeMenu): WWState {
  return {
    scene: hookState.scene,
    step: currentStep(),
    episode: JSON.parse(JSON.stringify(episode)) as EpisodeState,
    room: hookState.room,
    battle: hookState.battle,
    recap: hookState.recap,
    recapDone: hookState.recapDone,
    ending: hookState.ending,
    theEnd: hookState.theEnd,
    voice: { speaking: voiceBus.speaking?.id ?? null, at: voiceBus.speaking?.time?.() ?? null, busy: voiceBus.busy, history: [...voiceBus.history], waits: [...voiceBus.waits] },
    waits: [...hookState.waits],
    fx: { ...fxStats },
    play: { ...playStats },
    music: musicPlaying(),
    progress: progress.snapshot(),
    menu: menu.page,
    sideTrip: onSideTrip(),
  };
}

export function installTestHooks(game: Phaser.Game, menu: EscapeMenu): void {
  if (!hooksEnabled()) return;
  // The bug-hunt checker's probe (item 039, tests/qa/): `?qa=1` only.
  if (new URLSearchParams(location.search).has('qa')) installProbe(game);
  // Test-only instant voice (item 083): a line ends once `state()` has reported it.
  voiceBus.instant = new URLSearchParams(location.search).get('voice') === 'instant';
  voiceBank.skipGroups = voiceBus.instant;
  warmLoop(game);
  (window as unknown as { __ww: WWHooks }).__ww = makeHooks(game, menu);
}

/**
 * Phaser holds the first 120 frames after a start (and a refocus) to 16.7 ms each, two seconds in play. Under the
 * tests' warped clock (`__wwSpeed`, tests/harness.ts) that was two real seconds of every boot at speed 1 whatever
 * the clock (item 202): the same stretch of real time over the speed instead.
 */
function warmLoop(game: Phaser.Game): void {
  const k = (window as unknown as { __wwSpeed?: number }).__wwSpeed ?? 1;
  if (k <= 1) return;
  const loop = game.loop as unknown as { panicMax: number; _coolDown: number };
  loop.panicMax = Math.ceil(loop.panicMax / k);
  loop._coolDown = Math.min(loop._coolDown, loop.panicMax);
}

/** `window.__ww`'s shape: tests/harness.ts imports it as a type, so a renamed or retyped hook fails typecheck there. */
export type WWHooks = ReturnType<typeof makeHooks>;

function makeHooks(game: Phaser.Game, menu: EscapeMenu) {
  return {
    state: (): WWState => {
      const s = snapshot(menu);
      voiceBus.seen();
      return s;
    },
    /** The running scenes' keys (item 092: the harness names them when a teleport seems not to land). */
    scenes: () => game.scene.getScenes(true).map((s) => s.scene.key),
    /**
     * Teleport her (item 083): in a room, or her hero in an open move choice or a story walk. Tests that
     * are not about walking land on the spot instead of steering. False when nothing can be placed.
     */
    place: (x: number, y: number) => {
      for (const s of game.scene.getScenes(true)) {
        const p = (s as unknown as { placeHero?: (x: number, y: number) => boolean }).placeHero;
        if (p?.call(s, x, y)) return true;
      }
      return false;
    },
    /** Art on demand (item 065): images on screen drawn with Phaser's missing texture, art asked for before it loaded, loads in flight. */
    art: () => {
      let missing = 0;
      let magenta = 0;
      const failed = artBank.failedIds();
      for (const s of game.scene.getScenes(true)) {
        walkObjects(s.children.list, (o) => {
          const key = (o as unknown as { texture?: { key: string } }).texture?.key;
          if (key === '__MISSING') missing++;
          if (key && failed.includes(key)) magenta++;
        });
      }
      return { missing, late: artBank.late.map((l) => `${l.id} (${l.scene})`), pending: artBank.pending(), failed, magenta };
    },
    /**
     * Fire a standing fighter's ability now, by its id (hunt 12, M81: the Crushing Coil's look is tested without
     * waiting on the AI's draw), or any word's effect by its word, from her hero (item 198: a word still waiting
     * for its picture included), at `mult` times its power (hunt 14: a rune's 1.3; a super's 2.4 lands as one, `sure`). The fighters' depths, or null when no running scene has a fighter holding it.
     */
    cast: (id: string, mult = 1): number[] | null => {
      for (const s of game.scene.getScenes(true)) {
        const fighters = (s as unknown as { fighters?: Fighter[] }).fighters;
        const word = EFFECT_BY_WORD[id]?.ability;
        const f = fighters?.find((x) => x.alive && (word ? x.team === 'hero' : x.init.abilities.some((a) => a.id === id)));
        if (!fighters || !f) continue;
        // At the villain, as a super goes, not the nearest of its helpers.
        const at = f.team === 'hero' ? fighters.find((x) => x.isMain && x.team === 'villain' && x.alive) ?? null : null;
        const ab = word ?? f.init.abilities.find((a) => a.id === id)!;
        // A super drops the villain's shield first, as the move choice does.
        if (mult >= 2.4) (s as unknown as { sim: { openVillain(): void } }).sim.openVillain();
        castAbility(s as unknown as BattleWorld, f, mult >= 2.4 ? { ...ab, sure: true } : ab, at, mult);
        return fighters.map((x) => x.root.depth);
      }
      return null;
    },
    /** Her hero and the main villain at the two ends of the arena (hunt 14: a super reaches right across). */
    farApart: (): void => {
      for (const s of game.scene.getScenes(true)) {
        for (const f of (s as unknown as { fighters?: Fighter[] }).fighters ?? []) {
          if (f.alive && f.isMain && f.team === 'villain') f.x = ARENA_RIGHT;
          else if (f.alive && f.team === 'hero') f.x = ARENA_LEFT;
        }
      }
    },
    /** The running scenes' objects with this name (hunt 12, M81): each one's type, depth, place and whether it shows. */
    named: (name: string) => {
      const out: { type: string; depth: number; x: number; y: number; visible: boolean }[] = [];
      for (const s of game.scene.getScenes(true)) {
        walkObjects(s.children.list, (o) => {
          const v = o as unknown as { depth: number; x: number; y: number; visible: boolean };
          if (o.name === name) out.push({ type: o.type, depth: v.depth, x: Math.round(v.x), y: Math.round(v.y), visible: v.visible });
        });
      }
      return out;
    },
    input: {
      press: (b: Button) => virtualPad.press(b),
      stick: (x: number, y: number) => virtualPad.stick(x, y),
      hold: (b: Button) => virtualPad.held.add(b),
      release: () => virtualPad.release(),
    },
    type: (letter: string) => typeLetter(letter),
    /** Dad lock (item 038): set it, or read it with no argument. */
    dadLock: (on?: boolean) => {
      if (on !== undefined) setDadLock(on);
      return dadLock.locked;
    },
    /** Dad buttons (item 053): press one (`'yes'` is key 2, `'no'` key 1); returns whether a scene is asking. */
    dad: (a?: DadAnswer) => {
      if (a) dadPress(a);
      return dadButtonsOpen();
    },
    /** Tests can skip the 15+ s of speech in a long flow. */
    hush: () => voiceBus.hush(),
    texts: () => visibleText(game),
    /** Say any line; a bark needs somewhere to hang its bubble (`at`). */
    say: (id: string, priority: Priority = 'instruction', at?: { x: number; y: number }) =>
      voiceBus.say(id, priority, at ? { ...at, bubbleOffset: 0, active: true } : undefined),
  };
}
