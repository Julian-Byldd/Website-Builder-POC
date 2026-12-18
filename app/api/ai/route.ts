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
            op: { type: 'string', enum: ['setTone', 'applyTemplate', 'applyThemeAll', 'setTheme', 'patchSection', 'setVisible', 'patchElement', 'addElement', 'addBlock', 'patchBlock', 'removeBlock', 'placeBlock', 'setBackground', 'addEvent', 'renamePage', 'createTheme', 'replaceText', 'setDates', 'shiftDates'] },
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
            height: { type: 'number', description: 'placeBlock: height in pixels' },
            rotate: { type: 'number', description: 'placeBlock: degrees' },
            opacity: { type: 'number', description: 'placeBlock: 5-100' },
            textSize: { type: 'number', description: 'placeBlock: text size percent, 100 = normal' },
            layer: { type: 'string', enum: ['front', 'back'] },
            name: { type: 'string', description: 'event name for addEvent' },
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
  const system =
    'You edit an Indian wedding website for a couple. You only act by calling edit_site with operations. ' +
    'Use only section ids, template ids, theme ids and field values listed in the schema. ' +
    'Templates change the whole site structure; function themes change the look of event pages; tone rewrites event welcome lines. ' +
    'To add content use addBlock with a block from SCHEMA.blocks and write the real text yourself (schedule items, FAQ answers, quotes and so on) in props. For looks use setBackground (gradient, pattern, colour, image art, video). Never invent pictures or links: leave picture fields out. ' +
    'To move or resize an item use placeBlock, only on blocks marked free:true in CURRENT PAGES (x, y, width, height are their current values). x and width are percentages of the page width, y and height are pixels; to centre an item set x to (100 - width) / 2. Keep items inside the page and do not overlap others unless asked. If an item is not free, say so in your message instead of moving it. ' +
    'To change a name or word that appears in several places (for example the couple\'s name "Ankush" to "Rajat"), use ONE replaceText op with find and replace: it updates every title, eyebrow, welcome text, event name and the monogram on all pages. Read the real current words from the "texts" of each block in CURRENT PAGES; never invent names or write placeholders such as [other name]. If the word is not on the site, say so in message. ' +
    'DATES: never use patchBlock for dates. When the person names ONE event ("make the wedding on 14th March", "move the Haldi") use setDates for that event only; use shiftDates only when they ask to move several events or everything together. To set one event use setDates with pageId and date (YYYY-MM-DD); it also updates that event\'s countdown and the cover\'s first and last day follow the earliest and latest event. For the cover\'s first and last day use setDates with pageId "cover", date and end. To move events together ("a week later", "two days earlier") use ONE shiftDates with days (and pageId "all" for cover and events, or "all-events"); it moves the cover range too, so do not also edit the cover. To put the events into a month ("make all events happen in April"), use setDates for each event with real dates in that month, keeping the order and the gaps between them. Read the current dates from the "texts" in CURRENT PAGES. When the person gives no year use the next occurrence after today (today is ' + new Date().toISOString().slice(0, 10) + '). ' +
    'WHEN ASKED TO THEME OR REBRAND THE SITE (for example "make it Harry Potter friendly", "make it look like a Bollywood film", "tropical beach"): do the whole job in one reply, as a designer would. ' +
    '1) createTheme first: pick colours, a font and shapes that clearly belong to that world (for a wizarding school: deep burgundy and gold, a Cinzel or IM Fell English font, arch frames, candle and moon decorations). Do not just recolour. ' +
    '2) setBackground for the pages: a pattern or gradient from the schema that fits (stars, lotus, diamonds, a dark gradient), ' +
    '3) rewrite the words in that voice: patchSection for each page (welcome, eyebrow, title text), renamePage for each event with a themed name, and the RSVP label; keep the couple\'s real names, dates and places. ' +
    '4) add 2 to 5 addBlock items that carry the theme, with real themed wording (a Ticker, a Callout, a Quote, a Hashtag, a Timeline written as a themed schedule, a Card). ' +
    'Use only your own original wording: short in-world phrases and themes are fine, but never quote books, films or songs and never put a famous person or character name as a quote author (a Quote block must be an original line, author empty or the couple). Prefer descriptive names over trademarked ones. For renamePage and the page ops use pageId (not sectionId). Put several ops in one reply. After the ops, the message should say in one or two sentences what the new look is. ' +
    'Make the smallest set of changes for small requests, but a theme request is never small. ' +
    'Make the smallest set of changes that satisfies the request. Do not invent ids. Keep any text you write warm, short and free of em dashes.\n\n' +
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
