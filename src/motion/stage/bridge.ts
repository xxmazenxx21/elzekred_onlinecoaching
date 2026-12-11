/**
 * Shared state between the DOM scenes (which own scroll) and the WebGL stage (which only draws).
 * Scenes write, acts read every frame. No three.js import here, so scenes stay light.
 * One plain exported object per act, every field commented with its range and its writer.
 */

/**
 * What the line of light looks like (one function per pose in stage/acts/bar-poses.ts):
 *   mark     the ZK monogram in thin tubes             bar      the pull-up bar in the hero photo
 *   hang     a bar with three lines down to the cards  steel    the loaded barbell that breaks (steel.fall)
 *   ribbon   the five-band flowing ribbon              thread   the line through the journey's nodes
 *   margin   a quiet line at the end margin            objects  dumbbell · dumbbell + track · medal
 *   lift     the bar that carries the closing block up
 */
export type Pose = 'mark' | 'bar' | 'hang' | 'steel' | 'ribbon' | 'thread' | 'margin' | 'objects' | 'lift';

export const STRANDS = 5;
export const POINTS = 96;                    // per strand

/** The bar — written every frame by scenes/bar.ts, read by acts/bar.ts. Lengths are CSS px, origin = top left of the screen. */
export const bar = {
  from: 'bar' as Pose,
  to: 'bar' as Pose,
  t: 0,                                      // 0…1 from → to
  still: false,                              // reduced motion: time does not run
  dir: 1 as 1 | -1,                          // 1 = LTR · -1 = RTL
  markPoints: new Float32Array(STRANDS * POINTS * 2),   // the logo's 5 strokes, x y in 0…1 of `mark`
  mark: { x: 0, y: 0, w: 0, h: 0 },          // where the monogram stands
  photo: { x0: 0, y0: 0, x1: 0, y1: 0 },     // the real bar in the photo: left end → right end
  grips: [0, 0, 0, 0] as [number, number, number, number],   // x ranges his two fists cover
  hang: { y: 0, x: [0, 0, 0], end: [0, 0, 0] },
  flexY: 0,                                  // centre line of the flex stage
  fall: 0,                                   // 0 = straight · ~0.35 = bent · 1 = broken and gone
  nodes: { x: [0, 0, 0, 0, 0], y: [0, 0, 0, 0, 0], lit: 0 },   // journey nodes · lit = y above which the thread is lit
  marginX: 0,
  slots: [{ x: 0, y: 0, s: 0 }, { x: 0, y: 0, s: 0 }, { x: 0, y: 0, s: 0 }],   // centre + height of each package's window
  spin: [0, 0, 0],                           // extra turn per object (hover, scroll), radians
  lift: { y: 0, x0: 0, x1: 0 },
};
