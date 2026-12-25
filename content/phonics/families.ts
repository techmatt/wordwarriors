/**
 * Word families for the word machine (item 026): onset + rime, CAT HAT BAT RAT.
 *
 * Since item 037 a family comes from the word bank (content/phonics/bank.ts):
 * a rime with an entry in RIMES and at least two pictured bank words (THINGS;
 * item 040: a family no longer needs three
 * pictures); `all` also lists the action words with the rime (ZAP, NAP), which
 * do not count toward the two. The game teaches that changing the
 * first sound makes a new word, which needs a second word to change to.
 * `words` are its pictured words (make mode shows a picture, so only those
 * are built); `all` every bank word with the rime, for the later
 * modes and the silly-word checks. Item 224 (Matt): a blend or a digraph (FROG, SHIP,
 * STAR) is one tile that says its sounds in turn, so its words are in the families too, and
 * long-vowel words may be (`partsOf`: CAR and STAR, RAIN and TRAIN).
 * FLAME is a family of one (`lone`): only ever a visit's last word (amendment 7741).
 *
 * `silly` are the onsets whose word is nonsense: the wrong tiles of mode 1
 * ("that makes ZAT, a silly word!"). Each one is checked by hand: not an
 * English word (ZAP, YAP, ZEN, YEN are out), not a name (JAN, JEN, KEN, BEN),
 * not slang a grown-up would wince at, not a homophone of a real word (KAT
 * is CAT, NAT is GNAT, WAT is WHAT, NOX is KNOCKS), and nothing near a slur.
 * Never J or F before AP, never N before IG, never W before OP or OG.
 * A word that starts with a blend or digraph gets silly tiles that do too, or its tile
 * would stand out by its length: so a family with one lists some of each.
 *
 * Voice: each rime is its own line (`rimeLine`, phonics speaker), said apart
 * from the onset's letter sound, never blended; each silly word is its own
 * line too (`sillyLine`). `say` is the placeholder spelling handed to edge-tts
 * (EN alone comes back as the letter name N, AM as "a.m."), until Matt
 * records them.
 *
 * Pure data: no Phaser, so the voice composer and the unit tests read it.
 */

import { BANK, BANK_BY_WORD, THINGS, type BankWord } from './bank.js';
import { SOUND_BY_UNIT } from './letters.js';

export interface Family {
  /** Lower case: `at`. */
  rime: string;
  /** One word only (FLAME): a visit's last word, never a family to change through. */
  lone?: true;
  /** What edge-tts is asked to say for the rime alone. */
  say: string;
  /** The family's pictured words, lower case: what make mode builds. */
  words: string[];
  /** Every bank word in the family (pictured or action), lower case. */
  all: string[];
  /** Onsets that make a silly (nonsense) word with this rime. */
  silly: SillyOnset[];
}

export interface SillyOnset {
  /** The tile's letters: one, or a blend's or digraph's (`gl`). */
  letter: string;
  /** What edge-tts is asked to say for the whole silly word. */
  say: string;
}

