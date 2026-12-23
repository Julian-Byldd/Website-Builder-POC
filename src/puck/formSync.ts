/* eslint-disable @typescript-eslint/no-explicit-any */
import { isTemplateArt } from './journalDefaults'
import { THEMES } from '../data'
import type { Data } from '@measured/puck'
import { config } from './config'
import { eventCards } from './journal'
import { bindOne, envOf } from './rsvpEnv'

/**
 * The answers in Build's "Your story" and "More for your website" cards and the template's blocks are the same thing, seen two ways.
 * The blocks (Customise, left panel and canvas) hold the real words. The form reads them out (INV) and writes them back (FWD), so a change in
 * either place shows in the other. A block says which question it answers with `formKey`.
 */
const s = (x: any): string => (typeof x === 'string' ? x : '')
const lab = (items: any[] | undefined, l: string) => s((items ?? []).find((i) => i.label === l)?.text)
const setLab = (items: any[] | undefined, m: Record<string, string | undefined>) => (items ?? []).map((i) => (m[i.label] !== undefined ? { ...i, text: m[i.label] } : i))
const rowsOf = (arr: any, f: (r: any) => any) => (Array.isArray(arr) ? arr : []).map(f)

/** What a block holds, as the form's fields */
const INV: Record<string, (p: any) => any> = {
  families: (p) => { const t = (i: number) => s(p.lines?.[i]?.text); return { lead: t(0), aNames: t(1), aPlace: t(2), bNames: t(4), bPlace: t(5) } },
  family: (p) => ({ grandparents: lab(p.items, 'Grandparents'), siblings: lab(p.items, 'Siblings') }),
  phototeam: (p) => ({ wall: lab(p.items, 'Guest photo wall'), photographer: lab(p.items, 'Photographer') }),
  celebrations: (p) => ({ intro: s(p.intro) }),
  party: (p) => { const side = (c: any) => rowsOf(c?.rows, (r) => ({ name: s(r.b), role: s(r.a) })); return { bride: side(p.cards?.[0]), groom: side(p.cards?.[1]) } },
  dress: (p) => ({ weather: s(p.eyebrow), wear: rowsOf(p.cards?.[0]?.rows, (r) => ({ event: s(r.a), look: s(r.b) })), pack: rowsOf(p.cards?.[1]?.rows, (r) => ({ item: s(r.b) })) }),
  rituals: (p) => ({ items: rowsOf(p.items, (i) => ({ name: s(i.label), text: s(i.text) })) }),
  travelIntro: (p) => ({ intro: s(p.intro) }),
  travel: (p) => ({ fly: lab(p.items, 'Fly into'), routes: lab(p.items, 'Popular routes'), transfer: lab(p.items, 'Airport to hotel'), visa: lab(p.items, 'Visa'), currency: lab(p.items, 'Currency'), timezone: lab(p.items, 'Time zone'), around: lab(p.items, 'Getting around') }),
  hotel: (p) => ({ name: s(p.title), blurb: s(p.intro), code: lab(p.items, 'Booking code'), bookBy: lab(p.items, 'Book by'), phone: lab(p.items, 'Phone'), email: lab(p.items, 'Email'), others: rowsOf((p.items ?? []).slice(4), (i) => ({ name: s(i.label), detail: s(i.text) })) }),
  todo: (p) => ({ items: rowsOf(p.items, (i) => ({ name: s(i.label), detail: s(i.text) })) }),
  gifts: (p) => ({ intro: s(p.intro), items: rowsOf(p.items, (i) => ({ label: s(i.label), text: s(i.text) })) }),
  faq: (p) => ({ items: rowsOf(p.items, (i) => ({ q: s(i.q), a: s(i.a) })) }),
  contacts: (p) => ({ items: rowsOf(p.items, (i) => ({ name: s(i.name), role: s(i.role), phone: s(i.phone), email: s(i.email) })) }),
}

