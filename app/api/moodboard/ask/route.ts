import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const maxDuration = 60

const SYSTEM =
  'You are an Indian wedding décor assistant. You are given a moodboard as JSON (brief, items sorted top-to-bottom, groups of items that sit together) and usually a screenshot. ' +
  'Answer only from what is on the board. Cite the items you refer to by their caption, note text or id. Be concise: short sections with a plain heading line, then lines starting with "- ". Plain text only: no markdown symbols such as ** or #.'

type Item = { id?: string; kind?: string; caption?: string; text?: string; imageUrl?: string; colors?: { hex: string; name: string }[]; mark?: string; aiGenerated?: boolean }

/** The one place that calls a vision model. Falls back to a plain-text answer built from the JSON when there is no key. */
async function askModel(board: { brief?: { headline?: string; details?: string }; items?: Item[]; groups?: unknown[] }, question: string, screenshot?: string): Promise<string> {
  const key = process.env.OPENAI_API_KEY
  if (!key) return mockAnswer(board, question)
  const urls = (board.items ?? []).filter((i) => i.kind === 'photo' && /^https:\/\//.test(i.imageUrl ?? '')).slice(0, 8).map((i) => i.imageUrl as string)
  // image data URLs are not sent as JSON text (too large); the screenshot shows them
  const slim = { ...board, items: (board.items ?? []).map((i) => (i.imageUrl?.startsWith('data:') || i.imageUrl?.startsWith('/') ? { ...i, imageUrl: '(uploaded picture)' } : i)) }
  const content: unknown[] = [{ type: 'text', text: `MOODBOARD JSON:\n${JSON.stringify(slim).slice(0, 30000)}\n\nQUESTION: ${question}` }]
  if (screenshot && /^data:image\/(png|jpeg);base64,/.test(screenshot) && screenshot.length < 8_000_000) content.push({ type: 'image_url', image_url: { url: screenshot, detail: 'low' } })
  for (const u of urls) content.push({ type: 'image_url', image_url: { url: u, detail: 'low' } })
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o', max_tokens: 900, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content }] }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j?.error?.message || `The assistant failed (${r.status}).`)
  return String(j.choices?.[0]?.message?.content ?? '').trim() || 'No answer.'
}

function mockAnswer(board: { brief?: { headline?: string }; items?: Item[] }, question: string): string {
  const items = board.items ?? []
  const photos = items.filter((i) => i.kind === 'photo'), notes = items.filter((i) => i.kind === 'note'), pal = items.filter((i) => i.kind === 'palette')
  const cols = pal.flatMap((p) => p.colors ?? [])
  const lines = [`(Demo answer, no OPENAI_API_KEY set.)`, `Board: ${board.brief?.headline ?? 'Moodboard'}`, `${photos.length} pictures, ${notes.length} notes, ${pal.length} palettes.`]
  if (photos.length) lines.push('Pictures: ' + photos.map((p) => `“${p.caption}”`).join(', '))
  if (notes.length) lines.push('Notes: ' + notes.map((n) => `“${n.text}”`).join(' / '))
  if (cols.length) lines.push('Colours: ' + cols.map((c) => `${c.name} ${c.hex}`).join(', '))
  if (/missing|inconsistent/i.test(question)) lines.push('Check: ' + (pal.length ? 'make sure every picture matches the palette.' : 'there is no palette yet, add one with Colour.'))
  return lines.join('\n')
}

export async function POST(req: Request) {
  let b: { board?: { items?: Item[] }; screenshot?: string; question?: string }
  try { b = await req.json() } catch { return NextResponse.json({ error: 'Bad request.' }, { status: 400 }) }
  const question = String(b.question ?? '').trim().slice(0, 500)
  if (!question || !b.board || !Array.isArray(b.board.items)) return NextResponse.json({ error: 'Missing board or question.' }, { status: 400 })
  try {
    return NextResponse.json({ answer: await askModel(b.board, question, b.screenshot) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'The assistant failed.' }, { status: 502 })
  }
}
