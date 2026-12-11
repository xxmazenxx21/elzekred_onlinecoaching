/**
 * The gym — the one act of the page (docs/gym-walkthrough-treatment.md). One camera walks through one place; everything it
 * shows is a function of ../../bridge `gym`, eased here, so a fast scroll never makes a door or a lamp jump.
 *   kit.ts     the building set (instanced primitives)      layout.ts  the rooms, equipment and lamps
 *   lights.ts  the light map and the ceiling map            path.ts    the camera
 * The picture is drawn into our own target (depth, MSAA); `scene` is the finish pass.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CustomBlending, DataTexture, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PerspectiveCamera, PlaneGeometry, RedFormat,
  RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget, Points, ZeroFactor, TubeGeometry, Texture,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Act } from '../../stage';
import { at, gym, POINTS, STROKES } from '../../bridge';
import { prepareWorld } from '../../prepare';
import {
  bandFragment, bandVertex, chalkFragment, chalkVertex, coneFragment, coneVertex, dustFragment, dustVertex, finishFragment, finishVertex, neonFragment,
  neonVertex, pictureFragment, pictureVertex, shadowFragment, shadowVertex, solidFragment, solidVertex,
} from '../../shaders/gym.glsl';
import { idle } from '../../../near';
import { token, videoPlate } from '../util';
import { Kit, type Skin } from './kit';
import { buildGym, type Cone } from './layout';
import { G, GROUPS, lightMaps, mapBox } from './lights';
import { walkPath, type Pose } from './path';
import { photo, surfaces } from './textures';

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => { const t = clamp01(n); return t * t * (3 - 2 * t); };

/** which zones exist at which part of the walk (the others are not drawn) */
const SHOWN: Record<string, [number, number]> = {
  street: [0, at.hall + 0.3], hall: [0, at.l1], lockers: [at.rings, at.get - 0.2], room: [at.l3, at.turn - 0.4], wall: [at.get, at.faq], end: [at.pkC, at.final + 1],
};

/** neon tubes along the logo's five centre lines; box 1 wide, centred */
function neonGeometry() {
  const tubes: BufferGeometry[] = [];
  for (let s = 0; s < STROKES; s++) {
    const pts: Vector3[] = [];
    for (let i = 0; i < POINTS; i++) {
      const j = (s * POINTS + i) * 2;
      pts.push(new Vector3(gym.mark[j] - 0.5, (0.5 - gym.mark[j + 1]) * (460 / 592), 0));
    }
    const g = new TubeGeometry(new CatmullRomCurve3(pts, false, 'centripetal'), 72, 0.013, 8);
    const uv = g.attributes.uv, a = new Float32Array(uv.count);
    for (let i = 0; i < uv.count; i++) a[i] = (s + uv.getX(i)) / STROKES;
    g.setAttribute('aAt', new BufferAttribute(a, 1));
    g.deleteAttribute('uv');
    tubes.push(g);
  }
  return mergeGeometries(tubes)!;
}

function coneGeometry(cones: Cone[], dir: number) {
  const p: number[] = [], f: number[] = [], SEG = 28;
  for (let i = 0; i <= SEG; i++) {
    const a = (i / SEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    p.push(c * 0.06, 1, s * 0.06, c, 0, s);
    if (i) f.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(f);
  g.instanceCount = cones.length;
  g.setAttribute('iCone', new InstancedBufferAttribute(Float32Array.from(cones.flatMap((c) => [c.at[0] * dir, c.at[1], c.at[2], c.g])), 4));
  g.setAttribute('iSize', new InstancedBufferAttribute(Float32Array.from(cones.flatMap((c) => [c.r, c.h])), 2));
  g.setAttribute('iTint', new InstancedBufferAttribute(Float32Array.from(cones.flatMap((c) => [...c.c])), 3));
  return g;
}

function shadowGeometry(list: number[][]) {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = list.length;
  g.setAttribute('iAt', new InstancedBufferAttribute(Float32Array.from(list.flatMap((s) => s.slice(0, 3))), 3));
  g.setAttribute('iSize', new InstancedBufferAttribute(Float32Array.from(list.flatMap((s) => s.slice(3))), 3));
  return g;
}

/** resistance bands on the rings rig */
function bandGeometry(dir: number, volt: Color, bone: Color) {
  const p: number[] = [], f: number[] = [], N = 48;
  for (let i = 0; i <= N; i++) {
    p.push(i / N, -1, i / N, 1);
    if (i) f.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const bands: [number, number, Color, number][] = [[-7.05, 0, volt, 0], [-6.75, 1.4, bone, 0.7], [-5.35, 2.6, volt, 0.75], [-5.05, 4, bone, 0.25]];
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array((p.length / 2) * 3), 3));   // three wants one; unused
  g.setAttribute('aAt', new BufferAttribute(new Float32Array(p), 2));
  g.setIndex(f);
  g.instanceCount = bands.length;
  g.setAttribute('iAt', new InstancedBufferAttribute(Float32Array.from(bands.flatMap(([x, phase]) => [x * dir, 3.4, -17.5, phase])), 4));
  g.setAttribute('iTint', new InstancedBufferAttribute(Float32Array.from(bands.flatMap(([, , c, k]) => [c.r, c.g, c.b].map((v) => v * (k || 1)))), 3));
  return g;
}

function seeds(n: number) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: n * 4 }, () => Math.random()), 4));
  return g;
}

