# Starter notes

What this repo starts with, how to extend it, how to run QA. Rules: `CLAUDE.md`. Motion API: the **site-motion** skill.

## What is here

| Part | Files |
| ---- | ----- |
| Page shell | `src/layouts/BaseLayout.astro` · `src/components/{Header,Footer,Logo,Preloader,WhatsAppFloat}.astro` |
| Utility components | `src/components/{BgVideo,ImageSequence,Lottie}.astro` (ready, not used by the page yet) |
| Facts + navigation | `src/data/offer.ts` (contact, prices, durations, flags) · `src/lib/site.ts` (name, URL, nav) · labels in `src/i18n/{ar,en}.json` |
| Forms | `src/lib/forms.ts` (validation, URL prefill, `TODO(endpoint)`) — its messages go into `i18n` with the first form |
| Design tokens | `src/styles/tokens.css` (brand palette) · `src/styles/base.css` |
| Motion engine | `src/motion/index.ts` (entry) · `smooth-scroll.ts` (Lenis) · `globals/` (data-* attributes) · `near.ts` |
| Footage engine | `src/motion/loops.ts` (loops that play inside the stage) · `reel.ts` (video driven by scroll, not used yet) · `videoPlate()` in `stage/acts/util.ts` |
| 3D stage | `src/motion/stage/{stage,index,tier,bridge,prepare}.ts` · `acts/` · `shaders/` |
| The page | `src/views/home/*` · director `scenes/gym.ts` · act `stage/acts/gym/` + `shaders/gym.glsl.ts` · storyboard `docs/gym-walkthrough-treatment.md` |
| QA | `scripts/qa-*.mjs` |

Floating WhatsApp button: number in `src/data/offer.ts`, flag `features.whatsappFloat` in `src/lib/site.ts`.

## How the pieces talk

```
scroll ──► scene (src/motion/scenes/x.ts) ──writes numbers──► stage/bridge.ts ──read every frame──► act (stage/acts/x.ts)
           owns DOM + ScrollTrigger                            plain object, no three                 draws on the shared stage
```

A scene never imports three. An act never reads scroll. One renderer and one canvas per page: the canvas moves into the
`.stage-host` that is most visible, and that host gets `.is-drawing` while it paints.

## Add a section

1. Create `src/views/home/MySection.astro` with a `lang` prop; add it to `src/views/HomePage.astro`.
2. Strings: the same keys in `src/i18n/ar.json` and `en.json` (`npm run check` fails if they differ), or `{ ar, en }` in the view.
3. Simple motion: data-* attributes only (`data-split`, `data-reveal`, `data-draw="scrub"` …) — see `views/home/Get.astro`.
4. It must read well with JavaScript off and with `?tier=css`.

## Add a scene

1. `src/motion/scenes/my-scene.ts` exports a default `Scene`; opt in with `<section data-scene="my-scene">`. It becomes a
   lazy chunk automatically. The globals skip everything inside a `[data-scene]`: the scene owns its elements.
2. Hold the screen with CSS `position: sticky` + ONE scrubbed ScrollTrigger (copy `scenes/flex.ts`), not with a pin.
   Put the tall / sticky layout under `.js` or `.is-scrub`, so without JavaScript the section is plain flow.
3. Add `.is-scrub` to the root (QA looks for it). Horizontal values × `env.dir`. No device branches. `env.reduce` (the OS asks for
   reduced motion): return early, leaving the composed state.

## Change the gym

| To change | Edit |
| --------- | ---- |
| where the camera stands at a section | `acts/gym/path.ts` (`WIDE` / `TALL`) |
| when it gets there | the section's `data-stop` + `measure()` in `scenes/gym.ts` |
| rooms, equipment, lamps, pictures | `acts/gym/layout.ts` (metres; x is mirrored for RTL) |
| which lamps are on | `lights()` in `acts/gym/index.ts` (groups: `lights.ts` `G`) |
| what moves (shutter, bar, lockers, plates) | `props()` in `acts/gym/index.ts`, driven by `bridge.gym` |

After a visible change, re-shoot the stills `public/media/img/gym-*.webp` (no-WebGL / no-JS page) at 1600 × 900 and 780 × 1300.

## Add an act

1. **Bridge**: export one commented object in `stage/bridge.ts` (`export const mine = { progress: 0 }`).
2. **Act**: copy the structure of `stage/acts/gym/index.ts` → `acts/mine.ts`, shaders in `stage/shaders/mine.glsl.ts`. Colours through
   `token('--color-…', host)`. Solid 3D → own render target in `prerender`; flat footage → `scene` draws directly
   (then also set `ratio: { max: 2, min: 1 }` and use `videoPlate()`).
3. **Prepare**: call `prepareWorld(renderer, { world, camera, target, textures })` in `prepare`. It uploads the textures
   (`initTexture`), compiles with the target bound and draws once into a 1×1 target; `ready()` returns true only after it.
4. **Register** from the scene; below the fold do it when the section is near:

   ```ts
   ScrollTrigger.create({
     trigger: root, start: 'top 250%', once: true,
     onEnter: () => addAct(env, async () => (await import('../stage/acts/mine')).createMineAct(host)),
   });
   ```

5. **Host**: `<div class="stage-host" aria-hidden="true">` in the view, plus a DOM version (still, poster or CSS) that hides
   on `.stage-host.is-drawing`. No text in the canvas; text sits on a dark scrim.

## Run QA

Needs a Chromium browser with a GPU. No Google Chrome installed: set `QA_CHROME` to any Chromium, e.g.
`export QA_CHROME=$(ls ~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome | tail -1)`.

```bash
npm run check && npm run build

# dev server (the ?tier= switch exists only in dev)
npm run dev
node scripts/qa-shots.mjs out/            # AR/EN · desktop/phone/360 · WebGL + css tier · OS reduce-motion · no JS

# production preview
npm run preview -- --port 4322
node scripts/qa-policy.mjs                # saveData + CPU 4× + 30 fps cap → full experience; *-reduce runs → static composed frames
node scripts/qa-weight.mjs                # bytes: initial / after interaction / after scrolling
node scripts/qa-fps.mjs http://localhost:4322/ 4
```

Write screenshots outside the repo (or delete them after): `out/` is not gitignored.
