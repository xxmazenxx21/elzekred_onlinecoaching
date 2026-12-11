# Motion — Scene Contracts, Patterns & Page Storyboard

Scenes: `src/motion/scenes/<name>.ts`, opted in with `data-scene="<name>"`.

## Scene contracts

### preloader — logo intro (home only, first visit per session)

Rendered by `BaseLayout` when the page passes `preloader`. Draws `.mark-line`, settles `.mark-shape`, lifts the curtain,
dispatches `site:intro-done`. A new logo only has to keep those two classes.

### image-sequence — `ImageSequence.astro`

```html
<ImageSequence name="clip" frames={140} mobile="clip-m" mobileFrames={70} label="…">
  <p class="seq__caption" data-at="0.14">…</p>
  <p class="seq__caption" data-at="0.5">…</p>
</ImageSequence>
```

Pinned; scrolling plays the footage frame by frame; the captions take turns from their `data-at`.

### gym — the director of the one 3D act (`scenes/gym.ts` → `bridge.gym` → `acts/gym/`)

`.world` (views/HomePage.astro) stacks the first still (z 0) → sticky canvas (z 1) → sections (z 2). Every `[data-stop]`
element holds the camera at its stop while it is read; between stops the camera walks (`gym.k`, a float along `WALK`).
A new stop = a name in `bridge.ts` `WALK`, a view in `acts/gym/path.ts`, a `data-stop` in the markup.

## Patterns worth copying

| Need | Do |
| ---- | -- |
| One 3D world behind the whole page | a sticky host (`position: sticky; height: 100lvh`) + a body pulled over it (`margin-block-start: -100lvh`, reset under `html:not(.js)`); a "thread" scene on the host only measures which `[data-shot]` section the middle of the screen is in and writes `shot = index + progress` to the bridge → one camera pose per section |
| A section that holds several steps | a tall block per step (150–250lvh), its card sticky, held by `opacity`; the outgoing card is gone before the next arrives |
| A list of stops (results, plans, steps) | a rest per item: staircase progress in the bridge (`stop` = 0…n−1, fractions = moving) |
| Two acts on one page | build the second in idle time after the stage boots; share geometry / materials; meet on the same flat colour |
| Media that opens to full screen | `clip-path: inset(18% 22% round 28px)` → `inset(0)`, inner scale 1.15 → 1, text after 60% |
| A drawn moment that plays with scroll | one paused timeline per item, its `progress` set by the section's ScrollTrigger |
| Numbers that count up | once, on enter; the final number is in the HTML (no JS, screen readers) |
| Still for the css tier | render the act (site-media §5), `data-src` below the fold, loaded only when the canvas is not painting |
| LCP with a full-bleed hero | phones get the still full screen behind the text, so the text is the largest paint |

## Page storyboard

See `docs/gym-walkthrough-treatment.md`.
