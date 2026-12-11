/**
 * Rigid → flexible, the DOM half. The barbell (3D) trembles, breaks and drops: the last word of the first title falls with
 * it. Then the ribbon rises and the second text comes in. Text leaves with opacity only: it stays readable to everyone.
 */
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import type { Scene } from '../index';

const scene: Scene = (root, env) => {
  if (env.reduce) return;
  root.classList.add('is-scrub');
  const q = gsap.utils.selector(root);
  const a = SplitText.create(q('.flex__a h2'), { type: 'words', aria: 'auto' });
  const b = SplitText.create(q('.flex__b h2'), { type: 'words', mask: 'words', wordsClass: 'w', aria: 'auto' });
  const last = a.words[a.words.length - 1];

  gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.3 } })
    .to(last, { rotation: 9 * env.dir, y: 10, transformOrigin: env.rtl ? '100% 50%' : '0% 50%', duration: 0.07, ease: 'power1.in' }, 0.15)
    .to(last, { y: () => window.innerHeight * 0.5, rotation: 34 * env.dir, duration: 0.16, ease: 'power2.in' }, 0.23)
    .to(q('.flex__a p'), { opacity: 0, y: 30, duration: 0.07 }, 0.32)
    .to(a.words.slice(0, -1), { opacity: 0, y: -24, duration: 0.07, stagger: 0.006 }, 0.32)
    .fromTo(b.words, { yPercent: 130 }, { yPercent: 0, duration: 0.12, stagger: 0.03, ease: 'power2.out' }, 0.4)
    .fromTo(q('.flex__b p'), { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.12, ease: 'power1.out' }, 0.45)
    // css tier: the same story with the two stills
    .to(q('.flex__still--a'), { yPercent: 130, rotation: 5 * env.dir, duration: 0.24, ease: 'power2.in' }, 0.14)
    .fromTo(q('.flex__still--b'), { opacity: 0, yPercent: 30 }, { opacity: 1, yPercent: 0, duration: 0.2 }, 0.42)
    .to({}, { duration: 0.01 }, 0.99);
};
export default scene;
