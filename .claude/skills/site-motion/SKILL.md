---
name: site-motion
description: The site's animation system — GSAP + ScrollTrigger + Lenis, the data-attribute motion API, scenes, the shared three.js stage (acts, bridge, prepare step), the media toolkit (background video, scroll-driven video, image sequences, Lottie, mouse depth layers), RTL/Arabic rules, the quality policy (full experience for every visitor) and performance rules. Use for ANY animation, scroll effect, transition, hover or micro-interaction, 3D, or motion bug on this website.
---

# Motion System

Code = source of truth: `src/motion/**` + `src/components/{BgVideo,ImageSequence,Lottie,Preloader}.astro`.
Working example of the whole chain: `scenes/bar.ts` → `stage/bridge.ts` → `stage/acts/bar.ts`.
`reference.md` = scene patterns + the page storyboard. Step-by-step recipes: `docs/starter-notes.md`.
Media sourcing / optimizing = skill **site-media**.

## Direction

Apple-product-page techniques: scroll-driven footage, media that expands to full screen, sticky full-bleed media, a
real-time 3D layer, huge staged type. Calm, confident, smooth. Entrances `expo.out` 0.8–1.4 s · scrubbed scenes `none` ·
UI feedback 0.2–0.3 s. One orchestrated moment per section — never a fade-up on every element.

**Creative freedom:** the goal is a jaw-dropping, Awwwards-level experience. You are free to create your own animations,
scenes, shaders and 3D acts, and to source your own footage, models and textures. Only rule for external files: a clear
free license (**site-media**) + a row in `docs/media-credits.md`.

## Wiring (already in place)

1. `BaseLayout` `<head>` boot script: adds `.js`, adds `.intro-seen` (intro already played this session).
   Failsafe: at `DOMContentLoaded` it removes `.js` if the motion module never ran (`html.motion-boot` missing —
   download failed, script error, no ES modules). Module scripts always run before that event, so it can never
   fire on a healthy browser, however slow the network.
2. `base.css` hides ONLY what JS reveals: `.js [data-reveal] / [data-split] / [data-intro]`.
3. `initForms(); initMotion();` → `env = { rtl, dir, desktop, tier }`, Lenis on `gsap.ticker` (always),
   globals, then every `[data-scene]` lazy-loaded in DOM order, then `ScrollTrigger.refresh()`.
   `env.tier` = `full | css` (also on `<html data-tier>`): `css` ONLY when WebGL2 is unavailable, or later when
   the context is lost. `env.desktop` (≥ 1024px + a mouse) gates pointer-only effects, never quality.

## Quality policy (CLAUDE.md)

Every visitor gets the same full experience at the highest quality, on every device. No `env.reduce`, no
`prefers-reduced-motion` / `saveData` / cores / memory / GPU-name / "mobile" branch, no `setQuality`, no
"lite" variant of a scene, shader or act, no motion toggle. The css fallback exists only without WebGL, and
even there every GSAP scene and Lenis run. Smoothness = the stage's dynamic render scale only.

## Global data-* API (globals ignore anything inside a [data-scene])

| Attribute / element | Effect | Notes |
| ------------------- | ------ | ----- |
| `data-reveal` = up · fade · scale · clip | enters once at 85% in view | use sparingly |
| `data-split` = words · lines | words / lines rise from a mask | NEVER chars (Arabic) |
| `data-intro` | hidden until its scene reveals it on load | hero headline only |
| `data-draw` · `data-draw="scrub"` | SVG stroke draws once / with scroll | |
| `data-parallax="0.15"` | drifts on scroll | desktop |
| `data-depth="0.4"` (inside `[data-depth-scene]`) | layer moves opposite to the mouse × depth | desktop |
| `data-magnetic` | leans toward the pointer | desktop |
| `data-spotlight` | soft light follows the pointer | desktop |
| `<video data-bgvideo>` (via `<BgVideo>`) | plays only while ≥ 25% visible, pauses otherwise | |
| `[data-lottie]` (via `<Lottie>`) | loads near viewport; modes loop · once · hover · scrub | |
| `.site-header` | hide on scroll down / show on up / solid after 80px | |

