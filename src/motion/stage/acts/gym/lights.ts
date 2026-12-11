/**
 * All the light in the gym. A lamp is a soft blob in the LIGHT MAP — a small picture of the gym from above that every
 * surface reads — a strip is a bright bar in the CEILING MAP, which reflections read. Both are redrawn every frame in
 * one draw call each, so every lamp has its own dimmer (its group's level).
 */
import {
  AdditiveBlending, BufferAttribute, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter,
  Mesh, OrthographicCamera, Scene, ShaderMaterial, Vector4, WebGLRenderTarget, type IUniform, type WebGLRenderer,
} from 'three';
import { mapFragment, mapVertex } from '../../shaders/gym.glsl';

/** the dimmers: an index into `level`. 0 = always on. */
export const G = {
  on: 0, street: 1, row1: 2, row2: 3, row3: 4, row4: 5, row5: 6, row6: 7, poster: 8, sign: 9, base: 10, hybrid: 11, athlete: 12, rack: 13,
  rings: 14, corridor: 15, l0: 16, l1: 17, l2: 18, l3: 19, l4: 20, get: 21, p0: 22, p1: 23, p2: 24, p3: 25, p4: 26, s0: 27, s1: 28, s2: 29,
  hallB: 30, wall: 31, bench: 32, final: 33, sign2: 34, bar: 35, pulse: 36, tv: 37,
} as const;
export const GROUPS = 38;

/** the rectangle of floor the maps cover (LTR): x −38…14, z −60…14 */
const X0 = -38, X1 = 14, Z0 = -60, Z1 = 14;
export const mapBox = (dir: 1 | -1) => new Vector4(dir > 0 ? X0 : -X1, Z0, 1 / (X1 - X0), 1 / (Z1 - Z0));

export type Rgb = readonly [number, number, number];
export interface Lamp { g: number; x: number; z: number; sx: number; sz: number; c: Rgb; gain: number; hard?: boolean }

export function lightMaps(lamps: Lamp[], strips: Lamp[], dir: 1 | -1, uLevel: IUniform<Float32Array>) {
  const box = mapBox(dir);
  const lightTarget = new WebGLRenderTarget(208, 296, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  const ceilTarget = new WebGLRenderTarget(256, 384, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const pass = (list: Lamp[], hard: number) => {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = list.length;
    g.setAttribute('iBox', new InstancedBufferAttribute(Float32Array.from(list.flatMap((l) => [l.x * dir, l.z, l.sx, l.sz])), 4));
    g.setAttribute('iTint', new InstancedBufferAttribute(Float32Array.from(list.flatMap((l) => [...l.c.map((c) => c * l.gain), l.g])), 4));
    const mesh = new Mesh(g, new ShaderMaterial({
      vertexShader: mapVertex, fragmentShader: mapFragment, uniforms: { uLevel, uMapBox: { value: box }, uHard: { value: hard } },
      defines: { GROUPS }, transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false,
    }));
    mesh.frustumCulled = false;
    const scene = new Scene();
    scene.add(mesh);
    return { scene, mesh };
  };
  const a = pass(lamps, 0), b = pass(strips, 1);
  return {
    light: lightTarget.texture,
    ceiling: ceilTarget.texture,
    box,
    draw(renderer: WebGLRenderer) {
      renderer.setRenderTarget(lightTarget);
      renderer.render(a.scene, flat);
      renderer.setRenderTarget(ceilTarget);
      renderer.render(b.scene, flat);
    },
    dispose() {
      [a, b].forEach(({ mesh }) => { mesh.geometry.dispose(); mesh.material.dispose(); });
      lightTarget.dispose();
      ceilTarget.dispose();
    },
  };
}
