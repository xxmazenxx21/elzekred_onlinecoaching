// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: 'https://example.com',      // TODO(client): the real domain — keep in sync with SITE_URL in src/lib/site.ts and public/robots.txt
  trailingSlash: 'always',          // matches build.format "directory" → /about/ → about/index.html
  build: { format: 'directory', inlineStylesheets: 'always' },   // no render-blocking CSS request: FCP / LCP on slow mobile networks
  i18n: {
    defaultLocale: 'ar',
    locales: ['ar', 'en'],
    routing: { prefixDefaultLocale: false },   // Arabic at "/", English at "/en/"
  },
  integrations: [
    sitemap({ i18n: { defaultLocale: 'ar', locales: { ar: 'ar', en: 'en' } } }),
  ],
  devToolbar: { enabled: false },
});
