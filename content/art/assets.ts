/**
 * Every art asset the game loads, by stable id.
 *
 * The id is the file name: `public/art/<id>.png`. Real art replaces a
 * placeholder by overwriting that file, nothing else; the game sizes every
 * image by `w`×`h` here (fitting, keeping its aspect), so the replacement does
 * not have to match the placeholder's pixel size. Transparent backgrounds for
 * everything except arenas and rooms.
 *
 * `tools/art/placeholders.ts` paints a placeholder for every entry that has no
 * file, and repaints only files it painted itself (it marks them). docs/art.md
 * is generated from this list too, as the brief for AI image prompts.
 */

import { ARENAS, CHARACTER_BY_ID, MINIONS, ROSTER, VILLAINS } from '../battle/roster.js';
import { ENDINGS, endingArt, endingPropArt } from '../house/endings.js';
import { FIGHTS, fightPropArt } from '../battle/fights.js';
import { OUTFITS } from '../battle/outfits.js';
import { STORIES } from '../battle/stories/index.js';
import { storySplashArt } from '../battle/stories/types.js';
import { BEDROOMS, bedroomArt, bedsetArt, setPieces } from '../house/bedrooms.js';
import { ALL_SIDE_ROOMS, ENTRY_HALL, HUB, PLACES, hubArt } from '../house/house.js';
import { RUNES, runeArt } from '../phonics/runes.js';
import { FLAVOUR_PICTURES, MOVE_PICTURES, PICTURE_WORDS } from '../phonics/words.js';

export type AssetKind = 'character' | 'minion' | 'arena' | 'room' | 'picture' | 'item' | 'prop';

export interface ArtAsset {
  id: string;
  kind: AssetKind;
  /** Intended display size in design pixels (1280×720 screen). */
  w: number;
  h: number;
  /** What the picture should show: the AI art brief. */
  content: string;
  /** Placeholder painting hints. */
  label?: string;
  glyph?: string;
  palette?: [number, number];
  evil?: boolean;
  /** Arena floor colour. */
  ground?: number;
}

const assets: ArtAsset[] = [];

/** A character's default image, good or evil. */
export const charArt = (character: string, evil: boolean) => `char_${character}_${evil ? 'evil' : 'good'}`;

/**
 * A character's picture for a small card (pick screens, the title, little icons): a rider's
 * on-foot art (item 172), where the whole mount would leave the rider tiny, else `charArt`.
 */
export function cardArt(character: string, evil = false): string {
  return !evil && CHARACTER_BY_ID[character]?.onFoot ? `char_${character}_foot` : charArt(character, evil);
}

for (const c of ROSTER) {
  for (const evil of [false, true]) {
    const f = evil ? c.evil : c.good;
    if (!f) continue;
    assets.push({
      id: charArt(c.id, evil),
      kind: 'character',
      w: f.box?.w ?? 200,
      h: f.box?.h ?? 250,
      content: `${f.displayName}: ${f.look}. Full body, facing the viewer, cheerful cartoon style for a 4-year-old${evil ? ', villain version: darker palette, mischievous rather than frightening' : ''}. Transparent background.`,
      label: f.displayName.replace(/^Evil /, '').toUpperCase(),
      glyph: f.glyph,
      palette: f.palette,
      evil,
    });
  }
  // A villain's costumes (item 219): the first evil one is `char_<id>_evil`, above.
  if (c.evil) for (const [i, l] of (c.looks ?? []).entries()) {
    const base = { kind: 'character' as const, w: 200, h: 250, glyph: c.evil.glyph, palette: l.palette };
    if (i > 0) assets.push({ ...base, id: l.art, content: `${c.evil.displayName}: ${l.look}. Full body, facing the viewer, cheerful cartoon style for a 4-year-old, villain version: darker palette, mischievous rather than frightening. Transparent background.`, label: l.name.toUpperCase(), evil: true });
    assets.push({ ...base, id: l.goodArt, content: `${c.evil.displayName}, good again: ${l.goodLook}. Full body, facing the viewer, cheerful cartoon style for a 4-year-old. Transparent background.`, label: `${l.name.toUpperCase()}, GOOD` });
  }
  if (c.onFoot) {
    assets.push({
      id: cardArt(c.id),
      kind: 'character',
      w: 200,
      h: 250,
      content: `${c.onFoot}. Full body, cheerful cartoon style for a 4-year-old. Transparent background.`,
      label: c.good.displayName.toUpperCase(),
      glyph: c.good.glyph,
      palette: c.good.palette,
    });
  }
}

