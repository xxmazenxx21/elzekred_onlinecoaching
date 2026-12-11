/** What you get — while the list holds the screen, its items light up one by one, each with its pair of dumbbells (3D). */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Scene } from '../index';
import { gym } from '../stage/bridge';

const scene: Scene = (root, env) => {
  if (env.reduce) return;
  root.classList.add('is-scrub');
  const items = gsap.utils.toArray<HTMLElement>('.get__list li', root);
  ScrollTrigger.create({
    trigger: root, start: 'top 40%', end: 'bottom 130%',
    onUpdate: ({ progress }) => {
      gym.pairs = progress > 0 ? Math.min(items.length, Math.floor(progress * items.length) + 1) : 0;
      items.forEach((li, i) => li.classList.toggle('is-lit', i < gym.pairs));
    },
  });
};
export default scene;
