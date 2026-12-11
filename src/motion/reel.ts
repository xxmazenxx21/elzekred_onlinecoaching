/**
 * Reel — REAL footage driven by the scroll, at full quality. One or more chapters: public/media/video/<name>.mp4
 * (1920×1080) · <name>-m.mp4 (720×1280 portrait crop for phones). The same look everywhere at the right size, chosen
 * once per page load. Encode it for seeking (site-media skill §5): H.264 at 20 fps, a keyframe every 2–4 frames and no
 * B-frames, so a seek decodes at most 3 frames and lands sharp at once.
 * - Each chapter is fetched whole as a Blob (then an object URL), so seeking never waits for the network. The scenes
 *   decide what may load: the first one after the first interaction, then one chapter ahead of the visitor.
 * - Driving (one gsap.ticker callback): `seek(c, progress)` only stores the wanted position; every tick the chapter's
 *   time eases towards it (lerp 0.2 per 60 Hz tick). Ahead by less than PLAY_AHEAD → the video PLAYS, its rate closing
 *   the gap in about LEAD (0.25…4×), and pauses when caught up: a forward scroll shows every frame. Behind (scrolling
 *   up) or far ahead (a jump) → it pauses and seeks; one seek in flight, the newest target wins, never a seek while
 *   playing. A new seek starts only after the ticker callback in which the last presented frame was drawn (a microtask
 *   after it): the act has uploaded it by then (a seek drops readyState and Firefox would upload zeros).
 * - A presented frame is announced by requestVideoFrameCallback (fallback: `seeked`, and every tick while playing),
 *   which bumps the chapter's frame id: the WebGL act uploads the <video> as a texture only then; the 2D canvas draws it.
 * One per page, shared by its scenes:   const reel = new Reel(['run', 'lift']);
 *   reel.load(0); reel.seek(0, progress); reel.get(0)   → { video, id } for the act (stage/acts/util.ts videoPlate)
 */
import { gsap } from 'gsap';
import { BP } from './config';

const FPS = 20;                    // the frame rate every scroll video is encoded at
const HALF = 0.5 / FPS;
const EASE = 0.2;                 // lerp of the eased time per 60 Hz tick
const LEAD = 0.25;                // s: the playback rate closes the gap in about this long
const PLAY_AHEAD = 1.5;           // s: farther ahead than this is a jump → seek
const RATE_MIN = 0.25, RATE_MAX = 4;

type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number };
interface Chapter {
  video: FrameVideo;
  url: string;
  state: 'idle' | 'loading' | 'ready';
  primed: boolean;             // the first play / pause is done (iOS): the ticker may drive it
  target: number;              // 0…1 wanted position
  eased: number;               // s: the time the video moves towards
  seeking: boolean;
  shown: number;               // ticker frame of the last presented frame
  at: number;                  // index of that frame in the video
  id: number;                  // bumps whenever a new frame is on the video
}

export class Reel {
  readonly variant: '' | '-m';
  private chapters: Chapter[];
  private listeners = new Set<() => void>();
  private box: HTMLElement;
  private frame = 0;