// Name-free cards: the pictures for character names as sight words.
for (const c of ROSTER) {
  assets.push({
    id: `face_${c.id}`,
    kind: 'character',
    w: 200,
    h: 200,
    content: `${c.good.displayName}'s face, a friendly head-and-shoulders portrait of ${c.onFoot ?? c.good.look}. NO TEXT OR NAME anywhere: it is the picture for reading the name.`,
    label: '',
    glyph: c.good.glyph,
    palette: c.good.palette,
  });
}

// Outfits (content/battle/outfits.ts): a roster character dressed for a
// scenario, sized like the char_* images and drawn from the same photo
// reference (refFor). Each is a character sprite and its name-free face card
// (item 016: the picture for reading JULIA in a chef episode). Her face and
// hair come from her roster look; only the clothes and the prop change.
const julia = ROSTER.find((c) => c.id === 'julia')!.good;
/** Her face and hair, from her roster look (its clothes cut off). */
const juliaFace = julia.look.split(', in a ')[0];
for (const o of OUTFITS.julia ?? []) {
  assets.push({
    id: o.art,
    kind: 'character',
    w: 200,
    h: 250,
    content: `Julia the little ${o.who}: ${juliaFace}, ${o.body}. Full body, facing the viewer, cheerful cartoon style for a 4-year-old. Transparent background.`,
    label: o.id.toUpperCase(),
    glyph: o.glyph,
    palette: julia.palette,
  });
  assets.push({
    id: o.face,
    kind: 'character',
    w: 200,
    h: 200,
    content: `${o.namedFace ? `Julia the little ${o.who}'s face` : "Julia's face"}, a friendly head-and-shoulders portrait of ${juliaFace}, ${o.faceLook}. NO TEXT OR NAME anywhere: it is the picture for reading the name.`,
    label: '',
    glyph: o.glyph,
    palette: julia.palette,
  });
}

for (const m of Object.values(MINIONS)) {
  assets.push({
    id: `minion_${m.id}`,
    kind: 'minion',
    w: 140,
    h: 140,
    content: `${m.name}: ${m.look}. Small summoned creature, cartoon style, transparent background.`,
    label: m.name.toUpperCase(),
    glyph: m.glyph,
    palette: m.palette,
  });
}

for (const [id, a] of Object.entries(ARENAS)) {
  assets.push({
    id: `arena_${id}`,
    kind: 'arena',
    w: 1280,
    h: 720,
    content: `Battle arena background, ${a.name}: ${a.look}. Wide side-on view, open flat ground across the lower 60% for fighters, bright and readable, no characters.`,
    label: a.name.toUpperCase(),
    glyph: a.glyph,
    palette: a.sky,
    ground: a.ground,
  });
}

const ROOMS: [string, string, string, [number, number]][] = [
  ['title', 'Title screen backdrop: a heroic sunrise over a castle and a dragon silhouette, room for a big logo in the top half', '🏰', [0x2a1a5a, 0xff9a5a]],
  ['pick', 'A hall of heroes: a wide stone floor with spotlights where character cards stand', '🎭', [0x3a2a6a, 0x8a6ac8]],
  ['stones', 'A magic garden with mossy ground where three letter stones stand', '🌿', [0x2a6a4a, 0x9ad8a0]],
  ['path', 'A riverside path of stepping stones leading to a row of doors on the right', '🚪', [0x3a5a8a, 0xa0c8ff]],
  ['gallery', 'A sunny museum gallery with pedestals and a hanging banner', '🖼️', [0x8a5a3a, 0xffd8a0]],
  ['forge', 'A cosy wizard workshop with an anvil, bubbling potions and a glowing forge', '⚒️', [0x5a2a1a, 0xff9a3a]],
  ['camp', 'A hidden campfire camp in a forest at dusk, a tent, logs to sit on', '🏕️', [0x1a2a3a, 0xff8a3a]],
  ['victory', 'A victory celebration: fireworks over a castle, confetti, a podium', '🎆', [0x3a1a6a, 0xffd23f]],
];
for (const [id, content, glyph, palette] of ROOMS) {
  assets.push({ id: `room_${id}`, kind: 'room', w: 1280, h: 720, content: `${content}. No text.`, label: '', glyph, palette });
}

