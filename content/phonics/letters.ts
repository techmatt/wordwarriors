/**
 * The letter sounds, one per letter, each its own voice line.
 *
 * Julia knows letter NAMES and not letter SOUNDS, so the game only ever says
 * sounds. edge-tts cannot say a bare phoneme (Seraphina's spike, `git show
 * ca4eee9:scratch/voice_pipeline_spike_report.md` in that repo, 22 renderings of
 * /s/: unvoiced consonants come back as the letter name, "ess"; SSML phoneme
 * tags are impossible), so these are placeholders by sound class, as Matt ruled
 * on 2026-10-18:
 *
 * - voiced continuants are doubled into a hum ("Mmm"),
 * - stops and fricatives get a schwa ("Buh", "Suh").
 *
 * Measured 2026-10-18 (word-boundary span, GuyNeural at -20%): only "Mmm"
 * survives doubling. "Lll", "Nnn", "Rrr", "Vvv", "Zzz", "Sss" all span
 * 1.1–1.3 s against 0.5–0.7 s for a single syllable, i.e. edge-tts reads them
 * as letter names. So l, n, r, v, z take a schwa spelling too ("Luh", "Err"),
 * a deviation from the ruling forced by the voice, recorded in the report.
 * Short vowels are the nearest syllable edge-tts says as a sound.
 *
 * Every sound is a separate line id (`letterSoundLine`), so a real recorded
 * phoneme clip replaces one through the clip-override path without any game
 * change. `say` is the placeholder spelling handed to edge-tts.
 */

export type SoundClass = 'continuant' | 'stop' | 'fricative' | 'vowel' | 'glide';

export interface LetterSound {
  letter: string;
  /** What edge-tts is asked to say. A placeholder until Matt records the real phoneme. */
  say: string;
  cls: SoundClass;
  /** An example word with the sound in it: an authoring note for whoever records the sound; the game does not read it. */
  example: string;
  /** Why the placeholder is spelled as it is: an authoring note; the game does not read it. */
  note?: string;
  /**
   * Item 085: edge-tts says this sound right only inside a word, so it is asked
   * for the carrier word `say` (vowel first) and the build keeps the opening
   * vowel, up to where loudness falls `keepDb` under its peak
   * (tools/voice/carrier.ts). The line's text stays the placeholder spelling.
   */
  carrier?: { say: string; keepDb: number };
  /**
   * Item 158: how the phonics recorder's own card for a sound its full set has
   * no card for asks for it (tools/recorder/missing.ts), after "the OW of COW, held: ".
   */
  record?: string;
  /**
   * Item 162: the recording is the sound with its "uh" (Matt's F, "fuh": a
   * held "ffff" never sounded good). It is never held, and the bridge plays
   * the clip whole (`bridgeMode`), not cut before the vowel as a stop is.
   */
  whole?: true;
  /**
   * Item 162: Matt's recording `clip` (its file in content/voice/clips/) is to
   * be done again, so the recorder's `?missing` asks for it (tools/recorder/missing.ts)
   * until a new take replaces that file. `why` is printed with it.
   */
  rerecord?: { clip: string; why: string };
}

