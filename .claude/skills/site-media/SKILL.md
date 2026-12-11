---
name: site-media
description: How this site finds, licenses, optimizes and ships photos, videos, image sequences and Lottie files — approved free sources, license rules, content rules, ffmpeg recipes (loops, posters, scroll-driven video), file naming, size budgets, and the credits log. Use whenever adding, replacing, downloading, converting or compressing ANY image, video, frame sequence or Lottie animation.
---

# Media Pipeline

**Creative freedom:** source your own photos, videos, 3D models, textures and animations whenever they make the
site more impressive (goal: a jaw-dropping, Awwwards-level experience) — no need to ask first. Only rule: the file
comes from a source below (clear free license) and gets a row in `docs/media-credits.md`.

## 1 · Approved sources (free, commercial use OK)

| Source | Use for | Rules |
| ------ | ------- | ----- |
| pexels.com (photos + videos) | hero / background video, photos | no attribution needed; no identifiable people shown badly; no implied endorsement; not in logos / trademarks. Direct CDN files can be downloaded by script |
| pixabay.com (photos, PNGs, videos) | transparent PNGs, extra footage | free commercial use; same people / endorsement rules |
| mixkit.co (videos) | cinematic clips | ONLY clips marked "Free License" — never "Restricted License" |
| unsplash.com (photos) | photos, wide shots | Unsplash License; the ORIGINAL or ≥ 2400 px (the page preview is too small). **No scripted downloads**: Unsplash answers them with a browser check — do not work around it; take the photo from Pexels, or ask the user to download it by hand into `media-inbox/` |
| polyhaven.com (HDRIs, textures, models) | 3D lighting and materials | CC0 |
| lottiefiles.com (free animations) | icons and small moments | free animations only (Lottie Simple License); download as "Lottie JSON" |
| kenney.nl (models, UI) | simple 3D props | CC0 |
| NASA imagery | space / Earth textures | public domain; no NASA logo, no implied endorsement |
| sketchfab.com (3D models) | props | ONLY CC0 or CC-BY (credit CC-BY in the log); needs a login — ask the user |

Never: Google Images, Pinterest, YouTube rips, AI images of real people, anything without a clear license.

## 2 · Content rules

- **No logos or brand marks** on clothes, equipment, products, vehicles or screens.
- **No obvious faces** in stock footage: no identifiable person in a hero role or in a way that suggests they endorse the
  site (prefer hands, backs, silhouettes, wide shots). The client's own photos and videos are the exception: use what
  they send, as they approved it.
- **Never a full-frame blur** on footage. A logo or a readable sign is blurred ONLY in its small area (tracked per
  frame); if there are too many, choose another clip.
- **No heavy color tint.** Show footage as it was shot: match clips to each other (white balance, exposure, a gentle
  contrast curve), a very light vignette, grain at the edge of visibility. Brand color lives in the UI (buttons,
  lines, scrims behind text), not over the footage.
- Check EVERY file frame by frame before optimizing (contact sheet:
  `ffmpeg -i in.mp4 -vf "fps=1,scale=640:-2,tile=3x3" -frames:v 1 sheet.jpg`). A problem file is cropped, locally
  blurred or skipped — and the decision is written in the credits log.
- **Lottie quality rule:** ship a Lottie only if it matches the premium, cinematic look (thin, restrained, no cartoon
  fills, no text inside it). Render it first and look at it; recolor it to our tokens if that is enough, otherwise
  build the moment as inline SVG + GSAP.
- Background footage must loop cleanly (or be trimmed to a clean loop).
- Footage and photos never mirror in RTL (text inside them would mirror).

## 3 · Folders & naming

```
media-inbox/                      raw downloads (gitignored) — keep original names + note the URL
public/media/video/<name>.mp4     + <name>.webm + <name>-poster.webp
                                  (+ the phone variant <name>-m.mp4 / .webm + <name>-m-poster.webp)
public/media/seq/<name>/frame_0001.webp …      (+ <name>-m/ lighter set for small screens)
public/media/img/<name>.webp      images that only JS loads (textures, HDR light, stills of 3D acts)
public/media/lottie/<name>.json
src/assets/media/<section>-<subject>.jpg   (Astro <Image> converts to webp / avif)
```

Names: lowercase, hyphens, English: `hero-loop`, `about-portrait`.
Never ship a raw download. Every video has a poster; every image has width / height and a meaningful `alt`
(`alt=""` when decorative).

## 4 · Shot list

Empty: filled with the page design (one row per slot: slot · type · search terms · target).

## 5 · Optimizing (ffmpeg)

