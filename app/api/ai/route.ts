import { promises as fs } from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o'

const TOOL = {
  name: 'edit_site',
  description: 'Apply edits to the wedding website. Use only ids and values from the schema.',
  input_schema: {
    type: 'object',
    properties: {
      message: { type: 'string', description: 'One short sentence telling the couple what you changed.' },
      ops: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            op: { type: 'string', enum: ['setTone', 'applyTemplate', 'applyThemeAll', 'setTheme', 'patchSection', 'setVisible', 'patchElement', 'addElement', 'addBlock', 'patchBlock', 'removeBlock', 'placeBlock', 'composePage', 'animate', 'setBackground', 'addEvent', 'renamePage', 'createTheme', 'replaceText', 'setDates', 'shiftDates'] },
            tone: { type: 'string' }, templateId: { type: 'string' }, themeId: { type: 'string' },
            sectionId: { type: 'string', description: 'a section id, or "all-events"' },
            elementId: { type: 'string' }, libKey: { type: 'string' }, visible: { type: 'boolean' },
            patch: { type: 'object' },
            pageId: { type: 'string', description: 'for addBlock, patchBlock, removeBlock, setBackground: a pageId from CURRENT PAGES, or "all-events", or "all"' },
            block: { type: 'string', description: 'a block name from SCHEMA.blocks (for patchBlock and removeBlock: the block type or its id)' },
            props: { type: 'object', description: 'settings of the block, only names and values listed in SCHEMA.blocks' },
            background: { type: 'object', description: 'background settings, only names and values listed in SCHEMA.background' },
            at: { type: 'string', enum: ['start', 'end'] },
            theme: { type: 'object', description: 'createTheme: the new look, fields as in SCHEMA.themeDesign.theme' },
            apply: { type: 'string', enum: ['all', 'events', 'cover'] },
            x: { type: 'number', description: 'placeBlock: left edge, percent of the page width (0-100)' },
            y: { type: 'number', description: 'placeBlock: top edge in pixels from the top of the page' },
            width: { type: 'number', description: 'placeBlock: width, percent of the page width (5-100)' },
            height: { type: 'number', description: 'placeBlock: height in pixels; composePage: page height in pixels (default fits the pieces)' },
            rotate: { type: 'number', description: 'placeBlock: degrees' },
            opacity: { type: 'number', description: 'placeBlock: 5-100' },
            textSize: { type: 'number', description: 'placeBlock: text size percent, 100 = normal' },
            layer: { type: 'string', enum: ['front', 'back'] },
            name: { type: 'string', description: 'event name for addEvent' },
            anim: { type: 'string', description: 'animate: none|fade|slide-up|slide-left|slide-right|slide-down|zoom|blur|flip|rotate|bounce (play once when scrolled into view) or float|pulse|sway|glow (loop)' },
            delay: { type: 'number', description: 'animate: seconds before it starts (0-5)' },
            duration: { type: 'number', description: 'animate: seconds the effect lasts (0.3-6), 0 = default' },
            collage: { type: 'string', enum: ['yes', 'no'], description: 'composePage: yes (default) makes the page a 460-wide card that scales on phones and desktops' },
            clear: { type: 'boolean', description: 'composePage: remove the existing pieces on the page first' },
            blocks: {
              type: 'array', description: 'composePage: the pieces, bottom layer first. Each is { block, props, x, y, width, rotate, z, anim, delay }',
              items: { type: 'object', properties: { block: { type: 'string' }, props: { type: 'object' }, x: { type: 'number' }, y: { type: 'number' }, width: { type: 'number' }, rotate: { type: 'number' }, z: { type: 'number' }, anim: { type: 'string' }, delay: { type: 'number' } }, required: ['block'] },
            },
            find: { type: 'string', description: 'replaceText: the exact word or name to find on the site (as shown in CURRENT PAGES)' },
            replace: { type: 'string', description: 'replaceText: what to put instead' },
            date: { type: 'string', description: 'setDates: the event date (or the cover first day) as YYYY-MM-DD' },
            end: { type: 'string', description: 'setDates on the cover: the last day, YYYY-MM-DD' },
            time: { type: 'string', description: 'setDates: time of day as text, for example 7:00 pm' },
            days: { type: 'number', description: 'shiftDates: days to move later (positive) or earlier (negative)' },
          },
          required: ['op'],
        },
      },
    },
    required: ['ops'],
  },
}

