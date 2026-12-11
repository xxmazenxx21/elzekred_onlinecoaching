/**
 * The building set. The whole gym is instances of a few primitives: `put()` collects them, `build()` makes one
 * InstancedMesh per zone × primitive × skin (a zone is drawn only while the camera is near it). Metres, LTR: with
 * dir = −1 everything is placed mirrored.
 */
import {
  BufferAttribute, BufferGeometry, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, SphereGeometry,
  TorusGeometry, Vector3, type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Prim = 'box' | 'cyl' | 'plate' | 'dumbbell' | 'kettle' | 'ring' | 'hoop' | 'ball';
export type Skin = 'plain' | 'floor' | 'brick' | 'concrete';
/** c linear colour · r roughness · m metal · g light group · e how much of the group's light this part gives off (0…8) */
export interface Look { c: readonly number[]; r?: number; m?: number; g?: number; e?: number }
type V3 = readonly [number, number, number];

interface Bucket { zone: string; prim: Prim; skin: Skin; matrices: Matrix4[]; looks: Look[]; moves: boolean; mesh?: InstancedMesh }
export interface Part { bucket: Bucket; index: number; local: Matrix4 }

/** a group of parts that moves as one: set pos / rot / size, then apply() */
export class Actor {
  readonly parts: Part[] = [];
  readonly rot = new Euler();
  size = 1;
  constructor(readonly pos: Vector3) {}
  matrix(out: Matrix4) { return out.compose(this.pos, q.setFromEuler(this.rot), scale.setScalar(this.size)); }
  apply() {
    this.matrix(m1);
    for (const { bucket, index, local } of this.parts) {
      bucket.mesh!.setMatrixAt(index, m2.multiplyMatrices(m1, local));
      bucket.mesh!.instanceMatrix.needsUpdate = true;
    }
  }
}
const q = new Quaternion(), scale = new Vector3(), m1 = new Matrix4(), m2 = new Matrix4(), pos = new Vector3(), euler = new Euler();

export class Kit {
  zone = 'hall';
  /** parts put while an actor is set belong to it: their position is relative to the actor */
  actor: Actor | null = null;
  readonly shadows: Record<string, number[][]> = {};
  private buckets = new Map<string, Bucket>();
  private geometries = new Map<Prim, BufferGeometry>();
  constructor(readonly dir: 1 | -1) {}

  put(prim: Prim, look: Look, at: V3, size: V3 | number, rot: V3 = [0, 0, 0], skin: Skin = 'plain') {
    const key = `${this.zone}|${prim}|${skin}|${!!this.actor}`;
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, b = { zone: this.zone, prim, skin, matrices: [], looks: [], moves: !!this.actor });
    const s = typeof size === 'number' ? [size, size, size] : size;
    const local = new Matrix4().compose(
      pos.set(at[0] * this.dir, at[1], at[2]),
      q.setFromEuler(euler.set(rot[0], rot[1] * this.dir, rot[2] * this.dir)),
      scale.set(s[0], s[1], s[2]),
    );
    this.actor?.parts.push({ bucket: b, index: b.matrices.length, local });
    b.matrices.push(this.actor ? this.actor.matrix(m1).clone().multiply(local) : local);
    b.looks.push(look);
  }
  box(look: Look, at: V3, size: V3, rot?: V3, skin?: Skin) { this.put('box', look, at, size, rot, skin); }
  /** a rod between two points */
  rod(look: Look, a: V3, b: V3, d: number) {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], len = Math.hypot(x, y, z);
    euler.setFromQuaternion(q.setFromUnitVectors(UP, pos.set(x / len, y / len, z / len)));
    this.put('cyl', look, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [d, len, d], [euler.x, euler.y, euler.z]);
  }
  /** a soft contact shadow on the floor */
  shadow(x: number, z: number, sx: number, sz: number, dark = 0.75, y = 0.006) { (this.shadows[this.zone] ??= []).push([x * this.dir, y, z, sx, sz, dark]); }
  group(x: number, y: number, z: number, fill: () => void) {
    const a = new Actor(new Vector3(x * this.dir, y, z));
    this.actor = a;
    fill();
    this.actor = null;
    return a;
  }

  /** one Group per zone */
  build(materials: Record<Skin, Material>) {
    const zones = new Map<string, Group>();
    for (const b of this.buckets.values()) {
      const n = b.matrices.length;
      const base = this.geometry(b.prim), g = new BufferGeometry();
      g.setIndex(base.index);
      for (const name in base.attributes) g.setAttribute(name, base.attributes[name]);
      const colour = new Uint8Array(n * 4), look = new Uint8Array(n * 4);
      b.looks.forEach((l, i) => {
        colour.set([...l.c.map((c) => Math.sqrt(c) * 255), ((l.e ?? 0) / 8) * 255], i * 4);
        look.set([(l.r ?? 0.6) * 255, (l.m ?? 0) * 255, l.g ?? 0, 0], i * 4);
      });
      g.setAttribute('iColor', new InstancedBufferAttribute(colour, 4, true));
      g.setAttribute('iLook', new InstancedBufferAttribute(look, 4, true));
      const mesh = b.mesh = new InstancedMesh(g, materials[b.skin], n);
      b.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.computeBoundingSphere();
      if (b.moves) mesh.boundingSphere!.radius += 4;
      if (b.skin === 'floor') mesh.renderOrder = -2;            // first: the reflections are drawn right on it
      let zone = zones.get(b.zone);
      if (!zone) zones.set(b.zone, zone = new Group());
      zone.add(mesh);
    }
    return zones;
  }

  private geometry(p: Prim) {
    let g = this.geometries.get(p);
    if (!g) this.geometries.set(p, g = make[p]());
    return g;
  }
}
const UP = new Vector3(0, 1, 0);