/** The form's fields, written into a block. `sample` is the template's own version of the block: an emptied list goes back to it. */
const FWD: Record<string, (p: any, v: any, sample: any) => any> = {
  families: (p, v) => ({ ...p, lines: (p.lines ?? []).map((l: any, i: number) => { const t = [v.lead, v.aNames, v.aPlace, undefined, v.bNames, v.bPlace][i]; return t !== undefined ? { ...l, text: t } : l }) }),
  family: (p, v) => ({ ...p, items: setLab(p.items, { Grandparents: v.grandparents, Siblings: v.siblings }) }),
  phototeam: (p, v) => ({ ...p, items: setLab(p.items, { 'Guest photo wall': v.wall, Photographer: v.photographer }) }),
  celebrations: (p, v) => ({ ...p, intro: v.intro ?? p.intro }),
  party: (p, v, sm) => {
    const side = (i: number, l: any) => { const rows = rowsOf(l, (r) => ({ a: r.role ?? '', b: r.name ?? '', c: '' })); return rows.length || !Array.isArray(l) ? { ...p.cards?.[i], rows: rows.length ? rows : p.cards?.[i]?.rows } : sm?.cards?.[i] ?? { ...p.cards?.[i], rows: [] } }
    return { ...p, cards: [side(0, v.bride), side(1, v.groom)] }
  },
  dress: (p, v, sm) => {
    const wear = rowsOf(v.wear, (r) => ({ a: r.event ?? '', b: r.look ?? '', c: '' }))
    const pack = rowsOf(v.pack, (r) => ({ a: '', b: r.item ?? '', c: '' }))
    const cards = (p.cards ?? []).map((c: any, i: number) => (i === 0 ? { ...c, rows: wear.length ? wear : sm?.cards?.[0]?.rows ?? [] } : i === 1 ? { ...c, rows: pack.length ? pack : sm?.cards?.[1]?.rows ?? [] } : c))
    return { ...p, cards, eyebrow: v.weather ?? p.eyebrow }
  },
  rituals: (p, v, sm) => { const items = rowsOf(v.items, (r) => ({ label: r.name ?? '', text: r.text ?? '' })); return { ...p, items: items.length ? items : sm?.items ?? [] } },
  travelIntro: (p, v) => ({ ...p, intro: v.intro ?? p.intro }),
  travel: (p, v) => ({ ...p, items: setLab(p.items, { 'Fly into': v.fly, 'Popular routes': v.routes, 'Airport to hotel': v.transfer, Visa: v.visa, Currency: v.currency, 'Time zone': v.timezone, 'Getting around': v.around }) }),
  hotel: (p, v, sm) => {
    const others = rowsOf(v.others, (r) => ({ label: r.name ?? '', text: r.detail ?? '' }))
    const base = setLab((p.items ?? []).slice(0, 4), { 'Booking code': v.code, 'Book by': v.bookBy, Phone: v.phone, Email: v.email })
    return { ...p, title: v.name ?? p.title, intro: v.blurb ?? p.intro, items: [...base, ...(others.length ? others : (sm?.items ?? []).slice(4))] }
  },
  todo: (p, v, sm) => { const items = rowsOf(v.items, (r) => ({ label: r.name ?? '', text: r.detail ?? '' })); return { ...p, items: items.length ? items : sm?.items ?? [] } },
  gifts: (p, v, sm) => { const items = rowsOf(v.items, (r) => ({ label: r.label ?? '', text: r.text ?? '' })); return { ...p, intro: v.intro ?? p.intro, items: items.length ? items : sm?.items ?? [] } },
  faq: (p, v, sm) => { const items = rowsOf(v.items, (r) => ({ q: r.q ?? '', a: r.a ?? '' })); return { ...p, items: items.length ? items : sm?.items ?? [] } },
  contacts: (p, v, sm) => { const items = rowsOf(v.items, (r) => ({ name: r.name ?? '', role: r.role ?? '', phone: r.phone ?? '', email: r.email ?? '' })); return { ...p, items: items.length ? items : sm?.items ?? [] } },
}

/** Story and couple blocks: their words live in the top level of the story, next to the hashtag */
const isArt = (x: any) => !x || isTemplateArt(x)
const STORY = {
  inv: (p: any) => ({ eyebrow: s(p.eyebrow), chapters: rowsOf(p.chapters, (c) => ({ label: s(c.label), text: s(c.text) })), years: rowsOf(p.years, (y) => ({ year: s(y.year), text: s(y.text), ...(y.image ? { image: y.image } : {}) })), photo: isArt(p.image) ? '' : p.image }),
  fwd: (p: any, v: any, sm: any) => ({ ...p, source: 'here', eyebrow: v.eyebrow ?? p.eyebrow, chapters: v.chapters?.length ? v.chapters : sm?.chapters ?? [], years: v.years?.length ? v.years : sm?.years ?? [], image: v.photo ? v.photo : sm?.image ?? p.image }),
}
const COUPLE = {
  inv: (p: any) => { const a = p.people?.[0] ?? {}, b = p.people?.[1] ?? {}; return { bioA: s(a.bio), bioB: s(b.bio), photoA: isArt(a.photo) ? '' : a.photo, photoB: isArt(b.photo) ? '' : b.photo } },
  fwd: (p: any, v: any, sm: any) => ({ ...p, source: 'here', people: (p.people ?? []).map((x: any, i: number) => (i > 1 ? x : { ...x, bio: (i === 0 ? v.bioA : v.bioB) ?? x.bio, photo: (i === 0 ? v.photoA : v.photoB) || sm?.people?.[i]?.photo || x.photo })) }),
}

