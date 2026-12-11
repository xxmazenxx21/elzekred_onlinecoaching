/**
 * The director of the 3D bar. Once per frame it turns the scroll position into "from pose → to pose, how far" and
 * measures the DOM elements those poses hold on to (stage/bridge.ts). A pure function of the scroll: it all reverses.
 * The cues below are the whole storyboard (docs/home-creative-treatment.md).
 */
import { gsap } from 'gsap';
import type { Scene } from '../index';
import { addAct } from '../stage';
import { bar, POINTS, type Pose } from '../stage/bridge';

type Cue = { pose: Pose; a: number; b: number };   // between scroll a and b the previous pose becomes `pose`

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

const scene: Scene = (stage, env) => {
  const root = stage.parentElement!;         // .world — the scene itself sits on the canvas layer, so the globals keep working in the sections
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];
  const host = $('.world__host');
  const shot = Object.fromEntries($$('[data-shot]').map((el) => [el.dataset.shot!, el]));
  const photo = $('[data-photo]');
  const real: { left: number; right: number } = JSON.parse(photo.dataset.bar!);
  const grips: number[] = JSON.parse(photo.dataset.grips!);
  const mark = $<SVGSVGElement>('[data-mark] svg');
  const hangBar = $('[data-hang-bar]'), hangs = $$('[data-hang] > a'), visual = $('[data-flex-visual]');
  const nodes = $$('[data-node]'), slots = $$('[data-slot]'), lift = $('[data-lift]');

  bar.dir = env.dir;
  bar.still = env.reduce;

  // the logo's five centre lines → points in 0…1 of the mark's box
  const vb = mark.viewBox.baseVal;
  mark.querySelectorAll<SVGPathElement>('.mark-line').forEach((path, s) => {
    const length = path.getTotalLength();
    for (let i = 0; i < POINTS; i++) {
      const p = path.getPointAtLength((i / (POINTS - 1)) * length);
      bar.markPoints.set([(p.x - vb.x) / vb.width, (p.y - vb.y) / vb.height], (s * POINTS + i) * 2);
    }
  });

  const top = (el: HTMLElement) => el.getBoundingClientRect().top + window.scrollY;
  const cues = (H: number): Cue[] => {
    const heroEnd = shot.hero.offsetHeight - H;
    const flex = top(shot.flex), flexRun = shot.flex.offsetHeight - H;
    const how = top(shot.journey), get = top(shot.get), pk = top(shot.packages), final = top(shot.final);
    const slotTop = top(slots[0]);
    return env.reduce
      ? [                                                      // composed frames: each pose is simply there
        { pose: 'bar', a: -2, b: -1 },
        { pose: 'hang', a: H * 0.55, b: H * 0.55 },
        { pose: 'ribbon', a: flex - H * 0.6, b: flex - H * 0.6 },
        { pose: 'thread', a: how - H * 0.6, b: how - H * 0.6 },
        { pose: 'margin', a: get - H * 0.5, b: get - H * 0.5 },
        { pose: 'objects', a: pk - H * 0.6, b: pk - H * 0.6 },
        { pose: 'margin', a: pk + shot.packages.offsetHeight - H * 0.5, b: pk + shot.packages.offsetHeight - H * 0.5 },
        { pose: 'lift', a: final - H * 0.5, b: final - H * 0.5 },
      ]
      : [
        { pose: 'bar', a: heroEnd * 0.04, b: heroEnd * 0.58 },
        { pose: 'hang', a: heroEnd + H * 0.45, b: heroEnd + H * 1.0 },
        { pose: 'steel', a: flex - H * 0.85, b: flex - H * 0.1 },
        { pose: 'ribbon', a: flex + flexRun * 0.35, b: flex + flexRun * 0.56 },
        { pose: 'thread', a: flex + flexRun + H * 0.1, b: how - H * 0.05 },
        { pose: 'margin', a: get - H * 0.6, b: get - H * 0.05 },
        { pose: 'objects', a: slotTop - H * 1.05, b: slotTop - H * 0.5 },
        { pose: 'margin', a: pk + shot.packages.offsetHeight - H * 0.75, b: pk + shot.packages.offsetHeight - H * 0.2 },
        { pose: 'lift', a: final - H * 0.7, b: final - H * 0.05 },
      ];
  };

  /** an element's box relative to the canvas (which leaves the top of the screen with the last section) */
  let canvasTop = 0;
  const box = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top - canvasTop, bottom: r.bottom - canvasTop, width: r.width, height: r.height };
  };

  const measure: Record<Pose, (W: number, H: number) => void> = {
    mark() { const r = box(mark); Object.assign(bar.mark, { x: r.left, y: r.top, w: r.width, h: r.height }); },
    bar() {
      const r = box(photo);
      Object.assign(bar.photo, { x0: r.left, x1: r.right, y0: r.top + r.height * real.left, y1: r.top + r.height * real.right });
      grips.forEach((g, i) => { bar.grips[i] = r.left + r.width * g; });
    },
    hang() {
      bar.hang.y = box(hangBar).top;
      hangs.forEach((el, i) => { const r = box(el); bar.hang.x[i] = r.left + r.width / 2; bar.hang.end[i] = r.top; });
    },
    steel() { const r = box(visual); bar.flexY = r.top + r.height * 0.56; },
    ribbon() { measure.steel(0, 0); },
    thread(_, H) {
      nodes.forEach((el, i) => { const r = box(el); bar.nodes.x[i] = r.left + r.width / 2; bar.nodes.y[i] = r.top + r.height / 2; });
      bar.nodes.lit = env.reduce ? H * 2 : H * 0.62;
    },
    margin(W) {
      // the empty end margin: just inside the screen edge on phones, centred in the gutter on wide screens
      const gutter = Math.max(14, Math.min((W - 1240) / 4, 60) + (W >= 1024 ? 36 : 0));
      bar.marginX = env.dir > 0 ? W - gutter : gutter;
    },
    objects() { slots.forEach((el, i) => { const r = box(el); Object.assign(bar.slots[i], { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.height }); }); },
    lift(W) {
      const r = box(lift);
      const p = env.reduce ? 1 : clamp01((window.scrollY - top(shot.final)) / Math.max(1, shot.final.offsetHeight - window.innerHeight));
      const k = gsap.parseEase('power2.inOut')(clamp01((p - 0.35) / 0.4));
      Object.assign(bar.lift, { y: r.bottom + 14, x0: gsap.utils.interpolate(-W * 0.1, r.left, k), x1: gsap.utils.interpolate(W * 1.1, r.right, k) });
    },
  };

  const tick = () => {
    const W = host.clientWidth, H = host.clientHeight, y = window.scrollY;
    canvasTop = host.getBoundingClientRect().top;
    let from: Pose = env.reduce ? 'bar' : 'mark', to: Pose = from, t = 0;
    for (const cue of cues(H)) {
      if (y < cue.a) break;
      from = to;
      to = cue.pose;
      t = cue.b > cue.a ? clamp01((y - cue.a) / (cue.b - cue.a)) : 1;
    }
    if (t >= 1) { from = to; t = 0; }
    Object.assign(bar, { from, to, t });
    const run = shot.flex.offsetHeight - H;
    bar.fall = env.reduce ? 0 : clamp01(((y - top(shot.flex)) / run - 0.1) / 0.3);
    measure[from](W, H);
    if (to !== from) measure[to](W, H);
  };
  tick();
  gsap.ticker.add(tick);                       // after Lenis, before the stage draws: same frame, no lag

  void addAct(env, async () => (await import('../stage/acts/bar')).createBarAct(host));
};
export default scene;