## 3D layer — `src/motion/stage/` (three.js + GLSL)

- **One renderer + one canvas per page** (`stage.ts`). Scenes never create their own. Each idea that draws is one
  **act** (`acts/*.ts`: `host`, `scene`, `camera`, `ready`, `update`, `resize`, `dispose`, optional `prepare`,
  `prerender`, `ratio`). One act may serve a whole page: a host that CSS keeps on screen (sticky) behind several
  sections is calmer than many small acts.
- **Scenes and acts talk through `bridge.ts`** (one plain object per act): scenes own scroll and write numbers; the act
  reads them every frame. **Scenes never import three.** Make the bridge values a pure function of the scroll
  position, so everything reverses.
- **The prepare step** (`prepare.ts` → `prepareWorld`): everything the GPU needs goes up BEFORE the host shows the
  canvas, never mid-scroll — `initTexture` for every texture, compile with the act's render target bound (the
  programs then match the real draw), then one draw of the whole world, frustum culling off, into a **1×1 render
  target** (uploads every geometry buffer). Objects that start hidden are made visible for that draw. `ready()` is
  false until it resolves.
- **Hand-off between acts**: the canvas moves into the host of the act that is MOST visible. While it paints there the
  host has `.is-drawing` — hide the section's DOM media with CSS on that class; when the canvas leaves, the DOM version
  is back (`near.ts keepDrawn` keeps it hidden if a cross-fade back would decode images mid-scroll). Two neighbouring
  acts meet on the same flat colour so the swap cannot be seen.
- **Adding an act** from a scene: `addAct(env, async () => (await import('../stage/acts/x')).createX(host))`, inside a
  `ScrollTrigger` `once` at `top 250%` when the section is below the fold. Host: `<div class="stage-host"
  aria-hidden="true">`. `addAct` does nothing on the css tier, and a failing act never breaks the page.
- **Lazy**: three.js is imported only after the visitor's FIRST INTERACTION (pointer move, touch, wheel, key, scroll).
  Shaders compile with `compileAsync`. This keeps the heaviest work out of page load; until then the DOM version shows.
- **Solid 3D**: the shared renderer has NO depth buffer. Models that need depth are drawn into the act's OWN
  `WebGLRenderTarget` (depth, MSAA, half-float if it blooms) in `prerender(renderer)`; its `scene` is one full-screen
  finish pass. Still one renderer. Flat layers: fix draw order with `renderOrder` + `depthTest: false`.
- **Bloom without an extra pass**: give that target mipmaps (`generateMipmaps`, `LinearMipmapLinearFilter`) and take a
  few `textureLod` taps in the finish shader.
- Colours: our own shaders work in display space (token colour in → same colour out); read them with `token()`
  (`acts/util.ts`), no hex in shaders. three's built-in materials and a `scene.background` drawn straight to the canvas
  are colour-managed: give them `color.convertSRGBToLinear()` (inside an own render target nothing is converted).
- Photo textures: `createImageBitmap(img, { imageOrientation: 'flipY' })` + `texture.flipY = false` — an `<img>`
  reports its layout size and breaks the upload on small screens. Reuse the section's own `<img>` (no second download).
- Budget per act: ≤ 60 draw calls; repeated parts are `InstancedMesh`es; motion in the vertex shader.
- **One loop**: rendering runs on `gsap.ticker`; it stops when the host is off screen or the tab is hidden.
- **Two states only** (`tier.ts`): `full` = any browser with WebGL2 · `css` = no WebGL2, or the context was lost.
  Dev: force with `?tier=full|css`.
- **Dynamic render scale** (`stage.ts`) — the ONLY runtime adaptation: canvas pixel ratio from
  `min(devicePixelRatio, 1.5)` down to 0.75 in 0.125 steps, one decision per 60 rendered frames, judged by the
  MEDIAN frame gap. Slower than 22 ms → try one step down, keep it only if frames get ≥ 10% faster (otherwise
  the cause is not the GPU — a 30 fps Energy Saver cap, a busy main thread — so the full ratio comes back and is
  held). Faster than 18 ms → one step up; in between, below the top, it re-tries a step up every 8 windows.
  The canvas carries `data-ratio` (QA). Acts get the new size through `resize(width, height)`.