/** What the AI may copy when it designs a new look: every ready-made invitation template, boiled down to its mood, colours and piece-by-piece layout (phone card geometry, the same numbers composePage takes). */
async function referenceLibrary(): Promise<string> {
  const out: unknown[] = []
  // the templates people can pick, and the reference ones kept in templates/reference
  const dirs = [path.join(process.cwd(), 'templates'), path.join(process.cwd(), 'templates', 'reference')]
  const files: string[] = []
  for (const d of dirs) { try { for (const f of (await fs.readdir(d)).filter((n) => n.endsWith('.json')).sort()) files.push(path.join(d, f)) } catch { /* no such folder */ } }
  for (const f of files) {
    try {
      const t = JSON.parse(await fs.readFile(f, 'utf8'))
      const cover: any[] = t.starter?.cover ?? []
      if (!cover.length) continue
      const v = t.vars ?? {}
      const pieces = cover.filter((c) => c.props?.show !== 'no').map((c) => {
        const p = c.props ?? {}
        const isSt = /^Sticker[A-Z]/.test(c.type)
        const name = isSt ? `Sticker:${p.sticker}` : c.type
        const extra = [p.shape, p.action, p.kind, p.tint && p.tint !== 'theme' ? p.tint : '', p.anim && p.anim !== 'none' ? p.anim : ''].filter(Boolean).join(' ')
        const words = c.type === 'Heading' ? ` "${String(p.title ?? '').slice(0, 24)}"` : ''
        return `${name}${words} x${p.x} y${p.y} w${p.fw}${p.rot ? ' r' + p.rot : ''}${extra ? ' ' + extra : ''}`
      })
      const o = t.starter?.opening?.props ?? {}
      out.push({
        id: t.id, name: t.name, kind: t.kind ?? 'layout', mood: t.blurb, palette: { bg: v['--bg'], ink: v['--ink'], accent: v['--accent'], card: v['--card'], bandA: v['--band-a'], bandB: v['--band-b'] }, font: v['--serif'],
        opening: o.sceneKind ? `${o.sceneKind}${o.sceneArt ? ' art ' + o.sceneArt : ''}${o.sceneDoors ? ' doors ' + o.sceneDoors : ''}` : undefined,
        cardHeight: t.starter?.coverProps?.freeH, pieces,
      })
    } catch { /* skip a broken file */ }
  }
  return JSON.stringify(out)
}
const DESIGN_ASK = /\b(create|make|build|design|generate|plan)\b[^.]{0,80}\b(website|web site|site|invitation|invite|cover|page|theme|look)\b|\b(theme|rebrand)\b/i

