/** Moving and resizing single pieces (a heading, a line of text, a picture) inside a template block.
 *  A piece is found by what it shows (its text, or its picture address), exactly as the editor finds it when it is clicked,
 *  so the same rule has to be used here. Moves are kept in the block's `moves`, keyed by the piece's place in the block's settings. */
export interface Move { x?: number; y?: number; s?: number }
export const norm = (t: string) => t.replace(/\s+/g, ' ').trim()
export const keyOf = (path: (string | number)[]) => JSON.stringify(path)

export const read = (props: any, path: (string | number)[]) => { let o = props; for (const k of path) o = o?.[k]; return o }

/** the innermost element of `root` showing this text (or this picture) */
export function pieceEl(root: HTMLElement, value: string, image: boolean): HTMLElement | null {
  if (image) return (Array.from(root.querySelectorAll('img')).find((i) => i.getAttribute('src') === value) as HTMLElement | undefined) ?? null
  const want = norm(value)
  if (!want) return null
  let best: HTMLElement | null = null
  root.querySelectorAll<HTMLElement>('*').forEach((e) => {
    if (norm(e.textContent || '') !== want) return
    if (!best || best.contains(e)) best = e
  })
  return best
}

export const WIDE = 900 // below this page width the phone layout is used: it keeps its own moves (`movesM`), separate from the laptop/iPad ones (`moves`)
export const movesKey = (win: Window | null | undefined) => ((win?.innerWidth ?? WIDE) < WIDE ? 'movesM' : 'moves')
export function applyMoves(root: HTMLElement, props: any) {
  // only touch what changed: the editor measures the page after every change, so rewriting styles on each render would never settle
  const want = new Map<HTMLElement, { t: string; s: string }>()
  const win = root.ownerDocument.defaultView
  const moves = props?.[movesKey(win)] as Record<string, Move> | undefined
  if (moves && win) {
    for (const [k, m] of Object.entries(moves)) {
      let path: (string | number)[]
      try { path = JSON.parse(k) } catch { continue }
      let el: HTMLElement | null
      if (path[0] === 'dom') {
        // a piece that is not one of the block's settings (a counter, a decoration): found by its place in the block
        el = path.slice(1).reduce<HTMLElement | null>((n, i) => (n?.children[i as number] as HTMLElement | undefined) ?? null, root)
      } else {
        const v = read(props, path)
        if (typeof v !== 'string') continue
        el = pieceEl(root, v, /^(\/|data:|https?:)/.test(v) && /\.(svg|png|jpe?g|webp|gif)|^data:image/i.test(v))
      }
      if (el) want.set(el, { t: `${m.x ?? 0}px ${m.y ?? 0}px`, s: m.s && m.s !== 1 ? String(m.s) : '' })
    }
  }
  root.querySelectorAll<HTMLElement>('[data-wbm]').forEach((e) => {
    if (want.has(e)) return
    e.style.translate = ''; e.style.scale = ''; e.style.transformOrigin = ''; e.removeAttribute('data-wbm')
  })
  want.forEach((v, el) => {
    if (!el.hasAttribute('data-wbm')) { el.setAttribute('data-wbm', '1'); if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block' }
    if (el.style.translate !== v.t) el.style.translate = v.t
    if (el.style.scale !== v.s) { el.style.scale = v.s; el.style.transformOrigin = v.s ? '0 0' : '' }
  })
}

/** The element showing the piece at `path` of a block (the same rule applyMoves uses) */
export function locate(root: HTMLElement, props: any, path: (string | number)[]): HTMLElement | null {
  if (path[0] === 'dom') return path.slice(1).reduce<HTMLElement | null>((n, i) => (n?.children[i as number] as HTMLElement | undefined) ?? null, root)
  const v = read(props, path)
  if (typeof v !== 'string') return null
  return pieceEl(root, v, /^(\/|data:|https?:)/.test(v) && /\.(svg|png|jpe?g|webp|gif)|^data:image/i.test(v))
}