export const LETTERS: LetterSound[] = [
  {
    letter: 'a', say: 'Aah', cls: 'vowel', example: 'cat',
    note: 'short a as in cat; edge-tts says "Aah" as the O of HOT, so the vowel is cut from "Add" (item 085: F1 800 / F2 1,700 Hz)',
    carrier: { say: 'Add', keepDb: 6 },
  },
  { letter: 'b', say: 'Buh', cls: 'stop', example: 'bat' },
  { letter: 'c', say: 'Kuh', cls: 'stop', example: 'cat', note: 'hard c, same sound as k' },
  { letter: 'd', say: 'Duh', cls: 'stop', example: 'dog' },
  { letter: 'e', say: 'Eh', cls: 'vowel', example: 'bed' },
  { letter: 'f', say: 'Fuh', cls: 'fricative', example: 'fox', whole: true },
  { letter: 'g', say: 'Ghuh', cls: 'stop', example: 'gum', note: '"Guh" spans 1.23 s, i.e. read as letters; "Ghuh" 0.55 s' },
  { letter: 'h', say: 'Huh', cls: 'fricative', example: 'hat' },
  { letter: 'i', say: 'Ihh', cls: 'vowel', example: 'pig', note: '"Ih" spans 0.95 s (letters?); "Ihh" 0.52 s' },
  { letter: 'j', say: 'Juh', cls: 'stop', example: 'jet' },
  { letter: 'k', say: 'Kuh', cls: 'stop', example: 'kit' },
  { letter: 'l', say: 'Luh', cls: 'continuant', example: 'log', note: 'doubled "Lll" spans 1.26 s: read as letter names' },
  { letter: 'm', say: 'Mmm', cls: 'continuant', example: 'map', note: 'the one hum Seraphina measured: 0.36 s of clean /m/' },
  { letter: 'n', say: 'Nuh', cls: 'continuant', example: 'net', note: 'doubled "Nnn" spans 1.08 s: read as letter names' },
  { letter: 'o', say: 'Ah', cls: 'vowel', example: 'dog', note: 'short o in American English is /ɑ/' },
  { letter: 'p', say: 'Puh', cls: 'stop', example: 'pig' },
  { letter: 'q', say: 'Kwuh', cls: 'stop', example: 'queen' },
  { letter: 'r', say: 'Err', cls: 'continuant', example: 'rat', note: 'doubled "Rrr" spans 1.26 s: read as letter names; "Err" 0.70 s' },
  { letter: 's', say: 'Suh', cls: 'fricative', example: 'sun', note: 'Seraphina spike: best stand-in for /s/ was "Suh"; "Sss" came back as "ess"',
    rerecord: { clip: 'letter_s_sound.e1512d98.mp3', why: 'Matt, item 162: sounds wrong in CHIPS on the listen-through page' },
  },
  { letter: 't', say: 'Tuh', cls: 'stop', example: 'ten' },
  { letter: 'u', say: 'Uh', cls: 'vowel', example: 'cup' },
  { letter: 'v', say: 'Vuh', cls: 'continuant', example: 'van', note: 'doubled "Vvv" spans 1.26 s: read as letter names' },
  { letter: 'w', say: 'Wuh', cls: 'glide', example: 'web' },
  { letter: 'x', say: 'Kuhs', cls: 'fricative', example: 'fox', note: 'final /ks/; "Ks" spans 1.01 s (kay-ess); "Kuhs" 0.70 s' },
  { letter: 'y', say: 'Yuh', cls: 'glide', example: 'yak' },
  { letter: 'z', say: 'Zuh', cls: 'continuant', example: 'zip', note: 'doubled "Zzz" spans 1.25 s: read as letter names' },
];

export const LETTER_BY_CHAR: Record<string, LetterSound> = Object.fromEntries(
  LETTERS.map((l) => [l.letter, l]),
);

/**
 * The digraphs' sounds (item 037): SH CH TH CK are one sound each, so a hint
 * that sounds a word out says SHIP as SH, I, P, never S, H, I, P (`unitsOf` in
 * content/phonics/bank.ts). `letter` is the two letters; each is its own line
 * (`letterSoundLine('sh')` is `letter_sh_sound`), a placeholder by sound class
 * like the single letters, until Matt records them.
 */
export const DIGRAPH_SOUNDS: LetterSound[] = [
  { letter: 'sh', say: 'Shh', cls: 'fricative', example: 'ship', note: 'a hush; the one fricative edge-tts says as a sound, being a word' },
  { letter: 'ch', say: 'Chuh', cls: 'stop', example: 'chick', note: 'an affricate; a schwa like the stops' },
  { letter: 'th', say: 'Thuh', cls: 'fricative', example: 'moth', note: 'voiceless as in moth; "Thuh" may come back voiced, as in "the"' },
  { letter: 'ck', say: 'Kuh', cls: 'stop', example: 'duck', note: 'the same sound as c and k, its own line so a recording can differ' },
  // Item 056: NG (KING, RING, WING; never first) and voiced TH (THIS, THAT: no
  // familiar picture, so no bank word has it yet; a word marks it by hand with
  // `spelled`, as `th_voiced`, since TH alone is the voiceless MOTH sound).
  // QU is a unit too, sounding as Q ("Kwuh"), so it needs no line of its own.
  { letter: 'ng', say: 'Ngg', cls: 'continuant', example: 'king', note: 'the hum at the end of KING; a placeholder, edge-tts may read it as letters' },
  { letter: 'th_voiced', say: 'Thuh', cls: 'fricative', example: 'this', note: 'voiced as in THIS; the same placeholder as TH until Matt records the two apart' },
];

