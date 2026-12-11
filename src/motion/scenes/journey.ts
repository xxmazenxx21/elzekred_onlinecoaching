/** Journey — each step lights up when the thread's light (62% of the screen, as in scenes/bar.ts) reaches its node. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Scene } from '../index';

const scene: Scene = (root, env) => {
  if (env.reduce) return;
  root.classList.add('is-scrub');
  gsap.utils.toArray<HTMLElement>('.step', root).forEach((step) => {
    ScrollTrigger.create({
      trigger: step.querySelector('[data-node]'), start: 'center 62%', end: 'max',
      onToggle: (self) => step.classList.toggle('is-lit', self.isActive),
    });
  });
};
export default scene;
