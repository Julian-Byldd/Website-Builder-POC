import { promises as fs } from 'fs'
import path from 'path'
import { JOURNAL_DEFAULTS } from '../puck/journalDefaults'
import { artIsOn, paintScenes } from './scenePainter'
import { BUILDS, CEREMONIES, GROUNDS, LANDMARKS, SIGHTS, STICKER_ART, TREES, cleanKit, contrast, drawSet, drawStickers, isHex, mix, readableOn } from './sceneKit'

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Makes a new website template for a place or theme from the Watercolour journal.
 *   1. THEME  (AI, sees the reference photos): the place, the landmark and plants, and one colour for each job
 *   2. ART    (code): the whole picture set, drawn by sceneKit.ts from that choice. When photos were given, or the place is not one the kit can draw,
 *             the image model repaints the set to show the real place (scenePainter.ts)
 *   3. WORDS  (AI): the sample words, one entry per text. Hotels, prices and phone numbers are placeholders set here, never invented
 *   4. CHECK  (code): anything left from the old place, invented facts or missing texts go back to the AI once, then become a placeholder; colours are darkened until readable
 * The layout, fonts and section order are never sent back by the AI, so they cannot change.
 */
const API = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')
const MODEL = process.env.OPENAI_TEMPLATE_MODEL || process.env.OPENAI_MODEL || 'gpt-4o'

