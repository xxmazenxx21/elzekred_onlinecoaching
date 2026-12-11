/**
 * The prepare step — call it from an act's `prepare(renderer)`. Everything the GPU needs goes up BEFORE the host shows
 * the canvas (the stage waits for `prepare`), so nothing uploads or compiles in the middle of a scroll:
 *   1 · `initTexture` for every texture (a first use mid-frame would upload it right there)
 *   2 · compile with the act's render target bound (the programs then match the real draw)
 *   3 · one draw of the whole world, culling off, into a 1×1 target: every geometry buffer reaches the GPU
 * Make objects that start hidden `visible = true` before calling it and hide them again after.
 */
import { WebGLRenderTarget, type Camera, type Object3D, type Scene, type Texture, type WebGLRenderer } from 'three';

export async function prepareWorld(
  renderer: WebGLRenderer,
  { world, camera, target, textures = [] }: { world: Scene; camera: Camera; target: WebGLRenderTarget; textures?: Texture[] },
) {
  textures.forEach((t) => renderer.initTexture(t));
  renderer.initRenderTarget(target);

  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const compiling = renderer.compileAsync(world, camera);      // non-blocking (KHR_parallel_shader_compile)
  renderer.setRenderTarget(before);
  await compiling;

  const warm = target.clone();                                 // same format and samples as the real target …
  warm.setSize(1, 1);                                          // … one pixel
  const culled: Object3D[] = [];
  world.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
  renderer.setRenderTarget(warm);
  renderer.render(world, camera);
  renderer.setRenderTarget(before);
  warm.dispose();
  culled.forEach((o) => { o.frustumCulled = true; });
}
