import { config } from './puck/config'
import { currentTemplate, newEventFor } from './puck/site'
import { GRADIENTS, PATTERNS } from './puck/backgrounds'
import { THEME_FONTS, fontStack } from './fonts'
import { PHOTO_ART, SKETCH_VARIANTS, THEMES, registerCustomThemes } from './data'
import { templateKind } from './types'
import type { Theme } from './types'

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The AI's second family of edits: they work on the page data itself (blocks and backgrounds), not on the simplified site state.
 * The model only names a block and gives its settings. Every setting is checked here against the block's own field list
 * (type, allowed options, number range, text length), so nothing the editor does not understand can get in.
 */
export type PuckOp =
  | { op: 'addBlock'; pageId: string; block: string; props?: Record<string, unknown>; at?: 'start' | 'end' }
  | { op: 'patchBlock'; pageId: string; block: string; props: Record<string, unknown> }
  | { op: 'removeBlock'; pageId: string; block: string }
  | { op: 'placeBlock'; pageId: string; block: string; x?: number; y?: number; width?: number; height?: number; rotate?: number; opacity?: number; textSize?: number; layer?: 'front' | 'back' }
  | { op: 'setBackground'; pageId: string; background: Record<string, unknown> }
  | { op: 'addEvent'; name?: string }
  | { op: 'composePage'; pageId: string; collage?: 'yes' | 'no'; clear?: boolean; height?: number; blocks: { block: string; props?: Record<string, unknown>; x?: number; y?: number; width?: number; rotate?: number; z?: number; anim?: string; delay?: number }[] }
  | { op: 'animate'; pageId: string; block: string; anim: string; delay?: number; duration?: number }
  | { op: 'renamePage'; pageId: string; name: string }
  | { op: 'replaceText'; find: string; replace: string }
  | { op: 'setDates'; pageId: string; date?: string; end?: string; time?: string }
  | { op: 'shiftDates'; days: number; pageId?: string }
  | { op: 'createTheme'; theme: Record<string, any>; apply?: 'all' | 'events' | 'cover' }

const comps = () => config.components as Record<string, any>
const SKIP_FIELDS = new Set(['free', 'x', 'y', 'fw', 'fh', 'rot', 'opacity', 'z', 'group', 'pending', 'pushed', 'pushTop', 'room', 'roomTop', 'grow', 'anim', 'animDelay', 'animDur'])
const HEX = /^#[0-9a-fA-F]{6}$/
export const blockNames = () => Object.keys(comps()).filter((n) => comps()[n].fields && 'free' in comps()[n].fields && !/^Sticker[A-Z]/.test(n))

/** One short line per setting, so the model knows exactly what it may set. */
const describe = (f: any): string => {
  if (f.type === 'radio' || f.type === 'select') return `one of ${f.options.map((o: any) => JSON.stringify(o.value)).join('|')}`
  if (f.type === 'number') return `number${f.min !== undefined ? ` ${f.min}..${f.max}` : ''}`
  if (f.type === 'array') return `list of {${Object.entries(f.arrayFields).filter(([, a]: any) => a.type !== 'custom').map(([k, a]: any) => `${k}: ${describe(a)}`).join(', ')}} (pictures can only be added by the couple)`
  if (f.type === 'custom') return 'not editable by AI'
  return 'text'
}
export function puckSchema() {
  const blocks: Record<string, Record<string, string>> = {}
  for (const n of blockNames()) {
    const fields = comps()[n].fields
    blocks[n] = Object.fromEntries(Object.entries(fields).filter(([k, f]: any) => !SKIP_FIELDS.has(k) && f.type !== 'custom' && f.type !== 'slot').map(([k, f]: any) => [k, describe(f)]))
  }
  return {
    blocks,
    themeDesign: {
      note: 'createTheme builds a brand new look (colours, font, shapes, decorations) and applies it to the pages. Use it for any request to restyle, rebrand or theme the whole site.',
      theme: {
        name: 'short name', blurb: 'one line', bg: 'hex page colour', bg2: 'hex second page colour', ink: 'hex text colour (must contrast with bg)', muted: 'hex softer text', accent: 'hex accent', accentInk: 'hex text on accent buttons',
        font: `one of ${Object.keys(THEME_FONTS).join('|')}`,
        style: { photoShape: 'rect|rounded|arch|circle|oval|hex', frame: 'none|line|double|arch', divider: 'none|scallop|zigzag|line', button: 'pill|rounded|square', title: 'normal|uppercase|italic', pattern: 'none|dots|diamonds|lines' },
        decor: `list (max 5) of { kind: garland|sketch, variant: garland: marigold|papel; sketch: ${SKETCH_VARIANTS.join('|')} (line drawings: pick ones that belong to the theme; papel is colourful bunting and marigold are flower strands, so avoid those for non-festive themes), position: top|bottom|top-left|top-right|bottom-left|bottom-right }`,
        backgroundArt: { image: PHOTO_ART.map((p) => p.id).join('|'), opacity: 'number 0..0.4' },
      },
      apply: 'all | events | cover (default all)',
    },
    backgroundModes: ['theme', 'colour', 'gradient', 'pattern', 'image', 'video'],
    background: {
      bgMode: 'one of theme|colour|gradient|pattern|image|video (set it too when you set the other background fields)',
      bgGradient: `one of ${GRADIENTS.map((g) => g.id).join('|')}`, bgColour: 'hex like #1d3b57 (colour, pattern base, or first colour of the custom gradient)', bgColour2: 'hex (second colour of the custom gradient)', bgAngle: 'number 0..360',
      bgPattern: `one of ${PATTERNS.map((p) => p.id).join('|')}`, bgPatternColour: 'hex or empty for automatic', bgScale: 'number 0.5..4', bgOverlay: 'tint over picture/video, number 0..90', bgBlur: 'number 0..24', bgFixed: 'scroll|fixed',
    },
  }
}
/** The words a block shows (its text fields), so the model can read what is on the page before changing it. */
function textsOf(c: any) {
  const f = comps()[c.type]?.fields ?? {}
  const t: Record<string, string> = {}
  for (const [k, v] of Object.entries(c.props ?? {})) if ((f[k]?.type === 'text' || f[k]?.type === 'textarea') && typeof v === 'string' && v.trim() && !SKIP_FIELDS.has(k)) t[k] = v.slice(0, 160)
  return Object.keys(t).length ? { texts: t } : {}
}