/** One call that must answer in exactly this JSON shape. */
async function askJson(key: string, name: string, schema: any, system: string, user: string, images: string[] = []): Promise<any> {
  const r = await fetch(`${API}/chat/completions`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(170_000),
    body: JSON.stringify({
      model: MODEL, max_completion_tokens: 16000,
      messages: [{ role: 'system', content: system }, { role: 'user', content: images.length ? [{ type: 'text', text: user }, ...images.map((url) => ({ type: 'image_url', image_url: { url, detail: 'high' } }))] : user }],
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
    }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`The AI service answered ${r.status}${j?.error?.message ? `: ${String(j.error.message).slice(0, 200)}` : ''}`)
  const c = j.choices?.[0]
  if (c?.message?.refusal) throw new Error('The AI would not make this template. Try describing it another way.')
  if (c?.finish_reason === 'length') throw new Error('The AI ran out of room before it finished. Try again.')
  try { return JSON.parse(c?.message?.content ?? '') } catch { throw new Error('The AI sent an answer I could not read. Try again.') }
}
const obj = (properties: Record<string, any>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const str = (description: string) => ({ type: 'string', description })
const oneOf = (list: readonly string[], description: string) => ({ type: 'string', enum: [...list], description })

/* ---------- 1. the theme ---------- */
const HEXC = 'as #rrggbb. '
const THEME_SCHEMA = obj({
  name: str('Template name, 2 to 4 words, for example "Jodhpur Watercolour"'),
  blurb: str('One sentence for the template card, under 200 characters'),
  message: str('One or two friendly sentences for the person: what the template shows and its colours'),
  city: str('The town or city of the wedding, for example "Jodhpur". If only a region is given, the best known wedding town there. If no place is named, the town of a landmark you clearly recognise in the photos, otherwise "[Your city]"'),
  region: str('The state or country shown after the city, for example "Rajasthan". Empty when the city is "[Your city]"'),
  setting: str('One sentence: where the couple marries, for example "a lawn below the fort, above the blue city"'),
  look: str('What the place looks like, in two sentences a painter can use: the main building or view (outline, roof, towers, windows, material), the landscape and plants, the canopy and flowers. Describe what the photos show when they show the wedding place. Never mention people'),
  photoOfPlace: { type: 'integer', description: 'Number of the attached photo (1, 2, ...) that best shows the wedding place itself. 0 when there is none, or when the photos show a different place from the one the person named' },
  photoOfDecor: { type: 'integer', description: 'Number of the attached photo that best shows canopy, fabrics, flowers or lamps. 0 when there is none' },
  kitFits: { type: 'boolean', description: 'true when the landmark you choose below really looks like this place. false for places it cannot show (a city skyline, a church, a castle, a vineyard barn, a pagoda...)' },
  landmark: oneOf(LANDMARKS, 'Closest match, used for the layout. The one building or view people know this place for. fort: hill fort. palace: palace on water or in grounds. temple: temple towers. monument: white domed tomb. mountains: snowy peaks. sea: a beach at sunset. villa: stone farmhouse and tower on rolling hills with cypresses and vines (Tuscany, Provence, wine country, European countryside)'),
  build: oneOf(BUILDS, 'Architecture of the hotel, courtyard and arches. european for Italy, France, Spain, Greece, the UK, the Americas and so on; indian for places in India'),
  ceremony: oneOf(CEREMONIES, 'mandap for a Hindu or Indian ceremony, and whenever the request does not say. arch (a flower arch, no sacred fire) only when the person asks for a Western, church, civil or non-Indian wedding, or the photos clearly show one'),
  town: { type: 'boolean', description: 'true when a dense old town with coloured houses is part of the look (Jodhpur, Jaipur); false for lakes, beaches, backwaters and mountains' },
  ground: oneOf(GROUNDS, 'What the guests stand on'), trees: oneOf(TREES, 'The typical tree; none when the photos show none'),
  sight: oneOf(SIGHTS, 'Picture for "things to do": stepwell for dry Rajasthan or Gujarat, lake for water places, garden for the rest'),
  stickers: { type: 'array', items: { type: 'string', enum: [...STICKER_ART] }, description: '5 or 6 small stickers for the headings, all different, that belong to this place or are seen in the photos. Tuscany: olive, lemon, grapes, wine, sunflower. Jodhpur: marigold, elephant, diya, chai, lantern' },
  why: str('Which object in the photos (or the place) each main colour comes from, in one line. Write this before the colours'),
  ui: obj({
    button: str(HEXC + 'Buttons and links. The strongest COOL colour of the place (blue houses, lake, forest, deep teal). Dark enough for white text'),
    highlight: str(HEXC + 'Second colour for small highlights. One deep rich colour (bridal red, wine, plum). Clearly different from the button'),
    smallHeading: str(HEXC + 'Small headings and numbers. A deep warm colour (burnt sandstone, bronze)'),
    band: str(HEXC + 'Tinted sections. Almost cream, a very light warm tint'),
  }),
  colours: obj({
    skyTop: str(HEXC + 'Sky at the top, soft'), skyMid: str(HEXC + 'Sky in the middle, soft'), skyLow: str(HEXC + 'Glow near the horizon'), sun: str(HEXC + 'Sun'),
    stone: str(HEXC + 'Main colour of the landmark'), stoneLight: str(HEXC + 'Its lit side'), stoneShade: str(HEXC + 'Its shaded side'),
    houses: { type: 'array', items: { type: 'string' }, description: '4 or 5 wall colours ' + HEXC + 'Keep them clear and fresh, not grey' },
    drape: str(HEXC + 'Fabric of the wedding canopy'), drapeShade: str(HEXC + 'Folds in that fabric, darker'), valance: str(HEXC + 'Swag across the top, richer than the fabric'),
    garlandA: str(HEXC + 'Garland flower'), garlandB: str(HEXC + 'Second garland flower'), bloom: str(HEXC + 'Large roses along the canopy, usually white or very pale'),
    ground: str(HEXC + 'Lawn, sand or paving'), groundShade: str(HEXC + 'Its shaded part'), water: str(HEXC + 'Pool, lake or sea'), night: str(HEXC + 'Very dark night sky'),
  }),
})
const THEME_SYSTEM = `You are the art director for a wedding website builder. You plan a new version of one approved template: a cream page with hand-painted watercolour pictures. Only the setting changes. Your answer is turned into pictures and colours by code, so choose carefully.

REFERENCE PHOTOS, when given, show the mood: place, architecture, fabrics, flowers and light. They are references. They are not pasted into the page. Do not describe or identify the people in them.

HOW TO CHOOSE COLOURS
- Do NOT average the photo. Averages give dusty pink, brown and olive, and look dull.
- Name the objects people will remember (blue houses, orange drapes, lit fort, red lehenga) and take one clear colour from each.
- Give every colour one job. The page stays cream with dark brown text. The pictures carry most of the colour. Buttons use the cool colour. The highlight is used rarely.
- Always have one cool and one warm colour. Warm colours look brighter beside a cool one.
- Skies are soft. Landmark, houses, drapes and garlands are clear and warm. Nothing neon, nothing muddy.
- Outside India, use that place's own colours: Tuscany is olive green, terracotta, warm limestone and wine, not marigold orange. The garland and rose colours should also fit the place (white, blush, lemon, lavender).
- When the photos and the named place disagree, the place decides the landmark and the photos decide fabrics, flowers and light.

APPROVED EXAMPLE, for Jodhpur (this shows the quality. Do not copy these colours for other places):
landmark fort, town true, ground lawn, trees none, sight stepwell.
why: "Indigo from the blue houses, red from the bride's lehenga, orange from the mandap drapes, sandstone from the lit fort".
ui: button #2b4a86, highlight #a3202e, smallHeading #8f4e16, band #f8eada.
colours: skyTop #afc0e2, skyMid #e3c4db, skyLow #fac493, sun #f7a64a, stone #d68a50, stoneLight #f2ae6c, stoneShade #a9582b, houses #5c8dcb #7faadb #a9c8ea #4a78b8 #f4ebdc, drape #ee8a33, drapeShade #c25a14, valance #d9561f, garlandA #f4a51c, garlandB #f8c93e, bloom #fffdf6, ground #8fae62, groundShade #5f8748, water #2c8aa6, night #22356b.`

/* ---------- 3. the words ---------- */
const WORDS_SCHEMA = obj({ edits: { type: 'array', items: obj({ path: { type: 'string' }, text: { type: 'string' } }) } })
const WORDS_SYSTEM = `You rewrite the sample words of a wedding website template for a new place.

You get a list of { path, text }. Return every path exactly once, each with its new text. If a text already fits the new place, return it unchanged.

RULES
- Keep the warmth, the light jokes, the meaning and about the same length. Short sentences. No em dashes.
- Everything must fit the new place: food, music, weather in mid February, clothes, shoes, venue, sights, how to arrive, money, time zone, visa.
- The first place was a beach in Mexico. Nothing from it may stay, not even in jokes.
- When the wedding is outside India, keep the Indian celebrations and rituals unless the request says otherwise, and fit the food, dress, travel, money, time zone and visa to the country. Mention guests coming from India and elsewhere.
- Never invent facts. No hotel names, prices, phone numbers, emails, flight numbers, travel times, distances or opening hours. Where one is needed write a placeholder in square brackets, such as [Confirm airlines and timings].
- For sights, name real, well-known places only, and only if you are sure they are in or near this town.
- For the visa, say who needs to check and point them to the country's official visa website. Do not state detailed rules.
- Do not name a real hotel, palace or restaurant as if it were booked.
- Keep the couple's story, names and dates as they are.`

/** Texts that code fills in, or that must stay because the Build form finds its answers by them. */
const LOCKED = new Set(['label', 'title', 'q', 'name', 'role', 'phone', 'email', 'type', 'formKey', 'tone', 'source', 'rowStyle', 'band', 'look', 'src', 'alt', 'align', 'spacing', 'href', 'button', 'stickerLeft', 'stickerRight'])
const OLD_PLACE = /canc[uú]n|mexic|\bpesos?\b|\bMXN\b|\bUSD\b|\+52|hacienda|\bplaya\b|palapa|cenote|chich[eé]n|isla mujeres|mercado 28|\btacos?\b|margarita|mariachi|carlos ruiz|\(CUN\)|by the sea|TUI\b|casa coral|ik kil|dos ojos|eastern standard|GMT\s?[−–-]\s?5\b|US dollars|hotel zone|24–29/i
const BEACH = /\bbeach(es)?\b|\bsnorkel|\bsand\b/i
const INVENTED = /(₹|\bRs\.?|\bINR|\$|£|€)\s?\d|\+\d{2}[\s\d]{6,}|\b\d+(\.\d+)?\s?(km|kilomet\w+|minutes?|mins?|hours?)\b/i

function slotsOf(t: any): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (v: any, at: string, todo: boolean) => {
    if (typeof v === 'string') { if (v.trim().length > 1 && !/^\[/.test(v)) out.set(at, v); return }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (Array.isArray(v) || !LOCKED.has(k) || (todo && k === 'label')) if (!(k === 'a' && !todo)) walk(x, `${at}.${k}`, todo)
  }
  ;(t.starter.pages ?? []).forEach((pg: any, pi: number) => (pg.content ?? []).forEach((c: any, ci: number) => { if (c.type !== 'Picture' && c.props.formKey !== 'contacts' && c.props.source !== 'events') walk(c.props, `p${pi}.${ci}`, c.props.formKey === 'todo') }))
  const s = (t.starter.cover ?? []).findIndex((c: any) => c.type === 'SaveDate')
  if (s >= 0) out.set(`c${s}.text`, t.starter.cover[s].props.text)
  return out
}
function put(t: any, at: string, value: string) {
  const [a, ...rest] = at.split('.')
  let node = a[0] === 'c' ? t.starter.cover[Number(a.slice(1))].props : t.starter.pages[Number(a.slice(1))].content[Number(rest.shift())].props
  while (rest.length > 1) node = node[rest.shift() as string]
  node[rest[0]] = value
}

export interface Made { template: any; art: { name: string; svg: string }[]; message: string; notes: string[] }

export async function makeTheme(o: { key: string; prompt: string; refs: { type: string; data: Buffer }[]; base: any; taken: (id: string) => boolean; artUrl: (name: string) => string; suffix: string; saveArt: (name: string, data: Buffer) => Promise<string> }): Promise<Made> {
  const notes: string[] = []
  const th = await askJson(o.key, 'theme', THEME_SCHEMA, THEME_SYSTEM,
    `REQUEST FROM THE PERSON: ${o.prompt}\n\n${o.refs.length ? `${o.refs.length} reference photo${o.refs.length === 1 ? ' is' : 's are'} attached.` : 'No photos were given: use what this place is known for.'}`,
    o.refs.slice(0, 6).map((p) => `data:${p.type};base64,${p.data.toString('base64')}`))
  const city = String(th.city || 'Your city').trim().slice(0, 40), region = String(th.region || '').trim().slice(0, 40)
  const kit = cleanKit({ ...th, colours: th.colours })

  // a copy of the model template with every hidden sample word and picture written out
  const t: any = JSON.parse(JSON.stringify(o.base))
  for (const c of t.starter.cover) { const d = (JOURNAL_DEFAULTS as any)[c.type]; if (d) c.props = { ...JSON.parse(JSON.stringify(d)), ...c.props } }
  let id = String(th.name || city).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^(inv-|garden-)+|^-+|-+$/g, '').slice(0, 36) || 'my-template'
  if (o.taken(id)) id = `${id}-${o.suffix.slice(0, 4)}`
  const oldId = t.id
  t.id = id; t.aiCreated = true
  t.name = String(th.name || `${city} Watercolour`).slice(0, 60); t.blurb = String(th.blurb || `A watercolour wedding website for ${city}.`).slice(0, 300)

  // colours: the page and the text stay as approved; every chosen colour is made readable
  const bg = t.vars['--bg'], ink = t.vars['--ink'], ok = (v: unknown, d: string) => (isHex(v) ? v.toLowerCase() : d)
  let band = ok(th.ui?.band, '#f8eada'); for (let i = 0; i < 20 && contrast(ink, band) < 10.3; i++) band = mix(band, bg, 0.25)
  const on = [bg, band, t.vars['--card'] ?? '#fffdf8']
  const accent = readableOn(ok(th.ui?.button, '#2b4a86'), [...on, '#ffffff']), rose = readableOn(ok(th.ui?.highlight, '#a3202e'), on), gold = readableOn(ok(th.ui?.smallHeading, '#8f4e16'), on)
  t.vars = { ...t.vars, '--bg2': band, '--band': band, '--accent': accent, '--accent-ink': '#ffffff', '--rose': rose, '--gold': gold, '--gold2': mix(gold, '#000000', 0.25), '--goldline': '#c9a24a', '--line': mix(band, gold, 0.22), '--rule': mix(band, gold, 0.22), '--rule2': mix(band, gold, 0.1), '--card-line': mix(band, gold, 0.14) }
  t.swatch = [bg, accent, rose, gold, kit.colours.drape]

  // pictures
  const art: Made['art'] = []
  const add = (name: string, svg: string) => { const n = `${id}-${name}-${o.suffix}`; art.push({ name: n, svg }); return o.artUrl(n) }
  const seed = parseInt(o.suffix.slice(0, 6), 16) % 9973 || 7
  const u = Object.fromEntries(Object.entries(drawSet(kit, seed)).map(([n, svg]) => [n, add(n, svg)]))
  // stickers: a pair beside each centred heading, never over words. Neighbouring sections get different ones
  const stick = drawStickers(kit, th.stickers, seed).map(([n, svg]) => add(`sticker-${n}`, svg))
  const recolour = async (file: string, name: string, map: Record<string, string>) => {
    try { let s = await fs.readFile(path.join(process.cwd(), 'public', 'art', file), 'utf8'); for (const [a, b] of Object.entries(map)) s = s.split(a).join(b); return add(name, s) } catch { return `/art/${file}` }
  }
  const mehendi = await recolour('wc-mehendi.svg', 'mehendi', { '#E8548F': rose, '#C9406F': rose, '#EE7FA6': mix(rose, '#ffffff', 0.4), '#F7CFDA': mix(kit.colours.skyLow, '#ffffff', 0.3) })
  const sangeet = await recolour('wc-sangeet.svg', 'sangeet', { '#E8548F': rose, '#D6337A': rose, '#8A2F78': rose, '#2FA3A0': accent, '#3B3F8C': accent, '#C9A3D6': mix(accent, '#ffffff', 0.62), '#9AA6E0': mix(accent, '#ffffff', 0.5), '#F3A9C8': mix(kit.colours.drape, '#ffffff', 0.45) })
  const beagle = await recolour('wc-beagle.svg', 'beagle', { '#1E8F8B': accent, '#A9DED8': mix(accent, '#ffffff', 0.7) })
  const cover = (type: string, key?: string) => t.starter.cover.find((c: any) => c.type === type && (!key || c.props.formKey === key))?.props
  const swapSrc: [RegExp, string][] = [[/wc-garland/, u.garland], [/wc-photo/, u.photo], [/wc-route/, u.route], [/wc-hotel/, u.hotel], [/wc-pyramid/, u.sight], [/wc-beagle/, beagle]]
  const swap = (v: any): any => (typeof v === 'string' && v.startsWith('/art/') ? swapSrc.find(([r]) => r.test(v))?.[1] ?? v : Array.isArray(v) ? v.map(swap) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)])) : v)
  t.starter.cover = swap(t.starter.cover); t.starter.pages = swap(t.starter.pages)
  t.vars['--garland'] = `url('${u.garland}')`
  t.starter.eventArt = { welcome: u.welcome, haldi: '/art/wc-haldi.svg', mehendi, mehndi: mehendi, henna: mehendi, sangeet, wedding: u.wedding, pheras: u.wedding, baraat: u.wedding, reception: u.reception, brunch: u.brunch, farewell: u.brunch }

  // the cover: words that name the place are written here, so they always agree with each other
  const where = [city, region].filter(Boolean).join(', ')
  const hero = cover('Hero'), save = cover('SaveDate'), story = cover('Story')
  Object.assign(hero, { art: u.hero, sprig: u.flowers, line: `11–14 February 2028 · ${where}`, links: hero.links.map((l: any) => ({ ...l, href: String(l.href).replace(`info-${oldId}-`, `info-${id}-`) })) })
  save.photoHome = u.photo
  story.chapters = story.chapters.map((c: any) => (/^Why /.test(c.label) ? { ...c, label: `Why ${city}` } : c))
  story.years = story.years.map((y: any) => ({ ...y, text: y.text === 'Married in Cancún' ? `Married in ${city}` : y.text === 'First trip together, Udaipur' ? `First trip together, ${city}` : y.text }))
  const fam = t.starter.cover.findIndex((c: any) => c.props.formKey === 'family')
  t.starter.cover.splice(fam + 1, 0, { type: 'Picture', props: { src: u.skyline, alt: `Watercolor of ${city} at night, with a row of lanterns`, max: 1160, align: 'center' } })
  const block = (k: string) => t.starter.pages.flatMap((p: any) => p.content).find((c: any) => c.props.formKey === k)?.props
  const fact = (p: any, label: string, text: string) => { const i = p?.items?.find((x: any) => x.label === label); if (i) i.text = text }
  block('travelIntro').eyebrow = `Getting to ${city}`; block('todo').title = `Things to do in ${city}`
  fact(block('travel'), 'Airport to hotel', '[00] minutes. Send us your flight number when you RSVP and we’ll arrange a pickup.')
  const hotel = block('hotel')
  Object.assign(hotel, { title: '[Hotel name]', intro: '[Price] per night, breakfast included. Rooms are held from 10 to 15 February 2028.' })
  fact(hotel, 'Phone', '[Hotel phone]'); fact(hotel, 'Email', '[Hotel email]')
  hotel.items = [...hotel.items.slice(0, 4), { label: '[Nearby hotel]', text: '[0] min walk · from [price]' }, { label: '[Another hotel]', text: '[0] min drive · from [price]' }]
  const calls = block('contacts'); calls.items = calls.items.map((x: any) => (/^On the ground/.test(x.role) ? { name: '[Local coordinator]', role: `On the ground in ${city}`, phone: '[Phone number]', email: '' } : x))

  const heads = [...t.starter.cover, ...t.starter.pages.flatMap((p: any) => p.content)].filter((c: any) => ['Couple', 'Roster', 'Facts'].includes(c.type) && c.props.title && c.props.formKey !== 'hotel')
  heads.forEach((c: any, i: number) => { c.props.stickerLeft = stick[(i * 2) % stick.length]; c.props.stickerRight = stick[(i * 2 + 1 + (stick.length % 2 ? 0 : Math.floor((i * 2) / stick.length))) % stick.length] })

  // the image model repaints the set from the photos while the words are written
  const photoNo = (n: unknown) => o.refs[Number(n) - 1]?.data
  const drawings = Object.fromEntries(Object.entries(u).map(([slot, url]) => [slot, art.find((a) => o.artUrl(a.name) === url)?.svg ?? '']))
  const c = kit.colours
  const painting = artIsOn() && (o.refs.length || th.kitFits === false)
    ? paintScenes({ key: o.key, drawings, look: String(th.look ?? th.setting), place: photoNo(th.photoOfPlace), decor: Number(th.photoOfDecor) !== Number(th.photoOfPlace) ? photoNo(th.photoOfDecor) : undefined,
      colours: `building ${c.stone} lit ${c.stoneLight}, canopy ${c.drape} with ${c.valance}, flowers ${c.bloom} and ${c.garlandA}, ground ${c.ground}, water ${c.water}, day sky ${c.skyTop} to ${c.skyLow}, night sky ${c.night}` })
    : null

  // the other words, then a check of every one of them
  const all = slotsOf(t); for (const [k, v] of all) if (/\[00\] minutes|^\[/.test(v) || v === hotel.intro || v === 'ANIKAROHAN28' || v === '1 December 2027') all.delete(k)
  const beachy = kit.landmark === 'sea'
  const wrong = (k: string, v: unknown): string => {
    const was = all.get(k) as string
    if (typeof v !== 'string' || !v.trim()) return 'missing'
    if (OLD_PLACE.test(v) || (!beachy && BEACH.test(v))) return 'still mentions the old place'
    if (INVENTED.test(v) && !INVENTED.test(was)) return 'has an invented number'
    if (/[<>]/.test(v) || v.length > Math.max(90, was.length * 2)) return 'too long or not plain text'
    return ''
  }
  const words = async (entries: [string, string][], extra = '') => {
    const r = await askJson(o.key, 'words', WORDS_SCHEMA, WORDS_SYSTEM, `NEW PLACE: ${where}. ${th.setting}\nREQUEST FROM THE PERSON: ${o.prompt}\n${beachy ? 'This place is also a beach, so beach words are fine when they fit.\n' : ''}${extra}\nTEXTS:\n${JSON.stringify(entries.map(([path_, text]) => ({ path: path_, text })))}`)
    return new Map<string, string>((r.edits ?? []).map((e: any) => [String(e.path), String(e.text ?? '').replace(/\s*—\s*/g, ', ').trim()]))
  }
  const got = await words([...all]).catch((e) => { notes.push(`the words step failed once (${e.message})`); return new Map<string, string>() })
  let bad = [...all.keys()].filter((k) => wrong(k, got.get(k)))
  if (bad.length) {
    const again = await words(bad.map((k) => [k, all.get(k) as string]), `These came back wrong the first time: ${bad.map((k) => `${k} ${wrong(k, got.get(k))}`).join('; ')}. Fix them.\n`).catch(() => new Map<string, string>())
    for (const k of bad) if (again.has(k)) got.set(k, again.get(k) as string)
    bad = bad.filter((k) => wrong(k, got.get(k)))
  }
  if (bad.length > all.size / 2) throw new Error('The words for the new place did not come through, so nothing was saved. Try again.')
  let blanks = 0
  for (const [k, was] of all) put(t, k, !bad.includes(k) ? (got.get(k) as string) : !OLD_PLACE.test(was) && (beachy || !BEACH.test(was)) ? was : (blanks++, `[Add this for ${city}]`))
  if (blanks) notes.push(`${blanks} text${blanks === 1 ? '' : 's'} could not be rewritten: look for [Add this for ${city}]`)
  hero.binds = hero.binds.map((b: any) => ({ ...b, sample: hero[b.field] })); save.binds = save.binds.map((b: any) => ({ ...b, sample: save[b.field] }))

  if (painting) {
    const { painted, problem } = await painting
    let json = JSON.stringify(t)
    for (const [slot, data] of Object.entries(painted)) {
      const url = await o.saveArt(slot, data), drawn = u[slot]
      json = json.split(drawn).join(url)
      const k = art.findIndex((a) => o.artUrl(a.name) === drawn); if (k >= 0) art.splice(k, 1)
    }
    Object.assign(t, JSON.parse(json))
    const n = Object.keys(painted).length
    if (n) notes.push(`painted ${n} pictures ${o.refs.length ? 'from your photos' : 'of this place'}`)
    if (problem) notes.push(`${n ? 'some pictures' : 'the pictures'} kept the standard drawing (${problem})`)
  }

  // nothing of the old place may be left anywhere (the couple's own story in Goa is theirs, so beach words are only checked above)
  const rest = OLD_PLACE.exec(JSON.stringify(t)); if (rest) throw new Error(`The new template still mentions “${rest[0]}”, so it was not saved. Try again.`)
  notes.push('hotel, price and contact details are placeholders in [brackets]')
  return { template: t, art, message: String(th.message ?? ''), notes }
}