// The house (content/house/house.ts). Every room shares one brief tail: she
// walks across the floor in the lower half, and things stand across the middle.
// The villain's mood is laid over at run time, so the rooms stay cheerful.
const HOUSE_ROOM = 'Side-on view, bright cheerful cartoon for a 4-year-old, a floor across the lower half where she walks, clear space across the middle for three objects or characters to stand, no characters, no text';
for (const b of BEDROOMS) {
  assets.push({ id: bedroomArt(b.id), kind: 'room', w: 1280, h: 720, content: `${b.look}. The bed on the left and a door on the right are drawn by the game. ${HOUSE_ROOM}.`, label: '', glyph: '⭐', palette: b.palette });
}
assets.push({ id: 'room_hub', kind: 'room', w: 1280, h: 720, content: `${HUB.look}. The doors and the magic circle are drawn by the game on top; keep the back wall plain where they stand. ${HOUSE_ROOM}.`, label: '', glyph: '🏠', palette: HUB.palette });
// The entry hall (item 033): the home warm-up's nine pictures (no words on them, item 059) stand on its floor.
assets.push({ id: 'room_entry', kind: 'room', w: 1280, h: 720, content: `${ENTRY_HALL.look}. The front door on the right and the things on the floor are drawn by the game. ${HOUSE_ROOM}.`, label: '', glyph: '🧥', palette: ENTRY_HALL.palette });
// Quest places (item 025): each hub is laid out like the house's, so the game
// draws the doors, the magic circle and the way out on top of it.
for (const p of PLACES) {
  assets.push({ id: hubArt(p.id), kind: 'room', w: 1280, h: 720, content: `${p.look}. No doors, gates or archways anywhere: the game draws its own doors, a magic circle and a portal on top, so keep the background behind the middle simple. ${HOUSE_ROOM}.`, label: '', glyph: p.glyph, palette: p.palette });
}
for (const r of ALL_SIDE_ROOMS) {
  assets.push({ id: `room_side_${r.id}`, kind: 'room', w: 1280, h: 720, content: `${r.look}. ${HOUSE_ROOM}.`, label: '', glyph: r.glyph, palette: r.palette });
}

// Bedroom toys: things she presses green next to. Art at about twice the
// display box so it stays crisp when the reaction squashes it bigger.
for (const o of new Map(BEDROOMS.flatMap((b) => b.objects).map((o) => [o.id, o])).values()) {
  assets.push({ id: `obj_${o.id}`, kind: 'prop', w: Math.round(o.w * 1.75), h: Math.round(o.h * 1.75), content: `${o.look}: a toy in a child's bedroom, chunky cartoon, side-on, transparent background.`, label: '', glyph: o.glyph });
}

// A magic bedroom's own set (item 215): its bed, its door and its showpiece's pieces. Not `prop_`: every
// scene loads those (src/art/needs.ts). Matt picks a room's look whole, so `npm run art:bedroom` cuts them all.
for (const b of BEDROOMS) {
  for (const [piece, box] of Object.entries(setPieces(b))) {
    assets.push({ id: bedsetArt(b.id, piece), kind: 'prop', w: box.w, h: box.h, content: `${b.show!.set[piece]}, for the ${b.id.replace(/_/g, ' ')} bedroom. No text, chunky cartoon. Transparent background.`, label: '', glyph: box.glyph });
  }
}

// What each villain leaves lying about the house (CharacterSpec.house.decals).
const decalSeen = new Set<string>();
for (const c of VILLAINS) {
  for (const d of c.house.decals) {
    if (decalSeen.has(d.id)) continue;
    decalSeen.add(d.id);
    assets.push({ id: `decal_${d.id}`, kind: 'prop', w: 120, h: 120, content: `${d.look}: left lying about the house by ${c.evil.displayName}. Small, mischievous not scary, cartoon, transparent background, no text.`, label: '', glyph: d.glyph });
  }
}

// Word pictures: every pictured word, the move words and the flavour pictures.
const picWords = [...PICTURE_WORDS, ...MOVE_PICTURES, ...FLAVOUR_PICTURES];
for (const w of picWords) {
  assets.push({
    id: `pic_${w.word}`,
    kind: 'picture',
    w: 200,
    h: 200,
    content: `A single clear picture of a ${w.word}, centred, simple bold cartoon, instantly recognisable to a 4-year-old. NO TEXT OR LETTERS anywhere: it is the answer to a reading question.`,
    ...(w.glyph ? { glyph: w.glyph } : {}),
  });
}

