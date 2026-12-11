/**
 * Shared state between the DOM scenes (which own scroll) and the WebGL stage (which only draws).
 * Scenes write, acts read every frame. No three.js import here, so scenes stay light.
 * One plain exported object per act, every field commented with its range and its writer.
 */
import type { LoopFrame } from '../loops';

/**
 * The walk through the gym: every stop and via point, in order (cameras: acts/gym/path.ts).
 *   out door hall            street → under the shutter → the hall and the poster
 *   base hybrid athlete      the three training zones      rack rings   the bar that drops · the rings that swing
 *   mouth l0…l4 exit         locker corridor               get          dumbbell rack
 *   pkA pkB pkC pass         the three platforms           results about turn   the framed brick wall
 *   faq honest               bench area                    final        the pull-up rig
 */
export const WALK = [
  'out', 'door', 'hall', 'base', 'hybrid', 'athlete', 'rack', 'rings', 'mouth', 'l0', 'l1', 'l2', 'l3', 'l4', 'exit',
  'get', 'pkA', 'pkB', 'pkC', 'pass', 'results', 'about', 'turn', 'faq', 'honest', 'final',
] as const;
export type Stop = (typeof WALK)[number];
export const at = Object.fromEntries(WALK.map((s, i) => [s, i])) as Record<Stop, number>;

export const STROKES = 5;
export const POINTS = 40;                    // per neon stroke

/** The gym — read every frame by acts/gym. */
export const gym = {
  dir: 1 as 1 | -1,                          // 1 = LTR · -1 = RTL: the gym is built mirrored          (scenes/gym.ts)
  still: false,                              // reduced motion: no idle time, the camera cuts and cross-fades
  k: 0,                                      // 0…WALK.length − 1: where on the walk the camera is       (scenes/gym.ts)
  mark: new Float32Array(STROKES * POINTS * 2),   // the logo's 5 strokes, x y in 0…1 of its box         (scenes/gym.ts)
  open: 0,                                   // 0…1 the shutter is up                                   (scenes/hero.ts)
  rows: 0,                                   // 0…1 ceiling rows on, front to back, then the poster      (scenes/hero.ts)
  drop: 0,                                   // 0 | 1 the loaded bar has fallen                         (scenes/flex.ts)
  doors: 0,                                  // 0…5 lockers open                                        (scenes/journey.ts)
  pairs: 0,                                  // 0…5 dumbbell pairs lit                                  (scenes/get.ts)
  spot: -1,                                  // −1 all · 0…2 the platform with the spotlight            (scenes/packages.ts)
  load: 0,                                   // 0 | 1 the long period: more plates                      (scenes/packages.ts)
  lift: 0,                                   // 0…1 the last bar rises                                  (scenes/final.ts)
  screens: [] as LoopFrame[],                // the footage on the TVs: run, belt, hands, ropes           (scenes/gym.ts)
  mx: 0, my: 0,                              // −1…1 the mouse (desktop)                                (scenes/gym.ts)
};
