/**
 * What the bug-hunt checker plays: the scenarios (`SCENARIOS`), their batches, and which of them this run asks for
 * (`QA_SET`, `QA_LOOK`). Data only: nothing here touches a page.
 */

import { readFileSync } from 'node:fs';

import { BANK } from '../../content/phonics/bank';
import { FRAMES } from '../../content/phonics/sentences';
import type { ProgressData } from '../../src/state/ProgressStore';

export interface Scenario {
  name: string;
  query: string;
  /** Wrong answers first everywhere: the warm-up, the rooms, the pads, the machine. */
  wrong?: boolean;
  /** Episodes back to back (counts compared between them). */
  episodes?: number;
  /**
   * Progress to start from: `firm` makes the level-1 words solid, so blends and digraphs come up; `level2` (hunt 14)
   * every word firm, every help ramp recorded at 2 and every frame solid, so all of DIFFICULTY 2 shows at once;
   * `save` a **copy** of her progress.json, named by `QA_SAVE` (skipped without it; never the live file).
   */
  progress?: Seeded;
  /** Toggle dad lock in each room and check green does nothing. */
  dadLock?: boolean;
  /** Stand still for `IDLE_MS` at each choice first (the stick hint, the re-prompts). */
  idle?: boolean;
  /** A busy child (item 069): blue, red and yellow pressed all episode (free play's casts, yellow's replays). */
  mash?: boolean;
  /** Hunt 15: a child of four at every choice (`slowChild.ts`): early greens, wandering off, standing still, up to three misses. */
  slow?: boolean;
  quick?: boolean;
  /**
   * The batch it plays in, only with `QA_SET=<batch>` (or `all`); none: the first batch, the default.
   * `more` the second, added by the first hunt; `new` the third, by the second hunt (item 069);
   * `lenses` the fourth, by the third hunt (item 080); `recent` the fifth, by the fourth hunt
   * (item 089); `cast` the seventh hunt's (item 116): the new allies and villains, the story fight;
   * `hunt8` the eighth hunt's (item 125): items 119-123's changes; `hunt9` the ninth hunt's
   * (item 129): items 126-128's changes; `hunt10` the tenth's (item 135): items 130-134's;
   * `hunt11` the eleventh's (item 142): items 137-141's; `hunt12` the twelfth's (item 164): items 147-163's;
   * `hunt13` the thirteenth's (item 181): choice mode (174), Meryl (171-175), item 178's words;
   * `hunt14` the fourteenth's (item 203): difficulty 2 and item 198's words, items 194-200's cast, with
   * `qa help <room>`, `qa fight <villain> <ally>` and `qa status <fight>` beside its scenarios;
   * `hunt15` the fifteenth's (item 212): items 206-209's changes, most of it played by the slow child;
   * `hunt16` the sixteenth's (item 220): Evil Julia, the sentence game's turn, the recap, with `qa bedroom <room>`
   * and `qa fight julia <ally>` beside its scenarios.
   */
  batch?: Batch;
  /** Item 080: reload the page at each of these points, one per episode started from the title. */
  reloadAt?: Point[];
  /** Item 080: switch the tab away and back every so often (Phaser's hidden and blur events). */
  hide?: boolean;
  /** Item 080: resize the window every so often. */
  resize?: boolean;
  /** Item 080: voice and art fetches slowed (`slow`), or some of them failing (`flaky`). */
  net?: 'slow' | 'flaky';
  /** Item 080: at every point, dad lock on, every button pressed, nothing may move; then off. */
  lockAll?: boolean;
  /** Item 080: at every point, the grown-ups page (F9) and back. */
  parentAll?: boolean;
  /** Item 089: minigame debug mode (key 0) at each of these points: a game from its pedestal, then 0 back; nothing may stay. */
  debugAt?: Point[];
  /** Item 089: every button, F2, F4 and F9 mashed at the recap and THE END before Dad's 2; only 2 may leave. */
  endMash?: boolean;
  /** Item 089: no voice manifest (a fresh checkout, a broken junction): captions only (item 082's M19). */
  voiceless?: boolean;
  /** Hunt 9: at each of these points, Dad erases all progress on the grown-ups page (F8 twice) and comes back. */
  eraseAt?: Point[];
  /**
   * Hunt 13: choice mode (item 174), every episode: from the title's blue or Dad's 2 in the bedroom, she
   * picks `ally` (a person's id) and `villain`; yellow once on the ally cards, and with `back` red from the
   * villain cards and the ally chosen again. `pick-*` issues check the episode got exactly those two.
   */
  choice?: { via: 'title' | 'bedroom'; ally: string; villain: string; back?: boolean };
  /** Hunt 13: with `mash`, the busy child also hunts and pecks on the keyboard: A-Z, 3-9, Shift, Tab. */
  keys?: boolean;
}

/** A scenario batch past the first, named as `QA_SET` names it. */
const BATCHES = ['more', 'new', 'lenses', 'recent', 'cast', 'hunt8', 'hunt9', 'hunt10', 'hunt11', 'hunt12', 'hunt13', 'hunt14', 'hunt15', 'hunt16'] as const;
type Batch = (typeof BATCHES)[number];

/** Where in an episode the item-080 probes act (`episode` calls `at` at each); `pick` is choice mode's ally cards (hunt 13). */
export type Point = 'title' | 'pick' | 'bedroom' | 'entry' | 'hub1' | 'room_a' | 'room_b' | 'battle1' | 'choice1' | 'hub2' | 'attic' | 'choice2' | 'ending' | 'victory';

