import { NextResponse } from 'next/server'
import { TOKEN } from '../../../../src/server/projects'
import { ownedAiImages, saveAiImage } from '../../../../src/server/aiImages'

export const runtime = 'nodejs'
export const maxDuration = 120

const SIZES: Record<string, string> = { square: '1024x1024', portrait: '1024x1536', landscape: '1536x1024' }
const QUALITY = new Set(['low', 'medium', 'high'])

/** POST { projectId, prompt, aspect?: 'square'|'portrait'|'landscape', quality?: 'low'|'medium'|'high' }. Draws one picture with OpenAI and keeps it in the project's AI pictures. */
export async function POST(req: Request) {
  const key = process.env.OPENAI_API_KEY
  if (!key) return NextResponse.json({ error: 'The AI key is not set on the server.' }, { status: 501 })
  let b: { projectId?: string; prompt?: string; aspect?: string; quality?: string; fromIds?: string[] }
  try { b = await req.json() } catch { return NextResponse.json({ error: 'Bad request.' }, { status: 400 }) }
  const token = String(b.projectId ?? '')
  if (!TOKEN.test(token)) return NextResponse.json({ error: 'no-project' }, { status: 400 })
  const prompt = String(b.prompt ?? '').trim().slice(0, 900)
  if (!prompt) return NextResponse.json({ error: 'Describe the picture first.' }, { status: 400 })
  const size = SIZES[String(b.aspect)] ?? SIZES.square
  const quality = QUALITY.has(String(b.quality)) ? String(b.quality) : 'medium'
  // pictures chosen as the starting point: the prompt then CHANGES them (OpenAI image edits) instead of drawing a new one
  const from = await ownedAiImages(token, (Array.isArray(b.fromIds) ? b.fromIds : []).map(String).slice(0, 4))
  if (from.length) {
    let err = ''
    for (const model of [...new Set([process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2', 'gpt-image-1'])]) {
      const f = new FormData()
      f.append('model', model); f.append('prompt', `${prompt}. Keep it a natural photograph with no text or watermark.`); f.append('size', size); f.append('quality', quality)
      from.forEach((p, i) => f.append('image[]', new Blob([new Uint8Array(p.data)], { type: p.type }), `photo${i}.${p.type.split('/')[1] === 'jpeg' ? 'jpg' : p.type.split('/')[1]}`))
      try {
        const r = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: f })
        const j = await r.json().catch(() => ({}))
        if (r.ok && j?.data?.[0]?.b64_json) return NextResponse.json({ image: await saveAiImage(token, Buffer.from(j.data[0].b64_json, 'base64'), 'generated', prompt) })
        err = `${model}: ${j?.error?.message || r.status}`
      } catch (e) { err = e instanceof Error ? e.message : 'failed' }
    }
    return NextResponse.json({ error: err || 'Could not change the picture.' }, { status: 502 })
  }
  const full = `${prompt}. Photorealistic editorial wedding photography, natural light, no text, no watermark, no logos.`
  const models = [...new Set([process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2', 'gpt-image-1', 'dall-e-3'])]
  let lastErr = ''
  for (const model of models) {
    const body: Record<string, unknown> = { model, prompt: full, n: 1, size: model === 'dall-e-3' ? (size === '1024x1536' ? '1024x1792' : size === '1536x1024' ? '1792x1024' : size) : size }
    if (model.startsWith('gpt-image')) body.quality = quality
    try {
      const r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      let buf: Buffer | null = null
      if (r.ok && j?.data?.[0]?.b64_json) buf = Buffer.from(j.data[0].b64_json, 'base64')
      else if (r.ok && j?.data?.[0]?.url) buf = Buffer.from(await (await fetch(j.data[0].url)).arrayBuffer())
      if (buf) return NextResponse.json({ image: await saveAiImage(token, buf, 'generated', prompt) })
      lastErr = `${model}: ${j?.error?.message || r.status}`
    } catch (e) { lastErr = e instanceof Error ? e.message : 'failed' }
  }
  return NextResponse.json({ error: lastErr || 'Image generation failed.' }, { status: 502 })
}
