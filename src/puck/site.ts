import type { Data } from '@measured/puck'
import { FUNCTION_THEMES, THEMES, toneText } from '../data'
import type { Tone } from '../types'

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Whole-site actions on Puck's JSON, mirroring Website settings in the main editor. */
const pages = (d: Data) => d.content as any[]

const mapPages = (d: Data, fn: (item: any, eventIndex: number) => any): Data => {
  let i = 0
  return { ...d, content: pages(d).map((it) => (it.type === 'Event' ? fn(it, i++) : it.type === 'Cover' ? fn(it, -1) : it)) } as Data
}
const mapChildren = (it: any, fn: (c: any) => any) => ({ ...it, props: { ...it.props, content: (it.props.content ?? []).map(fn) } })

export function applyTemplate(d: Data, id: string): Data {
  const preset = THEMES.find((t) => t.id === id)?.preset
  const out = mapPages(d, (it, i) => {
    // Switching template also drops any custom page colour or image, so the new template's colours show everywhere.
    if (!preset) return { ...it, props: { ...it.props, themeId: id, bgMode: 'theme' } }
    if (it.type === 'Cover') {
      const { layout, align, spacing, headingSize } = preset.home
      return mapChildren({ ...it, props: { ...it.props, themeId: id, bgMode: 'theme', layout, align, spacing } }, (c) => (c.type === 'Heading' ? { ...c, props: { ...c.props, size: headingSize } } : c))
    }
    const { layouts, align, spacing, headingSize, bg } = preset.event
    return mapChildren(
      { ...it, props: { ...it.props, themeId: id, bgMode: 'theme', layout: layouts[i % layouts.length], align, spacing, bg } },
      (c) => (c.type === 'Heading' ? { ...c, props: { ...c.props, size: headingSize } } : c),
    )
  })
  return { ...out, root: { ...out.root, props: { ...(out.root as any).props, template: id } } } as Data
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