/** Rime placeholders and silly onsets, by rime. A rime with bank words but no entry here is not a family yet. */
const RIMES: Record<string, { say: string; silly: SillyOnset[]; lone?: true }> = {
  // Out: JAT (a people's name), GAT (slang), KAT/NAT/WAT (sound like CAT, GNAT, WHAT).
  at: { say: 'At', silly: [{ letter: 'z', say: 'Zat' }, { letter: 'y', say: 'Yat' }] },
  // Out: YAN, JAN, DAN, HAN, LAN (names; LAN is a word too, item 038), GAN (Scots "go"),
  // KAN (sounds like CAN), WAN, NAN; the rest are words. So -AN lays two tiles, with ZAN.
  an: { say: 'Ann', silly: [{ letter: 'z', say: 'Zan' }] },
  // Every other onset makes a word, a name or worse (ZAP, YAP, DAP, BAP, WAP; never J
  // or F), so -AP lays two tiles, the right one and VAP.
  ap: { say: 'App', silly: [{ letter: 'v', say: 'Vap' }] },
  // Out: ZEN, YEN, FEN, WEN (words), JEN, KEN, BEN, LEN, REN (names), SEN (a coin).
  en: { say: 'Ehn', silly: [{ letter: 'n', say: 'Nehn' }, { letter: 'v', say: 'Vehn' }] },
  // "Ett" spans 1.39 s (read as letters); a single syllable is 0.7 s. Out: FET, RET, HET,
  // DET (slang for a detective, item 038), KET (slang, and worse), TET (a holiday), CET
  // (sounds like SET); the rest are words. So -ET lays two tiles, with ZET.
  et: { say: 'Eht', silly: [{ letter: 'z', say: 'Zet' }] },
  // Out: ZOG (a storybook dragon, and worse), MOG (a cat, and a storybook one), WOG
  // (a slur), NOG, POG, TOG, GOG, VOG (words or names), KOG (sounds like COG).
  og: { say: 'Ogg', silly: [{ letter: 'y', say: 'Yog' }, { letter: 's', say: 'Sog' }, { letter: 'pl', say: 'Plog' }, { letter: 'st', say: 'Stog' }] },
  // Item 035: BUG MUG RUG JUG. Out: DUG, LUG, PUG, VUG, FUG (words, FUG too near worse),
  // HUG, TUG (move words), NUG (slang), ZUG (a town), CUG (sounds like KUG), GUG (a monster).
  ug: { say: 'Ugg', silly: [{ letter: 'k', say: 'Kug' }, { letter: 'w', say: 'Wug' }, { letter: 'bl', say: 'Blug' }, { letter: 'cl', say: 'Clug' }] },
  // Item 037 from here: the bank's new rimes with two pictures or more.
  // PIG WIG FIG. Out: never N; BIG DIG JIG GIG RIG ZIG (words), CIG (slang), MIG (a jet),
  // TIG, LIG (British slang), SIG, VIG (abbreviations, slang), YIG (a storybook god).
  ig: { say: 'Ihg', silly: [{ letter: 'h', say: 'Hihg' }, { letter: 'k', say: 'Kig' }, { letter: 'gl', say: 'Glig' }, { letter: 'sm', say: 'Smig' }] },
  // PIN BIN FIN. Every other onset is a word, a name or a drink (BIN DIN GIN KIN SIN TIN WIN
  // YIN; JIN LIN RIN MIN VIN; ZIN slang; CIN sounds like SIN), so -IN lays two tiles, with HIN.
  in: { say: 'Inn', silly: [{ letter: 'h', say: 'Hin' }] },
  // LEG PEG. Out: BEG KEG (words), MEG GREG (names), REG VEG (slang), NEG (slang), FEG
  // (too near a slur), DEG (an abbreviation), GEG (Scouse slang).
  eg: { say: 'Ehg', silly: [{ letter: 'z', say: 'Zeg' }, { letter: 'h', say: 'Heg' }] },
  // JAM RAM. Out: BAM (a move word), CAM DAM HAM LAM TAM YAM (words), PAM SAM (names),
  // GAM FAM (slang), NAM (slang), KAM (sounds like CAM).
  am: { say: 'Amm', silly: [{ letter: 'v', say: 'Vam' }, { letter: 'z', say: 'Zam' }] },
  // MOP TOP. Out: never W (a slur), nor V (too near it); BOP HOP POP (move words), COP LOP
  // SOP FOP (words), KOP (sounds like COP), GOP (politics), DOP (a film job, a drink).
  op: { say: 'Opp', silly: [{ letter: 'z', say: 'Zop' }, { letter: 'y', say: 'Yop' }] },
  // FOX BOX. Most -OX nonsense sounds like an -OCKS word: JOX NOX ROX MOX HOX DOX
  // (jocks, knocks, rocks...), KOX worse; LOX POX SOX VOX COX TOX are words or names.
  ox: { say: 'Ox', silly: [{ letter: 'z', say: 'Zox' }, { letter: 'y', say: 'Yox' }] },
  // ROD POD. Out: COD GOD HOD NOD SOD TOD (words, SOD rude), BOD MOD (slang), KOD
  // (sounds like COD), ZOD (a villain's name), YOD (a letter), LOD (a town), VOD WOD.
  od: { say: 'Odd', silly: [{ letter: 'f', say: 'Fod' }] },
  // SUN BUN. Out: RUN (a move word), DUN FUN GUN NUN PUN TUN (words), HUN (a slur),
  // JUN YUN (names), KUN (Japanese), MUN (slang), WUN (sounds like ONE), LUN.
  un: { say: 'Uhn', silly: [{ letter: 'v', say: 'Vun' }, { letter: 'z', say: 'Zun' }] },
  // NUT HUT. Out: BUT CUT GUT JUT PUT RUT TUT (words), MUT KUT (sound like MUTT, CUT),
  // WUT (slang), ZUT (French), YUT (a game), FUT, SUT (too near worse).
  ut: { say: 'Utt', silly: [{ letter: 'v', say: 'Vut' }, { letter: 'l', say: 'Lut' }] },
  // TUB SUB. Out: CUB DUB HUB NUB PUB RUB (words), BUB (slang), LUB (a heartbeat), YUB
  // (a film's word), GUB (Scots slang), WUB (slang).
  ub: { say: 'Ubb', silly: [{ letter: 'z', say: 'Zub' }, { letter: 'v', say: 'Vub' }] },
  // Item 056: the bank's NG and CK rimes (KING RING WING, ROCK SOCK LOCK), and -ELL
  // (BELL, and SHELL since item 224; WELL is said in hub scenes).
  // -ING: out ZING DING PING SING TING LING BING (words), HING (a spice), MING (slang), VING
  // NING JING YING (names), FING (too near worse); GING alone is clean, a hard G ("Ghing").
  // -ELL is "Elle" to edge-tts, -EST "Esst", -IP "Ihp": "Ehl", "Ehst" and "Ipp" span over a second, read as letters.
  ing: { say: 'Ihng', silly: [{ letter: 'g', say: 'Ghing' }] },
  // -ELL: out H (never), FELL DELL CELL SELL TELL YELL JELL (words), NELL KELL (names),
  // GELL (sounds like GEL), MELL PELL (word-ish).
  ell: { say: 'Elle', silly: [{ letter: 'z', say: 'Zell' }, { letter: 'v', say: 'Vell' }, { letter: 'tr', say: 'Trell' }, { letter: 'br', say: 'Brell' }] },
  // -OCK: out F (never), MOCK DOCK HOCK NOCK POCK TOCK JOCK (words), BOCK (a beer),
  // YOCK (near a slur), WOK (sounds like it), COCK, KOCK (no).
  ock: { say: 'Ock', silly: [{ letter: 'z', say: 'Zock' }, { letter: 'v', say: 'Vock' }, { letter: 'dr', say: 'Drock' }, { letter: 'sw', say: 'Swock' }] },
  // Item 224 from here: the families the live blend and digraph words make, and each older one's blend tiles.
  // -OG: FROG. Out: BLOG CLOG FLOG SLOG SMOG GROG (words), GLOG (a drink), SPOG SNOG (slang), SWOG (near a slur),
  // DROG (near DRUG). -UG: PLUG SLUG. Out: CHUG DRUG SHRUG SMUG SNUG THUG GLUG TRUG FRUG (words), GRUG (a name),
  // PRUG (near DRUG). -IG: TWIG. Out: BRIG PRIG SPRIG SWIG TRIG WHIG (words), STIG (a name), FRIG (rude), SPIG (near a slur).
  // -ELL: SHELL. Out: SMELL SPELL SWELL DWELL KNELL QUELL (words), SNELL GRELL STELL (names), FRELL (slang).
  // -OCK: BLOCK CLOCK. Out: CROCK FLOCK FROCK SHOCK SMOCK STOCK KNOCK CHOCK (words), GLOCK (a gun), SPOCK BROCK (names).
  // BAG FLAG. Out: GAG HAG JAG LAG MAG NAG RAG SAG TAG WAG ZAG (words), never F, D (rude), Y (a taunt), K (politics), V; so one plain silly tile.
  // BRAG CRAG DRAG SNAG STAG SWAG CLAG (words), never SH, SL or SK (rude, slang).
  ag: { say: 'Agg', silly: [{ letter: 'p', say: 'Pagg' }, { letter: 'gl', say: 'Glag' }, { letter: 'sm', say: 'Smag' }] },
  // RAIN TRAIN. By sound: BANE CANE DANE FEIGN GAIN JANE LANE MAIN PAIN SANE VAIN WANE (words, names), ZANE; BRAIN CHAIN
  // CRANE DRAIN GRAIN PLANE SLAIN SPAIN STAIN SWAIN THANE TWAIN SHANE BLAINE.
  ain: { say: 'Ain', silly: [{ letter: 'y', say: 'Yain' }, { letter: 'n', say: 'Nain' }, { letter: 'sn', say: 'Snain' }, { letter: 'sm', say: 'Smain' }] },
  // CAKE SNAKE. Out: BAKE FAKE HAKE JAKE LAKE MAKE QUAKE RAKE SAKE TAKE WAKE; BRAKE DRAKE FLAKE SHAKE SLAKE SPAKE STAKE
  // CRAKE STRAKE (words), BLAKE (a name).
  ake: { say: 'Ake', silly: [{ letter: 'v', say: 'Vake' }, { letter: 'z', say: 'Zake' }, { letter: 'gl', say: 'Glake' }, { letter: 'pl', say: 'Plake' }] },
  // FLAME alone. Out: BLAME FRAME SHAME (words), CLAME (sounds like CLAIM), GRAME (sounds like GRAHAM).
  ame: { lone: true, say: 'Aim', silly: [{ letter: 'sn', say: 'Snaim' }, { letter: 'dr', say: 'Draim' }] },
  // CAR STAR. Out: BAR FAR JAR MAR PAR TAR GAR (words), WAR (another sound), ZAR (sounds like TSAR), YAR HAR (a pirate's),
  // NAR DAR LAR; so one plain silly tile. CHAR SCAR SPAR (words), SNAR (near SNARL).
  ar: { say: 'Are', silly: [{ letter: 'v', say: 'Var' }, { letter: 'pl', say: 'Plar' }, { letter: 'sm', say: 'Smar' }] },
  // BED SLED SHED. Out: FED LED WED DEAD HEAD SAID (words), MED (slang), GED, NED TED JED ZED; BLED BRED FLED SHRED SPED
  // PLED TREAD DREAD THREAD (words), FRED (a name), CRED SKED (slang), SNED STED GLED.
  ed: { say: 'Ehd', silly: [{ letter: 'v', say: 'Ved' }, { letter: 'y', say: 'Yed' }, { letter: 'sm', say: 'Smed' }, { letter: 'gr', say: 'Gred' }] },
  // JEEP SHEEP. Out: BEEP DEEP KEEP LEAP PEEP REAP SEEP VEEP WEEP HEAP NEAP (words), GEEP MEEP TEEP YEEP; SLEEP STEEP
  // SWEEP CREEP CHEEP BLEEP (words), DREEP (Scots).
  eep: { say: 'Eep', silly: [{ letter: 'z', say: 'Zeep' }, { letter: 'f', say: 'Feep' }, { letter: 'pl', say: 'Pleep' }, { letter: 'sm', say: 'Smeep' }] },
  // NEST VEST CHEST. Out: BEST FEST GUEST JEST LEST PEST REST TEST WEST ZEST HEST (words), YEST (near YEAST); CREST QUEST
  // BLEST DREST PREST TREST STREST (words, or sound like one), never BR.
  est: { say: 'Esst', silly: [{ letter: 'k', say: 'Kest' }, { letter: 'd', say: 'Dest' }, { letter: 'pl', say: 'Plest' }, { letter: 'sm', say: 'Smest' }] },
  // BIB CRIB. Out: DIB FIB JIB NIB RIB (words), LIB SIB (short for one), TIB GIB (names), HIB (a jab), MIB; GLIB SQUIB
  // DRIB (words), SNIB CHIB (Scots).
  ib: { say: 'Ibb', silly: [{ letter: 'z', say: 'Zib' }, { letter: 'w', say: 'Wib' }, { letter: 'pl', say: 'Plib' }, { letter: 'sw', say: 'Swib' }] },
  // CHICK STICK: blend tiles only, both its words starting with one. Out: BRICK CLICK CRICK FLICK SLICK SNICK THICK TRICK
  // (words), never PR or PL, nor SP (a slur); GLICK BLICK SHICK (names).
  ick: { say: 'Ick', silly: [{ letter: 'gr', say: 'Grick' }, { letter: 'sm', say: 'Smick' }] },
  // LIP SHIP. Out: DIP HIP KIP PIP RIP SIP TIP YIP ZIP (words), never N, G or J (slurs), VIP, WIP (sounds like WHIP);
  // BLIP CHIP CLIP DRIP FLIP GRIP SKIP SLIP SNIP STRIP TRIP (words), never CR, PLIP (a drip), TWIP.
  ip: { say: 'Ihp', silly: [{ letter: 'f', say: 'Fip' }, { letter: 'm', say: 'Mip' }, { letter: 'gl', say: 'Glip' }, { letter: 'sm', say: 'Smip' }] },
  // GUM DRUM PLUM. Out: BUM (rude), HUM MUM RUM SUM TUM YUM NUMB DUMB (words), never C or K, FUM (a giant's), LUM; CHUM GLUM
  // SCUM SLUM STRUM SWUM GRUM THUMB CRUMB (words), BRUM BLUM (names), STUM, SPUM (near worse).
  um: { say: 'Uhm', silly: [{ letter: 'v', say: 'Vum' }, { letter: 'z', say: 'Zum' }, { letter: 'fl', say: 'Flum' }, { letter: 'sm', say: 'Smum' }] },
};

