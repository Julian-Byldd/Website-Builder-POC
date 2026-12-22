import { promises as fs } from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import { validateTemplate } from '../../../../src/templates'

/* eslint-disable @typescript-eslint/no-explicit-any */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * POST /api/ai/template  { prompt, mode?: 'create' | 'edit', baseId? }
 *
 * The AI writes a template FILE in /templates, following docs/TEMPLATE-AUTHORING.md.
 * It never writes raw JSON: step 1 picks the closest existing template, step 2 returns a short "recipe"
 * (identity, colours, style, sample words, piece changes) that this route applies to a COPY of that template,
 * checks with validateTemplate, and saves. So geometry (x, y, fw, d, bands, countdown, bindings) always stays valid.
 *
 * Writing files needs a writable disk, so it is on in development and off in production unless WB_TEMPLATE_WRITE=1.
 */
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o'
const DIR = path.join(process.cwd(), 'templates')
const GUIDE = path.join(process.cwd(), 'docs', 'TEMPLATE-AUTHORING.md')
const BACKUPS = path.join(process.cwd(), '.data', 'template-backups')
const KEEP_KEYS = new Set(['starter', 'bind', 'bindField', 'bindIndex', 'bindSample', 'free', 'd', 'show'])
const GEOMETRY = new Set(['x', 'y', 'fw', 'fh', 'rot', 'z', 'height', 'freeH', 'freeHd'])

