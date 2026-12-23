import sharp from 'sharp'

/** The main colours of a photo as #rrggbb, most important first: common colours with some life in them come before dull greys. */
export async function paletteOf(buf: Buffer, count = 5): Promise<string[]> {
  const { data, info } = await sharp(buf).rotate().resize(64, 64, { fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>()
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const e = bins.get(k) ?? { n: 0, r: 0, g: 0, b: 0 }
    e.n++; e.r += r; e.g += g; e.b += b; bins.set(k, e)
  }
  const rows = [...bins.values()].map((e) => {
    const r = e.r / e.n, g = e.g / e.n, b = e.b / e.n
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
    return { r, g, b, score: e.n * (0.35 + (mx ? (mx - mn) / mx : 0)) }
  }).sort((a, b) => b.score - a.score)
  const out: typeof rows = []
  for (const c of rows) {
    if (out.every((o) => Math.hypot(o.r - c.r, o.g - c.g, o.b - c.b) > 48)) out.push(c)
    if (out.length >= count) break
  }
  const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0')
  return out.map((c) => `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`)
}

/**
 * Cuts the part of a photo the model chose (x, y, w, h in percent of the photo) to a slot's shape (width / height).
 * The region is grown or trimmed around its centre to match the shape and kept inside the photo, so faces are never squeezed.
 */
export async function cropTo(buf: Buffer, r: { x: number; y: number; w: number; h: number }, ratio: number, maxW = 1200): Promise<Buffer> {
  const img = sharp(buf).rotate()
  const meta = await img.metadata()
  const rot = (meta.orientation ?? 1) >= 5
  const W = (rot ? meta.height : meta.width) ?? 0, H = (rot ? meta.width : meta.height) ?? 0
  if (!W || !H) throw new Error('not a picture')
  const cl = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo))
  let w = cl(r.w, 10, 100) / 100 * W, h = cl(r.h, 10, 100) / 100 * H
  const cx = (cl(r.x, 0, 100) / 100) * W + w / 2, cy = (cl(r.y, 0, 100) / 100) * H + h / 2
  if (w / h > ratio) w = h * ratio; else h = w / ratio // trim the long side
  if (w > W) { w = W; h = w / ratio }
  if (h > H) { h = H; w = h * ratio }
  const left = Math.round(cl(cx - w / 2, 0, W - w)), top = Math.round(cl(cy - h / 2, 0, H - h))
  return sharp(buf).rotate().extract({ left, top, width: Math.max(1, Math.min(W - left, Math.round(w))), height: Math.max(1, Math.min(H - top, Math.round(h))) })
    .resize({ width: maxW, withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true }).toBuffer()
}

/** When no region was chosen: the most interesting part of the photo (sharp's attention crop: faces, contrast, colour) cut to the slot's shape. */
export async function smartCut(buf: Buffer, ratio: number, maxW = 1200): Promise<Buffer> {
  const w = ratio >= 1 ? maxW : Math.round(maxW * ratio)
  return sharp(buf).rotate().resize({ width: w, height: Math.round(w / ratio), fit: 'cover', position: sharp.strategy.attention, withoutEnlargement: false }).jpeg({ quality: 86, mozjpeg: true }).toBuffer()
}
