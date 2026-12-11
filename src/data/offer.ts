/**
 * Every business fact on the page, ONCE: contact, prices, package names, durations, flags.
 * Copy in src/i18n/*.json never types these: it uses {placeholders} filled from `facts` below (see i18n/index.ts).
 * Empty string / null = the client has not sent it yet: the page leaves it out.
 */
export const contact = {
  whatsapp: '201021910308',            // digits only, with country code
  instagram: '',                       // TODO(client): full URL
  tiktok: '',                          // TODO(client): full URL
} as const satisfies Record<string, string>;

export const PERIODS = [1, 3] as const;                  // months
export type Period = (typeof PERIODS)[number];
export type PackageId = 'base' | 'hybrid' | 'athlete';

export const packages: { id: PackageId; name: string; price: Record<Period, number> }[] = [
  { id: 'base', name: 'Base', price: { 1: 1000, 3: 2650 } },
  { id: 'hybrid', name: 'Hybrid', price: { 1: 1500, 3: 3950 } },
  { id: 'athlete', name: 'Athlete', price: { 1: 2000, 3: 5500 } },
];

/** What the long period saves against paying month by month. */
export const saving = (p: { price: Record<Period, number> }) => p.price[1] * 3 - p.price[3];

/** Copy the client still owes, per language. '' = the sentence is left out. */
export const pending = {
  athleteFollowUp: { ar: '', en: '' }, // TODO(client): how often the Athlete package checks in (a full sentence)
  sport: { ar: '', en: '' },           // TODO(client): sport + achievements, e.g. "الجودو — بطل …"
  certification: { ar: '', en: '' },   // TODO(client): certification(s), one short line
};

/** Before / after photos. Stays false until the client sends the photos AND written permission. */
export const showResults = false as boolean;   // TODO(client)

const base = packages[0];
const ready = [48, 72];                        // hours from the Zoom call to the finished plan
const [LRI, PDI] = ['⁦', '⁩'];       // keep "48–72" in reading order inside Arabic text

/** {placeholders} usable in any i18n string. */
export const facts: Record<string, string | number> = {
  ...Object.fromEntries(packages.map((p) => [p.id, p.name])),
  basePrice: base.price[1],
  basePerDay: Math.round(base.price[1] / 30),
  months: PERIODS[1],
  readyMin: ready[0],
  readyMax: ready[1],
  readyRange: `${LRI}${ready.join('\u2060–\u2060')}${PDI}`,
  nutritionDays: 15,
  refundHours: 24,
  hybridHours: 48,
};
