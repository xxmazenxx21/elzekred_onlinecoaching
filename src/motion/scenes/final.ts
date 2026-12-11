/** Finale — the last bar rises under the spotlight (3D); the button ignites when it arrives. */
import { gsap } from 'gsap';
import type { Scene } from '../index';
import { gym } from '../stage/bridge';

const scene: Scene = (root, env) => {
  if (env.reduce) return;
  root.classList.add('is-scrub');
  gsap.fromTo(gym, { lift: 0 }, {
    lift: 1, ease: 'none',
    scrollTrigger: { trigger: root, start: 'top 30%', end: 'bottom bottom', scrub: 0.3, onUpdate: (self) => { root.classList.toggle('is-on', self.progress > 0.72); } },
  });
};
export default scene;
