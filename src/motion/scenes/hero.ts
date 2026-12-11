/**
 * Hero — the DOM half: the headline rises, the photo comes out of the dark while the light bar lands on it
 * (scenes/bar.ts), a pool of volt light sweeps along the bar over his arms and back.
 */
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import type { Scene } from '../index';
import { introDone } from '../config';

const scene: Scene = async (root, env) => {
  const track = document.querySelector<HTMLElement>('[data-photo-track]')!;
  const title = root.querySelector<HTMLElement>('.hero__title')!;
  const p = gsap.utils.selector(track);

  if (env.reduce) { gsap.set(title, { autoAlpha: 1 }); return; }

  root.classList.add('is-scrub');
  const fit = () => { track.style.height = `${root.offsetHeight}px`; };
  fit();
  new ResizeObserver(fit).observe(root);

  gsap.set(p('.photo__dark'), { opacity: 0.66 });
  gsap.set(p('.photo__fall'), { opacity: 0 });
  gsap.set(p('.photo__bar'), { scaleX: 0 });
  gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.4 } })
    .to(p('.photo__dark'), { opacity: 0, duration: 0.45 }, 0.12)
    .to(p('.photo__bar'), { scaleX: 1, duration: 0.45 }, 0.1)
    .to(root.querySelector('.hero__mark :first-child'), { opacity: 0, duration: 0.2 }, 0.08)
    .fromTo(p('.photo__sweep'), { opacity: 0 }, { opacity: 1, duration: 0.1 }, 0.4)
    .fromTo(p('.photo__sweep i'), { xPercent: -60 }, { xPercent: 180, duration: 0.5 }, 0.4)
    .to(p('.photo__fall'), { opacity: 0.6, duration: 0.4 }, 0.45)
    .to(p('.photo__sweep'), { opacity: 0, duration: 0.12 }, 0.8);
  // leaving: the photo sinks back into the dark while the bar goes on to the next section
  gsap.fromTo([...p('.photo-view'), root.querySelector('.hero__scrim')], { opacity: 1 }, {
    opacity: 0, ease: 'none', immediateRender: false,
    scrollTrigger: { trigger: root, start: 'bottom 90%', end: 'bottom 25%', scrub: true },
  });

  const split = SplitText.create(title, { type: 'words', mask: 'words', wordsClass: 'w', aria: 'auto' });
  gsap.set(split.words, { yPercent: 130 });
  gsap.set(title, { autoAlpha: 1 });
  root.classList.add('is-intro');            // the preloader's monogram is flying in: show ours when it lands
  await introDone();
  gsap.delayedCall(document.querySelector('.preloader') ? 0.95 : 0, () => root.classList.remove('is-intro'));
  gsap.to(split.words, { yPercent: 0, duration: 1.2, stagger: 0.1, delay: 0.1 });
};
export default scene;