/**
 * Untaught sounds (item 058, Matt's ruling): a familiar picture word may hold
 * a sound she has not been taught, a long OO, a schwa, a letter said by its
 * name. The bank spells such a word by hand (`spelled`), each unit with its
 * sound, and each of these sounds is its own line (`letter_long_oo_sound`)
 * like the long vowels, a placeholder until Matt records it. A word holding
 * one is a long-path word: no short-vowel tag, level 3 (`late`), never in a
 * word family or on the bridge.
 *
 * - `long_oo`: ZOO, IGLOO;
 * - `schwa`: the lazy "uh" of ZEBRA's A, OCTOPUS's second O and U,
 *   UMBRELLA's A (the same placeholder as short U until recorded apart);
 * - `x_name`: X-RAY's X, which says the letter's name, "ecks": no familiar
 *   picture starts with X's own KS sound;
 * - `ow`: the OW of COW (item 126), as in "ouch", not the long O of SNOW.
 */
export const UNTAUGHT_SOUNDS: LetterSound[] = [
  { letter: 'long_oo', say: 'Oo', cls: 'vowel', example: 'zoo', note: 'long oo, the vowel of ZOO and the end of IGLOO', record: 'ooooo, lips round, as in "moo"' },
  { letter: 'schwa', say: 'Uh', cls: 'vowel', example: 'zebra', note: 'the schwa, the A of ZEBRA; the same placeholder as short u until Matt records the two apart', record: 'uhhh, the lazy sound at its end, as softly as in the word' },
  { letter: 'x_name', say: 'Ecks', cls: 'fricative', example: 'xray', note: 'X said by its name, the X of X-RAY; not the KS sound at the end of FOX', record: 'X says its name: ecks' },
  { letter: 'ow', say: 'Ow', cls: 'vowel', example: 'cow', note: 'the OW of COW, as in "ouch"; not the long O of SNOW', record: 'ow, as in "ouch!", not the OH of SNOW' },
  // Item 178: SWORD's OR (its W silent).
  { letter: 'or', say: 'Or', cls: 'vowel', example: 'sword', note: 'the OR of SWORD and FORK, one sound', record: 'or, as in "for", one sound, no R tacked on after' },
  // Item 178: WIZARD's AR, said as the lazy ER at the end of a word.
  { letter: 'er', say: 'Er', cls: 'vowel', example: 'wizard', note: 'the lazy ER of WIZARD (spelled AR there) and the end of TIGER; the IR of BIRD and GIRL too (item 206: the same sound, said longer)', record: 'er, short and soft, as at the end of "tiger"' },
  // Item 188: BALL's ALL, one unit (the -ALL of TALL and WALL).
  { letter: 'all', say: 'All', cls: 'vowel', example: 'ball', note: 'the ALL of BALL, TALL and WALL, one sound', record: 'awl, as in "ball" without the B' },
  // Item 198: SHARK's AR and TREASURE's S.
  { letter: 'ar', say: 'Are', cls: 'vowel', example: 'shark', note: 'the AR of SHARK and CAR, one sound', record: 'ar, as in "car" without the C, one sound' },
  { letter: 'zh', say: 'Zhuh', cls: 'fricative', example: 'treasure', note: 'the S of TREASURE, a buzzy SH', record: 'zh, the buzzy sound in the middle of "treasure", like SH with your voice on' },
  // Item 206: BOOK and FOOT's short OO (PUSH and PULL's U says it too), and BOY's OY.
  { letter: 'short_oo', say: 'Uuh', cls: 'vowel', example: 'book', note: 'the short OO of BOOK, FOOT and LOOK, and the U of PUSH and PULL; not the long OO of ZOO and MOON', record: 'the oo in the middle of "book", short, not the "ooo" of "moon"' },
  { letter: 'oy', say: 'Oy', cls: 'vowel', example: 'boy', note: 'the OY of BOY and TOY, one sound', record: 'oy, as in "boy" without the B, one sound' },
];

