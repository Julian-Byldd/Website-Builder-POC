import type { Data } from '@measured/puck'

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Mobile and desktop layouts of a page that has its own wide desktop layout (`wide: 'yes'`).
 *
 * Saved ("canonical") form: every element keeps the MOBILE position in x / y / fw / fh / rot / z / show, and
 * `d` holds only what differs on DESKTOP. The page keeps its mobile height in `freeH` and the desktop one in `freeHd`.
 *
 * While the editor shows the DESKTOP version, the same data is swapped ("view" form): the element's own x / y / ... are the desktop
 * values, so every drag, resize and rotate in the editor just edits what is on screen, and `d` holds the mobile values.
 * Swapped elements and pages carry `__v: 1`, so converting is safe to repeat. Everything that leaves the editor (saving, publishing,
 * previews, the AI) uses `canonOf`.
 */
export const GEO = ['x', 'y', 'fw', 'fh', 'rot', 'z', 'show', 'height'] as const

const pick = (o: any) => { const r: Record<string, unknown> = {}; for (const k of GEO) if (o?.[k] !== undefined) r[k] = o[k]; return r }
const same = (a: unknown, b: unknown) => a === b || (a == null && b == null)
export const isWide = (page: any) => page?.type && page.props?.wide === 'yes' && page.props?.collage === 'yes'

/** Mobile data -> what the desktop editor shows. */
function elToView(c: any): any {
  if (!c?.props || c.props.__v) return c
  const base = pick(c.props)
  const d = c.props.d ?? {}
  return { ...c, props: { ...c.props, ...base, ...pick(d), d: base, __v: 1 } }
}
/** What the desktop editor shows -> mobile data with the desktop differences in `d`. */
function elToCanon(c: any): any {
  if (!c?.props?.__v) return c
  const { __v, d: mobile, ...rest } = c.props
  const desk = pick(rest)
  const m = mobile ?? desk
  const diff: Record<string, unknown> = {}
  for (const k of GEO) if (!same(desk[k], m[k])) diff[k] = desk[k]
  const out: any = { ...rest, ...m }
  if (Object.keys(diff).length) out.d = diff; else delete out.d
  // a key the mobile version never had but the desktop one has
  for (const k of GEO) if (m[k] === undefined && desk[k] !== undefined && !(k in diff)) out[k] = desk[k]
  return { ...c, props: out }
}

const pageToView = (p: any): any => {
  if (!isWide(p) || p.props.__v) return p
  const kids = (p.props.content ?? []).map(elToView)
  return { ...p, props: { ...p.props, content: kids, freeHm: p.props.freeH, freeH: p.props.freeHd ?? p.props.freeH, __v: 1 } }
}
const pageToCanon = (p: any): any => {
  if (!p?.props?.__v) return p
  const { __v, freeHm, ...rest } = p.props
  const kids = (rest.content ?? []).map(elToCanon)
  const { freeHd: _o, ...r2 } = rest
  return { ...p, props: { ...r2, content: kids, freeH: freeHm ?? rest.freeH, freeHd: rest.freeH } }
}

/** Show the desktop version in the editor (only pages with their own wide layout change). */
export const toDesktopView = (d: Data): Data => ({ ...d, content: (d.content as any[]).map(pageToView) } as Data)
/** The saved form. Safe to call on data that is already saved. */
export function canonOf(d: Data): Data {
  if (!(d.content as any[]).some((p) => p?.props?.__v)) return d
  return { ...d, content: (d.content as any[]).map(pageToCanon) } as Data
}
/** Does this data still need swapping for a desktop view (a wide page with elements not yet swapped)? */
export const needsView = (d: Data) => (d.content as any[]).some((p) => (isWide(p) ? !p.props.__v || (p.props.content ?? []).some((c: any) => !c.props?.__v) : !!p?.props?.__v))
/** Elements that were added to a swapped page (a new sticker, a pasted piece) are saved-form: bring them into the view. */
export function settleView(d: Data): Data {
  return { ...d, content: (d.content as any[]).map((p) => {
    if (!isWide(p)) return p?.props?.__v ? pageToCanon(p) : p // the page stopped having its own wide layout
    if (!p.props.__v) return pageToView(p)
    const kids = p.props.content ?? []
    if (kids.every((c: any) => c.props?.__v)) return p
    return { ...p, props: { ...p.props, content: kids.map(elToView) } }
  }) } as Data
}
export const inDesktopView = (d: Data) => (d.content as any[]).some((p) => p?.props?.__v)

/**
 * Give a page its own wide layout: the mobile card sits in the middle of the wide stage and everything else stays where it is, ready to be
 * arranged. Works on saved-form data; pages that already have desktop values keep them.
 */
export const MOBILE_W = 460
export const WIDE_W = 1000
export function makeWide(page: any): any {
  const k = MOBILE_W / WIDE_W
  const left = ((WIDE_W - MOBILE_W) / 2 / WIDE_W) * 100
  const kids = (page.props.content ?? []).map((c: any) => {
    if (c.props?.free !== 'yes' || c.props.d) return c
    const x = (c.props.x ?? 8) * k + left
    const fw = c.props.fw ? c.props.fw * k : 0
    return { ...c, props: { ...c.props, d: { x: Math.round(x * 10) / 10, ...(fw ? { fw: Math.round(fw * 10) / 10 } : {}) } } }
  })
  return { ...page, props: { ...page.props, wide: 'yes', collage: 'yes', content: kids, freeHd: page.props.freeHd ?? page.props.freeH } }
}
