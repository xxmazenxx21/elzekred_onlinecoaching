# Home — creative treatment: «جوّه الجيم — Inside the Gym»

One camera, one gym, the whole page. Scrolling is walking: from the street, under a rising shutter, through the coach's
night gym, to a pull-up bar that rises under one spotlight. The DOM floats over it on dark panels and never moves the
camera by itself. (v1 «البار» = git tag `v1-bar`.)

## How it works

```
scroll ─► scenes/gym.ts ("the director": which stop, how far) ─► bridge.ts `gym` ─► acts/gym (camera, lights, props)
          scenes/{hero,flex,journey,packages,final}.ts write the props of their own section (shutter, drop, doors, spots, lift)
```

- **One act, one host.** `.world__host` is `position: sticky` behind the whole page. 0 ScrollTrigger pins; CSS sticky holds in
  hero, who, flex, journey, get, finale.
- **The walk** (`bridge.ts WALK`) is a list of stops and via points. `gym.k` is the position in that list as a float. Two
  CatmullRom curves (eye and target) pass through every point. Between stops `k` is eased (accelerate, walk, slow
  down); at a stop it *settles*: only a slow drift while the text is read. A small head-bob follows the walking speed.
- **Framing** = a lens shift, not a different path: the subject stands where the text is not. Screens wider than tall: text at the start
  side, subject at the end side. Taller than wide: text at the bottom, subject in the upper half, wider lens.
- **RTL**: the whole gym is built mirrored (x × `env.dir`), so walking "forward" turns the reading way and the text side is
  always free. Photos, videos and the logo are never mirrored.

## Plan (metres, LTR; z is negative inward)

```
        x −36        −21      −8          0          8
 z   0    ·            ·       ┌──────[shutter]──────┐   street, neon ZK above the door
                               │ racks     │  BASE platform    (z −7)
                               │ bags      │  HYBRID turf      (z −12)
 z −17                         │ RINGS rig │  ATHLETE tatami   (z −17)
          ┌────────────┬───────┤         RACK (z −20)│
 z −22    │ dumbbells ◄──── locker corridor ◄────────│
 z −24    │ (get)      ├───────┴───── huge poster ───┘   hall A, 6 m high
          │  ▣   ▣   ▣ │  three platforms (z −36)
 z −44    ├─ brick wall: mirrors, frames ─┐ passage
          │   FINALE rig (−28, −55)  │ bench area (−24, −50)
 z −58    └── neon ZK ───────────────┘
```

## Storyboard

| # | `k` stop | Camera (eye → target) | Lights | What moves | DOM + scrim | Phone |
| - | -------- | --------------------- | ------ | ---------- | ----------- | ----- |
| 1 | `out` | street, 10 m back, looks at the door | neon only, one street pool | neon ZK: strokes draw on, flicker, glow | H1, copy, CTAs at the start side; gradient scrim | door in the upper half, copy in the lower half |
| 1 | `door` via → `hall` | walks under the shutter | ceiling rows 1→6 switch on front to back; poster lightbox last | shutter rolls up, cold light floods the street; copy fades out | hero copy leaves; the reveal is full-bleed | same |
| 2 | `base` `hybrid` `athlete` | walks down the hall, body turned to the end side | the zone of the card on screen goes to full, the others dim | TV loop; sled, rower, ladder | one sticky card at a time, start side, 88 % ink panel | card at the bottom |
| 3 | `rack` | straight on, poster glowing behind | rack spot | **the loaded bar drops**: fall, two bounces, plates, chalk burst, camera jolt | title A at the start side on a scrim, the bar at the end side; «بتقع» falls with the bar | title below the bar, wider lens |
| 3 | `rings` | turns to the rings rig | rings spot | rings swing, bands stretch | title B | same |
| 4 | `mouth` via → `l0…l4` | down the locker corridor, sideways | corridor strip + one lamp per locker | doors swing open one by one: phone glow · laptop · clipboard · pulsing phone · scale | one sticky step at a time | step at the bottom |
| 5 | `exit` via → `get` | into room B, to the dumbbell rack | a pair per item turns volt | — | list panel, start side; each item lights with its pair | panel at the bottom |
| 6 | `pkA` `pkB` `pkC` | three platforms, centred | 3 spotlights; hover / visible card gets the beam | plates load when «3 شهور» is chosen | head + toggle, free window onto the platforms, three cards | one platform above each card |
| 7 | `results` | brick wall, mirrors | wall washers | mirrors catch the strips | sliders in mirror frames (`showResults`) | same |
| 7 | `about` | the framed wall | wall washers | parallax | the coach in a mirror, hung on the brick wall; text panel | photos above the panel |
| 8 | `faq` `honest` | bench area, nearly still | low | dust only | accordion, two statements | same |
| 9 | `final` | low, looks UP at the rig | one spot, then volt | the bar rises, light runs along it, neon ZK strikes and reflects on the floor | title + WhatsApp button | same |

**css tier / no JS**: one still per section, rendered from the real scene (wide 1600×900 and tall 780×1300 WebP), behind
the same panels. The hero still is also the first paint for everyone; the canvas fades in over it at the first interaction.
**Reduced motion**: no Lenis, no scrub, no idle time. The camera jumps from stop to stop and cross-fades (0.6 s).

## Look

Night: dark rubber with strip-light reflections, white-painted brick below / black above, matte black steel, cold white strips, volt only as
neon, edges and signals. All lighting is faked in one shader:

- **Light map from above**: every lamp is a soft blob in a small top-down picture of the gym (half-float, redrawn each frame, one
  draw call). Any surface reads its light with one texture fetch, so 40 lamps can be dimmed independently for the price of one.
- **Ceiling map**: the strips in a second top-down picture with mipmaps. A reflected ray is intersected with the ceiling and looks itself
  up: real strip reflections on floor, steel and mirrors, blurred by roughness.
- One moving key light per stop, an HDRI for metal, height-based occlusion, blob shadows, additive light cones, fog, dust.
- Glow = the picture's own mipmaps (alpha = how much a pixel glows). Finish: glow, vignette, grain.

## Assets

| What | Source | License |
| ---- | ------ | ------- |
| floor, brick, concrete (KTX2) | Poly Haven `rubber_tiles`, `whitewashed_brick`, `concrete_wall_008` | CC0 |
| reflections (HDR 256×128) | Poly Haven `gym_01` | CC0 |
| TV loops ×4, photos ×4–6 | Mixkit (Free License) / Pexels CDN | see `media-credits.md` |
| poster, mirror, print | client photos (existing crops) | with permission |
| equipment, neon, rooms | our own geometry: ~8 primitives, instanced | own work |

## Budgets

≤ 60 draw calls and ≤ 150 k triangles on screen · act chunk ≤ 60 KB gzipped · initial weight unchanged (≤ 600 KB; three and every texture load after the
first interaction) · LCP ≤ 2.5 s · 2 videos decoding at most · steady scroll at CPU 4× on an Intel HD P630.

**Gate**: greybox walk first; qa-fps + a scroll video; the art pass starts only when it holds.

**As built** (CPU 4×, Intel HD P630): desktop median 16.7 ms, p95 16.8, worst 33, none > 50 · phone median 16.7, worst 17 ·
max 32 draw calls, 95 k triangles · initial 189 KB desktop / 195 KB phone · Lighthouse mobile 92 (AR) / 96 (EN), LCP 0.9 s / 0.8 s.
