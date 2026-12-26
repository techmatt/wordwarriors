/**
 * The episode's draws, re-exported by Episode.ts: the
 * house plan, the warm-up, the gift word, the move plan, the counter, the
 * fight style and the victory scene, each made once per episode on first
 * need, each clear of the words the ones before it ask her for; and the
 * journey map's stops. No Phaser and no import of Episode.ts.
 *
 * The draws are lazy and call each other, each first drawing what it keeps
 * clear of, so whichever is asked for first runs the same chain:
 *
 *   fightStyle (castRand)
 *   giftWord
 *   movePlan: giftWord, fightStyle, then the pads
 *   grabWords: giftWord, movePlan (the house plan's reading words too, if it
 *     was made first: a dev jump), then the two words
 *   housePlan: giftWord, the rooms, planInput (movePlan, then grabWords),
 *     roomGames, the plans, then rememberPlan
 *   grabPlan: grabWords, housePlan, then the hall's other pictures
 *
 * The fight style draws with the cast's `castRand`; every other draw here
 * with `planRand` (`./draws.ts`), so `?seed=` replays them too.
 *
 * So the order is gift, moves, warm-up words, house plan. Changing a call's
 * place changes which avoid-lists exist when and how the seeded draws are
 * consumed (tests/unit/plansGolden pins `episodePlans`' own draws given its
 * input, not this chain).
 */

import { ART_BY_ID } from '../../content/art/assets';
import { CHARACTER_BY_ID, MOVE_WORDS, personOf } from '../../content/battle/roster';
import type { CounterItem } from '../../content/battle/types';
import { COUNTER_ROOM, FETCH_ROOMS, PLACE_BY_ID, SIDE_ROOM_BY_ID } from '../../content/house/house';
import { BANK, THINGS } from '../../content/phonics/bank';
import { FETCH_BY_WORD, FRAMES, NUMBER_WORDS, sentence } from '../../content/phonics/sentences';
import { LITTLE_WORDS } from '../../content/phonics/little';
import { FORCE_PHONICS_ROOM, SHIFTER_ROOM, STORY_FIGHT, VARIETY } from '../config';
import { CHAINS_KEPT, chainKey } from '../rules/shifter';
import { CHARGED, CHARGED_KEPT } from '../rules/charge';
import { LAST_RHYMES } from '../rules/rhyme';
import { LAST_READ, fresh, leastRecent } from '../rules/recent';
import { fightSpec, pickFight } from '../rules/fights';
import { FIGHT_BY_ID, type FightSpec } from '../../content/battle/fights';
import { pickEnding } from '../rules/endings';
import { ENDING_BY_ID } from '../../content/house/endings';
import { episodePlans, gapIn, saidOnly, sentenceRounds, type EpisodeInput, type RoomPlan } from '../rules/rooms';
import { CROSS_WORDS, bridgeWords, planBridge } from '../rules/bridge';
import { BRIDGE_GAME, CHARGE_GAME, LAST_GAMES, MINIGAMES, MINIGAME_BY_ID, PHONICS_GAMES, RHYME_GAME, SENTENCE_GAMES, SHIFTER_GAME, drawGames, lastGames, repeatsLast, type Minigame, type MinigameKind } from '../rules/minigames';
import { drawGift, littlePad, planMoves, rightPads, type MovePlan } from '../rules/moves';
import { planStoryMoves, storyAnswers } from '../rules/storyFight';
import { STORY_BY_ID } from '../../content/battle/stories/index';
import { GRAB_WORDS, hallObjects, pickGrabs } from '../rules/grab';
import { progress } from '../state/progress';
import { BAG_WORDS, distractorsFor, dueWords } from '../rules/bank';
import { fetchBeats, planThrows, type ThrowAsk } from '../rules/volleys';
import { pick, pickWeighted, shuffle } from '../rules/random';
import { away, helper, villainSpec } from './cast';
import { castRand, fightOverride, planRand, remembered } from './draws';
import { episode, steps, tripOn, type Slot, type Step } from './state';

/**
 * Remember the house plan's side rooms and games (item 067), once per
 * episode, and only in an episode she entered from the title (`rememberCast`
 * has run: a dev `?scene=` jump is not her rotation): as she walks into the
 * bedroom, or when the plan is made after that (the title may draw it early,
 * to prefetch the bedroom's art). A game the URL forced (`?room=`, `?game=`,
 * `?games=`) is not remembered either.
 */