- **Context lost** → dispose, `env.tier = 'css'`, every section shows its DOM version; all GSAP scenes keep
  running. Slowness NEVER does this.
- **Dispose** on `pagehide`: geometries, materials, textures, `renderer.dispose()`, `forceContextLoss()`.
- **No text inside 3D.** The canvas is `aria-hidden` and carries no content: the page is complete with it removed.

## Footage in the stage

- **Loops that play** → `loops.ts` (`new Loops([...])`, `want(owner, play, preload)`): at most two play, the rest pause;
  never seeked by scroll.
- **Video driven by scroll** → `reel.ts` (`new Reel([...])`, `load`, `seek`, `get`). It eases to the wanted time, PLAYS
  forward (0.25–4×) so a forward scroll shows every frame, and seeks only backwards or on jumps — one seek in flight,
  the newest target wins. Encode recipe (GOP 2–4, 1080p, 20 fps): **site-media** §5.
- **Upload a frame only when there is a new one**: `requestVideoFrameCallback` bumps a frame id; the act compares ids.
- **`readyState` guard ONLY before the first frame** (`videoPlate().upload`): a video that has never decoded would
  upload zeros (Firefox). After that do NOT check it: it drops below 2 during every seek, and skipping those frames
  freezes the picture.
- Draw footage 1:1: the act sets `ratio: { max: 2, min: 1 }`, linear filter, no mipmaps, no full-frame blur, no heavy tint.
- iOS shows seeked frames only once the video has played (muted inline): the reel does play → pause first.
- css tier / before WebGL draws: the same videos on a 2D canvas at the device pixel ratio (`paintCover`). No JS: posters.

## Media components

- **`BgVideo.astro`** — `name` (→ `/media/video/<name>.webm|.mp4|-poster.webp`), `mobile` (lighter variant name), `eager`
  (first screen only), `focus`. The poster is a real `<img>` (LCP, no JS); the `<video preload="none">` fades in once
  it plays. Loads near the viewport, plays at ≥ 25% visible. Text on top: dark gradient overlay, never raw.
- **`ImageSequence.astro`** — `name`, `frames`, `mobile` + `mobileFrames` (or `mobileStep`), `focus`, `label`. Captions in
  the slot: `<p class="seq__caption" data-at="0.25">`. Frames are fetched as Blobs, 3 at a time, once the section is
  near; a sliding window (±12 desktop, ±8 phone) is decoded off the main thread with `createImageBitmap(blob)`. Pins:
  desktop `+=300%`, phone `+=180%`. Keep frames ≤ 1280px wide. No JS: frame 1 + every caption.
- **`Lottie.astro`** — `src`, `mode` loop · once · hover · scrub, `label`. lottie-web is imported only near the viewport.
- **`Preloader.astro`** + `scenes/preloader.ts` — the logo intro, first visit per session. It animates the two part
  classes of `assets/logo/mark.svg`; dispatches `site:intro-done` (`config.ts introDone()`).

## Sticky screens — the pattern to copy

A tall section, a `position: sticky; top: 0; height: 100lvh` view inside it, and ONE scrubbed timeline
(`trigger: section, start: 'top top', end: 'bottom bottom'`). The scene adds `.is-scrub` to the root; the tall / sticky
layout lives under that class (or `.js`), so without JS the section is plain flow.
- Prefer this over `pin`. Text near the bottom: pad by `100lvh - 100svh` (the mobile browser bar).
- Let content REST: map scroll to progress with plateaus, so each state holds before the next one.
- State that scroll hides is faded with `opacity` (never `autoAlpha`): it stays in the accessibility tree; toggle
  `pointer-events` with an `.is-active` class and scroll a focused link's card into place.
