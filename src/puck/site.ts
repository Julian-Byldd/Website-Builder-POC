import type { Data } from '@measured/puck'
import { FUNCTION_THEMES, THEMES, toneText } from '../data'
import { templateKind } from '../types'
import type { Tone } from '../types'
import { config, newEvent } from './config'

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Whole-site actions on Puck's JSON, mirroring Website settings in the main editor. */
const pages = (d: Data) => d.content as any[]

const mapPages = (d: Data, fn: (item: any, eventIndex: number) => any): Data => {
  let i = 0
  return { ...d, content: pages(d).map((it) => (it.type === 'Event' ? fn(it, i++) : it.type === 'Cover' ? fn(it, -1) : it)) } as Data
}
const mapChildren = (it: any, fn: (c: any) => any) => ({ ...it, props: { ...it.props, content: (it.props.content ?? []).map(fn) } })

let starterN = 0
const PREV_KEYS = ['show', 'free', 'x', 'y', 'fw', 'z', 'align']
/** A template with a "starter" puts its own pieces on the cover (stickers, polaroids, envelope...). Switching template takes them away again and puts the couple's own cover pieces back. */
export function withStarter(page: any, tid: string): any {
  const wasStarter = (page.props.content ?? []).some((c: any) => c.props?.starter)
  let kids: any[] = (page.props.content ?? []).filter((c: any) => !c.props?.starter).map((c: any) => {
    if (!c.props?.starterPrev) return c
    const { starterPrev, ...rest } = c.props
    return { ...c, props: { ...rest, ...starterPrev } }
  })
  let props = { ...page.props }
  const st = THEMES.find((t) => t.id === tid)?.starter
  if (!st) return wasStarter ? { ...page, props: { ...props, collage: 'no', wide: 'no', freeH: 0, freeHd: 0, content: kids } } : { ...page, props: { ...props, content: kids } }
  kids = kids.map((c) => {
    const keep = st.keep?.[c.type]
    const prev = Object.fromEntries(PREV_KEYS.map((k) => [k, c.props[k]]))
    return { ...c, props: { ...c.props, ...(keep ?? { show: 'no' }), starterPrev: prev, ...(c.type === 'Countdown' ? { cdMig: CD_VER } : {}) } }
  })
  const comps = config.components as Record<string, any>
  const fresh = st.cover.filter((b) => comps[b.type]).map((b) => ({ type: b.type, props: { ...(comps[b.type].defaultProps ?? {}), ...b.props, id: `${b.type}-${Date.now().toString(36)}${++starterN}`, show: (b.props as any).show ?? 'yes', starter: tid } }))
  props = { ...props, wide: 'no', freeHd: 0, ...(st.coverProps ?? {}) }
  return { ...page, props: { ...props, content: [...kids, ...fresh] } }
}

/**
 * An event that only lives in the Details sheet needs just the Details form (no heading, countdown or RSVP block of its own).
 * What was taken away is kept in `layoutKids`, so choosing a page-style template again brings it back.
 */
export function shapeEvent(it: any, mode: 'page' | 'sheet'): any {
  if (it.type !== 'Event') return it
  const kids: any[] = it.props.content ?? []
  const details = kids.find((c) => c.type === 'Details')
  if (mode === 'sheet') {
    if (kids.every((c) => c.type === 'Details')) return { ...it, props: { ...it.props, pageMode: 'sheet' } }
    const keep = details ?? newEvent(1).props.content.find((c: any) => c.type === 'Details')
    return { ...it, props: { ...it.props, pageMode: 'sheet', layoutKids: kids, content: [keep] } }
  }
  const stash: any[] | undefined = it.props.layoutKids
  const { layoutKids: _l, ...rest } = it.props
  if (!stash && kids.some((c) => c.type !== 'Details')) return { ...it, props: { ...rest, pageMode: 'page' } }
  const base: any[] = stash ?? newEvent(1).props.content.map((c: any) => (c.type === 'Heading' ? { ...c, props: { ...c.props, title: it.props.name, eyebrow: '' } } : c))
  return { ...it, props: { ...rest, pageMode: 'page', content: base.map((c) => (c.type === 'Details' && details ? details : c)) } }
}