const pixel = (r: number, g: number, b: number) => { const t = new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, RGBAFormat); t.needsUpdate = true; return t; };

export async function createGymAct(host: HTMLElement): Promise<Act> {
  const dir = gym.dir;
  const world = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 70);
  const volt = token('--color-accent', host).convertSRGBToLinear();

  // ---------- shared uniforms ----------
  const level = new Float32Array(GROUPS);
  level[G.on] = 1;
  const uLevel = { value: level };
  const kit = new Kit(dir);
  const set = buildGym(kit, [volt.r, volt.g, volt.b]);
  const maps = lightMaps(set.lamps, set.strips, dir, uLevel);
  const black = pixel(0, 0, 0), flatNormal = pixel(128, 128, 255), white = pixel(90, 90, 90);
  const shared = {
    uLevel, uLight: { value: maps.light }, uCeiling: { value: maps.ceiling }, uMapBox: { value: mapBox(dir) }, uEnv: { value: black as Texture },
    uFog: { value: new Color(0.018, 0.019, 0.022) }, uKeyPos: { value: new Vector3(0, 4, 0) }, uKey: { value: new Color(0, 0, 0) },
  };
  const solid = (textured?: { tile: number; bump: number; tone: number; mean: number }) => new ShaderMaterial({
    vertexShader: solidVertex, fragmentShader: solidFragment, defines: { GROUPS, ...(textured && { TEXTURED: '' }) },
    uniforms: textured
      ? { ...shared, uTex: { value: white as Texture }, uNor: { value: flatNormal as Texture }, uTile: { value: textured.tile }, uBump: { value: new Vector3(textured.bump, textured.tone, 1 / textured.mean) } }
      : shared,
  });
  const skins: Record<Skin, ShaderMaterial> = {
    plain: solid(),
    floor: solid({ tile: 0.5, bump: 0.5, tone: 0.35, mean: 0.02 }),
    brick: solid({ tile: 0.36, bump: 1.1, tone: 0.75, mean: 0.4 }),
    concrete: solid({ tile: 0.25, bump: 0.8, tone: 0.8, mean: 0.21 }),
  };
  const zones = kit.build(skins);
  zones.forEach((g) => world.add(g));

  // ---------- soft shadows, light cones ----------
  const shadowMat = new ShaderMaterial({
    vertexShader: shadowVertex, fragmentShader: shadowFragment, transparent: true, depthWrite: false,
    blending: CustomBlending, blendSrc: ZeroFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  for (const name in kit.shadows) {
    const m = new Mesh(shadowGeometry(kit.shadows[name]), shadowMat);
    m.frustumCulled = false;
    zones.get(name)!.add(m);
  }
  const cones = new Mesh(coneGeometry(set.cones, dir), new ShaderMaterial({
    vertexShader: coneVertex, fragmentShader: coneFragment, uniforms: { uLevel }, defines: { GROUPS },
    transparent: true, premultipliedAlpha: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  cones.frustumCulled = false;
  cones.renderOrder = 5;
  world.add(cones);

  // ---------- neon ----------
  const neonGeo = neonGeometry();
  /** `floor` = where its reflection lies (a low camera would lose the true one, a whole sign-height under the floor), how tall, how bright */
  const neon = (zone: string, x: number, y: number, z: number, width: number, floor = { y: -y, tall: 1, gain: 1 }) => {
    const u = { ...shared, uVolt: { value: volt }, uOn: { value: 0 }, uDraw: { value: 0 }, uMirror: { value: 0 } };
    const sign = new Mesh(neonGeo, new ShaderMaterial({ vertexShader: neonVertex, fragmentShader: neonFragment, uniforms: u }));
    sign.position.set(x * dir, y, z);
    sign.scale.set(width, width, width);
    // its reflection: drawn upside down right after the floor, before anything that stands on it
    const below = new Mesh(neonGeo, new ShaderMaterial({
      vertexShader: neonVertex, fragmentShader: neonFragment, uniforms: { ...u, uMirror: { value: floor.gain } },
      blending: AdditiveBlending, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: DoubleSide,
    }));
    below.position.set(x * dir, floor.y, z);
    below.scale.set(width, -width * floor.tall, width);
    below.renderOrder = -1;
    zones.get(zone)!.add(sign, below);
    return { u, parts: [sign, below] };
  };
  const signs = [neon('street', 0, 5.1, 0.5, 2), neon('end', -28.5, 4.15, -57.75, 2.6, { y: -1.35, tall: 0.6, gain: 3 })];

  // ---------- photos and screens ----------
  const quad = new PlaneGeometry(1, 1);
  const pictures = set.pictures.map((p) => {
    const plate = p.loop === undefined ? null : videoPlate();
    const u = { ...shared, uMap: { value: (plate?.texture ?? black) as Texture }, uOn: { value: 0 }, uMirror: { value: 0 } };
    const mesh = new Mesh(quad, new ShaderMaterial({ vertexShader: pictureVertex, fragmentShader: pictureFragment, uniforms: u }));
    mesh.position.set(p.at[0] * dir, p.at[1], p.at[2]);
    mesh.rotation.y = p.ry * dir;
    mesh.scale.set(p.w, p.h, 1);
    zones.get(p.zone)!.add(mesh);
    if (p.reflect) {
      const below = new Mesh(quad, new ShaderMaterial({
        vertexShader: pictureVertex, fragmentShader: pictureFragment, uniforms: { ...u, uMirror: { value: 1 } },
        blending: AdditiveBlending, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: DoubleSide,
      }));
      below.position.set(p.at[0] * dir, -p.at[1], p.at[2]);
      below.scale.set(p.w, -p.h, 1);
      below.renderOrder = -1;
      zones.get(p.zone)!.add(below);
    }
    return { ...p, u, plate, shown: -1 };
  });

  // ---------- chalk, dust, bands ----------
  const soft = { transparent: true, premultipliedAlpha: true, blending: AdditiveBlending, depthWrite: false } as const;
  const uPixels = { value: 1 }, uTime = { value: 0 };
  const chalk = new Points(seeds(420), new ShaderMaterial({ vertexShader: chalkVertex, fragmentShader: chalkFragment, uniforms: { uT: { value: -1 }, uPixels }, ...soft }));
  const dust = new Points(seeds(260), new ShaderMaterial({ vertexShader: dustVertex, fragmentShader: dustFragment, uniforms: { ...shared, uTime, uPixels }, ...soft }));
  const bands = new Mesh(bandGeometry(dir, volt, token('--color-ink', host).convertSRGBToLinear()), new ShaderMaterial({ vertexShader: bandVertex, fragmentShader: bandFragment, uniforms: { ...shared, uTime }, side: DoubleSide }));
  [chalk, dust, bands].forEach((o) => { o.frustumCulled = false; });
  chalk.renderOrder = dust.renderOrder = 6;
  zones.get('hall')!.add(chalk, bands);
  world.add(dust);

  // ---------- finish pass ----------
  const noise = new DataTexture(Uint8Array.from({ length: 64 * 64 }, () => Math.random() * 256), 64, 64, RedFormat);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.needsUpdate = true;
  const target = new WebGLRenderTarget(2, 2, { samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  const scene = new Scene();
  const finish = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    vertexShader: finishVertex, fragmentShader: finishFragment, depthTest: false, depthWrite: false,
    uniforms: {
      uScene: { value: target.texture }, uLast: { value: black as Texture }, uNoise: { value: noise }, uRes: { value: new Vector2(1, 1) },
      uLod: { value: 0 }, uFade: { value: 0 }, uTime: { value: 0 },
    },
  }));
  finish.frustumCulled = false;
  scene.add(finish);
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // ---------- per frame ----------
  const pose: Pose = { eye: new Vector3(), look: new Vector3(), fov: 45, sx: 0, sy: 0 };
  const path = [walkPath(false, dir), walkPath(true, dir)];
  let tall = false, ready = false, k = -1, time = 0, walked = 0, speed = 0, drop = 0, dusty = -1;
  let last: WebGLRenderTarget | null = null, cut = 0;      // reduced motion: the view before the cut
  const eased = { mx: 0, my: 0, doors: [0, 0, 0, 0, 0], load: 0, lift: 0, open: 0 };
  const before = new Vector3();

  /** 1 at a stop, 0 one stop away (or `wide` stops) */
  const near = (stop: number, wide = 1) => smooth(1 - Math.abs(k - stop) / wide);
  /** a fluorescent tube that has just been switched on stutters before it holds */
  const strike = (n: number) => (n <= 0 ? 0 : n >= 1 ? 1 : Math.sin(n * 34) > 0.1 ? 0.25 + n * 0.75 : 0.04);

  function lights(blend: number) {
    const to = (g: number, v: number, quick = false) => { level[g] += (v - level[g]) * (quick ? 1 : blend); };
    const hall = 1 - 0.42 * smooth((k - at.hall - 0.2) / 0.8) - 0.22 * smooth((k - at.athlete - 0.3) / 0.7);
    for (let i = 0; i < 6; i++) to(G.row1 + i, strike(gym.rows * 8 - i) * hall, k < at.hall);
    to(G.poster, strike(gym.rows * 8 - 6.6), k < at.hall);
    to(G.street, 1); to(G.tv, gym.rows > 0.8 ? 1 : 0);
    const zone = (a: number) => 0.22 + 0.78 * near(a, 1.1);
    to(G.base, gym.rows > 0.9 ? zone(at.base) : 0); to(G.hybrid, gym.rows > 0.9 ? zone(at.hybrid) : 0); to(G.athlete, gym.rows > 0.9 ? zone(at.athlete) : 0);
    to(G.rack, near(at.rack, 1.1)); to(G.rings, near(at.rings, 1.2));
    to(G.corridor, smooth((k - at.rings) / 1.2) * (1 - 0.4 * smooth((k - at.mouth) / 0.8)));
    for (let i = 0; i < 5; i++) to(G.l0 + i, clamp01(gym.doors - i));
    to(G.get, near(at.get, 2.4) * 0.8 + 0.1);
    for (let i = 0; i < 5; i++) to(G.p0 + i, clamp01(gym.pairs - i));
    const pk = smooth((k - at.get - 0.2) / 0.8) * (1 - 0.6 * smooth((k - at.pass) / 1));
    for (let i = 0; i < 3; i++) to(G.s0 + i, pk * (gym.spot < 0 ? 0.8 : gym.spot === i ? 1.15 : 0.22));
    to(G.hallB, 0.35);
    to(G.wall, smooth((k - at.pkC) / 1.4));
    to(G.bench, 1); to(G.final, 0.35 + 0.65 * near(at.final, 1));
    const last = smooth((gym.lift - 0.15) / 0.5);
    to(G.bar, last); to(G.sign2, last);
    to(G.sign, signs[0].u.uOn.value, true);
  }

  function props(dt: number, blend: number) {
    eased.open += (gym.open - eased.open) * blend;
    set.shutter.pos.y = eased.open * 3.75;
    set.shutter.apply();

    // the bar falls in real time (it would look weightless tied to a slow scroll) and goes back up faster
    drop = gym.still ? gym.drop : clamp01(drop + (gym.drop ? dt / 1.5 : -dt / 0.8));
    const t = drop, rest = 0.27, high = 1.44;
    const hop = (a: number, b: number, h: number) => { const u = (t - a) / (b - a); return u > 0 && u < 1 ? 4 * u * (1 - u) * h : 0; };
    const y = gym.drop ? (t < 0.3 ? high - (high - rest) * (t / 0.3) ** 2 : rest + hop(0.3, 0.56, 0.2) + hop(0.56, 0.74, 0.07) + hop(0.74, 0.86, 0.02)) : rest + (high - rest) * smooth(1 - t);
    set.barbell.pos.y = y;
    set.barbell.pos.z = -19.85 + 0.35 * smooth(t / 0.3);
    set.barbell.rot.set(0, 0, dir * (0.12 * Math.sin(clamp01(t / 0.3) * Math.PI) + (hop(0.3, 0.56, 0.05) - hop(0.56, 0.74, 0.02))));
    set.barbell.apply();

    dusty = gym.drop && drop >= 0.3 && !gym.still ? Math.max(0, dusty) + dt : -1;
    chalk.material.uniforms.uT.value = dusty < 0 ? -1 : dusty;
    chalk.visible = dusty >= 0 && dusty < 3;

    const swing = 0.16 + 0.1 * near(at.rings, 1);
    set.rings.forEach((r, i) => { r.rot.set(Math.sin(time * 1.5 + i * 0.5) * swing, Math.sin(time * 0.7 + i * 2) * 0.35, Math.sin(time * 1.1 + i) * 0.05); r.apply(); });

    set.doors.forEach((d, i) => { const goal = clamp01(gym.doors - i); eased.doors[i] += (goal - eased.doors[i]) * (gym.still ? 1 : 1 - Math.exp(-dt * 4)); d.rot.y = -dir * smooth(eased.doors[i]) * 2.25; d.apply(); });
    set.phones.forEach((p, i) => { p.rot.set(-0.15, 0, i && eased.doors[3] > 0.5 ? Math.sin(time * 46) * 0.03 * Math.max(0, Math.sin(time * 2.6)) : 0); p.apply(); });
    set.pulses.forEach((p, i) => { const u = (time * 0.6 + i / 3) % 1; p.size = eased.doors[3] * (1 + u * 1.1) * (u < 0.94 ? 1 : 0); p.apply(); });
    eased.load += (gym.load - eased.load) * (gym.still ? 1 : 1 - Math.exp(-dt * 5));
    set.extra.forEach((e, i) => {
      if (i < 2) { e.pos.x = (-32.6 + (i ? 1 : -1) * (0.95 + (1 - smooth(eased.load)) * 0.5)) * dir; e.size = smooth(eased.load * 1.5); }
      else if (i === 2) { e.pos.y = 0.55 + (1 - smooth(eased.load)) * 0.5; e.size = smooth(eased.load * 1.5); }
      else { e.rot.y = Math.sin(time * 0.8) * 0.5 + eased.load * Math.PI * 2 * dir; e.size = 0.85 + eased.load * 0.25; }
      e.apply();
    });
    eased.lift += (gym.lift - eased.lift) * blend;
    set.lift.pos.y = 1.0 + 2.2 * smooth(eased.lift);
    set.lift.apply();
  }

  function screens() {
    for (const p of pictures) {
      p.u.uOn.value = level[p.g] * p.gain;
      const frame = p.loop === undefined ? null : gym.screens[p.loop];
      if (frame?.video && frame.id !== p.shown && p.plate!.upload(frame.video, scratch)) p.shown = frame.id;
      if (frame && p.shown < 0) p.u.uOn.value = 0;
    }
  }
  const scratch = new Vector2();

  function neons() {
    const t = gym.still ? 9 : time - born;
    const [a, b] = signs;
    a.u.uDraw.value = 1;
    a.u.uOn.value = strike(t * 1.6) * (0.94 + 0.06 * Math.sin(time * 31) * Math.sin(time * 7)) * 1.1;
    b.u.uDraw.value = smooth(gym.lift * 1.6 - 0.2);
    b.u.uOn.value = 1.1 * smooth(gym.lift * 4) * (0.95 + 0.05 * Math.sin(time * 29));
  }
  let born = -1;

  function look(dt: number) {
    const blend = gym.still ? 1 : 1 - Math.exp(-dt * 7);
    if (k < 0 || gym.still || Math.abs(gym.k - k) > 7) k = gym.k;
    else k += (gym.k - k) * blend;
    path[+tall](k, pose);
    const step = before.distanceTo(pose.eye);
    before.copy(pose.eye);
    speed += (Math.min(step / Math.max(dt, 1e-3), 4) - speed) * (1 - Math.exp(-dt * 5));
    walked += Math.min(step, 0.5);
    const gait = gym.still ? 0 : Math.min(speed / 1.6, 1);
    eased.mx += (gym.mx - eased.mx) * blend * 0.5;
    eased.my += (gym.my - eased.my) * blend * 0.5;
    const jolt = drop > 0.3 && drop < 0.6 && gym.drop ? Math.exp(-(drop - 0.3) * 22) * 0.035 * Math.sin(drop * 260) : 0;
    const idle = gym.still ? 0 : 1 - gait;
    camera.position.set(
      pose.eye.x + Math.sin(walked * 2.1) * 0.022 * gait + Math.sin(time * 0.5) * 0.03 * idle + eased.mx * 0.14,
      pose.eye.y + Math.abs(Math.sin(walked * 2.1)) * 0.04 * gait + Math.sin(time * 0.7) * 0.012 * idle - eased.my * 0.07 + jolt,
      pose.eye.z,
    );
    camera.lookAt(pose.look);
    camera.rotateZ(Math.sin(walked * 2.1) * 0.0035 * gait + jolt * 0.2);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    const e = camera.projectionMatrix.elements;      // the lens shift: the subject stands where the text is not
    e[8] = -pose.sx;
    e[9] = -pose.sy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    // the key light hangs over the subject, a little on the viewer's side
    shared.uKeyPos.value.set(pose.look.x * 0.72 + pose.eye.x * 0.28 + 1.6 * dir, 4.2, pose.look.z * 0.72 + pose.eye.z * 0.28 + 1.2);
    const key = 0.5 * smooth(gym.rows * 3 - 1.5) * (1 - 0.6 * smooth((k - at.turn) / 1));
    shared.uKey.value.setRGB(key, key * 0.95, key * 0.86);
    return blend;
  }

  const loaded: Texture[] = [];
  /** the prints further down the walk: one at a time, when the browser has nothing else to do */
  async function later(use: (u: { value: Texture }) => (t: Texture) => void) {
    for (const p of pictures) if (p.url && !p.reflect) { await idle(); await photo(p.url).then(use(p.u.uMap), () => { /* its frame stays dark */ }); }
  }

  return {
    host,
    scene,
    camera: flat,
    async prepare(renderer) {
      renderer.setClearColor(0x000000, 0);          // alpha = glow: an empty pixel does not glow
      [maps.light, maps.ceiling].forEach((t) => renderer.initTexture(t));
      maps.draw(renderer);
      renderer.setRenderTarget(null);
      // the surfaces and the poster: if the network is slow the gym opens without them, and they arrive prepared
      const use = (u: { value: Texture }) => (t: Texture) => { renderer.initTexture(t); u.value = t; loaded.push(t); };
      const first = Promise.allSettled([...surfaces(renderer, skins, shared.uEnv, use), ...pictures.filter((p) => p.reflect).map((p) => photo(p.url!).then(use(p.u.uMap)))]);
      await Promise.race([first, new Promise((r) => setTimeout(r, 2500))]);
      await prepareWorld(renderer, { world, camera, target, textures: [noise, black, white, flatNormal] });
      ready = true;
      void later(use);
    },
    ready: () => ready,
    update(now, ms) {
      const dt = Math.min(ms, 60) / 1000;
      if (!ready) return;
      if (born < 0) born = now;
      time = gym.still ? 0 : now;
      const fade = finish.material.uniforms.uFade;
      fade.value = Math.max(0, fade.value - dt / 0.6);
      if (gym.still && k >= 0 && gym.k !== k && cut === 0) { cut = 1; return; }      // first keep the view as it is now (prerender)
      if (cut) { cut = 0; fade.value = 1; }
      const blend = look(dt);
      neons();
      lights(blend);
      props(dt, blend);
      screens();
      for (const [name, g] of zones) { const r = SHOWN[name]; g.visible = !r || (k >= r[0] - 0.001 && k <= r[1]); }
      uTime.value = finish.material.uniforms.uTime.value = time;
    },
    prerender(renderer) {
      const before = renderer.getRenderTarget();
      maps.draw(renderer);
      if (cut) {
        last ??= new WebGLRenderTarget(2, 2);
        last.setSize(target.width, target.height);
        finish.material.uniforms.uLast.value = last.texture;
        renderer.setRenderTarget(last);
        renderer.render(world, camera);
      }
      renderer.setRenderTarget(target);
      renderer.render(world, camera);
      if (import.meta.env.DEV) Object.assign(window, { gymDraw: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } });
      renderer.setRenderTarget(before);
    },
    resize(width, height) {
      const W = host.clientWidth, H = host.clientHeight;
      camera.aspect = W / H;
      tall = W < H;
      target.setSize(width, height);
      finish.material.uniforms.uRes.value.set(width, height);
      finish.material.uniforms.uLod.value = Math.log2(height / 900);
      uPixels.value = height;
    },
    dispose() {
      world.traverse((o) => { if (o instanceof Mesh || o instanceof Points) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } });
      finish.geometry.dispose();
      finish.material.dispose();
      maps.dispose();
      [noise, black, white, flatNormal, ...loaded, ...pictures.flatMap((p) => p.plate?.texture ?? [])].forEach((t) => t.dispose());
      target.dispose();
      last?.dispose();
    },
  };
}