export const SCENARIOS: Scenario[] = [
  { name: 'default', query: 'cast=default', quick: true },
  { name: 'seed101', query: 'seed=101&games=all', quick: true },
  { name: 'wrong_seed102', query: 'seed=102&games=all', wrong: true, quick: true },
  { name: 'seed103', query: 'seed=103&games=all' },
  { name: 'seed104', query: 'seed=104&games=all' },
  { name: 'chef_cookoff', query: 'seed=105&ally=dada_jason&villain=smaug&fight=cook_off&games=all' },
  { name: 'knight_race', query: 'seed=106&ally=dada_jason_warrior&villain=smaug&fight=sky_race' },
  { name: 'lifter_tug', query: 'seed=107&ally=dada_matt_lifter&villain=jormungandr&fight=sea_tug&games=all' },
  { name: 'cyber_clash', query: 'seed=108&ally=dada_matt_cyber&villain=bavmorda&fight=spell_clash', dadLock: true },
  { name: 'scar_brawl', query: 'seed=109&ally=scar&villain=tiamat&fight=brawl&games=all' },
  { name: 'noally_warlock', query: 'seed=110&ally=none&villain=dada_jason_warlock&primary=dada_matt&secondary=1' },
  { name: 'blade_machine', query: 'seed=111&ally=dada_matt_blade&villain=bavmorda&game=word_machine', wrong: true },
  { name: 'firm_blends', query: 'seed=112&games=all', progress: 'firm' },
  { name: 'all_solid', query: 'seed=113&games=all', progress: 'all' },
  { name: 'soak3', query: 'seed=114&games=all', episodes: 3 },
  // The second batch (item 039): the other places and forms, an idle child, more random casts.
  { name: 'idle_default', query: 'cast=default', idle: true, batch: 'more' },
  { name: 'builder_treehouse', query: 'seed=201&ally=dada_matt&villain=bavmorda&games=all', batch: 'more' },
  { name: 'warlock_ally', query: 'seed=202&ally=dada_jason_warlock&villain=jormungandr', batch: 'more' },
  { name: 'ellie_home_race', query: 'seed=203&ally=ellie&villain=smaug&place=home&fight=sky_race&games=all', batch: 'more' },
  { name: 'scar_wrong_clash', query: 'seed=204&ally=scar&villain=bavmorda&fight=spell_clash', wrong: true, batch: 'more' },
  { name: 'jason_wakes', query: 'seed=205&ally=scar&villain=tiamat&primary=dada_jason&secondary=1&games=all', batch: 'more' },
  { name: 'machine_solid', query: 'seed=206&game=word_machine', progress: 'all', batch: 'more' },
  { name: 'seed207', query: 'seed=207&games=all', batch: 'more' },
  { name: 'seed208', query: 'seed=208&games=all', batch: 'more' },
  { name: 'seed209', query: 'seed=209&games=all', wrong: true, batch: 'more' },
  // Charge the Spell (item 053): every `games=all` scenario meets it too (FORCE_PHONICS_ROOM); this one in a run answering wrong first.
  { name: 'charge_no_first', query: 'seed=115&room=charge', wrong: true, batch: 'more' },
  // The Stretchy Bridge (item 054): half the `games=all` scenarios meet it; this one with a wrong picture first.
  { name: 'bridge_wrong_first', query: 'seed=116&room=bridge', wrong: true, batch: 'more' },
  // The Shape-Shifter (item 096): about half the `games=all` scenarios meet it behind door b (SHIFTER_ROOM); this one with a wrong pick first.
  { name: 'shifter_wrong_first', query: 'seed=117&room=shifter', wrong: true, batch: 'more' },
  // The rhyme room (item 139): behind door b in some drawn episodes; this one with a wrong picture first.
  { name: 'rhyme_wrong_first', query: 'seed=118&room=rhyme', wrong: true, batch: 'more' },
  // The second hunt (item 069): free play under a busy child, the difficulty levels above base
  // (item 067), the phonics rooms answered right, and a real draw across episodes (rotations).
  { name: 'mash_default', query: 'cast=default&games=all', mash: true, batch: 'new' },
  { name: 'mash_wrong_seed301', query: 'seed=301&games=all', mash: true, wrong: true, batch: 'new' },
  { name: 'diff2_firm', query: 'seed=302&games=all&difficulty=2', progress: 'firm', batch: 'new' },
  { name: 'diff3_solid', query: 'seed=303&games=all&difficulty=3', progress: 'all', batch: 'new' },
  { name: 'diff3_wrong', query: 'seed=304&games=all&difficulty=3', progress: 'firm', wrong: true, batch: 'new' },
  { name: 'charge_yes', query: 'seed=305&room=charge', batch: 'new' },
  { name: 'bridge_diff3', query: 'seed=306&room=bridge&difficulty=3', progress: 'firm', batch: 'new' },
  { name: 'drawn4', query: 'cast=random&games=all', episodes: 4, batch: 'new' },
  // The third hunt (item 080): the lenses the first two never ran. Reloading mid-flow, a
  // hidden tab and a resized window, a slow or failing network, and dad lock and the
  // grown-ups page at every step of an episode. URL flags and dev keys: `qa flags`, `qa devkeys`.
  { name: 'reload_points', query: 'seed=401&games=all', reloadAt: ['bedroom', 'room_a', 'choice1', 'hub2', 'ending'], batch: 'lenses' },
  { name: 'hidden_tab', query: 'seed=402&games=all', hide: true, batch: 'lenses' },
  { name: 'resize', query: 'seed=403&games=all', resize: true, batch: 'lenses' },
  { name: 'slow_net', query: 'cast=random&games=all', net: 'slow', batch: 'lenses' },
  { name: 'flaky_net', query: 'seed=404&games=all', net: 'flaky', batch: 'lenses' },
  { name: 'lock_all', query: 'seed=405&games=all', lockAll: true, batch: 'lenses' },
  { name: 'parent_all', query: 'seed=406&games=all', parentAll: true, batch: 'lenses' },
  { name: 'parent_none', query: 'seed=406&games=all', batch: 'lenses' },
  // Item 089, the recent changes (items 081-088): debug mode, THE END, line variants, no voice manifest.
  { name: 'debug_rooms', query: 'seed=501&games=all', debugAt: ['entry', 'hub1', 'room_a', 'room_b', 'hub2', 'attic'], batch: 'recent' },
  { name: 'end_mash', query: 'seed=502&games=all', episodes: 2, endMash: true, batch: 'recent' },
  { name: 'variants6', query: 'cast=random&games=all', episodes: 6, batch: 'recent' },
  { name: 'voiceless', query: 'seed=503&games=all', voiceless: true, batch: 'recent' },
  // Item 116, the cast's growth (items 111, 114, 115) and the story fight (item 107): each new
  // ally once, against each new villain and their own fights, and Evil Smaug's story fight.
  { name: 'seraphina_frost', query: 'seed=601&ally=seraphina&villain=elsa&games=all', batch: 'cast' },
  { name: 'elsa_space', query: 'seed=602&ally=elsa&villain=ozymandias&games=all', batch: 'cast' },
  { name: 'anna_magic', query: 'seed=603&ally=anna&villain=moriarty&games=all', wrong: true, batch: 'cast' },
  { name: 'jasmine_story', query: 'seed=604&ally=jasmine&fight=smaug_story&games=all', batch: 'cast' },
  { name: 'ozy_tiamat', query: 'seed=605&ally=ozymandias&villain=tiamat&games=all', batch: 'cast' },
  { name: 'moriarty_jorm', query: 'seed=606&ally=moriarty&villain=jormungandr&games=all', batch: 'cast' },
  { name: 'rilla_story_wrong', query: 'seed=607&ally=rilla&fight=smaug_story&games=all', wrong: true, mash: true, batch: 'cast' },
  { name: 'drawn_cast3', query: 'cast=random&games=all', episodes: 3, batch: 'cast' },
  // Hunt 8 (item 125): item 121's new words leaned to, Charge across the session and the
  // Shape-Shifter's chain rotation (item 119), the story fight with a dad's outfit and a tall ally.
  { name: 'newwords3', query: 'cast=random&games=all&words=new', episodes: 3, batch: 'hunt8' },
  { name: 'charge3', query: 'seed=701&room=charge', episodes: 3, batch: 'hunt8' },
  { name: 'shifter5', query: 'cast=random&room=shifter', episodes: 5, batch: 'hunt8' },
  { name: 'warrior_story', query: 'seed=702&ally=dada_jason_warrior&fight=smaug_story&games=all', batch: 'hunt8' },
  { name: 'moriarty_story_wrong', query: 'seed=703&ally=moriarty&fight=smaug_story&games=all', wrong: true, batch: 'hunt8' },
  // Hunt 9 (item 129): items 126-128's changes. Door b drawn (the Shape-Shifter about half the episodes,
  // a sentence frame or the word machine otherwise); Smaug's story fight drawn, not forced (seeds 976
  // and 965 draw him with it from the title: warlock Dada Jason and cyber Dada Matt are the dads in it);
  // item 126's COW, MOM and DAD leaned to; item 128's banners on the widest sentences.
  { name: 'doorb5', query: 'cast=random&games=all', episodes: 5, batch: 'hunt9' },
  { name: 'story_drawn_scar', query: 'seed=976&games=all', batch: 'hunt9' },
  { name: 'story_drawn_elsa_wrong', query: 'seed=965&games=all', wrong: true, batch: 'hunt9' },
  { name: 'newwords3_126', query: 'cast=random&games=all&words=cow,mom,dad', episodes: 3, batch: 'hunt9' },
  { name: 'widest_counter', query: 'seed=951&games=all&sentence=no_match_for_the:octopus', batch: 'hunt9' },
  // A long run (about 15 minutes): ten drawn episodes back to back, for growth, repeats and the door-b rotation.
  { name: 'drawn10', query: 'cast=random&games=all', episodes: 10, batch: 'hunt9' },
  // Odd input on the story fight: the grown-ups page, dad lock and reloads at every point. Forced: a seed's
  // draw does not survive them (back from F9 at the title, or reloaded, the title draws the cast again).
  { name: 'story_parent', query: 'seed=976&fight=smaug_story&games=all', parentAll: true, batch: 'hunt9' },
  { name: 'story_lock', query: 'seed=976&fight=smaug_story&games=all', lockAll: true, batch: 'hunt9' },
  { name: 'story_reload', query: 'seed=976&fight=smaug_story&games=all', reloadAt: ['choice1', 'hub2', 'choice2'], batch: 'hunt9' },
  { name: 'story_hidden', query: 'seed=977&fight=smaug_story&games=all', hide: true, resize: true, batch: 'hunt9' },
  // Dad erases all progress mid-episode (a side room, battle 1's choice, the attic), then a second episode on the empty store.
  { name: 'erase_mid', query: 'cast=random&games=all', eraseAt: ['room_b', 'choice1', 'attic'], episodes: 2, batch: 'hunt9' },
  // Hunt 10 (item 135): items 130-134's changes. Drawn episodes after item 132's cleanup and item 133's
  // seeded house draws; the Shape-Shifter's relaxed chains and level-1 lifted letter (M39, M42) with wrong
  // picks; RUN and CAN readable (M40); MOM and DAD off the fetch frames (M41); every fight style item 132
  // tidied (race, tug, cook-off, clash, the story fight), with wrong picks or a busy child.
  { name: 'drawn5_h10', query: 'cast=random&games=all', episodes: 5, batch: 'hunt10' },
  { name: 'shifter_wrong3', query: 'cast=random&room=shifter', wrong: true, episodes: 3, batch: 'hunt10' },
  { name: 'runcan2', query: 'cast=random&games=all&words=run,can', episodes: 2, batch: 'hunt10' },
  { name: 'momdad2', query: 'cast=random&games=all&words=mom,dad', episodes: 2, batch: 'hunt10' },
  { name: 'race_wrong', query: 'seed=1001&fight=space_race&games=all', wrong: true, batch: 'hunt10' },
  { name: 'tug_mash', query: 'seed=1002&fight=sea_tug&games=all', mash: true, batch: 'hunt10' },
  { name: 'cookoff_wrong', query: 'seed=1003&fight=cook_off&games=all', wrong: true, batch: 'hunt10' },
  { name: 'clash_idle', query: 'seed=1004&fight=frost_clash&games=all', idle: true, batch: 'hunt10' },
  { name: 'story_mash_wrong', query: 'seed=1005&fight=smaug_story&games=all', wrong: true, mash: true, batch: 'hunt10' },
  // Hunt 11 (item 142): items 137-141's changes. Strict game rotation and sounds-only clues (137) over
  // drawn episodes; the per-story gift spots and the word machine's slot (138); the rhyme room (139) right,
  // wrong, idle and mashed; Charge's sounds up front and two words (140); Bluerilla
  // as ally and as villain; and the battle after item 141's split in a brawl and the story fight.
  { name: 'drawn5_h11', query: 'cast=random&games=all', episodes: 5, batch: 'hunt11' },
  { name: 'rhyme_wrong3', query: 'cast=random&room=rhyme', wrong: true, episodes: 3, batch: 'hunt11' },
  { name: 'rhyme_idle', query: 'seed=1101&room=rhyme', idle: true, batch: 'hunt11' },
  { name: 'rhyme_mash', query: 'seed=1102&room=rhyme', mash: true, batch: 'hunt11' },
  { name: 'charge2_yes', query: 'seed=1103&room=charge', episodes: 2, batch: 'hunt11' },
  { name: 'charge2_no', query: 'seed=1104&room=charge', wrong: true, batch: 'hunt11' },
  { name: 'machine_wrong', query: 'seed=1106&game=word_machine', wrong: true, batch: 'hunt11' },
  { name: 'rilla_ally', query: 'seed=1107&ally=rilla&games=all', wrong: true, batch: 'hunt11' },
  { name: 'rilla_villain', query: 'seed=1108&villain=rilla&fight=brawl&games=all', mash: true, batch: 'hunt11' },
  { name: 'story_wrong_h11', query: 'seed=1109&fight=smaug_story&games=all', wrong: true, batch: 'hunt11' },
  { name: 'rhyme_lock', query: 'seed=1110&room=rhyme', lockAll: true, batch: 'hunt11' },
  { name: 'rhyme_parent', query: 'seed=1111&room=rhyme', parentAll: true, batch: 'hunt11' },
  { name: 'rhyme_reload', query: 'seed=1112&room=rhyme', reloadAt: ['room_a', 'hub2'], batch: 'hunt11' },
  { name: 'rhyme_debug', query: 'seed=1113&room=rhyme', debugAt: ['room_a', 'hub1'], batch: 'hunt11' },
  { name: 'charge_parent', query: 'seed=1114&room=charge', parentAll: true, batch: 'hunt11' },
  { name: 'charge_reload', query: 'seed=1115&room=charge', reloadAt: ['room_a'], batch: 'hunt11' },
  // The end of hunt 11's completeness read: the new rooms under the lenses no scenario forced them into.
  { name: 'rhyme_voiceless', query: 'seed=1116&room=rhyme', voiceless: true, batch: 'hunt11' },
  { name: 'charge_slow_net', query: 'seed=1117&room=charge', net: 'slow', batch: 'hunt11' },
  { name: 'rhyme_flaky_net', query: 'seed=1118&room=rhyme', net: 'flaky', hide: true, resize: true, batch: 'hunt11' },
  { name: 'charge_debug', query: 'seed=1119&room=charge', debugAt: ['room_a', 'hub1'], batch: 'hunt11' },
  // Hunt 12 (item 164): items 147-163's changes. F's whole "fuh" on the Stretchy Bridge (162) right, wrong, at
  // difficulty 2, through debug mode, the grown-ups page and a flaky net; the Shape-Shifter's new draw and words
  // (157) and the rhyme room's redraws over drawn episodes; TAP and EGG read in Charge (156); Evil Elsa's summon
  // and Comet Crash (156); the giants' edge clamp under knockback (155); voice priority and boot on a slow net (150).
  { name: 'drawn5_h12', query: 'cast=random&games=all', episodes: 5, batch: 'hunt12' },
  { name: 'bridge_f', query: 'seed=1201&room=bridge&bridge=fan,fox', episodes: 2, batch: 'hunt12' },
  // Hunt 12, M78: FROG FLAG GIFT ELF are off the bridge while F is whole (`?bridge=` warns and drops them), so
  // these scenarios force the F words left, FAN FOX FISH; the flags below still try FROG as an odd value.
  { name: 'bridge_f_wrong', query: 'seed=1202&room=bridge&bridge=fish,fan', wrong: true, batch: 'hunt12' },
  { name: 'bridge_f_d2', query: 'seed=1203&room=bridge&bridge=fox,fish&difficulty=2', progress: 'firm', batch: 'hunt12' },
  { name: 'bridge_f_debug', query: 'seed=1204&room=bridge&bridge=fan,fish', debugAt: ['room_a', 'hub1'], batch: 'hunt12' },
  { name: 'bridge_f_parent', query: 'seed=1205&room=bridge&bridge=fox,fan', parentAll: true, batch: 'hunt12' },
  { name: 'bridge_f_flaky', query: 'seed=1206&room=bridge&bridge=fish,fox', net: 'flaky', mash: true, batch: 'hunt12' },
  { name: 'shifter5_h12', query: 'cast=random&room=shifter', episodes: 5, batch: 'hunt12' },
  { name: 'shifter_wrong_h12', query: 'seed=1207&room=shifter', wrong: true, episodes: 2, batch: 'hunt12' },
  { name: 'shifter_lock', query: 'seed=1208&room=shifter', lockAll: true, batch: 'hunt12' },
  { name: 'rhyme3_h12', query: 'cast=random&room=rhyme', episodes: 3, batch: 'hunt12' },
  { name: 'tap_egg', query: 'seed=1209&room=charge&words=tap,egg', episodes: 2, batch: 'hunt12' },
  { name: 'elsa_summon', query: 'seed=1210&villain=elsa&games=all', mash: true, batch: 'hunt12' },
  { name: 'elsa_summon_wrong', query: 'seed=1211&villain=elsa&fight=brawl&games=all', wrong: true, batch: 'hunt12' },
  { name: 'ozy_comet', query: 'seed=1212&villain=ozymandias&games=all', batch: 'hunt12' },
  { name: 'ozy_comet_brawl', query: 'seed=1213&villain=ozymandias&fight=brawl&games=all', mash: true, batch: 'hunt12' },
  { name: 'tiamat_edge', query: 'seed=1214&villain=tiamat&fight=brawl&games=all', mash: true, batch: 'hunt12' },
  { name: 'jorm_edge', query: 'seed=1215&villain=jormungandr&fight=brawl&games=all', wrong: true, batch: 'hunt12' },
  { name: 'jasmine_slow', query: 'seed=1216&ally=jasmine&games=all', net: 'slow', batch: 'hunt12' },
  // One episode each for a real-speed run (WW_SPEED=1): item 144's pacing (Charge, the rhyme room, M65's two-pad sea tug).
  { name: 'tug_two_pads', query: 'seed=1217&fight=sea_tug&games=all', batch: 'hunt12' },
  { name: 'charge_real', query: 'seed=1218&room=charge', batch: 'hunt12' },
  { name: 'rhyme_real', query: 'seed=1219&room=rhyme', batch: 'hunt12' },
  // Hunt 12's later rounds: odd input on the F bridge and the Shape-Shifter, and a long run.
  { name: 'bridge_f_hidden', query: 'seed=1220&room=bridge&bridge=fox,fish', hide: true, resize: true, batch: 'hunt12' },
  { name: 'bridge_f_reload', query: 'seed=1221&room=bridge&bridge=fan,fish', reloadAt: ['room_a', 'hub2'], batch: 'hunt12' },
  { name: 'bridge_f_lock', query: 'seed=1222&room=bridge&bridge=fish,fox', lockAll: true, batch: 'hunt12' },
  { name: 'bridge_f_voiceless', query: 'seed=1223&room=bridge&bridge=fan,fox', voiceless: true, batch: 'hunt12' },
  { name: 'bridge_f_d3', query: 'seed=1224&room=bridge&bridge=fox,fan&difficulty=3', progress: 'firm', wrong: true, batch: 'hunt12' },
  { name: 'shifter_hidden', query: 'seed=1225&room=shifter', hide: true, resize: true, mash: true, batch: 'hunt12' },
  { name: 'drawn8_h12', query: 'cast=random&games=all', episodes: 8, batch: 'hunt12' },
  // Hunt 12's completeness read: this hunt's choice fixes on the other stages, the giants on the heroes' side and on
  // moving stages, the Shape-Shifter and the rhyme room under the lenses they had not had, the end screens, TAP and EGG.
  { name: 'elsa_cookoff', query: 'seed=1240&villain=elsa&fight=cook_off&games=all', mash: true, batch: 'hunt12' },
  { name: 'elsa_skyrace_wrong', query: 'seed=1241&villain=elsa&fight=sky_race&games=all', wrong: true, batch: 'hunt12' },
  { name: 'warlock_magic', query: 'seed=1242&villain=dada_jason_warlock&fight=magic_show&games=all', mash: true, batch: 'hunt12' },
  { name: 'story_h12', query: 'seed=1243&fight=smaug_story&games=all', wrong: true, mash: true, batch: 'hunt12' },
  { name: 'tiamat_ally', query: 'seed=1244&ally=tiamat&villain=bavmorda&games=all', batch: 'hunt12' },
  { name: 'tiamat_ally_tug', query: 'seed=1245&ally=tiamat&fight=sea_tug&games=all', mash: true, batch: 'hunt12' },
  { name: 'tiamat_race', query: 'seed=1246&villain=tiamat&fight=space_race&games=all', resize: true, batch: 'hunt12' },
  { name: 'tiamat_cook', query: 'seed=1247&villain=tiamat&fight=cook_off&games=all', batch: 'hunt12' },
  { name: 'shifter_reload', query: 'seed=1250&room=shifter', reloadAt: ['room_a', 'hub2'], batch: 'hunt12' },
  { name: 'shifter_parent', query: 'seed=1251&room=shifter', parentAll: true, batch: 'hunt12' },
  { name: 'shifter_debug', query: 'seed=1252&room=shifter', debugAt: ['room_a', 'hub1'], batch: 'hunt12' },
  { name: 'shifter_idle', query: 'seed=1253&room=shifter', idle: true, batch: 'hunt12' },
  { name: 'shifter_d3', query: 'seed=1254&room=shifter&difficulty=3', progress: 'firm', wrong: true, batch: 'hunt12' },
  { name: 'shifter_voiceless', query: 'seed=1255&room=shifter', voiceless: true, batch: 'hunt12' },
  { name: 'rhyme_wrong_h12', query: 'cast=random&room=rhyme', wrong: true, episodes: 2, batch: 'hunt12' },
  { name: 'rhyme_d2', query: 'seed=1256&room=rhyme&difficulty=2', progress: 'firm', batch: 'hunt12' },
  { name: 'end_mash_h12', query: 'seed=1257&games=all', episodes: 2, endMash: true, batch: 'hunt12' },
  { name: 'tap_egg_all', query: 'cast=random&games=all&words=tap,egg', episodes: 3, batch: 'hunt12' },
  // Hunt 13 (item 181): choice mode (174) from both doors, red back, under every probe; Meryl (171-175) as ally in
  // every fight style and as a villain; item 178's newly live pool and new words in every room; keyboard mashing.
  { name: 'choice_title', query: 'seed=1301&games=all', choice: { via: 'title', ally: 'meryl', villain: 'elsa', back: true }, batch: 'hunt13' },
  { name: 'choice_bedroom', query: 'seed=1302&games=all', choice: { via: 'bedroom', ally: 'dada_jason', villain: 'smaug' }, episodes: 2, batch: 'hunt13' },
  { name: 'choice_lock', query: 'seed=1303&games=all', choice: { via: 'title', ally: 'ellie', villain: 'bavmorda' }, lockAll: true, batch: 'hunt13' },
  { name: 'choice_parent', query: 'seed=1304&games=all', choice: { via: 'title', ally: 'rilla', villain: 'moriarty' }, parentAll: true, batch: 'hunt13' },
  { name: 'choice_reload', query: 'seed=1305&games=all', choice: { via: 'title', ally: 'dada_matt', villain: 'tiamat' }, reloadAt: ['pick', 'bedroom'], batch: 'hunt13' },
  { name: 'choice_erase', query: 'seed=1306&games=all', choice: { via: 'bedroom', ally: 'meryl', villain: 'ozymandias' }, eraseAt: ['pick', 'bedroom'], batch: 'hunt13' },
  { name: 'choice_mash', query: 'seed=1307&games=all', choice: { via: 'title', ally: 'scar', villain: 'jormungandr', back: true }, mash: true, keys: true, wrong: true, batch: 'hunt13' },
  { name: 'choice_debug', query: 'seed=1308&games=all', choice: { via: 'bedroom', ally: 'jasmine', villain: 'elsa' }, debugAt: ['hub1', 'room_a'], batch: 'hunt13' },
  { name: 'meryl_brawl', query: 'seed=1310&ally=meryl&fight=brawl&games=all', wrong: true, batch: 'hunt13' },
  { name: 'meryl_sky', query: 'seed=1311&ally=meryl&fight=sky_race&games=all', mash: true, batch: 'hunt13' },
  { name: 'meryl_tug', query: 'seed=1312&ally=meryl&fight=sea_tug&games=all', batch: 'hunt13' },
  { name: 'meryl_spell', query: 'seed=1313&ally=meryl&fight=spell_clash&games=all', wrong: true, batch: 'hunt13' },
  { name: 'meryl_frost', query: 'seed=1314&ally=meryl&fight=frost_clash&games=all', batch: 'hunt13' },
  { name: 'meryl_space', query: 'seed=1315&ally=meryl&fight=space_race&games=all', mash: true, batch: 'hunt13' },
  { name: 'meryl_magic', query: 'seed=1316&ally=meryl&fight=magic_show&games=all', batch: 'hunt13' },
  { name: 'meryl_cook', query: 'seed=1317&ally=meryl&fight=cook_off&games=all', wrong: true, batch: 'hunt13' },
  { name: 'meryl_story', query: 'seed=1318&ally=meryl&fight=smaug_story&games=all', mash: true, batch: 'hunt13' },
  { name: 'meryl_villain', query: 'seed=1319&villain=meryl&games=all', batch: 'hunt13' },
  { name: 'meryl_villain_brawl', query: 'seed=1320&villain=meryl&fight=brawl&games=all', wrong: true, mash: true, batch: 'hunt13' },
  { name: 'words178_all', query: 'cast=random&games=all&words=new', episodes: 4, batch: 'hunt13' },
  { name: 'words178_bridge', query: 'seed=1330&room=bridge&words=new', episodes: 2, wrong: true, batch: 'hunt13' },
  { name: 'words178_shifter', query: 'seed=1331&room=shifter&words=new', episodes: 2, batch: 'hunt13' },
  { name: 'words178_charge', query: 'seed=1332&room=charge&words=new', episodes: 2, batch: 'hunt13' },
  { name: 'words178_rhyme', query: 'seed=1333&room=rhyme&words=new', episodes: 2, wrong: true, batch: 'hunt13' },
  { name: 'words178_machine', query: 'seed=1334&game=word_machine&words=new', episodes: 2, batch: 'hunt13' },
  { name: 'words178_firm', query: 'seed=1335&games=all&words=new&difficulty=2', progress: 'firm', episodes: 2, batch: 'hunt13' },
  { name: 'words178_solid', query: 'seed=1336&games=all&words=new&difficulty=3', progress: 'all', wrong: true, batch: 'hunt13' },
  { name: 'keys_shifter', query: 'seed=1340&room=shifter', mash: true, keys: true, batch: 'hunt13' },
  { name: 'keys_bridge', query: 'seed=1341&room=bridge', mash: true, keys: true, wrong: true, batch: 'hunt13' },
  { name: 'keys_rhyme', query: 'seed=1342&room=rhyme', mash: true, keys: true, batch: 'hunt13' },
  // Hunt 14 (item 203): difficulty 2 from her own save (QA_SAVE) and with every ramp at level 2; item 198's words;
  // the new villains in choice mode; the new allies.
  { name: 'save_right', query: 'cast=random&games=all', progress: 'save', episodes: 4, batch: 'hunt14' },
  { name: 'save_wrong', query: 'cast=random&games=all', progress: 'save', episodes: 3, wrong: true, batch: 'hunt14' },
  { name: 'd2_bridge', query: 'seed=1401&room=bridge&games=all', progress: 'level2', wrong: true, batch: 'hunt14' },
  { name: 'd2_shifter', query: 'seed=1402&room=shifter&games=all', progress: 'level2', wrong: true, batch: 'hunt14' },
  { name: 'd2_rhyme', query: 'seed=1403&room=rhyme&games=all', progress: 'level2', batch: 'hunt14' },
  { name: 'd2_idle', query: 'seed=1404&games=all', progress: 'level2', idle: true, batch: 'hunt14' },
  { name: 'd2_mash', query: 'seed=1405&room=bridge&games=all', progress: 'level2', mash: true, keys: true, batch: 'hunt14' },
  { name: 'd2_parent', query: 'seed=1406&room=bridge&games=all', progress: 'level2', parentAll: true, batch: 'hunt14' },
  { name: 'words198', query: 'cast=random&games=all&words=spider,tiger,shark,snake,penguin,dolphin,rabbit,dinosaur,witch,ghost,giant,pirate,mermaid,monster,ninja,wand,volcano,tornado,planet,magnet,pumpkin,trumpet,cactus,treasure,freeze,vanish,shrink,crunch,zigzag', episodes: 4, batch: 'hunt14' },
  { name: 'words198_wrong', query: 'seed=1408&games=all&words=spider,tiger,shark,snake,penguin,dolphin,rabbit,dinosaur,witch,ghost,giant,pirate,mermaid,monster,ninja,wand,volcano,tornado,planet,magnet,pumpkin,trumpet,cactus,treasure,freeze,vanish,shrink,crunch,zigzag', progress: 'level2', wrong: true, batch: 'hunt14' },
  { name: 'pick_jasmine', query: 'seed=1410&games=all', choice: { via: 'title', ally: 'meryl', villain: 'jasmine', back: true }, batch: 'hunt14' },
  { name: 'pick_seraphina', query: 'seed=1411&games=all', choice: { via: 'bedroom', ally: 'smaug', villain: 'seraphina' }, wrong: true, batch: 'hunt14' },
  { name: 'pick_anna', query: 'seed=1412&games=all', choice: { via: 'title', ally: 'kronos', villain: 'anna' }, mash: true, batch: 'hunt14' },
  { name: 'pick_meryl', query: 'seed=1413&games=all', choice: { via: 'bedroom', ally: 'jormungandr', villain: 'meryl' }, batch: 'hunt14' },
  { name: 'pick_scar', query: 'seed=1414&games=all', choice: { via: 'title', ally: 'bavmorda', villain: 'scar', back: true }, parentAll: true, batch: 'hunt14' },
  { name: 'pick_kronos', query: 'seed=1415&games=all', choice: { via: 'title', ally: 'ellie', villain: 'kronos' }, lockAll: true, batch: 'hunt14' },
  // Hunt 15 (item 212): the flow of items 207 and 209 with every side-room game, by a slow child who misses; the
  // probes that stop at each point once more on it; the car chase's two (item 208); her own save.
  ...(['sentence', 'charge', 'machine', 'bridge', 'shifter', 'rhyme'] as const).map((g, i) => ({ name: `slow_${g}`, query: `seed=${1501 + i}&games=all&${g === 'machine' ? 'game=word_machine' : `room=${g}`}`, slow: true, batch: 'hunt15' as const })),
  { name: 'slow_drawn', query: 'cast=random&games=all', slow: true, episodes: 3, batch: 'hunt15' },
  { name: 'slow_save', query: 'cast=random&games=all', slow: true, progress: 'save', episodes: 2, batch: 'hunt15' },
  { name: 'slow_mash', query: 'seed=1511&games=all', slow: true, mash: true, batch: 'hunt15' },
  { name: 'flow_reload', query: 'seed=1512&games=all', reloadAt: ['entry', 'room_a', 'battle1', 'choice1', 'attic', 'victory'], batch: 'hunt15' },
  { name: 'flow_parent', query: 'seed=1513&games=all', parentAll: true, batch: 'hunt15' },
  { name: 'flow_lock', query: 'seed=1514&games=all', lockAll: true, batch: 'hunt15' },
  { name: 'pick_rilla', query: 'seed=1515&games=all', slow: true, choice: { via: 'title', ally: 'tiamat', villain: 'rilla', back: true }, batch: 'hunt15' },
  { name: 'pick_tiamat', query: 'seed=1516&games=all', choice: { via: 'bedroom', ally: 'rilla', villain: 'tiamat' }, wrong: true, batch: 'hunt15' },
  // Hunt 16 (item 220): Evil Julia beside every kind of ally, picked, probed and mashed; the sentence game's turn
  // that starts by itself; drawn episodes over the nine bedrooms.
  { name: 'ej_ellie', query: 'seed=1601&villain=julia&ally=ellie&secondary=1&games=all', slow: true, batch: 'hunt16' },
  { name: 'ej_kronos', query: 'seed=1602&villain=julia&ally=kronos&games=all', wrong: true, batch: 'hunt16' },
  { name: 'ej_chef', query: 'seed=1603&villain=julia&ally=dada_jason&games=all', batch: 'hunt16' },
  { name: 'ej_none', query: 'seed=1604&villain=julia&ally=none&secondary=1', batch: 'hunt16' },
  { name: 'ej_mash', query: 'seed=1605&villain=julia&ally=tiamat&games=all', mash: true, keys: true, batch: 'hunt16' },
  { name: 'ej_parent', query: 'seed=1606&villain=julia&ally=elsa&games=sentence', parentAll: true, batch: 'hunt16' },
  { name: 'ej_lock', query: 'seed=1607&villain=julia&ally=dada_matt_lifter&games=sentence', lockAll: true, batch: 'hunt16' },
  { name: 'ej_reload', query: 'seed=1608&villain=julia&ally=scar&games=all', reloadAt: ['bedroom', 'choice1', 'victory'], batch: 'hunt16' },
  { name: 'ej_pick', query: 'seed=1609&games=all', choice: { via: 'title', ally: 'smaug', villain: 'julia', back: true }, episodes: 2, batch: 'hunt16' },
  { name: 'ej_pick_bed', query: 'seed=1610&games=all', choice: { via: 'bedroom', ally: 'meryl', villain: 'julia' }, endMash: true, batch: 'hunt16' },
  { name: 'sent_mash', query: 'seed=1611&games=sentence', mash: true, batch: 'hunt16' },
  { name: 'sent_wrong_slow', query: 'seed=1612&games=sentence', wrong: true, slow: true, batch: 'hunt16' },
  { name: 'sent_solid', query: 'seed=1613&games=sentence&difficulty=2', progress: 'level2', batch: 'hunt16' },
  { name: 'drawn16', query: 'cast=random&games=all', episodes: 5, batch: 'hunt16' },
];