/**
 * Long vowels (item 048), for the bank's hand-spelled words: KEY is K, long E
 * (on its EY), YOYO is Y, long O, twice. `letter` is the sound's key, not
 * letters (`letterSoundLine('long_e')` is `letter_long_e_sound`), each its own
 * line, a placeholder until Matt records them. A long vowel says its letter's
 * name, so edge-tts gets the name's spelling.
 *
 * Item 058: the list ends with UNTAUGHT_SOUNDS, so every hand-spelled sound
 * gets its `letter_<key>_sound` line from one list (the voice composer and
 * the line test read it); the coverage audit's long rows skip the untaught ones.
 */
export const LONG_VOWEL_SOUNDS: LetterSound[] = [
  { letter: 'long_e', say: 'Ee', cls: 'vowel', example: 'key', note: 'long e, the vowel of KEY (spelled EY there)' },
  { letter: 'long_o', say: 'Oh', cls: 'vowel', example: 'yoyo', note: 'long o, both vowels of YOYO' },
  // Item 056: the other three, for the magic-E words (KITE, CAKE) and later ones.
  { letter: 'long_a', say: 'Ay', cls: 'vowel', example: 'cake', note: 'long a, the vowel of CAKE (A and a silent E)' },
  { letter: 'long_i', say: 'Eye', cls: 'vowel', example: 'kite', note: 'long i, the vowel of KITE (I and a silent E)' },
  { letter: 'long_u', say: 'You', cls: 'vowel', example: 'unicorn', note: 'long u, the first sound of UNICORN (item 188) and the vowel of CUBE' },
  ...UNTAUGHT_SOUNDS,
];

/** Is this sound key one she has not been taught (item 058: `long_oo`, `schwa`, `x_name`; item 126: `ow`; the rest of UNTAUGHT_SOUNDS since)? */
export const isUntaught = (sound: string): boolean => UNTAUGHT_SOUNDS.some((l) => l.letter === sound);

/** Every sound unit's sound: a single letter's, a digraph's, a long vowel's or an untaught one's. */
export const SOUND_BY_UNIT: Record<string, LetterSound> = Object.fromEntries(
  [...LETTERS, ...DIGRAPH_SOUNDS, ...LONG_VOWEL_SOUNDS].map((l) => [l.letter, l]),
);

/**
 * The sound a spelling is heard as, the one hard-C/K rule (item 159): a hard C
 * and CK are K (CAT and KIT start alike, DUCK ends as KICK starts). Nothing else
 * folds: CH stays CH, and a unit is compared as given, so BELT's L T never meets
 * BELL's one L (the bank already sounds a doubled letter once). Give it a sound
 * unit (a bank word's `sounds`) or a single letter; the bank keeps C, K and CK
 * apart as spellings, so a rule comparing sounds passes each through this.
 */
export const heardAs = (unit: string): string => (unit === 'c' || unit === 'ck' ? 'k' : unit);

/**
 * The sounds you can hold (item 054, the Stretchy Bridge): the vowels, the
 * hums (M N L R V Z) and the hisses (S SH TH; not F since item 162, Matt's
 * "fuh": `whole`). The bridge holds them while she stands on their stone and
 * plays every other sound (the stops, H W Y X) once, never with an "uh"
 * (src/audio/holdSound.ts), except a `whole` sound, played as its clip.
 */
export function canHold(sound: string): boolean {
  const s = SOUND_BY_UNIT[sound];
  return Boolean(s) && !s!.whole && (s!.cls === 'vowel' || s!.cls === 'continuant' || ['s', 'sh', 'th', 'th_voiced'].includes(sound));
}

/** How the bridge plays a sound's clip (src/audio/holdSound.ts's HoldMode): held, once (its burst, no "uh"), or whole. */
export function bridgeMode(sound: string): 'hold' | 'once' | 'whole' {
  return SOUND_BY_UNIT[sound]?.whole ? 'whole' : canHold(sound) ? 'hold' : 'once';
}