export function applyTemplate(d: Data, id: string): Data {
  const mode = templateKind(THEMES.find((t) => t.id === id)) === 'scrapbook' ? 'sheet' : 'page'
  const preset = THEMES.find((t) => t.id === id)?.preset
  const out = mapPages(d, (it, i) => {
    // Switching template also drops any custom page colour or image, so the new template's colours show everywhere.
    if (!preset) { const o = { ...it, props: { ...it.props, themeId: id, bgMode: 'theme', } }; return it.type === 'Cover' ? withStarter(o, id) : shapeEvent(o, mode) }
    if (it.type === 'Cover') {
      const { layout, align, spacing, headingSize } = preset.home
      return withStarter(mapChildren({ ...it, props: { ...it.props, themeId: id, bgMode: 'theme', layout, align, spacing } }, (c) => (c.type === 'Heading' && !c.props?.starter ? { ...c, props: { ...c.props, size: headingSize } } : c)), id)
    }
    const { layouts, align, spacing, headingSize, bg } = preset.event
    return shapeEvent(mapChildren(
      { ...it, props: { ...it.props, themeId: id, bgMode: 'theme', layout: layouts[i % layouts.length], align, spacing, bg } },
      (c) => (c.type === 'Heading' ? { ...c, props: { ...c.props, size: headingSize } } : c),
    ), mode)
  })
  const withOpen = withOpening(out, id)
  return { ...withOpen, root: { ...withOpen.root, props: { ...(withOpen.root as any).props, template: id } } } as Data
}

/** The pieces of an envelope opening page: names above, the envelope in the middle, a hint under it. All placed freely, so each can be moved, resized or replaced. */
export function envelopeOpening(o: { from?: string; names?: string; mono?: string; hint?: string; tint?: string }, tid: string) {
  const stamp = Date.now().toString(36)
  const base = { free: 'yes', align: 'center', show: 'yes', starter: tid, anim: 'none', z: 2 }
  return {
    props: { collage: 'yes', freeH: 560, align: 'center', name: 'Opening' },
    content: [
      { type: 'Heading', props: { ...base, id: `Heading-${stamp}o1`, x: 5, y: 60, fw: 90, eyebrow: o.from ?? 'Special delivery from', title: (o.names || 'Elena + Luca').replace(/\s*&\s*/g, ' + '), bind: 'namesPlus', bindField: 'title', bindSample: (o.names || 'Elena + Luca').replace(/\s*&\s*/g, ' + '), size: 'l', typed: 'no', fontMode: 'script', inkColor: '#5f8aa5', anim: 'fade-up' } },
      { type: 'EnvelopeButton', props: { ...base, id: `EnvelopeButton-${stamp}o2`, x: 17, y: 210, fw: 66, tint: o.tint ?? 'blue', mono: o.mono ?? '' } },
      { type: 'Text', props: { ...base, id: `Text-${stamp}o3`, x: 10, y: 470, fw: 80, text: o.hint ?? 'Tap the envelope to open', inkColor: '#7d9cb0', anim: 'fade-up' } },
    ],
  }
}

/** Puts the template's opening page first (and takes the old one away), or none when the template has no opening page. */
export function withOpening(d: Data, tid: string): Data {
  const rest = pages(d).filter((p) => p.type !== 'Opening')
  const o = THEMES.find((t) => t.id === tid)?.starter?.opening
  if (!o) return { ...d, content: rest } as Data
  const comps = config.components as Record<string, any>
  const stamp = Date.now().toString(36)
  const names = ((rest.find((p) => p.type === 'Cover')?.props.content ?? []).find((c: any) => c.type === 'Heading')?.props.title as string | undefined)?.replace(/\s*&\s*/g, ' + ')
  const page = {
    type: 'Opening',
    props: {
      ...(comps.Opening.defaultProps ?? {}), id: 'opening', name: 'Opening', themeId: tid, bgMode: 'theme', ...(o.props ?? {}),
      content: o.content.filter((b) => comps[b.type]).map((b, i) => ({ type: b.type, props: { ...(comps[b.type].defaultProps ?? {}), ...b.props, ...(names && b.type === 'Heading' ? { title: names, bind: 'namesPlus', bindField: 'title', bindSample: names } : {}), id: `${b.type}-${stamp}${i}`, show: 'yes', starter: tid } })),
    },
  }
  return { ...d, content: [page, ...rest] } as Data
}

/**
 * Older sites hold their own copy of the template's pieces. Find each template piece among them by its type and words (not by position, so pieces added or removed by hand do not matter) and:
 * put back the template's words on band headings the couple's names were written over, hide the wide-screen-only pieces on the phone, and link the words that follow the forms.
 */
