import { ALL_THEMES, SKETCH_VARIANTS, THEMES, themeListeners } from './data'
import type { Theme } from './types'

/**
 * Template store. Templates are JSON files in /templates, served by /api/templates.
 * The five built-in ones are imported at build time; any extra file found by the API is added at run time.
 */
const LAYOUTS = ['right', 'left', 'top', 'behind', 'text']
export const STYLE_OPTIONS: Record<string, string[]> = {
  photoShape: ['rect', 'rounded', 'arch', 'circle', 'oval', 'hex'],
  frame: ['none', 'line', 'double', 'arch'],
  divider: ['none', 'scallop', 'zigzag', 'line'],
  button: ['pill', 'rounded', 'square'],
  title: ['normal', 'uppercase', 'italic'],
  pattern: ['none', 'dots', 'diamonds', 'lines'],
}
const REQUIRED_VARS = ['--bg', '--bg2', '--ink', '--muted', '--accent', '--accent-ink', '--line', '--serif']

const isStr = (v: unknown, max = 400): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v) // eslint-disable-line @typescript-eslint/no-explicit-any

/** Returns a clean Theme, or an explanation of what is wrong with the file. */
export function validateTemplate(x: unknown): { ok: true; template: Theme } | { ok: false; error: string } {
  if (!isObj(x)) return { ok: false, error: 'not an object' }
  if (!isStr(x.id, 60) || !/^[a-z0-9][a-z0-9-]*$/.test(x.id)) return { ok: false, error: 'id must be lowercase letters, numbers and dashes' }
  if (!isStr(x.name, 60)) return { ok: false, error: 'name is required' }
  if (!isStr(x.blurb, 300)) return { ok: false, error: 'blurb is required' }
  if (!isStr(x.category, 60)) return { ok: false, error: 'category is required' }
  if (!Array.isArray(x.swatch) || x.swatch.length < 3 || !x.swatch.every((c) => isStr(c, 40))) return { ok: false, error: 'swatch needs at least 3 colours' }
  if (!isObj(x.vars)) return { ok: false, error: 'vars is required' }
  for (const k of REQUIRED_VARS) if (!isStr(x.vars[k], 200)) return { ok: false, error: `vars is missing ${k}` }
  let preset: Theme['preset']
  if (x.preset !== undefined) {
    const p = x.preset
    const ok =
      isObj(p) && isObj(p.home) && isObj(p.event) &&
      LAYOUTS.includes(p.home.layout) && Array.isArray(p.event.layouts) && p.event.layouts.length > 0 && p.event.layouts.every((l: string) => LAYOUTS.includes(l)) &&
      ['left', 'center'].includes(p.home.align) && ['left', 'center'].includes(p.event.align) &&
      ['compact', 'comfortable', 'airy'].includes(p.home.spacing) && ['compact', 'comfortable', 'airy'].includes(p.event.spacing) &&
      ['s', 'm', 'l'].includes(p.home.headingSize) && ['s', 'm', 'l'].includes(p.event.headingSize) &&
      ['theme', 'pattern', 'plain', 'accent'].includes(p.event.bg)
    if (!ok) return { ok: false, error: 'preset is invalid' }
    preset = p as Theme['preset']
  }
  let style: Theme['style']
  if (x.style !== undefined) {
    if (!isObj(x.style)) return { ok: false, error: 'style must be an object' }
    for (const [k, v] of Object.entries(x.style)) {
      if (!(k in STYLE_OPTIONS)) return { ok: false, error: `style.${k} is not an option` }
      if (!STYLE_OPTIONS[k].includes(v as string)) return { ok: false, error: `style.${k} must be one of ${STYLE_OPTIONS[k].join(', ')}` }
    }
    style = x.style as Theme['style']
  }
  let starter: Theme['starter']
  if (x.starter !== undefined) {
    const st = x.starter
    const okBlock = (b: unknown) => isObj(b) && isStr(b.type, 60) && /^[A-Za-z]+$/.test(b.type) && isObj(b.props)
    if (!isObj(st) || !Array.isArray(st.cover) || st.cover.length > 60 || !st.cover.every(okBlock)) return { ok: false, error: 'starter.cover must be a list of { type, props } blocks (at most 60)' }
    if (st.coverProps !== undefined && !isObj(st.coverProps)) return { ok: false, error: 'starter.coverProps must be an object' }
    if (st.keep !== undefined && !(isObj(st.keep) && Object.values(st.keep).every(isObj))) return { ok: false, error: 'starter.keep must map a block type to settings' }
    if (st.pages !== undefined && !(Array.isArray(st.pages) && st.pages.length <= 8 && st.pages.every((g: unknown) => isObj(g) && isStr(g.name, 60) && (g.place === 'before' || g.place === 'after') && Array.isArray(g.content) && g.content.length <= 40 && g.content.every(okBlock)))) return { ok: false, error: 'starter.pages must be a list of { name, place: before|after, content: blocks } (at most 8)' }
    if (st.eventArt !== undefined && !(isObj(st.eventArt) && Object.values(st.eventArt).every((v) => typeof v === 'string' && /^(\/art\/|\/api\/art\/|\/api\/ai-images\/|data:image\/)/.test(v)))) return { ok: false, error: 'starter.eventArt must map a word to a picture under /art/' }
    if (st.menu !== undefined && st.menu !== 'events' && st.menu !== 'pages') return { ok: false, error: 'starter.menu must be events or pages' }
    starter = st as Theme['starter']
  }
  let art: Theme['art']
  if (x.art !== undefined) {
    const r = validateArt(x.art)
    if (typeof r === 'string') return { ok: false, error: r }
    art = r
  }
  const vars: Record<string, string> = {}
  for (const [k, v] of Object.entries(x.vars)) if (k.startsWith('--') && isStr(v, 200)) vars[k] = v
  return {
    ok: true,
    template: { id: x.id, name: x.name, blurb: x.blurb, category: x.category, swatch: x.swatch as string[], vars, order: typeof x.order === 'number' ? x.order : 999, ...(preset ? { preset } : {}), ...(style ? { style } : {}), ...(art ? { art } : {}), ...(starter ? { starter } : {}), ...(x.aiCreated === true ? { aiCreated: true } : {}), ...(x.kind === 'layout' || x.kind === 'scrapbook' || x.kind === 'website' ? { kind: x.kind } : {}) },
  }
}

