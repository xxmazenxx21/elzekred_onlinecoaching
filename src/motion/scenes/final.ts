/** Finale — the bar (3D, held to the button by scenes/bar.ts) lifts the whole block up the screen; the button ignites on arrival. */
import { gsap } from 'gsap';
import type { Scene } from '../index';

const scene: Scene = (root, env) => {
  if (env.reduce) return;
  root.classList.add('is-scrub');
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: root, start: 'top 60%', end: 'bottom bottom', scrub: 0.3,
      onUpdate: (self) => root.classList.toggle('is-on', self.progress > 0.72),
    },
  })
    .fromTo(root.querySelector('.final__block'), { y: () => window.innerHeight * 0.55 }, { y: 0, duration: 0.75, ease: 'power1.out' }, 0)
    .to({}, { duration: 0.25 });
};
export default scene;
