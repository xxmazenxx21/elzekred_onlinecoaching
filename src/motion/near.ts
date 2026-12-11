/**
 * Runs `setup` once, when `el` comes within `margin` of the viewport (IntersectionObserver: no scroll listener).
 * For scenes far below the fold: their ScrollTriggers, SplitText and DOM work then happen one section at a time
 * while the visitor scrolls, instead of all together during page load (blocking time). A link that jumps straight
 * to the section still runs it at once.
 */
export function whenNear(el: Element, setup: () => void, margin = '150%') {
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    setup();
  }, { rootMargin: `${margin} 0px ${margin} 0px` });
  io.observe(el);
}

/** Resolves in the browser's next idle period (setTimeout fallback): one-time builds that must not land mid-scroll. */
export const idle = () => new Promise<void>((resolve) => {
  if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout: 2500 }); else setTimeout(resolve, 900);
});

/**
 * Once the stage has painted in `host` (`.is-drawing`), the host keeps `.was-drawing` — so its DOM version (stills, CSS
 * windows) stays hidden when the canvas stops there (the host scrolled away: its last frame stays, faded into the page
 * colour) instead of fading back in and decoding its images mid-scroll. Removed only if WebGL is lost (tier → css).
 */
export function keepDrawn(host: HTMLElement) {
  const watch = new MutationObserver(() => {
    if (!host.classList.contains('is-drawing') || host.classList.contains('was-drawing')) return;
    host.classList.add('was-drawing');                       // once: classList.add re-writes the attribute (a new record)
    watch.disconnect();
  });
  watch.observe(host, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => { if (document.documentElement.dataset.tier === 'css') host.classList.remove('was-drawing'); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-tier'] });
}
