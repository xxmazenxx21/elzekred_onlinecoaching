/**
 * The walk. Turns the scroll position into a place on the camera path (stage/bridge.ts WALK): a float between two stops.
 * Every [data-stop] element holds its stop while it is being read; between two stops the camera accelerates, walks, slows
 * down, passing the via points in between. A pure function of the scroll: it all reverses.
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap } from 'gsap';
import type { Scene } from '../index';
import { addAct } from '../stage';
import { Loops } from '../loops';
import { at, gym, POINTS, type Stop } from '../stage/bridge';

type Cue = { k: number; a: number; b: number };      // between scroll a and b the camera stands at k
const DRIFT = 0.05;                                  // … almost: it keeps moving a little
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const ease = (t: number) => t * t * (3 - 2 * t);

const scene: Scene = (stage, env) => {
  const root = stage.parentElement!;                 // .world — the scene itself sits on the canvas layer, so the globals keep working in the sections
  const host = stage.querySelector<HTMLElement>('.world__host')!;
  const stops = new Map([...root.querySelectorAll<HTMLElement>('[data-stop]')].map((el) => [el.dataset.stop as Stop, el]));
  const slots = [...root.querySelectorAll<HTMLElement>('[data-slot]')];
  gym.dir = env.dir;
  gym.still = env.reduce;

  // the logo's five centre lines → points in 0…1 of the mark's box (the neon)
  const mark = root.querySelector<SVGSVGElement>('[data-mark] svg')!, vb = mark.viewBox.baseVal;
  mark.querySelectorAll<SVGPathElement>('.mark-line').forEach((path, s) => {
    const length = path.getTotalLength();
    for (let i = 0; i < POINTS; i++) {
      const p = path.getPointAtLength((i / (POINTS - 1)) * length);
      gym.mark.set([(p.x - vb.x) / vb.width, (p.y - vb.y) / vb.height], (s * POINTS + i) * 2);
    }
  });

  // the TVs: at most two play at a time, each starts to load one stop ahead
  const loops = new Loops(['tv-run', 'tv-belt', 'tv-hands', 'tv-ropes']);
  gym.screens = loops.frames;
  const screens = (k: number) => {
    const [play, ahead] = k < at.hall ? [[], [0, 1]] : k < at.l1 ? [[0, 1], []] : k < at.l3 ? [[], [2]] : k < at.pass ? [[2], []] : k < at.turn ? [[], [3]] : [[3], []];
    loops.want('gym', env.reduce ? [] : play, env.reduce ? [...play, ...ahead] : ahead);
  };

  let cues: Cue[] = [];
  const measure = () => {
    const H = host.clientHeight, wide = window.innerWidth >= 1024;
    const top = (el: HTMLElement) => el.getBoundingClientRect().top + window.scrollY;
    const list: Cue[] = [];
    const hold = (stop: Stop, a: number, b = a) => list.push({ k: at[stop], a, b });
    /** part of a sticky section's run */
    const run = (stop: Stop, el: HTMLElement, from: number, to: number) => { const y = top(el), n = el.offsetHeight - H; hold(stop, y + n * from, y + n * to); };
    for (const [stop, el] of stops) {
      const y = top(el), h = el.offsetHeight;
      if (env.reduce) { hold(stop, y - H * 0.5); continue; }
      if (stop === 'out') run('out', el, 0, 0.3);
      else if (stop === 'hall') hold('hall', y - H * 0.35, y + H * 0.1);
      else if (stop === 'rack') run('rack', el, 0, 0.44);
      else if (stop === 'rings') run('rings', stops.get('rack')!, 0.62, 1);
      else if (stop === 'mouth') hold('mouth', y - H * 0.1);
      else if (stop === 'pkA') {
        const s = slots.map(top);
        if (wide) { hold('pkA', y - H * 0.1, y + H * 0.05); hold('pkB', s[0] - H * 0.4, s[0] - H * 0.12); hold('pkC', y + h - H); }
        else { hold('pkA', s[0] - H * 0.3, s[0] + H * 0.2); hold('pkB', s[1] - H * 0.3, s[1] + H * 0.2); hold('pkC', s[2] - H * 0.3, s[2] + H * 0.2); }
      }
      else if (h > H * 1.05) hold(stop, y, y + h - H);
      else hold(stop, y + h / 2 - H * 0.62, y + h / 2 - H * 0.38);
    }
    cues = list.sort((p, q) => p.k - q.k);
  };

  const place = (y: number) => {
    let i = cues.length - 1;
    while (i > 0 && y < cues[i].a) i--;
    const c = cues[i], next = cues[i + 1];
    if (env.reduce || !c) return c?.k ?? 0;
    if (y <= c.b || !next) return c.k + (c.b > c.a ? clamp01((y - c.a) / (c.b - c.a)) * 2 - 1 : 0) * DRIFT;
    const from = c.k + (c.b > c.a ? DRIFT : 0), to = next.k - (next.b > next.a ? DRIFT : 0);
    return from + (to - from) * ease(clamp01((y - c.b) / Math.max(1, next.a - c.b)));
  };

  measure();
  ScrollTrigger.addEventListener('refresh', measure);
  new ResizeObserver(measure).observe(root);
  if (env.desktop) window.addEventListener('pointermove', (e) => { gym.mx = (e.clientX / window.innerWidth) * 2 - 1; gym.my = (e.clientY / window.innerHeight) * 2 - 1; }, { passive: true });
  gsap.ticker.add(() => {                            // after Lenis, before the stage draws: same frame, no lag
    gym.k = Math.max(0, place(window.scrollY));
    if (host.classList.contains('is-drawing')) screens(gym.k);
    if (env.reduce) {                                // composed frames: each prop is simply where its section needs it
      const k = gym.k;
      Object.assign(gym, { open: +(k > 0), rows: +(k > 0), drop: +(k > at.rack), doors: clamp01((k - at.mouth) / 5) * 5, pairs: 5, lift: 1 });
    }
  });

  if (import.meta.env.DEV) Object.assign(window, { gym });   // QA: stills of one stop
  void addAct(env, async () => (await import('../stage/acts/gym')).createGymAct(host));
};
export default scene;