```bash
# Background video (desktop) — no audio, 1920 wide, small, starts fast
ffmpeg -i media-inbox/in.mp4 -an -vf "scale=1920:-2,fps=30" -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart public/media/video/NAME.mp4
ffmpeg -i media-inbox/in.mp4 -an -vf "scale=1920:-2,fps=30" -c:v libvpx-vp9 -crf 36 -b:v 0 public/media/video/NAME.webm
# Phone variant — 960 wide
ffmpeg -i media-inbox/in.mp4 -an -vf "scale=960:-2,fps=30" -c:v libx264 -crf 29 -preset slow -pix_fmt yuv420p -movflags +faststart public/media/video/NAME-m.mp4
# Poster (first frame)
ffmpeg -i public/media/video/NAME.mp4 -frames:v 1 -vf "scale=1920:-2" -q:v 80 public/media/video/NAME-poster.webp
# Trim a clip (start at 3s, keep 12s)
ffmpeg -ss 3 -i media-inbox/in.mp4 -t 12 -c copy media-inbox/in-trim.mp4
# Image sequence: N frames spread over the whole clip (fps = N / duration), 1280 wide WebP
mkdir -p public/media/seq/NAME
ffmpeg -i media-inbox/in.mp4 -an -vf "fps=140/27,scale=1280:720" -frames:v 140 -c:v libwebp -quality 62 public/media/seq/NAME/frame_%04d.webp
# Phone sequence: half the frames, portrait crop around the focal point (phones show a narrow slice)
ffmpeg -i media-inbox/in.mp4 -an -vf "fps=70/27,scale=1600:900,crop=720:900:546:0" -frames:v 70 -c:v libwebp -quality 58 public/media/seq/NAME-m/frame_%04d.webp
# Slow a short clip to half speed with motion interpolation
ffmpeg -i in.mp4 -an -vf "minterpolate=fps=48:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,setpts=2*PTS,fps=24" -c:v libx264 -crf 12 slow.mp4
# Seamless loop: cross-fade the first 1.5s over the end (OFF = duration - 3). Only where the camera is still: where it
# drifts a cross-fade shows a double image — use an eased forward-and-back time warp instead
ffmpeg -i slow.mp4 -filter_complex "[0]split[a][b];[a]trim=0:1.5,setpts=PTS-STARTPTS[head];[b]trim=1.5,setpts=PTS-STARTPTS[body];[body][head]xfade=transition=fade:duration=1.5:offset=OFF" -c:v libx264 -crf 12 loop.mp4
# Stabilize handheld footage (two passes), then crop in
ffmpeg -i in.mp4 -vf "vidstabdetect=shakiness=8:accuracy=12:result=tr.trf" -f null -
ffmpeg -i in.mp4 -vf "vidstabtransform=input=tr.trf:smoothing=40:zoom=22:optzoom=0,unsharp=5:5:0.5" -c:v libx264 -crf 14 stab.mp4
```

### Scroll-driven video (`src/motion/reel.ts`) — the encode decides whether scrubbing is smooth

```bash
# desktop 1920×1080 · 20 fps · a keyframe every 2–4 frames (GOP 2–4) · no B-frames
ffmpeg -i media-inbox/in.mp4 -an -vf "scale=1920:1080:flags=lanczos,fps=20" -c:v libx264 -crf 25 -preset slow -pix_fmt yuv420p \
  -g 4 -keyint_min 4 -sc_threshold 0 -bf 0 -movflags +faststart public/media/video/NAME.mp4
# phones 720×1280 — a portrait crop around the subject (X = left edge of the crop in the 2276×1280 frame)
ffmpeg -i media-inbox/in.mp4 -an -vf "scale=-2:1280:flags=lanczos,crop=720:1280:X:0,fps=20" -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p \
  -g 4 -keyint_min 4 -sc_threshold 0 -bf 0 -movflags +faststart public/media/video/NAME-m.mp4
```

- **GOP 2–4**: a seek decodes at most 3 frames and lands sharp at once. A normal GOP (250) stutters on every scroll up.
- **1080p** from a 1440p+ source, checked 1:1 against the master: no compression artefact may show on a 1920 screen.
- 20 fps must match `FPS` in `reel.ts`.
- Fetch each video whole as a Blob, so seeking never waits for the network; one chapter ahead of the visitor, nothing
  but the poster before the first interaction. The runtime lessons (requestVideoFrameCallback, the `readyState` guard)
  are in the site-motion skill → "Footage in the stage".

**Stills of our own 3D acts (css tier / no JS)** — when a section uses a 3D act, its css-tier version is a still of that act
in our palette: give the act a dev-only poster switch (no pointer, no time), screenshot it at 1600×1000 and 780×1688,
convert to WebP (quality 80), re-render whenever the palette or the act changes.

**Environment light for 3D** — a Poly Haven HDRI (CC0), 1k download, scaled small (reflections on rough metal need
no detail): `ffmpeg -i in_1k.hdr -vf "scale=256:128:flags=area" public/media/img/NAME.hdr` (≈ 70 KB, still HDR).

## 6 · Budgets (hard limits)

| Asset | Limit |
| ----- | ----- |
| background video desktop | ≤ 3 MB (mp4) · ≤ 20 s |
| background video phone | ≤ 1.2 MB |
| scroll-driven video | after the first interaction only, one chapter ahead; the whole page ≤ 35 MB desktop / ≤ 15 MB phone |
| image sequence | ≤ 150 frames · each ≤ 60 KB · total ≤ 7 MB (loaded progressively) |
| image sequence, phone set | ≤ 75 frames · total ≤ 2 MB |
| 3D model (glb, Draco) | ≤ 600 KB · textures ≤ 2048 px, ≤ 400 KB each |
| photo (source in src/assets) | ≤ 2400 px wide; Astro outputs responsive webp / avif |
| Lottie JSON | ≤ 150 KB each |
| initial page load | ≤ 4 MB desktop · ≤ 2 MB phone (measure: `node scripts/qa-weight.mjs`) |

Over budget: lower resolution / CRF / quality, shorten, or use fewer frames — in that order.

## 7 · Credits log — `docs/media-credits.md`

Every shipped file gets one row:

```markdown
| File | Source URL | Author | License | Downloaded | What we changed |
| ---- | ---------- | ------ | ------- | ---------- | --------------- |
| public/media/video/hero-loop.mp4 | https://www.pexels.com/video/… | Name | Pexels License | YYYY-MM-DD | cropped, no grade |
```