/** Sites made before the form existed have no formKey on their blocks: recognise the template's own blocks by what they hold. */
export function guessKey(type: string, p: any): string | undefined {
  if (!p) return undefined
  const labels = (p.items ?? []).map((i: any) => i?.label)
  if (type === 'Story' && p.chapters) return 'story'
  if (type === 'Couple' && p.people) return 'couple'
  if (p.lines?.[0]?.text === 'Together with their families') return 'families'
  if (p.cards?.[0]?.title === 'What to wear') return 'dress'
  if (p.cards?.[0]?.title === 'Bride’s side') return 'party'
  if (labels.includes('Grandparents')) return 'family'
  if (labels.includes('Guest photo wall')) return 'phototeam'
  if (p.title === 'The celebrations') return 'celebrations'
  if (p.title === 'A guide to our rituals') return 'rituals'
  if (p.title === 'Travel and stay' && !p.items?.length) return 'travelIntro'
  if (labels.includes('Fly into') && labels.includes('Visa')) return 'travel'
  if (labels.includes('Booking code')) return 'hotel'
  if (p.title === 'Things to do in Cancún') return 'todo'
  if (p.title === 'Gifts' && labels.includes('Honeymoon fund')) return 'gifts'
  if (p.title === 'Frequently asked questions') return 'faq'
  if (p.title === 'Who to call') return 'contacts'
  return undefined
}
const keyOf = (c: any) => (c?.props?.formKey as string | undefined) ?? guessKey(c?.type, c?.props)

/** The blocks with a formKey: on the cover and on the template's own info pages */
function eachBlock(content: any[], fn: (c: any, page: any) => any, all = false): any[] {
  return content.map((pg) => {
    if (!pg || !(pg.type === 'Cover' || pg.props?.info === 'yes')) return pg
    const kids: any[] = pg.props?.content ?? []
    const next = kids.map((c) => (all || keyOf(c) ? fn(c, pg) : c))
    return next.some((c, i) => c !== kids[i]) ? { ...pg, props: { ...pg.props, content: next } } : pg
  })
}

/** What the form should show: the answers read out of the blocks, merged over the saved story (hashtag and the like). */
export function readForm(content: any[], saved: any): any {
  const story: any = { ...(saved ?? {}) }
  const more: Record<string, any> = {}
  let found = false
  eachBlock(content, (c) => {
    const k = keyOf(c)!
    found = true
    if (k === 'story') Object.assign(story, STORY.inv(c.props))
    else if (k === 'couple') Object.assign(story, COUPLE.inv(c.props))
    else if (INV[k]) { const g = k === 'travelIntro' ? 'travel' : k; more[g] = { ...(more[g] ?? {}), ...INV[k](c.props) } }
    return c
  })
  if (!found) return saved
  story.more = more
  return story
}

/** Writes the form's answers into the blocks that differ from them. */
export function writeForm(content: any[], story: any, tid: string | undefined): any[] {
  if (!story) return content
  const tpl: any = THEMES.find((t) => t.id === tid)?.starter
  const sampleOf = (k: string, type: string) => {
    const all: any[] = [...(tpl?.cover ?? []), ...((tpl?.pages ?? []) as any[]).flatMap((g) => g.content ?? [])]
    const b = all.find((x) => (x.props?.formKey ?? guessKey(x.type, { ...(config.components as any)[x.type]?.defaultProps, ...x.props })) === k)
    return b ? { ...((config.components as any)[b.type]?.defaultProps ?? {}), ...b.props } : undefined
  }
  return eachBlock(content, (c) => {
    const k = keyOf(c)!
    const p = c.props
    const tag = (np: any) => ({ ...c, props: { ...np, formKey: k } })
    if (k === 'story' || k === 'couple') {
      const m = k === 'story' ? STORY : COUPLE
      const want = story
      const cur = m.inv(p)
      const keys = Object.keys(cur)
      if (keys.every((x) => want[x] === undefined || JSON.stringify(want[x]) === JSON.stringify((cur as any)[x]))) return p.formKey ? c : tag(p)
      return tag(m.fwd(p, want, sampleOf(k, c.type)))
    }
    const g = k === 'travelIntro' ? 'travel' : k
    const want = story.more?.[g]
    if (!want || !FWD[k]) return c
    const cur: any = INV[k](p)
    if (Object.keys(cur).every((x) => want[x] === undefined || JSON.stringify(want[x]) === JSON.stringify(cur[x]))) return p.formKey ? c : tag(p)
    return tag(FWD[k](p, want, sampleOf(k, c.type)))
  })
}

