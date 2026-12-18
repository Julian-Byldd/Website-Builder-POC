import type { AppState, Section } from './types'

export const cover = (st: AppState): Section => st.sections.find((s) => s.kind === 'home')!

const PH1 = 'Partner one'
const PH2 = 'Partner two'

/** Build-mode fields are stored on the cover section so Build and Customise always agree. */
export function getDetails(st: AppState) {
  const h = cover(st)
  const [a = '', b = ''] = h.title.split('&').map((x) => x.trim())
  return {
    p1: a === PH1 ? '' : a,
    p2: b === PH2 ? '' : b,
    weddingTitle: h.eyebrow,
    firstDay: h.date,
    lastDay: h.dateEnd,
    location: h.venue,
    welcome: h.welcome,
    coverPhoto: h.photo,
  }
}

export const namesTitle = (p1: string, p2: string) => `${p1.trim() || PH1} & ${p2.trim() || PH2}`

export const SLUG_TAKEN = ['admin', 'www', 'test', 'demo', 'app', 'api']
export const slugOk = (s: string) => /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(s)

export function slugStatus(s: string): 'ok' | 'taken' | 'invalid' {
  if (!slugOk(s)) return 'invalid'
  return SLUG_TAKEN.includes(s) ? 'taken' : 'ok'
}

export const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** First names only, joined: "Jennifer Lee" and "Ankush Rao" give "jennifer-and-ankush". Empty until both names are filled in. */
export const autoSlug = (p1: string, p2: string) => {
  const a = slugify(p1.trim().split(/\s+/)[0] ?? '')
  const b = slugify(p2.trim().split(/\s+/)[0] ?? '')
  return a && b ? `${a}-and-${b}` : ''
}

/** The link the site is published at: the one chosen in Build, or (while it is still the placeholder) the one made from the first names. */
export const siteSlug = (st: AppState) => {
  if (st.slug && st.slug !== 'your-names') return st.slug
  const d = getDetails(st)
  return autoSlug(d.p1, d.p2) || st.slug || 'your-names'
}

export function slugSuggestions(p1: string, p2: string, loc: string): string[] {
  const a = slugify(p1) || 'one'
  const b = slugify(p2) || 'ankush'
  const l = slugify(loc.split(',')[0] ?? '')
  const out = [`${a}-weds-${b}`, l ? `${a}-and-${b}-in-${l}` : `${a}-and-${b}`, `${a.slice(0, 3)}${b.slice(0, 3)}`, `the-${b}s-say-yes`]
  return Array.from(new Set(out.filter((x) => slugOk(x))))
}

/** What stops the couple from continuing past step 2. */
export function detailsProblem(st: AppState): string | null {
  const d = getDetails(st)
  if (!d.p1 || !d.p2) return 'Add both your names to continue.'
  if (slugStatus(st.slug) !== 'ok') return 'Choose an available website link to continue.'
  return null
}

export const stepDone = (st: AppState): boolean[] => [
  true,
  detailsProblem(st) === null,
  st.sections.some((s) => s.kind === 'event' && s.visible),
  st.guests.length > 0,
]

export const householdsFor = (st: AppState, eventId: string, group?: string) =>
  st.guests.filter((g) => g.events.includes(eventId) && (!group || group === 'everyone' || g.group === group)).length

/** "Jennifer & Rajat" gives ["J", "R"]. A placeholder ("Partner one") or an empty side falls back to "A". */
export function initialsOf(title: string): [string, string] {
  const parts = (title || '').split(/&|\band\b/i).map((x) => x.trim())
  const one = (x = '') => (!x || x === PH1 || x === PH2 ? 'A' : x[0].toUpperCase())
  return [one(parts[0]), one(parts[1])]
}
