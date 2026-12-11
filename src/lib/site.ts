/**
 * Site-wide facts: the name, the URL, flags and the navigation. Contact data, prices and package names: src/data/offer.ts.
 */
import { showResults } from '../data/offer';

export const SITE_NAME = 'ZEKRED';
export const SITE_URL = 'https://example.com';   // TODO(client): the real domain — keep in sync with astro.config.mjs

export const features = {
  whatsappFloat: true,                 // the floating WhatsApp button
} as const;

/** Header + footer links. `key` = the label in src/i18n/*.json (nav.items) · `href` = the Arabic path (no /en prefix). */
export const nav = [
  { key: 'packages', href: '/#packages' },
  { key: 'how', href: '/#how' },
  ...(showResults ? [{ key: 'results', href: '/#results' } as const] : []),
  { key: 'about', href: '/#about' },
  { key: 'faq', href: '/#faq' },
] as const;
