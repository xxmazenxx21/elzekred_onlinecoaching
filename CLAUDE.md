# Elzekred — Project Rules for Claude Code

## What we are building

**Elzekred — online coaching landing page**: one bilingual (Arabic / English) landing page for "Elzekred" (الزقرد), an
online coach.

**Status: the landing page is built** — «جوّه الجيم — Inside the Gym»: scrolling walks one camera through a 3D night gym
(v1 «البار» = git tag `v1-bar`). Storyboard, plan and budgets: `docs/gym-walkthrough-treatment.md`. How to add an act / scene / section: `docs/starter-notes.md`.

## Client & content

**Zekred (الزقرد)** — Egyptian online coach (training + nutrition), a hybrid athlete himself. All sales happen on WhatsApp.

- **Audiences = packages**: Base (cut fat, build muscle, busy day) · Hybrid (lifting + running / HYROX / CrossFit) ·
  Athlete (a sport: judo, football…).
- **Facts live once**, in `src/data/offer.ts`: WhatsApp number, prices, package names, durations, flags, what the client
  still owes. Copy in `src/i18n/*.json` uses `{placeholders}` filled from there. WhatsApp links: `waLink()` in
  `src/lib/whatsapp.ts`, never by hand.
- **The Arabic copy is FINAL** (Egyptian colloquial, confident, short): fix typos only. English is a natural translation;
  keep HYROX, hybrid athlete, Zoom, periodization as terms.
- **Brand**: ink / carbon / graphite, bone text, steel muted, **volt `#FFD300` = the only accent** (logo, CTAs, the neon
  and lit gear of the gym, active states). Text on volt = ink.
- **Photos** are WhatsApp resolution: never shown wider than their pixels; no gym brand plates, nobody but the coach.
- Do not invent facts about the coach (results, certificates, testimonials, client names).

Still owed by the client (`TODO(client)` in the code): Athlete follow-up frequency · sport + achievements · certification ·
Instagram / TikTok · before / after photos + written permission (`showResults`) · original photos · domain.

## Quality policy (final)

**Every visitor gets the same full experience at the highest quality, on every device. No exceptions.**

- Any browser with WebGL2 gets the full scene: all acts, all effects, the same materials, shaders, geometry, particle
  counts and post-processing. No capability tiers: never branch on cores, memory, GPU name, screen size / "mobile",
  `navigator.connection.saveData` or battery.
- No `prefers-reduced-motion` branches anywhere (scenes, globals, media components, boot script, CSS) and **no
  visitor-facing motion / quality toggle**. Videos autoplay, sequences scrub, Lottie plays, Lenis runs for everyone.
- The **css fallback** (posters / stills instead of the canvas) exists ONLY when WebGL2 is unavailable or the
  context is lost. Even then every GSAP / ScrollTrigger animation, Lenis and all scroll scenes run.
- Smoothness is protected ONLY by the stage's **dynamic render scale** (`src/motion/stage/stage.ts`: canvas pixel
  ratio between `min(devicePixelRatio, 1.5)` and 0.75, lowered only when that measurably speeds frames up). Footage
  acts set their own bounds (`ratio`): the device pixel ratio (cap 2), never below 1.
  Never by drawing less, never by falling back to css.
- Allowed differences are input and size, not quality: pointer-only effects (depth, magnetic, spotlight)
  need a mouse; responsive image / video / sequence sizes per screen width are the same look at the right size.
- The no-JS version stays (content readable without JavaScript).
- **Every new section, scene, 3D act and effect must be built this way.** Do not add an `env.reduce`, a tier, a
  `setQuality`, or a "lite" path.

## Visual direction

**Cinematic, Apple-product-page level; the goal is a jaw-dropping, Awwwards-level experience.** Real footage and photos,
scroll-driven motion and a real-time WebGL layer: full-screen background video, scroll-driven video and image sequences,
media that expands to full screen, sticky full-bleed media, huge staged typography, background layers that move with the
mouse, small moments in inline SVG + GSAP (or a Lottie when it matches the look).

**Creative freedom:** you are free to source your own photos, videos, 3D models, textures and animations, and to create
your own animations, shaders and 3D, whenever it makes the site more impressive — no need to ask first. External files
come from a source with a clear free license ("Media") and get a row in `docs/media-credits.md`.
Motion never hides content or slows reading.