export function puckContext(data: any) {
  return (data.content ?? []).filter((p: any) => p.type === 'Cover' || p.type === 'Event').map((p: any) => ({
    pageId: p.props.id, name: p.type === 'Cover' ? 'Home · cover' : p.props.name, background: p.props.bgMode ?? 'theme',
    freeHeight: p.props.freeH || undefined,
    blocks: (p.props.content ?? []).map((c: any) => (c.props.free === 'yes' ? { type: c.type, id: c.props.id, free: true, x: c.props.x, y: c.props.y, width: c.props.fw, height: c.props.fh || undefined, rotate: c.props.rot || 0, opacity: c.props.opacity ?? 100, z: c.props.z } : { type: c.type, id: c.props.id, ...textsOf(c) })),
  }))
}

const clean = (fields: Record<string, any>, input: Record<string, unknown>, extraOk?: (k: string, v: unknown) => unknown): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(input ?? {})) {
    const f = fields[k]
    if (extraOk) { const r = extraOk(k, v); if (r !== undefined) { out[k] = r; continue } }
    if (!f || SKIP_FIELDS.has(k)) continue
    const val = checkField(f, v)
    if (val !== undefined) out[k] = val
  }
  return out
}
function checkField(f: any, v: unknown): unknown {
  if (f.type === 'text' || f.type === 'textarea') return typeof v === 'string' && v.length <= 800 ? v : undefined
  if (f.type === 'number') { const n = Number(v); if (!Number.isFinite(n)) return undefined; return Math.min(f.max ?? 1e6, Math.max(f.min ?? -1e6, n)) }
  if (f.type === 'radio' || f.type === 'select') return f.options.some((o: any) => o.value === v) ? v : undefined
  if (f.type === 'array') {
    if (!Array.isArray(v)) return undefined
    return v.slice(0, 24).map((it) => {
      const row: Record<string, unknown> = {}
      for (const [k, af] of Object.entries(f.arrayFields as Record<string, any>)) {
        if (af.type === 'custom') { const u = (it as any)?.[k]; row[k] = typeof u === 'string' && /^https:\/\//.test(u) ? u : ''; continue }
        const c = checkField(af, (it as any)?.[k]); row[k] = c ?? (f.defaultItemProps?.[k] ?? '')
      }
      return row
    })
  }
  return undefined
}

const pageFilter = (data: any, pageId: string) => (p: any) => (p.type === 'Cover' || p.type === 'Event') && (pageId === 'all' || (pageId === 'all-events' ? p.type === 'Event' : p.props.id === pageId))
const ISO = /^\d{4}-\d{2}-\d{2}$/
const isoOk = (v: unknown): v is string => typeof v === 'string' && ISO.test(v) && !Number.isNaN(new Date(v + 'T00:00:00Z').getTime()) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const kid = (p: any, type: string) => (p.props.content ?? []).find((c: any) => c.type === type)
/** A block's settings including the defaults it shows when the saved data leaves them out (the cover's Dates block is saved empty and shows the defaults). */
const eff = (c: any) => (c ? { ...(comps()[c.type]?.defaultProps ?? {}), ...c.props } : undefined)
const setKid = (p: any, type: string, patch: Record<string, unknown>) => ({ ...p, props: { ...p.props, content: (p.props.content ?? []).map((c: any) => (c.type === type ? { ...c, props: { ...c.props, ...patch } } : c)) } })
/** The cover's first and last day follow the earliest and latest event date. */
function syncCover(data: any) {
  const days = data.content.filter((p: any) => p.type === 'Event').map((p: any) => eff(kid(p, 'Details'))?.date).filter(isoOk).sort()
  if (!days.length) return data
  return { ...data, content: data.content.map((p: any) => (p.type === 'Cover' && kid(p, 'Dates') ? setKid(p, 'Dates', { start: days[0], end: days[days.length - 1] }) : p)) }
}
const rid = (t: string) => `${t}-${Math.random().toString(36).slice(2, 8)}`

/** Validate and apply. Returns the new data and a readable list of what happened. */
export function applyPuckOps(data: any, ops: PuckOp[]): { data: any; done: string[]; skipped: string[] } {
  let cur = data
  const done: string[] = [], skipped: string[] = []
  const pageName = (p: any) => (p.type === 'Cover' ? 'the cover' : p.props.name)
  const map = (pageId: string, fn: (p: any) => any) => { cur = { ...cur, content: cur.content.map((p: any) => (pageFilter(cur, pageId)(p) ? fn(p) : p)) } }
  for (const o0 of ops ?? []) {
    const o: any = o0
    if (o && !o.pageId && typeof o.sectionId === 'string') o.pageId = o.sectionId
    const bad = (why: string) => skipped.push(`${o?.op}: ${why}`)
    switch (o?.op) {
      case 'addBlock': {
        const c = comps()[o.block]
        if (!c || !blockNames().includes(o.block)) { bad('unknown block'); break }
        const targets = cur.content.filter(pageFilter(cur, o.pageId))
        if (!targets.length) { bad('unknown page'); break }
        const props = clean(c.fields, o.props ?? {})
        map(o.pageId, (p) => {
          const item: any = { type: o.block, props: { ...structuredClone(c.defaultProps ?? {}), ...props, id: rid(o.block), aiMade: 'yes' } }
          const list = p.props.content ?? []
          let extraP: Record<string, unknown> = {}
          // On an illustrated card page everything is placed freely, so a new piece goes under the last one instead of behind the artwork
          if (p.props.collage === 'yes' && !['EnvelopeIntro', 'Particles'].includes(o.block)) {
            const bottom = Math.max(0, ...list.filter((b: any) => b.props.free === 'yes').map((b: any) => (b.props.y ?? 0) + (b.props.fh || 150)))
            Object.assign(item.props, { free: 'yes', x: 10, y: Math.round(bottom + 20), fw: 80, z: 2, align: 'center' })
            extraP = { freeH: Math.max(p.props.freeH || 0, Math.round(bottom + 20 + 200)) }
          }
          return { ...p, props: { ...p.props, ...extraP, content: o.at === 'start' ? [item, ...list] : [...list, item] } }
        })
        done.push(`Added ${c.label ?? o.block} to ${targets.map(pageName).join(', ')}`)
        break
      }
      case 'patchBlock': {
        const c = comps()[o.block] ?? Object.values(comps()).find(() => false)
        const targets = cur.content.filter(pageFilter(cur, o.pageId))
        let hit = 0
        map(o.pageId, (p) => ({ ...p, props: { ...p.props, content: (p.props.content ?? []).map((b: any) => {
          if (b.type !== o.block && b.props.id !== o.block) return b
          const fields = comps()[b.type]?.fields
          if (!fields) return b
          const props = clean(fields, o.props ?? {})
          if (!Object.keys(props).length) return b
          hit++
          return { ...b, props: { ...b.props, ...props } }
        }) } }))
        if (!targets.length || !c && !hit) { bad('unknown page or block'); break }
        if (!hit) { bad('nothing valid to change'); break }
        done.push(`Changed ${o.block}: ${Object.keys(o.props ?? {}).slice(0, 5).join(', ')}`)
        break
      }
      case 'animate': {
        const ANIM = ['none', 'fade', 'slide-up', 'slide-left', 'slide-right', 'slide-down', 'zoom', 'blur', 'flip', 'rotate', 'bounce', 'float', 'pulse', 'sway', 'glow', 'pop']
        if (!ANIM.includes(o.anim)) { bad(`animation must be one of ${ANIM.join(', ')}`); break }
        if (!cur.content.some(pageFilter(cur, o.pageId))) { bad('unknown page'); break }
        const patch: Record<string, unknown> = { anim: o.anim }
        if (o.delay !== undefined) patch.animDelay = Math.min(5, Math.max(0, Number(o.delay) || 0))
        if (o.duration !== undefined) patch.animDur = Math.min(6, Math.max(0, Number(o.duration) || 0))
        let hit = 0
        map(o.pageId, (p) => ({ ...p, props: { ...p.props, content: (p.props.content ?? []).map((b: any) => {
          if (o.block !== 'all' && b.type !== o.block && b.props.id !== o.block) return b
          if (!comps()[b.type]?.fields || !('anim' in comps()[b.type].fields)) return b
          hit++
          return { ...b, props: { ...b.props, ...patch } }
        }) } }))
        if (!hit) { bad(`no “${o.block}” block on that page`); break }
        done.push(o.anim === 'none' ? `Removed the animation from ${hit} item${hit === 1 ? '' : 's'}` : `Animated ${hit} item${hit === 1 ? '' : 's'}: ${o.anim}`)
        break
      }
      case 'composePage': {
        // Lays out a whole page of free-placed pieces in one go: stickers, cards, tap stickers, the opening animation, falling petals.
        const targets = cur.content.filter(pageFilter(cur, o.pageId))
        if (!targets.length) { bad('unknown page'); break }
        const list = Array.isArray(o.blocks) ? o.blocks.slice(0, 60) : []
        if (!list.length) { bad('no blocks to place'); break }
        const ANIMS = ['none', 'fade', 'slide-up', 'slide-left', 'slide-right', 'slide-down', 'zoom', 'blur', 'flip', 'rotate', 'bounce', 'float', 'pulse', 'sway', 'glow', 'pop']
        const num = (v: unknown, lo: number, hi: number, d: number) => (Number.isFinite(Number(v)) && v !== '' && v !== null && v !== undefined ? Math.min(hi, Math.max(lo, Number(v))) : d)
        const items: any[] = []
        let bottom = 0
        list.forEach((b: any, i: number) => {
          if (b && typeof b.block === 'string') b.block = b.block.trim()
          if (b && !b.anim) b.anim = b.animate ?? b.animation
          const c = comps()[b?.block]
          if (!c || !blockNames().includes(b.block)) { skipped.push(`composePage: unknown block ${String(b?.block).slice(0, 30)}`); return }
          const props: Record<string, unknown> = { ...structuredClone(c.defaultProps ?? {}), ...clean(c.fields, b.props ?? {}), id: rid(b.block), aiMade: 'yes' }
          const isIntro = b.block === 'EnvelopeIntro' || b.block === 'Particles'
          if (!isIntro) {
            const y = Math.round(num(b.y, -200, 8000, 0)), w = Math.round(num(b.width, 4, 100, 30) * 10) / 10
            Object.assign(props, { free: 'yes', x: Math.round(num(b.x, -30, 110, 0) * 10) / 10, y, fw: w, rot: Math.round(num(b.rotate, -180, 180, 0)), z: Math.round(num(b.z, 0, 30, 2)), align: 'center' })
            if (o.collage !== 'no') bottom = Math.max(bottom, y + w * 4.6 * 1.3)
          }
          if (b.anim && ANIMS.includes(b.anim)) props.anim = b.anim
          props.animDelay = Math.min(5, Math.max(0, Number(b.delay) || i * 0.08))
          items.push({ type: b.block, props })
        })
        if (!items.length) { bad('no valid blocks'); break }
        map(o.pageId, (p) => {
          const patch: Record<string, unknown> = { collage: o.collage === 'no' ? 'no' : 'yes', freeH: Math.round(num(o.height, 300, 8000, bottom + 60)) }
          const keep = o.clear ? (p.props.content ?? []).filter((x: any) => ['Dates', 'Countdown'].includes(x.type)).map((x: any) => ({ ...x, props: { ...x.props, show: 'no' } })) : (p.props.content ?? [])
          return { ...p, props: { ...p.props, ...patch, content: [...keep, ...items] } }
        })
        done.push(`Composed ${items.length} pieces on ${targets.map(pageName).join(', ')}`)
        break
      }
      case 'placeBlock': {
        const targets = cur.content.filter(pageFilter(cur, o.pageId))
        if (!targets.length) { bad('unknown page'); break }
        const num = (v: unknown, lo: number, hi: number) => (v === undefined || v === null || v === '' ? undefined : Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : undefined)
        const patch: Record<string, unknown> = {}
        const x = num(o.x, 0, 100), y = num(o.y, 0, 4000), w = num(o.width, 5, 100), h = num(o.height, 20, 1500), r = num(o.rotate, -180, 180), op = num(o.opacity, 5, 100), ts = num(o.textSize, 50, 300)
        if (x !== undefined) patch.x = Math.round(x * 10) / 10
        if (y !== undefined) patch.y = Math.round(y)
        if (w !== undefined) patch.fw = Math.round(w * 10) / 10
        if (h !== undefined) patch.fh = Math.round(h)
        if (r !== undefined) patch.rot = Math.round(r)
        if (op !== undefined) patch.opacity = Math.round(op)
        if (ts !== undefined) patch.textSize = Math.round(ts)
        if (!Object.keys(patch).length && o.layer !== 'front' && o.layer !== 'back') { bad('nothing to change'); break }
        let hit = 0, notFree = 0
        map(o.pageId, (p) => {
          const list: any[] = p.props.content ?? []
          const zs = list.filter((b) => b.props.free === 'yes').map((b) => Number(b.props.z) || 0)
          const top = Math.max(0, ...zs)
          let freeH = p.props.freeH
          const content = list.map((b) => {
            if (b.type !== o.block && b.props.id !== o.block) return b
            if (b.props.free !== 'yes') { notFree++; return b }
            hit++
            const np = { ...b.props, ...patch }
            if (o.layer === 'front') np.z = top + 1
            const bottom = (np.y ?? 0) + (np.fh || 60) + 56
            if (freeH && bottom > freeH && ('y' in patch || 'fh' in patch)) freeH = Math.round(bottom)
            return { ...b, props: np }
          })
          const back = o.layer === 'back' && hit ? content.map((b) => (b.props.free !== 'yes' ? b : (b.type === o.block || b.props.id === o.block) ? { ...b, props: { ...b.props, z: 0 } } : { ...b, props: { ...b.props, z: (Number(b.props.z) || 0) + 1 } })) : content
          return { ...p, props: { ...p.props, ...(freeH !== p.props.freeH ? { freeH } : {}), content: back } }
        })
        if (!hit) { bad(notFree ? `${o.block} is not free-placed, so it cannot be moved. Select it and set Position to Free first` : 'block not found'); break }
        done.push(`Moved ${o.block}: ${[...Object.entries(patch).map(([k, v]) => `${k} ${v}`), o.layer ? `layer ${o.layer}` : ''].filter(Boolean).slice(0, 5).join(', ')}`)
        break
      }
      case 'renamePage': {
        const t = cur.content.filter((p: any) => p.type === 'Event' && p.props.id === o.pageId)
        const nm = typeof o.name === 'string' ? o.name.trim().slice(0, 60) : ''
        if (!t.length || !nm) { bad('unknown event or empty name'); break }
        map(o.pageId, (p) => ({ ...p, props: { ...p.props, name: nm } }))
        done.push(`Renamed ${t[0].props.name} to “${nm}”`)
        break
      }
      case 'replaceText': {
        const find = typeof o.find === 'string' ? o.find.trim().slice(0, 60) : ''
        const rep = typeof o.replace === 'string' ? o.replace.trim().slice(0, 60) : ''
        if (!find || !rep || find === rep) { bad('nothing to replace'); break }
        const esc = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const run = (flags: string) => {
          const re = new RegExp(esc, flags)
          let n = 0
          const sub = (v: string) => v.replace(re, () => { n++; return rep })
          // which partner is it? (the cover title reads "One & Two"): used for the monogram letters
          let idx = -1
          const coverTitle = cur.content.flatMap((pg: any) => pg.type === 'Cover' ? (pg.props.content ?? []) : []).map((b: any) => b.props?.title).find((t: unknown) => typeof t === 'string' && new RegExp(esc, flags).test(t as string)) as string | undefined
          if (coverTitle) idx = coverTitle.split('&').findIndex((part) => new RegExp(esc, flags).test(part))
          const walkBlock = (b: any) => {
            const f = comps()[b.type]?.fields ?? {}
            const props = { ...b.props }
            for (const [k, v] of Object.entries(props)) {
              if (SKIP_FIELDS.has(k) || k === 'id') continue
              if ((f[k]?.type === 'text' || f[k]?.type === 'textarea') && typeof v === 'string') props[k] = sub(v)
              else if (f[k]?.type === 'array' && Array.isArray(v)) props[k] = v.map((row: any) => { const r = { ...row }; for (const [ak, af] of Object.entries(f[k].arrayFields as Record<string, any>)) if ((af.type === 'text' || af.type === 'textarea') && typeof r[ak] === 'string') r[ak] = sub(r[ak]); return r })
            }
            if (b.type === 'Monogram' && idx >= 0 && typeof props.text === 'string') {
              const m = props.text.match(/^(\S+)(\s*&\s*)(\S+)$/)
              if (m) { const parts = [m[1], m[3]]; parts[idx] = rep[0].toUpperCase(); props.text = parts[0] + m[2] + parts[1]; n++ }
            }
            return { ...b, props }
          }
          cur = { ...cur, content: cur.content.map((pg: any) => (pg.type === 'Cover' || pg.type === 'Event') ? { ...pg, props: { ...pg.props, ...(pg.type === 'Event' && typeof pg.props.name === 'string' ? { name: sub(pg.props.name) } : {}), content: (pg.props.content ?? []).map(walkBlock) } } : pg) }
          return n
        }
        const before = cur
        let n = run('g')
        if (!n) { cur = before; n = run('gi') }
        if (!n) { bad(`“${find}” is not on the site`); break }
        done.push(`Replaced “${find}” with “${rep}” (${n} place${n === 1 ? '' : 's'})`)
        break
      }
      case 'setDates': {
        const targets = cur.content.filter(pageFilter(cur, o.pageId))
        if (!targets.length) { bad('unknown page'); break }
        if (o.date !== undefined && !isoOk(o.date)) { bad('date must be YYYY-MM-DD'); break }
        if (o.end !== undefined && !isoOk(o.end)) { bad('end date must be YYYY-MM-DD'); break }
        if (o.date === undefined && o.end === undefined && typeof o.time !== 'string') { bad('no date given'); break }
        cur = { ...cur, content: cur.content.map((p: any) => {
          if (!pageFilter(cur, o.pageId)(p)) return p
          if (p.type === 'Cover') return kid(p, 'Dates') ? setKid(p, 'Dates', { ...(o.date ? { start: o.date } : {}), ...(o.end ? { end: o.end } : {}) }) : p
          let q = p
          if (o.date && kid(q, 'Details')) q = setKid(q, 'Details', { date: o.date, ...(typeof o.time === 'string' && o.time.length <= 30 ? { time: o.time } : {}) })
          else if (typeof o.time === 'string' && o.time.length <= 30 && kid(q, 'Details')) q = setKid(q, 'Details', { time: o.time })
          if (o.date && kid(q, 'Countdown')) q = setKid(q, 'Countdown', { date: o.date })
          return q
        }) }
        if (o.date && targets.every((p: any) => p.type === 'Event')) cur = syncCover(cur)
        done.push(`Set the date of ${targets.map(pageName).join(', ')} to ${[o.date, o.end].filter(Boolean).join(' – ') || o.time}`)
        break
      }
      case 'shiftDates': {
        const days = Math.round(Number(o.days))
        if (!Number.isFinite(days) || days === 0 || Math.abs(days) > 730) { bad('days must be a number between -730 and 730'); break }
        const scope = o.pageId || 'all'
        const targets = cur.content.filter(pageFilter(cur, scope))
        if (!targets.length) { bad('unknown page'); break }
        let n = 0
        const mv = (v: unknown) => (isoOk(v) ? addDays(v, days) : v)
        cur = { ...cur, content: cur.content.map((p: any) => {
          if (!pageFilter(cur, scope)(p)) return p
          let q = p
          if (p.type === 'Cover') { const d = eff(kid(q, 'Dates')); if (d) { q = setKid(q, 'Dates', { start: mv(d.start), end: mv(d.end) }); n++ } return q }
          const d = eff(kid(q, 'Details'))
          if (d && isoOk(d.date)) { q = setKid(q, 'Details', { date: mv(d.date) }); n++ }
          const c = eff(kid(q, 'Countdown'))
          if (c && isoOk(c.date)) q = setKid(q, 'Countdown', { date: mv(c.date) })
          return q
        }) }
        if (!n) { bad('no dates to move'); break }
        if (targets.some((p: any) => p.type === 'Event')) cur = syncCover(cur)
        done.push(`Moved ${n} date${n === 1 ? '' : 's'} ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ${days > 0 ? 'later' : 'earlier'}`)
        break
      }
      case 'createTheme': {
        const th = o.theme ?? {}
        const hex = (v: unknown, d: string) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d)
        const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
        const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
        const bg = hex(th.bg, '#1d1d2b'), bg2 = hex(th.bg2, bg)
        let ink = hex(th.ink, lum(bg) > 0.4 ? '#1a1a1a' : '#f5f0e6')
        if (ratio(ink, bg) < 4) ink = lum(bg) > 0.4 ? '#1a1a1a' : '#f5f0e6'
        const accent = hex(th.accent, '#d9c27a')
        let accentInk = hex(th.accentInk, lum(accent) > 0.4 ? '#1a1a1a' : '#ffffff')
        if (ratio(accentInk, accent) < 3) accentInk = lum(accent) > 0.4 ? '#1a1a1a' : '#ffffff'
        const muted = hex(th.muted, ink)
        const font = typeof th.font === 'string' && th.font in THEME_FONTS ? th.font : 'Cormorant Garamond'
        const ST: Record<string, string[]> = { photoShape: ['rect', 'rounded', 'arch', 'circle', 'oval', 'hex'], frame: ['none', 'line', 'double', 'arch'], divider: ['none', 'scallop', 'zigzag', 'line'], button: ['pill', 'rounded', 'square'], title: ['normal', 'uppercase', 'italic'], pattern: ['none', 'dots', 'diamonds', 'lines'] }
        const style: Record<string, string> = {}
        for (const [k, list] of Object.entries(ST)) if (list.includes(th.style?.[k])) style[k] = th.style[k]
        const GV: Record<string, string[]> = { garland: ['marigold', 'papel'], sketch: SKETCH_VARIANTS }
        const POS = ['top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right']
        const decor = (Array.isArray(th.decor) ? th.decor : []).filter((d: any) => GV[d?.kind]?.includes(d.variant) && POS.includes(d.position)).slice(0, 5).map((d: any) => ({ kind: d.kind, variant: d.variant, position: d.position }))
        const bgArt = th.backgroundArt && PHOTO_ART.some((a) => a.id === th.backgroundArt.image) ? { image: th.backgroundArt.image, opacity: Math.min(0.4, Math.max(0, Number(th.backgroundArt.opacity ?? 0.12))) } : undefined
        const name = (typeof th.name === 'string' && th.name.trim() ? th.name.trim() : 'Custom look').slice(0, 40)
        const id = `ai-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'look'}-${Math.random().toString(36).slice(2, 5)}`
        const base: any = THEMES.find((t) => t.id === currentTemplate(cur))
        const extra: Record<string, string> = {}
        for (const [k, v] of Object.entries((base?.vars ?? {}) as Record<string, string>)) if (!['--bg', '--bg2', '--ink', '--muted', '--accent', '--accent-ink', '--line', '--serif'].includes(k)) extra[k] = v
        if ('--card' in extra) Object.assign(extra, { '--card': bg2 === bg ? `${accent}22` : bg2, '--card-ink': ink, '--card-line': accent, '--card-line2': accent })
        const theme: Theme = {
          kind: base ? templateKind(base) : undefined,
          id, name, blurb: typeof th.blurb === 'string' ? th.blurb.slice(0, 120) : 'Made by the AI assistant', category: 'AI looks',
          vars: { '--bg': bg, '--bg2': bg2, '--ink': ink, '--muted': muted, '--accent': accent, '--accent-ink': accentInk, '--line': `${accent}99`, '--serif': fontStack(font), ...extra },
          swatch: [bg, accent, ink, bg2], style: style as any, art: decor.length || bgArt ? { ...(bgArt ? { background: bgArt } : {}), ...(decor.length ? { decor } : {}) } as any : undefined,
        }
        registerCustomThemes([theme])
        const prevList: Theme[] = (cur.root?.props?.customThemes ?? []).slice(-5)
        const where = o.apply === 'events' ? 'all-events' : o.apply === 'cover' ? cur.content.find((p: any) => p.type === 'Cover')?.props.id ?? 'all' : 'all'
        // the site header, footer and RSVP block follow the new look too (they use the site's template)
        cur = { ...cur, root: { ...cur.root, props: { ...(cur.root?.props ?? {}), customThemes: [...prevList, theme], ...(o.apply === 'events' || o.apply === 'cover' ? {} : { template: id, extra: { ...(cur.root?.props?.extra ?? {}), templateId: id } }) } } }
        const wantsPattern = style.pattern && style.pattern !== 'none'
        map(where, (p) => ({ ...p, props: { ...p.props, themeId: id, bgMode: 'theme', bg: wantsPattern ? 'pattern' : 'plain' } }))
        done.push(`New look “${name}”: ${font}, ${bg} / ${accent}${decor.length ? `, ${decor.length} decoration${decor.length === 1 ? '' : 's'}` : ''}`)
        break
      }
      case 'removeBlock': {
        let n = 0
        map(o.pageId, (p) => ({ ...p, props: { ...p.props, content: (p.props.content ?? []).filter((b: any) => { const hit = b.type === o.block || b.props.id === o.block; if (hit) n++; return !hit }) } }))
        if (!n) { bad('block not found'); break }
        done.push(`Removed ${o.block}`)
        break
      }
      case 'setBackground': {
        const fields = (config.components as any).Cover.fields
        const bg = clean(fields, o.background ?? {}, (k, v) => ((k === 'bgColour' || k === 'bgColour2' || k === 'bgPatternColour') ? (typeof v === 'string' && (HEX.test(v) || (k === 'bgPatternColour' && v === '')) ? v : undefined) : undefined))
        const allowed = ['bgMode', 'bgGradient', 'bgColour', 'bgColour2', 'bgAngle', 'bgPattern', 'bgPatternColour', 'bgScale', 'bgOverlay', 'bgBlur', 'bgFixed', 'bgImage', 'bgVideo']
        const final = Object.fromEntries(Object.entries(bg).filter(([k]) => allowed.includes(k)))
        if (typeof (o.background as any)?.bgVideo === 'string' && /^https:\/\/.+\.(mp4|webm|ogg)(\?.*)?$/i.test((o.background as any).bgVideo)) (final as any).bgVideo = (o.background as any).bgVideo
        const targets = cur.content.filter(pageFilter(cur, o.pageId))
        if (!Object.keys(final).length || !targets.length) { bad('nothing valid to change'); break }
        map(o.pageId, (p) => ({ ...p, props: { ...p.props, ...final } }))
        done.push(`Background of ${targets.map(pageName).join(', ')}: ${Object.entries(final).slice(0, 4).map(([k, v]) => `${k.replace('bg', '').toLowerCase()} ${String(v)}`).join(', ')}`)
        break
      }
      case 'addEvent': {
        const ev: any = newEventFor(cur, typeof o.name === 'string' ? o.name : undefined)
        cur = { ...cur, content: [...cur.content, ev] }
        done.push(`Added the event “${ev.props.name}”`)
        break
      }
      default:
        skipped.push('unknown operation')
    }
  }
  return { data: cur, done, skipped }
}

