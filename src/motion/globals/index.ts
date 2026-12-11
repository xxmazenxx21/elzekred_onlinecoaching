import { gsap } from 'gsap';
import type { MotionEnv } from '../index';
import { initHeader } from './header';
import { initReveal } from './reveal';
import { initSplit } from './split';
import { initDraw } from './draw';
import { initParallax } from './parallax';
import { initMagnetic } from './magnetic';
import { initSpotlight } from './spotlight';
import { initVideo } from './video';
import { initLottie } from './lottie';
import { initDepth } from './depth';

export function initGlobals(env: MotionEnv) {
  initHeader();
  if (env.reduce) {             // composed frames: everything the globals would reveal is simply there
    gsap.set('[data-reveal], [data-split], [data-intro]', { autoAlpha: 1 });
    initVideo();
    initLottie();
    return;
  }
  initReveal();
  initSplit();
  initDraw(env);
  initVideo();
  initLottie();
  if (env.desktop) {            // pointer-driven effects need a mouse; every visitor with one gets them
    initParallax();
    initMagnetic();
    initSpotlight();
    initDepth();
  }
}
