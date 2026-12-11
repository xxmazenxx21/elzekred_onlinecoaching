# Home — creative treatment: «البار — Raise the Bar»

One line of volt light runs through the whole page. It is the coach's bar: it lands on the real pull-up bar, carries
the cards, breaks when it is rigid, lives when it is flexible, and at the end it lifts the last question up to the
button. Everything else is ink, bone and big type, so the yellow hits hard.

## The system

- **Five strands.** The line is 5 tubes × 96 points (one instanced draw call). Every look is a **pose**: a function that
  says where each point is, how thick, how bright, and whether it is light, satin or steel. Moving between two poses is
  a blend, staggered along the line. Poses: `mark → bar → hang → steel → ribbon → thread → margin → objects → margin → lift`.
- **Anchored to the DOM.** One world unit = 100 CSS px on the plane z = 0, so a pose can use real element positions (the
  bar in the photo, card tops, step nodes, the button). No hand-tuned offsets per breakpoint.
- **Layers.** Photo → canvas (cleared to black, `mix-blend-mode: screen`, so it only ever adds light) → DOM text. The
  canvas host is `position: sticky` behind the whole page: one act, one host, no hand-offs.
- **Director.** `scenes/bar.ts` turns the scroll position into "from pose, to pose, how far" and writes it to
  `stage/bridge.ts`. Pure function of scroll: everything plays backwards too.
- **Glow** = the render target's mipmaps (alpha channel = how much a pixel glows). No bloom pass.

## Type

- **Alexandria** (variable, Arabic + Latin, 2 subsets ≈ 61 KB): display *and* body. Geometric, wide, very heavy at 800:
  it holds its own next to a 3D bar, and one variable family is lighter than the three Almarai weights it replaces.
- **Anton** (Latin, 18 KB): condensed heavy numerals for prices and step numbers, and Latin package names. Never Arabic.

## Colour

ink `#0A0A0A` · carbon `#141414` · graphite `#1E1E1E` · bone `#F2EFE8` · steel `#9B9A96` (lightened from `#8A8A8A`:
7:1 on ink, 5.9:1 on graphite) · volt `#FFD300`.

## Shot list

| # | Section | 3D, scroll 0 → 1 | DOM | Phone | css tier / no JS still |
| - | ------- | ---------------- | --- | ----- | ---------------------- |
| 0 | Intro (once per session) | none (three.js is not loaded yet) | The monogram draws itself in 5 volt strokes, flashes to the solid logo, then flies to its place in the hero as the curtain fades | same | no intro |
| 1 | Hero — sticky 190lvh | The monogram in thin tubes hangs over the coach's back → strokes peel off one by one and straighten into ONE bar that lands on the real pull-up bar; gaps where his fists grip it; dust in the light | Photo rises from darkness; a pool of volt light sweeps along the bar over arms and back. H1 + copy on a scrim, never hidden | Photo on top, copy below on a scrim | SVG monogram / CSS bar on the photo, at the same place; photo fully lit without JS |
| 2 | Who | The bar drops into the section; three lines hang from it, one per card | Cards hang like plates on a rig; each links to its package | One line threads the stacked cards | CSS bar + three hangers |
| 3 | Flex — sticky 320lvh, the signature | Light turns into a loaded steel barbell → trembles, sags, **breaks in five and drops** → out of nothing a wide five-band volt ribbon rises and flows | Title A; its last word «بتقع» falls with the bar. Title B rises with the ribbon | same, smaller radius | SVG: broken bar, then a ribbon; both texts in flow |
| 4 | Journey — sticky title, scrub, no pin | The ribbon runs out into a thread weaving through 5 nodes; lit above the reading line, dark below | Node + number light up as the light reaches them | straight thread on the start side | CSS line and nodes, all lit |
| 5 | What you get | Thread rests in the margin | Big calm list | same | — |
| 6 | Packages | Strands split into three objects: **Base** dumbbell with a light coil grip · **Hybrid** dumbbell inside a two-lane running track, light running laps · **Athlete** medal on a volt ribbon. Slow idle turn, faster on hover / scroll | Toggle, three cards, prices in Anton | objects ride above their own card, so one at a time | stills of the three objects |
| 7 | Results (flag off) | margin | Two before / after sliders | | |
| 8 | About | margin thread | Two crops of real photos, small, parallax | | |
| 9 | FAQ · Honest box | margin thread | Native accordion · two plain statements | | |
| 10 | Finale — sticky 200lvh | The thread snaps back into the bar, which **lifts the whole closing block** up the screen and shortens to the width of the button | The block rides on the bar; the button ignites when it stops | same | CSS bar under the button |

Sticky holds: 3 (hero, flex, finale). ScrollTrigger pins: 0.

## Hero alignment

`hero-bar.jpg` is the client photo cropped to 1252 × 950 (from y = 330, below both brand plates). In the crop the real
bar runs from **10.1 %** of the height at the left edge to **8.8 %** at the right edge; the fists cover **19.4–26.8 %**
and **73.3–80.8 %** of the width. The scene measures the photo's box every frame and gives those points to the act:
alignment holds at every breakpoint and while the photo moves. The photo is never shown wider than 1252 CSS px.

## Reduced motion

The brief asks to respect `prefers-reduced-motion`: static composed frames. No intro, no Lenis, no scrub, no sticky
holds; the bar already sits on the pull-up bar, 3D time is frozen, poses switch between sections without travelling.

## Budgets

≤ 12 draw calls · `bar` act chunk ≤ 30 KB (three itself separate, after first interaction) · initial weight ≤ 600 KB
desktop / 500 KB phone · LCP ≤ 2.5 s (hero photo, preloaded AVIF) · no dropped frames at CPU 4×.
