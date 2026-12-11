import { getImage } from 'astro:assets';
import photo from '../assets/media/hero-bar.jpg';

/** The hero photo and its geometry, in fractions of the 1252 × 950 crop (docs/home-creative-treatment.md). */
export { photo };
export const BAR = { left: 0.101, right: 0.0885 };           // height of the real pull-up bar at the photo's two edges
export const GRIPS = [0.194, 0.268, 0.733, 0.808];           // what his fists cover, left to right
export const WIDTHS = [560, 700, 860, 1040, 1252];           // never past the source
export const SIZES = '(min-width: 1024px) min(80vw, 1252px), min(156vw, 1252px)';
export const QUALITY = 60;

/** The AVIF set for <link rel="preload">: exactly the files <Picture> in HeroPhoto.astro asks for. */
export async function heroPreload() {
  const img = await getImage({ src: photo, format: 'avif', widths: WIDTHS, sizes: SIZES, quality: QUALITY });
  return { srcset: img.srcSet.attribute, sizes: SIZES };
}