export function rememberPlan(): void {
  const plan = episode.house.plan;
  if (remembered.plan || !plan || !remembered.cast) return;
  remembered.plan = true;
  if (!away()) for (const p of plan.slice(0, 2)) progress.remember('rooms', p.room, FETCH_ROOMS.length + 1);
  // Item 126: a villain's story fight, when he was drawn and could have played it.
  const story = CHARACTER_BY_ID[episode.villain]?.storyFight;
  if (story && (episode.villainWasRandom || episode.choice) && !fightOverride && episode.fight) progress.remember(storyKey(episode.villain), episode.fight === story ? 'yes' : 'no', 1);
  // Hunt 8, M37: every word this episode has her read, which the next episode's chain keeps clear of.
  progress.remember(LAST_READ, readingWords(false).join(' '), 1);
  // Hunt 11: the rhyme room's families, which its next visit keeps clear of while others fit.
  const rhyme = plan.find((p) => p.kind === 'rhyme');
  if (rhyme?.kind === 'rhyme') progress.remember(LAST_RHYMES, rhyme.rhyme.rounds.map((r) => r.rime).join(' '), 1);
  for (const p of plan) if (p.kind === 'charge') for (const r of p.charge.rounds) progress.remember(CHARGED, r.word, CHARGED_KEPT);
  if (urlPicksGames(urlQuery())) return;
  // A side room's second frame (item 207) is a rotation's too, so four an episode.
  for (const p of plan) for (const g of [p.game, ...(p.kind === 'sentence' && p.more ? [`sentence:${p.more.sentence.frame}`] : [])]) progress.remember('games', g, 4 * VARIETY.rotations);
  // Item 137: door a's, door b's and the attic's, which the next episode's draw keeps clear of while another fits.
  progress.remember(LAST_GAMES, plan.map((p) => p.game).join(' '), 1);
  const phonics = plan.find((p) => PHONICS_GAMES.some((g) => g.id === p.game));
  if (phonics) progress.remember('phonics', phonics.game, 1);
  // Hunt 7, M36: the Shape-Shifter's chain, a rotation of its own.
  for (const p of plan) if (p.kind === 'shifter') progress.remember('chains', chainKey(p.shifter), CHAINS_KEPT);
  // Item 126: whether door b had it (SHIFTER_ROOM leans the next episode's draw the other way).
  progress.remember('shifter_door', plan.some((p) => p.game === SHIFTER_GAME.id) ? 'yes' : 'no', 1);
}

/** The games `?room=` forces whatever else is asked (items 054, 096, 139; `roomGames`). */
const ROOM_FORCE: ReadonlyMap<string, Minigame> = new Map([
  ['charge', CHARGE_GAME],
  ['bridge', BRIDGE_GAME],
  ['shifter', SHIFTER_GAME],
  ['rhyme', RHYME_GAME],
]);

const urlQuery = () => new URLSearchParams(typeof location === 'undefined' ? '' : location.search);

/**
 * Whether the URL picks the rooms' games (`?room=`, `?game=`,
 * `?games=sentence`; `roomGames`): then they are not her rotation.
 * `?games=all` is the real draw (and the drawn-episode tests'): only a
 * narrowed or forced pick is the URL's.
 */
export function urlPicksGames(q: URLSearchParams): boolean {
  return q.get('games') === 'sentence' || Boolean(MINIGAME_BY_ID[q.get('game') ?? '']) || ROOM_FORCE.has(q.get('room') ?? '');
}

/**
 * The showdown's fight style (item 031, src/rules/fights.ts): drawn on first
 * need, so both battles are the same contest; `?fight=<id>` fixes it.
 */
export function fightStyle(): FightSpec {
  if (!episode.fight) episode.fight = fightOverride && FIGHT_BY_ID[fightOverride] ? fightOverride : (storyFight() ?? pickFight(episode, castRand));
  return fightSpec(episode.fight);
}

/** The villain's story fight (`storyFight`, item 126), when this episode draws it: only for a villain drawn freely (STORY_FIGHT) or chosen in choice mode (item 174: the fight style is drawn as usual). */
function storyFight(): string | undefined {
  const id = CHARACTER_BY_ID[episode.villain]?.storyFight;
  if (!id || !FIGHT_BY_ID[id] || !(episode.villainWasRandom || episode.choice)) return undefined;
  const last = progress.recentOf(storyKey(episode.villain)).at(-1);
  return castRand() < (last === 'yes' ? STORY_FIGHT.afterOne : STORY_FIGHT.afterNone) ? id : undefined;
}

