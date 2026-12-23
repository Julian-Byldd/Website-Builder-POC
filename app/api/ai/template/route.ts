import { promises as fs } from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import { validateTemplate } from '../../../../src/templates'
import { TOKEN, getProject, idOf, saveProject } from '../../../../src/server/projects'
import { randomBytes } from 'crypto'
import { KINDS, renderScene } from '../../../../src/server/scene'
import { listAiImages, ownedAiImages, saveAiImage } from '../../../../src/server/aiImages'
import { cropTo, paletteOf, smartCut } from '../../../../src/server/photoTools'
import { makeTheme } from '../../../../src/server/themeMaker'

/* eslint-disable @typescript-eslint/no-explicit-any */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

/**
 * POST /api/ai/template  { prompt, mode?: 'create' | 'edit', baseId? }
 *
 * The AI writes a template FILE in /templates, following docs/TEMPLATE-AUTHORING.md.
 * It never writes raw JSON: step 1 picks the closest existing template, step 2 returns a short "recipe"
 * (identity, colours, style, sample words, piece changes) that this route applies to a COPY of that template,
 * checks with validateTemplate, and saves. So geometry (x, y, fw, d, bands, countdown, bindings) always stays valid.
 *
 * Nothing is written to /templates. The result is saved in the PROJECT of the person who asked (body.projectId, their secret token), so it is private to them:
 * other people keep seeing only the shared templates, and the shared files (watercolour.json and the rest) are never changed. Asking to edit a shared
 * template makes the person their own copy; asking to edit a template they made earlier updates that one.
 */
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o'
const DIR = path.join(process.cwd(), 'templates')
const GUIDE = path.join(process.cwd(), 'docs', 'TEMPLATE-AUTHORING.md')
const KEEP_KEYS = new Set(['starter', 'bind', 'bindField', 'bindIndex', 'bindSample', 'free', 'd', 'show'])
const ART_DIR = path.join(process.cwd(), 'public', 'art')
/** The Watercolour journal is the model every new template starts from: its order of sections, its pieces and its way of showing events. */
const MODEL_TEMPLATE = 'watercolour'

/** Picture files the new template may point at: the ones already in public/art. */
async function artFiles(): Promise<string[]> {
  try { return (await fs.readdir(ART_DIR)).filter((n) => /^[a-z0-9-]+\.svg$/.test(n)).map((n) => `/art/${n}`) } catch { return [] }
}