async function ask(key: string, system: string, user: string, tool: { name: string; description: string; parameters: any }, max = 6000) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL, max_tokens: max, messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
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
  if (process.env.NODE_ENV === 'production' && process.env.WB_TEMPLATE_WRITE !== '1') {
    return NextResponse.json({ error: 'read-only', message: 'Template files can only be written while developing (or when WB_TEMPLATE_WRITE=1).' }, { status: 403 })
  }
  let body: { prompt?: string; mode?: string; baseId?: string }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad-request' }, { status: 400 }) }
  const prompt = String(body.prompt ?? '').slice(0, 1200).trim()
  if (!prompt) return NextResponse.json({ error: 'empty' }, { status: 400 })

  try {
    const all = await readAll()
    const scrap = Object.values(all).filter((t) => t.kind === 'scrapbook' || t.kind === 'website')
    const guide = await fs.readFile(GUIDE, 'utf8')
    const catalogue = scrap.map((t) => ({ id: t.id, name: t.name, kind: t.kind, category: t.category, blurb: t.blurb, swatch: t.swatch, pieces: [...new Set((t.starter?.cover ?? []).map((c: any) => c.type))].join(' ') }))

    // Step 1: create or edit, and which template is the reference
    const pick = await ask(key,
      'You choose the reference template for a wedding website template job. Read the request and the catalogue. ' +
      'mode "edit" only when the person clearly asks to change an existing template by name; otherwise "create". baseId is the existing template whose layout, mood and pieces are closest to the request (for edit: the template being changed).',
      `REQUEST: ${prompt}\n\nCATALOGUE:\n${JSON.stringify(catalogue)}`,
      { name: 'pick_reference', description: 'Choose mode and reference template', parameters: { type: 'object', properties: { mode: { type: 'string', enum: ['create', 'edit'] }, baseId: { type: 'string', enum: scrap.map((t) => t.id) } }, required: ['mode', 'baseId'] } }, 300)
    const mode = body.mode === 'create' || body.mode === 'edit' ? body.mode : pick.mode
    const baseId = body.baseId && all[body.baseId] ? body.baseId : pick.baseId
    const base = all[baseId]
    if (!base) return NextResponse.json({ error: 'no-base', message: 'I could not find a template to start from.' }, { status: 422 })

    // Step 2: the recipe, written against the guide and the reference's own pieces
    const cover: any[] = base.starter?.cover ?? []
    const index = cover.map((c, i) => ({ i, type: c.type, free: c.props.free, x: c.props.x, y: c.props.y, fw: c.props.fw, show: c.props.show, text: c.props.title ?? c.props.text ?? c.props.eyebrow ?? c.props.line1 ?? '', sticker: c.props.sticker, tint: c.props.tint, cardColor: c.props.cardColor, inkColor: c.props.inkColor }))
    const types = [...new Set(Object.values(all).flatMap((t: any) => (t.starter?.cover ?? []).map((c: any) => c.type)))].sort()
    const system =
      'You make wedding website TEMPLATE FILES by editing a copy of a reference template. Follow the authoring guide exactly. ' +
      'You do not write geometry: positions, sizes, bands, the countdown and the form links stay as in the reference. You change identity, colours, fonts, style, sample words, and which artwork/pieces are used. ' +
      'Every colour you choose must be readable: text colour against its background has enough contrast. Make the result clearly different from the reference when asked for a new look (new palette, new fonts from the loaded list, new artwork that fits the theme). ' +
      'In `pieces`, `set` changes settings of piece number i (colours: cardColor, inkColor, tint; words: title, text, eyebrow, intro, line1, small; artwork: you may change `type` only to a type from ALLOWED_TYPES that is the same kind of thing, for example one sticker for another). ' +
      'Use `texts` to change a sample word everywhere, for example the sample couple names or venue, with the exact current text in `find`. ' +
      'Keep text warm, short, without em dashes, and original (no quotes from books, films or songs).\n\n' +
      `AUTHORING GUIDE:\n${guide}\n\nREFERENCE TEMPLATE (${base.id}) top-level fields:\n${JSON.stringify({ name: base.name, blurb: base.blurb, category: base.category, swatch: base.swatch, vars: base.vars, style: base.style, preset: base.preset }, null, 1)}\n\n` +
      `REFERENCE COVER PIECES (use i as the piece number):\n${JSON.stringify(index)}\n\nOPENING: ${JSON.stringify(base.starter?.opening?.props ?? {})}\n\nALLOWED_TYPES: ${types.join(', ')}\n\nFONTS LOADED BY THE APP: Cormorant Garamond, Playfair Display, DM Sans, Inter, plus the families already used in the reference vars. The existing templates show more families in their --script and --bfont vars.\n\n` +
      `MODE: ${mode}${mode === 'edit' ? ` (the file ${base.id}.json is changed in place; keep everything the person did not ask to change)` : ' (a new file; give a new id that is lowercase letters, numbers and dashes, starting with inv- for a scrapbook)'}`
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
          texts: { type: 'array', items: { type: 'object', properties: { find: { type: 'string' }, replace: { type: 'string' } }, required: ['find', 'replace'] } },
        },
        required: ['message', 'name', 'blurb', 'swatch', 'vars'],
      },
    }, 6000)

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
    for (const [k, v] of Object.entries(recipe.style ?? {})) { t.style = t.style ?? {}; t.style[k] = v }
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
    // text that is linked to the form must still match its sample, or the form values would stop showing
    for (const c of cv) {
      const p = c.props
      if (p.bind && p.bindField && typeof p.bindSample === 'string' && p[p.bindField] !== p.bindSample && typeof p[p.bindField] === 'string') p.bindSample = p[p.bindField]
    }

    const v = validateTemplate(t)
    if (!v.ok) return NextResponse.json({ error: 'invalid', message: `The template did not pass the checks: ${v.error}` }, { status: 422 })
    const bad = cv.filter((c) => c.props.free === 'yes' && !(typeof c.props.x === 'number' && typeof c.props.fw === 'number'))
    if (bad.length) return NextResponse.json({ error: 'invalid', message: 'A piece lost its position, so nothing was saved.' }, { status: 422 })

    const file = path.join(DIR, `${t.id}.json`)
    if (mode === 'edit') {
      await fs.mkdir(BACKUPS, { recursive: true })
      await fs.copyFile(file, path.join(BACKUPS, `${t.id}-${Date.now()}.json`))
    }
    await fs.writeFile(file, JSON.stringify(t, null, 2) + '\n', { flag: mode === 'create' ? 'wx' : 'w' })
    return NextResponse.json({ ok: true, mode, id: t.id, name: t.name, base: baseId, message: recipe.message ?? '', notes, backup: mode === 'edit' })
  } catch (e) {
    return NextResponse.json({ error: 'failed', message: e instanceof Error ? e.message : 'Something went wrong.' }, { status: 502 })
  }
}