/** The rotation a villain's story fight remembers: whether his last episode played it. */
const storyKey = (villain: string) => `story_fight_${personOf(villain)}`;

/**
 * The house plan: two fetch rooms, each a minigame from the pool or forced
 * (`roomGames`, `episodePlans`), and the attic with the villain's counter
 * sentence. Made once per episode, on first need.
 */
export function housePlan(): RoomPlan[] {
  if (!episode.house.plan) {
    // The gift word first: she reads it in the battle, so no room asks for it.
    const gift = giftWord();
    // The rooms: the quest place's own, or two of the house's.
    const place = away() ? PLACE_BY_ID[episode.place]! : null;
    const rooms = place
      ? ([place.rooms[0]!.id, place.rooms[1]!.id] as [string, string])
      : // The rooms she has gone longest without (item 067: the one left out last episode comes back).
        (leastRecent(FETCH_ROOMS, progress.recentOf('rooms'), 2, planRand) as [string, string]);
    const counterRoom = place ? place.secret.id : COUNTER_ROOM;
    const input = planInput(gift, rooms, counterRoom);
    const games = roomGames();
    // The missed word due back is a room's unless the pads have it (M93: one an episode).
    const due = wordsDue();
    const forPads = padsDue();
    const inPads = forPads !== undefined && rightPads(movePlan()).includes(forPads);
    episode.house.plan = forcedBridge(forcedSentence(episodePlans(progress, { ...input, ...games, due: inPads ? [] : due }, planRand), input.fill));
    rememberPlan();
  }
  return episode.house.plan;
}

/**
 * `?sentence=no_match_for_the:octopus` (tests, item 128: the longest
 * sentence on each banner): that frame and key word in the sentence room
 * drawn for it, the attic's for a counter frame, door a's for a fetch frame
 * (with `?game=sentence:<frame>`), and only that one there. The key word takes the drawn key's place
 * among the pictures: a pictured word only (item 137: an action word, DRIP,
 * is never a picture she picks).
 */
function forcedSentence(plan: RoomPlan[], fill: EpisodeInput['fill']): RoomPlan[] {
  const [frameId, key] = (urlQuery().get('sentence') ?? '').split(':');
  const frame = FRAMES.find((f) => f.id === frameId);
  if (!frame || !key || !THINGS.some((w) => w.word === key)) return plan;
  const slot: Slot = frame.use === 'counter' ? 'counter' : 'a';
  return plan.map((p) => {
    if (p.slot !== slot || p.kind !== 'sentence') return p;
    const objects = p.objects.filter((o) => o !== key).map((o) => (o === p.sentence.key ? key : o));
    const { gap: _gap, more: _more, ...whole } = p;
    const s = sentence(frame.id, fill, key);
    return { ...whole, key, fetches: [key], sentence: s, objects, ...(slot === 'counter' ? { gap: gapIn(progress, s, planRand) } : {}) };
  });
}

/**
 * `?bridge=mom,dad` (tests, item 155: `?words=` only leans the draw, and some
 * visits drew neither): those words on the Stretchy Bridge behind door a,
 * its other words and every picture drawn as ever.
 */
function forcedBridge(plan: RoomPlan[]): RoomPlan[] {
  const asked = (urlQuery().get('bridge') ?? '').toLowerCase().split(',').filter(Boolean);
  const words = asked.filter((w) => CROSS_WORDS.includes(w));
  // Said, not silently dropped (hunt 12: `bridge=fig,fin` crossed WEB, BOX and DRESS): only the bridge's own words
  // (hunt 12, M78: so not FROG, FLAG, GIFT or ELF while F is played whole).
  if (words.length < asked.length) console.warn(`?bridge=: not a bridge word: ${asked.filter((w) => !words.includes(w)).join(', ')}`);
  if (!words.length) return plan;
  return plan.map((p) => {
    if (p.slot !== 'a' || p.kind !== 'bridge') return p;
    const others = plan.filter((o) => o !== p).flatMap((o) => o.fetches);
    const bridge = planBridge(progress, { avoid: [], taken: others, words }, planRand);
    return { ...p, bridge, fetches: bridgeWords(bridge) };
  });
}