// ---------- primitives ----------

/** unit box with a bevel of a fixed real size: aBevel is how far each corner is pulled in (the shader knows the scale) */
function bevelBox() {
  const p: number[] = [], n: number[] = [], b: number[] = [], f: number[] = [];
  type P = { p: number[]; b: number[] };
  const tri = (v: P[], nor: number[]) => {
    const w = v.map(({ p: a, b: k }) => new Vector3(a[0] - k[0] * 0.1, a[1] - k[1] * 0.1, a[2] - k[2] * 0.1));
    const face = w[1].clone().sub(w[0]).cross(w[2].clone().sub(w[0]));
    const order = face.dot(new Vector3(...nor)) > 0 ? v : [v[0], v[2], v[1]];
    for (const x of order) { f.push(p.length / 3); p.push(...x.p); b.push(...x.b); n.push(...nor); }
  };
  const quad = (v: P[], nor: number[]) => { tri([v[0], v[1], v[2]], nor); tri([v[0], v[2], v[3]], nor); };
  const point = (s: number[], flat: number): P => ({ p: s.map((x) => x / 2), b: s.map((x, i) => (i === flat ? 0 : x)) });
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, w = (a + 2) % 3;
    const s = (x: number, y: number, z: number) => { const o = [0, 0, 0]; o[a] = x; o[u] = y; o[w] = z; return o; };
    const r = Math.SQRT1_2;
    for (const i of [-1, 1]) {
      quad([point(s(i, -1, -1), a), point(s(i, 1, -1), a), point(s(i, 1, 1), a), point(s(i, -1, 1), a)], s(i, 0, 0));
      for (const j of [-1, 1]) quad([point(s(-1, i, j), u), point(s(1, i, j), u), point(s(1, i, j), w), point(s(-1, i, j), w)], s(0, i * r, j * r));
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const s = [x, y, z], c = 1 / Math.sqrt(3);
    tri([point(s, 0), point(s, 1), point(s, 2)], [x * c, y * c, z * c]);
  }
  return geometry(p, n, f, { aBevel: [b, 3] });
}

