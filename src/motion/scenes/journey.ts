/** Journey — a step's locker opens (3D) and its number lights up once the step is on screen. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Scene } from '../index';
import { gym } from '../stage/bridge';

const scene: Scene = (root, env) => {
  if (env.reduce) return;
  root.classList.add('is-scrub');
  const steps = gsap.utils.toArray<HTMLElement>('.step', root);
  steps.forEach((step, i) => {
    ScrollTrigger.create({
      trigger: step, start: 'top 30%', end: 'max',
      onToggle: (self) => { step.classList.toggle('is-lit', self.isActive); gym.doors = self.isActive ? i + 1 : i; },
    });
  });
};
export default scene;