for (const c of VILLAINS) {
  assets.push({
    id: `item_${c.counter.id}`,
    kind: 'item',
    w: 180,
    h: 180,
    content: `${c.counter.name}: ${c.counter.look}. A magical item with a warm gold glow of power (gold, never green), centred, transparent background.`,
    label: c.counter.name.toUpperCase(),
    glyph: c.counter.glyph,
    palette: [0xfff3c4, 0xffb703],
  });
}

const PROPS: [string, number, number, string, string, string?][] = [
  ['stone', 150, 150, 'A round mossy standing stone, flat face for a big letter painted on it by the game. No letter in the art.', ''],
  ['tile', 120, 120, 'A square stepping-stone tile seen from above, flat face for a letter painted by the game. No letter in the art.', ''],
  ['door', 170, 230, 'A colourful arched wooden door in a stone frame, closed, with a little window where a picture is shown.', '🚪'],
  ['pedestal', 190, 110, 'A marble museum pedestal seen side-on.', ''],
  ['banner', 620, 150, 'A wide hanging cloth banner, blank in the middle for a word painted by the game. No text.', ''],
  ['gem', 120, 120, 'A big glowing faceted power gem, rainbow sparkles.', '💎'],
  ['ammo', 120, 120, 'A little wooden crate overflowing with glowing star ammo.', '🌟'],
  ['pig', 110, 110, 'A cute surprised pink piglet: a hero turned into a pig by a spell.', '🐷'],
  ['ice_block', 150, 190, 'A clear blue block of ice, empty, see-through, to be drawn over a frozen fighter.', '🧊'],
  ['card_trap', 80, 80, 'A glowing playing card lying flat on the ground, a trap.', '🃏'],
  ['sun', 200, 200, 'A big happy cartoon sun.', '☀️'],
  ['anvil', 260, 170, 'A magic anvil with runes, glowing.', '⚒️'],
  ['tent', 280, 220, 'A striped camping tent with a flag.', '⛺'],
  ['bed', 300, 200, "A child's cosy bed side-on: a puffy star-pattern duvet, a big pillow, a wooden headboard on the left.", '🛏️'],
  // The way out of a quest place (item 025), where the house has its front door.
  ['portal', 200, 290, 'A tall magic portal standing upright: an arch of carved stone with glowing runes, filled with a swirling bright blue-and-violet whirlpool of light and little stars. No text.', '🌀'],
  ['front_door', 200, 290, "A big friendly front door of a house: painted red, a round brass knob, a little window at the top, a doormat. Closed. No house number or text.", '🚪'],
  ['magic_circle', 260, 110, 'A glowing rune circle painted on the floor, seen at an angle (a flat ellipse), soft blue-violet light rising from it, little stars. Abstract runes only, no letters.', '✨'],
  ['bag', 120, 130, 'A little adventure backpack for a child: rounded, bright, a buckle flap, a star patch. No text.', '🎒'],
  // Ellie's summoned sword (item 014): the game spins and flings it, so it is
  // drawn alone, upright, point at the top.
  ['silver_sword', 80, 220, 'A single small magic sword standing perfectly upright, point straight up at the top and the hilt at the bottom, seen flat side-on: a shining icy pale-blue crystal blade with a bright edge, a silver crossguard with round ends and a pink gem at its centre, a pink-wrapped grip and a round pink gem on the pommel, a few tiny pale-blue sparkles. Toy-like, friendly and magical, not a real weapon. Just the sword, nothing else.', '🗡️'],
  // The word machine (item 026): the game draws the picture, the letter slot
  // and the rime on the machine's blank window and panel.
  ['word_machine', 460, 440, 'A big friendly cartoon word-making machine for a child, front view, standing on the floor: a rounded candy-coloured metal body (sky blue, orange and cream, no green anywhere) with brass rivets, a little chimney puffing a heart-shaped cloud, two springy antennae with bulbs, a row of coloured lights and a crank handle on one side. The upper half is a big round empty glass window (blank, for a picture shown by the game). The lower half is one wide flat empty cream panel, plain and blank (the game shows letters there). No text.', '🏭'],
  ['machine_tile', 130, 110, 'A chunky square toy letter block lying on the floor, seen from slightly above: bright yellow with rounded corners, a soft orange rim and a little shine, the top face completely blank and flat (the game paints a letter on it). No letter in the art.', ''],
  // Charge the Spell (item 053): the game lays the rune's picture letter (`rune_<x>`, item 103) on the
  // stone's blank face; only the battle HUD's small chip paints the bare letter.
  // Item 074: the stone stands in the altar's top (its lower part behind the altar), she
  // stands at the altar's left and the helper further left; the stone is also the hub
  // door's 62 px sign and the battle HUD's 30 px chip, so it is one bold round shape.
  ['rune_altar', 340, 250, 'A short, wide magic stone altar for a children\'s game, seen straight from the front, standing on the floor: chunky smooth lavender-grey stone blocks with a bold dark outline, wider at the base, a wide flat top with a shallow empty dip in its middle (a round stone is set there by the game), a few carved swirl grooves on its front glowing soft violet, two short lit candles with warm yellow flames on its top corners, three tiny violet crystals at its foot. Simple bold cel-shaded shapes, friendly and cosy, not spooky. Abstract swirls only, no letters, runes or symbols that look like letters. No text.', ''],
  ['rune_stone', 220, 220, 'A big round flat magic rune stone standing upright, seen straight from the front, a perfect circle filling the picture: a smooth, very pale cream-lilac face, completely blank, flat and empty with no carving and only very soft shading (the game paints a big dark letter on it, so the face stays light and plain), framed by a thick chunky gold rim with a bold dark outline, a soft violet glow just outside the rim, three or four tiny sparkles. Simple cel-shaded cartoon. No letter, no rune, no symbol, no text in the art.', ''],
  // Ellie's hub gift (M55, hunt 10): her "biggest, shiniest bubble", the gift word across its middle
  // (it was 🔵, DOT's own glyph). Square, so the hub draws it in a square box (`propBehind`).
  ['bubble', 220, 220, 'One big round soap bubble floating on its own, seen straight on, a perfect circle filling the picture: a thin bright rim shimmering in soft rainbow swirls of pink, lilac, sky blue and gold, the inside see-through and very pale sky blue, almost empty and plain across its middle (the game writes a word there), one big curved white shine at the top left and a small one at the bottom right, three or four tiny sparkles round it. Just the bubble, no wand, no other bubbles. No text.', '🔮'],
  // M68 (hunt 11): two hub gifts that were a person or a pet flying into her, lifter Dada Matt's
  // workout move (🏋️) and Seraphina's pink dragon's trick (🐉); picked and used since item 146.
  // Square, so drawn as a round prop, the word across the middle.
  ['medal', 220, 220, 'One big shiny gold champion medal seen straight on, a perfect round disc filling most of the picture, hanging from a short purple ribbon folded into a V at the top: a thick raised gold rim with a bold dark outline, the face inside very pale gold, smooth, flat and plain across its middle (the game writes a word there), a big white shine at the top left, three or four tiny sparkles round it. Just the medal, no person, no hand. No text, no numbers.', '🏅'],
  ['dragon_scale', 220, 220, 'One big shiny pink dragon scale on its own, seen straight on, filling the picture: a rounded shield shape like a fat teardrop with its point at the bottom, a thick rim of deeper pink and magenta with a bold dark outline, the face inside very pale pink and pearly, smooth, flat and plain across its middle (the game writes a word there), a soft rainbow shimmer at its edges, a big white shine at the top left, three or four tiny pink sparkles round it. Just the scale, no dragon. No text.', '🐉'],
  ['scroll', 520, 160, 'A wide unrolled magic scroll, rolled ends with wooden knobs, glowing edges, blank parchment in the middle for a word painted by the game. NO TEXT.', '📜'],
  // Meryl's magic arrows (item 172): the game flies them point first, so each is drawn alone,
  // perfectly upright, point at the top. No letters in the art: the game writes those.
  ['arrow_flame', 60, 240, 'A single magic arrow standing perfectly upright, point straight up at the top and the feathers at the bottom, seen flat side-on, long and slim: a bright flame-red and gold glowing crystal arrowhead with a thick dark outline, a straight golden shaft, three flame-orange feather fletchings. Friendly and magical like a storybook, flat cel shading, one solid outlined shape with no soft halo. Just the arrow, nothing else. No text, no letters.', '🏹'],
  ['arrow_sky', 60, 240, 'A single magic arrow standing perfectly upright, point straight up at the top and the feathers at the bottom, seen flat side-on, long and slim: a bright turquoise and white glowing crystal arrowhead with a thick dark outline, a straight wooden shaft with a thin turquoise vine wrapped round it, three sky-blue feather fletchings. Friendly and magical like a storybook, flat cel shading, one solid outlined shape with no soft halo. Just the arrow, nothing else. No text, no letters.', '🏹'],
  ['arrow_gold', 60, 240, 'A single magic arrow standing perfectly upright, point straight up at the top and the feathers at the bottom, seen flat side-on, long and slim: a shining white-gold star-shaped arrowhead with a thick dark outline, a straight golden shaft, three violet feather fletchings. Friendly and magical like a storybook, flat cel shading, one solid outlined shape with no soft halo. Just the arrow, nothing else. No text, no letters.', '🏹'],
  // Santa's (item 223). The present is his thrown gifts and a hub gift (the word goes across it); the sleigh is drawn in
  // front of him in a fight (`mount: 'sleigh'`), so its side is solid, and it faces right as the heroes do.
  ['present', 160, 160, 'One big square wrapped Christmas present seen straight from the front: bright cranberry-red wrapping paper, plain and smooth across the front, a wide shiny gold ribbon running down its middle and a big puffy gold bow on top, a bold dark outline, two or three tiny sparkles. Just the present, nothing else. No green anywhere, no tag, no text.', '📦'],
  ['sleigh', 340, 170, "Santa's empty flying sleigh seen exactly side-on, its curled front pointing to the right: a shiny cranberry-red wooden sleigh with a tall solid side panel, a high curved seat back at the left end, a swooping curled front at the right end, gold trim and three gold stars painted along the side, two long curly gold runners underneath, a bold dark outline. The side panel is solid, nothing see-through. Nobody in it, no reindeer, no presents, no sack, no snow. No green anywhere, no text.", '🛷'],
];
for (const [id, w, h, content, glyph] of PROPS) {
  assets.push({ id: `prop_${id}`, kind: 'prop', w, h, content, label: '', glyph });
}

