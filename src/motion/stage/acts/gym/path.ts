/** The camera: one view per point of the walk. Metres, LTR (the rig mirrors x for RTL). */
import { CatmullRomCurve3, Vector3 } from 'three';
import { WALK, type Stop } from '../../bridge';

/** x y z of the eye, x y z it looks at, vertical field of view, lens shift (NDC: + = the subject moves to the end side / up) */
type View = [ex: number, ey: number, ez: number, tx: number, ty: number, tz: number, fov: number, sx: number, sy: number];

/** screens wider than tall: text at the start side, the subject at the end side */
const WIDE: Record<Stop, View> = {
  out:     [0, 1.6, 10.5, 0, 2.9, 0, 42, 0.36, 0],
  door:    [0, 1.65, 3.6, 0, 2.2, -10, 46, 0.2, 0],
  hall:    [0, 1.7, -3.4, 0, 2.6, -24, 46, 0, 0],
  base:    [-2.4, 1.6, -4.2, 3.2, 1.2, -7.6, 46, 0.2, 0],
  hybrid:  [-2.6, 1.6, -9.0, 3.6, 1.0, -12.4, 46, 0.2, 0],
  athlete: [-2.6, 1.6, -13.8, 3.6, 1.0, -17.2, 46, 0.2, 0],
  rack:    [-0.6, 1.45, -13.8, 0, 1.5, -20.4, 44, 0.36, 0.16],
  rings:   [-3.0, 1.6, -13.7, -5.9, 2.2, -17.5, 46, 0.34, 0.1],
  mouth:   [-6.4, 1.65, -20.9, -13, 1.5, -22.4, 54, 0.1, 0],
  l0:      [-10.0, 1.55, -20.9, -11.0, 1.35, -23.4, 50, 0.3, 0],
  l1:      [-12.4, 1.55, -20.9, -13.4, 1.35, -23.4, 50, 0.3, 0],
  l2:      [-14.8, 1.55, -20.9, -15.8, 1.35, -23.4, 50, 0.3, 0],
  l3:      [-17.2, 1.55, -20.9, -18.2, 1.35, -23.4, 50, 0.3, 0],
  l4:      [-19.6, 1.55, -20.9, -20.6, 1.35, -23.4, 50, 0.3, 0],
  exit:    [-23.4, 1.6, -22, -30, 1.4, -23, 52, 0, 0],
  get:     [-29.2, 1.55, -23, -33.6, 1.5, -23.4, 48, 0.3, 0],
  pkA:     [-28.5, 1.9, -24.6, -28.5, 1.3, -36, 44, 0, 0.12],
  pkB:     [-28.5, 1.9, -25.2, -28.5, 1.3, -36, 44, 0, 0.22],
  pkC:     [-28.5, 2.0, -26.2, -28.5, 1.4, -36, 44, 0, 0.2],
  pass:    [-30.55, 1.65, -35.6, -30.3, 1.6, -44, 50, 0, 0],
  results: [-31.6, 1.6, -39.4, -31.6, 1.7, -44, 46, 0, 0],
  about:   [-30.4, 1.65, -38.6, -30.4, 1.75, -44, 44, -0.5, 0],
  turn:    [-24.4, 1.6, -42.0, -23.8, 1.4, -50, 50, 0, 0],
  faq:     [-24.2, 1.55, -45.4, -24.4, 1.1, -51, 48, 0, 0],
  honest:  [-24.8, 1.5, -46.4, -25.0, 1.1, -51.4, 48, 0, 0],
  final:   [-28.5, 0.75, -48.7, -28.5, 2.5, -55, 50, 0, 0.36],
};

/** taller than wide: text at the bottom, the subject in the upper half, a wider lens. Missing = the wide view with fov + 16. */
const TALL: Partial<Record<Stop, View>> = {
  out:     [0, 1.6, 10.5, 0, 2.9, 0, 62, 0, 0.3],
  door:    [0, 1.65, 3.6, 0, 2.2, -10, 62, 0, 0.2],
  hall:    [0, 1.7, -4.4, 0, 2.6, -24, 58, 0, 0.1],
  base:    [-2.4, 1.6, -4.0, 3.6, 1.2, -7.2, 60, 0, 0.3],
  hybrid:  [-2.6, 1.6, -9.0, 3.8, 1.0, -12.2, 60, 0, 0.3],
  athlete: [-2.6, 1.6, -13.8, 3.8, 1.0, -17.0, 60, 0, 0.3],
  rack:    [0, 1.5, -13.6, 0, 1.5, -20.4, 56, 0, 0.3],
  rings:   [-2.6, 1.6, -13.4, -5.9, 2.3, -17.5, 56, 0, 0.34],
  l0:      [-10.4, 1.55, -20.7, -11.0, 1.3, -23.4, 62, 0, 0.3],
  l1:      [-12.8, 1.55, -20.7, -13.4, 1.3, -23.4, 62, 0, 0.3],
  l2:      [-15.2, 1.55, -20.7, -15.8, 1.3, -23.4, 62, 0, 0.3],
  l3:      [-17.6, 1.55, -20.7, -18.2, 1.3, -23.4, 62, 0, 0.3],
  l4:      [-20.0, 1.55, -20.7, -20.6, 1.3, -23.4, 62, 0, 0.3],
  mouth:   [-6.4, 1.65, -20.9, -13, 1.5, -22.4, 66, 0, 0.2],
  get:     [-28.6, 1.5, -23, -33.6, 1.0, -23.4, 60, 0, 0.34],
  pkA:     [-30.4, 1.9, -30.6, -32.6, 1.1, -36, 58, 0, 0.36],
  pkB:     [-28.5, 1.9, -30.6, -28.5, 1.1, -36, 58, 0, 0.36],
  pkC:     [-26.6, 1.9, -30.6, -24.4, 1.1, -36, 58, 0, 0.36],
  about:   [-30.2, 1.65, -38.6, -30.2, 1.75, -44, 56, 0, 0.45],
  final:   [-28.5, 0.75, -48.4, -28.5, 2.6, -55, 60, 0, 0.34],
};

const view = (s: Stop, tall: boolean): View => {
  if (!tall) return WIDE[s];
  const [ex, ey, ez, tx, ty, tz, fov, , sy] = WIDE[s];
  return TALL[s] ?? [ex, ey, ez, tx, ty, tz, Math.min(64, fov + 16), 0, sy];
};

export interface Pose { eye: Vector3; look: Vector3; fov: number; sx: number; sy: number }

/** position on the walk (float index into WALK) → the camera, for one screen shape and reading direction */
export function walkPath(tall: boolean, dir: 1 | -1) {
  const views = WALK.map((s) => view(s, tall));
  const eyes = new CatmullRomCurve3(views.map((v) => new Vector3(v[0] * dir, v[1], v[2])), false, 'centripetal');
  const looks = new CatmullRomCurve3(views.map((v) => new Vector3(v[3] * dir, v[4], v[5])), false, 'centripetal');
  const last = WALK.length - 1;
  return (k: number, out: Pose) => {
    const t = Math.min(1, Math.max(0, k / last));
    eyes.getPoint(t, out.eye);
    looks.getPoint(t, out.look);
    const i = Math.min(last - 1, Math.floor(t * last)), f = t * last - i, a = views[i], b = views[i + 1];
    out.fov = a[6] + (b[6] - a[6]) * f;
    out.sx = (a[7] + (b[7] - a[7]) * f) * dir;
    out.sy = a[8] + (b[8] - a[8]) * f;
    return out;
  };
}