/** Offline fallback for the new kinds of edit (no AI key): add a named block, or choose a gradient or pattern. */
export function localPuckOps(prompt: string, data: any): PuckOp[] {
  const p = prompt.toLowerCase()
  const pages = puckContext(data)
  const named = pages.filter((x: any) => x.name && p.includes(String(x.name).toLowerCase()))
  const cover = /\b(cover|home|first page)\b/.test(p)
  const scope = named.length ? named[0].pageId : cover ? pages[0]?.pageId : 'all-events'
  const ops: PuckOp[] = []
  const swap = prompt.match(/(?:change|replace|rename|swap)\s+(?:the\s+)?(?:name\s+)?["“']?([^"”']+?)["”']?\s+(?:to|with|into|by)\s+["“']?([^"”']+?)["”']?\s*\.?$/i)
  if (swap && swap[1].split(/\s+/).length <= 3 && swap[2].split(/\s+/).length <= 3 && !named.length) return [{ op: 'replaceText', find: swap[1], replace: swap[2] }]
  const BLOCK_WORDS: Record<string, string[]> = {
    Gallery: ['gallery', 'photo grid'], Slideshow: ['slideshow', 'carousel'], Quote: ['quote'], Timeline: ['schedule', 'timeline', 'itinerary'], Faq: ['faq', 'questions'], Social: ['social', 'instagram'],
    Embed: ['embed', 'spotify'], Audio: ['music', 'song', 'audio'], Hashtag: ['hashtag'], Card: ['card'], Callout: ['callout', 'notice'], Ticker: ['scrolling', 'ticker', 'marquee'], Contact: ['contact'],
    Registry: ['registry', 'gift'], IconList: ['icon list', 'travel tips'], Stats: ['big numbers', 'stats'], Image: ['image', 'picture'], Video: ['video'], Button: ['button'], Divider: ['divider', 'line break'], Columns: ['columns'], Spacer: ['spacer', 'space'],
  }
  if (/\b(add|insert|put|create|include)\b/.test(p)) for (const [b, words] of Object.entries(BLOCK_WORDS)) if (words.some((w) => p.includes(w)) && blockNames().includes(b)) ops.push({ op: 'addBlock', pageId: scope === 'all-events' && !named.length ? pages[0]?.pageId ?? 'all-events' : scope, block: b })
  const bg: Record<string, unknown> = {}
  const g = GRADIENTS.find((x) => x.id !== 'custom' && (p.includes(x.label.toLowerCase()) || p.includes(x.id.replace('-', ' '))))
  if (g || p.includes('gradient')) { bg.bgMode = 'gradient'; bg.bgGradient = g?.id ?? 'marigold-sunset' }
  const pt = PATTERNS.find((x) => p.includes(x.label.toLowerCase()) || p.includes(x.id))
  if (!g && (pt && /pattern|background/.test(p) || p.includes('pattern'))) { bg.bgMode = 'pattern'; bg.bgPattern = pt?.id ?? 'dots' }
  if (Object.keys(bg).length) ops.push({ op: 'setBackground', pageId: scope, background: bg })
  if (/\b(add|create)\b.*\bevent\b/.test(p) && !ops.length) ops.push({ op: 'addEvent', name: (prompt.match(/event (?:called|named) ["“]?([\w\s]+)/i)?.[1] ?? '').trim() })
  return ops
}