/** A word's first sound and rime: the bank's tags (FROG is FR + OG; a long-vowel word is split after its first unit), or first letter + rest for a silly word. */
export const onsetOf = (word: string): string => BANK_BY_WORD[word]?.onset ?? word.charAt(0);
export const rimeOf = (word: string): string => BANK_BY_WORD[word]?.rime ?? word.slice(1);

/**
 * A bank word's tile and rime: everything before its first vowel sound, and the rest (STAR is ST + AR, FLAME
 * FL + AME). The bank's own tags split a long-vowel word after its first unit and weigh the draws, so they stay.
 */
export function partsOf(word: string): { onset: string; rime: string } {
  const w = BANK_BY_WORD[word];
  if (!w) return { onset: onsetOf(word), rime: rimeOf(word) };
  const v = w.sounds.findIndex((s) => SOUND_BY_UNIT[s]?.cls === 'vowel');
  return { onset: w.units.slice(0, v).join(''), rime: w.units.slice(v).join('') };
}

/** Is a tile a blend or a digraph (FL, SH), not one letter? */
export const isCluster = (onset: string): boolean => onset.length > 1;

/** The families `pictured` words make, in rime order: two pictures to build at least, but a `lone` one's (item 040: an `odd` word is no picture). */
const familiesOf = (pictured: (w: BankWord) => boolean): Family[] =>
  Object.entries(RIMES)
    .map(([rime, r]) => {
      const ws = BANK.filter((w) => partsOf(w.word).rime === rime && partsOf(w.word).onset);
      return { rime, ...(r.lone ? { lone: r.lone } : {}), say: r.say, words: ws.filter(pictured).map((w) => w.word), all: ws.map((w) => w.word), silly: r.silly };
    })
    .filter((f) => f.words.length >= (f.lone ? 1 : 2));

/** Every family the bank makes, in rime order. */
export const FAMILIES: Family[] = familiesOf((w) => THINGS.includes(w));

/** Every family with the stored words back (item 127): the voice composer keeps their rime and silly lines, so bringing a word back needs no synthesis. */
export const ALL_FAMILIES: Family[] = familiesOf((w) => THINGS.includes(w) || (Boolean(w.stored) && w.role !== 'action' && !w.odd));

export const FAMILY_BY_RIME: Record<string, Family> = Object.fromEntries(FAMILIES.map((f) => [f.rime, f]));

/** Every word the machine can build (make mode: the pictured ones). */
export const FAMILY_WORDS: string[] = FAMILIES.flatMap((f) => f.words);

/** A silly word's id and display: `zat`, shown ZAT. */
export const sillyWord = (letter: string, rime: string): string => `${letter}${rime}`;
