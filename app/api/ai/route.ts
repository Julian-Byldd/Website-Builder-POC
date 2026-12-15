import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'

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
            op: { type: 'string', enum: ['setTone', 'applyTemplate', 'applyThemeAll', 'setTheme', 'patchSection', 'setVisible', 'patchElement', 'addElement'] },
            tone: { type: 'string' }, templateId: { type: 'string' }, themeId: { type: 'string' },
            sectionId: { type: 'string', description: 'a section id, or "all-events"' },
            elementId: { type: 'string' }, libKey: { type: 'string' }, visible: { type: 'boolean' },
            patch: { type: 'object' },
          },
          required: ['op'],
        },
      },
    },
    required: ['ops'],
  },
}

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) return NextResponse.json({ error: 'no-key' }, { status: 501 })
  let body: { prompt?: string; context?: unknown; schema?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'bad-request' }, { status: 400 }) }
  const prompt = String(body.prompt ?? '').slice(0, 1000)
  if (!prompt.trim()) return NextResponse.json({ error: 'empty' }, { status: 400 })

  const system =
    'You edit an Indian wedding website for a couple. You only act by calling edit_site with operations. ' +
    'Use only section ids, template ids, theme ids and field values listed in the schema. ' +
    'Templates change the whole site structure; function themes change the look of event pages; tone rewrites event welcome lines. ' +
    'Make the smallest set of changes that satisfies the request. Do not invent ids. Keep any text you write warm, short and free of em dashes.\n\n' +
    `SCHEMA:\n${JSON.stringify(body.schema)}\n\nCURRENT SITE:\n${JSON.stringify(body.context)}`

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1500, system, tools: [TOOL], tool_choice: { type: 'tool', name: 'edit_site' }, messages: [{ role: 'user', content: prompt }] }),
    })
    if (!r.ok) return NextResponse.json({ error: 'upstream', status: r.status }, { status: 502 })
    const data = await r.json()
    const use = (data.content ?? []).find((c: { type: string }) => c.type === 'tool_use')
    if (!use) return NextResponse.json({ ops: [], message: 'No changes suggested.' })
    return NextResponse.json({ ops: use.input?.ops ?? [], message: use.input?.message ?? '' })
  } catch {
    return NextResponse.json({ error: 'network' }, { status: 502 })
  }
}
