# Rulings: battle layout and screens (Matt)

Matt's standing calls on what stands where on the screen. Every other call, and what the ids
(`M<n>`) are: `docs/rulings.md`. "Kept" is a ruling too.

## Battle layout

- **Move choice** (M1, M6, M7, M8, M17, M65, M75, M76, M54): the caption hides the word
  (USE …!). The team, and a villain still for a second, step off the pads; in a contest
  no sign covers the villain or the held team, and two pads when three cannot keep off
  it (`placeContestPads`; a word with no pad stays in the bag). Her side first
  (`placePads`); behind the villain in a brawl she steps out (`stepOutX`). Pads keep off a
  clash point (`choiceKeepOff`); in a story fight no pad opens within her reach
  (`storyProps` second).
- The camera punch and shake may move the HUD (M47).
- **Flashes start at half strength** (M60, `FLASH_ALPHA`).
- **The Crushing Coil is a snake under the fighters** (M81, `COIL_DEPTH`): a tapered body
  and head round the heroes' feet, never discs over faces.
- **Story fight** (M56, M74): "He missed us! Phew!"; the gold guards topple past her.

## Screens

- **Sentence banner** (M4, M82): two rows at 56 px before one row shrinks (`TWO_ROWS_PX`);
  under two rows or more the pictures stand at the square's height (`bannerRows`).
- **Dialogue box** (M13, M59): the lines that send her walking take a narrow box where it
  covers least, the pictures counted with her. The victory box may cover VICTORY! (M14).
- **Pictures** (M48): standing people and wide pictures fit their own aspect with the
  square's area (`src/art/pictureBox.ts`). TAP is a running faucet (M21); the other
  M21 pictures stay. Art outlives scenes (M22, kept: bounded, no reload needed). A
  network-lost picture is asked again later (M25).
- **Decals** (M58): a decal with no clear spot is not drawn; the hall keeps her start clear.
  A new decal that pictures a word names it in `shows`, and stays out of an episode that asks
  for that word (EGG).
- **Bridge chasm** (M52): its colour leans to the floor, its top edge fades.
- **Voice manifest missing** (M19): captions from `lines.json` (`captionsOnly`).