/**
 * Words and pictures that follow the forms (names, dates, the welcome, the cover photo, the memories, the events) are written into the block, so the
 * panel on the right shows exactly what the page shows. A value someone typed over by hand is left alone (it no longer matches its sample).
 */
const NEW_TEXTS: Record<string, string[]> = { SaveDate: ['shareText'], Hero: ['labelDays', 'labelCount', 'labelNights'], Couple: ['photoLabel'] }
const realPhoto = (x: any) => typeof x === 'string' && /^(data:|https?:)/.test(x)
function syncProps(c: any, env: any): any {
  const p = c.props
  let q = p
  const set = (k: string, v: any) => { if (q === p) q = { ...p }; q[k] = v }
  const follow = (field: string, kind: string, sample: any) => {
    if (p[field] !== sample || kind === 'ev') return undefined
    const v = bindOne({ [field]: p[field], bind: kind, bindField: field, bindSample: sample }, env)[field]
    return typeof v === 'string' && v !== p[field] ? v : undefined
  }
  if (Array.isArray(p.binds)) {
    const binds = p.binds.map((b: any) => { const v = follow(b.field, b.bind, b.sample); if (v === undefined) return b; set(b.field, v); return { ...b, sample: v } })
    if (binds.some((b: any, i: number) => b !== p.binds[i])) set('binds', binds)
  } else if (p.bind) {
    const f = p.bindField || 'text'
    const v = follow(f, p.bind, p.bindSample)
    if (v !== undefined) { set(f, v); set('bindSample', v) }
  }
  // texts added to a block after a site was made: fill them in with the template's words so they can be edited
  for (const k of NEW_TEXTS[c.type] ?? []) if (p[k] === undefined) set(k, (config.components as any)[c.type]?.defaultProps?.[k])
  if (c.type === 'SaveDate') {
    const home = p.photoHome ?? '/art/wc-photo.svg' // the template's own placeholder picture
    const own = p.photoSample ?? home
    if (p.photo === own) {
      const want = realPhoto(env.coverPhoto) ? env.coverPhoto : home
      if (want !== p.photo) { set('photo', want); set('photoSample', want) }
    }
  }
  if (c.type === 'Gallery' && p.source !== 'here' && env.memories?.length) {
    const want = env.memories.map((src: string) => ({ src, caption: '' }))
    if (JSON.stringify(want) !== JSON.stringify(p.images)) set('images', want)
  }
  if (c.type === 'Roster' && p.source === 'events') {
    const want = eventCards(env)
    if (JSON.stringify(want) !== JSON.stringify(p.cards)) set('cards', want)
  }
  return q === p ? c : { ...c, props: q }
}
export function syncBound(d: Data): Data {
  const cover = (d.content as any[]).find((p) => p?.type === 'Cover')
  if (!THEMES.find((t) => t.id === cover?.props?.themeId)?.starter?.flow) return d // only the long-page templates keep their pieces in step this way
  const env = envOf(d)
  const content = eachBlock(d.content as any[], (c) => syncProps(c, env), true)
  return content.some((pg, i) => pg !== (d.content as any[])[i]) ? ({ ...d, content } as Data) : d
}

/**
 * The other way round from syncBound: words a person typed over by hand in Customise (the names, the welcome words, the hashtag, the cover photo)
 * are written back to where Build keeps them, so the forms show them when you switch to Build. The piece then follows the form again.
 */