## Stack (do not change without asking)

- **Astro 7**, static output, `.astro` components only (no React/Vue/Svelte/Tailwind).
- **Vanilla TypeScript**. **GSAP 3** + **Lenis**. All GSAP plugins are allowed (ScrollTrigger, SplitText, Flip,
  MotionPath, DrawSVG, MorphSVG, Observer, InertiaPlugin, CustomEase, ScrambleText). ScrambleText on Latin
  text only — never on Arabic. Register only the plugins the page really uses.
- **three.js** for 3D, with its addons from `three/examples/jsm` and custom GLSL where it looks better than stock
  materials. Always through the shared stage in `src/motion/stage/` (one renderer per page, lazy-loaded, dynamic render
  scale) — never a second renderer.
- **lottie-web** for Lottie animations (lazy-loaded only where it is used).
- **Plain CSS** with tokens from `src/styles/tokens.css`.
- Fonts: **Alexandria** variable (Arabic + Latin: display and body) + **Anton** (Latin only: prices, step numbers, package
  names), self-hosted via @fontsource, subsets in `src/styles/fonts.css`. Use the `--weight-*` tokens (400 / 700 / 800).
- **Node ≥ 22.23.4**. Approved dependencies: astro, gsap, lenis, three, lottie-web, @fontsource-variable/alexandria,
  @fontsource/anton, @astrojs/sitemap. Dev only: @astrojs/check, typescript, playwright (QA scripts in `scripts/`), @types/three.
  Ask before adding ANY other dependency, with a one-line reason (no AOS, anime.js, Barba, Swiper…).
- The site is static: no backend, database, login, payment or upload.

## Commands

```bash
npm install        # once after cloning
npm run dev        # http://localhost:4321  ·  English: /en/
npm run check      # TypeScript + Astro diagnostics — must be 0 errors
npm run build      # → dist/
npm run preview    # serve dist/ locally to test the production build

# Visual QA (Playwright, uses your installed Chrome). Dev only: force WebGL on/off with ?tier=full|css
node scripts/qa-shots.mjs <outDir>     # dev server: screenshots while scrolling — AR/EN · desktop/phone/360 · WebGL + css fallback · OS reduce-motion ON (must change nothing) · no JS
node scripts/qa-policy.mjs             # production preview on port 4322 (npm run preview -- --port 4322): reduce-motion + saveData + CPU 4× + 30 fps cap → full scene everywhere
node scripts/qa-weight.mjs             # production preview: page weight
node scripts/qa-fps.mjs <url> 4        # scroll frame times with CPU throttling 4× (whole page)
# No Google Chrome on the machine (e.g. Linux)? Point the scripts at any Chromium:
#   QA_CHROME=~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome node scripts/qa-shots.mjs out/
```

## Structure

```
├─ CLAUDE.md · README.md · astro.config.mjs · package.json · vercel.json
├─ .claude/skills/site-motion/   SKILL.md (motion rules + API) · reference.md (patterns + page storyboard)
├─ .claude/skills/site-media/    SKILL.md (sources, licenses, ffmpeg recipes, budgets, credits)
├─ docs/starter-notes.md         how to add an act + scene + section, how to run QA
├─ docs/media-credits.md         one row per media file we ship (source, author, license)
├─ scripts/                      Playwright QA: qa-shots · qa-policy · qa-weight · qa-fps (+ qa-browser: shared launch)
├─ media-inbox/                  RAW downloads before optimizing — gitignored, never shipped
├─ public/                       .htaccess · favicon.svg · robots.txt · media/{video,seq,img,lottie}/ (created when needed)
└─ src/
   ├─ assets/logo/mark.svg       the ZK logo (parts are classes — see "Logo") · assets/media/ photos for <Image>
   ├─ components/                Header · Footer · Logo · Preloader · WhatsAppFloat + BgVideo · ImageSequence · Lottie
   ├─ i18n/                      ar.json · en.json (same keys) · index.ts helpers
   ├─ layouts/BaseLayout.astro   <html lang dir>, SEO, boot script, header / footer, motion init
   ├─ lib/                       site.ts (name, URL, flags, nav) · whatsapp.ts (waLink) · forms.ts
   ├─ data/                      offer.ts (every price, name, number and duration, once)
   ├─ motion/                    index.ts · config.ts · smooth-scroll.ts · near.ts · loops.ts · reel.ts · globals/ · scenes/
   │  └─ stage/                  3D layer: stage.ts (renderer + render scale) · index.ts (lazy entry) · tier.ts (WebGL or css) ·
   │                             bridge.ts (scenes ↔ acts) · prepare.ts (GPU warm-up) · acts/ · shaders/
   ├─ pages/                     THIN wrappers only: index (AR) · en/index · 404
   ├─ styles/                    tokens.css · base.css
   └─ views/                     real page content: HomePage · NotFoundPage · home/ (one file per section)
```