// Charge the Spell's picture letters (item 097, content/phonics/runes.ts): the rune's
// capital letter built out of a thing starting with its sound, shown on the rune stone
// (item 103: the Charge room, its door and the battle's charged moves).
for (const r of RUNES) {
  if (!r.picture) continue;
  const letters = r.sound.toUpperCase();
  assets.push({
    id: runeArt(r.sound),
    kind: 'prop',
    w: 220,
    h: 220,
    content: `The capital letter${letters.length > 1 ? 's' : ''} ${letters.split('').join(' and ')} drawn as a picture letter for a 4-year-old learning letter sounds, the letter's own shape built out of the picture (${r.picture.word}): ${r.picture.look}. The letter stays big, bold and plainly readable as an upper-case ${letters} at a glance, filling the picture; the picture is the letter, not a thing drawn beside it. No other letters, words or text.`,
    label: letters,
    glyph: r.gesture.glyph,
  });
}

// Victory scenes (item 027, content/house/endings.ts): a background each, the
// cast stands across it, and its props are drawn over or under them.
for (const e of ENDINGS) {
  assets.push({ id: endingArt(e.id), kind: 'room', w: 1280, h: 720, content: `${e.look}. Side-on view, bright cheerful cartoon for a 4-year-old, clear space across the middle and lower half where a group of friends stands, no characters, no text.`, label: '', glyph: e.glyph, palette: e.palette });
  for (const p of e.props) {
    assets.push({ id: endingPropArt(p.id), kind: 'prop', w: p.w, h: p.h, content: `${p.look}. No text, chunky cartoon. Transparent background.`, label: '', glyph: p.glyph });
  }
}

// Fight styles' props (item 031, content/battle/fights.ts); one id per prop, shared by styles.
for (const p of new Map(FIGHTS.flatMap((f) => f.props ?? []).map((p) => [p.id, p])).values()) {
  assets.push({ id: fightPropArt(p.id), kind: 'prop', w: p.w, h: p.h, content: `${p.look}. No text, chunky cartoon. Transparent background.`, label: '', glyph: p.glyph });
}

// Story fights' big-move splashes (item 107, content/battle/stories/): a comic burst behind the move.
for (const sp of new Map(STORIES.flatMap((st) => st.splashes).map((sp) => [sp.id, sp])).values()) {
  assets.push({ id: storySplashArt(sp.id), kind: 'prop', w: 640, h: 480, content: `${sp.look}. A big move's splash behind a fighter. No text, no characters, chunky cartoon. Transparent background.`, label: '', glyph: sp.glyph });
}

export const ART_ASSETS: ArtAsset[] = assets;
export const ART_BY_ID: Record<string, ArtAsset> = Object.fromEntries(assets.map((a) => [a.id, a]));
