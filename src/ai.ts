import { FUNCTION_THEMES, THEMES, shownThemes, libFind, themeOf, toneText, withTemplate, LIBRARY, SKETCHES } from './data'
import type { AppState, Section, Tone } from './types'

/**
 * AI edits are a short list of typed operations. The model never writes site data directly:
 * every operation is checked here against the allowed values, and anything invalid is skipped.
 */
export type Op =
  | { op: 'setTone'; tone: Tone }
  | { op: 'applyTemplate'; templateId: string }
  | { op: 'applyThemeAll'; themeId: string }
  | { op: 'setTheme'; sectionId: string; themeId: string }
  | { op: 'patchSection'; sectionId: string; patch: Record<string, unknown> }
  | { op: 'setVisible'; sectionId: string; visible: boolean }
  | { op: 'patchElement'; sectionId: string; elementId: string; patch: Record<string, unknown> }
  | { op: 'addElement'; sectionId: string; libKey: string }

const ENUM = {
  layout: ['right', 'left', 'top', 'behind', 'text'],
  align: ['left', 'center'],
  spacing: ['compact', 'comfortable', 'airy'],
  bg: ['theme', 'pattern', 'plain', 'accent'],
  bgMode: ['theme', 'colour', 'image'],
  headingSize: ['s', 'm', 'l'],
} as const
const SECTION_TEXT = ['welcome', 'title', 'eyebrow', 'venue', 'dress', 'time', 'date'] as const
const EL_ENUM = {
  align: ['left', 'center', 'right'],
  width: ['full', 'wide', 'half'],
  spacing: ['none', 'compact', 'comfortable', 'airy'],
  bg: ['none', 'soft', 'accent', 'colour'],
} as const
const HEX = /^#[0-9a-fA-F]{6}$/

/** Everything the model is allowed to use, sent with each request. */
export const SCHEMA_INFO = {
  tones: ['warm', 'playful', 'classic'],
  templates: shownThemes().map((t) => ({ id: t.id, name: t.name, about: t.blurb })),
  functionThemes: FUNCTION_THEMES.map((t) => ({ id: t.id, name: t.name, about: t.blurb })),
  sectionFields: { ...ENUM, text: SECTION_TEXT, bgColour: 'hex like #1d3b57' },
  elementFields: { ...EL_ENUM, bgColour: 'hex', text: 'only for text elements' },
  libraryKeys: [...LIBRARY, ...SKETCHES].map((l) => l.key),
}

export function siteContext(st: AppState) {
  return {
    tone: st.tone ?? 'classic',
    template: st.templateId ?? 'rajwada',
    sections: st.sections.map((s) => ({
      id: s.id, name: s.name, kind: s.kind, visible: s.visible, theme: s.themeId, layout: s.layout, align: s.align,
      spacing: s.spacing, bg: s.bg, headingSize: s.headingSize, welcome: s.welcome,
      elements: s.els.map((e) => ({ id: e.id, type: e.type, visible: e.visible })),
    })),
  }
}

const inList = (list: readonly string[], v: unknown) => typeof v === 'string' && list.includes(v)

function targets(st: AppState, sectionId: string): Section[] {
  if (sectionId === 'all-events') return st.sections.filter((s) => s.kind === 'event')
  return st.sections.filter((s) => s.id === sectionId)
}
const nameOf = (st: AppState, id: string) => (id === 'all-events' ? 'all events' : st.sections.find((s) => s.id === id)?.name ?? id)

