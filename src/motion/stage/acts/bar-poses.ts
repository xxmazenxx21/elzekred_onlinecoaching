/**
 * The poses of the bar: where each point of the 5 strands is. Pure math, CSS px, origin = top left of the screen, y down,
 * z toward the viewer. A pose fills `out` for strand s (0…4) at u (0…1 along the strand).
 */
import { bar, POINTS, STRANDS, type Pose } from '../bridge';

/** x y z · r = half thickness · w = half width (flat bands) · twist of the flat side · lit 0…1 · mat −1 satin, 0 light, 1 steel */
export type Point = { x: number; y: number; z: number; r: number; w: number; twist: number; lit: number; mat: number };
export type Frame = { W: number; H: number; time: number };
type PoseFn = (s: number, u: number, f: Frame, out: Point) => void;

const TAU = Math.PI * 2;
export const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
export const smooth = (n: number) => { const t = clamp01(n); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** thin enough to be a line of light, thick enough to survive a low render ratio */
const thin = (f: Frame) => (f.W < 700 ? 1.5 : 2.1);

const line = (o: Point, r: number, lit = 1) => { o.z = 0; o.r = r; o.w = r; o.twist = 0; o.lit = lit; o.mat = 0; };

// ---------- the barbell: five rigid pieces that bend, break and drop ----------
const DROP = [0.3, 0.16, 0, 0.1, 0.24], TURN = [-1.1, 0.7, -0.35, 0.9, 1.5], DRIFT = [-0.05, -0.03, 0.02, 0.05, 0.08];
export const barbell = (f: Frame) => (f.W > 700
  ? { x0: f.W * 0.1, length: f.W * 0.8, r: Math.min(15, Math.max(8, f.W * 0.0085)), yaw: -0.42, plate: Math.min(f.W * 0.085, f.H * 0.15) }
  : { x0: f.W * -0.02, length: f.W * 1.04, r: 8, yaw: -0.5, plate: f.W * 0.15 });

/** a point of the barbell, `at` = 0…1 along it; also gives the angle there (for the plates) */
export function steelAt(s: number, at: number, f: Frame, o: { x: number; y: number; z: number; angle: number }) {
  const { x0, length, yaw } = barbell(f);
  const bend = smooth(bar.fall / 0.4);
  const load = smooth(bar.fall / 0.22) * (1 - smooth((bar.fall - 0.36) / 0.08));
  const sag = f.H * 0.13 * bend * bend;
  const mid = (s + 0.5) / STRANDS;
  const curve = (a: number) => sag * (1 - Math.abs(2 * a - 1) ** 1.3);
  const yM = curve(mid), slope = (curve(mid + 0.1) - curve(mid - 0.1)) / (0.2 * length);
  const k = clamp01((bar.fall - 0.36 - DROP[s] * 0.5) / 0.46);
  const angle = Math.atan(slope) + TURN[s] * k;
  const along = (at - mid) * length;
  const shake = load * 2.2 * Math.sin(f.time * 47 + at * 9);
  o.x = x0 + mid * length + Math.cos(angle) * along + DRIFT[s] * f.W * k;
  o.y = bar.flexY + yM + Math.sin(angle) * along + shake + f.H * 1.25 * k * k;
  o.z = (o.x - f.W / 2) * yaw;
  o.angle = angle;
}
const tmp = { x: 0, y: 0, z: 0, angle: 0 };

// ---------- package objects: shared with the act, so light and metal stay together ----------
/** turns back and forth, so a dumbbell never hides behind its own plates */
export const objectTurn = (i: number, f: Frame) => [0.4, -0.3][i] + 0.55 * Math.sin(f.time * [0.42, 0.34][i] + bar.spin[i] * 0.9);
export const OBJECT_TILT = [-0.3, -0.12, 0];
/** object space (unit = slot height) → screen px: turn about Y, then tilt about Z */
function place(i: number, x: number, y: number, z: number, f: Frame, o: Point) {
  const a = objectTurn(i, f), c = Math.cos(a), n = Math.sin(a);
  const x1 = x * c + z * n, z1 = -x * n + z * c;
  const b = OBJECT_TILT[i], cb = Math.cos(b), sb = Math.sin(b);
  const slot = bar.slots[i];
  o.x = slot.x + (x1 * cb - y * sb) * slot.s;
  o.y = slot.y + (x1 * sb + y * cb) * slot.s;
  o.z = z1 * slot.s;
}
export const MEDAL = { y: 0.17, r: 0.24 };   // centre below the slot's middle, radius (unit = slot height)

export const poses: Record<Pose, PoseFn> = {
  mark(s, u, f, o) {
    const i = Math.min(POINTS - 1, Math.round(u * (POINTS - 1))), k = (s * POINTS + i) * 2;
    const { x, y, w, h } = bar.mark;
    line(o, thin(f) * 1.1);
    o.x = x + bar.markPoints[k] * w;
    o.y = y + bar.markPoints[k + 1] * h + Math.sin(f.time * 0.9) * 3;
    o.z = Math.sin(u * 5 + s * 1.7 + f.time) * w * 0.05;
    o.lit = 0.86 + 0.14 * Math.sin(f.time * 2.2 + s * 2 + u * 4);
  },

  bar(s, u, f, o) {
    const at = (s + u) / STRANDS;
    const { x0, x1, y0, y1 } = bar.photo;
    line(o, thin(f));
    o.x = mix(-0.06, 1.06, at) * f.W;
    o.y = mix(y0, y1, (o.x - x0) / (x1 - x0 || 1));
  },

  hang(s, u, f, o) {
    const { y, x, end } = bar.hang;
    line(o, thin(f));
    if (s > 2) { o.x = mix(-0.06, 1.06, (s - 3 + u) / 2) * f.W; o.y = y; return; }
    o.x = x[s] + Math.sin(f.time * 0.8 + s) * 3 * Math.sin(u * Math.PI);
    o.y = mix(y, end[s], u);
  },

  steel(s, u, f, o) {
    steelAt(s, (s + u) / STRANDS, f, tmp);
    o.x = tmp.x; o.y = tmp.y; o.z = tmp.z;
    o.r = o.w = barbell(f).r; o.twist = 0; o.lit = 0.2; o.mat = 1;
  },

  ribbon(s, u, f, o) {
    const t = f.time, wide = f.W > 700;
    const amp = f.H * (wide ? 0.13 : 0.085), gap = wide ? Math.min(34, f.W * 0.022) : 13;
    const wave = (v: number) => Math.sin(v * 5.6 - t * 0.75) * (0.75 + 0.25 * Math.sin(t * 0.31)) + 0.35 * Math.sin(v * 10.5 + t * 0.5);
    const x = mix(-0.14, 1.14, u) * f.W;
    const slope = ((wave(u + 0.01) - wave(u - 0.01)) * amp) / (0.02 * 1.28 * f.W);
    const n = 1 / Math.hypot(1, slope);
    const twist = 0.75 * Math.sin(u * 4.4 + t * 0.55) + 0.5;
    const off = (s - 2) * gap, c = Math.cos(twist) * off;
    o.x = (bar.dir > 0 ? x : f.W - x) + -slope * n * c * bar.dir;
    o.y = bar.flexY + wave(u) * amp + n * c;
    o.z = Math.cos(u * 4.8 - t * 0.6) * f.W * 0.11 + Math.sin(twist) * off * bar.dir;
    o.r = 1.6; o.w = gap * 0.43; o.twist = twist * bar.dir; o.mat = -1;
    o.lit = s === 2 ? 1 : s % 2 ? 0.72 : 0.5;
  },

  thread(s, u, f, o) {
    const { x, y, lit } = bar.nodes;
    const first = y[0] - f.H * 0.55, last = y[4] + f.H * 0.6;
    o.y = mix(first, last, u);
    let k = 0;
    while (k < 3 && o.y > y[k + 1]) k++;
    const at = mix(x[k], x[k + 1], smooth((o.y - y[k]) / (y[k + 1] - y[k] || 1)));
    const py = o.y;
    line(o, thin(f) * 0.62);
    o.y = py;
    o.x = at + Math.sin(u * 46 + s * 1.257 + f.time * 1.1) * (f.W < 700 ? 2.4 : 5);
    o.z = Math.cos(u * 46 + s * 1.257 + f.time * 1.1) * 5;
    o.lit = mix(0.2, 1, smooth((lit - o.y) / 60 + 0.5));
  },

  margin(s, u, f, o) {
    line(o, thin(f) * 0.6, s < 2 ? 0.34 : 0);              // quiet: two strands, half lit
    o.x = bar.marginX + Math.sin(u * 7 + s * 1.257 + f.time * 0.5) * 4;
    o.y = mix(-0.06, 1.06, u) * f.H;
  },

  objects(s, u, f, o) {
    line(o, thin(f) * 0.8);
    if (s === 0) {                                             // Base: the light is wound around the grip
      const a = u * TAU * 8;
      place(0, mix(-0.17, 0.17, u), Math.cos(a) * 0.044, Math.sin(a) * 0.044, f, o);
      return;
    }
    if (s < 3) {                                               // Hybrid: a two-lane running track around the dumbbell, light running laps
      const lane = s === 1 ? 0 : 0.055, a = u * TAU;
      const px = Math.sign(Math.cos(a)) * Math.min(1, Math.abs(Math.cos(a)) * 1.25) * 0.26 + Math.cos(a) * (0.26 + lane);
      const pz = Math.sin(a) * (0.27 + lane);
      const tilt = 0.72, i = 1;
      const spin = f.time * 0.12 + bar.spin[i] * 0.25;
      const c = Math.cos(spin), n = Math.sin(spin);
      const X = px * c + pz * n, Z = -px * n + pz * c;
      const slot = bar.slots[i];
      const r = o.r;
      o.x = slot.x + X * slot.s;
      o.y = slot.y + (Z * Math.sin(tilt) + X * 0.16) * slot.s;
      o.z = Z * Math.cos(tilt) * slot.s;
      o.r = o.w = r * 1.15;
      const lap = (u - f.time * (s === 1 ? 0.22 : 0.17) - s * 0.4) % 1;
      o.lit = 0.4 + 0.6 * Math.pow(lap < 0 ? lap + 1 : lap, 5);
      return;
    }
    const side = s === 3 ? -1 : 1, slot = bar.slots[2];         // Athlete: the medal's ribbon, two flat bands
    const sway = Math.sin(f.time * 0.9 + u * 2) * 0.008;
    o.x = slot.x + (side * mix(0.012, 0.21, u) + sway) * slot.s;
    o.y = slot.y + mix(MEDAL.y - MEDAL.r - 0.015, -0.52, u) * slot.s;
    o.z = side * 0.02 * slot.s;
    o.r = 1.4; o.w = 0.042 * slot.s; o.twist = side * 0.25; o.mat = -1; o.lit = s === 3 ? 0.95 : 0.7;
  },

  lift(s, u, f, o) {
    line(o, thin(f) * 1.25);
    o.x = mix(bar.lift.x0, bar.lift.x1, (s + u) / STRANDS);
    o.y = bar.lift.y;
  },
};
