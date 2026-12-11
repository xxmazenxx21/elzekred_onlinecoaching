/**
 * Loops — short seamless footage loops that PLAY by themselves and are drawn by the WebGL stage (a plain full-bleed
 * video needs only <BgVideo>). Nothing here is ever seeked by scroll, so they never stutter.
 *   public/media/video/<name>.mp4 · <name>-m.mp4 (portrait crop for phones) and the posters <name>-poster.webp ·
 *   <name>-m-poster.webp (frame 1, the same size as the video: an act allocates the texture with it).
 * The variant is chosen once per page load (phones < 1024 px wide). Scenes declare what they need with `want(owner,
 * play, preload)`: at most two videos play at a time (the most recent owner first), every other video is paused; a
 * preloaded video only downloads. Each video bumps its frame id in `frames` whenever requestVideoFrameCallback reports
 * a newly presented frame — the act uploads it only then (stage/acts/util.ts videoPlate; without rVFC the act uploads per
 * tick once the first frame is decoded). Nothing here imports three.
 *   const loops = new Loops(['gym', 'track']);   // one per page, shared by the scenes that use it
 *   loops.want('hero', [0], [1]);                // play loop 0, download loop 1 · want('hero', []) releases both
 */
import { BP } from './config';

type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
export interface LoopFrame { video: HTMLVideoElement | null; id: number }
const MAX_PLAYING = 2;

export class Loops {
  /** per loop: its video once it shows a frame, and an id that changes with every new frame (acts read this) */
  readonly frames: LoopFrame[];
  private readonly variant = matchMedia(BP.mobile).matches ? '-m' : '';
  private videos = new Map<number, FrameVideo>();
  private owners = new Map<string, { play: number[]; preload: number[]; at: number }>();
  private box: HTMLElement | null = null;
  private clock = 0;

  constructor(private names: string[]) { this.frames = names.map(() => ({ video: null, id: 0 })); }

  poster(i: number) { return `/media/video/${this.names[i]}${this.variant}-poster.webp`; }

  /** an owner (a scene) says which loops must play now and which may download ahead; [] releases it */
  want(owner: string, play: number[], preload: number[] = []) {
    const before = this.owners.get(owner);
    if (before && same(before.play, play) && same(before.preload, preload)) return;
    this.owners.set(owner, { play, preload, at: before && same(before.play, play) ? before.at : ++this.clock });
    this.sync();
  }

  private sync() {
    const owners = [...this.owners.values()].sort((a, b) => b.at - a.at);
    const playing: number[] = [];
    for (const o of owners) for (const v of o.play) if (!playing.includes(v) && playing.length < MAX_PLAYING) playing.push(v);
    const loading = new Set<number>(playing);
    owners.forEach((o) => o.preload.forEach((v) => loading.add(v)));
    loading.forEach((v) => this.video(v));
    this.videos.forEach((video, v) => {
      if (playing.includes(v)) { if (video.paused) video.play().catch(() => { /* the poster stays */ }); }
      else if (!video.paused) video.pause();
    });
  }

  private video(i: number) {
    let v = this.videos.get(i);
    if (v) return v;
    if (!this.box) {
      // in the document (some browsers only decode frames of videos that are in it), invisible
      this.box = document.createElement('div');
      this.box.setAttribute('aria-hidden', 'true');
      this.box.style.cssText = 'position:fixed;inset:0 auto auto 0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none';
      document.body.append(this.box);
    }
    v = document.createElement('video') as FrameVideo;
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    const slot = this.frames[i];
    const video = v;
    video.addEventListener('loadeddata', () => {
      // three.js sizes a texture from an element's width / height: give them the video's real size
      video.width = video.videoWidth;
      video.height = video.videoHeight;
      slot.video = video;
      slot.id++;
      if (video.requestVideoFrameCallback) {
        const tick = () => { slot.id++; video.requestVideoFrameCallback!(tick); };
        video.requestVideoFrameCallback(tick);
      }
    }, { once: true });
    video.src = `/media/video/${this.names[i]}${this.variant}.mp4`;
    this.box.append(video);
    this.videos.set(i, video);
    return video;
  }
}

const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