/** Validate and apply operations in one pass. Returns the new state plus a readable list of what happened. */
export function applyOps(st: AppState, ops: Op[]): { state: AppState; done: string[]; skipped: string[] } {
  let cur = st
  const done: string[] = []
  const skipped: string[] = []
  const upd = (ids: Set<string>, fn: (s: Section) => Section) => {
    cur = { ...cur, sections: cur.sections.map((s) => (ids.has(s.id) ? fn(s) : s)) }
  }
  for (const o of ops) {
    const bad = (why: string) => skipped.push(`${o.op}: ${why}`)
    switch (o.op) {
      case 'setTone': {
        if (!inList(SCHEMA_INFO.tones, o.tone)) { bad('unknown tone'); break }
        cur = { ...cur, tone: o.tone, sections: cur.sections.map((s) => (s.kind === 'event' ? { ...s, welcome: toneText(s.id, o.tone) } : s)) }
        done.push(`Invitation tone → ${o.tone}`)
        break
      }
      case 'applyTemplate': {
        if (!THEMES.some((t) => t.id === o.templateId)) { bad('unknown template'); break }
        cur = { ...cur, templateId: o.templateId, sections: withTemplate(cur.sections, o.templateId) }
        done.push(`Template → ${themeOf(o.templateId).name}`)
        break
      }
      case 'applyThemeAll': {
        if (!FUNCTION_THEMES.some((t) => t.id === o.themeId)) { bad('unknown function theme'); break }
        cur = { ...cur, sections: cur.sections.map((s) => (s.kind === 'event' ? { ...s, themeId: o.themeId } : s)) }
        done.push(`All events → ${themeOf(o.themeId).name}`)
        break
      }
      case 'setTheme': {
        const t = targets(cur, o.sectionId)
        if (!t.length || !FUNCTION_THEMES.concat(THEMES).some((x) => x.id === o.themeId)) { bad('unknown page or theme'); break }
        upd(new Set(t.map((s) => s.id)), (s) => ({ ...s, themeId: o.themeId }))
        done.push(`${nameOf(cur, o.sectionId)} theme → ${themeOf(o.themeId).name}`)
        break
      }
      case 'patchSection': {
        const t = targets(cur, o.sectionId)
        if (!t.length) { bad('unknown page'); break }
        const p: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(o.patch ?? {})) {
          if (k in ENUM && inList(ENUM[k as keyof typeof ENUM], v)) p[k] = v
          else if ((SECTION_TEXT as readonly string[]).includes(k) && typeof v === 'string' && v.length < 600) p[k] = v
          else if (k === 'bgColour' && typeof v === 'string' && HEX.test(v)) p[k] = v
        }
        if (!Object.keys(p).length) { bad('nothing valid to change'); break }
        upd(new Set(t.map((s) => s.id)), (s) => ({ ...s, ...p }))
        done.push(`${nameOf(cur, o.sectionId)}: ${Object.entries(p).map(([k, v]) => `${k} → ${String(v).slice(0, 40)}`).join(', ')}`)
        break
      }
      case 'setVisible': {
        const t = targets(cur, o.sectionId).filter((s) => s.kind === 'event')
        if (!t.length || typeof o.visible !== 'boolean') { bad('unknown event'); break }
        upd(new Set(t.map((s) => s.id)), (s) => ({ ...s, visible: o.visible }))
        done.push(`${nameOf(cur, o.sectionId)} ${o.visible ? 'shown' : 'hidden'}`)
        break
      }
      case 'patchElement': {
        const t = targets(cur, o.sectionId)
        if (!t.length) { bad('unknown page'); break }
        const p: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(o.patch ?? {})) {
          if (k in EL_ENUM && inList(EL_ENUM[k as keyof typeof EL_ENUM], v)) p[k] = v
          else if (k === 'bgColour' && typeof v === 'string' && HEX.test(v)) p[k] = v
          else if (k === 'text' && typeof v === 'string' && v.length < 600) p[k] = v
        }
        const ids = new Set(t.map((s) => s.id))
        if (!Object.keys(p).length || !t.some((s) => s.els.some((e) => e.id === o.elementId || e.type === o.elementId))) { bad('unknown element'); break }
        upd(ids, (s) => ({ ...s, els: s.els.map((e) => (e.id === o.elementId || e.type === o.elementId ? { ...e, ...p } : e)) }))
        done.push(`${nameOf(cur, o.sectionId)} › ${o.elementId}: ${Object.entries(p).map(([k, v]) => `${k} → ${String(v).slice(0, 30)}`).join(', ')}`)
        break
      }
      case 'addElement': {
        const lib = libFind(o.libKey)
        const t = targets(cur, o.sectionId)
        if (!lib || !t.length) { bad('unknown page or element'); break }
        upd(new Set(t.map((s) => s.id)), (s) => ({
          ...s,
          els: [...s.els, { id: `${lib.type}-${Math.random().toString(36).slice(2, 7)}`, type: lib.type, visible: true, variant: lib.variant, text: lib.text }],
        }))
        done.push(`Added ${lib.label} to ${nameOf(cur, o.sectionId)}`)
        break
      }
      default:
        skipped.push('unknown operation')
    }
  }
  return { state: cur, done, skipped }
}

/** Offline fallback used when the server has no API key: simple keyword rules for the common requests. */
export function localInterpret(prompt: string, st: AppState): Op[] {
  const p = prompt.toLowerCase()
  const ops: Op[] = []
  const events = st.sections.filter((s) => s.kind === 'event')
  const named = events.filter((e) => p.includes(e.name.toLowerCase()))
  const scope = named.length ? named.map((e) => e.id) : ['all-events']

  for (const t of SCHEMA_INFO.tones) if (p.includes(t)) ops.push({ op: 'setTone', tone: t as Tone })
  if (/formal|traditional/.test(p) && !ops.length) ops.push({ op: 'setTone', tone: 'classic' })
  if (/fun|cheeky|casual/.test(p) && !ops.length) ops.push({ op: 'setTone', tone: 'playful' })
  for (const t of shownThemes()) if (p.includes(t.name.toLowerCase())) ops.push({ op: 'applyTemplate', templateId: t.id })
  for (const t of FUNCTION_THEMES) {
    if (!p.includes(t.name.toLowerCase())) continue
    if (named.length) scope.forEach((id) => ops.push({ op: 'setTheme', sectionId: id, themeId: t.id }))
    else ops.push({ op: 'applyThemeAll', themeId: t.id })
  }
  const patch: Record<string, string> = {}
  if (/cent(er|re)/.test(p)) patch.align = 'center'
  else if (/\bleft\b/.test(p)) patch.align = 'left'
  if (/airy|spacious|more space|breathing/.test(p)) patch.spacing = 'airy'
  else if (/compact|tighter|less space/.test(p)) patch.spacing = 'compact'
  if (/bigger|larger|big heading|large heading/.test(p)) patch.headingSize = 'l'
  else if (/smaller heading|small heading/.test(p)) patch.headingSize = 's'
  if (/photo (on )?top/.test(p)) patch.layout = 'top'
  else if (/text only|no photo/.test(p)) patch.layout = 'text'
  if (Object.keys(patch).length) scope.forEach((id) => ops.push({ op: 'patchSection', sectionId: id, patch }))
  const hide = /\bhide\b/.test(p), show = /\bshow\b|\bunhide\b/.test(p)
  if ((hide || show) && named.length) named.forEach((e) => ops.push({ op: 'setVisible', sectionId: e.id, visible: !hide }))
  return ops
}
