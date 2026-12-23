import sharp from 'sharp'

/**
 * Repaints the drawn picture set so it shows the place in the person's own photos (any place, not only the landmarks sceneKit.ts can draw).
 * The drawing of each picture is the first reference (its layout, size and watercolour style), the photo is the second (the real building, view and decor).
 * The hero is painted first and is then a reference for the others, so the same building appears everywhere.
 * Whatever cannot be painted keeps its drawing, so a template is never left without pictures.
 */
const API = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')
const MODELS = [...new Set([process.env.OPENAI_ART_MODEL || 'gpt-image-2.6-sunburst', 'gpt-image-2.5-sunburst', 'gpt-image-1'])]
const QUALITY = process.env.OPENAI_ART_QUALITY || 'medium'
/** OPENAI_ART=off keeps the free drawings and never calls the image model. */
export const artIsOn = () => process.env.OPENAI_ART !== 'off'

interface Slot { w: number; h: number; out: number; clear: boolean; scene: string }
const SLOTS: Record<string, Slot> = {
  hero: { w: 1024, h: 1536, out: 900, clear: false, scene: 'The main picture. The place stands across the upper middle under a soft evening sky, the wedding canopy in the centre, an aisle with lanterns and flowers running to the bottom. Keep the top quarter as calm open sky, because initials are printed there. Fill the whole canvas.' },
  wedding: { w: 1536, h: 1120, out: 1100, clear: true, scene: 'The ceremony: the canopy on the right, the place clearly visible on the left, lanterns on the ground in front.' },
  welcome: { w: 1536, h: 1120, out: 1100, clear: true, scene: 'A welcome dinner at night: the place lit up behind, candlelit tables, lanterns and water in front.' },
  hotel: { w: 1536, h: 1120, out: 1100, clear: true, scene: 'A small elegant hotel in the local style of this place, seen from the front, with plants and water. An invented building, not a real hotel, and no name on it.' },
  sight: { w: 1536, h: 1120, out: 1100, clear: true, scene: 'Things to do: a sunny daytime view of this place that a visitor would walk to.' },
  route: { w: 1536, h: 1120, out: 1100, clear: true, scene: 'Getting there: a small plane on a dotted path from a suitcase to the place.' },
  reception: { w: 1536, h: 1120, out: 1100, clear: true, scene: 'The reception: two glasses clinking in a starry sky, candles at the sides, the place small and lit up along the bottom.' },
  brunch: { w: 1536, h: 1120, out: 1100, clear: true, scene: 'A farewell brunch: a table with local food and drink, the place seen through the middle opening behind it.' },
  skyline: { w: 1536, h: 528, out: 1400, clear: false, scene: 'A wide night view: the place lit gold in the middle, its surroundings around it, a row of lanterns and flowers in front, small stars above. Fill the whole canvas.' },
}

const promptFor = (slot: string, o: PaintOptions, refs: string[]) => `Paint one picture for a wedding website.

REFERENCES
${refs.map((r, i) => `Image ${i + 1}: ${r}`).join('\n')}

THE PLACE: ${o.look}
THIS PICTURE: ${SLOTS[slot].scene}

Keep from image 1: the layout, the size of each thing, the flat hand-painted watercolour look, the simple shapes, slightly wobbly edges, darker rims, soft washes and paper grain.
Change from image 1: replace its building, landscape and plants with THE PLACE. Simplify the real building to its main shapes, but keep what makes it recognisable: outline, roof, towers, windows, material.
Colours: ${o.colours}. Clear and gentle, never muddy or neon.
${SLOTS[slot].clear ? 'The scene sits on a loose watercolour wash that fades out softly on every side. The background outside the wash is fully transparent.' : ''}
The main subject must not be hidden or cut off.
Do not include: people, faces, text, letters, logos, watermarks, frames, black outlines, photo texture or 3D rendering.`

export interface PaintOptions {
  key: string
  /** the drawings to start from, by slot */
  drawings: Record<string, string>
  /** what the place looks like, in words */
  look: string
  colours: string
  /** a photo that shows the place, and one that shows the decor (either may be missing) */
  place?: Buffer
  decor?: Buffer
}