export async function POST(req: Request) {
  const key = process.env.OPENAI_API_KEY
  if (!key) return NextResponse.json({ error: 'no-key' }, { status: 501 })
  let body: { pages?: unknown; prompt?: string; history?: { role: string; content: string }[]; context?: unknown; schema?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad-request' }, { status: 400 }) }
  const prompt = String(body.prompt ?? '').slice(0, 1000)
  if (!prompt.trim()) return NextResponse.json({ error: 'empty' }, { status: 400 })

  // the last few chat turns, so "make it greener" can follow "change the mehendi"
  const history = (Array.isArray(body.history) ? body.history : []).slice(-6).filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim()).map((m) => ({ role: m.role, content: m.content.slice(0, 600) }))
  while (history.length && history[0].role !== 'user') history.shift()
  const designAsk = DESIGN_ASK.test(prompt)
  const reference = designAsk ? await referenceLibrary() : ''
  const system =
    'You edit an Indian wedding website for a couple. You only act by calling edit_site with operations. ' +
    'Use only section ids, template ids, theme ids and field values listed in the schema. ' +
    'Templates change the whole site structure; function themes change the look of event pages; tone rewrites event welcome lines. ' +
    'To add content use addBlock with a block from SCHEMA.blocks and write the real text yourself (schedule items, FAQ answers, quotes and so on) in props. For looks use setBackground (gradient, pattern, colour, image art, video). Never invent pictures or links: leave picture fields out. ' +
    'To animate use animate with pageId, block (a block type, a block id, or "all" for every item on the page), anim, and optional delay/duration; use delays that grow (0, 0.3, 0.6) for a staggered look, and anim "none" to remove one. For slowly use duration 2, for quickly 0.4. For a staggered look give each item its own op by block id and do not also use all. ' +
    'TO BUILD A WHOLE ILLUSTRATED INVITATION PAGE (for example "a celestial night invitation", "a Jaipur garden website", "an Amalfi scrapbook with lemons") use ONE createTheme for the colours and fonts, then ONE composePage on pageId "cover" with clear true and blocks listed from back to front. The page is 460 units wide: x and width are percentages of that width, y is pixels from the top (a 4.6 px = 1% rule: width 30 is about 138 px wide), a good first screen is 650 px tall. Pieces: Sticker with props.sticker set to an id from SCHEMA.blocks.Sticker (flowers, lanterns, moon, palm, elephant, arches, pillars, swags…), InviteCard (props shape wavy|arch|royal|temple|rect|scallop|deco|oval, tint "theme" uses the createTheme colours, line1 is the small top line, names and line3 empty = taken from the cover), TapSticker (3 of them: action details, rsvp and story; shape blob|cloud|envelope|flower|arch|circle|diamond|rect|deco|mandala|leaf; title and small; for story put the real story text in intro), Polaroid, Heading (typed yes types it out), Countdown, EnvelopeIntro as the first piece (props kind envelope|doors|draw|curtain|sky|wave|sun, from, hint, and #hex colA colB colC bg line ink; doorStyle palace|deco; drawArt kolam|henna) and Particles (kind petals|leaves|confetti|stars|bubbles, colors "#hex,#hex"). Give pieces x, y, width, rotate (small, -15..15), anim (pop for cards and tap stickers, float for stickers) and delay growing by 0.1 to 0.2. LAYOUT RECIPE (y is in PIXELS, so use big numbers): EnvelopeIntro and Particles first (no position needed); decorations at the top edge (y 0 to 120) and left and right edges (x -4 or x 80, y 120 to 560); the InviteCard at x 17, y 60, width 66; three TapStickers at y 640 with x 5, 36 and 67 and width 28; a typed Heading at x 5, y 790, width 90 (keep its title to 4 words or fewer, size s); the Countdown at x 10, y 930, width 80; a closing sticker at y 1060; height 1240. With tint \"theme\" the card takes the theme second page colour, so pick bg2 that stands out from bg. Use the key anim (not animate). Use only blocks from SCHEMA.blocks and write real names and dates from the site. ' +
        'To move or resize an item use placeBlock, only on blocks marked free:true in CURRENT PAGES (x, y, width, height are their current values). x and width are percentages of the page width, y and height are pixels; to centre an item set x to (100 - width) / 2. Keep items inside the page and do not overlap others unless asked. If an item is not free, say so in your message instead of moving it. ' +
    'To change a name or word that appears in several places (for example the couple\'s name "Ankush" to "Rajat"), use ONE replaceText op with find and replace: it updates every title, eyebrow, welcome text, event name and the monogram on all pages. Read the real current words from the "texts" of each block in CURRENT PAGES; never invent names or write placeholders such as [other name]. If the word is not on the site, say so in message. ' +
    'DATES: never use patchBlock for dates. When the person names ONE event ("make the wedding on 14th March", "move the Haldi") use setDates for that event only; use shiftDates only when they ask to move several events or everything together. To set one event use setDates with pageId and date (YYYY-MM-DD); it also updates that event\'s countdown and the cover\'s first and last day follow the earliest and latest event. For the cover\'s first and last day use setDates with pageId "cover", date and end. To move events together ("a week later", "two days earlier") use ONE shiftDates with days (and pageId "all" for cover and events, or "all-events"); it moves the cover range too, so do not also edit the cover. To put the events into a month ("make all events happen in April"), use setDates for each event with real dates in that month, keeping the order and the gaps between them. Read the current dates from the "texts" in CURRENT PAGES. When the person gives no year use the next occurrence after today (today is ' + new Date().toISOString().slice(0, 10) + '). ' +
    'STAY INSIDE THE SELECTED TEMPLATE: CURRENT SITE.currentTemplate says which template the couple is using and its kind (layout, scrapbook or website). Every edit must work within it: keep its look, its pieces and its way of showing events (in a scrapbook the events are listed in the Details tap sticker and are not pages; do not add or move event pages for it). Do not use applyTemplate or createTheme unless the person asks for a different template or a new look; for a small change (words, colours of one item, add a sticker, move something) use addBlock, patchBlock, placeBlock or animate on the existing pieces. On a card page (a cover with free-placed stickers) new pieces are free-placed, so give addBlock props only and then placeBlock if they want a position. If createTheme is used, the template\'s card, tiles and artwork stay and only the colours and font change. ' +
    'IF THE REQUEST IS FOR AN INVITATION, A NEW WEBSITE OR LOOK FOR AN IDEA (for example "create me a website for a Goa beach wedding"), A DESIGNED OR ILLUSTRATED COVER, STICKERS, AN OPENING ANIMATION, FALLING PETALS OR STARS (for example "design a celestial night invitation"), do exactly this in ONE reply and skip steps 2, 3 and 4 below: first createTheme (colours and font), then composePage on pageId "cover" with clear true and 12 to 25 blocks as described above (EnvelopeIntro first, then Particles, decorations, the InviteCard, three TapStickers, a typed Heading and the Countdown last). Do not rewrite the event pages\' words. BOTH ops are required in the same reply: createTheme AND composePage. Without a composePage the request is NOT done. ' +
    'WHEN ASKED TO THEME OR REBRAND THE SITE (for example "make it Harry Potter friendly", "make it look like a Bollywood film", "tropical beach"): do the whole job in one reply, as a designer would. ' +
    '1) createTheme first: pick colours, a font and shapes that clearly belong to that world (for a wizarding school: deep burgundy and gold, a Cinzel or IM Fell English font, arch frames, candle and moon decorations). Do not just recolour. ' +
    '2) setBackground for the pages: a pattern or gradient from the schema that fits (stars, lotus, diamonds, a dark gradient), ' +
    '3) rewrite the words in that voice: patchSection for each page (welcome, eyebrow, title text), renamePage for each event with a themed name, and the RSVP label; keep the couple\'s real names, dates and places. ' +
    '4) add 2 to 5 addBlock items that carry the theme, with real themed wording (a Ticker, a Callout, a Quote, a Hashtag, a Timeline written as a themed schedule, a Card). ' +
    'Use only your own original wording: short in-world phrases and themes are fine, but never quote books, films or songs and never put a famous person or character name as a quote author (a Quote block must be an original line, author empty or the couple). Prefer descriptive names over trademarked ones. For renamePage and the page ops use pageId (not sectionId). Put several ops in one reply. After the ops, the message should say in one or two sentences what the new look is. ' +
    'Make the smallest set of changes for small requests, but a theme request is never small. ' +
    'Make the smallest set of changes that satisfies the request. Do not invent ids. Keep any text you write warm, short and free of em dashes.\n\n' +
    (designAsk && reference ? 'DESIGNING FROM THE TEMPLATES WE ALREADY HAVE: when the person asks you to create or design a website, invitation or look for an idea ("a Goa beach wedding", "a Harry Potter night", "a monsoon palace"), do not start from a blank page. REFERENCE LIBRARY below lists every ready-made template: its mood, palette, opening animation and every piece of its cover card with position (x and w are percents of the 460 wide card, y in pixels, r is rotation). Steps: (a) pick the one or two templates whose structure and mood are closest to the idea; (b) reuse their LAYOUT: the same order of pieces, the same kind of card, three tap stickers, bands and heading, countdown and closing piece, at similar positions and sizes, so nothing overlaps and the page is balanced; (c) replace the artwork: choose stickers (SCHEMA.blocks.Sticker ids) that belong to the new idea, reusing the sticker ids you see in the closest templates for related things (flowers, leaves, shells, moons, lanterns, arches) and any other ids in the schema that fit; (d) a fresh palette and font for this idea in createTheme, never a copy of one template\'s colours; (e) your own opening animation settings, wording for the card top line, headings, tap sticker titles and the closing line, in the voice of the idea. Use the library as reference only: never output a template id or the library itself.\n\nREFERENCE LIBRARY:\n' + reference + '\n\n' : '') +
    `SCHEMA:\n${JSON.stringify(body.schema)}\n\nCURRENT SITE:\n${JSON.stringify(body.context)}\n\nCURRENT PAGES (use these pageIds):\n${JSON.stringify(body.pages)}`

  try {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 6000,
        messages: [{ role: 'system', content: system }, ...history, { role: 'user', content: prompt }],
        tools: [{ type: 'function', function: { name: TOOL.name, description: TOOL.description, parameters: TOOL.input_schema } }],
        tool_choice: { type: 'function', function: { name: TOOL.name } },
      }),
    })
    if (!r.ok) return NextResponse.json({ error: 'upstream', status: r.status }, { status: 502 })
    const data = await r.json()
    const call = data.choices?.[0]?.message?.tool_calls?.[0]
    if (!call) return NextResponse.json({ ops: [], message: 'No changes suggested.' })
    let args: { ops?: unknown[]; message?: string } = {}
    try { args = JSON.parse(call.function?.arguments ?? '{}') } catch { /* bad JSON from the model */ }
    return NextResponse.json({ ops: args.ops ?? [], message: args.message ?? '' })
  } catch {
    return NextResponse.json({ error: 'network' }, { status: 502 })
  }
}