/** What a scenario's store may start from (`Scenario.progress`). */
type Seeded = 'firm' | 'all' | 'level2' | 'save';

/** Every level-1 word solid (`firm`), or every word (`all`): six right first tries each; `level2` and `save`: `Scenario.progress`. */
export function seededProgress(kind: Seeded): Partial<ProgressData> {
  if (kind === 'save') return JSON.parse(readFileSync(process.env.QA_SAVE!, 'utf8')) as Partial<ProgressData>;
  if (kind === 'level2') {
    const { words } = seededProgress('all');
    const two = Object.fromEntries(BANK.map((w) => [w.word, 2]));
    const frame = { seen: 6, right: 6, wrong: 0, recent: [true, true, true, true, true, true], last: 1 };
    return { words, grabs: words, frames: Object.fromEntries(FRAMES.map((f) => [f.id, frame])), grabLevels: two, bridgeLevels: two, shifterLevels: two, rhymeLevels: two, episodes: 6 } as Partial<ProgressData>;
  }
  const stat = { seen: 6, right: 6, wrong: 0, recent: [true, true, true, true, true, true], last: 1 };
  const words = Object.fromEntries(BANK.filter((w) => kind === 'all' || w.level === 1).map((w) => [w.word, stat]));
  return { words, episodes: 6 };
}

/** A look at one moment instead of a sweep (`qa look`, qa.pw.ts): nothing else plays. */
export const LOOK = process.env.QA_LOOK;

const set = process.env.QA_SET;
// None plays the first batch; a name that is no batch stops here, not half an hour later.
const batch = BATCHES.find((b) => b === set);
if (set && set !== 'quick' && set !== 'all' && !batch) throw new Error(`QA_SET=${set}: one of quick, all, ${BATCHES.join(', ')}`);
export const inSet = (x: Scenario) => (set === 'quick' ? Boolean(x.quick) : set === 'all' ? true : x.batch === batch);

/** Whether this run plays hunt 14's own probes (`qa help`, `qa fight`, `qa status`: battles.pw.ts). */
export const hunt14 = !LOOK && (set === 'hunt14' || set === 'all');
/** Whether this run plays hunt 16's: `qa bedroom` (bedrooms.pw.ts) and Evil Julia's `qa fight`. */
export const hunt16 = !LOOK && (set === 'hunt16' || set === 'all');
/** Whether this run plays the flags and the dev keys (flags.pw.ts). */
export const flagSet = !LOOK && (set === 'lenses' || set === 'all');
