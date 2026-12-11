import { Color, LinearFilter, NoColorSpace, Texture, type Vector2 } from 'three';

/** Reads a semantic colour token as a three.js Color (display space, no conversion) — no hex in shaders. */
export function token(name: string, scope: Element, mixWith?: [string, number]) {
  const probe = document.createElement('i');
  probe.style.color = mixWith
    ? `color-mix(in srgb, var(${name}) ${mixWith[1]}%, var(${mixWith[0]}))`
    : `var(${name})`;
  scope.append(probe);
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.fillStyle = getComputedStyle(probe).color;
  ctx.fillRect(0, 0, 1, 1);
  probe.remove();
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return new Color().setRGB(r / 255, g / 255, b / 255);
}

/**
 * A texture that shows footage (motion/loops.ts · motion/reel.ts):   const plate = videoPlate();
 *   in update():  if (id !== shown && plate.upload(video, uniforms.uSize.value)) shown = id;
 * Upload only when the frame id changed (requestVideoFrameCallback). Only a video that has NEVER decoded a frame is
 * skipped (an empty upload — Firefox: "uploading zeros"; retry on the next tick), once per video. After that readyState
 * is not checked: it drops below 2 during every seek, and the reel seeks again only after the last presented frame had
 * one tick to be drawn. An act that shows footage sets `ratio: { max: 2, min: 1 }` (1:1 sampling, never below).
 */
export function videoPlate() {
  const texture = new Texture();
  texture.flipY = false;                                  // frames arrive top-down; the shader reads v = 1 − y
  texture.premultiplyAlpha = false;
  texture.colorSpace = NoColorSpace;                      // display space: footage in → footage out
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  // flagged as a video texture, three uploads it with texImage2D: Chromium's GPU copy of a <video> frame (~3 ms at
  // 1080p). A plain texture goes through texStorage2D + texSubImage2D, a CPU path there (~36 ms per frame).
  // update() is three's per-render hook for videos: a no-op, the act uploads by itself on a new frame.
  Object.assign(texture, { isVideoTexture: true, update() {} });
  const decoded = new WeakSet<HTMLVideoElement>();
  return {
    texture,
    upload(video: HTMLVideoElement, size: Vector2) {
      if (!decoded.has(video)) {
        if (video.readyState < 2) return false;
        decoded.add(video);
      }
      texture.image = video;
      texture.needsUpdate = true;
      size.set(video.videoWidth || 16, video.videoHeight || 9);
      return true;
    },
  };
}