function syncStarter(kids: any[], st: any, tid: string): { kids: any[]; hit: boolean } {
  const comps = config.components as Record<string, any>
  const tpl = (st?.cover ?? []).filter((b: any) => comps[b.type])
  const own = kids.find((c) => c.type === 'Heading' && !c.props?.starter)?.props
  const mine = (c: any) => c.props?.starter === tid
  const used = new Set<number>()
  const match = new Map<number, number>()
  const find = (type: string, ok: (c: any) => boolean) => kids.findIndex((c, i) => mine(c) && !used.has(i) && c.type === type && ok(c))
  const take = (ti: number, ki: number) => { if (ki >= 0) { used.add(ki); match.set(ti, ki) } }
  tpl.forEach((t: any, ti: number) => {
    const tp = t.props
    if (tp.bind) take(ti, find(t.type, (c) => (c.props[tp.bind === 'ev' ? 'title' : tp.bindField] ?? '') === tp.bindSample))
    else if (t.type === 'Heading') take(ti, find('Heading', (c) => c.props.title === tp.title && (c.props.eyebrow ?? '') === (tp.eyebrow ?? '')))
  })
  if (own) tpl.forEach((t: any, ti: number) => {
    if (!match.has(ti) && t.type === 'Heading') take(ti, find('Heading', (c) => c.props.title === own.title && (c.props.eyebrow ?? '') === (own.eyebrow ?? '')))
  })
  let hit = false
  const out = kids.map((c, ki) => {
    const ti = [...match.entries()].find(([, k]) => k === ki)?.[0]
    if (ti === undefined) return c
    const tp = tpl[ti].props as Record<string, any>
    let q = c.props
    if (c.type === 'Heading' && own && c.props.title === own.title && (c.props.eyebrow ?? '') === (own.eyebrow ?? '') && !(tp.title === own.title && (tp.eyebrow ?? '') === (own.eyebrow ?? ''))) q = { ...q, eyebrow: tp.eyebrow ?? '', title: tp.title }
    if (tp.bind && !q.bind) q = { ...q, bind: tp.bind, bindField: tp.bindField, bindSample: tp.bindSample, ...(tp.bindIndex !== undefined ? { bindIndex: tp.bindIndex } : {}) }
    if (tp.show === 'no' && q.show !== 'no') q = { ...q, show: 'no' }
    if (c.type === 'Heading' && tp.textSize && tp.textSize < 100 && (q.textSize ?? 100) === 100) q = { ...q, textSize: tp.textSize }
    if (q === c.props) return c
    hit = true
    return { ...c, props: q }
  })
  return { kids: out, hit }
}

/** Bump when a template changes where its countdown sits on wide screens; every site gets the new place once. */
const CD_VER = 2

/** Older sites kept the countdown where the template used to put it on wide screens (outside its band). Move it to the template's current spot, once. A countdown moved by hand afterwards stays. */
export function migrateCountdown(d: Data): Data {
  let changed = false
  const content = pages(d).map((p) => {
    // the opening page's names heading follows the cover's names (older sites typed them in once, when the page was made)
    if (p.type === 'Opening' && p.props?.syncMig !== 2) {
      let any = false
      const kids = (p.props.content ?? []).map((c: any) => {
        if (c.type !== 'Heading' || c.props?.bind || !/\S\s[+&]\s\S/.test(String(c.props?.title ?? ''))) return c
        any = true
        return { ...c, props: { ...c.props, bind: 'namesPlus', bindField: 'title', bindSample: c.props.title } }
      })
      if (!any) return p
      changed = true
      return { ...p, props: { ...p.props, content: kids, syncMig: 2 } }
    }
    const st = THEMES.find((t) => t.id === p.props?.themeId)?.starter
    const want = st?.keep?.Countdown?.d as Record<string, unknown> | undefined
    let kids: any[] = p.props?.content ?? []
    if (!want || !kids.some((c) => c.props?.starter)) return p
    let hit = false
    if (p.props.syncMig !== 2) { const r = syncStarter(kids, st, String(p.props.themeId)); kids = r.kids; hit = hit || r.hit }
    const mobile = st?.keep?.Countdown as Record<string, any> | undefined
    const next = kids.map((c) => {
      if (c.type !== 'Countdown' || c.props?.free !== 'yes') return c
      // switching template while the wide version was showing swapped the countdown's phone and wide positions: the wide position sat in the phone slot
      const swapped = c.props.x === want.x && c.props.fw === want.fw && mobile && mobile.fw !== want.fw
      if (!swapped && c.props?.cdMig === CD_VER && c.props?.d?.fw) return c
      hit = true
      const back = swapped ? { x: mobile!.x, y: mobile!.y, fw: mobile!.fw, z: mobile!.z } : {}
      return { ...c, props: { ...c.props, ...back, d: swapped ? { ...want } : { ...(c.props.d ?? {}), ...want }, cdMig: CD_VER } }
    })
    if (!hit) return p
    changed = true
    return { ...p, props: { ...p.props, content: next, syncMig: 2 } }
  })
  return changed ? ({ ...d, content } as Data) : d
}

