/** Files of the gym act: surfaces (KTX2, Poly Haven), the reflected room (HDR), photos (webp). */
import { EquirectangularReflectionMapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, type ShaderMaterial, type WebGLRenderer } from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { Skin } from './kit';

type Use = (u: { value: Texture }) => (t: Texture) => void;

/** everything the solids sample: one promise per file */
export function surfaces(renderer: WebGLRenderer, skins: Record<Skin, ShaderMaterial>, env: { value: Texture }, use: Use): Promise<void>[] {
  const ktx = new KTX2Loader().detectSupport(renderer);
  const jobs = ([['floor', 'rubber'], ['brick', 'brick'], ['concrete', 'concrete']] as const).flatMap(([skin, file]) => [false, true].map(async (normal) => {
    const t = await ktx.loadAsync(`/media/tex/${file}${normal ? '-n' : ''}.ktx2`);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = normal ? NoColorSpace : SRGBColorSpace;
    t.anisotropy = 4;
    use(skins[skin].uniforms[normal ? 'uNor' : 'uTex'] as { value: Texture })(t);
  }));
  void Promise.allSettled(jobs).then(() => ktx.dispose());
  return [...jobs, new HDRLoader().loadAsync('/media/img/gym-env.hdr').then((t) => {
    t.mapping = EquirectangularReflectionMapping;
    t.wrapS = RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.needsUpdate = true;
    use(env)(t);
  })];
}

/** a photo of public/media/img, decoded off the main thread; display space, top row first (the shader reads v = 1 − y) */
export async function photo(name: string) {
  const blob = await (await fetch(`/media/img/${name}.webp`)).blob();
  const t = new Texture(await createImageBitmap(blob, { colorSpaceConversion: 'none' }));
  t.flipY = false;
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