- Headings: `SplitText` words with `mask: 'words'`, `wordsClass: 'w'` (base.css gives `.w-mask` room for Arabic marks).
- A second layout for small / short screens goes in `gsap.matchMedia()` and flips a class.
- Heavy set-up far below the fold: `near.ts whenNear` / `idle`.

## Writing a new scene

```ts
// src/motion/scenes/my-scene.ts — markup: <section data-scene="my-scene">
import { gsap } from 'gsap';
import type { Scene } from '../index';

const scene: Scene = (root, env) => {
  const q = gsap.utils.selector(root);
  // no reduced-motion / device branch here: every visitor gets the scene (quality policy)
  root.classList.add('is-scrub');
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
  })
    .fromTo(q('.item'), { opacity: 0, x: 80 * env.dir }, { opacity: 1, x: 0 });
};
export default scene;
```

## Rules (non-negotiable)

1. Animate only `x, y, scale, rotation, opacity / autoAlpha`, `clip-path`, SVG strokes, canvas frames.
   Never width / height / top / left / margin (exception: accordion `height: 'auto'`).
2. CSS-hidden elements: animate with `fromTo` / `to` ending at `autoAlpha: 1`, never `gsap.from()`.
3. Never put a CSS `transform` on an element GSAP animates — wrap it.
4. Arabic: split by words or lines only. Never chars.
5. RTL: horizontal values × `env.dir`. Logos, photos and videos never mirror (a 3D framing may).
6. Quality policy: every visitor gets the full motion and 3D. Never read `prefers-reduced-motion`, saveData,
   cores, memory or the GPU name; no quality tier, no motion toggle. The only fallback is the css tier.
7. Mobile (< 1024px or touch): pins ≤ `+=180%` (sequences) / `+=100%` (others); no depth, magnetic, spotlight (they
   need a mouse); media at the right size for the screen (same look) — never a cheaper scene, shader or act.
8. At most **3 pinned scenes** on the page, only while scrolling stays smooth; prefer CSS sticky + a scrubbed
   ScrollTrigger. Never animate the pinned element itself — animate its children.
9. One RAF loop (`gsap.ticker`) — WebGL rendering included. No custom `requestAnimationFrame` loops, no
   `scroll` listeners.
10. Selectors scoped to the scene root. No global selectors in scenes.
11. `markers: true` only while developing.
12. Text and buttons readable in their final state within ~1.2 s. The LCP text (hero lead + buttons) is NEVER hidden by
    JS / CSS: stage only the headline (`data-intro` on the `<h1>`), move the rest with transforms only.
13. Images: animate a wrapper, not the `<img>`. Always width / height. Below-the-fold media lazy.
14. After layout changes call `ScrollTrigger.refresh()`.
15. Test with DevTools CPU 4× (`node scripts/qa-fps.mjs <url> 4`). If a section stutters, make it cheaper for EVERYONE
    (fewer frames, smaller frames, a smarter shader) — never a per-device variant.
16. ScrambleText only on Latin text. All other GSAP plugins are allowed; register only what a page uses.
17. 3D never carries content: no text in the canvas, and the page must be complete with the canvas removed.
18. Text over footage or the canvas always sits on a dark DOM scrim (AA on the brightest frame).

## Test checklist (whenever motion or media changed)

- [ ] Chrome, Safari (macOS + iOS), Firefox, Chrome on a mid-range Android.
- [ ] Arabic `/` and English `/en/`.
- [ ] `node scripts/qa-policy.mjs` on the production preview — OS reduce-motion ON + saveData + CPU 4× + 30 fps cap →
      tier `full`, the canvas draws, every scene, video and Lenis run; only the render scale (`data-ratio`) may drop.
- [ ] JS disabled → content + first frames / posters visible, no preloader.
- [ ] Resize desktop ↔ mobile → no broken pins; mobile media variants load.
- [ ] Nothing below the fold loads before you scroll near it (`node scripts/qa-weight.mjs`).
- [ ] `?tier=full`, `?tier=css` — `node scripts/qa-shots.mjs out/` shoots both, plus OS reduce-motion ON.
- [ ] No console errors; no long tasks > 50 ms while scrolling.