/** Add or replace templates in the live list (the array is shared, so every screen sees the change). */
export function registerTemplates(list: Theme[]) {
  for (const t of list) {
    const i = THEMES.findIndex((x) => x.id === t.id)
    if (i >= 0) THEMES[i] = t
    else THEMES.push(t)
    // themeOf() looks in ALL_THEMES (a separate list made when the app starts), so a template file that is not built in must be added there too
    const j = ALL_THEMES.findIndex((x) => x.id === t.id)
    if (j >= 0) ALL_THEMES[j] = t
    else ALL_THEMES.push(t)
  }
  THEMES.sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
  themeListeners.forEach((f) => f())
}

/** Ids of the templates that belong to this person (made by the AI for their project). Everyone else only sees the shared ones. */
export const mineIds = new Set<string>()
/** The secret project token of this browser, read without changing anything (a visitor of a published site has none). */
function peekToken(): string {
  try {
    const u = new URL(location.href).searchParams.get('projectId') ?? ''
    const s = localStorage.getItem('wb-project') ?? ''
    return /^[a-f0-9]{32,64}$/.test(u) ? u : /^[a-f0-9]{32,64}$/.test(s) ? s : ''
  } catch { return '' }
}

/** A site to publish carries the person's own templates it uses, so its visitors (who cannot see the private list) get the same look. */
export function withMyTemplates<T extends object>(data: T): T {
  const d = data as any
  const used = new Set<string>([d?.root?.props?.extra?.templateId, ...(d?.content ?? []).map((p: any) => p?.props?.themeId)].filter(Boolean))
  const own = THEMES.filter((x) => mineIds.has(x.id) && used.has(x.id))
  return own.length ? ({ ...d, userTemplates: own } as T) : data
}

/** Registers the templates a published site brought with it. */
export function registerCarriedTemplates(data: unknown) {
  const list = (data as any)?.userTemplates
  if (!Array.isArray(list)) return
  const good: Theme[] = []
  for (const x of list) { const v = validateTemplate(x); if (v.ok) good.push({ ...v.template, aiCreated: true }) }
  if (good.length) registerTemplates(good)
}

