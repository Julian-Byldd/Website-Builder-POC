import type { Swatch } from './types'

export const DEFAULT_SWATCHES: Swatch[] = [
  { hex: '#B9CF8E', name: 'Mehendi' },
  { hex: '#E9892F', name: 'Marigold' },
  { hex: '#F4EEDC', name: 'Ivory' },
  { hex: '#7C8B4E', name: 'Olive' },
]

const NAMES: [string, string][] = [
  ['#E9892F', 'Marigold'], ['#F2C94C', 'Turmeric'], ['#D9534F', 'Vermilion'], ['#9B1B30', 'Maroon'], ['#E8A0BF', 'Rose'],
  ['#C2185B', 'Magenta'], ['#6A2C70', 'Plum'], ['#1F3A5F', 'Midnight'], ['#2A7F9E', 'Peacock'], ['#7FC8C8', 'Aqua'],
  ['#B9CF8E', 'Mehendi'], ['#7C8B4E', 'Olive'], ['#2F5D3A', 'Forest'], ['#F4EEDC', 'Ivory'], ['#D8C3A5', 'Sand'],
  ['#8B5E3C', 'Clay'], ['#3B2A20', 'Cocoa'], ['#ECECEC', 'Pearl'], ['#222222', 'Charcoal'], ['#D4AF37', 'Gold'],
]

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

export function nameFor(hex: string): string {
  const c = rgb(hex)
  let best = NAMES[0], d = Infinity
  for (const n of NAMES) { const k = dist(c, rgb(n[0])); if (k < d) { d = k; best = n } }
  return best[1]
}

const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase()

/** 4 dominant, distinct colours of an image (64px canvas, 4-bit-per-channel histogram). Throws if the image is cross-origin without CORS. */
export function extractPalette(img: HTMLImageElement, count = 4): Swatch[] {
  const S = 64
  const cv = document.createElement('canvas')
  cv.width = S; cv.height = S
  const cx = cv.getContext('2d', { willReadFrequently: true })!
  cx.drawImage(img, 0, 0, S, S)
  const px = cx.getImageData(0, 0, S, S).data // throws SecurityError when tainted
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>()
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue
    const key = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4)
    const e = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 }
    e.n++; e.r += px[i]; e.g += px[i + 1]; e.b += px[i + 2]
    bins.set(key, e)
  }
  const sorted = [...bins.values()].sort((a, b) => b.n - a.n)
  const picked: number[][] = []
  for (const e of sorted) {
    const c = [e.r / e.n, e.g / e.n, e.b / e.n]
    if (picked.every((p) => dist(p, c) > 60)) picked.push(c)
    if (picked.length === count) break
  }
  const used = new Set<string>()
  return picked.map((c) => {
    const hex = toHex(c[0], c[1], c[2])
    let name = nameFor(hex)
    if (used.has(name)) name = name + ' ' + (used.size + 1)
    used.add(name)
    return { hex, name }
  })
}