## Languages

- Arabic is the default (RTL) at `/`, English (LTR) at `/en/`. Configured in `astro.config.mjs`.
- A page is written ONCE in `src/views/XPage.astro` with a `lang` prop; two thin wrappers in `src/pages` render it.
- **No hard-coded UI text in components.** UI strings: `src/i18n/ar.json` + `en.json` (identical keys).
  Use `const t = useTranslations(lang)`. Section-specific long copy may live in the view as `{ ar, en }`.
- Links: `localizePath('/', lang)`. Language switch: `switchLangPath(Astro.url.pathname, to)`.
- URLs end with `/` (`trailingSlash: 'always'`). Slugs are English for both languages.

## Media (real footage, photos, Lottie)

- Read the **site-media** skill before adding ANY image, video, sequence or Lottie file.
- Free licenses only: Pexels, Pixabay, Mixkit (Free License clips only), Unsplash (no scripted downloads), Poly Haven (CC0),
  LottieFiles (free animations), Kenney (CC0), NASA imagery, Sketchfab only if CC0 or CC-BY.
  Every shipped file gets a row in `docs/media-credits.md`.
- No logos or brand marks, no obvious faces in stock footage (the client's own photos are the exception).
- Never a full-frame blur or a heavy color tint on footage: brand color lives in the UI.
- Never ship raw downloads: optimize first (recipes in site-media). Raw files stay in `media-inbox/`.
- Every video has a poster image; every image has width/height and meaningful `alt` (empty `alt=""` if decorative).

## RTL rules (critical)

- Logical CSS only: `margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`,
  `border-inline-*`. Never `left/right` for layout.
- Directional icons get `class="icon-dir"` (flips in RTL). **Logos never flip.** Photos/videos never flip
  (text or signs inside them would mirror).
- JS: horizontal motion × `env.dir` (see site-motion).
- **Never split Arabic text into characters** (breaks letter joining). Words or lines only.
- Emails, phones, Latin names inside Arabic text: `<bdi>`. Phone/email inputs: `dir="ltr"`.

## Design rules

- Components use **semantic tokens only** (`var(--color-brand)`, `var(--color-accent)`, …). Never raw hex,
  never primitives (`--neutral-800`). The brand palette is LAYER 1 of `tokens.css`.
- **Colors come only from `src/styles/tokens.css`.** Scenes and 3D acts read them through the semantic tokens
  (`acts/util.ts token()`), never hard-wired values.
- Text over video/photos/3D always sits on a dark gradient overlay so it passes contrast (AA).
- Dark sections: `class="theme-dark"`; a light island inside one: `class="theme-light"`.
  One font family; hierarchy via size and weight.
- Avoid template tells: accenting one word of a headline in another color, ALL-CAPS eyebrow labels,
  numbered markers on content that is not a sequence, "→" appended to every link, identical cards everywhere.
- Mobile-first. Breakpoints 640 / 1024 / 1440. Always test at 360px.
- Component CSS in the component `<style>` (scoped). Global CSS only in `src/styles`.

## Logo

- `src/assets/logo/mark.svg` = the ZK monogram. Parts are classes: `.mark-line` (its 5 centre lines: the intro draws them,
  the 3D neon sign uses them as curves) and `.mark-shape` (the filled logo); keep both names.
- Always render it with `<Logo />`. Colors: `--logo-mark`, `--logo-accent`.

## Animation — read before ANY motion work

- Use the project skill **site-motion** (+ **site-media** for media) and the installed **gsap-skills**.
- One idea = one act on the shared stage. Scenes own scroll and talk to acts through `bridge.ts`; **scenes never import
  three**. Every act uploads and compiles in its **prepare** step (`stage/prepare.ts`) before its host shows.
- Prefer CSS `position: sticky` + a scrubbed ScrollTrigger over pins (at most 3 pinned scenes).
- Content that a scroll state hides (stacked cards, waiting steps) is faded with `opacity`, never
  `visibility`/`autoAlpha`, so screen readers and keyboard focus still reach it; dimmed text stays ≥ AA contrast.
- 3D follows the **Quality policy**: two states only — `full` (WebGL2) and `css` (no WebGL2 or context lost). The HTML
  underneath is always complete (LCP, no-JS, no-WebGL). No text inside the canvas.
- The shared renderer has no depth buffer. Solid 3D is drawn by its act into its own render target in `prerender` and
  finished by one full-screen pass — never a second renderer.
- LCP: a still that does not fill the screen is a foreground image and becomes the LCP (slow). Phones get a
  full-screen still behind the text (like the video posters), so the text is the largest paint.
- No `<ClientRouter />`: page transitions are native CSS view transitions (already in base.css).

## Forms

- Contract in `src/lib/forms.ts` (markup, messages, events). Its messages are added to `src/i18n` with the first form.
- Destination NOT decided. `TODO(endpoint)` — do not choose a provider without the team.
- Phone, WhatsApp, emails and social links live ONLY in `src/data/offer.ts`.

## Deploy

- Preview builds on Vercel (`vercel.json`, every page `noindex` — remove that header at launch).
- Final domain and hosting: TBD. `SITE_URL` / `site` are `https://example.com` until then.

## Definition of Done (every section)

- `npm run check` → 0 errors. No console errors.
- Works in Arabic AND English, desktop AND 360px mobile, with JS OFF, and in the no-WebGL fallback (`?tier=css`).
- Quality policy holds: `node scripts/qa-policy.mjs` passes (OS reduce-motion, saveData, CPU 4×, 30 fps cap →
  tier `full`, the canvas draws, every scene runs; only the render scale may drop).
- Media: initial page weight ≤ 4 MB on desktop / ≤ 2 MB on mobile; nothing below the fold loads early.
- Lighthouse mobile: Performance ≥ 75 · Accessibility ≥ 95 · SEO ≥ 95 (ignoring the preview's `noindex`).
  LCP ≤ 2.5s (hard rule).
- Smooth: no dropped frames while scrolling with DevTools CPU throttling 4× on the scrubbed sections.

## Astro 7 gotchas

- Whitespace is stripped JSX-style: write `{" "}` where a space between inline elements matters.
- `<script>` in `.astro` is bundled and runs once per page load. `is:inline` only for the boot script.
- Typing DOM lookups in TS: `root.querySelector<SVGPathElement>('.x')!`.
- CSS is inlined into every page (`build.inlineStylesheets: 'always'` in astro.config.mjs): no render-blocking CSS
  request, which keeps mobile LCP under 2.5 s. Keep component CSS lean.
- `astro dev` may keep running in the background when an agent starts it: `npx astro dev stop` (also `status`, `logs`).

## Finishing a task (every session)

- Never end your turn while a background job, shell or agent you started is still running: wait for it or stop it.
- **Never run `git commit` or `git push`.** The developer does the review, commit and push. Leave all changes
  in the working tree (you may run `git status` / `git diff` to check them).
- End a task ONLY when everything is done: all checks run and every change saved.
- Start the final message with the line `FINISHED — changes ready (not committed)`, then the report, and end the
  report with one suggested commit message.
- If something cannot be finished, start the final message with `NOT FINISHED —` and say exactly what is left.
- Time-box polishing: if a performance or visual target is still not met after two honest attempts, stop, keep what works, report it in one line and finish. Never ask the developer questions mid-task; decide sensibly and list decisions in the report.

## Working style (always)

- Work like a senior developer who owns the task: pick the standard, simplest solution that fully meets the goal
  and get it done. Never stop to ask the developer; decide sensibly and list the decisions in the report.
- Stay inside the task's scope: no refactors, extra features, new abstractions, new tooling or "while I'm here"
  changes that the prompt did not ask for.
- QA in proportion to the change. A small fix: npm run check + npm run build + a quick look at the affected sections
  only. The full Playwright suites (qa-shots, qa-policy) only for new sections, new scenes or changes to shared
  motion / stage code.
- Never write measuring scripts or extra tooling to prove a trivial change.
