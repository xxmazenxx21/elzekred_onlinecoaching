/** Packages — the period toggle, and the objects' extra turn: with the scroll, and faster while the mouse is on a card. */
import { gsap } from 'gsap';
import type { Scene } from '../index';
import { bar } from '../stage/bridge';

const scene: Scene = (root, env) => {
  const radios = [...root.querySelectorAll<HTMLInputElement>('input[name="period"]')];
  const sync = () => { root.dataset.period = radios.find((r) => r.checked)?.value ?? '1'; };
  radios.forEach((r) => r.addEventListener('change', () => {
    sync();
    if (!env.reduce) gsap.fromTo(root.querySelectorAll('.card__price .card__num'), { yPercent: 18, opacity: 0.2 }, { yPercent: 0, opacity: 1, duration: 0.5, stagger: 0.04, overwrite: true });
  }));
  sync();                                     // the browser may restore a choice after Back
  if (env.reduce) return;

  const scroll = { v: 0 }, hover = [0, 0, 0].map(() => ({ v: 0, speed: 0 }));
  gsap.to(scroll, { v: Math.PI * 1.2, ease: 'none', scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom top', scrub: 0.5 } });
  root.querySelectorAll('.card').forEach((card, i) => {
    card.addEventListener('pointerenter', () => gsap.to(hover[i], { speed: 2.6, duration: 0.6 }));
    card.addEventListener('pointerleave', () => gsap.to(hover[i], { speed: 0, duration: 1.2 }));
  });
  gsap.ticker.add((_, ms) => hover.forEach((h, i) => {
    h.v += h.speed * Math.min(ms, 50) / 1000;
    bar.spin[i] = scroll.v + h.v;
  }));
};
export default scene;
