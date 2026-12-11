/**
 * Logo intro — first visit per session only, ~2.2 s. The monogram draws itself in volt strokes (`.mark-line`), flashes to
 * the solid logo (`.mark-shape`), then flies to the hero's own monogram (`[data-mark]`) while the curtain fades.
 * Dispatches `site:intro-done` as the curtain starts to fade (config.ts introDone()).
 */
import { gsap } from 'gsap';
import type { Scene } from '../index';
import { lenis } from '../smooth-scroll';

const scene: Scene = (root, env) => {
  const html = document.documentElement;
  const finish = () => window.dispatchEvent(new Event('site:intro-done'));
  if (env.reduce || html.classList.contains('intro-seen')) { root.remove(); finish(); return; }
  try { sessionStorage.setItem('site-intro', '1'); } catch { /* private mode */ }
  lenis?.stop();

  const q = gsap.utils.selector(root);
  const mark = q('.preloader__mark')[0];
  const goal = document.querySelector('[data-mark]')?.getBoundingClientRect();
  const from = mark.getBoundingClientRect();
  const fly = goal?.width
    ? { x: goal.left + goal.width / 2 - from.left - from.width / 2, y: goal.top + goal.height / 2 - from.top - from.height / 2, scale: goal.width / from.width }
    : { scale: 0.9, autoAlpha: 0 };

  gsap.timeline({ onComplete: () => { root.remove(); lenis?.start(); } })
    .fromTo(q('.mark-line'), { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.75, stagger: 0.13, ease: 'power2.inOut' })
    .fromTo(q('.mark-shape'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'none' }, '-=0.1')
    .to(q('.mark-shape'), { autoAlpha: 0, duration: 0.5, ease: 'none' }, '+=0.15')
    .add(finish, '<')                                                              // the hero starts under the curtain
    .to(root, { '--curtain': 0, duration: 0.8, ease: 'power2.inOut' }, '<')
    .to(mark, { ...fly, duration: 0.9, ease: 'expo.inOut' }, '<')
    .to(root, { autoAlpha: 0, duration: 0.25, ease: 'none' });
};
export default scene;
