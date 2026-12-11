/**
 * The motion engine — the ONLY entry point. Called once per page by BaseLayout.
 * Rules and API: .claude/skills/site-motion/SKILL.md
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { initSmoothScroll } from './smooth-scroll';
import { initGlobals } from './globals';
import { detectTier, type Tier } from './stage/tier';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);   // add a plugin here when a scene really uses it
gsap.defaults({ ease: 'expo.out', duration: 0.9 });

/**
 * Every visitor gets the same full motion and 3D: no saveData or device-capability branch anywhere — do not add one.
 * The one exception is the visitor's own OS setting `prefers-reduced-motion` (client brief): `env.reduce` = static
 * composed frames — no Lenis, no intro, no scrub, no sticky holds; the 3D gym still draws: the camera cuts from stop to stop and cross-fades.
 */
export type MotionEnv = {
  rtl: boolean;
  dir: 1 | -1;       // multiply every "forward" horizontal value by this
  desktop: boolean;  // ≥1024px AND a precise pointer (mouse/trackpad) — for pointer-driven effects only
  reduce: boolean;   // the OS asks for reduced motion: show the composed state at once, never scrub
  tier: Tier;        // full · css — css ONLY when WebGL2 is unavailable or the context is lost (stage/tier.ts)
};
export type Scene = (root: HTMLElement, env: MotionEnv) => void | Promise<void>;

const scenes = import.meta.glob<{ default: Scene }>('./scenes/*.ts');

export async function initMotion() {
  const html = document.documentElement;
  html.classList.add('motion-boot');   // the boot script's failsafe: this module did run (see BaseLayout)
  const rtl = html.dir === 'rtl';
  const desktop = matchMedia('(min-width: 1024px) and (pointer: fine)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const env: MotionEnv = { rtl, dir: rtl ? -1 : 1, desktop, reduce, tier: detectTier() };
  html.classList.toggle('reduce', reduce);
  html.dataset.tier = env.tier;

  try {
    if (!reduce) initSmoothScroll();
    initGlobals(env);
  } catch (err) {
    // the globals reveal [data-reveal] / [data-split]: if they cannot run, show the plain (no-JS) page
    console.error('[motion] globals', err);
    html.classList.remove('js');
    return;
  }

  // Scenes load in DOM order (matters for pinned sections). One failing scene never blocks the rest.
  for (const el of document.querySelectorAll<HTMLElement>('[data-scene]')) {
    for (const name of (el.dataset.scene ?? '').split(/\s+/).filter(Boolean)) {
      const load = scenes[`./scenes/${name}.ts`];
      if (!load) { console.warn(`[motion] unknown scene: "${name}"`); continue; }
      try {
        const run = (await load()).default(el, env);
        if (run instanceof Promise) run.catch((err) => console.error(`[motion] ${name}`, err));
      } catch (err) {
        console.error(`[motion] ${name}`, err);
      }
    }
  }

  html.classList.add('motion-ready');
  await document.fonts.ready;
  ScrollTrigger.refresh();
}
