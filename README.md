# Elzekred (الزقرد) — online coaching landing page

Bilingual (Arabic / English) static site: Astro 7 + GSAP + Lenis + three.js.
Storyboard of the page: `docs/gym-walkthrough-treatment.md`.

- Rules for Claude Code: `CLAUDE.md`
- What is in the repo, how to add an act / scene / section, how to run QA: `docs/starter-notes.md`
- Animation system: `.claude/skills/site-motion/` · media pipeline: `.claude/skills/site-media/`

## Setup

Node.js 22.23.4 or newer (`.nvmrc`), then:

```bash
npm install
npm run dev       # http://localhost:4321  (English: /en/)
npm run check     # must show 0 errors
npm run build     # production files in dist/
npm run preview   # serve dist/ locally
```

Claude Code plugins used by this project (listed in `.claude/settings.json`; run once per machine, in this folder):

```bash
claude plugin marketplace add anthropics/claude-plugins-official
claude plugin marketplace add greensock/gsap-skills
claude plugin install gsap-skills@gsap-skills --scope project
claude plugin install frontend-design@claude-plugins-official --scope project
```

## Still open

- Domain → `astro.config.mjs` (`site`), `src/lib/site.ts` (`SITE_URL`), `public/robots.txt`
- Brand colors → LAYER 1 of `src/styles/tokens.css` · logo → `src/assets/logo/mark.svg` + `public/favicon.svg`
- Contact data → `src/lib/site.ts` · form destination → `src/lib/forms.ts` `TODO(endpoint)`
- `vercel.json` sends `noindex` on every page: remove that header at launch
