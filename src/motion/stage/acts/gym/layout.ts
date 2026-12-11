/**
 * The gym itself: rooms, equipment, lamps. Metres, LTR (Kit mirrors x for RTL), y = 0 is the floor, inward is −z.
 * Plan and storyboard: docs/gym-walkthrough-treatment.md. The camera that walks through it: path.ts.
 */
import { Kit, type Actor, type Look } from './kit';
import { G, type Lamp, type Rgb } from './lights';

type V3 = [number, number, number];

// ---------- materials (linear colour) ----------
const COLD: Rgb = [0.86, 0.94, 1];
const WARM: Rgb = [1, 0.93, 0.82];
const STEEL: Look = { c: [0.03, 0.03, 0.032], r: 0.38, m: 0.5 };
const CHROME: Look = { c: [0.56, 0.57, 0.6], r: 0.24, m: 1 };
const RUBBER: Look = { c: [0.022, 0.022, 0.023], r: 0.72 };
const GRAPHITE: Look = { c: [0.06, 0.06, 0.062], r: 0.6 };
const LEATHER: Look = { c: [0.03, 0.028, 0.027], r: 0.42 };
const BONE: Look = { c: [0.5, 0.47, 0.42], r: 0.6 };
const WOOD: Look = { c: [0.34, 0.19, 0.085], r: 0.5 };
const TURF: Look = { c: [0.026, 0.036, 0.029], r: 0.95 };
const MAT: Look = { c: [0.3, 0.285, 0.255], r: 0.8 };
const FLOOR: Look = { c: [0.055, 0.055, 0.058], r: 0.27 };
const BRICK: Look = { c: [0.36, 0.35, 0.33], r: 0.75 };
const CONCRETE: Look = { c: [0.12, 0.12, 0.122], r: 0.8 };
const DARK: Look = { c: [0.014, 0.014, 0.015], r: 0.9 };
const MIRROR: Look = { c: [0.8, 0.82, 0.84], r: 0.06, m: 1 };

/** a picture on a wall: `url` = a file of public/media/img (no extension) · `loop` = an index into the loops of scenes/gym.ts */
export interface Picture { zone: string; url?: string; loop?: number; at: V3; w: number; h: number; ry: number; g: number; gain: number; reflect?: boolean }
export interface Cone { g: number; at: V3; r: number; h: number; c: Rgb }