/** A site made before the opening was a page keeps its envelope as a piece on the cover. Turn that into the opening page, so it can be edited like the rest. */
export function migrateOpening(d: Data): Data {
  const all = pages(d)
  if (all.some((p) => p.type === 'Opening')) return d
  const cover = all.find((p) => p.type === 'Cover')
  const env = (cover?.props.content ?? []).find((c: any) => c.type === 'EnvelopeIntro')
  if (!cover || !env) return d
  const e = env.props
  const kind = e.kind ?? 'envelope'
  const title = (cover.props.content ?? []).find((c: any) => c.type === 'Heading')?.props.title as string | undefined
  const tid = e.starter ?? currentTemplate(d)
  const o = kind === 'envelope'
    ? envelopeOpening({ from: e.from, names: e.names || title, mono: e.mono, hint: e.hint, tint: e.tint }, tid)
    : { props: { collage: 'yes', freeH: 0, align: 'center', sceneKind: kind, sceneFrom: e.from, sceneNames: e.names, sceneMono: e.mono, sceneHint: e.hint, sceneColA: e.colA, sceneColB: e.colB, sceneColC: e.colC, sceneBg: e.bg, sceneLine: e.line, sceneInk: e.ink, sceneArt: e.drawArt, sceneDoors: e.doorStyle }, content: [] as any[] }
  const comps = config.components as Record<string, any>
  const stamp = Date.now().toString(36)
  const page = {
    type: 'Opening',
    props: { ...(comps.Opening.defaultProps ?? {}), id: 'opening', themeId: cover.props.themeId, bgMode: 'theme', ...o.props, content: o.content.map((b: any, i: number) => ({ type: b.type, props: { ...(comps[b.type]?.defaultProps ?? {}), ...b.props, id: `${b.type}-${stamp}m${i}` } })) },
  }
  const content = all.map((p) => (p === cover ? { ...p, props: { ...p.props, content: (p.props.content ?? []).filter((c: any) => c !== env) } } : p))
  return { ...d, content: [page, ...content] } as Data
}

export function applyThemeAll(d: Data, themeId: string): Data {
  return mapPages(d, (it) => (it.type === 'Event' ? { ...it, props: { ...it.props, themeId, bgMode: 'theme' } } : it))
}

export function applyTone(d: Data, tone: Tone): Data {
  const out = mapPages(d, (it) =>
    it.type === 'Event' ? mapChildren(it, (c) => (c.type === 'Welcome' ? { ...c, props: { ...c.props, text: toneText(it.props.id, tone) } } : c)) : it,
  )
  return { ...out, root: { ...out.root, props: { ...(out.root as any).props, tone } } } as Data
}

/* ---- what the page currently uses, read from the data so the settings panel never goes stale ---- */
const events = (d: Data) => pages(d).filter((p) => p.type === 'Event')

/** The template whose theme every page uses, or the last one applied when the pages are mixed. */
export function currentTemplate(d: Data): string {
  const ids = pages(d).map((p) => p.props.themeId)
  const same = ids.length > 0 && ids.every((i) => i === ids[0]) ? ids[0] : null
  if (same && THEMES.some((t) => t.id === same)) return same as string
  return (d.root as any)?.props?.template ?? 'rajwada'
}

/** The tone whose wording every event's welcome text matches, or null when they have been edited or mixed. */
export function currentTone(d: Data): Tone | null {
  const evs = events(d)
  if (!evs.length) return null
  for (const t of ['warm', 'playful', 'classic'] as Tone[]) {
    const ok = evs.every((e) => (e.props.content ?? []).some((c: any) => c.type === 'Welcome' && c.props.text === toneText(e.props.id, t)))
    if (ok) return t
  }
  return null
}

/** The function theme shared by all events, if there is one. */
export function commonFunctionTheme(d: Data): string | null {
  const ids = events(d).map((p) => p.props.themeId)
  return ids.length && ids.every((i) => i === ids[0]) && FUNCTION_THEMES.some((t) => t.id === ids[0]) ? ids[0] : null
}

