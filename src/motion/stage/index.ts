/**
 * Entry of the 3D layer — ONE stage (renderer + canvas) per page, shared by every act.
 * getStage() waits for the visitor's FIRST INTERACTION (pointer move, touch, wheel, key, scroll) before
 * loading three.js in a separate chunk: parsing three and compiling shaders is the heaviest work on the
 * page, and this keeps it out of the loading phase (LCP, blocking time). Until then — and when WebGL is
 * unavailable or its context is lost (the css tier) — every section shows its DOM version, which is always
 * complete. Every act draws its full scene on every device (quality policy, CLAUDE.md).
 *   addAct(env, async () => act)     a section registers its act when the stage exists
 */
import type { MotionEnv } from '../index';
import type { Act, Stage } from './stage';

const EVENTS = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'] as const;
const firstInteraction = () =>
  new Promise<void>((resolve) => {
    if (window.scrollY > 0) { resolve(); return; }
    const done = () => { EVENTS.forEach((e) => window.removeEventListener(e, done)); resolve(); };
    EVENTS.forEach((e) => window.addEventListener(e, done, { passive: true }));
  });

let pending: Promise<Stage | null> | null = null;

/** The page's stage, or null when this visit runs without WebGL. */
export function getStage(env: MotionEnv): Promise<Stage | null> {
  if (env.tier === 'css') return Promise.resolve(null);
  pending ??= (async () => {
    await firstInteraction();
    try {
      const { Stage } = await import('./stage');
      return new Stage(() => {
        // WebGL context lost → every section falls back to its DOM version for the rest of the visit
        // (all GSAP / ScrollTrigger scenes keep running; only the canvas is gone)
        env.tier = 'css';
        document.documentElement.dataset.tier = 'css';
        pending = Promise.resolve(null);
      });
    } catch (err) {
      console.warn('[stage] WebGL unavailable, using the DOM version', err);
      return null;
    }
  })();
  return pending;
}

/** Register a section's act. `create` runs only if the stage exists; a failing act never breaks the page. */
export async function addAct(env: MotionEnv, create: () => Promise<Act>) {
  const stage = await getStage(env);
  if (!stage) return;
  try { stage.add(await create()); }
  catch (err) { console.warn('[stage] act failed, using the DOM version', err); }
}