/** Sticker ids (and their names) the cover may use, read from the artwork lists. */
async function stickerList(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const f of ['scrapbook.tsx', 'art.ts']) {
    try {
      const txt = await fs.readFile(path.join(process.cwd(), 'src', 'puck', f), 'utf8')
      for (const m of txt.matchAll(/^\s{2}(\w+): \{\s*label: '([^']*)'/gm)) out[m[1]] = m[2]
      for (const m of txt.matchAll(/^add\('(\w+)', '([^']*)'/gm)) out[m[1]] = m[2]
    } catch { /* ignore */ }
  }
  return out
}

/** A picture the AI drew: kept only if it is a plain SVG with no scripts, links or embedded pages. */
function cleanSvg(svg: unknown): string | null {
  if (typeof svg !== 'string') return null
  const t = svg.trim()
  if (!/^<svg[\s>]/i.test(t) || !/<\/svg>\s*$/i.test(t) || t.length > 24000) return null
  const bare = t.replace(/\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/, '')
  if (/<\s*(script|foreignObject|iframe|object|embed|image|a)\b|\son\w+\s*=|javascript:|data:|https?:|<!ENTITY|<!DOCTYPE/i.test(bare)) return null
  return /^<svg[^>]*\sxmlns=/i.test(t) ? t : t.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"')
}

/** The shared look of the Watercolour pictures: the paint, wash and line filters every picture reuses. */
let FILTERS = ''
async function watercolourFilters(): Promise<string> {
  if (FILTERS) return FILTERS
  try { const t = await fs.readFile(path.join(ART_DIR, 'wc-wedding.svg'), 'utf8'); FILTERS = t.slice(t.indexOf('<defs>'), t.indexOf('</defs>') + 7) } catch { FILTERS = '' }
  return FILTERS
}

const SKIP_KEYS = new Set(['id', 'formKey', 'type', 'href', 'link', 'links', 'sticker', 'anim', 'action', 'shape', 'tint', 'align', 'spacing', 'look', 'source', 'columns', 'kind', 'starter', 'bind', 'bindField', 'bindIndex', 'bindSample', 'free', 'show', 'band', 'typed', 'fontMode', 'cardColor', 'inkColor', 'alt', 'url', 'email', 'phone', 'tel', 'size', 'max', 'gap', 'name', 'sampleName', 'binds', 'd'])
/** Every word and picture of a template that the AI may rewrite, by a short path (c3.items.0.text = piece 3 of the cover; p2.5.title = piece 5 of info page 2). Words linked to the forms are left out. */
function slotsOf(t: any): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (v: any, at: string, skipKeys: Set<string>) => {
    if (out.size >= 500) return
    if (typeof v === 'string') {
      const k = at.split('.').pop() ?? ''
      if (/garland/i.test(v)) return // the garland strips between sections are dividers, not pictures: they stay as they are
      if (v.length < 2 || v.length > 400 || SKIP_KEYS.has(k) || skipKeys.has(k) || /^(#[0-9a-f]{3,8}|https?:|mailto:|tel:|yes|no|none)/i.test(v) || /^[\d\s.:\-–/+]+$/.test(v) || /@/.test(v)) return
      out.set(at, v); return
    }
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${at}.${i}`, skipKeys)); return }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!SKIP_KEYS.has(k)) walk(x, `${at}.${k}`, skipKeys)
  }
  const piece = (c: any, at: string) => {
    const p = c?.props ?? {}
    const bound = new Set<string>([...(p.bind ? [p.bindField || 'text'] : []), ...(Array.isArray(p.binds) ? p.binds.map((b: any) => b.field) : [])])
    for (const [k, x] of Object.entries(p)) if (!SKIP_KEYS.has(k)) walk(x, `${at}.${k}`, bound)
  }
  ;(t.starter?.cover ?? []).forEach((c: any, i: number) => piece(c, `c${i}`))
  ;(t.starter?.pages ?? []).forEach((pg: any, pi: number) => (pg.content ?? []).forEach((c: any, ci: number) => piece(c, `p${pi}.${ci}`)))
  return out
}
/** Writes a value into a template at a slot path; false when the path does not lead to a string. */
function setSlot(t: any, at: string, value: string): boolean {
  const parts = at.split('.')
  let node: any, rest: string[]
  if (parts[0].startsWith('c')) { node = t.starter?.cover?.[Number(parts[0].slice(1))]?.props; rest = parts.slice(1) }
  else { node = t.starter?.pages?.[Number(parts[0].slice(1))]?.content?.[Number(parts[1])]?.props; rest = parts.slice(2) }
  if (!node || !rest.length) return false
  for (const k of rest.slice(0, -1)) { node = node?.[k]; if (node == null) return false }
  const last = rest[rest.length - 1]
  if (typeof node?.[last] !== 'string') return false
  node[last] = value
  return true
}

/** "use the photos I uploaded earlier": the person means pictures they already gave, without picking them again. */
const EARLIER = /\b(uploaded|earlier|previous|same|my|these|those)\b[^.]{0,30}\b(photos?|pictures?|images?)\b|\b(photos?|pictures?|images?)\b[^.]{0,30}\b(uploaded|earlier|gave|shared|before)\b/i
/** "put my photos on the page": the photos are shown in the polaroid and gallery. They are always a reference for the place, colours and decor. */
const PHOTOS_ON_PAGE = /\b(put|place|show|include|display|insert)\b[^.]{0,40}\b(photos?|pictures?|images?)\b/i

/** A plain copy on disk (template file plus its drawings), ready to be copied into /templates and /public/art. Only where the disk is yours to write to. */
async function writeCopy(t: any, art: { name: string; svg: string }[], artUrl: (n: string) => string, painted: { name: string; url: string; data: Buffer }[]): Promise<string> {
  if (process.env.NODE_ENV === 'production' && process.env.WB_TEMPLATE_WRITE !== '1') return ''
  try {
    const dir = path.join(process.cwd(), '.data', 'generated-templates', t.id)
    await fs.mkdir(path.join(dir, 'templates'), { recursive: true }); await fs.mkdir(path.join(dir, 'public', 'art'), { recursive: true })
    let json = JSON.stringify(t, null, 2)
    for (const a of art) { json = json.split(artUrl(a.name)).join(`/art/${a.name}.svg`); await fs.writeFile(path.join(dir, 'public', 'art', `${a.name}.svg`), a.svg) }
    for (const a of painted) { json = json.split(a.url).join(`/art/${a.name}.webp`); await fs.writeFile(path.join(dir, 'public', 'art', `${a.name}.webp`), a.data) }
    await fs.writeFile(path.join(dir, 'templates', `${t.id}.json`), json + '\n')
    return `.data/generated-templates/${t.id}`
  } catch { return '' }
}

const GEOMETRY = new Set(['x', 'y', 'fw', 'fh', 'rot', 'z', 'height', 'freeH', 'freeHd'])

async function ask(key: string, system: string, user: string, tool: { name: string; description: string; parameters: any }, max = 6000, images: string[] = []) {
  const r = await fetch(`${(process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL, max_completion_tokens: max, messages: [{ role: 'system', content: system }, { role: 'user', content: images.length ? [{ type: 'text', text: user }, ...images.map((u) => ({ type: 'image_url', image_url: { url: u, detail: 'low' } }))] : user }],
      tools: [{ type: 'function', function: tool }], tool_choice: { type: 'function', function: { name: tool.name } },
    }),
  })
  if (!r.ok) throw new Error(`The AI service answered ${r.status}`)
  const data = await r.json()
  const call = data.choices?.[0]?.message?.tool_calls?.[0]
  if (!call) throw new Error('The AI returned nothing')
  return JSON.parse(call.function?.arguments ?? '{}')
}

async function readAll() {
  const out: Record<string, any> = {}
  // the templates people can pick, and the reference ones kept in templates/reference (the AI may copy from either)
  for (const dir of [DIR, path.join(DIR, 'reference')]) {
    let names: string[] = []
    try { names = (await fs.readdir(dir)).filter((n) => n.endsWith('.json')) } catch { continue }
    for (const f of names) {
      try { const j = JSON.parse(await fs.readFile(path.join(dir, f), 'utf8')); if (j?.id) out[j.id] = j } catch { /* skip broken files */ }
    }
  }
  return out
}

/** replaces `find` inside every text value of a piece (and its bindSample, so the form link keeps matching) */
function swapText(props: any, find: string, rep: string) {
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === 'string' && !['starter', 'bind', 'bindField', 'type', 'sticker', 'anim', 'action', 'shape', 'tint', 'fontMode', 'align'].includes(k) && v.includes(find)) props[k] = v.split(find).join(rep)
  }
}