function geometry(p: number[], n: number[], f: number[], more: Record<string, [number[], number]> = {}) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
  for (const k in more) g.setAttribute(k, new BufferAttribute(new Float32Array(more[k][0]), more[k][1]));
  g.setIndex(f);
  return g;
}

/** a solid of revolution around y: profile = [radius, y, lit?] bottom to top; every band is flat-shaded. aMatte = 1 on bands that never glow. */
export function lathe(profile: [number, number, number?][], segments: number, alongX = false) {
  const p: number[] = [], n: number[] = [], f: number[] = [], matte: number[] = [];
  const push = (arr: number[], r: number, y: number, c: number, s: number) => (alongX ? arr.push(y, r * c, r * s) : arr.push(r * s, y, r * c));
  const anyLit = profile.some((x) => x[2]);
  for (let k = 1; k < profile.length; k++) {
    const [r0, y0] = profile[k - 1], [r1, y1, lit = 0] = profile[k];
    const len = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / len, ny = -(r1 - r0) / len, start = p.length / 3;
    for (let j = 0; j <= segments; j++) {
      const a = (j / segments) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      push(p, r0, y0, c, s); push(p, r1, y1, c, s);
      push(n, nr, ny, c, s); push(n, nr, ny, c, s);
      matte.push(anyLit && !lit ? 1 : 0, anyLit && !lit ? 1 : 0);
      if (j) { const b = start + j * 2; f.push(b - 2, b, b - 1, b, b + 1, b - 1); }
    }
  }
  return geometry(p, n, f, { aMatte: [matte, 1] });
}

const strip = (g: BufferGeometry) => { g.deleteAttribute('uv'); g.setAttribute('aMatte', new BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; };

const make: Record<Prim, () => BufferGeometry> = {
  box: bevelBox,
  cyl: () => lathe([[0, -0.5], [0.46, -0.5], [0.5, -0.47], [0.5, 0.47], [0.46, 0.5], [0, 0.5]], 24),
  /** weight plate along x: radius 1, thickness 1; a volt line on the rim */
  plate: () => lathe([
    [0, -0.36], [0.3, -0.36], [0.34, -0.5], [0.42, -0.5], [0.46, -0.3], [0.76, -0.3], [0.8, -0.5], [0.92, -0.5, 1], [1, -0.36],
    [1, 0.36], [0.92, 0.5], [0.8, 0.5, 1], [0.76, 0.3], [0.46, 0.3], [0.42, 0.5], [0.34, 0.5], [0.3, 0.36], [0, 0.36],
  ], 36, true),
  /** along x, length 1 */
  dumbbell: () => lathe([
    [0, -0.5], [0.1, -0.5], [0.11, -0.49, 1], [0.16, -0.49], [0.19, -0.46], [0.19, -0.22], [0.16, -0.19], [0.05, -0.18], [0.042, -0.15],
    [0.046, 0], [0.042, 0.15], [0.05, 0.18], [0.16, 0.19], [0.19, 0.22], [0.19, 0.46], [0.16, 0.49], [0.11, 0.49], [0.1, 0.5, 1], [0, 0.5],
  ], 24, true),
  /** 0.36 m tall, stands on y = 0 */
  kettle: () => {
    const handle = strip(new TorusGeometry(0.085, 0.017, 8, 18, Math.PI * 1.25));
    handle.rotateZ(-Math.PI * 0.125).translate(0, 0.255, 0);
    const body = strip(new SphereGeometry(0.125, 20, 14));
    body.scale(1, 0.96, 1).translate(0, 0.122, 0);
    return mergeGeometries([body, handle])!;
  },
  /** gymnastic ring, hangs in the xy plane */
  ring: () => strip(new TorusGeometry(0.115, 0.016, 10, 32)),
  /** a thin ring: the waves of a notification */
  hoop: () => { const g = new TorusGeometry(0.2, 0.005, 6, 48); g.deleteAttribute('uv'); return g; },
  ball: () => strip(new SphereGeometry(0.5, 20, 14)),
};
