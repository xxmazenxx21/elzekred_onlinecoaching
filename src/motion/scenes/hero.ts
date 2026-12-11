/**
 * Hero — the headline rises; then the scroll opens the gym: the shutter goes up, the ceiling lights come on row by row to
 * the poster at the back, the copy steps aside and the camera walks in (scenes/gym.ts).
 */
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import type { Scene } from '../index';
import { introDone } from '../config';
import { gym } from '../stage/bridge';

const scene: Scene = async (root, env) => {
  const title = root.querySelector<HTMLElement>('.hero__title')!;
  if (env.reduce) { gsap.set(title, { autoAlpha: 1 }); return; }

  root.classList.add('is-scrub');
  const copy = root.querySelector<HTMLElement>('.hero__content')!;
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.4, onUpdate: (self) => { copy.style.pointerEvents = self.progress > 0.5 ? 'none' : ''; } },
  })
    .fromTo(gym, { open: 0 }, { open: 1, duration: 0.42, ease: 'power1.inOut' }, 0.05)
    .fromTo(gym, { rows: 0 }, { rows: 1, duration: 0.5 }, 0.2)
    .to([copy, root.querySelector('.hero__scrim')], { opacity: 0, duration: 0.16 }, 0.36)
    .to({}, { duration: 0.01 }, 0.99);

  const split = SplitText.create(title, { type: 'words', mask: 'words', wordsClass: 'w', aria: 'auto' });
  gsap.set(split.words, { yPercent: 130 });
  gsap.set(title, { autoAlpha: 1 });
  root.classList.add('is-intro');            // the preloader's monogram is flying in: show ours when it lands
  await introDone();
  gsap.delayedCall(document.querySelector('.preloader') ? 0.95 : 0, () => root.classList.remove('is-intro'));
  gsap.to(split.words, { yPercent: 0, duration: 1.2, stagger: 0.1, delay: 0.1 });
};
export default scene;
