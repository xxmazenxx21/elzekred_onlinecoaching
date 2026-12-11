/**
 * The bar — the one act of the page: a line of volt light that becomes everything else (docs/home-creative-treatment.md).
 * World units: 100 CSS px = 1 on the plane z = 0, so poses (bar-poses.ts) can use real DOM positions from ../bridge.
 *   strands   5 tubes × 96 points, one instanced draw; the points live in a small float texture rewritten every frame
 *   solids    plates, grips and the medal: lathes with volt edges, instanced
 *   finish    the picture + glow from its own mipmaps, over black (the canvas is screen-blended onto the page)
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, Euler, FloatType, InstancedBufferGeometry,
  InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, OrthographicCamera, PerspectiveCamera,
  PlaneGeometry, Points, Quaternion, RedFormat, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4,
  WebGLRenderTarget,
} from 'three';
import type { Act } from '../stage';
import { bar, POINTS, STRANDS, type Pose } from '../bridge';
import { prepareWorld } from '../prepare';
import { barbell, MEDAL, objectTurn, OBJECT_TILT, poses, smooth, steelAt, type Frame, type Point } from './bar-poses';
import {
  dustFragment, dustVertex, finishFragment, finishVertex, solidFragment, solidVertex, strandFragment, strandVertex,
} from '../shaders/bar.glsl';
import { token } from './util';

const UNIT = 0.01;                                 // px → world
const FOV = 30;
const SIDES = 10;
const DUST = 170;

/** a tube without positions: which point of the strand, which way round. Two extra rings close the ends. */
function tubeGeometry() {
  const rings = [{ i: 0, fill: 0 }, ...Array.from({ length: POINTS }, (_, i) => ({ i, fill: 1 })), { i: POINTS - 1, fill: 0 }];
  const index: number[] = [], angle: number[] = [], fill: number[] = [], faces: number[] = [];
  rings.forEach((ring, k) => {
    for (let j = 0; j <= SIDES; j++) {
      index.push(ring.i); angle.push((j / SIDES) * Math.PI * 2); fill.push(ring.fill);
      if (k && j) {
        const a = (k - 1) * (SIDES + 1) + j, b = k * (SIDES + 1) + j;
        faces.push(a - 1, a, b - 1, a, b, b - 1);
      }
    }
  });
  const g = new InstancedBufferGeometry();
  g.instanceCount = STRANDS;
  g.setAttribute('position', new BufferAttribute(new Float32Array(index.length * 3), 3));   // three wants one; unused
  g.setAttribute('aIndex', new BufferAttribute(new Float32Array(index), 1));
  g.setAttribute('aAngle', new BufferAttribute(new Float32Array(angle), 1));
  g.setAttribute('aFill', new BufferAttribute(new Float32Array(fill), 1));
  g.setIndex(faces);
  return g;
}