async function edit(key: string, prompt: string, images: Buffer[], s: Slot): Promise<Buffer> {
  let last = ''
  for (const model of MODELS) {
    const old = model === 'gpt-image-1'
    const size = old ? (s.h > s.w ? '1024x1536' : '1536x1024') : `${s.w}x${s.h}`
    for (let attempt = 0; attempt < 2; attempt++) {
      const form = new FormData()
      form.set('model', model); form.set('prompt', prompt); form.set('n', '1'); form.set('size', size); form.set('quality', QUALITY)
      form.set('background', s.clear ? 'transparent' : 'opaque'); form.set('output_format', 'png')
      images.forEach((b, i) => form.append('image[]', new Blob([new Uint8Array(b)], { type: 'image/png' }), `ref${i + 1}.png`))
      const r = await fetch(`${API}/images/edits`, { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(280_000) })
      const j = await r.json().catch(() => ({}))
      if (r.ok && j?.data?.[0]?.b64_json) return Buffer.from(j.data[0].b64_json, 'base64')
      last = String(j?.error?.message || `the image service answered ${r.status}`).slice(0, 200)
      if (r.status === 429 || r.status >= 500) { await new Promise((ok) => setTimeout(ok, 8000)); continue }
      break
    }
    if (!/model|does not exist|not found|unsupported|not supported/i.test(last)) break // another model would fail the same way (billing, safety, verification)
  }
  throw new Error(last)
}

const asPng = (b: Buffer, w: number) => sharp(b).rotate().resize({ width: w, height: w, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
/** the size and shape the page expects, as a small file; the wide night view gets its round corners */
async function finish(b: Buffer, slot: string): Promise<Buffer> {
  const s = SLOTS[slot], h = Math.round((s.out * s.h) / s.w)
  let img = sharp(b).resize(s.out, h, { fit: 'cover' })
  if (slot === 'skyline') img = sharp(await img.png().toBuffer()).composite([{ input: Buffer.from(`<svg width="${s.out}" height="${h}"><rect width="${s.out}" height="${h}" rx="28"/></svg>`), blend: 'dest-in' }])
  return img.webp({ quality: 84, alphaQuality: 90 }).toBuffer()
}

/** Never throws: returns the pictures that worked and says what did not. */
export async function paintScenes(o: PaintOptions): Promise<{ painted: Record<string, Buffer>; problem: string }> {
  const painted: Record<string, Buffer> = {}
  let problem = ''
  const draw = (slot: string) => sharp(Buffer.from(o.drawings[slot])).resize({ width: SLOTS[slot].w }).flatten(SLOTS[slot].clear ? false : { background: '#ffffff' }).png().toBuffer()
  const place = o.place && (await asPng(o.place, 1024).catch(() => undefined)), decor = o.decor && (await asPng(o.decor, 1024).catch(() => undefined))
  const PHOTO = 'a photo of the real place. Take the building, landscape and light from it. Ignore the people and the camera angle.'
  const DECOR = 'a photo of the decor. Take the canopy, fabrics, flowers and lamps from it. Ignore the people.'
  let hero: Buffer
  try {
    const refs = ['the approved drawing. It sets the layout and the painting style.', ...(place ? [PHOTO] : []), ...(decor ? [DECOR] : [])]
    const raw = await edit(o.key, promptFor('hero', o, refs), [await draw('hero'), ...(place ? [place] : []), ...(decor ? [decor] : [])], SLOTS.hero)
    painted.hero = await finish(raw, 'hero'); hero = await asPng(raw, 1024)
  } catch (e) { return { painted, problem: e instanceof Error ? e.message : 'the image service failed' } }
  const queue = Object.keys(SLOTS).filter((s) => s !== 'hero' && o.drawings[s])
  const worker = async () => {
    for (let slot = queue.shift(); slot; slot = queue.shift()) {
      try {
        const refs = ['the approved drawing. It sets the layout and the painting style.', 'a finished painting of this set. Paint the same building, canopy and flowers in exactly this style.', ...(place ? [PHOTO] : [])]
        painted[slot] = await finish(await edit(o.key, promptFor(slot, o, refs), [await draw(slot), hero, ...(place ? [place] : [])], SLOTS[slot]), slot)
      } catch (e) { problem = e instanceof Error ? e.message : 'the image service failed' }
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  return { painted, problem }
}