export function pullBack(d: Data): Data {
  const content = d.content as any[]
  const ci = content.findIndex((p) => p?.type === 'Cover')
  const cover = content[ci]
  if (!THEMES.find((t) => t.id === cover?.props?.themeId)?.starter?.flow) return d
  const env = envOf(d)
  let heading: string | undefined, welcome: string | undefined, hashtag: string | undefined, photo: string | undefined
  const fix = (c: any) => {
    const p = c.props
    let q = p
    const set = (k: string, v: any) => { if (q === p) q = { ...p }; q[k] = v }
    const take = (kind: string, field: string, sample: any): boolean => {
      const cur = p[field]
      if (typeof cur !== 'string' || cur === sample) return false
      if (kind === 'names' && cur.trim()) heading = cur
      else if (kind === 'story') welcome = cur
      else if (kind === 'hashtag') hashtag = cur
      else return false
      return true
    }
    if (Array.isArray(p.binds)) {
      const binds = p.binds.map((b: any) => (take(b.bind, b.field, b.sample) ? { ...b, sample: p[b.field] } : b))
      if (binds.some((b: any, i: number) => b !== p.binds[i])) set('binds', binds)
    } else if (p.bind && take(p.bind, p.bindField || 'text', p.bindSample)) set('bindSample', p[p.bindField || 'text'])
    if (c.type === 'SaveDate' && realPhoto(p.photo) && p.photo !== p.photoSample && p.photo !== env.coverPhoto) { photo = p.photo; set('photoSample', p.photo) }
    return q === p ? c : { ...c, props: q }
  }
  const pages = content.map((pg) => {
    if (!pg || !(pg.type === 'Cover' || pg.props?.info === 'yes')) return pg
    const kids: any[] = pg.props?.content ?? []
    const next = kids.map((c) => (c.props && (c.props.bind || Array.isArray(c.props.binds) || c.type === 'SaveDate') ? fix(c) : c))
    return next.some((c, i) => c !== kids[i]) ? { ...pg, props: { ...pg.props, content: next } } : pg
  })
  if (heading === undefined && welcome === undefined && hashtag === undefined && photo === undefined && pages.every((p, i) => p === content[i])) return d
  // the cover's own title and welcome (hidden behind the template's pieces) are what the form reads
  const kids: any[] = pages[ci].props.content ?? []
  const cov = { ...pages[ci], props: { ...pages[ci].props, ...(photo ? { photo } : {}), content: kids.map((c) => (c.type === 'Heading' && heading !== undefined ? { ...c, props: { ...c.props, title: heading } } : c.type === 'Welcome' && welcome !== undefined ? { ...c, props: { ...c.props, text: welcome } } : c)) } }
  const out: any = { ...d, content: pages.map((p, i) => (i === ci ? cov : p)) }
  if (hashtag !== undefined) {
    const extra = (d.root as any)?.props?.extra ?? {}
    out.root = { ...d.root, props: { ...(d.root as any)?.props, extra: { ...extra, story: { ...(extra.story ?? {}), hashtag } } } }
  }
  return out as Data
}

/**
 * An event page's name (the list on the left, the page settings on the right) and its countdown follow what is typed on the page itself:
 * change the heading in the middle and the page is renamed; change the date in the details and the countdown counts to it.
 * `nameSeen` / `dateSeen` remember the last value that was carried over, so a change made on the left or the right is not undone.
 */
export function pullEvents(d: Data): Data {
  const content = d.content as any[]
  let changed = false
  const out = content.map((pg) => {
    if (!pg || pg.type !== 'Event') return pg
    const kids: any[] = pg.props?.content ?? []
    const h = kids.find((c) => c.type === 'Heading')
    const det = kids.find((c) => c.type === 'Details')
    let props = pg.props
    let nk = kids
    const title = typeof h?.props?.title === 'string' ? h.props.title.trim() : undefined
    if (title !== undefined) {
      if (props.nameSeen === undefined) { props = { ...props, nameSeen: title }; changed = true }
      else if (title !== props.nameSeen) { props = { ...props, nameSeen: title, ...(title ? { name: title } : {}) }; changed = true }
    }
    const date = det?.props?.date
    if (typeof date === 'string') {
      if (props.dateSeen === undefined) { props = { ...props, dateSeen: date }; changed = true }
      else if (date !== props.dateSeen) {
        props = { ...props, dateSeen: date }
        nk = nk.map((c) => (c.type === 'Countdown' ? { ...c, props: { ...c.props, date } } : c))
        changed = true
      }
    }
    if (props === pg.props) return pg
    return { ...pg, props: { ...props, content: nk } }
  })
  return changed ? ({ ...d, content: out } as Data) : d
}