/** a solid of revolution around x: profile = [radius, x, glow of the band that ENDS here]. Every band is flat-shaded. */
function lathe(profile: [number, number, number?][], segments = 56) {
  const pos: number[] = [], nor: number[] = [], glow: number[] = [], faces: number[] = [];
  for (let p = 1; p < profile.length; p++) {
    const [r0, x0] = profile[p - 1], [r1, x1, g = 0] = profile[p];
    const len = Math.hypot(r1 - r0, x1 - x0) || 1, nr = (x1 - x0) / len, nx = -(r1 - r0) / len;
    const start = pos.length / 3;
    for (let k = 0; k <= segments; k++) {
      const a = (k / segments) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(x0, r0 * c, r0 * s, x1, r1 * c, r1 * s);
      nor.push(nx, nr * c, nr * s, nx, nr * c, nr * s);
      glow.push(g, g);
      if (k) { const b = start + k * 2; faces.push(b - 2, b - 1, b, b, b - 1, b + 1); }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  geometry.setAttribute('aGlow', new BufferAttribute(new Float32Array(glow), 1));
  geometry.setIndex(faces);
  return geometry;
}

/** weight plate: radius 1, x −0.5…0.5 (scaled per instance). Volt lines on both outer edges. */
const plateGeometry = () => lathe([
  [0, -0.36], [0.3, -0.36], [0.34, -0.5], [0.42, -0.5], [0.46, -0.3], [0.78, -0.3], [0.82, -0.5], [0.94, -0.5], [0.972, -0.44, 1], [1, -0.32],
  [1, 0.32], [0.972, 0.44], [0.94, 0.5, 1], [0.82, 0.5], [0.78, 0.3], [0.46, 0.3], [0.42, 0.5], [0.34, 0.5], [0.3, 0.36], [0, 0.36],
]);
/** dumbbell handle: unit = slot height, with its two end nuts */
const gripGeometry = () => lathe([
  [0, -0.405], [0.05, -0.405], [0.06, -0.395], [0.06, -0.365], [0.034, -0.355], [0.034, -0.19], [0.037, -0.17], [0.037, 0.17], [0.034, 0.19],
  [0.034, 0.355], [0.06, 0.365], [0.06, 0.395], [0.05, 0.405], [0, 0.405],
], 28);
/** medal: radius 1; a raised rim with a volt line inside it, a ring and a button in the middle */
const medalGeometry = () => lathe([
  [0, -0.1], [0.2, -0.1], [0.24, -0.06], [0.62, -0.06], [0.66, -0.08, 1], [0.76, -0.08], [0.8, -0.14], [0.94, -0.14], [1, -0.09],
  [1, 0.09], [0.94, 0.14], [0.8, 0.14], [0.76, 0.08], [0.66, 0.08], [0.62, 0.06, 1], [0.24, 0.06], [0.2, 0.1], [0, 0.1],
], 72);

/** plates: which object (0 Base, 1 Hybrid, 2 = the barbell), where along its axis, radius, thickness (unit = slot height; barbell: see update) */
const PLATES: [number, number, number, number][] = [
  [0, -0.23, 0.2, 0.07], [0, -0.31, 0.165, 0.06], [0, 0.23, 0.2, 0.07], [0, 0.31, 0.165, 0.06],
  [1, -0.23, 0.15, 0.055], [1, -0.295, 0.12, 0.05], [1, 0.23, 0.15, 0.055], [1, 0.295, 0.12, 0.05],
  [2, 0.055, 1, 1], [2, 0.092, 1, 1], [2, 0.908, 1, 1], [2, 0.945, 1, 1],
];
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

export function createBarAct(host: HTMLElement): Act {
  const world = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 1, 80);
  const colours = {
    uVolt: { value: token('--color-accent', host) }, uBone: { value: token('--color-ink', host) }, uSteel: { value: token('--color-raised', host) },
  };

  // ---------- strands ----------
  const data = new Float32Array(POINTS * STRANDS * 2 * 4);
  const points = new DataTexture(data, POINTS, STRANDS * 2, RGBAFormat, FloatType);
  points.minFilter = points.magFilter = NearestFilter;
  points.needsUpdate = true;
  const strands = new Mesh(tubeGeometry(), new ShaderMaterial({
    vertexShader: strandVertex, fragmentShader: strandFragment, side: 2,
    uniforms: { ...colours, uPoints: { value: points }, uGrips: { value: new Vector4() }, uGripsOn: { value: 0 } },
  }));
  strands.frustumCulled = false;

  // ---------- solids ----------
  const solid = new ShaderMaterial({ vertexShader: solidVertex, fragmentShader: solidFragment, uniforms: colours, side: 2 });
  const plates = new InstancedMesh(plateGeometry(), solid, PLATES.length);
  const gripsMesh = new InstancedMesh(gripGeometry(), solid, 2);
  const medal = new InstancedMesh(medalGeometry(), solid, 1);
  [plates, gripsMesh, medal].forEach((m) => { m.frustumCulled = false; for (let i = 0; i < m.count; i++) m.setMatrixAt(i, HIDDEN); });

  // ---------- dust in the light ----------
  const seeds = new BufferGeometry();
  seeds.setAttribute('position', new BufferAttribute(new Float32Array(DUST * 3), 3));
  seeds.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: DUST * 4 }, () => Math.random()), 4));
  const dust = new Points(seeds, new ShaderMaterial({
    vertexShader: dustVertex, fragmentShader: dustFragment, transparent: true, blending: AdditiveBlending, depthWrite: false,
    uniforms: { uVolt: colours.uVolt, uHalf: { value: new Vector2() }, uTime: { value: 0 }, uBarY: { value: 0 }, uSize: { value: 4 }, uOn: { value: 0 } },
  }));
  dust.frustumCulled = false;
  world.add(strands, plates, gripsMesh, medal, dust);

  // ---------- the finish pass (drawn on the canvas) ----------
  const noise = new DataTexture(Uint8Array.from({ length: 64 * 64 }, () => Math.random() * 256), 64, 64, RedFormat);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.needsUpdate = true;
  const target = new WebGLRenderTarget(2, 2, { samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  const scene = new Scene();
  const finish = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    vertexShader: finishVertex, fragmentShader: finishFragment, depthTest: false, depthWrite: false,
    uniforms: { uScene: { value: target.texture }, uNoise: { value: noise }, uRes: { value: new Vector2(1, 1) }, uVolt: colours.uVolt, uLod: { value: 0 } },
  }));
  finish.frustumCulled = false;
  scene.add(finish);
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // ---------- per frame ----------
  const f: Frame = { W: 1, H: 1, time: 0 };
  const a: Point = { x: 0, y: 0, z: 0, r: 0, w: 0, twist: 0, lit: 0, mat: 0 }, b: Point = { ...a };
  const at = new Vector3(), turn = new Quaternion(), size = new Vector3(), m = new Matrix4(), euler = new Euler(0, 0, 0, 'ZYX');
  const piece = { x: 0, y: 0, z: 0, angle: 0 };
  let prepared = false, pixels = 1;

  /** how much a pose is on screen: 0…1 */
  const weight = (pose: Pose) => (bar.to === pose ? (bar.from === pose ? 1 : bar.t) : bar.from === pose ? 1 - bar.t : 0);

  function writeStrands() {
    const A = poses[bar.from], B = poses[bar.to], moving = bar.from !== bar.to;
    for (let s = 0; s < STRANDS; s++) {
      const row = s * 2 * POINTS * 4;
      for (let i = 0; i < POINTS; i++) {
        const u = i / (POINTS - 1);
        A(s, u, f, a);
        if (moving) {
          B(s, u, f, b);
          const t = smooth(bar.t * 1.7 - (s / STRANDS) * 0.4 - u * 0.3);          // strand after strand, start before end
          const arc = Math.sin(t * Math.PI);
          a.x += (b.x - a.x) * t + arc * Math.sin(u * 8 + s * 2.1) * 16;
          a.y += (b.y - a.y) * t + arc * Math.cos(u * 7 + s * 1.7) * 16;
          a.z += (b.z - a.z) * t + arc * Math.sin(u * 5 + s * 1.3) * 90;
          a.r += (b.r - a.r) * t; a.w += (b.w - a.w) * t; a.twist += (b.twist - a.twist) * t;
          a.lit += (b.lit - a.lit) * t; a.mat += (b.mat - a.mat) * t;
        }
        const p = row + i * 4, q = p + POINTS * 4;
        data[p] = (a.x - f.W / 2) * UNIT; data[p + 1] = (f.H / 2 - a.y) * UNIT; data[p + 2] = a.z * UNIT; data[p + 3] = a.r * UNIT;
        data[q] = a.w * UNIT; data[q + 1] = a.twist; data[q + 2] = a.lit; data[q + 3] = a.mat;
      }
    }
    points.needsUpdate = true;
  }

  function writeSolids() {
    const show = smooth(weight('objects') * 1.6 - 0.6), steel = smooth(weight('steel') * 1.5 - 0.5);
    plates.visible = show > 0 || steel > 0;
    gripsMesh.visible = medal.visible = show > 0;
    if (plates.visible) {
      PLATES.forEach(([o, along, radius, thick], i) => {
        if (o === 2) {
          const { length, yaw, plate } = barbell(f);
          const R = plate * (i % 2 === 0 === along < 0.5 ? 0.8 : 1) * steel;
          steelAt(along < 0.5 ? 0 : 4, along, f, piece);
          at.set((piece.x - f.W / 2) * UNIT, (f.H / 2 - piece.y) * UNIT, piece.z * UNIT);
          turn.setFromEuler(euler.set(0, -Math.atan(yaw), -piece.angle));
          size.set(R * 0.3 * steel, R, R).multiplyScalar(UNIT);
        } else {
          const slot = bar.slots[o], S = slot.s * show;
          const angle = objectTurn(o, f), tilt = OBJECT_TILT[o];
          turn.setFromEuler(euler.set(0, angle, -tilt));
          at.set(along * S, 0, 0).applyQuaternion(turn);
          at.set(at.x + slot.x - f.W / 2, at.y + f.H / 2 - slot.y, at.z).multiplyScalar(UNIT);
          size.set(thick * S, radius * S, radius * S).multiplyScalar(UNIT);
        }
        plates.setMatrixAt(i, size.x > 0 ? m.compose(at, turn, size) : HIDDEN);
      });
      plates.instanceMatrix.needsUpdate = true;
    }
    if (show <= 0) return;
    for (let o = 0; o < 2; o++) {
      const slot = bar.slots[o], S = slot.s * show * UNIT * (o ? 0.94 : 1);
      turn.setFromEuler(euler.set(0, objectTurn(o, f), -OBJECT_TILT[o]));
      at.set((slot.x - f.W / 2) * UNIT, (f.H / 2 - slot.y) * UNIT, 0);
      gripsMesh.setMatrixAt(o, m.compose(at, turn, size.setScalar(S)));
    }
    gripsMesh.instanceMatrix.needsUpdate = true;
    const slot = bar.slots[2], R = MEDAL.r * slot.s * show * UNIT;
    // lathe axis x → toward the viewer, then a slow swing that always shows the face
    turn.setFromEuler(euler.set(0, -Math.PI / 2 + Math.sin(f.time * 0.7) * 0.75 + Math.sin(bar.spin[2]) * 0.35, 0));
    at.set((slot.x - f.W / 2) * UNIT, (f.H / 2 - slot.y - MEDAL.y * slot.s) * UNIT, 0);
    medal.setMatrixAt(0, m.compose(at, turn, size.setScalar(R)));
    medal.instanceMatrix.needsUpdate = true;
  }

  return {
    host,
    scene,
    camera: flat,
    async prepare(renderer) {
      renderer.setClearColor(0x000000, 0);          // alpha = glow: an empty pixel does not glow
      await prepareWorld(renderer, { world, camera, target, textures: [noise, points] });
      prepared = true;
    },
    ready: () => prepared,
    update(time) {
      f.W = host.clientWidth; f.H = host.clientHeight; f.time = bar.still ? 0 : time;
      writeStrands();
      writeSolids();
      const s = strands.material.uniforms;
      s.uGripsOn.value = smooth(weight('bar') * 3 - 2);
      (s.uGrips.value as Vector4).fromArray(bar.grips).multiplyScalar(pixels);
      const d = dust.material.uniforms;
      const inHero = Math.max(weight('mark'), weight('bar')), inFinal = weight('lift');
      d.uOn.value = Math.max(inHero, inFinal);
      dust.visible = d.uOn.value > 0.01;
      d.uTime.value = f.time;
      d.uBarY.value = (f.H / 2 - (inFinal > inHero ? bar.lift.y : (bar.photo.y0 + bar.photo.y1) / 2)) * UNIT;
    },
    prerender(renderer) {
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(world, camera);
      renderer.setRenderTarget(before);
    },
    resize(width, height) {
      const W = host.clientWidth, H = host.clientHeight;
      pixels = width / W;
      camera.aspect = W / H;
      camera.position.z = (H * UNIT) / 2 / Math.tan((FOV * Math.PI) / 360);      // z = 0 is exactly the screen: 1 unit = 100 px
      camera.updateProjectionMatrix();
      target.setSize(width, height);
      finish.material.uniforms.uRes.value.set(width, height);
      finish.material.uniforms.uLod.value = Math.log2(pixels);
      dust.material.uniforms.uHalf.value.set((W * UNIT) / 2, (H * UNIT) / 2);
      dust.material.uniforms.uSize.value = 4.5 * pixels;
    },
    dispose() {
      [strands, dust, finish].forEach((o) => { o.geometry.dispose(); o.material.dispose(); });
      [plates, gripsMesh, medal].forEach((o) => { o.geometry.dispose(); o.dispose(); });
      solid.dispose();
      points.dispose();
      noise.dispose();
      target.dispose();
    },
  };
}