export async function POST(req: Request) {
  const key = process.env.OPENAI_API_KEY
  if (!key) return NextResponse.json({ error: 'no-key', message: 'The AI key is not set on the server.' }, { status: 501 })
  let body: { prompt?: string; mode?: string; baseId?: string; projectId?: string; imageIds?: string[] }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad-request' }, { status: 400 }) }
  const prompt = String(body.prompt ?? '').slice(0, 1200).trim()
  if (!prompt) return NextResponse.json({ error: 'empty' }, { status: 400 })
  const token = String(body.projectId ?? '')
  if (!TOKEN.test(token)) return NextResponse.json({ error: 'no-project', message: 'Open your own project link first: new templates are saved to your project.' }, { status: 400 })

  try {
    // photos the person chose in the chat (uploaded or generated): they become the template's own pictures, in the places the model template has pictures
    let ids = (Array.isArray(body.imageIds) ? body.imageIds : []).map(String).slice(0, 12)
    if (!ids.length && EARLIER.test(prompt) && !/\bnew\b[^.]{0,20}\b(photos?|pictures?|images?)\b/i.test(prompt)) ids = (await listAiImages(token)).filter((i) => i.source === 'upload').slice(0, 4).map((i) => i.id)
    const photos = await ownedAiImages(token, ids)
    // the main colours of each photo: the template's colours are taken from them
    const colours = await Promise.all(photos.slice(0, 6).map((p) => paletteOf(p.data).catch(() => [] as string[])))
    const shared = await readAll()
    const mineT: Record<string, any> = ((await getProject(token).catch(() => null))?.templates ?? {}) as Record<string, any>
    const all: Record<string, any> = { ...shared, ...mineT }
    const scrap = Object.values(all).filter((t) => t.kind === 'scrapbook' || t.kind === 'website')
    const guide = await fs.readFile(GUIDE, 'utf8')
    const artList = await artFiles()
    const stickers = await stickerList()
    const catalogue = scrap.map((t) => ({ id: t.id, name: t.name, kind: t.kind, category: t.category, blurb: t.blurb, swatch: t.swatch, pieces: [...new Set((t.starter?.cover ?? []).map((c: any) => c.type))].join(' ') }))

    // Step 1: create or edit, and which template is the reference
    const pick = await ask(key,
      'You choose the reference template for a wedding website template job. Read the request and the catalogue. ' +
      'mode "edit" only when the person clearly asks to change an existing template by name; otherwise "create". baseId is the existing template whose layout, mood and pieces are closest to the request (for edit: the template being changed).',
      `REQUEST: ${prompt}\n\nCATALOGUE:\n${JSON.stringify(catalogue)}`,
      { name: 'pick_reference', description: 'Choose mode and reference template', parameters: { type: 'object', properties: { mode: { type: 'string', enum: ['create', 'edit'] }, baseId: { type: 'string', enum: scrap.map((t) => t.id) } }, required: ['mode', 'baseId'] } }, 300)
    const asked = body.mode === 'create' || body.mode === 'edit' ? body.mode : pick.mode
    // a new template always starts from the Watercolour journal; editing keeps the template that was named
    // (the AI's own pick of a similar template is only used for a template this person made before; every other request starts from Watercolour, even when the words suggest Rajwada or another one)
    const ownPick = [body.baseId, asked === 'edit' ? pick.baseId : ''].find((id) => id && mineT[id])
    const baseId = ownPick ?? (all[MODEL_TEMPLATE] ? MODEL_TEMPLATE : pick.baseId)
    const base = all[baseId]
    // only a template this person made can be changed in place; a shared one is copied, so the shared file never changes
    const mode: 'create' | 'edit' = asked === 'edit' && mineT[baseId] ? 'edit' : 'create'
    if (!base) return NextResponse.json({ error: 'no-base', message: 'I could not find a template to start from.' }, { status: 422 })

    // A new template from the Watercolour journal has its own maker: theme, drawings, words and checks in separate steps (src/server/themeMaker.ts)
    if (mode === 'create' && baseId === MODEL_TEMPLATE) {
      const artUrl = (n: string) => `/api/art/${idOf(token)}/${n}.svg`
      const painted: { name: string; url: string; data: Buffer }[] = []
      const tag = randomBytes(4).toString('hex')
      // "?art" marks a picture painted for the template, so it is not taken for one of the person's own photos
      const saveArt = async (name: string, data: Buffer) => { const url = `${(await saveAiImage(token, data, 'extract', `Painted for your template: ${name}`)).url}?art`; painted.push({ name: `${name}-${tag}`, url, data }); return url }
      const made = await makeTheme({ key, prompt, refs: photos, base, taken: (id) => !!all[id], artUrl, suffix: tag, saveArt })
      // "put my photos on the page": the polaroid and the gallery (and the hero, when they ask for it) show the photos; everything else stays painted
      if (photos.length && PHOTOS_ON_PAGE.test(prompt)) {
        const piece = (type: string) => made.template.starter.cover.find((c: any) => c.type === type)?.props
        const cut = async (i: number, ratio: number, label: string) => (await saveAiImage(token, await smartCut(photos[i].data, ratio), 'extract', label)).url
        try {
          const save = piece('SaveDate'), gal = piece('Gallery'), hero = piece('Hero')
          if (save) save.photo = await cut(0, 4 / 5, 'Save the date photo')
          if (gal) { gal.source = 'here'; gal.images = await Promise.all(photos.slice(0, 9).map(async (_, i) => ({ src: await cut(i, 1, 'Gallery photo'), caption: '' }))) }
          if (hero && /\b(hero|cover|top|main picture|first picture)\b/i.test(prompt)) hero.art = await cut(0, 2 / 3, 'Hero photo')
          made.notes.push('your photos are on the page too')
        } catch (e) { made.notes.push(`a photo could not be placed: ${e instanceof Error ? e.message : 'error'}`) }
      }
      made.template.order = Math.max(0, ...Object.values(all).map((x: any) => (typeof x.order === 'number' ? x.order : 0))) + 1
      const v = validateTemplate(made.template)
      if (!v.ok) return NextResponse.json({ error: 'invalid', message: `The template did not pass the checks: ${v.error}` }, { status: 422 })
      await saveProject(token, { template: { id: made.template.id, tpl: made.template }, art: made.art })
      const file = await writeCopy(made.template, made.art, artUrl, painted)
      return NextResponse.json({ ok: true, mode, id: made.template.id, name: made.template.name, base: baseId, message: made.message, notes: [...(photos.length ? [`used ${photos.length} photo${photos.length === 1 ? '' : 's'} as a reference`] : []), ...made.notes], file, private: true })
    }

    // Step 2: the recipe, written against the guide and the reference's own pieces
    const cover: any[] = base.starter?.cover ?? []
    const index = cover.map((c, i) => ({ i, type: c.type, free: c.props.free, x: c.props.x, y: c.props.y, fw: c.props.fw, show: c.props.show, text: c.props.title ?? c.props.text ?? c.props.eyebrow ?? c.props.line1 ?? '', sticker: c.props.sticker, art: c.props.art, photo: c.props.photo, src: c.props.src, image: c.props.image, tint: c.props.tint, cardColor: c.props.cardColor, inkColor: c.props.inkColor }))
    const pagePics: { k: string; page: string; src: string }[] = []
    ;(base.starter?.pages ?? []).forEach((pg: any, pi: number) => (pg.content ?? []).forEach((c: any, ci: number) => { if (c.type === 'Picture' && typeof c.props?.src === 'string' && !/garland/i.test(c.props.src)) pagePics.push({ k: `p${pi}.${ci}`, page: pg.name, src: c.props.src }) }))
    const types = [...new Set(Object.values(all).flatMap((t: any) => (t.starter?.cover ?? []).map((c: any) => c.type)))].sort()
    const system =
      'You make wedding website TEMPLATE FILES by editing a copy of a reference template. Follow the authoring guide exactly. ' +
      'You do not write geometry: positions, sizes, bands, the countdown and the form links stay as in the reference. You change identity, colours, fonts, style, sample words, and which artwork/pieces are used. ' +
      'Every colour you choose must be readable: text colour against its background has enough contrast. Make the result clearly different from the reference when asked for a new look (new palette, new fonts from the loaded list, new artwork that fits the theme). ' +
      'In `pieces`, `set` changes settings of piece number i (colours: cardColor, inkColor, tint; words: title, text, eyebrow, intro, line1, small; artwork: you may change `type` only to a type from ALLOWED_TYPES that is the same kind of thing, for example one sticker for another). ' +
      'Use `texts` to change a sample word everywhere, for example the sample couple names or venue, with the exact current text in `find`. ' +
      'Keep text warm, short, without em dashes, and original (no quotes from books, films or songs). ' +
      'THE WATERCOLOUR JOURNAL IS THE MODEL: keep its structure (hero with countdown, save the date, story, couple, families, party, gallery, hashtag, then the info pages) and re-dress it for the theme the person described. ' +
      'THE HERO PICTURE IS REQUIRED: the hero art of the model template shows a beach with palms, so it must always be replaced when the theme is not a beach: list a hero picture (like /art/wc-hero.svg) and set { art: "new:hero" } on piece 0 (the Hero). ' +
      'A TEMPLATE WITH TOO FEW PICTURES LOOKS BARE, SO DRAW A FULL SET like the Watercolour journal has: at least 7 pictures in `art` and use every one: (1) the hero (set { art } on the Hero), (2) the story picture (set { image } on the Story piece), (3) eventArt for the welcome and the wedding events and for two more events (haldi, mehendi, sangeet, reception, brunch: your pick, written as the lowercase word), (4) a picture for each entry of PAGE_PICTURES that is not a garland (pagePictures: [{ k, src }]) showing a place or object of the theme (the journey, the stay, a landmark). Give each picture a different scene as its subject. ' +
      'ALSO REWRITE THE TRAVEL AND INFO TEXT FOR THE THEME in a second step (hotels, things to do, how to reach, celebrations, dress, rituals, gifts): that is done for you from the same recipe, so make `name`, `blurb` and the place (in `texts`) clear. ' +
      'Add 4 to 8 stickers too (see below), always. ' +
      'Change the PICTURES for the theme: point hero art (set { art } on the Hero), pictures (set { src } on a Picture, { photo } on SaveDate), and eventArt (keyword to picture, for each kind of event) at files from ART_FILES, or list NEW ones in `art` (a name and a subject; the pictures are drawn for you afterwards in the Watercolour style; refer to a picture you drew everywhere by its name, written new:<name>, for example { art: "new:hero" }). Draw new art when no existing file fits the theme (a desert fort, a Goa beach, a Kerala backwater). ' +
      'FOR AN INDIAN WEDDING THEME (or any request that says Indian, desi, Hindu, Punjabi, Rajasthani, South Indian, mehendi, sangeet, haveli and so on): draw the pictures yourself in `art`, in the same soft watercolour style as the reference pictures, and point the Hero art, the story and travel pictures and eventArt at them (for example a mandap with marigold garlands, a haveli, a lotus pond at sunset, chai and sweets, a toran with kalash pots and a rangoli, a temple). Keep them simple, with no text. Do not reuse the reference pictures that show a beach, palms, a pyramid or margaritas. ' +
      'KEEP THE DESIGN: change the template\'s default pictures, its sample words and its colours, and add stickers, but do NOT change the layout, the sizes or positions of pieces, spacing, fonts or section order, and do not switch on a background pattern or a heavy frame (leave `style.pattern` as it is). Use the Indian stickers (marigold, marigoldGarland, jasmine, paisley, henna, kolam, toran, diya, elephant, bell, mandala) for the feel instead of patterns: 3 to 6 of them, small, at the edges, never over text or buttons. Keep colours few and harmonious (a warm ivory or cream ground with deep maroon, teal or gold accents works well) and make sure every text colour has strong contrast against its background. Pictures people uploaded are never part of a template, so nothing of theirs is touched.' +
      'Change the PLACE: replace the sample venue, city and country everywhere with `texts` (read the exact current words from the pieces and the opening). ' +
      'Add 3 to 8 STICKERS in `stickers` (ids from STICKER_IDS, chosen to fit the theme: flowers, lanterns, moons, palms, arches...). They float over the page: x is a percent of the page width (0 to 90), y is pixels from the top of the page (0 to 1200, mostly around the hero and its edges), fw is the width in percent (8 to 30), rot is -20 to 20. Keep them at the edges of the hero and the section breaks, never over the heading or the buttons.\n\n' +
      `AUTHORING GUIDE:\n${guide}\n\nREFERENCE TEMPLATE (${base.id}) top-level fields:\n${JSON.stringify({ name: base.name, blurb: base.blurb, category: base.category, swatch: base.swatch, vars: base.vars, style: base.style, preset: base.preset }, null, 1)}\n\n` +
      `REFERENCE COVER PIECES (use i as the piece number):\n${JSON.stringify(index)}\n\nOPENING: ${JSON.stringify(base.starter?.opening?.props ?? {})}\n\nALLOWED_TYPES: ${types.join(', ')}\n\nFONTS LOADED BY THE APP: Cormorant Garamond, Playfair Display, DM Sans, Inter, plus the families already used in the reference vars. The existing templates show more families in their --script and --bfont vars.\n\n` +
      `PAGE_PICTURES (pictures on the info pages; set them with pagePictures): ${JSON.stringify(pagePics)}\n\n` +
      `ART_FILES: ${artList.join(', ')}\n\nSTICKER_IDS: ${JSON.stringify(stickers)}\n\n` +
      (photos.length ? `PHOTOS the person gave (shown to you after the request, in this order): ${JSON.stringify(photos.slice(0, 6).map((p, i) => ({ n: i + 1, id: p.id, mainColours: colours[i] })))}. THE COLOURS COME FROM THE PHOTOS: build "vars" and "swatch" from the mainColours of the photos (a soft light ground from the palest, the deep text and accent colours from the strongest, keep every text colour readable on its background). THE PICTURES COME FROM THE PHOTOS TOO: give "crops", each one cutting a region (x, y, w, h in percent of that photo) out of a photo for one place in the template: hero (a tall 2:3 arch: the best portrait of the couple), savedate (4:5), story (landscape), gallery (square, details such as hands, jewellery, flowers, outfits, faces), stay (a landscape picture for the hotels list), route (landscape, for how to reach), thing (landscape, for things to do), event (landscape, with event set to the lowercase event word such as haldi or sangeet). Use stay, route, thing and event crops only when the photo really shows a place, building, decor, food or landscape; never crop a person for them (they keep their drawn picture otherwise). Make 6 to 10 crops, use different regions (or different photos) for different places, and keep faces whole. Also give the order of the photos in photoOrder (ids). Do not draw a hero, story or photo picture in "art" (the photos replace them); draw only the places and objects of the theme that the photos do not cover.\n\n` : '') +
      `MODE: ${mode}${mode === 'edit' ? ` (this is the person's own template ${base.id}: it is changed in place; keep everything the person did not ask to change)` : ' (a new template of their own; give a new id that is lowercase letters, numbers and dashes, starting with inv- for a scrapbook)'}`
    const recipe = await ask(key, system, `REQUEST: ${prompt}`, {
      name: 'write_template', description: 'The changes to apply to a copy of the reference template',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'create only: new template id' },
          message: { type: 'string', description: 'One or two sentences for the person: what the template looks like and what changed.' },
          name: { type: 'string' }, blurb: { type: 'string' }, category: { type: 'string' },
          swatch: { type: 'array', items: { type: 'string' }, description: '3 to 5 colours that represent the template' },
          vars: { type: 'object', description: 'only the CSS variables that change, for example --bg, --ink, --accent, --card, --band-a, --band-b, --serif, --script' },
          style: { type: 'object', description: 'only style options that change (photoShape, frame, divider, button, title, pattern)' },
          opening: { type: 'object', description: 'only opening-page settings that change (sceneKind, sceneFrom, sceneMono, sceneHint, sceneColA, sceneColB, sceneColC, sceneBg, sceneLine, sceneInk, sceneArt)' },
          pieces: { type: 'array', items: { type: 'object', properties: { i: { type: 'number' }, type: { type: 'string' }, sticker: { type: 'string' }, set: { type: 'object' } }, required: ['i'] } },
          art: { type: 'array', description: 'the pictures to draw (another step draws them): name (lowercase letters, numbers, dashes), subject (what the scene shows, in a sentence) and like (the ART_FILES picture it takes the place of, so it gets the same shape and size: /art/wc-hero.svg for the hero, /art/wc-photo.svg for photos and gallery pictures, /art/wc-hotel.svg for most others)', items: { type: 'object', properties: { name: { type: 'string' }, subject: { type: 'string' }, like: { type: 'string' } }, required: ['name', 'subject', 'like'] } },
          eventArt: { type: 'object', description: 'keyword in an event name to a picture path (an ART_FILES path, or new:<name> for a picture you drew)' },
          pagePictures: { type: 'array', description: 'new picture for an info-page picture: k from PAGE_PICTURES, src an ART_FILES path or one of your new art', items: { type: 'object', properties: { k: { type: 'string' }, src: { type: 'string' } }, required: ['k', 'src'] } },
          stickers: { type: 'array', items: { type: 'object', properties: { sticker: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' }, fw: { type: 'number' }, rot: { type: 'number' } }, required: ['sticker', 'x', 'y', 'fw'] } },
          texts: { type: 'array', items: { type: 'object', properties: { find: { type: 'string' }, replace: { type: 'string' } }, required: ['find', 'replace'] } },
          crops: { type: 'array', description: 'only when PHOTOS were given: regions of the photos to use', items: { type: 'object', properties: { photo: { type: 'string', description: 'photo id' }, use: { type: 'string', enum: ['hero', 'savedate', 'story', 'gallery', 'stay', 'route', 'thing', 'event'] }, event: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } }, required: ['photo', 'use', 'x', 'y', 'w', 'h'] } },
          photoOrder: { type: 'array', items: { type: 'string' }, description: 'only when PHOTOS were given: their ids, the best picture for the hero first' },
        },
        required: ['message', 'name', 'blurb', 'swatch', 'vars'],
      },
    }, 6000, photos.slice(0, 6).map((p) => `data:${p.type};base64,${p.data.toString('base64')}`))

    // Step 3: the pictures are drawn one call each, and the words of the info pages are rewritten, all at the same time
    const plan: { name: string; subject: string; like?: string }[] = (Array.isArray(recipe.art) ? recipe.art : []).filter((a: any) => a?.name && a?.subject && !(photos.length && /wc-hero|wc-photo|wc-proposal/.test(String(a.like)))).slice(0, 10)
    const filters = await watercolourFilters()
    const slots = slotsOf(base)
    const sceneTool = { name: 'compose', description: 'The scene to paint', parameters: { type: 'object', properties: {
      palette: { type: 'object', properties: { sky: { type: 'string' }, glow: { type: 'string' }, ground: { type: 'string' }, water: { type: 'string' }, accent: { type: 'string' }, accent2: { type: 'string' } } },
      layers: { type: 'array', items: { type: 'object', properties: { kind: { type: 'string', enum: [...KINDS] }, x: { type: 'number' }, y: { type: 'number' }, s: { type: 'number' }, h: { type: 'number' }, c: { type: 'string' }, c2: { type: 'string' }, n: { type: 'number' }, seed: { type: 'number' } }, required: ['kind'] } } }, required: ['palette', 'layers'] } }
    const sceneGuide =
      'You compose a small watercolour picture from ready-made pieces; the pieces are painted for you. Positions are percents of the picture: x across (0 left to 100 right), y down (0 top to 100 bottom). Things that stand (fort, palace, monument, temple, mandap, houses, tree, kalash, diya, boat, jharokha, marigolds, stem, lotus) are anchored at their bottom centre (x, y); s is their width in percent of the picture width; h a height in percent where it applies (hills, water, stem, houses, tree, garland sag); n a count; c and c2 optional #rrggbb colours for the main and shade colour; seed varies the shapes. ' +
      'KINDS: sun, moon, cloud, stars, birds (sky); hills (soft dunes or mountains along y, height h, n humps); ground (the land from y down to the bottom); water (a band from y, height h); fort (crenellated walls, two domed towers, a gate); palace (arched facade with three domes, n arches); monument (white domed tomb with minarets); temple (a shikhara); mandap (the wedding canopy with garlands); houses (a row of small flat-roofed houses, c the wall colour: blue for a blue city); arches (a long arched wall behind, from y up h); tree (n=3 cypress, n=4 palm, n=5 round neem); lotus; pads (lily pads); kalash (brass pot with mango leaves); diya; rangoli; marigolds (a flower bush); stem (a tall flower stem with blooms); garland (hanging marigold string, h sag); toran (bunting across, put it at y 3 to 8); boat; jharokha (an ornate balcony window). ' +
      'RULES: layers are painted in order, so go from far to near: sky things, hills, the main building, houses or arches, then the ground (ground paints over the lower part, so give buildings a base y a little above the ground y or put the ground first when things should stand on it), then near things (trees, marigolds, kalash, diya, lotus). 6 to 12 layers. One clear main subject in the middle, balanced small details at the sides, nothing overlapping awkwardly, lots of calm space. Choose the palette from the theme and the template colours: a soft sky wash, a warm glow, a ground colour and two accents, all gentle (no neon). Use colours that differ from the other pictures (a different sky and ground each time). ' +
      'EXAMPLE blue city fort: {"palette":{"sky":"#F8D5B8","glow":"#F7B24A","ground":"#EBCFA6","accent":"#C23B5A"},"layers":[{"kind":"sun","x":72,"y":36,"s":14},{"kind":"cloud","x":25,"y":15,"s":22},{"kind":"hills","y":58,"h":30,"n":4,"c":"#D9A27A"},{"kind":"fort","x":50,"y":57,"s":62,"c":"#E9B58E","c2":"#B97555"},{"kind":"ground","y":80,"c":"#EBCFA6"},{"kind":"houses","x":50,"y":86,"s":90,"h":16,"n":7,"c":"#5E94C9","c2":"#9CC3E6"},{"kind":"marigolds","x":8,"y":94,"s":12,"n":6}]}. ' +
      'EXAMPLE lake palace: {"palette":{"sky":"#F9C9A8","glow":"#F7A64A"},"layers":[{"kind":"sun","x":50,"y":42,"s":16},{"kind":"palace","x":50,"y":54,"s":78,"n":5},{"kind":"water","y":54,"h":46,"c":"#5FAFB0"},{"kind":"pads","x":50,"y":80,"s":80,"h":24,"n":5},{"kind":"lotus","x":26,"y":82,"s":22},{"kind":"lotus","x":72,"y":78,"s":24},{"kind":"boat","x":50,"y":90,"s":22}]}.'
    // a new picture has the shape of the one it replaces (read from that file's viewBox), so it never turns up bigger or taller than the old one
    const ratioOf = async (like?: string) => {
      const m = /^\/art\/([a-z0-9-]+\.svg)$/.exec(String(like ?? ''))
      if (!m) return 440 / 600
      try { const v = /viewBox="\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)/.exec(await fs.readFile(path.join(ART_DIR, m[1]), 'utf8')); return v ? Number(v[2]) / Number(v[1]) : 440 / 600 } catch { return 440 / 600 }
    }
    const draw = async (a: { name: string; subject: string; like?: string }) => {
      const ratio = await ratioOf(a.like)
      try {
        const r = await ask(key, sceneGuide + (ratio > 1.1 ? ' THIS PICTURE IS PORTRAIT (taller than wide, an arch-shaped window crops it): keep the subject in the middle two thirds, tall things work well (mandap, stems, arches).' : ratio > 0.9 ? ' THIS PICTURE IS SQUARE: one centred subject.' : ' THIS PICTURE IS LANDSCAPE.'),
          `SCENE: ${a.subject}\nTHEME OF THE WEDDING: ${prompt}\nTEMPLATE COLOURS: ${JSON.stringify(recipe.swatch ?? [])}\nOTHER PICTURES ALREADY PLANNED (make this one clearly different): ${JSON.stringify(plan.filter((x) => x.name !== a.name).map((x) => x.subject))}`,
          sceneTool, 2500)
        return { ...a, svg: renderScene(r, ratio, filters) }
      } catch { return { ...a, svg: null } }
    }
    const rewrite = async (): Promise<any[]> => {
      if (!slots.size) return []
      try {
        const r = await ask(key,
          'You rewrite the sample words of a wedding website template for a new theme, keeping its structure. For each slot (a path and its current text) you may give a new value. ' +
          'Rewrite the travel and stay text (how to reach, airports and stations, hotels, things to do, local tips), celebrations, dress and ritual notes, gift notes, FAQ and the place names so they fit the theme and its region, with real well-known places and kinds of places (do not invent prices, phone numbers, emails, web links or opening times). ' +
          'Keep each text about the same length, the same tone (warm, short, no em dashes), and the same number of items. Leave names of people, contact details, dates and anything the couple will fill in alone (do not include those slots). ' +
          'Slots whose value is a picture path (/art/...) are pictures: give a new picture only as new:<name> using one of the names in ART_PLAN, or an ART_FILES path, otherwise leave the slot out. Photo slots (gallery, couple, story and other photos) should also use a new picture when the theme has a fitting one in ART_PLAN.',
          `THEME REQUEST: ${prompt}\nTEMPLATE NAME: ${recipe.name}\nTHE TEMPLATE'S OLD PLACE WORDS TO REPLACE (from texts): ${JSON.stringify(recipe.texts ?? [])}\nART_PLAN: ${JSON.stringify(plan.map((a) => ({ name: a.name, subject: a.subject })))}\nART_FILES: ${artList.join(', ')}\n\nSLOTS:\n${JSON.stringify([...slots].map(([k, v]) => [k, v]))}`,
          { name: 'rewrite', description: 'New values for slots', parameters: { type: 'object', properties: { edits: { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, value: { type: 'string' } }, required: ['path', 'value'] } } }, required: ['edits'] } }, 12000)
        return Array.isArray(r.edits) ? r.edits : []
      } catch { return [] }
    }
    const [drawn, slotEdits] = await Promise.all([Promise.all(plan.map(draw)), rewrite()])

    // Apply the recipe to a copy
    const t: any = JSON.parse(JSON.stringify(base))
    let id = baseId
    if (mode === 'create') {
      id = String(recipe.id ?? '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
      if (!id) id = 'inv-' + String(recipe.name ?? 'new').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
      if (all[id]) id = `${id}-${Date.now().toString(36).slice(-4)}`
      t.id = id
      t.aiCreated = true
      t.order = Math.max(0, ...Object.values(all).map((x: any) => (typeof x.order === 'number' ? x.order : 0))) + 1
      for (const c of t.starter?.cover ?? []) if (c.props.starter) c.props.starter = id
      for (const c of t.starter?.opening?.content ?? []) if (c.props?.starter) c.props.starter = id
      for (const k of Object.values<any>(t.starter?.keep ?? {})) if (k.starter) k.starter = id
    }
    if (recipe.name) t.name = String(recipe.name).slice(0, 60)
    if (recipe.blurb) t.blurb = String(recipe.blurb).slice(0, 300)
    if (recipe.category) t.category = String(recipe.category).slice(0, 60)
    if (Array.isArray(recipe.swatch) && recipe.swatch.length >= 3) t.swatch = recipe.swatch.map(String).slice(0, 5)
    for (const [k, v] of Object.entries(recipe.vars ?? {})) if (k.startsWith('--') && typeof v === 'string' && v) t.vars[k] = v
    // background patterns, frames and dividers stay as the model template has them (a busy pattern behind text is hard to read); only the gentle options change
    for (const [k, v] of Object.entries(recipe.style ?? {})) if (['photoShape', 'button', 'title'].includes(k)) { t.style = t.style ?? {}; t.style[k] = v }
    if (recipe.opening && t.starter?.opening?.props) for (const [k, v] of Object.entries(recipe.opening)) if (/^scene/.test(k) && typeof v === 'string') t.starter.opening.props[k] = v
    const cv: any[] = t.starter?.cover ?? []
    const notes: string[] = []
    for (const pc of recipe.pieces ?? []) {
      const c = cv[Number(pc.i)]
      if (!c) { notes.push(`no piece ${pc.i}`); continue }
      if (pc.type && pc.type !== c.type) {
        if (types.includes(pc.type) && pc.type.startsWith('Sticker') === c.type.startsWith('Sticker')) c.type = pc.type
        else notes.push(`kept ${c.type} (not ${pc.type})`)
      }
      if (pc.sticker && c.props.sticker) c.props.sticker = String(pc.sticker)
      for (const [k, v] of Object.entries(pc.set ?? {})) if (!KEEP_KEYS.has(k) && !GEOMETRY.has(k)) c.props[k] = v
    }
    for (const r of recipe.texts ?? []) {
      const find = String(r.find ?? ''), rep = String(r.replace ?? '')
      if (!find || find === rep) continue
      for (const c of cv) swapText(c.props, find, rep)
      if (t.starter?.opening?.props) swapText(t.starter.opening.props, find, rep)
    }
    // pictures: the ones the AI drew are saved as files, then every picture the pieces point at must exist
    const newArt: { name: string; svg: string }[] = []
    const known = new Set(artList)
    const artNames = new Map<string, string>()
    for (const a of drawn) {
      const svg = cleanSvg(a?.svg)
      const nm = String(a?.name ?? '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30)
      if (!svg || !nm) { notes.push(`skipped a picture (${a?.name ?? 'no name'}): not a plain SVG`); continue }
      // kept in the person's project and served from /api/art/<project>/<name>.svg; the random end keeps the name unguessable
      const key = `${t.id}-${nm}-${randomBytes(4).toString('hex')}`.slice(0, 70)
      const url = `/api/art/${idOf(token)}/${key}.svg`
      newArt.push({ name: key, svg }); known.add(url)
      if (a?.name) artNames.set(String(a.name), url)
    }
    const okImg = (v: unknown) => typeof v === 'string' && known.has(v)
    for (const [ci, c] of cv.entries()) {
      const was = base.starter?.cover?.[ci]?.props?.src
      if (c.type === 'Picture' && typeof was === 'string' && /garland/i.test(was)) c.props.src = was // dividers keep their garland
      for (const k of ['art', 'photo', 'src', 'image']) {
        if (typeof c.props[k] === 'string') c.props[k] = artNames.get(c.props[k].replace(/^new:/, '')) ?? c.props[k]
        const v = c.props[k]
        const orig = base.starter?.cover?.[ci]?.props?.[k]
        if (typeof v === 'string' && /^\/(api\/)?art\//.test(v) && v !== orig && !okImg(v)) { c.props[k] = orig ?? ''; if (!orig) delete c.props[k]; notes.push(`no picture ${v}`) }
      }
    }
    if (t.starter && recipe.eventArt && typeof recipe.eventArt === 'object') {
      const ea: Record<string, string> = { ...(t.starter.eventArt ?? {}) }
      for (const [k, raw] of Object.entries(recipe.eventArt)) { const v = artNames.get(String(raw).replace(/^new:/, '')) ?? raw; if (/^[a-z0-9 ]{2,24}$/i.test(k) && okImg(v)) ea[k.toLowerCase()] = v as string }
      t.starter.eventArt = ea
    }
    // the rewritten words and pictures: only slots that were offered, text kept plain, pictures only from known files
    let rewritten = 0
    for (const e of slotEdits) {
      const at = String(e?.path ?? ''); const cur = slots.get(at)
      if (cur === undefined) continue
      let val = String(e?.value ?? '').replace(/\s+—\s+|—/g, ', ').trim()
      if (/^\/(api\/)?art\//.test(cur)) { val = artNames.get(val.replace(/^new:/, '')) ?? val; if (!okImg(val)) continue }
      else if (!val || val.length > 420 || /[<>]/.test(val)) continue
      if (setSlot(t, at, val)) rewritten++
    }
    if (!rewritten && slots.size) notes.push('the info pages kept their sample words')
    const usedPics = new Set<string>()
    for (const pp of Array.isArray(recipe.pagePictures) ? recipe.pagePictures : []) {
      const m = /^p(\d+)\.(\d+)$/.exec(String(pp?.k ?? ''))
      const c = m ? t.starter?.pages?.[Number(m[1])]?.content?.[Number(m[2])] : null
      const src = artNames.get(String(pp?.src).replace(/^new:/, '')) ?? pp?.src
      // every picture on the info pages is its own scene: a picture already used by an earlier one is swapped for a drawn one that is still free
      let pick = src
      if (typeof pick === 'string' && usedPics.has(pick)) pick = [...artNames.values()].find((u) => !usedPics.has(u) && !Object.values(t.starter?.eventArt ?? {}).includes(u)) ?? pick
      if (c?.type === 'Picture' && okImg(pick) && !(usedPics.has(pick) && /^\/art\//.test(pick))) { c.props.src = pick; usedPics.add(pick) }
      else notes.push(`kept the picture at ${pp?.k}`)
    }
    // stickers float over the page, after the hero
    const stickerIds = new Set(Object.keys(stickers))
    const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
    let added = 0
    const wanted: any[] = Array.isArray(recipe.stickers) ? [...recipe.stickers] : []
    // the model template should never come out without any decoration: two safe edge spots (clear of the hero text) are used when the AI gave fewer than two
    if (mode === 'create' && wanted.length < 2) for (const f of [{ sticker: 'marigold', x: 92, y: 560, fw: 7, rot: 12 }, { sticker: 'paisley', x: 90, y: 1180, fw: 6, rot: -10 }].slice(wanted.length)) if (stickerIds.has(f.sticker)) wanted.push(f)
    for (const st of wanted.slice(0, 8)) {
      const sid = String(st?.sticker ?? '').replace(/^Sticker/, '').replace(/^./, (ch) => ch.toLowerCase())
      if (!stickerIds.has(sid)) { notes.push(`no sticker ${sid}`); continue }
      cv.splice(1 + added, 0, { type: `Sticker${sid[0].toUpperCase()}${sid.slice(1)}`, props: { id: `${t.id}-st${added + 1}`, free: 'yes', sticker: sid, x: num(st.x, -5, 90, 80), y: num(st.y, 0, 1200, 20), fw: num(st.fw, 8, 30, 16), rot: num(st.rot, -20, 20, 0), z: 5 } })
      added++
    }
    // text that is linked to the form must still match its sample, or the form values would stop showing
    for (const c of cv) {
      const p = c.props
      if (p.bind && p.bindField && typeof p.bindSample === 'string' && p[p.bindField] !== p.bindSample && typeof p[p.bindField] === 'string') p.bindSample = p[p.bindField]
    }

    // the person's own photos: parts of them are cut out to the shape of each place (hero arch, polaroid, story, gallery, stay, how to reach, things to do, events),
    // then whatever main place is still empty gets a whole photo in the order given
    if (photos.length) {
      const RATIO: Record<string, number> = { hero: 2 / 3, savedate: 4 / 5, story: 600 / 440, gallery: 1, stay: 600 / 440, route: 600 / 440, thing: 600 / 440, event: 600 / 440 }
      const piece = (type: string) => cv.find((c) => c.type === type)
      const hero = piece('Hero'), save = piece('SaveDate'), story = piece('Story'), gal = piece('Gallery')
      const pageSlot = (needle: string) => { const k = pagePics.find((x) => x.src.includes(needle))?.k; const m = k ? /^p(\d+)\.(\d+)$/.exec(k) : null; return m ? t.starter?.pages?.[Number(m[1])]?.content?.[Number(m[2])] : null }
      const cuts = await Promise.all((Array.isArray(recipe.crops) ? recipe.crops : []).slice(0, 12).map(async (c: any) => {
        const ph = photos.find((p) => p.id === c?.photo) ?? photos[Number(c?.photo) - 1] ?? (photos.length === 1 ? photos[0] : undefined), use = String(c?.use)
        if (!ph || !RATIO[use]) return null
        try { return { use, event: String(c.event ?? '').toLowerCase().replace(/[^a-z ]/g, '').trim(), img: await saveAiImage(token, await cropTo(ph.data, { x: Number(c.x), y: Number(c.y), w: Number(c.w), h: Number(c.h) }, RATIO[use]), 'extract', `Cut from your photo for ${use}`) } } catch (e) { notes.push(`a cut for ${use} failed: ${e instanceof Error ? e.message : 'error'}`); return null }
      }))
      const done = new Set<string>(); const galleryCuts: string[] = []
      let cutCount = 0
      for (const c of cuts) {
        if (!c) continue
        const u = c.img.url
        if (c.use === 'hero' && hero && !done.has('hero')) { hero.props.art = u; done.add('hero') }
        else if (c.use === 'savedate' && save && !done.has('savedate')) { save.props.photo = u; done.add('savedate') }
        else if (c.use === 'story' && story && !done.has('story')) { story.props.image = u; done.add('story') }
        else if (c.use === 'gallery') galleryCuts.push(u)
        else if (c.use === 'event' && c.event && t.starter && /^[a-z ]{2,24}$/.test(c.event)) { t.starter.eventArt = { ...(t.starter.eventArt ?? {}), [c.event]: u } }
        else if (['stay', 'route', 'thing'].includes(c.use) && !done.has(c.use)) {
          const pc = pageSlot(c.use === 'stay' ? 'wc-hotel' : c.use === 'route' ? 'wc-route' : 'wc-pyramid')
          if (pc?.type === 'Picture') { pc.props.src = u; done.add(c.use) } else continue
        } else continue
        cutCount++
      }
      const order = [...(Array.isArray(recipe.photoOrder) ? recipe.photoOrder.map(String) : []), ...photos.map((p) => p.id)]
      const ordered = [...new Set(order)].map((id) => photos.find((p) => p.id === id)).filter((p): p is (typeof photos)[number] => !!p)
      // a main place the model gave no region for still gets the most interesting part of a photo, cut to its shape (never left empty)
      const auto = async (i: number, ratio: number, label: string) => { try { return (await saveAiImage(token, await smartCut(ordered[i % ordered.length].data, ratio), 'extract', label)).url } catch (e) { notes.push(`could not use a photo for ${label}: ${e instanceof Error ? e.message : 'error'}`); return '' } }
      let n = 0
      if (hero && !done.has('hero')) { const u = await auto(n++, RATIO.hero, 'hero'); if (u) { hero.props.art = u; cutCount++ } } else n++
      if (save && !done.has('savedate')) { const u = await auto(n++, RATIO.savedate, 'savedate'); if (u) { save.props.photo = u; cutCount++ } } else n++
      if (story && !done.has('story')) { const u = await auto(n++, RATIO.story, 'story'); if (u) { story.props.image = u; cutCount++ } } else n++
      const gl = [...galleryCuts]
      if (gal && gl.length < 6 && ordered.length > 1) for (let k = 0; gl.length < Math.min(6, ordered.length * 2) && k < 6; k++) { const u = await auto(k, RATIO.gallery, 'gallery'); if (u) { gl.push(u); cutCount++ } }
      if (gal && gl.length) { gal.props.source = 'own'; gal.props.images = [...new Set(gl)].slice(0, 9).map((src) => ({ src, caption: '' })) }
      notes.push(`cut ${cutCount} pictures out of your ${photos.length} photo${photos.length === 1 ? '' : 's'}${colours.some((x) => x.length) ? ' and took the colours from them' : ''}`)
    }

    const v = validateTemplate(t)
    if (!v.ok) return NextResponse.json({ error: 'invalid', message: `The template did not pass the checks: ${v.error}` }, { status: 422 })
    const bad = cv.filter((c) => c.props.free === 'yes' && !(typeof c.props.x === 'number' && typeof c.props.fw === 'number'))
    if (bad.length) return NextResponse.json({ error: 'invalid', message: 'A piece lost its position, so nothing was saved.' }, { status: 422 })

    await saveProject(token, { template: { id: t.id, tpl: t }, art: newArt })
    return NextResponse.json({ ok: true, mode, id: t.id, name: t.name, base: baseId, message: recipe.message ?? '', notes, private: true })
  } catch (e) {
    return NextResponse.json({ error: 'failed', message: e instanceof Error ? e.message : 'Something went wrong.' }, { status: 502 })
  }
}
