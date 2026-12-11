import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/** Live binding: undefined until initSmoothScroll() runs (every visitor gets smooth scroll). */
export let lenis: Lenis | undefined;

export function initSmoothScroll() {
  // anchors run on a duration: with lerp alone a target on half a pixel never "arrives" and Lenis keeps fighting the keyboard and the scrollbar
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true, anchors: { duration: 1.4 } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis!.raf(time * 1000));   // one RAF loop for everything
  gsap.ticker.lagSmoothing(0);
}
