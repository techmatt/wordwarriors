/**
 * Where things are in a bedroom set's pictures (item 215): the pillow she lies
 * on, the globe's glass, the clock's face, the lines the robot comes apart at.
 * Each is a share of the picture's own width and height, (0, 0) its top left,
 * so it holds at any size. Every look is drawn afresh, so each has its own:
 * kept beside the round's pictures (`measures.json`) and copied into
 * `BEDROOM_LOOKS` with them by `npm run art:bedroom`.
 */

export interface BedroomAt {
  /** Bed: where her feet's middle is as she lies there. */
  lie: [number, number];
  /** Snow globe: the glass's middle, and its radius as a share of the picture's width. */
  glass: [number, number, number];
  /** Snowman: where the bottom ball ends and the middle one begins, then the middle and the head (from the top). */
  balls: [number, number];
  /** Cauldron: the brew's middle, and half its width. */
  brew: [number, number, number];
  /** Robot platform: where the robot's feet stand. */
  stage: [number, number];
  /** Robot: the neck, the waist, the left and right edges of its body (its arms are outside them), and the line under its hands. */
  robot: [number, number, number, number, number];
  /** Egg: the shell's middle and half its width, its top, and the line it opens at. */
  shell: [number, number, number, number];
  /** Jetpack stand: where the bottom of the hanging jetpack is. */
  hang: [number, number];
  /** Vine: where she sits. */
  seat: [number, number];
  /** Carpet: where she sits. */
  ride: [number, number];
  /** Lamp: the tip of its spout. */
  spout: [number, number];
  /** Clock: the middle of its face, and its radius as a share of the picture's width. */
  face: [number, number, number];
}

export interface BedroomLook {
  look: number;
  picked: boolean;
  at: Partial<BedroomAt>;
}

/** About right for a picture nobody has measured. */
export const ABOUT: BedroomAt = {
  lie: [0.4, 0.62],
  glass: [0.5, 0.38, 0.45],
  balls: [0.6, 0.35],
  brew: [0.5, 0.15, 0.35],
  stage: [0.5, 0.35],
  robot: [0.46, 0.765, 0.23, 0.77, 0.83],
  shell: [0.5, 0.4, 0.03, 0.5],
  hang: [0.5, 0.5],
  seat: [0.5, 0.94],
  ride: [0.5, 0.45],
  spout: [0.04, 0.3],
  face: [0.5, 0.3, 0.36],
};