/** The words of the bed she wakes in: BED. */
function bedWords(): string[] {
  const bed = ART_BY_ID.prop_bed?.glyph;
  return BANK.filter((w) => bed && w.glyph === bed).map((w) => w.word);
}

/**
 * The house plan's input, the rooms' games aside: `housePlan`'s and
 * `debugPlan`'s (item 088: a debug run keeps clear of the same words). Draws
 * the move plan and the warm-up's word if they are not drawn yet, in that order.
 */
function planInput(gift: string, rooms: [string, string], counterRoom: string): Omit<EpisodeInput, 'games' | 'pool'> {
  const fill = { villain: episode.villain, helper: helper(), hero: episode.hero };
  // What she reads outside the rooms, no room asks for: the right pads and the warm-up's words (drawn first).
  // Heard or shown elsewhere in the episode is no reason to keep a word out (docs/rulings.md, *Words are used broadly*).
  const moveWords = rightPads(movePlan());
  const warmup = grabWords();
  // But the bed she wakes in and presses green on (hunt 12, Matt's ruling by name) keeps BED out of the key words
  // and the attic's counter. Only those: item 157 put BED back in play, and she reads it in the other games.
  const notKeys = bedWords();
  // The things the counter room's backdrop paints (hunt 12, M85: the hideout's treasure chest behind
  // ...DOES NOT LIKE THE CHEST): on screen while she reads the counter there, so never that word.
  const notCounter = SIDE_ROOM_BY_ID[counterRoom]?.pictures ?? [];
  return { fill, gift, rooms, counterRoom, moveWords, warmup, notKeys, notCounter, ...littleGaps() };
}

/**
 * The sentences' gaps (item 206): the attic's always; the side rooms' in the real draw, not in the rooms a
 * URL picks (the tests' own), unless `?blank=was` asks for that word wherever a room's frame can have it.
 */
function littleGaps(): Pick<EpisodeInput, 'little'> {
  const battle = littlePad(movePlan());
  const only = urlQuery().get('blank') ?? '';
  if (LITTLE_WORDS.includes(only)) return { little: { avoid: [], only } };
  // The sentence game by itself (item 225) shows both of its kinds: a whole sentence, then one with a word missing.
  if (tripOn.now) return { little: { avoid: battle ? [battle] : [], second: true } };
  return { little: { avoid: battle ? [battle] : [], sides: !urlPicksGames(urlQuery()) } };
}

/**
 * The warm-up's two words (items 033, 207), drawn on first need: before the house plan,
 * which then keeps them out of the rooms, the counter and the word machine. If
 * the plan was made first (a dev jump), they keep clear of its words.
 */
function grabWords(): string[] {
  if (!episode.grab) {
    const gift = giftWord();
    // Not a word she reads on either battle's pads (planned up front, the gift among them), nor the villain's named
    // counter word (HAT for Evil Tiamat): that would keep her named counter out this episode.
    const named = CHARACTER_BY_ID[episode.villain]?.counter?.word;
    const avoid = [gift, ...rightPads(movePlan()), ...(named ? [named] : []), ...(episode.house.plan ? readingWords() : [])];
    // `level` is read when the hall opens, `misses` counted there: kept here so a trip to the parent page loses neither.
    // `?grab=king` (tests, item 085): that word first, when the hall can ask for it.
    const asked = urlQuery().get('grab');
    episode.grab = { words: pickGrabs(progress, avoid, planRand, asked && GRAB_WORDS.includes(asked) ? asked : undefined), at: 0, objects: [], level: null, misses: 0 };
  }
  return episode.grab.words;
}

/**
 * Every word the episode has her read after the hall: the rooms' (machine words included), the counter, the right pads,
 * the gift word. `said`: with the last word of a side room's sentence with a gap (item 206), which is only said to her.
 */
function readingWords(said = true): string[] {
  const words = (p: RoomPlan) => (p.kind === 'sentence' ? sentenceRounds(p).filter((r) => said || !saidOnly(p, r)).map((r) => r.sentence.key) : [p.key, ...p.fetches]);
  return [...new Set([...(episode.gift ? [episode.gift] : []), ...(episode.house.plan ?? []).flatMap(words), ...rightPads(movePlan())])];
}

