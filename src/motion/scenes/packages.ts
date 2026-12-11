/** Packages — the period toggle (it also loads more plates in 3D) and the spotlight: on the hovered card, or on phones the card on screen. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Scene } from '../index';
import { BP } from '../config';
import { gym } from '../stage/bridge';

const scene: Scene = (root, env) => {
  const radios = [...root.querySelectorAll<HTMLInputElement>('input[name="period"]')];
  const sync = () => { root.dataset.period = radios.find((r) => r.checked)?.value ?? '1'; gym.load = +(root.dataset.period !== '1'); };
  radios.forEach((r) => r.addEventListener('change', () => {
    sync();
    if (!env.reduce) gsap.fromTo(root.querySelectorAll('.card__price .card__num'), { yPercent: 18, opacity: 0.2 }, { yPercent: 0, opacity: 1, duration: 0.5, stagger: 0.04, overwrite: true });
  }));
  sync();                                     // the browser may restore a choice after Back

  const cards = [...root.querySelectorAll<HTMLElement>('.card')];
  const light = (i: number) => ({ on: () => { gym.spot = i; }, off: () => { if (gym.spot === i) gym.spot = -1; } });
  cards.forEach((card, i) => {
    const { on, off } = light(i);
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); });
    card.addEventListener('pointerleave', off);
    card.addEventListener('focusin', on);
    card.addEventListener('focusout', off);
  });
  if (env.reduce) return;
  gsap.matchMedia().add(BP.mobile, () => {
    cards.forEach((card, i) => {
      const { on, off } = light(i);
      ScrollTrigger.create({ trigger: card, start: 'top 60%', end: 'bottom 60%', onToggle: (self) => (self.isActive ? on() : off()) });
    });
  });
};
export default scene;
