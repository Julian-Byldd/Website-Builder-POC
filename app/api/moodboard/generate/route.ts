import { NextResponse } from 'next/server'
import { saveImage } from '../../../../src/server/moodboardFiles'

export const runtime = 'nodejs'
export const maxDuration = 120

const hex = (s: unknown) => (typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s) ? s : '')

/** The one place that calls an image provider. Returns a data URL (never expires). Mock picture when there is no key. */
async function generateImage(prompt: string, palette: string[]): Promise<string> {
  const key = process.env.OPENAI_API_KEY
  if (!key) return mockImage(prompt, palette)
  const models = [...new Set([process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2', 'gpt-image-1', 'dall-e-3'])]
  let lastErr = ''
  for (const model of models) {
    const body: Record<string, unknown> = { model, prompt, n: 1, size: '1024x1024' }
    if (model.startsWith('gpt-image')) body.quality = 'medium'
    const r = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify(body),
    })
    const j = await r.json().catch(() => ({}))
    if (r.ok && j?.data?.[0]?.b64_json) return `data:image/png;base64,${j.data[0].b64_json}`
    if (r.ok && j?.data?.[0]?.url) {
      const img = await fetch(j.data[0].url); const buf = Buffer.from(await img.arrayBuffer())
      return `data:image/png;base64,${buf.toString('base64')}`
    }
    lastErr = `${model}: ${j?.error?.message || r.status}`
  }
  throw new Error(lastErr)
}

function mockImage(prompt: string, palette: string[]): string {
  const cols = palette.length >= 2 ? palette : ['#E9892F', '#F2C94C', '#B9CF8E']
  const esc = prompt.replace(/[<>&"]/g, '').slice(0, 40)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cols[0]}"/><stop offset="1" stop-color="${cols[1 % cols.length]}"/></linearGradient></defs><rect width="800" height="1000" fill="url(#g)"/><circle cx="560" cy="300" r="140" fill="${cols[2 % cols.length]}" opacity=".55"/><text x="40" y="940" font-family="Georgia" font-size="40" fill="#fff" opacity=".9">${esc}</text></svg>`
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
}

export async function POST(req: Request) {
  let b: { prompt?: string; context?: unknown; brief?: { headline?: string; details?: string }; palette?: unknown }
  try { b = await req.json() } catch { return NextResponse.json({ error: 'Bad request.' }, { status: 400 }) }
  const prompt = String(b.prompt ?? '').trim().slice(0, 400)
  if (!prompt) return NextResponse.json({ error: 'Describe the picture first.' }, { status: 400 })
  const context = (Array.isArray(b.context) ? b.context : []).map((c) => String(c).slice(0, 200)).filter(Boolean).slice(0, 8)
  const palette = (Array.isArray(b.palette) ? b.palette : []).map(hex).filter(Boolean).slice(0, 8)
  const full = [
    `Photorealistic editorial wedding photography, natural light, no text, no watermark. Subject: ${prompt}.`,
    b.brief?.headline ? `Event: ${String(b.brief.headline).slice(0, 150)}.` : '',
    b.brief?.details ? `Details: ${String(b.brief.details).slice(0, 400)}.` : '',
    context.length ? `Related notes on the board: ${context.join('; ')}.` : '',
    palette.length ? `Colour palette to follow: ${palette.join(', ')}.` : '',
  ].filter(Boolean).join(' ')
  try {
    const made = await generateImage(full, palette)
    // real pictures are kept in the moodboard folder so the link never expires; the mock gradient stays inline
    const m = made.match(/^data:image\/(png|jpeg);base64,(.+)$/)
    const url = m ? await saveImage(Buffer.from(m[2], 'base64')) : made
    return NextResponse.json({ url, mock: !process.env.OPENAI_API_KEY })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Image generation failed.' }, { status: 502 })
  }
}