/** The words whose pictures she looks for this episode, as far as it is drawn: the hall's and the rooms'. Draws nothing. */
export function wordsSought(): string[] {
  const words = (p: RoomPlan) => (p.kind === 'sentence' ? sentenceRounds(p).map((r) => r.sentence.key) : [p.key, ...p.fetches]);
  return [...(episode.grab?.words ?? []), ...(episode.house.plan ?? []).flatMap(words)];
}

/**
 * The warm-up (item 033): its words and the hall's pictures. The house plan is made
 * here too, so the bedroom, which asks for the hall's art, has it: the rooms' games
 * are remembered as the episode begins (`rememberPlan`), and their art can load early.
 */
export function grabPlan(): { words: string[]; objects: string[] } {
  const words = grabWords();
  const grab = episode.grab!;
  if (!grab.objects.length) {
    housePlan();
    grab.objects = hallObjects(progress, words, planRand);
  }
  return { words, objects: grab.objects };
}

/**
 * The rooms' games, as the URL asks (tests, and a look at one game):
 * `?game=word_machine` puts that game behind door a (the rest drawn as
 * usual), `?games=sentence` draws from the sentence game only (the tests'
 * default, so a test that plays sentence rooms gets them). Otherwise nothing:
 * the whole pool.
 *
 * The phonics room (item 053): with FORCE_PHONICS_ROOM on, a phonics
 * game (PHONICS_GAMES, drawn by weight) is behind door a of every episode,
 * unless the URL picks its own games (`?games=sentence`, `?game=`: the tests'
 * rooms stay theirs; `?games=all` is the real draw, so it is forced there).
 * `?room=charge` forces Charge the Spell and `?room=bridge` the Stretchy
 * Bridge (item 054) whatever else is asked: behind door a, or door b when
 * `?game=` holds door a.
 *
 * The Shape-Shifter (item 096; item 126): it is behind door b of
 * 3 episodes in 7, never two running (SHIFTER_ROOM, item 137; door a when
 * no phonics game is forced), on the same terms; else
 * door b is a fetch sentence frame, the word machine or the rhyme room, never a second
 * phonics game. `?room=shifter` forces it whatever else is asked; `?room=charge`
 * and `?room=bridge` keep it behind door b. `?room=rhyme` (item 139) puts the
 * rhyme room behind door a as `?room=charge` does Charge; drawn, the rhyme room
 * is one of door b's games beside the sentence frames and the word machine.
 */
function roomGames(): { games?: [Minigame, Minigame, Minigame]; pool?: Minigame[] } {
  const q = urlQuery();
  const only = q.get('games') === 'sentence' ? SENTENCE_GAMES : undefined;
  const asked = MINIGAME_BY_ID[q.get('game') ?? ''];
  const room = ROOM_FORCE.get(q.get('room') ?? '');
  const phonics =
    room && room !== SHIFTER_GAME ? room
      : FORCE_PHONICS_ROOM && !only && !asked ? MINIGAME_BY_ID[pickWeighted(fresh(PHONICS_GAMES.map((g) => g.id), progress.recentOf('phonics'), 1), (id) => MINIGAME_BY_ID[id]!.weight, 1, planRand)[0]!]
        : undefined;
  const drawn = !only && !asked;
  // `?room=charge` / `?room=bridge` keep the Shape-Shifter behind door b (tests/opening.spec.ts plays both).
  const shifter = room === SHIFTER_GAME || (drawn && (room !== undefined || planRand() < shifterChance())) ? SHIFTER_GAME : undefined;
  // `?room=shifter` takes door a; else it follows the phonics game. Two doors: a third forced game waits its turn.
  const forced = (room === SHIFTER_GAME ? [shifter, asked, phonics] : [asked, phonics, shifter]).filter((g, i, all): g is Minigame => Boolean(g) && all.indexOf(g) === i).slice(0, 2);
  if (!forced.length) return { pool: only ?? MINIGAMES };
  // Item 126: drawn, the other door is a sentence frame, the word machine or (item 139) the rhyme room (the phonics games and the Shape-Shifter are forced or not at all).
  const pool = only ?? (drawn ? MINIGAMES.filter((g) => !PHONICS_GAMES.includes(g) && g !== SHIFTER_GAME) : MINIGAMES);
  const rest = drawGames(progress, planRand, pool.filter((g) => !forced.includes(g)));
  // Item 137: door b takes the drawn game that is not last episode's when only one is (drawGames puts it first).
  const last = lastGames(progress);
  const b = repeatsLast(last, 'fetch', rest[1].id) && !repeatsLast(last, 'fetch', rest[0].id) ? rest[0] : rest[1];
  // The pool too: a room that cannot plan its game plays a sentence frame from it (`episodePlans`).
  return { games: [forced[0]!, forced[1] ?? b, rest[2]], pool };
}