/** volt = the accent token, linear */
export function buildGym(kit: Kit, VOLT: Rgb) {
  const paint = (k: number): Look => ({ c: VOLT.map((v) => v * k), r: 0.55 });      // volt paint: dimmer than volt light
  const PAINT = paint(0.75);
  const glow = (g: number, c: Rgb = VOLT, e = 2): Look => ({ c, g, e, r: 0.5 });
  const lamps: Lamp[] = [], strips: Lamp[] = [], cones: Cone[] = [], pictures: Picture[] = [];
  const lamp = (g: number, x: number, z: number, r: number, gain: number, c: Rgb = COLD, rz = r) => lamps.push({ g, x, z, sx: r, sz: rz, c, gain: gain * 2.1 });
  /** a fluorescent tube under the ceiling: the thing you see, the light it throws, and its reflection */
  const tube = (g: number, x: number, y: number, z: number, length: number, alongX: boolean, reach = 5, gain = 0.5) => {
    kit.box(STEEL, [x, y + 0.05, z], alongX ? [length + 0.1, 0.05, 0.16] : [0.16, 0.05, length + 0.1]);
    kit.box(glow(g, COLD, 3), [x, y, z], alongX ? [length, 0.05, 0.1] : [0.1, 0.05, length]);
    strips.push({ g, x, z, sx: alongX ? length / 2 : 0.14, sz: alongX ? 0.14 : length / 2, c: COLD, gain: 1.6 });
    lamp(g, x, z, alongX ? reach + length * 0.3 : reach, gain, COLD, alongX ? reach : reach + length * 0.3);
  };
  const spot = (g: number, x: number, y: number, z: number, r: number, gain: number, c: Rgb = WARM) => {
    kit.put('cyl', STEEL, [x, y + 0.14, z], [0.26, 0.3, 0.26]);
    kit.put('cyl', glow(g, c, 3), [x, y - 0.01, z], [0.22, 0.02, 0.22]);
    strips.push({ g, x, z, sx: 0.2, sz: 0.2, c, gain: 2.5 });
    lamp(g, x, z, r * 1.5, gain, c);
    cones.push({ g, at: [x, y, z], r, h: y, c });
  };
  const picture = (p: Omit<Picture, 'zone'>) => pictures.push({ ...p, zone: kit.zone });

  // ---------- equipment ----------
  /** loaded bar along x: an Olympic bar is 2.2 m */
  const bar = (at: V3, plates: number, r = 0.225, ry = 0) => {
    const along = (d: number): V3 => [at[0] + Math.cos(ry) * d, at[1], at[2] - Math.sin(ry) * d];
    kit.rod(CHROME, along(-1.1), along(1.1), 0.03);
    for (const s of [-1, 1]) {
      kit.rod(CHROME, along(s * 0.66), along(s * 1.1), 0.05);
      for (let i = 0; i < plates; i++) kit.put('plate', i ? RUBBER : { ...RUBBER, g: G.on, e: 0.35 }, along(s * (0.73 + i * 0.085)), [0.08, r, r], [0, ry, 0]);
      kit.rod(STEEL, along(s * (0.7 + plates * 0.085)), along(s * (0.75 + plates * 0.085)), 0.085);
    }
  };
  /** power rack, centre on the floor, open along z */
  const rack = (x: number, z: number, ry = 0, h = 2.5) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    const p = (dx: number, y: number, dz: number): V3 => [x + dx * c + dz * s, y, z - dx * s + dz * c];
    for (const dx of [-0.6, 0.6]) {
      for (const dz of [-0.6, 0.6]) {
        kit.box(STEEL, p(dx, h / 2, dz), [0.075, h, 0.075], [0, ry, 0]);
        kit.box(PAINT, p(dx, 0.012, dz), [0.14, 0.025, 0.14], [0, ry, 0]);
      }
      for (const y of [0.1, h - 0.1]) kit.box(STEEL, p(dx, y, 0), [0.07, 0.07, 1.2], [0, ry, 0]);
      kit.box(STEEL, p(dx, 0.75, 0.05), [0.05, 0.06, 1.15], [0, ry, 0]);
    }
    for (const dz of [-0.6, 0.6]) kit.box(STEEL, p(0, h - 0.04, dz), [1.2, 0.07, 0.07], [0, ry, 0]);
    kit.rod(CHROME, p(-0.6, h - 0.16, 0.6), p(0.6, h - 0.16, 0.6), 0.035);
    kit.shadow(x, z, 1.1, 1.1, 0.55);
  };
  const bench = (x: number, z: number, ry = 0) => {
    const c = Math.cos(ry), s = Math.sin(ry), p = (dx: number, y: number, dz: number): V3 => [x + dx * c + dz * s, y, z - dx * s + dz * c];
    kit.box(LEATHER, p(0, 0.44, 0), [0.3, 0.09, 1.25], [0, ry, 0]);
    kit.box(STEEL, p(0, 0.35, 0), [0.08, 0.07, 1.1], [0, ry, 0]);
    for (const d of [-0.5, 0.5]) { kit.box(STEEL, p(0, 0.18, d), [0.07, 0.34, 0.07], [0, ry, 0]); kit.box(STEEL, p(0, 0.03, d), [0.5, 0.06, 0.07], [0, ry, 0]); }
    kit.shadow(x, z, 0.5, 0.9, 0.8);
  };
  const kettles = (x: number, z: number, n: number, dx: number, dz: number) => {
    for (let i = 0; i < n; i++) {
      kit.put('kettle', i % 3 === 1 ? GRAPHITE : RUBBER, [x + dx * i, 0, z + dz * i], 0.85 + i * 0.05, [0, i * 0.7, 0]);
      kit.shadow(x + dx * i, z + dz * i, 0.2, 0.2);
    }
  };
  const sled = (x: number, z: number, y = 0, plates = 3) => {
    for (const d of [-0.3, 0.3]) { kit.box(STEEL, [x + d, y + 0.05, z], [0.09, 0.1, 1.15]); kit.rod(CHROME, [x + d, y + 0.1, z - 0.42], [x + d, y + 1.0, z - 0.42], 0.05); }
    for (const d of [-0.25, 0.2]) kit.box(STEEL, [x, y + 0.11, z + d], [0.62, 0.05, 0.09]);
    kit.rod(CHROME, [x, y + 0.1, z], [x, y + 0.62, z], 0.05);
    for (let i = 0; i < plates; i++) kit.put('plate', i === plates - 1 ? { ...RUBBER, g: G.on, e: 0.35 } : RUBBER, [x, y + 0.18 + i * 0.075, z], [0.07, 0.225, 0.225], [0, 0, Math.PI / 2]);
    kit.shadow(x, z, 0.7, 0.9, 0.8, y + 0.006);
  };
  const tatami = (x: number, z: number, n: number, y = 0) => {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const edge = i === 0 || j === 0 || i === n - 1 || j === n - 1;
      kit.box(edge && n > 2 ? GRAPHITE : MAT, [x + (i - (n - 1) / 2) * 1.0, y + 0.02, z + (j - (n - 1) / 2) * 1.0], [0.99, 0.05, 0.99]);
    }
    for (const e of [-1, 1]) { kit.box(PAINT, [x + e * (n / 2 + 0.03), y + 0.02, z], [0.06, 0.055, n + 0.12]); kit.box(PAINT, [x, y + 0.02, z + e * (n / 2 + 0.03)], [n + 0.12, 0.055, 0.06]); }
  };
  /** a wall from a to b (axis-aligned): white-painted brick below, black above */
  const wall = (x0: number, z0: number, x1: number, z1: number, h: number, brick = 3.1) => {
    const w = Math.abs(x1 - x0) || 0.24, d = Math.abs(z1 - z0) || 0.24, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    if (brick) {
      kit.box(BRICK, [x, brick / 2, z], [w, brick, d], undefined, 'brick');
      kit.box({ ...GRAPHITE, c: [0.02, 0.02, 0.021] }, [x, 0.09, z], [w + 0.03, 0.18, d + 0.03]);
    }
    if (h > brick) kit.box({ ...CONCRETE, c: [0.028, 0.028, 0.03] }, [x, (h + brick) / 2, z], [w, h - brick, d], undefined, 'concrete');
  };
  const floor = (x0: number, z0: number, x1: number, z1: number) => kit.box(FLOOR, [(x0 + x1) / 2, -0.05, (z0 + z1) / 2], [Math.abs(x1 - x0), 0.1, Math.abs(z1 - z0)], undefined, 'floor');
  const ceiling = (x0: number, z0: number, x1: number, z1: number, h: number, step = 4) => {
    const w = x1 - x0, x = (x0 + x1) / 2, d = z0 - z1;
    kit.box(DARK, [x, h + 0.1, (z0 + z1) / 2], [w, 0.2, d]);
    for (let z = z0 - step / 2; z > z1; z -= step) kit.box(STEEL, [x, h - 0.18, z], [w, 0.34, 0.16]);
    for (const f of [0.25, 0.75]) kit.box(STEEL, [x0 + w * f, h - 0.4, (z0 + z1) / 2], [0.1, 0.14, d]);
  };

  // ================= street =================
  kit.zone = 'street';
  kit.box({ ...FLOOR, r: 0.42 }, [0, -0.05, 10], [34, 0.1, 20], undefined, 'floor');
  for (const s of [-1, 1]) kit.box({ ...CONCRETE, c: [0.06, 0.06, 0.062] }, [s * 9, 4.5, 0.1], [12, 9, 0.5], undefined, 'concrete');
  kit.box({ ...CONCRETE, c: [0.06, 0.06, 0.062] }, [0, 6.4, 0.1], [6, 5.2, 0.5], undefined, 'concrete');
  for (const s of [-1, 1]) kit.box(STEEL, [s * 3.02, 1.9, 0.38], [0.16, 3.8, 0.12]);
  kit.box(STEEL, [0, 3.98, 0.44], [6.5, 0.46, 0.5]);
  kit.put('cyl', GRAPHITE, [5.2, 4.4, 0.5], [0.14, 9, 0.14]);
  kit.box(STEEL, [-5.4, 2.6, 0.4], [0.5, 0.7, 0.12]);
  kit.box(GRAPHITE, [0, 0.04, 1.2], [6.8, 0.1, 1.6]);
  kit.shadow(0, 0.5, 9, 0.9, 0.7);
  const shutter = kit.group(0, 0, -0.06, () => {
    for (let i = 0; i < 25; i++) kit.box({ c: [0.17, 0.172, 0.178], r: 0.34, m: 0.75 }, [0, 0.16 + i * 0.152, (i % 2) * 0.012], [6.02, 0.146, 0.045]);
    kit.box(STEEL, [0, 0.05, 0], [6.02, 0.1, 0.09]);
    kit.box(glow(G.on, VOLT, 0.7), [0, 0.055, 0.05], [5.6, 0.02, 0.01]);
  });
  lamp(G.street, 0, 7, 11, 0.16);
  lamp(G.sign, 0, 1.6, 6.5, 1.2, VOLT, 4.5);
  lamp(G.row1, 0, 2.2, 4.4, 0.9, COLD, 5.5);       // light pouring out under the shutter
  strips.push({ g: G.sign, x: 0, z: 0.4, sx: 1.3, sz: 0.4, c: VOLT, gain: 0.5 });

  // ================= hall =================
  kit.zone = 'hall';
  floor(-8, 0.4, 8, -24.2);
  ceiling(-8, 0, 8, -24.2, 6);
  wall(-8, 0, -8, -20, 6);
  wall(8, 0, 8, -24.2, 6);
  wall(-8, -24.2, 8, -24.2, 6);
  kit.box({ ...CONCRETE, c: [0.028, 0.028, 0.03] }, [-8, 4.6, -22.1], [0.24, 2.8, 4.2], undefined, 'concrete');
  kit.box(PAINT, [-7.86, 3.14, -21.8], [0.04, 0.06, 3.6]);
  kit.put('cyl', { c: [0.16, 0.16, 0.165], r: 0.42, m: 0.8 }, [5.9, 5.05, -12], [0.62, 24, 0.62], [Math.PI / 2, 0, 0]);
  kit.put('cyl', { c: [0.16, 0.16, 0.165], r: 0.42, m: 0.8 }, [-6.4, 5.2, -12], [0.4, 24, 0.4], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 6; i++) for (const x of [-3.4, 3.4]) tube(G.row1 + i, x, 4.9, -2 - i * 4, 3.6, true, 4.8, 0.6);
  // the poster
  kit.box(STEEL, [0, 3.2, -23.98], [6.9, 5.3, 0.14]);
  for (const s of [-1, 1]) { kit.box(glow(G.poster, COLD, 1.6), [s * 3.36, 3.2, -23.9], [0.05, 5.1, 0.03]); kit.box(glow(G.poster, COLD, 1.6), [0, 3.2 + s * 2.55, -23.9], [6.76, 0.05, 0.03]); }
  picture({ at: [0, 3.2, -23.88], w: 6.4, h: 4.86, ry: 0, g: G.poster, gain: 1.5, url: 'gym-poster', reflect: true });
  lamp(G.poster, 0, -22, 5.5, 0.6, WARM, 4);

  // base: lifting platform
  kit.box(GRAPHITE, [4.9, 0.03, -7.4], [4.2, 0.06, 3.0]);
  kit.box(WOOD, [4.9, 0.045, -7.4], [1.5, 0.06, 2.96]);
  for (const z of [-5.88, -8.92]) kit.box(PAINT, [4.9, 0.04, z], [4.24, 0.07, 0.05]);
  rack(6.5, -7.4, Math.PI / 2);
  bar([6.0, 1.25, -7.4], 2, 0.225, Math.PI / 2);
  bar([4.1, 0.285, -7.4], 3, 0.225, Math.PI / 2);
  kit.shadow(4.1, -7.4, 0.5, 1.4, 0.8, 0.085);
  for (let i = 0; i < 4; i++) kit.put('plate', RUBBER, [7.6, 0.24, -5.0 - i * 0.12], [0.08, 0.225, 0.225], [0, Math.PI / 2, 0.1]);
  spot(G.base, 4.6, 5.2, -7.4, 2.2, 1.5);
  // hybrid: turf lane, sled, rower, kettlebells
  kit.box(TURF, [5.3, 0.012, -12.2], [4.0, 0.03, 5.6]);
  for (const x of [3.5, 7.1]) kit.box(BONE, [x, 0.02, -12.2], [0.06, 0.03, 5.6]);
  for (let i = 0; i < 4; i++) kit.box(BONE, [5.3, 0.02, -10.2 - i * 1.3], [0.5, 0.03, 0.05]);
  sled(4.5, -12.0, 0.02);
  kettles(4.0, -14.2, 5, 0.42, 0);
  { // rower
    const x = 6.5, z = -12.4;
    kit.rod(CHROME, [x, 0.32, z + 1.1], [x, 0.36, z - 0.7], 0.07);
    for (const d of [1.1, -0.6]) kit.box(STEEL, [x, 0.17, z + d], [0.5, 0.06, 0.06]);
    kit.put('cyl', GRAPHITE, [x, 0.42, z - 0.95], [0.62, 0.16, 0.62], [0, 0, Math.PI / 2]);
    kit.put('cyl', { ...PAINT, g: G.on, e: 0.1 }, [x, 0.42, z - 0.95], [0.3, 0.18, 0.3], [0, 0, Math.PI / 2]);
    kit.box(LEATHER, [x, 0.44, z + 0.5], [0.28, 0.07, 0.24]);
    kit.rod(CHROME, [x - 0.24, 0.62, z - 0.62], [x + 0.24, 0.62, z - 0.62], 0.03);
    kit.rod(STEEL, [x, 0.4, z - 0.75], [x, 1.0, z - 0.95], 0.05);
    kit.box(GRAPHITE, [x, 1.05, z - 0.94], [0.22, 0.16, 0.04], [-0.3, 0, 0]);
    kit.shadow(x, z, 0.5, 1.3, 0.8, 0.032);
  }
  spot(G.hybrid, 4.9, 5.2, -12.0, 2.4, 1.6);
  // athlete: tatami, agility ladder, heavy bag
  tatami(5.4, -17.4, 4);
  for (const x of [2.35, 2.8]) kit.box(PAINT, [x, 0.012, -16.6], [0.035, 0.02, 4.0]);
  for (let i = 0; i < 9; i++) kit.box({ ...PAINT, g: G.athlete, e: 0.3 }, [2.575, 0.016, -14.7 - i * 0.475], [0.45, 0.02, 0.05]);
  kit.put('cyl', LEATHER, [6.6, 1.45, -16.0], [0.38, 1.25, 0.38]);
  for (const y of [1.0, 1.9]) kit.put('cyl', PAINT, [6.6, y, -16.0], [0.385, 0.04, 0.385]);
  kit.rod(STEEL, [6.6, 2.08, -16.0], [6.6, 5.6, -16.0], 0.025);
  kit.shadow(6.6, -16.0, 0.5, 0.5, 0.6, 0.05);
  spot(G.athlete, 4.9, 5.2, -17.2, 2.5, 1.7);
  // screens on the end wall
  for (const [z, loop] of [[-12.2, 0], [-18.6, 1]] as const) {
    kit.box(STEEL, [7.82, 2.5, z], [0.1, 1.62, 2.8]);
    picture({ loop, at: [7.76, 2.5, z], w: 2.7, h: 1.52, ry: -Math.PI / 2, g: G.tv, gain: 1.1 });
    lamp(G.tv, 6.4, z, 2.4, 0.18);
  }
  // the start side, seen from the corner of the eye
  for (let i = 0; i < 3; i++) { rack(-6.3, -4.2 - i * 3.6, Math.PI / 2); bench(-4.6, -4.2 - i * 3.6, Math.PI / 2); bar([-5.7, 1.25, -4.2 - i * 3.6], 1 + (i % 2), 0.225, Math.PI / 2); }
  kettles(-7.4, -2.2, 3, 0.4, 0);
  for (let i = 0; i < 4; i++) kit.put('ball', i % 2 ? RUBBER : LEATHER, [-7.3, 0.18 + (i > 1 ? 0.33 : 0), -14.6 - (i % 2) * 0.4], 0.35);

  // the rack in front of the poster, and the bar that falls
  rack(0, -20.6);
  for (const s of [-1, 1]) kit.box(STEEL, [s * 0.6, 1.36, -19.93], [0.07, 0.12, 0.2]);
  kit.box(GRAPHITE, [0, 0.02, -19.9], [3.4, 0.04, 3.4]);
  for (const s of [-1, 1]) kit.box(PAINT, [s * 1.7, 0.025, -19.9], [0.05, 0.05, 3.4]);
  spot(G.rack, 0, 5.4, -19.6, 1.9, 1.5);
  const barbell = kit.group(0, 1.44, -19.85, () => bar([0, 0, 0], 3, 0.225));
  kit.shadow(0, -19.85, 1.5, 0.5, 0.6, 0.05);

  // rings rig on the start side
  for (const x of [-7.5, -4.6]) {
    for (const z of [-16.6, -18.4]) kit.box(STEEL, [x, 1.7, z], [0.09, 3.4, 0.09]);
    kit.box(STEEL, [x, 3.36, -17.5], [0.09, 0.09, 1.8]);
  }
  for (const z of [-16.6, -18.4]) kit.box(STEEL, [-6.05, 3.36, z], [2.9, 0.09, 0.09]);
  kit.box(STEEL, [-6.05, 3.36, -17.5], [2.9, 0.08, 0.08]);
  spot(G.rings, -6.0, 5.2, -17.2, 2.0, 2.0);
  const rings = [-0.27, 0.27].map((dx) => kit.group(-6.05 + dx, 3.32, -17.5, () => {
    kit.box({ ...LEATHER, c: [0.05, 0.05, 0.052] }, [0, -0.62, 0], [0.045, 1.24, 0.008]);
    kit.box(PAINT, [0, -0.34, 0.006], [0.046, 0.06, 0.012]);
    kit.put('ring', WOOD, [0, -1.36, 0], 1);
  }));
  bench(-6.6, -19.0, 0.4);

  // ================= locker corridor =================
  kit.zone = 'lockers';
  floor(-8, -19.9, -22.4, -23.7);
  kit.box(DARK, [-15.2, 3.3, -21.8], [14.4, 0.2, 3.8]);
  kit.box({ ...CONCRETE, c: [0.03, 0.03, 0.032] }, [-15.2, 1.6, -19.9], [14.4, 3.2, 0.2], undefined, 'concrete');
  kit.box(BRICK, [-15.2, 1.6, -23.75], [14.4, 3.2, 0.2], undefined, 'brick');
  for (let i = 0; i < 5; i++) tube(G.corridor, -9.6 - i * 2.8, 3.12, -21.3, 1.6, true, 2.8, 0.62);
  const lockerLook: Look = { c: [0.1, 0.1, 0.105], r: 0.42, m: 0.3 };
  const LX = (i: number) => -11 - 2.4 * i, W = 1.0, H = 1.95, FRONT = -23.05, BACK = -23.62;
  const doors: Actor[] = [], phones: Actor[] = [];
  let pulses: Actor[] = [];
  for (let i = 0; i < 5; i++) {
    const x = LX(i), zc = (FRONT + BACK) / 2, d = FRONT - BACK;
    kit.box(lockerLook, [x - W / 2, 0.1 + H / 2, zc], [0.03, H, d]);
    kit.box(lockerLook, [x + W / 2, 0.1 + H / 2, zc], [0.03, H, d]);
    kit.box(lockerLook, [x, 0.1 + H, zc], [W, 0.03, d]);
    kit.box(lockerLook, [x, 0.1, zc], [W, 0.03, d]);
    kit.box({ ...lockerLook, c: [0.14, 0.14, 0.145] }, [x, 0.1 + H / 2, BACK], [W, H, 0.02]);
    kit.box(lockerLook, [x, 1.1, zc], [W - 0.04, 0.025, d - 0.04]);
    kit.box(glow(G.l0 + i, VOLT, 2.4), [x, 0.1 + H - 0.03, FRONT - 0.05], [W - 0.1, 0.02, 0.03]);
    lamp(G.l0 + i, x, FRONT + 0.1, 1.3, 1.1, [1, 0.78, 0.4], 1.2);
    doors.push(kit.group(x - W / 2, 0.1, FRONT, () => {
      kit.box(lockerLook, [W / 2, H / 2, 0.015], [W - 0.02, H - 0.02, 0.025]);
      for (let s = 0; s < 4; s++) kit.box(DARK, [W / 2, H - 0.2 - s * 0.045, 0.03], [0.34, 0.012, 0.006]);
      kit.box(CHROME, [W - 0.1, H * 0.52, 0.04], [0.03, 0.16, 0.03]);
      kit.box(PAINT, [W / 2, H - 0.42, 0.03], [0.12, 0.05, 0.006]);
    }));
    // closed neighbours
    if (i < 4) for (let n = 0; n < 3; n++) {
      const nx = x - W / 2 - 0.02 - 0.235 - n * 0.465;
      kit.box(lockerLook, [nx, 0.1 + H / 2, zc + 0.01], [0.45, H, d + 0.02]);
      for (let s = 0; s < 3; s++) kit.box(DARK, [nx, 1.82 - s * 0.045, FRONT + 0.022], [0.2, 0.012, 0.006]);
      kit.box(CHROME, [nx + 0.15, 1.1, FRONT + 0.04], [0.022, 0.12, 0.03]);
    }
  }
  kit.box(STEEL, [-15.8, 0.05, (FRONT + BACK) / 2], [11.4, 0.1, 0.56]);
  kit.shadow(-15.8, FRONT + 0.1, 6.2, 0.5, 0.8);
  { // what is inside, on the shelf (y 1.12): phone · laptop · clipboard · phone that pulses · scale
    const z = -23.3, y = 1.12, screen = (i: number, c: Rgb = COLD, e = 1.3) => glow(G.l0 + i, c, e);
    const phone = (i: number, c: Rgb) => kit.group(LX(i), y + 0.2, z, () => {
      kit.box({ c: [0.01, 0.01, 0.011], r: 0.25 }, [0, 0, 0], [0.19, 0.38, 0.016]);
      kit.box(screen(i, c, 0.9), [0, 0, 0.009], [0.172, 0.355, 0.004]);
    });
    phones.push(phone(0, [0.1, 0.62, 0.22]));
    for (const [dx, dy, w] of [[-0.02, 0.06, 0.1], [0.02, -0.01, 0.1], [-0.015, -0.075, 0.11]] as V3[]) { kit.actor = phones[0]; kit.box(screen(0, [0.9, 1, 0.92], 1.2), [dx, dy, 0.012], [w, 0.04, 0.004]); }
    kit.actor = null;
    kit.box(GRAPHITE, [LX(1), y + 0.012, z + 0.05], [0.5, 0.02, 0.34]);
    kit.box(GRAPHITE, [LX(1), y + 0.18, z - 0.13], [0.5, 0.34, 0.016], [-0.2, 0, 0]);
    kit.box(screen(1, [0.35, 0.6, 1], 1.1), [LX(1), y + 0.18, z - 0.12], [0.46, 0.29, 0.008], [-0.2, 0, 0]);
    for (const dx of [-0.115, 0.115]) kit.box(screen(1, [0.9, 0.95, 1], 1.4), [LX(1) + dx, y + 0.19, z - 0.113], [0.19, 0.15, 0.006], [-0.2, 0, 0]);
    kit.box(WOOD, [LX(2), y + 0.27, z - 0.06], [0.38, 0.54, 0.016], [-0.16, 0, 0]);
    kit.box({ ...BONE, g: G.l2, e: 0.45 }, [LX(2), y + 0.255, z - 0.045], [0.33, 0.45, 0.006], [-0.16, 0, 0]);
    kit.box(CHROME, [LX(2), y + 0.53, z - 0.1], [0.14, 0.05, 0.03], [-0.16, 0, 0]);
    for (let r = 0; r < 5; r++) kit.box(r ? GRAPHITE : { ...PAINT, g: G.l2, e: 0.8 }, [LX(2) + (r % 2 ? -0.03 : 0), y + 0.41 - r * 0.072, z - 0.036 - r * -0.0115], [r % 2 ? 0.2 : 0.26, 0.018, 0.006], [-0.16, 0, 0]);
    phones.push(phone(3, [0.05, 0.05, 0.06]));
    kit.actor = phones[1];
    kit.box(screen(3, [1, 1, 1], 0.5), [0, 0.09, 0.012], [0.14, 0.07, 0.004]);
    kit.put('cyl', screen(3, VOLT, 2), [0.055, 0.135, 0.016], [0.04, 0.006, 0.04], [Math.PI / 2, 0, 0]);
    kit.actor = null;
    pulses = [0, 1, 2].map(() => kit.group(LX(3), y + 0.2, z - 0.02, () => kit.put('hoop', glow(G.l3, VOLT, 0.8), [0, 0, 0], 1)));
    kit.box(GRAPHITE, [LX(4), y + 0.05, z], [0.46, 0.06, 0.4], [0.3, 0, 0]);
    kit.box({ c: [0.2, 0.2, 0.21], r: 0.15, m: 0.2 }, [LX(4), y + 0.085, z], [0.43, 0.012, 0.37], [0.3, 0, 0]);
    kit.box(screen(4, COLD, 1.4), [LX(4), y + 0.13, z - 0.1], [0.18, 0.012, 0.06], [0.3, 0, 0]);
    for (let i = 0; i < 4; i++) kit.put('plate', { ...CHROME, c: [0.4, 0.4, 0.42] }, [LX(4) - 0.28 + i * 0.03, 0.2, z], [0.025, 0.09, 0.09]);
    for (let i = 0; i < 5; i++) {                                    // gym things on the bottom shelf
      if (i % 2) kit.put('dumbbell', RUBBER, [LX(i), 0.22, z + 0.05], 0.5, [0, 0.4, 0]);
      else kit.put('cyl', { c: [0.1, 0.1, 0.1], r: 0.3, m: 0.6 }, [LX(i) + 0.2, 0.26, z], [0.09, 0.28, 0.09]);
    }
  }

  // ================= room B: dumbbells, platforms =================
  kit.zone = 'room';
  floor(-34.8, -18.9, -22.2, -44);
  ceiling(-34.8, -18.9, -22.2, -44, 5, 3.6);
  wall(-34.8, -18.9, -34.8, -44, 5);
  wall(-22.2, -23.8, -22.2, -44, 5);
  wall(-34.8, -18.9, -22.2, -18.9, 5);
  kit.box({ ...CONCRETE, c: [0.028, 0.028, 0.03] }, [-22.2, 4.1, -21.4], [0.24, 1.8, 5], undefined, 'concrete');
  kit.put('cyl', { c: [0.16, 0.16, 0.165], r: 0.42, m: 0.8 }, [-24.2, 4.25, -31.5], [0.5, 25, 0.5], [Math.PI / 2, 0, 0]);
  tube(G.get, -31.6, 4.2, -23.3, 5, false, 4.6, 0.6);
  for (const x of [-31.5, -25.5]) for (const z of [-29.5, -41]) tube(G.hallB, x, 4.2, z, 3.4, true, 4.2, 0.3);
  // dumbbell rack along the wall
  for (const z of [-20.3, -23.4, -26.5]) { kit.box(STEEL, [-34.1, 0.75, z], [0.5, 1.5, 0.09]); kit.box(STEEL, [-33.85, 0.04, z], [0.9, 0.08, 0.09]); }
  kit.shadow(-34, -23.4, 0.9, 3.6, 0.7);
  for (const [tier, y] of [0.42, 0.86, 1.3].entries()) {
    const tx = -33.72 - tier * 0.2;
    for (const d of [-0.12, 0.12]) kit.box(STEEL, [tx + d, y - 0.12 + d * -0.25, -23.4], [0.05, 0.05, 6.2], [0, 0, 0.25]);
    for (let n = 0; n < 20; n++) {
      const z = -20.65 - n * 0.29, pair = tier === 1 && n % 4 < 2 ? Math.floor(n / 4) : -1;
      kit.put('dumbbell', pair >= 0 ? { ...RUBBER, g: G.p0 + pair, e: 0.9, c: VOLT.map((c) => c * 0.5 + 0.01) } : { ...RUBBER, e: 0 }, [tx, y, z], [0.36, 0.36 + tier * -0.02, 0.36], [0, 0, 0.25]);
    }
  }
  for (let i = 0; i < 5; i++) {
    const z = -20.8 - i * 1.16;
    kit.box(glow(G.p0 + i, VOLT, 2), [-33.7, 0.7, z], [0.04, 0.03, 0.56]);
    lamp(G.p0 + i, -33.2, z, 1.2, 0.5, VOLT, 0.9);
  }
  picture({ loop: 2, at: [-34.6, 3.0, -23.4], w: 2.9, h: 1.63, ry: Math.PI / 2, g: G.tv, gain: 1.1 });
  kit.box(STEEL, [-34.66, 3.0, -23.4], [0.1, 1.74, 3.0]);
  lamp(G.tv, -33.4, -23.4, 2.4, 0.18);

  // three platforms
  const PX = [-32.6, -28.5, -24.4], PZ = -36;
  const extra: Actor[] = [];
  PX.forEach((x, i) => {
    kit.put('cyl', { ...GRAPHITE, r: 0.5 }, [x, 0.11, PZ], [3.1, 0.22, 3.1]);
    kit.put('cyl', glow(G.s0 + i, VOLT, 1.5), [x, 0.17, PZ], [3.14, 0.03, 3.14]);
    kit.shadow(x, PZ, 2.1, 2.1, 0.8);
    spot(G.s0 + i, x, 4.3, PZ, 1.5, 2.8);
  });
  { // Base: bench press
    const x = PX[0], z = PZ, y = 0.22;
    kit.box(LEATHER, [x, y + 0.44, z + 0.3], [0.32, 0.09, 1.25]);
    kit.box(STEEL, [x, y + 0.2, z + 0.75], [0.08, 0.4, 0.08]); kit.box(STEEL, [x, y + 0.2, z - 0.1], [0.08, 0.4, 0.08]);
    for (const s of [-1, 1]) { kit.box(STEEL, [x + s * 0.5, y + 0.55, z - 0.2], [0.08, 1.1, 0.08]); kit.box(STEEL, [x + s * 0.5, y + 0.03, z], [0.08, 0.06, 1.0]); kit.box(STEEL, [x + s * 0.5, y + 1.1, z - 0.13], [0.08, 0.04, 0.16]); }
    bar([x, y + 1.16, z - 0.12], 2, 0.225);
    for (const s of [-1, 1]) extra.push(kit.group(x + s * 0.95, y + 1.16, z - 0.12, () => { for (let n = 0; n < 2; n++) kit.put('plate', { ...RUBBER, ...paint(0.6), g: G.s0, e: 0.15 }, [s * n * 0.085, 0, 0], [0.08, 0.225, 0.225]); }));
  }
  { // Hybrid: sled, kettlebell, rope
    const x = PX[1], z = PZ, y = 0.22;
    sled(x - 0.2, z - 0.1, y, 2);
    kit.put('kettle', { ...RUBBER, g: G.on, e: 0 }, [x + 0.75, y, z + 0.55], 1.25, [0, 0.5, 0]);
    for (let n = 0; n < 4; n++) kit.put('ring', BONE, [x - 0.85 + n * 0.02, y + 0.04 + n * 0.05, z + 0.75], [2.2, 2.2, 2.2], [Math.PI / 2, 0, n]);
    extra.push(kit.group(x - 0.2, y + 0.33, z - 0.1, () => { for (let n = 0; n < 2; n++) kit.put('plate', { ...RUBBER, ...paint(0.6), g: G.s1, e: 0.15 }, [0, n * 0.085, 0], [0.08, 0.225, 0.225], [0, 0, Math.PI / 2]); }));
  }
  { // Athlete: tatami, medal
    const x = PX[2], z = PZ, y = 0.22;
    tatami(x, z, 2, y);
    kit.rod(STEEL, [x, 2.55, z], [x, 4.6, z], 0.012);
    for (const s of [-1, 1]) kit.box({ c: VOLT, r: 0.7 }, [x + s * 0.11, 2.28, z], [0.09, 0.62, 0.012], [0, 0, s * -0.36]);
    extra.push(kit.group(x, 1.72, z, () => {
      kit.put('plate', { c: [1, 0.62, 0.08], r: 0.22, m: 1, g: G.s2, e: 0.5 }, [0, 0, 0], [0.07, 0.3, 0.3], [0, Math.PI / 2, 0]);
    }));
  }
  // partition wall of white brick: mirrors and frames
  kit.zone = 'wall';
  wall(-34.8, -44, -26.2, -44, 5, 5);
  kit.box(STEEL, [-26.16, 2.5, -44], [0.12, 5, 0.34]);
  for (const x of [-33.6]) {                                        // gym mirrors
    kit.box(STEEL, [x, 1.5, -43.86], [1.46, 2.5, 0.05]);
    kit.box(MIRROR, [x, 1.5, -43.83], [1.38, 2.42, 0.03]);
  }
  kit.box(CHROME, [-30.75, 1.62, -43.87], [0.86, 1.04, 0.05]);              // the coach's mirror
  kit.box(STEEL, [-30.75, 1.62, -43.85], [0.8, 0.98, 0.05]);
  picture({ at: [-30.75, 1.62, -43.81], w: 0.72, h: 0.9, ry: 0, g: G.wall, gain: 1.25, url: 'gym-mirror' });
  kit.box(STEEL, [-29.45, 1.95, -43.86], [1.3, 1.6, 0.06]);                // the print
  picture({ at: [-29.45, 1.95, -43.82], w: 1.2, h: 1.5, ry: 0, g: G.wall, gain: 1.25, url: 'gym-print-back' });
  kit.box(STEEL, [-31.85, 1.5, -43.86], [0.82, 0.58, 0.05]);
  picture({ at: [-31.85, 1.5, -43.82], w: 0.76, h: 0.52, ry: 0, g: G.wall, gain: 1, url: 'gym-print-chalk' });
  kit.box(STEEL, [-31.85, 2.2, -43.86], [0.82, 0.58, 0.05]);
  picture({ at: [-31.85, 2.2, -43.82], w: 0.76, h: 0.52, ry: 0, g: G.wall, gain: 0.8, url: 'gym-print-kettlebell' });
  tube(G.wall, -30.2, 3.5, -43.1, 6, true, 2.6, 1.0);
  lamp(G.wall, -30.2, -42.2, 4.5, 0.7, WARM, 2.6);
  bench(-31.6, -42.9, Math.PI / 2);

  // ================= room D: benches, the last bar =================
  kit.zone = 'end';
  floor(-34.8, -44, -22.2, -58);
  ceiling(-34.8, -44, -22.2, -58, 6, 3.6);
  wall(-34.8, -44, -34.8, -58, 6);
  wall(-22.2, -44, -22.2, -58, 6);
  wall(-34.8, -58, -22.2, -58, 6, 0);
  bench(-25.4, -50.2, 0.35);
  bench(-23.4, -51.8, -0.2);
  kit.put('dumbbell', RUBBER, [-24.4, 0.075, -49.2], 0.38, [0, 0.8, 0]);
  kit.put('dumbbell', RUBBER, [-24.1, 0.075, -49.7], 0.38, [0, 0.5, 0]);
  kit.put('kettle', RUBBER, [-26.5, 0, -50.8], 1);
  kit.box({ ...BONE, r: 0.9 }, [-25.5, 0.5, -50.0], [0.3, 0.025, 0.5], [0, 0.5, 0]);
  rack(-23.6, -55.6, 0);
  spot(G.bench, -24.8, 4.6, -50.4, 1.7, 1.4);
  for (const z of [-46.5, -50]) tube(G.hallB, -28.4, 4.9, z, 3.4, true, 4.6, 0.3);
  for (const s of [-1, 1]) {
    kit.box(STEEL, [-28.5 + s * 1.7, 2.2, -55], [0.12, 4.4, 0.12]);
    kit.box(STEEL, [-28.5 + s * 1.7, 0.04, -55], [0.14, 0.08, 1.8]);
    kit.box(STEEL, [-28.5 + s * 1.7, 0.75, -54.5], [0.08, 0.08, 1.6], [0.95, 0, 0]);
    kit.box(PAINT, [-28.5 + s * 1.7, 0.1, -55], [0.2, 0.05, 0.2]);
  }
  kit.box(STEEL, [-28.5, 4.36, -55], [3.5, 0.1, 0.1]);
  kit.shadow(-28.5, -55, 2.4, 1.2, 0.6);
  kit.box(STEEL, [-23.9, 2.6, -57.8], [2.3, 1.36, 0.1]);
  picture({ loop: 3, at: [-23.9, 2.6, -57.73], w: 2.2, h: 1.24, ry: 0, g: G.tv, gain: 0.7 });
  lamp(G.tv, -23.9, -56.4, 2.2, 0.14);
  spot(G.final, -28.5, 5.6, -54.6, 2.4, 1.5);
  lamp(G.sign2, -28.5, -56.4, 5.5, 0.9, VOLT, 3.2);
  lamp(G.bar, -28.5, -54.6, 3.2, 0.7, VOLT, 2.4);
  const lift = kit.group(-28.5, 1.2, -54.92, () => {
    kit.rod(CHROME, [-1.7, 0, 0], [1.7, 0, 0], 0.045);
    kit.rod({ ...glow(G.bar, VOLT, 4) }, [-1.64, 0, 0.004], [1.64, 0, 0.004], 0.05);
    for (const s of [-1, 1]) kit.box(STEEL, [s * 1.7, 0, 0], [0.17, 0.2, 0.2]);
  });

  return { lamps, strips, cones, pictures, shutter, barbell, rings, doors, phones, pulses, extra, lift };
}