  constructor(names: string[]) {
    this.variant = matchMedia(BP.mobile).matches ? '-m' : '';
    // the videos live in the document (some browsers only decode frames of videos that are in it), invisible
    this.box = document.createElement('div');
    this.box.setAttribute('aria-hidden', 'true');
    this.box.style.cssText = 'position:fixed;inset:0 auto auto 0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none';
    document.body.append(this.box);
    this.chapters = names.map((name) => {
      const video: FrameVideo = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.setAttribute('muted', '');
      video.setAttribute('playsinline', '');
      video.disablePictureInPicture = true;
      return {
        video, url: `/media/video/${name}${this.variant}.mp4`, state: 'idle', primed: false,
        target: 0, eased: 0, seeking: false, shown: 0, at: -1, id: 0,
      };
    });
    gsap.ticker.add(this.tick);
    // a hidden tab has no ticks: nothing may keep playing past its target
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.chapters.forEach((ch) => ch.video.pause()); });
  }

  /** a new frame is ready somewhere (repaint) */
  onFrame(fn: () => void) { this.listeners.add(fn); }

  /** fetch chapter `c` (once) */
  load(c: number) {
    const ch = this.chapters[c];
    if (!ch || ch.state !== 'idle') return;
    ch.state = 'loading';
    fetch(ch.url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
      .then((blob) => {
        const v = ch.video;
        v.addEventListener('loadeddata', () => {
          // three.js sizes a texture from an element's width / height attributes: give them the video's real size
          v.width = v.videoWidth;
          v.height = v.videoHeight;
          ch.state = 'ready';
          this.watch(ch);
          // iOS shows seeked frames only once the video has played (muted inline playback is always allowed)
          const start = () => { v.pause(); ch.primed = true; ch.eased = this.time(ch); this.seekTo(ch); };
          v.play().then(start, start);
        }, { once: true });
        v.addEventListener('seeked', () => this.seeked(ch));
        v.src = URL.createObjectURL(blob);
        this.box.append(v);
      })
      .catch(() => { ch.state = 'idle'; /* the poster stays; the next chapter change tries again */ });
  }

  /** the wanted position of chapter `c` (0…1); the ticker moves the video there */
  seek(c: number, progress: number) {
    const ch = this.chapters[c];
    if (ch) ch.target = Math.min(Math.max(progress, 0), 1);
  }

  /** the chapter's video and frame id once it shows a frame (null before) */
  get(c: number): { video: HTMLVideoElement; id: number } | null {
    const ch = this.chapters[c];
    return ch && ch.state === 'ready' && ch.id > 0 ? { video: ch.video, id: ch.id } : null;
  }

  private time(ch: Chapter) {
    return Math.max(0, ch.target * ((ch.video.duration || 0) - HALF));   // never past the last frame
  }

  private tick = (_time: number, deltaMs: number) => {
    this.frame++;
    const k = 1 - Math.pow(1 - EASE, Math.min(deltaMs, 100) / (1000 / 60));
    for (const ch of this.chapters) if (ch.primed) this.drive(ch, k);
  };

  private drive(ch: Chapter, k: number) {
    const v = ch.video;
    const goal = this.time(ch);
    ch.eased += (goal - ch.eased) * k;
    if (Math.abs(goal - ch.eased) < 0.002) ch.eased = goal;
    if (ch.seeking) return;                                          // one seek in flight; the newest target wins when it lands
    const gap = ch.eased - v.currentTime;
    if (gap > HALF && gap < PLAY_AHEAD) {                            // ahead: play towards it
      const rate = Math.min(Math.max(gap / LEAD, RATE_MIN), RATE_MAX);
      if (Math.abs(rate - v.playbackRate) > v.playbackRate * 0.05) v.playbackRate = rate;
      if (v.paused) v.play().catch(() => {});
      else if ((!v.requestVideoFrameCallback || this.frame - ch.shown > 3) && Math.floor(v.currentTime * FPS) !== ch.at) this.bump(ch);   // no (or a silent) frame callback
      return;
    }
    if (!v.paused) v.pause();                                        // caught up, behind or a jump
    if (gap > -HALF && gap <= HALF) return;                          // on the frame
    if (this.frame === ch.shown) return;                             // presented after this tick began: drawn next tick
    ch.seeking = true;                                               // after this ticker callback: the stage has drawn it
    queueMicrotask(() => { ch.seeking = false; this.seekTo(ch); });
  }

  private seekTo(ch: Chapter) {
    if (Math.abs(ch.video.currentTime - ch.eased) < HALF) { if (!ch.id) this.bump(ch); return; }
    ch.seeking = true;
    ch.video.currentTime = ch.eased;
  }

  private seeked(ch: Chapter) {
    ch.seeking = false;
    if (!ch.video.requestVideoFrameCallback) this.bump(ch);
    else { const before = ch.id; setTimeout(() => { if (ch.id === before) this.bump(ch); }, 80); }   // a missed callback
  }

  /** requestVideoFrameCallback fires when a frame is presented (seeked or played): the moment to upload / draw it */
  private watch(ch: Chapter) {
    const v = ch.video;
    if (!v.requestVideoFrameCallback) return;
    const tick = (_: number, meta: { mediaTime: number }) => { this.bump(ch, meta.mediaTime); v.requestVideoFrameCallback!(tick); };
    v.requestVideoFrameCallback(tick);
  }

  private bump(ch: Chapter, media = ch.video.currentTime) {
    ch.id++;
    ch.shown = this.frame;
    ch.at = Math.floor(media * FPS + 0.001);
    if (reelDebug) reelDebug.media.set(ch.video, media);
    this.listeners.forEach((fn) => fn());
  }
}

/** dev only (?debug=reel, tree-shaken from the build): distinct video frames drawn per second, per film. The act / the 2D
 *  canvas report each frame they draw; a frame counts when its video time differs from the last one drawn there. Overlay
 *  bottom-left; running totals in window.__reelTotal (QA scripts). */
export const reelDebug = import.meta.env.DEV && new URLSearchParams(location.search).get('debug') === 'reel' ? (() => {
  const media = new WeakMap<HTMLVideoElement, number>();
  const last: Record<string, string> = {};
  let count: Record<string, number> = {};
  const total: Record<string, number> = ((window as unknown as { __reelTotal: unknown }).__reelTotal = {}) as never;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:auto auto 8px 8px;z-index:99999;padding:4px 8px;font:12px/1.3 monospace;background:#000c;color:#fff;pointer-events:none';
  box.dir = 'ltr';
  document.body.append(box);                                // scene chunks load after the document is parsed
  setInterval(() => {
    box.textContent = `reel f/s · ${Object.entries(count).map(([film, n]) => `${film} ${n}`).join(' · ')}`;
    count = {};
  }, 1000);
  return {
    media,
    drawn(film: string, video: HTMLVideoElement, chapter = 0) {
      const key = `${chapter}:${Math.round((media.get(video) ?? video.currentTime) * FPS)}`;
      if (last[film] === key) return;
      last[film] = key;
      count[film] = (count[film] ?? 0) + 1;
      total[film] = (total[film] ?? 0) + 1;
    },
  };
})() : null;

/** 2D canvas (css tier, and until the WebGL stage draws): cover-fit a frame at full quality, never mirrored */
export function paintCover(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, alpha = 1) {
  const cw = ctx.canvas.width, chh = ctx.canvas.height;
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return;
  const s = Math.max(cw / vw, chh / vh);
  const w = vw * s, h = vh * s;
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(video, (cw - w) / 2, (chh - h) / 2, w, h);
  ctx.globalAlpha = 1;
}