/** The chance of the Shape-Shifter behind door b this episode (SHIFTER_ROOM): after one that had it, or one that did not. */
function shifterChance(): number {
  return progress.recentOf('shifter_door').at(-1) === 'yes' ? SHIFTER_ROOM.afterOne : SHIFTER_ROOM.afterNone;
}

/**
 * The hub's gift word (item 037): an action word from the bank, drawn on
 * first need (the hub, the move plan, the house plan, whichever asks first).
 */
export function giftWord(): string {
  episode.gift ??= drawGift(progress, { helper: helper() }, planRand);
  return episode.gift;
}

/**
 * The words on the hub's two gift spots (item 207), left to right: the gift and another move word, none she reads
 * in the battles where there is a choice. Drawn as the hub opens, after every plan, and kept for F9 and back.
 */
export function giftPads(): string[] {
  const gift = giftWord();
  episode.house.gifts ??= shuffle([gift, ...distractorsFor(progress, gift, MOVE_WORDS, 1, planRand, rightPads(movePlan()))], planRand);
  return episode.house.gifts;
}

/** The move words this episode's pads can ask for: a story fight's own answers, else all. */
function padWords(): string[] {
  const story = STORY_BY_ID[fightStyle().story ?? ''];
  return story ? storyAnswers(story) : MOVE_WORDS;
}

/** The words she missed that are due back and this episode can ask for (M93), the first in line first; not the gift, which she reads anyway. */
function wordsDue(): string[] {
  const pads = padWords();
  return dueWords(progress).filter((w) => w !== giftWord() && (pads.includes(w) || BAG_WORDS.includes(w)));
}

/**
 * The one of those the pads ask for, if it is theirs: the first in line. A word few rooms can ask for (BED, a number)
 * does not hold up a move word behind it: the episode would have her read neither.
 */
function padsDue(): string | undefined {
  const pads = padWords();
  const few = new Set([...NUMBER_WORDS, ...bedWords()]);
  const word = wordsDue().find((w) => pads.includes(w) || !few.has(w));
  return word !== undefined && pads.includes(word) ? word : undefined;
}

/** The battles' move choices: made once per episode, on first need (the house plan needs their right words). */
export function movePlan(): MovePlan {
  if (!episode.moves) {
    const gift = giftWord();
    const team = [episode.hero, ...(episode.ally ? [episode.ally] : [])];
    // `?little=was` (tests, item 206): that little word in the battles' choice.
    const little = urlQuery().get('little') ?? '';
    const due = padsDue();
    const input = { hero: episode.hero, team, helper: helper(), gift, ...(LITTLE_WORDS.includes(little) ? { little } : {}), ...(due ? { due } : {}), ...(tripOn.now ? { littlePart: 2 as const } : {}) };
    // A story fight (item 107) plans its own choices, one per pad beat, in the same shape.
    const story = STORY_BY_ID[fightStyle().story ?? ''];
    episode.moves = story ? planStoryMoves(progress, story, input, planRand) : planMoves(progress, input, planRand);
  }
  return episode.moves;
}

/**
 * A battle part's volleys out of her bag: the entry hall's things, then each room's. Charge's words not in the
 * part its runes fire in: there each word lands after its own runes.
 */
export function bagBeats(part: 1 | 2): string[][] {
  const rooms = [episode.grab?.words ?? [], ...housePlan().map((p) => p.fetches)];
  const charged = chargedWords(part);
  return fetchBeats(episode.fetched.filter((w) => FETCH_BY_WORD[w] && !charged.includes(w)), rooms);
}

/** Charge's words, in the part their runes fire. */
function chargedWords(part: 1 | 2): string[] {
  return episode.charged?.part === part ? episode.charged.spells.map((s) => s.word) : [];
}

/**
 * A battle part's throw choices (item 209), one for each of its volleys (`bagBeats`): drawn as the bag first
 * opens, kept for F9 and back. Part 2 asks for other words than part 1 where a volley has them.
 */
