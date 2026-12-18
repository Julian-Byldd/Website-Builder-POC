import { getNodesBounds, getViewportForBounds } from '@xyflow/react'
import { toPng } from 'html-to-image'
import type { AIItem, BoardForAI, BoardNode, Brief, MarkData, NoteData, PaletteData, PolaroidData } from './types'

const size = (n: BoardNode) => ({
  w: Math.round(n.measured?.width ?? (n.width as number) ?? 0),
  h: Math.round(n.measured?.height ?? (n.height as number) ?? 0),
})
const pos = (n: BoardNode) => ({ x: Math.round(n.position.x), y: Math.round(n.position.y) })

/** A clean, model-friendly description of the board (no React Flow internals). */
export function getBoardForAI(nodes: BoardNode[], brief: Brief): BoardForAI {
  const items: AIItem[] = nodes.map((n): AIItem => {
    const d = n.data as unknown
    if (n.type === 'polaroid') { const p = d as PolaroidData; return { id: n.id, kind: 'photo', caption: p.caption, imageUrl: p.src, aiGenerated: !!p.ai, position: pos(n), size: size(n) } }
    if (n.type === 'note') { const p = d as NoteData; return { id: n.id, kind: 'note', text: p.text, style: p.variant, position: pos(n), size: size(n) } }
    if (n.type === 'palette') { const p = d as PaletteData; return { id: n.id, kind: 'palette', colors: p.swatches.map(({ hex, name }) => ({ hex, name })), position: pos(n) } }
    return { id: n.id, kind: 'mark', mark: (d as MarkData).kind, position: pos(n) }
  })
  const sizeOf = new Map(nodes.map((n) => [n.id, size(n)]))
  items.sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x)

  // groups: items whose boxes are within 60px of each other (union-find)
  const parent = items.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const box = (it: AIItem) => { const s = sizeOf.get(it.id) ?? { w: 80, h: 80 }; return { x: it.position.x, y: it.position.y, w: s.w || 80, h: s.h || 80 } }
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = box(items[i]), b = box(items[j]), G = 60
    if (a.x < b.x + b.w + G && b.x < a.x + a.w + G && a.y < b.y + b.h + G && b.y < a.y + a.h + G) parent[find(i)] = find(j)
  }
  const byRoot = new Map<number, AIItem[]>()
  items.forEach((it, i) => { const r = find(i); byRoot.set(r, [...(byRoot.get(r) ?? []), it]) })
  const groups = [...byRoot.values()].filter((g) => g.length > 1).map((g) => ({
    items: g.map((i) => i.id),
    summary: g.map((i) => (i.kind === 'photo' ? `photo "${i.caption}"` : i.kind === 'note' ? `note "${i.text.slice(0, 40)}"` : i.kind === 'palette' ? 'colour palette' : `${i.mark} mark`)).join(' + '),
  }))
  return { brief, items, groups }
}

/** PNG data URL of the whole board on the dark canvas (React Flow's "download image" pattern). */
export async function getBoardScreenshot(nodes: BoardNode[], maxSide = 1600): Promise<string> {
  const el = document.querySelector<HTMLElement>('.mb-root .react-flow__viewport')
  if (!el || !nodes.length) throw new Error('The board is empty.')
  const b = getNodesBounds(nodes as never)
  const k = Math.min(1, maxSide / Math.max(b.width + 120, b.height + 120))
  const w = Math.round((b.width + 120) * k), h = Math.round((b.height + 120) * k)
  const vp = getViewportForBounds(b, w, h, 0.1, 2, 0.08)
  const opts = {
    backgroundColor: '#11110E', width: w, height: h,
    style: { width: `${w}px`, height: `${h}px`, transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})` },
  }
  try { return await toPng(el, opts) } catch { return await toPng(el, { ...opts, skipFonts: true }) }
}

export function downloadDataUrl(url: string, name: string) {
  const a = document.createElement('a'); a.href = url; a.download = name; a.click()
}