/** Deletes a template the AI made: the file is removed on the server (a copy is kept in .data/template-backups), then it leaves the lists. Resolves to an error message, or '' when done. */
export async function deleteAiTemplate(id: string): Promise<string> {
  try {
    const tok = peekToken()
    const r = mineIds.has(id) && tok ? await fetch(`/api/projects/${tok}/templates?id=${encodeURIComponent(id)}`, { method: 'DELETE' }) : await fetch(`/api/templates/${id}`, { method: 'DELETE' })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) return j.message || 'Could not delete the template.'
  } catch { return 'Could not reach the server.' }
  mineIds.delete(id)
  for (const list of [THEMES, ALL_THEMES]) { const i = list.findIndex((x) => x.id === id); if (i >= 0) list.splice(i, 1) }
  themeListeners.forEach((f) => f())
  return ''
}

/** Fetch the template list from the API. Resolves to how many templates are now available; keeps the built-in ones on any failure. */
export async function loadTemplates(): Promise<number> {
  try {
    const r = await fetch('/api/templates', { cache: 'no-store' })
    if (!r.ok) throw new Error(String(r.status))
    const { templates } = (await r.json()) as { templates: unknown[] }
    const good: Theme[] = []
    for (const t of templates) {
      const v = validateTemplate(t)
      if (v.ok) good.push(v.template)
    }
    registerTemplates(good)
    // the templates this person made with the AI (private to their project)
    const tok = peekToken()
    if (tok) {
      const m = await fetch(`/api/projects/${tok}/templates`, { cache: 'no-store' }).then((x) => (x.ok ? x.json() : { templates: [] })).catch(() => ({ templates: [] }))
      const mine: Theme[] = []
      for (const x of (m.templates ?? []) as unknown[]) { const v = validateTemplate(x); if (v.ok) mine.push({ ...v.template, aiCreated: true }) }
      mineIds.clear(); mine.forEach((x) => mineIds.add(x.id))
      registerTemplates(mine)
    }
  } catch {
    /* offline or API error: built-in templates still work */
  }
  return THEMES.length
}

const ART_IMAGES = ['arch', 'sea', 'mandala', 'marigold']
const ART_SKETCHES = SKETCH_VARIANTS
const ART_GARLANDS = ['marigold', 'papel']
const ART_POSITIONS = ['top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right']

/** Checks the optional "art" block of a template. Returns the clean block, or an error message. */
function validateArt(a: unknown): Theme['art'] | string {
  if (!isObj(a)) return 'art must be an object'
  const out: NonNullable<Theme['art']> = {}
  if (a.background !== undefined) {
    const b = a.background
    if (!isObj(b) || typeof b.image !== 'string' || !ART_IMAGES.includes(b.image)) return `art.background.image must be one of ${ART_IMAGES.join(', ')}`
    if (b.opacity !== undefined && (typeof b.opacity !== 'number' || b.opacity < 0 || b.opacity > 1)) return 'art.background.opacity must be a number from 0 to 1'
    out.background = { image: b.image, ...(b.opacity !== undefined ? { opacity: b.opacity as number } : {}) }
  }
  if (a.decor !== undefined) {
    if (!Array.isArray(a.decor) || a.decor.length > 4) return 'art.decor must be a list of at most 4 items'
    out.decor = []
    for (const d of a.decor) {
      if (!isObj(d) || (d.kind !== 'garland' && d.kind !== 'sketch')) return 'art.decor[].kind must be garland or sketch'
      const ok = d.kind === 'garland' ? ART_GARLANDS : ART_SKETCHES
      if (typeof d.variant !== 'string' || !ok.includes(d.variant)) return `art.decor[].variant for ${d.kind} must be one of ${ok.join(', ')}`
      if (typeof d.position !== 'string' || !ART_POSITIONS.includes(d.position)) return `art.decor[].position must be one of ${ART_POSITIONS.join(', ')}`
      out.decor.push({ kind: d.kind, variant: d.variant, position: d.position as never })
    }
  }
  return out
}

/** Saves a template as a .json file (the same format as the files in /templates). Pictures made for it stay on the server and are linked by address. */
export function downloadTemplate(t: Theme) {
  const { aiCreated: _a, ...clean } = t as Theme & { aiCreated?: boolean }
  const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = `${t.id}.json`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