export function throwPlan(part: 1 | 2, beats = bagBeats(part)): ThrowAsk[] {
  const throws = (episode.house.throws ??= {});
  const asked = (throws[part === 1 ? 2 : 1] ?? []).map((t) => t.right);
  return (throws[part] ??= planThrows(progress, beats, asked, planRand, chargedWords(part)));
}

export function planFor(slot: Slot): RoomPlan {
  return housePlan().find((p) => p.slot === slot)!;
}

/**
 * Minigame debug mode (item 086, ./debug.ts): a one-off plan for `game` in
 * `slot`, drawn as the house plan draws, the episode's other rooms' games
 * kept. Its draws take words from the bag, so it runs only inside the debug
 * sandbox, which puts the store and the episode back afterwards.
 */
export function debugPlan(game: Minigame, slot: Slot): RoomPlan {
  const plan = housePlan();
  const i = slot === 'a' ? 0 : slot === 'b' ? 1 : 2;
  const games = plan.map((p) => MINIGAME_BY_ID[p.game]!) as [Minigame, Minigame, Minigame];
  games[i] = game;
  const input = planInput(giftWord(), [plan[0]!.room, plan[1]!.room], plan[2]!.room);
  return episodePlans(progress, { ...input, games }, planRand)[i]!;
}

/**
 * One game by itself (item 225, ./sideTrip.ts): its plan as debug mode draws one, but always of the game asked for
 * (a game that finds no words plays a sentence instead: rare, and drawn again), a sentence visit with its gap.
 */
export function asidePlan(kind: MinigameKind, slot: Slot): RoomPlan {
  const use = slot === 'counter' ? 'counter' : 'fetch';
  const games = MINIGAMES.filter((g) => g.kind === kind && g.slots.includes(use));
  let plan: RoomPlan;
  let tries = 0;
  do {
    plan = debugPlan(pick(games, planRand), slot);
  } while (++tries < 20 && (plan.kind !== kind || (plan.kind === 'sentence' && slot !== 'counter' && !plan.more?.gap)));
  return plan;
}

/** The word the attic's counter sentence ends in: whatever beats the villain this episode. */
export function counterWord(): string {
  return planFor('counter').key;
}

/**
 * The villain's named counter item when this episode's counter word is its
 * own word (Evil Tiamat and the HAT: the Magic Hat), else null and the
 * counter is just the thing in the picture.
 */
export function namedCounter(): CounterItem | null {
  const c = villainSpec().counter;
  return c.word === counterWord() ? c : null;
}

/** The counter's art: the named item's card, or the word's own picture. */
export function counterArt(): string {
  const named = namedCounter();
  return named ? `item_${named.id}` : `pic_${counterWord()}`;
}

/**
 * The victory scene (item 027), drawn once per episode: by the second battle
 * (item 065: so its art loads during the fight) or as it opens. `?ending=` forces one.
 */
export function drawEnding(): string {
  if (!episode.ending) {
    const forced = urlQuery().get('ending');
    episode.ending = forced && ENDING_BY_ID[forced] ? forced : pickEnding(episode, progress.recentOf('ending'), planRand);
  }
  return episode.ending;
}

/**
 * The episode is won: counted once, as the victory step opens, not when green leaves it (item 039: closing
 * the tab there never counted it), and its victory scene remembered.
 */
export function countWin(): void {
  if (episode.endingCounted) return;
  episode.endingCounted = true;
  progress.remember('ending', drawEnding());
  progress.episodeDone();
}

/** The journey stops: every step from the bedroom to victory, with an icon each (and its step's kind). */
export function journeyStops(): { icon: string; index: number; kind: Step['kind'] }[] {
  const icon = (s: Step): string => {
    // Item 157: a sunrise, the wake-up, not 🛏️, which is BED's own glyph (the stop kept BED out of every key word).
    if (s.kind === 'bedroom') return '🌅';
    if (s.kind === 'house') return away() ? PLACE_BY_ID[episode.place]!.glyph : '🏠';
    if (s.kind === 'battle') return '⚔️';
    if (s.kind === 'victory') return '🏆';
    return '•';
  };
  return steps()
    .map((s, index) => ({ s, index }))
    // The warm-up is still home, part of the morning: no stop of its own.
    .filter(({ s }) => s.kind !== 'title' && s.kind !== 'pick' && s.kind !== 'grab')
    .map(({ s, index }) => ({ icon: icon(s), index, kind: s.kind }));
}