/**
 * Turns the cover page as it looks now into a template file (the same JSON as templates/*.json), so a design made by hand or by the AI can be
 * kept and shared. The colours and type come from the template currently in use.
 */
export function exportTemplate(d: Data, name: string): Record<string, unknown> {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'my-template'
  const base: any = THEMES.find((t) => t.id === currentTemplate(d)) ?? THEMES[0]
  const cover: any = pages(d).find((p: any) => p.type === 'Cover')
  const kids: any[] = (cover?.props.content ?? []).filter((c: any) => c.props?.show !== 'no' || c.props?.free === 'yes')
  const clean = (c: any) => { const { id: _i, starter: _s, starterPrev: _p, puck: _u, ...rest } = c.props ?? {}; return { type: c.type, props: { ...rest, starter: id } } }
  const free = kids.filter((c) => c.props?.free === 'yes' && c.type !== 'Countdown')
  const flow = kids.filter((c) => c.props?.free !== 'yes' && (c.props?.starter || ['EnvelopeIntro', 'Particles', 'Spacer'].includes(c.type)))
  const cd = kids.find((c) => c.type === 'Countdown' && c.props?.free === 'yes')
  return {
    order: 100, id, name, blurb: 'A cover designed in the editor. Replaces the cover with the same pieces.', category: base.category ?? 'My designs',
    swatch: base.swatch, vars: base.vars, ...(base.style ? { style: base.style } : {}), ...(base.preset ? { preset: base.preset } : {}),
    starter: {
      cover: [...flow, ...free].map(clean),
      coverProps: { collage: cover?.props.collage ?? 'no', freeH: cover?.props.freeH ?? 0, align: cover?.props.align ?? 'center' },
      keep: cd ? { Countdown: (({ id: _i, puck: _u, ...r }: any) => r)(cd.props) } : {},
    },
  }
}

/**
 * A new event page that already looks like the template in use: same colours, layout and spacing as the other events, the template's heading size,
 * and for the illustrated card templates a card page with a few of the template's own stickers and a typed heading.
 */
export function newEventFor(d: Data, name?: string): any {
  const evs = pages(d).filter((p: any) => p.type === 'Event')
  const ev: any = newEvent(evs.length + 1)
  const tid = currentTemplate(d)
  const theme: any = THEMES.find((t) => t.id === tid)
  const sample = evs[evs.length - 1] ?? pages(d)[0]
  if (name && name.trim()) { ev.props.name = name.trim().slice(0, 60); ev.props.content[0].props.title = ev.props.name }
  ev.props.themeId = tid; ev.props.bgMode = 'theme'
  const kind = templateKind(theme)
  ev.props.pageMode = kind === 'scrapbook' ? 'sheet' : 'page'
  if (theme?.preset) {
    const { layouts, align, spacing, headingSize, bg } = theme.preset.event
    Object.assign(ev.props, { layout: layouts[evs.length % layouts.length], align, spacing, bg })
    ev.props.content = ev.props.content.map((c: any) => (c.type === 'Heading' ? { ...c, props: { ...c.props, size: headingSize } } : c))
  } else if (sample) {
    for (const k of ['layout', 'align', 'spacing', 'bg']) if (sample.props[k] !== undefined) ev.props[k] = sample.props[k]
  }
  if (kind === 'scrapbook') {
    // Only the Details block is read by the sheet, so that is the whole form
    ev.props.content = ev.props.content.filter((c: any) => c.type === 'Details')
    return ev
  }
  const coverP: any = pages(d).find((p: any) => p.type === 'Cover')
  if (kind !== 'layout' && coverP?.props.collage === 'yes') {
    ev.props.collage = 'yes'
    ev.props.content = ev.props.content.map((c: any) => (c.type === 'Heading' ? { ...c, props: { ...c.props, typed: 'yes', anim: 'none' } } : c))
    const deco = ((coverP.props.content ?? []) as any[]).filter((b) => /^Sticker[A-Z]/.test(b.type) && b.props.free === 'yes' && b.props.show !== 'no' && (b.props.y ?? 0) < 520 && (b.props.fw ?? 0) < 60).slice(0, 4)
    const stamp = Date.now().toString(36)
    ev.props.content = [...deco.map((b, i) => {
      const { starter: _s, ...rest } = b.props
      return { type: b.type, props: { ...rest, id: `${b.type}-${stamp}${i}`, y: Math.min(rest.y, 360), z: 1 } }
    }), ...ev.props.content]
  }
  return ev
}
