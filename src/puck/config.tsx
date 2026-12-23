'use client'
import { ROOT_DOMAIN } from '../domain'
import { BLOCK_NAMES, makeBlocks } from './blocks'
import { BgLayer, bgBase, bgFields, gradOf, isPaintedBg } from './backgrounds'
import { readImage } from '../image'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, PointerEvent as RPointerEvent, ReactNode } from 'react'
import { createUsePuck, useGetPuck, usePuck } from '@measured/puck'
import { createPortal } from 'react-dom'
import Moveable from 'react-moveable'
import type { Config, Data } from '@measured/puck'
import { ALL_THEMES, PHOTO_ART, SUGGESTED_EVENTS, HOME, themeOf, themeListeners, SKETCH_VARIANTS } from '../data'
import { PhotoArt } from '../components/PhotoArt'
import { Garland, MapArt, Sketch, ThemeDeco, decoItems } from '../components/Decor'
import type { DecoMap, DecoOverride } from '../components/Decor'
import { contrast } from '../color'
import { SiteNav } from '../components/SiteNav'
import { RsvpButton, RsvpForm } from './RsvpDialog'
import { OpeningView, SheetPreview, Typed, STICKER_IDS, stickerComponent } from './scrapbook'
import { INTRO_KINDS } from './art'
import { templateKind } from '../types'
import { canonOf, makeWide, settleView } from './device'
import { fmtLong, rsvpClosed, useBound, useRsvpEnv } from './rsvpEnv'
import { projectToken, pullProject } from '../projectSync'
import { listAiImages } from './aiImages'
import type { AiImage } from './aiImages'

/* The markup and class names below mirror components/Preview.tsx so a page looks the same in both editors. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const DAY = 86_400_000
const opts = (a: string[]) => a.map((v) => ({ label: v[0].toUpperCase() + v.slice(1), value: v }))
const fmtDate = (iso: string) => (iso ? new Date(iso + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '')
const GAP: Record<string, number> = { none: 0, compact: 6, comfortable: 18, airy: 40 }
const WIDTH: Record<string, string> = { full: '100%', wide: '75%', half: '50%' }

const ANIMS = [['none', 'None'], ['fade', 'Fade in'], ['slide-up', 'Slide up'], ['slide-left', 'Slide in from left'], ['slide-right', 'Slide in from right'], ['slide-down', 'Slide down'], ['zoom', 'Zoom in'], ['pop', 'Pop in (springy)'], ['blur', 'Blur in'], ['flip', 'Flip in'], ['rotate', 'Spin in'], ['bounce', 'Bounce in'], ['float', 'Float (loops)'], ['pulse', 'Pulse (loops)'], ['sway', 'Sway (loops)'], ['glow', 'Glow (loops)']]

/** Per-element position and format, same controls as the main editor's element panel, plus free placement and animation. */
/** Text size for an element, in the right-hand panel: a slider plus an exact number, 100% = the normal size. */
const textSizeField = {
  type: 'custom' as const,
  label: 'Text size',
  render: ({ value, onChange }: any) => {
    const v = Number(value) || 100
    return (
      <div className="ts-field">
        <input type="range" min={40} max={300} step={5} value={v} onChange={(e) => onChange(Number(e.target.value))} />
        <input type="number" min={40} max={300} step={5} value={v} onChange={(e) => onChange(Math.min(300, Math.max(40, Number(e.target.value) || 100)))} />
        <span>%</span>
        <button type="button" disabled={v === 100} onClick={() => onChange(100)}>Reset</button>
      </div>
    )
  },
}
const elFields = {
  align: { type: 'radio' as const, label: 'Alignment', options: opts(['left', 'center', 'right']) },
  width: { type: 'radio' as const, options: opts(['full', 'wide', 'half']) },
  spacing: { type: 'radio' as const, options: opts(['none', 'compact', 'comfortable', 'airy']) },
  textSize: textSizeField,
  free: { type: 'radio' as const, label: 'Position', options: [{ label: 'Flow with the page', value: 'flow' }, { label: 'Free: drag anywhere', value: 'yes' }] },
  x: { type: 'number' as const, label: 'Free position: left (%)', min: 0, max: 100, step: 0.1 },
  y: { type: 'number' as const, label: 'Free position: top (px from the top of the page)', min: 0, max: 3000, step: 1 },
  fw: { type: 'number' as const, label: 'Free width (% of page, 0 = use Width)', min: 0, max: 100, step: 1 },
  fh: { type: 'number' as const, label: 'Free height (px, 0 = automatic)', min: 0, max: 3000, step: 5 },
  rot: { type: 'number' as const, label: 'Rotate (degrees)', min: -180, max: 180, step: 1 },
  opacity: { type: 'number' as const, label: 'Opacity (%)', min: 5, max: 100, step: 5 },
  inkColor: { type: 'text' as const, label: 'Text colour (#hex, optional)' },
  fontMode: { type: 'radio' as const, label: 'Font', options: [{ label: 'Template font', value: 'theme' }, { label: 'Handwriting', value: 'script' }] },
  z: { type: 'number' as const, label: 'Layer (higher = in front, below 0 = behind the text)', min: -50, max: 99 },
  anim: { type: 'select' as const, label: 'Animation', options: ANIMS.map(([value, label]) => ({ label, value })) },
  animDur: { type: 'select' as const, label: 'Animation speed', options: [[0, 'Default'], [0.4, 'Fast (0.4s)'], [1.2, 'Slow (1.2s)'], [2, 'Slower (2s)'], [3.5, 'Very slow (3.5s)']].map(([value, label]) => ({ label: label as string, value })) },
  animDelay: { type: 'select' as const, label: 'Animation delay', options: [0, 0.3, 0.6, 1, 1.5, 2].map((v) => ({ label: v ? `${v}s` : 'None', value: v })) },
  show: { type: 'radio' as const, label: 'Show on this screen (Mobile and Desktop are set separately)', options: [{ label: 'Show', value: 'yes' }, { label: 'Hide', value: 'no' }] },
}
const elDefaults = { align: 'left', width: 'full', spacing: 'comfortable', textSize: 100, free: 'no', x: 8, y: 40, fw: 0, fh: 0, rot: 0, opacity: 100, inkColor: '', fontMode: 'theme', z: 1, anim: 'none', animDelay: 0, animDur: 0, show: 'yes' }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** Change props on one element (found by its id) anywhere in the page data. */
const patchElement = (data: any, id: string, patch: Record<string, unknown>) => ({
  ...data,
  content: data.content.map((pg: any) =>
    pg.props?.content ? { ...pg, props: { ...pg.props, content: pg.props.content.map((c: any) => (c.props?.id === id ? { ...c, props: { ...c.props, ...patch } } : c)) } } : pg,
  ),
})

const useSel = createUsePuck()

/** Remembers whether a mouse button is down inside a document, so the page is only pinned after a click has finished. */
function watchPointer(doc: Document) {
  const d = doc as Document & { __mvWatch?: boolean; __mvDown?: boolean }
  if (d.__mvWatch) return d
  d.__mvWatch = true
  doc.addEventListener('pointerdown', () => { d.__mvDown = true }, true)
  const up = () => { setTimeout(() => { d.__mvDown = false }, 0) }
  doc.addEventListener('pointerup', up, true)
  doc.addEventListener('pointercancel', up, true)
  return d
}
/** Events from the handles and toolbar must not reach Puck's own wrappers, which would select the whole page. */
const stopAll = (e: { stopPropagation: () => void }) => e.stopPropagation()
/** The box an item really shows: a sketch is drawn smaller than its row, so measure the drawing, not the row. */
const visBox = (e: HTMLElement) => {
  const d = e.querySelector<HTMLElement>('.sketch, .monogram, .dress-box, .btn-rsvp')
  const o = e.getBoundingClientRect()
  const st = e.querySelector<HTMLElement>('.stats')
  if (st && st.children.length) {
    // The countdown row spans the whole width, but its numbers take only the space they need.
    const k = [...st.children].map((c) => c.getBoundingClientRect())
    const left = Math.min(...k.map((q) => q.left))
    const width = Math.max(...k.map((q) => q.right)) - left
    return { left, width, top: o.top, height: o.height, w: width }
  }
  const r = (d ?? e).getBoundingClientRect()
  return { left: r.left, width: r.width, top: o.top, height: o.height, w: d ? r.width : e.offsetWidth }
}
/** "Thu 11 Feb – Mon 15 Feb · Cancún", leaving out the dot when the dates or the place are empty. */
const datesLine = (p: any) => [p.start ? `${fmtDate(p.start)} – ${fmtDate(p.end || p.start)}` : '', (p.venue ?? '').trim()].filter(Boolean).join(' · ')
const round1 = (n: number) => Math.round(n * 10) / 10

/** Where a floating toolbar goes: next to the selection, but always inside the part of the page you can actually see (the editor scrolls, so the bar follows it). */
function barPlace(sec: HTMLElement, box: { left: number; top: number; bottom: number }): CSSProperties {
  const sr = sec.getBoundingClientRect()
  // Use the bar's real size from the last render (it wraps on a narrow page).
  const m = [...sec.querySelectorAll<HTMLElement>('.mv-toolbar')].find((e) => e.offsetWidth)
  const w = m?.offsetWidth ?? 490
  const bh = m?.offsetHeight ?? 46
  const win = sec.ownerDocument.defaultView as Window
  const fe = win.frameElement as HTMLElement | null
  let vTop = Math.max(0, -sr.top)
  let vBot = Math.min(sr.height, win.innerHeight - sr.top)
  if (fe) {
    // The preview is a zoomed frame inside a scrolling panel: work out which part of the frame that panel shows.
    let n: HTMLElement | null = fe.parentElement
    while (n && !/(auto|scroll)/.test(getComputedStyle(n).overflowY)) n = n.parentElement
    const pr = n ? n.getBoundingClientRect() : { top: 0, bottom: window.innerHeight }
    const fr = fe.getBoundingClientRect()
    const k = fr.width / (fe.clientWidth || fr.width) || 1
    vTop = Math.max(vTop, (pr.top - fr.top) / k - sr.top)
    vBot = Math.min(vBot, (pr.bottom - fr.top) / k - sr.top)
  }
  const lo = vTop + 8
  const hi = Math.max(lo, vBot - bh - 8)
  const below = box.bottom - sr.top + 12
  const above = box.top - sr.top - bh - 6
  const top = below <= hi ? below : above >= lo ? above : hi
  return { left: clamp(box.left - sr.left, 6, Math.max(6, sr.width - w - 6)), top: clamp(top, lo, hi) }
}
/** Re-render when the editor scrolls so a floating bar can follow the visible area. */
function useScrollTick(node: HTMLElement | null) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!node) return
    const win = node.ownerDocument.defaultView as Window
    let raf = 0
    const go = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => tick((n) => n + 1)) }
    const targets: EventTarget[] = [win, window]
    for (let n: HTMLElement | null = win.frameElement as HTMLElement | null; n; n = n.parentElement) targets.push(n)
    targets.forEach((t) => t.addEventListener('scroll', go, { passive: true } as AddEventListenerOptions))
    go() // once more after the bar has been drawn, so it can use its real size
    return () => { cancelAnimationFrame(raf); targets.forEach((t) => t.removeEventListener('scroll', go)) }
  }, [node])
}

/** Moveable handles for the selected element: drag it anywhere (a flow element becomes free as soon as you move it), resize its width, rotate it, with snapping guides to the page and to the other elements. */
function FreeControls({ p, target }: { p: any; target: HTMLElement }) {
  const selected = useSel((s) => (s.selectedItem as any)?.props?.id === p.id)
  const dispatch = useSel((s) => s.dispatch)
  const getPuck = useGetPuck()
  const mv = useRef<Moveable>(null)
  const multi = useMsel().ids.length > 0
  const ghost = useRef<HTMLElement | null>(null)
  const frozenPos = useRef<CSSProperties | null>(null)
  const prevOpacity = useRef('')
  const madeRoom = useRef(false)
  const delRef = useRef<() => void>(() => {})
  const heldBottom = useRef<number | null>(null)
  const [asking, setAsking] = useState(false)
  useEffect(() => { if (!selected) setAsking(false) }, [selected])
  useEffect(() => () => { ghost.current?.remove(); target.style.display = '' }, [target])
  useScrollTick(selected ? target : null)
  // With Position set to Flow, the outlines of the other elements on the page are shown, so you can see the layout you are working with.
  const flowSel = selected && p.free !== 'yes' && !p.pending
  useEffect(() => {
    if (!flowSel) return
    const body = target.ownerDocument.body
    body.classList.add('mv-outlines')
    return () => body.classList.remove('mv-outlines')
  }, [flowSel, target])
  const [moving, setMoving] = useState(false)
  useEffect(() => {
    if (!selected) return
    const body = target.ownerDocument.body
    body.classList.add('mv-sel')
    return () => body.classList.remove('mv-sel')
  }, [selected, target])
  useEffect(() => { mv.current?.updateRect() }, [p.x, p.y, p.fw, p.rot, p.free, p.z, selected])
  // The Delete / Backspace key removes the selected item (not while typing in a field).
  useEffect(() => {
    if (!selected || multi) return
    const doc = target.ownerDocument
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || /INPUT|TEXTAREA|SELECT/.test(t?.tagName ?? '') || t?.isContentEditable) return
      e.preventDefault()
      delRef.current()
    }
    // The key can arrive in the preview frame or in the editor around it (after you press a toolbar button, focus stays outside), so listen in both.
    const docs = doc === document ? [doc] : [doc, document]
    docs.forEach((d) => d.addEventListener('keydown', key))
    return () => docs.forEach((d) => d.removeEventListener('keydown', key))
  }, [selected, multi, target, p.id, dispatch, getPuck])
  // A free element is drawn outside Puck's own wrappers, so pressing on it selects it here.
  useEffect(() => {
    if (selected || p.free !== 'yes') return
    const choose = () => {
      // The handles appear under the pointer before it is released, so the click would land on the page behind and select it. Swallow that one click.
      const doc = target.ownerDocument
      const eat = (e: Event) => { e.stopPropagation(); e.stopImmediatePropagation(); doc.removeEventListener('click', eat, true) }
      doc.addEventListener('click', eat, true)
      setTimeout(() => doc.removeEventListener('click', eat, true), 1500)
      const data: any = getPuck().appState.data
      const page = data.content.find((pg: any) => pg.props?.content?.some((c: any) => c.props?.id === p.id))
      if (!page) return
      dispatch({ type: 'setUi', ui: { itemSelector: { index: page.props.content.findIndex((c: any) => c.props.id === p.id), zone: `${page.props.id}:content` } } } as any)
    }
    target.addEventListener('pointerdown', choose)
    return () => target.removeEventListener('pointerdown', choose)
  }, [selected, p.free, p.id, target, dispatch, getPuck])
  // A floating item that was just added makes the page tall enough to hold it, without moving anything else.
  useEffect(() => {
    if (!p.grow) return
    const box = target.closest('.sec-inner') as HTMLElement | null
    if (!box) return
    const need = Math.round((p.y ?? 0) + target.offsetHeight + 56)
    const data: any = getPuck().appState.data
    const next = patchElement(data, p.id, { grow: false })
    dispatch({ type: 'setData', data: { ...next, content: next.content.map((pg: any) => (pg.props?.content?.some((c: any) => c.props?.id === p.id) ? { ...pg, props: { ...pg.props, freeH: Math.max(need > box.offsetHeight ? need : 0, pg.props.freeH || 0) } } : pg)) } } as any)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.grow])
  // A new item added to the layout of a page whose items are already free-form makes room at once: the items below it move down and the page grows. ("Float above" gives the room back.)
  useEffect(() => {
    if (!p.pending || p.free === 'yes' || p.pushed !== undefined || madeRoom.current) return
    const confirm = autoConfirm.delete(p.id)
    const box = target.closest('.sec-inner') as HTMLElement | null
    if (!box) return
    const data: any = getPuck().appState.data
    const page = data.content.find((pg: any) => pg.props?.content?.some((c: any) => c.props?.id === p.id))
    const free = (page?.props.content ?? []).filter((c: any) => c.props.free === 'yes' && c.props.id !== p.id)
    if (!page || !free.length) return
    madeRoom.current = true
    const b0 = box.getBoundingClientRect()
    const r = target.getBoundingClientRect()
    const top = Math.round(r.top - b0.top)
    const push = Math.round(r.height + (parseFloat(getComputedStyle(target).marginTop) || 18))
    const els: Record<string, Record<string, unknown>> = { [p.id]: confirm ? { pending: false } : { pushed: push, pushTop: top } }
    free.forEach((c: any) => { if ((c.props.y ?? 0) >= top - 4) els[c.props.id] = { y: (c.props.y ?? 0) + push } })
    const next: any = patchMany(data, page.props.id, els, {})
    dispatch({ type: 'setData', data: { ...next, content: next.content.map((pg: any) => (pg.props?.id === page.props.id ? { ...pg, props: { ...pg.props, freeH: (pg.props.freeH || Math.round(b0.height)) + push } } : pg)) } } as any)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.pending, p.free])
  // A new item dropped on a free-form page: the items below it slide down at once, exactly as the hover showed. "Float above" slides them back.
  useEffect(() => {
    if (!p.pending || p.free !== 'yes' || p.pushed !== undefined || madeRoom.current) return
    const box = target.closest('.sec-inner') as HTMLElement | null
    if (!box) return
    madeRoom.current = true
    const data: any = getPuck().appState.data
    const page = data.content.find((pg: any) => pg.props?.content?.some((c: any) => c.props?.id === p.id))
    const free = (page?.props.content ?? []).filter((c: any) => c.props.free === 'yes' && c.props.id !== p.id)
    if (!page || !free.length) return
    const top = Math.round(p.y ?? 0)
    const push = Math.round(target.getBoundingClientRect().height + 18)
    const els: Record<string, Record<string, unknown>> = { [p.id]: { pushed: push, pushTop: top } }
    free.forEach((c: any) => { if ((c.props.y ?? 0) >= top - 4) els[c.props.id] = { y: (c.props.y ?? 0) + push } })
    const next: any = patchMany(data, page.props.id, els, {})
    dispatch({ type: 'setData', data: { ...next, content: next.content.map((pg: any) => (pg.props?.id === page.props.id ? { ...pg, props: { ...pg.props, freeH: Math.max(pg.props.freeH || 0, Math.round(box.getBoundingClientRect().height) + push) } } : pg)) } } as any)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.pending])
  // (the freeze below runs before the early returns so hooks keep a stable order)
  // Turns every element on this page into a free element at the spot where it is now, so nothing else moves afterwards.
  // `release`: this item leaves the flow, so the others are pinned as they would sit without it (its row closes up), and it keeps the spot where it was dropped.
  const pinPage = (extra?: Record<string, unknown>, release?: boolean) => {
    const undo = release ? Number(p.pushed) || 0 : 0
    const box = target.closest('.sec-inner') as HTMLElement | null
    if (!box) return
    // If "Float above" is being previewed the item is already hidden and its outline marks where it floats, so use that outline's spot (nothing is restored and hidden again, which would flash).
    const ownBox = visBox(target)
    const own = ghost.current ? ghost.current.getBoundingClientRect() : target.getBoundingClientRect()
    const ob = box.getBoundingClientRect()
    if (release) target.style.display = 'none'
    const b = box.getBoundingClientRect()
    const patches: Record<string, Record<string, unknown>> = {}
    box.querySelectorAll<HTMLElement>('.sec-text .el[data-eid]').forEach((e, i) => {
      if (release && e === target) return
      const r = e.getBoundingClientRect()
      const v = visBox(e)
      patches[e.dataset.eid as string] = {
        free: 'yes', x: round1(clamp(((v.left - b.left) / b.width) * 100, 0, 100)), y: Math.max(0, Math.round(r.top - b.top)),
        fw: round1(clamp((v.w / b.width) * 100, 5, 100)), z: i + 1,
      }
    })
    // On a page whose items are already free, the new item would float on top of them at the top of the page; put it under the lowest one instead.
    let lowFree = 0
    box.querySelectorAll<HTMLElement>('.free-layer .el[data-eid]').forEach((e) => { lowFree = Math.max(lowFree, e.getBoundingClientRect().bottom - b.top) })
    if (undo && lowFree) lowFree -= undo
    if (release) {
      if (!ghost.current) target.style.display = ''
      const top = Math.max(0, ...Object.values(patches).map((q) => Number(q.z) || 0))
      patches[p.id] = { pushed: undefined, pushTop: undefined, free: 'yes', x: round1(clamp(((ownBox.left - ob.left) / ob.width) * 100, 0, 100)), y: lowFree ? Math.round(lowFree + 24) : Math.max(0, Math.round(own.top - ob.top)), fw: round1(clamp((ownBox.w / ob.width) * 100, 5, 100)), z: top + 1 }
    }
    if (extra) patches[p.id] = { ...(patches[p.id] ?? {}), ...extra }
    const data: any = getPuck().appState.data
    if (undo) for (const c of data.content.flatMap((pg: any) => pg.props?.content ?? [])) if (c.props.free === 'yes' && c.props.id !== p.id && (c.props.y ?? 0) >= (p.pushTop ?? 0) + undo - 4) patches[c.props.id] = { ...(patches[c.props.id] ?? {}), y: (c.props.y ?? 0) - undo }
    const next = {
      ...data,
      content: data.content.map((pg: any) =>
        pg.props?.content?.some((c: any) => c.props?.id === p.id)
          ? { ...pg, props: { ...pg.props, freeH: release ? Math.max(undo ? (pg.props.freeH || 0) - undo : Math.round(b.height), lowFree ? Math.round(lowFree + 24 + own.height + 56) : 0) : pg.props.freeH || Math.round(b.height), content: pg.props.content.map((c: any) => (patches[c.props?.id] ? { ...c, props: { ...c.props, ...patches[c.props.id] } } : c)) } }
          : pg,
      ),
    }
    dispatch({ type: 'setData', data: next } as any)
  }
  // Like a free-form editor: the first time you select an element on a page, every element on that page is pinned at the spot where it is now. After that nothing else moves when you move, resize or rotate one element.
  const frozen = useRef(false)
  useEffect(() => {
    if (!selected || p.pending || p.free === 'yes' || p.free === 'flow') { return }
    if (frozen.current) return
    frozen.current = true
    const doc = watchPointer(target.ownerDocument)
    // Pinning swaps the elements' DOM nodes. Do it only once the click that selected the element is over, or that click would land on the page and select it instead.
    const pin = () => { setTimeout(doPin, 60) }
    if (doc.__mvDown) doc.addEventListener('pointerup', pin, { once: true, capture: true })
    else doPin()
    function doPin() { pinPage() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])
  if (!selected || multi) return null
  const box = target.closest('.sec-inner') as HTMLElement | null
  const sec = target.closest('.sec') as HTMLElement | null
  if (!box || !sec) return null
  const save = (patch: Record<string, unknown>) => dispatch({ type: 'setData', data: patchElement(getPuck().appState.data, p.id, patch) } as any)

  // Read where the element ended up and store it as a free position (percent of the page), then drop the temporary transform.
  const commit = (grow?: boolean) => {
    const b = box.getBoundingClientRect()
    const r = target.getBoundingClientRect()
    const w = target.offsetWidth
    const h = target.offsetHeight
    const m = new (target.ownerDocument.defaultView as any).DOMMatrix(getComputedStyle(target).transform)
    const rot = Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI)
    const x = clamp(((r.left + r.width / 2 - w / 2 - b.left) / b.width) * 100, -100, 200)
    const y = Math.round(r.top + r.height / 2 - h / 2 - b.top)
    const fh = target.style.height ? Math.max(20, h) : p.fh || 0
    const next = { free: 'yes', x: round1(x), y, fw: round1(clamp((w / b.width) * 100, 5, 200)), rot, fh }
    // Write the final values straight onto the element too. React only updates a style when its value changed, so clearing them here would leave a stale element whenever a value stayed the same.
    target.style.transform = rot ? `rotate(${rot}deg)` : ''
    target.style.width = `${next.fw}%`
    target.style.height = fh ? `${fh}px` : ''
    target.style.left = `${next.x}%`
    target.style.top = `${next.y}px`
    // Making an item bigger so that it reaches below the page makes the page taller to hold it (moving it down does not).
    const need = next.y + (fh || h) + 56
    if (grow && need > box.clientHeight) {
      const data: any = patchElement(getPuck().appState.data, p.id, next)
      dispatch({ type: 'setData', data: { ...data, content: data.content.map((pg: any) => (pg.props?.content?.some((c: any) => c.props?.id === p.id) ? { ...pg, props: { ...pg.props, freeH: Math.max(pg.props.freeH || 0, Math.round(need)) } } : pg)) } } as any)
    } else if (grow && heldBottom.current !== null) {
      // Made smaller: if this item was what held the page open, the page comes back down to fit what is left (never below the lowest other item).
      const data: any = patchElement(getPuck().appState.data, p.id, next)
      let lowest = 0
      box.querySelectorAll<HTMLElement>('.free-layer .el[data-eid]').forEach((e) => { if (e !== target) lowest = Math.max(lowest, e.getBoundingClientRect().bottom - b.top) })
      const held = heldBottom.current
      heldBottom.current = null
      dispatch({ type: 'setData', data: { ...data, content: data.content.map((pg: any) => { if (!pg.props?.content?.some((c: any) => c.props?.id === p.id)) return pg; const fH = pg.props.freeH || 0; return held + 56 >= fH - 4 && fH ? { ...pg, props: { ...pg.props, freeH: Math.max(300, Math.round(Math.max(lowest, next.y + (fh || h)) + 56)) } } : pg }) } } as any)
    } else save(next)
  }
  // While an element is being moved, Puck's hover highlight on the page is switched off so the page doesn't light up.
  const busy = (on: boolean) => { const cl = target.ownerDocument.body.classList; cl.toggle('mv-busy', on); cl.toggle('mv-outlines', on || (selected && p.free !== 'yes')) }
  // Layers: one stack for the whole page (decorations, photo and free items). Each press moves this item one place, or to the front / back.
  const reorder = (mode: 'front' | 'back' | 'up' | 'down') => {
    const page = (getPuck().appState.data as any).content.find((pg: any) => pg.props?.content?.some((c: any) => c.props?.id === p.id))
    if (page) dispatch({ type: 'setData', data: reorderStack(getPuck().appState.data, page.props.id, [`e:${p.id}`], mode) } as any)
  }
  // Does this item take room in the layout? A flow item always does. A free item does when it pushed others down (waiting for an answer, or after "In the layout") or when it is what holds the page open at the bottom.
  const occupiesSpace = () => {
    if (p.free !== 'yes') return true
    if (Number(p.pushed ?? p.room) > 0) return true
    const bx = box.getBoundingClientRect()
    const page = (getPuck().appState.data as any).content.find((pg: any) => pg.props?.content?.some((c: any) => c.props?.id === p.id))
    const freeH = page?.props.freeH
    return !!freeH && target.getBoundingClientRect().bottom - bx.top + 56 >= freeH - 4
  }
  // Deleting asks first when the item takes room: remove the space too, or delete only the element and keep the space it occupied.
  const requestDelete = () => { if (occupiesSpace()) setAsking(true); else removeSelf(false) }
  delRef.current = requestDelete
  const removeSelf = (keepSpace = false) => {
    setAsking(false)
    const data: any = getPuck().appState.data
    if (keepSpace) {
      const h = Math.round(target.getBoundingClientRect().height + (p.free === 'yes' ? 0 : parseFloat(getComputedStyle(target).marginBottom) || 0))
      // a flow item is swapped for an empty Space of the same height, a free one is simply removed (everything stays where it is)
      const spacer = { type: 'Spacer', props: { id: `Spacer-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, ...elDefaults, height: Math.max(4, h), spacing: 'none' } }
      dispatch({ type: 'setData', data: { ...data, content: data.content.map((pg: any) => (pg.props?.content ? { ...pg, props: { ...pg.props, content: pg.props.content.flatMap((c: any) => (c.props?.id !== p.id ? [c] : p.free === 'yes' ? [] : [spacer])) } } : pg)) } } as any)
      dispatch({ type: 'setUi', ui: { itemSelector: null } } as any)
      return
    }
    // The space this item took goes with it: if it had made room (while waiting for an answer, or after "In the layout"), the items it pushed down move back up and the page gets its height back; if it was the item holding the page open at the bottom, the page shrinks to fit what is left.
    const undo = Number(p.pushed ?? p.room) || 0
    const undoTop = p.pushed !== undefined ? p.pushTop ?? 0 : p.roomTop ?? 0
    const bx = box.getBoundingClientRect()
    const mine = target.getBoundingClientRect().bottom - bx.top
    let lowest = 0
    box.querySelectorAll<HTMLElement>('.free-layer .el[data-eid]').forEach((e) => {
      if (e === target) return
      const moved = undo && (parseFloat(e.style.top) || 0) >= undoTop + undo - 4
      lowest = Math.max(lowest, e.getBoundingClientRect().bottom - bx.top - (moved ? undo : 0))
    })
    dispatch({ type: 'setData', data: { ...data, content: data.content.map((pg: any) => {
      if (!pg.props?.content) return pg
      const had = pg.props.content.some((c: any) => c.props?.id === p.id)
      let freeH = pg.props.freeH
      if (had && freeH) {
        if (undo) freeH = Math.max(0, freeH - undo)
        else if (mine + 56 >= freeH - 4) freeH = Math.max(300, Math.round(lowest + 56))
      }
      return { ...pg, props: { ...pg.props, ...(had && freeH !== pg.props.freeH ? { freeH } : {}), content: pg.props.content.filter((c: any) => c.props?.id !== p.id).map((c: any) => (had && undo && c.props.free === 'yes' && (c.props.y ?? 0) >= undoTop + undo - 4 ? { ...c, props: { ...c.props, y: (c.props.y ?? 0) - undo } } : c)) } }
    }) } } as any)
    dispatch({ type: 'setUi', ui: { itemSelector: null } } as any)
  }
  // On a page whose items are already free-form, a new in-flow item sits at the top of the page. Keeping it in the layout makes room for it: everything free below its top moves down by its height and the page grows.
  const keepInLayout = () => {
    if (p.pushed !== undefined) { save({ pending: false, room: p.pushed, roomTop: p.pushTop, pushed: undefined, pushTop: undefined }); return }
    const b0 = box.getBoundingClientRect()
    const r = target.getBoundingClientRect()
    const top = r.top - b0.top
    const gap = parseFloat(getComputedStyle(target).marginTop) || 18
    const push = Math.round(r.height + gap)
    const data: any = getPuck().appState.data
    const page = data.content.find((pg: any) => pg.props?.content?.some((c: any) => c.props?.id === p.id))
    const free = (page?.props.content ?? []).filter((c: any) => c.props.free === 'yes' && c.props.id !== p.id)
    if (!page || !free.length) { save({ pending: false }); return }
    const els: Record<string, Record<string, unknown>> = { [p.id]: { pending: false, room: push, roomTop: Math.round(top) } }
    free.forEach((c: any) => { if ((c.props.y ?? 0) >= top - 4) els[c.props.id] = { y: (c.props.y ?? 0) + push } })
    const next: any = patchMany(data, page.props.id, els, {})
    dispatch({ type: 'setData', data: { ...next, content: next.content.map((pg: any) => (pg.props?.id === page.props.id ? { ...pg, props: { ...pg.props, freeH: (pg.props.freeH || Math.round(b0.height)) + push } } : pg)) } } as any)
  }
  // A new item dropped at a spot on a free-form page: "In the layout" keeps it right there and moves everything below it down by its height (the same movement the hover showed), growing the page.
  const keepFreeInLayout = () => {
    if (p.pushed !== undefined) { save({ pending: false, room: p.pushed, roomTop: p.pushTop, pushed: undefined, pushTop: undefined }); return }
    const b0 = box.getBoundingClientRect()
    const r = target.getBoundingClientRect()
    const top = Math.round(r.top - b0.top)
    const push = Math.round(r.height + 18)
    const data: any = getPuck().appState.data
    const page = data.content.find((pg: any) => pg.props?.content?.some((c: any) => c.props?.id === p.id))
    const free = (page?.props.content ?? []).filter((c: any) => c.props.free === 'yes' && c.props.id !== p.id)
    if (!page) { save({ pending: false }); return }
    const els: Record<string, Record<string, unknown>> = { [p.id]: { pending: false, room: push, roomTop: top } }
    free.forEach((c: any) => { if ((c.props.y ?? 0) >= top - 4) els[c.props.id] = { y: (c.props.y ?? 0) + push } })
    const next: any = patchMany(data, page.props.id, els, {})
    dispatch({ type: 'setData', data: { ...next, content: next.content.map((pg: any) => (pg.props?.id === page.props.id ? { ...pg, props: { ...pg.props, freeH: Math.max(pg.props.freeH || 0, Math.round(b0.height) + push) } } : pg)) } } as any)
  }
  // "Float above" for an item dropped at a spot: it stays there and the items it had slid down go back up.
  const floatFree = () => {
    const undo = Number(p.pushed) || 0
    if (!undo) { save({ pending: false }); return }
    const data: any = getPuck().appState.data
    const page = data.content.find((pg: any) => pg.props?.content?.some((c: any) => c.props?.id === p.id))
    const els: Record<string, Record<string, unknown>> = { [p.id]: { pending: false, pushed: undefined, pushTop: undefined } }
    ;(page?.props.content ?? []).forEach((c: any) => { if (c.props.free === 'yes' && c.props.id !== p.id && (c.props.y ?? 0) >= (p.pushTop ?? 0) + undo - 4) els[c.props.id] = { y: (c.props.y ?? 0) - undo } })
    const next: any = patchMany(data, page.props.id, els, {})
    dispatch({ type: 'setData', data: { ...next, content: next.content.map((pg: any) => (pg.props?.id === page.props.id ? { ...pg, props: { ...pg.props, freeH: Math.max(0, (pg.props.freeH || 0) - undo) } } : pg)) } } as any)
  }
  // Hovering "Float above" shows what it would do: the item's row closes up and a dashed outline stays where it would float.
  const preview = (on: boolean) => {
    box.ownerDocument.body.classList.toggle('mv-previewing', on)
    if (!on) { ghost.current?.remove(); ghost.current = null; target.style.opacity = prevOpacity.current; frozenPos.current = null; return }
    if (ghost.current) return
    frozenPos.current = toolbarPos
    prevOpacity.current = target.style.opacity
    const r = target.getBoundingClientRect()
    const g = box.ownerDocument.createElement('div')
    g.className = 'mv-ghost'
    const b0 = box.getBoundingClientRect()
    Object.assign(g.style, { left: `${r.left - b0.left}px`, top: `${r.top - b0.top}px`, width: `${r.width}px`, height: `${r.height}px` })
    box.appendChild(g)
    ghost.current = g
    // Only a dashed outline and a faded item: the layout is not touched until you click, so nothing moves under the pointer.
    target.style.opacity = '0.35'
  }
  const act = (fn: () => void) => (e: RPointerEvent<HTMLElement>) => { e.stopPropagation(); e.preventDefault(); fn() }
  const others = [...box.querySelectorAll<HTMLElement>('.el')].filter((o) => o !== target)
  // The toolbar sits just under the selected element (above it when there is no room), so it is always next to what you are editing.
  const tr = target.getBoundingClientRect()
  // While "Float above" is being previewed the item is hidden, so the bar keeps the spot it had (moving it would take the pointer off the button and flicker).
  const toolbarPos = frozenPos.current ?? barPlace(sec, { left: tr.left, top: tr.top, bottom: tr.bottom })
  return (
    <>
      {createPortal(
        <div className="mv-layer" onPointerDown={stopAll} onMouseDown={stopAll} onClick={stopAll} onDoubleClick={stopAll}>
          {p.pending && !moving && !asking && (
            <div className="mv-toolbar mv-ask" style={toolbarPos}>
              <span>Place this item:</span>
              <button type="button" title="Keep it in the page layout; the items around it make room (this is what you see now)" onPointerEnter={() => preview(false)} onPointerDown={act(() => { preview(false); if (p.free === 'yes') keepFreeInLayout(); else keepInLayout() })}>In the layout</button>
              <button type="button" title="Float it freely above the page: its row closes up and nothing else moves. Hover to mark where it will float." onPointerEnter={() => { if (p.free !== 'yes') preview(true) }} onPointerLeave={() => preview(false)} onPointerDown={act(() => { if (p.free === 'yes') { floatFree(); return } pinPage({ pending: false }, true); requestAnimationFrame(() => requestAnimationFrame(() => preview(false))) })}>Float above</button>
              <button type="button" className="mv-del" title="Remove this item" onPointerDown={act(() => { preview(false); requestDelete() })}>🗑<span className="lbl"> Delete</span></button>
            </div>
          )}
          <div className="mv-toolbar" style={moving || p.pending ? { display: 'none' } : asking ? { ...toolbarPos, opacity: 0 } : toolbarPos}>
            {p.free === 'yes' && (
              <>
                <button type="button" title="Bring to the very front" onPointerDown={act(() => reorder('front'))}>⇑<span className="lbl"> Front</span></button>
                <button type="button" title="Move one step forward" onPointerDown={act(() => reorder('up'))}>↑<span className="lbl"> Forward</span></button>
                <button type="button" title="Move one step back" onPointerDown={act(() => reorder('down'))}>↓<span className="lbl"> Backward</span></button>
                <button type="button" title="Send behind everything else" onPointerDown={act(() => reorder('back'))}>⇓<span className="lbl"> Back</span></button>
                <button type="button" title="Stretch this item across the whole width of the page" onPointerDown={act(() => save({ x: 0, fw: 100, rot: 0 }))}>↔<span className="lbl"> Full width</span></button>
              </>
            )}
            <button type="button" className="mv-del" title="Delete this item from the page" onPointerDown={act(requestDelete)}>🗑<span className="lbl"> Delete</span></button>
            <label className="mv-opacity" title="Opacity">
              Opacity
              <input type="range" min={5} max={100} step={5} value={p.opacity ?? 100} onPointerDown={(e) => e.stopPropagation()} onChange={(e) => save({ opacity: Number(e.target.value) })} />
              <b>{p.opacity ?? 100}%</b>
            </label>
          </div>
          {asking && !moving && (
            <div className="mv-toolbar mv-ask" style={{ ...toolbarPos, zIndex: 1001 }}>
              <span>Delete this item:</span>
              <button type="button" className="mv-del" title="Delete the element and give back the room it took: the items after it move up and the page gets shorter" onPointerDown={act(() => removeSelf(false))}>Remove the space too</button>
              <button type="button" title={p.free === 'yes' ? 'Delete only the element; everything else stays where it is' : 'Delete only the element; an empty Space of the same height stays in its place'} onPointerDown={act(() => removeSelf(true))}>Keep the space</button>
              <button type="button" onPointerDown={act(() => setAsking(false))}>Cancel</button>
            </div>
          )}
      <Moveable
        ref={mv}
        target={target}
        container={sec}
        draggable
        dragArea
        resizable
        rotatable
        snappable
        keepRatio={false}
        renderDirections={['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se']}
        throttleDrag={0}
        throttleResize={0}
        throttleRotate={0}
        snapThreshold={6}
        isDisplaySnapDigit
        snapContainer={box}
        elementGuidelines={others}
        verticalGuidelines={[0, box.clientWidth / 2, box.clientWidth]}
        horizontalGuidelines={[0, box.clientHeight / 2, box.clientHeight]}
        bounds={{ left: -(target.offsetWidth - 40), top: -(target.offsetHeight - 40), right: box.clientWidth + target.offsetWidth - 40, bottom: box.clientHeight + Math.max(target.offsetHeight, 1200) }}
        onDragStart={() => { busy(true); setMoving(true) }}
        onResizeStart={() => { heldBottom.current = target.getBoundingClientRect().bottom - box.getBoundingClientRect().top; busy(true); setMoving(true) }}
        onRotateStart={() => { busy(true); setMoving(true) }}
        onDrag={(e) => { e.target.style.transform = e.transform }}
        onDragEnd={(e) => { busy(false); setMoving(false); if (e.isDrag) commit() }}
        onResize={(e) => { e.target.style.width = `${e.width}px`; if (e.direction[1] !== 0) e.target.style.height = `${e.height}px`; e.target.style.transform = p.rot || e.direction[1] !== 0 ? e.drag.transform : `translate(${e.drag.beforeTranslate[0]}px, 0px)` }}
        onResizeEnd={(e) => { busy(false); setMoving(false); if (e.isDrag) commit(true) }}
        onRotate={(e) => { e.target.style.transform = e.drag.transform }}
        onRotateEnd={(e) => { busy(false); setMoving(false); if (e.isDrag) commit() }}
      />
        </div>,
        sec,
      )}
    </>
  )
}

function HeadingView({ p: raw }: { p: any }) {
  const p = useBound(raw)
  return (
    <El p={p} type="heading">
      <p className="eyebrow">{p.typed === 'yes' ? <Typed text={p.eyebrow ?? ''} editing={!!p.puck?.isEditing} /> : p.eyebrow}</p>
      <h2 className={`title sz-${p.size}`}>{p.typed === 'yes' ? <Typed text={p.title ?? ''} speed={70} editing={!!p.puck?.isEditing} /> : p.title}</h2>
    </El>
  )
}

function TextView({ p: raw }: { p: any }) {
  const p = useBound(raw)
  return <El p={p} type="text"><p className="welcome free">{p.text}</p></El>
}

/** Page-wide compositions of the journal template: they always span the page (a free position or a narrow width would squeeze them into a thin column). */
import { applyMoves } from './pieces'
const SPAN_FULL = new Set(['hero', 'savedate', 'story', 'couple', 'roster', 'facts', 'credits', 'gallery', 'hashtag', 'picture'])
function El({ p: p0, type, secAlign, children }: { p: any; type: string; secAlign?: string; children: ReactNode }) {
  const p = SPAN_FULL.has(type) && (p0.free === 'yes' || (p0.width && p0.width !== 'full')) ? { ...p0, free: 'no', width: 'full' } : p0
  const editing = !!p.puck?.isEditing
  const anim: string = p.anim && p.anim !== 'none' ? p.anim : ''
  const ref = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [layer, setLayer] = useState<HTMLElement | null>(null)
  const [seen, setSeen] = useState(!anim || editing)
  // A free element is drawn in the page's own free layer, so its position means the same thing in the editor and on the live page.
  useEffect(() => {
    setLayer(p.free === 'yes' ? ((marker.current?.closest('.sec-inner')?.querySelector(':scope > .free-layer') as HTMLElement | null) ?? null) : null)
  }, [p.free])
  useEffect(() => setNode(ref.current), [layer, p.free])
  // Graphic items (monogram, dress code, RSVP button, countdown) are drawn in proportion to their box, so resizing the box resizes them.
  useEffect(() => {
    const el = ref.current
    const View = el?.ownerDocument.defaultView as (Window & typeof globalThis) | null | undefined
    if (!el || !View || p.free !== 'yes' || !('ResizeObserver' in View)) return
    const ro = new View.ResizeObserver(() => el.style.setProperty('--bw', `${el.offsetWidth}px`))
    ro.observe(el)
    return () => ro.disconnect()
  }, [p.free, layer])
  // In the editor an element is always visible and its animation replays when you change it. On the live page it plays when scrolled into view.
  useEffect(() => {
    if (!anim || editing) { setSeen(true); return }
    const el = ref.current
    const View = el?.ownerDocument.defaultView as (Window & typeof globalThis) | null | undefined
    if (!el || !View || !('IntersectionObserver' in View)) { setSeen(true); return }
    setSeen(false)
    const io = new View.IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect() } }, { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [anim, editing])

  // pieces of a template block that were moved or resized (see pieces.ts)
  useEffect(() => { if (ref.current) applyMoves(ref.current, p) })
  const align = p.align ?? secAlign ?? 'left'
  const free = p.free === 'yes'
  const st: CSSProperties = { textAlign: align, marginTop: GAP[p.spacing ?? 'comfortable'], marginBottom: GAP[p.spacing ?? 'comfortable'] }
  if (free) {
    Object.assign(st, {
      left: `${p.x ?? 8}%`, top: `calc(${p.y ?? 40} * var(--u, 1px))`, margin: 0, zIndex: p.z ?? 1,
      width: p.fw ? `${p.fw}%` : p.width && p.width !== 'full' ? WIDTH[p.width] : 'min(55%, 420px)',
    })
    if (p.fh) st.height = `calc(${p.fh} * var(--u, 1px))`
    // reading order for narrow screens: top to bottom, then left to right, as on the wide page
    ;(st as any)['--ord'] = Math.round((p.y ?? 40) * 1000 + (p.x ?? 8) * 10)
  } else if (p.width && p.width !== 'full') {
    st.width = WIDTH[p.width]
    st.marginLeft = align === 'left' ? 0 : 'auto'
    st.marginRight = align === 'right' ? 0 : 'auto'
  }
  if (p.rot) st.transform = `rotate(${p.rot}deg)`
  if (typeof p.inkColor === 'string' && /^#[0-9a-f]{3,8}$/i.test(p.inkColor.trim())) Object.assign(st, { color: p.inkColor.trim(), '--ink': p.inkColor.trim(), '--muted': p.inkColor.trim(), '--accent': p.inkColor.trim() })
  if (p.fontMode === 'script') Object.assign(st, { fontFamily: 'var(--script, var(--serif))', '--serif': 'var(--script, var(--serif))' })
  if (p.opacity !== undefined && p.opacity < 100) st.opacity = Math.max(0.05, p.opacity / 100)
  const off = p.show === 'no'
  // A page with its own wide desktop layout: `d` holds what differs on desktop (the editor swaps it in while the desktop version is shown, see device.ts)
  const dd = !editing && p.d && typeof p.d === 'object' ? p.d : null
  const deskOff = dd && dd.show !== undefined ? dd.show === 'no' : off
  if (!editing && off && deskOff) return null
  // the template hid its own pieces of the old cover (starterPrev marks them): they are not shown while editing either. Pieces the couple hid themselves still show, faded, so they can be brought back.
  if (editing && off && p.starterPrev) return null
  const dAttrs: Record<string, string | undefined> = {}
  if (dd && free) {
    const g = (k: string) => (dd[k] !== undefined ? dd[k] : p[k])
    Object.assign(st, {
      '--dx': `${g('x') ?? 8}%`, '--dy': `calc(${g('y') ?? 40} * var(--u, 1px))`, '--dz': g('z') ?? 1, '--dr': `rotate(${g('rot') || 0}deg)`,
      '--dw': g('fw') ? `${g('fw')}%` : st.width ?? 'auto', '--dh': g('fh') ? `calc(${g('fh')} * var(--u, 1px))` : 'auto',
    })
    dAttrs['data-d'] = '1'
  }
  if (!editing && off) dAttrs['data-hm'] = '1'
  if (!editing && deskOff) dAttrs['data-hd'] = '1'
  const cls = `el el-${type} ${free ? 'is-free' : ''} ${off && editing ? 'is-off' : ''}`
  // The animation runs on an inner wrapper so it never fights with the element's own position and rotation.
  const inner = `el-in ${anim ? `anim anim-${anim} ${seen ? 'in' : ''}` : ''}`
  const body = (
    <div ref={ref} className={cls} data-eid={p.id} data-fullw={free && !dd && (p.x ?? 0) <= 0.5 && (p.fw ?? 0) >= 99.5 ? 'yes' : undefined} data-group={p.group || undefined} data-align={align} style={st} {...dAttrs} {...(free && editing ? { onPointerDown: stopAll, onMouseDown: stopAll, onClick: stopAll } : {})}>
      {off && editing && <span className="off-badge">Hidden</span>}
      <div key={`${anim}-${p.animDelay}-${p.animDur}`} className={inner} style={{ ...(anim && p.animDelay ? { animationDelay: `${p.animDelay}s` } : {}), ...(anim && p.animDur ? { animationDuration: `${p.animDur}s` } : {}), ...(p.textSize && p.textSize !== 100 ? { zoom: p.textSize / 100 } : {}) }}>{children}</div>
      {editing && node && p.id && <FreeControls p={p} target={node} />}
    </div>
  )
  if (!free) return body
  return <><span ref={marker} hidden className="free-marker" />{layer && createPortal(body, layer)}</>
}

/* ---- smaller pieces: a block can be broken apart so every line is its own element ---- */
const uid = (type: string) => `${type}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const piece = (type: string, props: Record<string, unknown>) => ({ type, props: { id: uid(type), ...elDefaults, ...props } })

/** The separate pieces a block can be broken into, or null when it is already a single piece. */
function piecesOf(c: any): any[] | null {
  const p = c.props
  const base = (i: number) => ({ align: p.align, show: p.show, spacing: 'compact', ...(p.free === 'yes' ? { free: 'yes', x: p.x, y: (p.y ?? 40) + i * 30, z: p.z, fw: p.fw, rot: p.rot } : {}) })
  const dr = p.start ? `${fmtDate(p.start)} – ${fmtDate(p.end || p.start)}` : ''
  if (c.type === 'Heading') return [piece('Eyebrow', { text: p.eyebrow, ...base(0) }), piece('Title', { text: p.title, size: p.size, ...base(1) })]
  if (c.type === 'Details')
    return [
      piece('InfoLine', { label: 'Date', value: fmtDate(p.date), ...base(0) }),
      piece('InfoLine', { label: 'Time', value: p.time, ...base(1) }),
      piece('InfoLine', { label: 'Venue', value: p.venue, ...base(2) }),
      ...(p.dress ? [piece('InfoLine', { label: 'Dress code', value: p.dress, ...base(3) })] : []),
    ]
  if (c.type === 'Dates') return [piece('InfoLine', { label: 'Dates', value: dr, ...base(0) }), piece('InfoLine', { label: 'Location', value: p.venue, ...base(1) })]
  return null
}

/** Button in a block's settings that replaces the block with its separate pieces. */
function BreakApart() {
  const { selectedItem, appState, dispatch } = usePuck()
  const item: any = selectedItem
  const parts = item ? piecesOf(item) : null
  if (!parts) return null
  const go = () => {
    const data: any = appState.data
    const id = item.props.id
    const next = { ...data, content: data.content.map((pg: any) => (pg.props?.content ? { ...pg, props: { ...pg.props, content: pg.props.content.flatMap((c: any) => (c.props?.id === id ? parts : [c])) } } : pg)) }
    dispatch({ type: 'setData', data: next } as any)
    dispatch({ type: 'setUi', ui: { itemSelector: null } } as any)
  }
  return (
    <div>
      <button type="button" className="btn ghost" style={{ width: '100%' }} onClick={go}>Break into {parts.length} separate pieces</button>
      <p className="hint" style={{ margin: '8px 0 0' }}>Each piece becomes its own element that you can move, resize, animate or hide on its own.</p>
    </div>
  )
}
/** Shown under the RSVP button's fields: what the button does, and a shortcut to Build step 4. */
function RsvpNote() {
  const env = useRsvpEnv()
  return <div className="rsvp-note">One RSVP covers every function a guest is invited to.{env?.rsvp.replyBy ? ` Replies close on ${fmtLong(env.rsvp.replyBy)}.` : ''}</div>
}
const rsvpNoteField = { type: 'custom' as const, label: 'How it works', render: () => <RsvpNote /> }
const rsvpSettingsField = { type: 'custom' as const, label: 'Settings', render: () => <button type="button" className="btn" onClick={() => window.dispatchEvent(new CustomEvent('wb-open-build', { detail: { step: 4, tab: 'rsvp' } }))}>Guests and RSVP settings</button> }
const splitField = { type: 'custom' as const, label: 'Pieces', render: () => <BreakApart /> }

/* ---------- Selecting several things at once (shift-click), grouping, and editing the template's decoration ---------- */

/** What is selected on a page besides a single Puck item: ids look like "e:<element id>" or "d:<decoration id>". */
let msel: { page: string; ids: string[] } = { page: '', ids: [] }
const mselSubs = new Set<() => void>()
const getMsel = () => msel
export const setMsel = (page: string, ids: string[]) => { msel = { page, ids }; mselSubs.forEach((f) => f()) }
const subMsel = (f: () => void) => { mselSubs.add(f); return () => { mselSubs.delete(f) } }
const useMsel = () => useSyncExternalStore(subMsel, getMsel, getMsel)

/** Apply edits to elements (by id) and decorations (by id, null = remove the override) of one page in one go. */
function patchMany(data: any, pageId: string, els: Record<string, Record<string, unknown>>, decos: Record<string, DecoOverride | null>) {
  return {
    ...data,
    content: data.content.map((pg: any) => {
      if (pg.props?.id !== pageId) return pg
      const deco = { ...(pg.props.deco ?? {}) }
      for (const [k, v] of Object.entries(decos)) { if (v === null) delete deco[k]; else deco[k] = { ...(deco[k] ?? {}), ...v } }
      return { ...pg, props: { ...pg.props, deco, content: pg.props.content.map((c: any) => (els[c.props?.id] ? { ...c, props: { ...c.props, ...els[c.props.id] } } : c)) } }
    }),
  }
}
const nodeOf = (sec: HTMLElement, id: string) => sec.querySelector<HTMLElement>(id === 'd:photo' ? '.sec-photo[data-photo]' : id.startsWith('e:') ? `[data-eid="${id.slice(2)}"]` : `.deco-item[data-deco="${id.slice(2)}"]`)
const groupMembers = (page: any, g: string) => [
  ...(page?.props.content ?? []).filter((c: any) => c.props?.group === g && c.props.free === 'yes').map((c: any) => `e:${c.props.id}`),
  ...Object.entries((page?.props.deco ?? {}) as DecoMap).filter(([, o]) => o.group === g).map(([k]) => `d:${k}`),
]

/** One stack for everything on a page: decorations, the photo and the free items. Moves the selected ones (ids "e:..." / "d:...") forward, back, to the front or to the back, and renumbers the whole stack 1, 2, 3... */
function reorderStack(data: any, pageId: string, selected: string[], mode: 'front' | 'back' | 'up' | 'down') {
  const page = data.content.find((pg: any) => pg.props?.id === pageId)
  if (!page) return data
  const deco = (page.props.deco ?? {}) as DecoMap
  const stack: { id: string; z: number; n: number }[] = []
  decoItems(page.props.themeId).forEach((d, n) => { if (!deco[d.id]?.hide) stack.push({ id: `d:${d.id}`, z: deco[d.id]?.z ?? 0, n }) })
  if (page.props.layout !== 'text' && !deco.photo?.hide) stack.push({ id: 'd:photo', z: deco.photo?.z ?? 0, n: 50 })
  page.props.content.forEach((c: any, i: number) => { if (c.props?.free === 'yes') stack.push({ id: `e:${c.props.id}`, z: c.props.z ?? 1, n: 100 + i }) })
  let order = stack.sort((a, b) => a.z - b.z || a.n - b.n).map((o) => o.id)
  const sel = order.filter((id) => selected.includes(id))
  if (!sel.length) return data
  const rest = order.filter((id) => !sel.includes(id))
  const first = order.indexOf(sel[0])
  const last = order.indexOf(sel[sel.length - 1])
  if (mode === 'front') order = [...rest, ...sel]
  else if (mode === 'back') order = [...sel, ...rest]
  else {
    // Step past the nearest item that is not selected, in the direction asked.
    const at = mode === 'up' ? rest.findIndex((id) => order.indexOf(id) > last) : (() => { let k = -1; rest.forEach((id, i) => { if (order.indexOf(id) < first) k = i }); return k })()
    if (at < 0) return data
    const ins = mode === 'up' ? at + 1 : at
    order = [...rest.slice(0, ins), ...sel, ...rest.slice(ins)]
  }
  const els: Record<string, Record<string, unknown>> = {}
  const decos: Record<string, DecoOverride> = {}
  order.forEach((id, i) => { if (id.startsWith('e:')) els[id.slice(2)] = { z: i + 1 }; else decos[id.slice(2)] = { z: i + 1 } })
  return patchMany(data, pageId, els, decos)
}

/** Shift-click to select several items, click a grouped item to select its whole group, click a decoration to edit it. One box with handles moves them together. */
function DecoEditor({ p }: { p: any }) {
  const dispatch = useSel((s) => s.dispatch)
  const getPuck = useGetPuck()
  const ms = useMsel()
  const anchor = useRef<HTMLSpanElement>(null)
  const mv = useRef<Moveable>(null)
  const [sec, setSec] = useState<HTMLElement | null>(null)
  const [moving, setMoving] = useState(false)
  const [, bump] = useState(0)
  useScrollTick(sec)
  useEffect(() => setSec(anchor.current?.closest('.sec') as HTMLElement | null), [])
  const page = () => (getPuck().appState.data as any).content.find((pg: any) => pg.props?.id === p.id)
  const mine = ms.page === p.id ? ms.ids : []

  useEffect(() => {
    if (!sec) return
    const doc = sec.ownerDocument
    const eatClick = () => {
      const eat = (e: Event) => { e.stopPropagation(); e.stopImmediatePropagation(); doc.removeEventListener('click', eat, true) }
      doc.addEventListener('click', eat, true)
      setTimeout(() => doc.removeEventListener('click', eat, true), 1500)
    }
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement
      if (!(sec.closest('[data-puck-component]') ?? sec).contains(t)) return
      if (t.closest('.mv-layer, .mv-toolbar, .moveable-control-box, .moveable-area')) {
        // Pressing the handles or the selected item itself must not end in a click on the page behind (which would select the whole page).
        if (t.closest('.moveable-control-box, .moveable-area')) eatClick()
        return
      }
      const cur = getMsel().page === p.id ? getMsel().ids : []
      const elNode = t.closest<HTMLElement>('.el[data-eid]')
      // website-style templates: a press on one of their pieces is handled by the piece tools (PuckEditor), not by the page-level selection
      if (elNode && !elNode.classList.contains('is-free') && doc.querySelector('.frame[data-flow="yes"]')) return
      if (elNode && elNode.classList.contains('is-free')) {
        const id = `e:${elNode.dataset.eid}`
        if (e.shiftKey) {
          let ids = cur
          if (!ids.length) { const sel = (getPuck().appState.data as any) && (getPuck() as any).selectedItem?.props?.id; if (sel && sel !== elNode.dataset.eid) ids = [`e:${sel}`] }
          setMsel(p.id, ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])
          e.stopPropagation(); e.preventDefault(); eatClick(); return
        }
        const g = elNode.dataset.group
        if (g) { const m = groupMembers(page(), g); if (m.length > 1) { setMsel(p.id, m); return } }
        if (cur.length) setMsel(p.id, [])
        return
      }
      // A press that lands on an element's own spot is for that element, not for the decoration behind it.
      const inside = (r: DOMRect) => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
      const onEl = [...sec.querySelectorAll<HTMLElement>('.el[data-eid]')].some((n) => {
        if ([...n.querySelectorAll<HTMLElement>('img, svg, button, .btn, .photo, canvas')].some((c) => inside(c.getBoundingClientRect()))) return true
        const walk = doc.createTreeWalker(n, NodeFilter.SHOW_TEXT)
        for (let t = walk.nextNode(); t; t = walk.nextNode()) {
          if (!t.textContent?.trim()) continue
          const rg = doc.createRange(); rg.selectNodeContents(t)
          if ([...rg.getClientRects()].some(inside)) return true
        }
        return false
      })
      if (onEl && doc.querySelector('.frame[data-flow="yes"]')) return
      const hit = onEl ? undefined : [...sec.querySelectorAll<HTMLElement>('.deco-item[data-deco], .sec-photo[data-photo]')].reverse().find((n) => { const r = n.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom })
      if (hit) {
        const key = hit.dataset.deco ?? 'photo'
        const id = `d:${key}`
        const g = (page()?.props.deco ?? {})[key]?.group as string | undefined
        const m = g ? groupMembers(page(), g) : []
        setMsel(p.id, e.shiftKey ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : m.length > 1 ? m : [id])
        e.stopPropagation(); e.preventDefault(); eatClick(); return
      }
      // Empty page: dragging draws a selection box around everything it touches; a plain click selects the page as before.
      if (e.button === 0) { marquee(e, e.shiftKey ? cur : []); e.stopPropagation(); e.preventDefault(); return }
      if (cur.length) setMsel(p.id, [])
    }
    // Pinning: every element on the page becomes free at the spot where it is now, so a group of them can be moved together.
    const pinAll = () => {
      const box = sec.querySelector<HTMLElement>('.sec-inner')
      if (!box) return
      const b = box.getBoundingClientRect()
      const patches: Record<string, Record<string, unknown>> = {}
      box.querySelectorAll<HTMLElement>('.sec-text .el[data-eid]').forEach((n, i) => {
        const r = n.getBoundingClientRect()
        const v = visBox(n)
        patches[n.dataset.eid as string] = { free: 'yes', x: round1(clamp(((v.left - b.left) / b.width) * 100, -100, 200)), y: Math.round(r.top - b.top), fw: round1(clamp((v.w / b.width) * 100, 5, 200)), z: i + 1 }
      })
      if (!Object.keys(patches).length) return
      const next = patchMany(getPuck().appState.data, p.id, patches, {})
      dispatch({ type: 'setData', data: { ...next, content: next.content.map((pg: any) => (pg.props?.id === p.id ? { ...pg, props: { ...pg.props, freeH: pg.props.freeH || Math.round(b.height) } } : pg)) } } as any)
    }
    const marquee = (e0: PointerEvent, keep: string[]) => {
      const sr = sec.getBoundingClientRect()
      let box: HTMLDivElement | null = null
      let moved = false
      const rectOf = (e: PointerEvent) => ({ l: Math.min(e0.clientX, e.clientX), r: Math.max(e0.clientX, e.clientX), t: Math.min(e0.clientY, e.clientY), b: Math.max(e0.clientY, e.clientY) })
      const move = (e: PointerEvent) => {
        if (!moved && Math.hypot(e.clientX - e0.clientX, e.clientY - e0.clientY) < 5) return
        if (!box) { box = doc.createElement('div'); box.className = 'mv-marquee'; sec.appendChild(box); moved = true }
        const q = rectOf(e)
        Object.assign(box.style, { left: `${q.l - sr.left}px`, top: `${q.t - sr.top}px`, width: `${q.r - q.l}px`, height: `${q.b - q.t}px` })
      }
      const up = (e: PointerEvent) => {
        doc.removeEventListener('pointermove', move, true)
        doc.removeEventListener('pointerup', up, true)
        box?.remove()
        if (!moved) {
          setMsel(p.id, [])
          const data: any = getPuck().appState.data
          const idx = data.content.findIndex((pg: any) => pg.props?.id === p.id)
          if (idx >= 0) dispatch({ type: 'setUi', ui: { itemSelector: { index: idx, zone: 'root:default-zone' } } } as any)
          return
        }
        eatClick()
        const q = rectOf(e)
        const hits = (n: HTMLElement) => { const r = n.getBoundingClientRect(); return r.right >= q.l && r.left <= q.r && r.bottom >= q.t && r.top <= q.b }
        const ids = [...keep]
        let needPin = false
        sec.querySelectorAll<HTMLElement>('.el[data-eid]').forEach((n) => { if (hits(n)) { if (!n.classList.contains('is-free')) needPin = true; const id = `e:${n.dataset.eid}`; if (!ids.includes(id)) ids.push(id) } })
        sec.querySelectorAll<HTMLElement>('.deco-item[data-deco]').forEach((n) => { if (hits(n)) { const id = `d:${n.dataset.deco}`; if (!ids.includes(id)) ids.push(id) } })
        const ph = sec.querySelector<HTMLElement>('.sec-photo[data-photo]')
        if (ph && hits(ph) && !ids.includes('d:photo')) ids.push('d:photo')
        if (needPin) pinAll()
        setMsel(p.id, ids)
      }
      doc.addEventListener('pointermove', move, true)
      doc.addEventListener('pointerup', up, true)
    }
    // Pressing anywhere outside this page drops the selection.
    const away = (e: PointerEvent) => { if (getMsel().page === p.id && getMsel().ids.length && !(sec.closest('[data-puck-component]') ?? sec).contains(e.target as Node)) setMsel('', []) }
    // Puck's page wrapper sits outside the section, and a press on it would select the page, so listen there.
    doc.addEventListener('pointerdown', down, true)
    doc.addEventListener('pointerdown', away, true)
    return () => { doc.removeEventListener('pointerdown', down, true); doc.removeEventListener('pointerdown', away, true) }
  }, [sec, p.id, getPuck])

  const useBox = mine.length > 0
  useEffect(() => { if (useBox) sec?.ownerDocument.body.classList.add('mv-sel'); return () => sec?.ownerDocument.body.classList.remove('mv-sel') }, [useBox, sec])
  useEffect(() => { mv.current?.updateRect() }, [p.deco, p.content, mine.join('|')])

  // The Delete / Backspace key removes the selection (not while typing in a field). This sits above the early return below so the hooks always run in the same order.
  const removeRef = useRef<() => void>(() => {})
  useEffect(() => {
    if (!sec || !mine.length) return
    const doc = sec.ownerDocument
    const key = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if ((e.key === 'Delete' || e.key === 'Backspace') && !/INPUT|TEXTAREA|SELECT/.test(t?.tagName ?? '') && !t?.isContentEditable) { e.preventDefault(); removeRef.current() } }
    const docs = doc === document ? [doc] : [doc, document]
    docs.forEach((d) => d.addEventListener('keydown', key))
    return () => docs.forEach((d) => d.removeEventListener('keydown', key))
  }, [sec, mine.length])
  const targets = sec ? mine.map((id) => nodeOf(sec, id)).filter((n): n is HTMLElement => !!n) : []
  const out = <span ref={anchor} hidden />
  if (!sec || !targets.length) return out
  const inner = sec.querySelector<HTMLElement>('.sec-inner') as HTMLElement
  const allDecor = mine.every((i) => i.startsWith('d:'))

  const commit = () => {
    const els: Record<string, Record<string, unknown>> = {}
    const decos: Record<string, DecoOverride> = {}
    for (const id of mine) {
      const n = nodeOf(sec, id)
      if (!n) continue
      const isEl = id.startsWith('e:')
      const isPhoto = id === 'd:photo'
      const b = (isEl || isPhoto ? inner : sec).getBoundingClientRect()
      const r = n.getBoundingClientRect()
      const w = n.offsetWidth
      const h = n.offsetHeight
      const m = new (n.ownerDocument.defaultView as any).DOMMatrix(getComputedStyle(n).transform)
      const rot = Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI)
      const x = round1(clamp(((r.left + r.width / 2 - w / 2 - b.left) / b.width) * 100, -100, 200))
      const y = Math.round(r.top + r.height / 2 - h / 2 - b.top)
      const wp = round1(clamp((w / b.width) * 100, 3, 200))
      n.style.transform = rot ? `rotate(${rot}deg)` : ''
      n.style.left = `${x}%`; n.style.top = `${y}px`; n.style.right = 'auto'; n.style.bottom = 'auto'
      n.style.width = `${wp}%`
      if (isPhoto) { n.style.position = 'absolute'; n.style.minHeight = '0'; n.style.height = `${h}px` }
      if (isEl) { els[id.slice(2)] = { free: 'yes', x, y, fw: wp, rot } }
      else { if (n.style.height) n.style.height = `${h}px`; decos[id.slice(2)] = { x, y, w: wp, h: n.style.height ? h : undefined, rot } }
    }
    dispatch({ type: 'setData', data: patchMany(getPuck().appState.data, p.id, els, decos) } as any)
  }
  const apply = (fnEl: (c: any) => Record<string, unknown>, fnDeco: (o: DecoOverride | undefined, id: string) => DecoOverride | null) => {
    const els: Record<string, Record<string, unknown>> = {}
    const decos: Record<string, DecoOverride | null> = {}
    const pg = page()
    for (const id of mine) {
      if (id.startsWith('e:')) { const c = pg.props.content.find((x: any) => x.props.id === id.slice(2)); if (c) els[id.slice(2)] = fnEl(c) }
      else decos[id.slice(2)] = fnDeco((pg.props.deco ?? {})[id.slice(2)], id.slice(2))
    }
    dispatch({ type: 'setData', data: patchMany(getPuck().appState.data, p.id, els, decos) } as any)
  }
  const stripGroup = (o: any) => { const { group, ...rest } = o ?? {}; return rest }
  const grouped = mine.length > 1 && (() => { const pg = page(); const gs = new Set(mine.map((id) => id.startsWith('e:') ? pg.props.content.find((x: any) => x.props.id === id.slice(2))?.props.group : (pg.props.deco ?? {})[id.slice(2)]?.group)); return gs.size === 1 && !gs.has(undefined) })()
  const anyGroup = mine.some((id) => { const pg = page(); return id.startsWith('e:') ? pg.props.content.find((x: any) => x.props.id === id.slice(2))?.props.group : (pg.props.deco ?? {})[id.slice(2)]?.group })
  const doGroup = () => { const g = uid('group'); apply(() => ({ group: g }), (o) => ({ ...(o ?? {}), group: g })) }
  const unGroup = () => apply(() => ({ group: undefined }), (o) => (o ? { ...o, group: undefined } : o ?? {}))
  const reorder = (mode: 'front' | 'back' | 'up' | 'down') => dispatch({ type: 'setData', data: reorderStack(getPuck().appState.data, p.id, mine, mode) } as any)
  const remove = () => {
    const ids = new Set(mine.filter((i) => i.startsWith('e:')).map((i) => i.slice(2)))
    const decos: Record<string, DecoOverride> = {}
    mine.filter((i) => i.startsWith('d:')).forEach((i) => { decos[i.slice(2)] = { hide: true } })
    const patched = patchMany(getPuck().appState.data, p.id, {}, decos) as any
    dispatch({ type: 'setData', data: { ...patched, content: patched.content.map((pg: any) => (pg.props?.id === p.id ? { ...pg, props: { ...pg.props, content: pg.props.content.filter((c: any) => !ids.has(c.props?.id)) } } : pg)) } } as any)
    setMsel(p.id, [])
  }
  removeRef.current = remove
  const opacity = (v: number) => apply(() => ({ opacity: v }), (o) => ({ ...(o ?? {}), opacity: v }))
  const firstOpacity = (() => { const id = mine[0]; const pg = page(); return (id.startsWith('e:') ? pg.props.content.find((x: any) => x.props.id === id.slice(2))?.props.opacity : (pg.props.deco ?? {})[id.slice(2)]?.opacity) ?? 100 })()
  const act = (fn: () => void) => (e: RPointerEvent<HTMLElement>) => { e.stopPropagation(); e.preventDefault(); fn(); bump((n) => n + 1) }

  const sr = sec.getBoundingClientRect()
  const rects = targets.map((n) => n.getBoundingClientRect())
  const bx = { l: Math.min(...rects.map((r) => r.left)), b: Math.max(...rects.map((r) => r.bottom)), t: Math.min(...rects.map((r) => r.top)) }
  const pos = barPlace(sec, { left: bx.l, top: bx.t, bottom: bx.b })
  const busy = (on: boolean) => { sec.ownerDocument.body.classList.toggle('mv-busy', on); setMoving(on) }
  const end = (e: { isDrag: boolean }) => { busy(false); if (e.isDrag) commit() }
  const common = {
    onDragStart: () => busy(true), onDragEnd: end, onRotateStart: () => busy(true), onRotateEnd: end, onResizeStart: () => busy(true), onResizeEnd: end,
    onDragGroupStart: () => busy(true), onDragGroupEnd: end, onRotateGroupStart: () => busy(true), onRotateGroupEnd: end, onResizeGroupStart: () => busy(true), onResizeGroupEnd: end,
  }
  return (
    <>
      {out}
      {createPortal(
        <div className="mv-layer" onPointerDown={stopAll} onMouseDown={stopAll} onClick={stopAll} onDoubleClick={stopAll}>
          <div className="mv-toolbar" style={moving ? { display: 'none' } : pos}>
            <span className="mv-count">{mine.length === 1 ? (mine[0] === 'd:photo' ? 'Photo' : 'Decoration') : `${mine.length} selected`}</span>
            {mine.length > 1 && !grouped && <button type="button" title="Move, rotate and layer these together" onPointerDown={act(doGroup)}>⧉<span className="lbl"> Group</span></button>}
            {anyGroup && <button type="button" title="Split the group so each item moves on its own" onPointerDown={act(unGroup)}>Ungroup</button>}
            <button type="button" title="Bring to the very front" onPointerDown={act(() => reorder('front'))}>⇑<span className="lbl"> Front</span></button>
            <button type="button" title="Move one step forward" onPointerDown={act(() => reorder('up'))}>↑<span className="lbl"> Forward</span></button>
            <button type="button" title="Move one step back" onPointerDown={act(() => reorder('down'))}>↓<span className="lbl"> Backward</span></button>
            <button type="button" title="Send behind everything else" onPointerDown={act(() => reorder('back'))}>⇓<span className="lbl"> Back</span></button>
            <button type="button" className="mv-del" title="Delete the selection from the page (decorations come back with Reset decorations in the page settings)" onPointerDown={act(remove)}>🗑<span className="lbl"> Delete</span></button>
            <label className="mv-opacity" title="Opacity">
              Opacity
              <input type="range" min={5} max={100} step={5} value={firstOpacity} onPointerDown={(e) => e.stopPropagation()} onChange={(e) => opacity(Number(e.target.value))} />
              <b>{firstOpacity}%</b>
            </label>
          </div>
          <Moveable
            ref={mv}
            target={targets.length === 1 ? targets[0] : targets}
            container={sec}
            draggable
            dragArea
            rotatable
            resizable={allDecor}
            snappable
            keepRatio={false}
            renderDirections={allDecor ? ['nw', 'ne', 'sw', 'se', 'n', 's', 'w', 'e'] : []}
            throttleDrag={0}
            throttleResize={0}
            throttleRotate={0}
            snapThreshold={6}
            snapContainer={sec}
            horizontalGuidelines={[0, sr.height / 2, sr.height]}
            verticalGuidelines={[0, sr.width / 2, sr.width]}
            onDrag={(e) => { e.target.style.transform = e.transform }}
            onDragGroup={({ events }) => events.forEach((ev) => { ev.target.style.transform = ev.transform })}
            onRotate={(e) => { e.target.style.transform = e.drag.transform }}
            onRotateGroup={({ events }) => events.forEach((ev) => { ev.target.style.transform = ev.drag.transform })}
            onResize={(e) => { e.target.style.width = `${e.width}px`; e.target.style.height = `${e.height}px`; e.target.style.transform = e.drag.transform }}
            onResizeGroup={({ events }) => events.forEach((ev) => { ev.target.style.width = `${ev.width}px`; ev.target.style.height = `${ev.height}px`; ev.target.style.transform = ev.drag.transform })}
            {...common}
          />
        </div>,
        sec,
      )}
    </>
  )
}

/** Turns a pasted video link into something that can be shown: YouTube and Vimeo become an embed, a direct file plays as a video. */
function videoSrc(url?: string): { kind: 'frame' | 'file'; url: string } | null {
  const u = (url ?? '').trim()
  if (!u) return null
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/)
  if (yt) return { kind: 'frame', url: `https://www.youtube.com/embed/${yt[1]}` }
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/)
  if (vm) return { kind: 'frame', url: `https://player.vimeo.com/video/${vm[1]}` }
  if (/^https?:\/\//.test(u) && /\.(mp4|webm|ogg)(\?|$)/i.test(u)) return { kind: 'file', url: u }
  return null
}
/** Photos on this project's moodboards (uploaded or AI-created), so they can be used on the site. */
async function moodboardPhotos(): Promise<{ src: string; caption: string }[]> {
  const out: { src: string; caption: string }[] = []
  const seen = new Set<string>()
  const take = (board: any) => {
    for (const n of board?.nodes ?? []) {
      const src = n?.type === 'polaroid' ? String(n.data?.src ?? '') : ''
      if (src && !src.startsWith('data:image/svg') && !seen.has(src) && !n.data?.loading) { seen.add(src); out.push({ src, caption: String(n.data?.caption ?? '') }) }
    }
  }
  // only this project's boards: the copies saved with the project, and this browser's copies marked as belonging to it
  const token = projectToken()
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) ?? ''
      if (k.startsWith('wb-moodboard-') && !k.endsWith('-at') && !k.endsWith('-p') && localStorage.getItem(k + '-p') === token) { try { take(JSON.parse(localStorage.getItem(k) || 'null')) } catch { /* skip */ } }
    }
  } catch { /* blocked */ }
  try {
    const r = await pullProject(token)
    if (r && r !== 'error') Object.values(r.moodboards ?? {}).forEach((m) => take(m.board))
  } catch { /* offline */ }
  return out
}
export function MoodboardPicker({ onPick }: { onPick: (src: string) => void }) {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<{ src: string; caption: string }[] | null>(null)
  return (
    <>
      <button type="button" className="btn wide" onClick={async () => { const o = !open; setOpen(o); if (o) setList(await moodboardPhotos()) }}>{open ? 'Hide moodboard photos' : 'Pick from your moodboard'}</button>
      {open && (list === null ? <small>Looking…</small> : list.length === 0 ? <small>No photos on your moodboard yet. Add or create some at /moodboard.</small> : (
        <div className="mb-grid">{list.map((m) => <button type="button" key={m.src} title={m.caption} onClick={() => { onPick(m.src); setOpen(false) }}><img src={m.src} alt={m.caption} /></button>)}</div>
      ))}
    </>
  )
}
/** The pictures of the AI assistant for this project: photos uploaded in the chat, pictures it generated and the crops it made from your photos. */
export function AiPicturePicker({ onPick }: { onPick: (src: string) => void }) {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<AiImage[] | null>(null)
  return (
    <>
      <button type="button" className="btn wide" onClick={async () => { const o = !open; setOpen(o); if (o) setList(await listAiImages()) }}>{open ? 'Hide AI pictures' : 'Pick from your AI pictures'}</button>
      {open && (list === null ? <small>Looking…</small> : list.length === 0 ? <small>No AI pictures yet. In the ✦ assistant, use + to upload a photo or generate one.</small> : (
        <div className="mb-grid">{list.map((m) => <button type="button" key={m.id} title={m.prompt || (m.source === 'upload' ? 'Your photo' : 'From your photos')} onClick={() => { onPick(m.url); setOpen(false) }}><img src={m.url} alt={m.prompt ?? ''} /></button>)}</div>
      ))}
    </>
  )
}
/** Picture field: choose a file (it is shrunk and kept inside the site), pick one from the moodboard, or paste an address. */
const imageField = {
  type: 'custom' as const,
  label: 'Picture',
  render: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <div className="img-field">
      {value && <img src={value} alt="" />}
      <label className="btn wide">{value ? 'Change picture' : 'Choose a picture'}<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) onChange(await readImage(f)) }} /></label>
      <MoodboardPicker onPick={onChange} />
      <AiPicturePicker onPick={onChange} />
      <input type="text" placeholder="…or paste an image address" value={value?.startsWith('data:') ? '' : value ?? ''} onChange={(e) => onChange(e.target.value)} />
      {value && <button type="button" className="btn wide" onClick={() => onChange('')}>Remove picture</button>}
    </div>
  ),
}

function SectionShell({ p, children }: { p: any; children: ReactNode }) {
  const theme = themeOf(p.themeId)
  const off = p.show === 'no'
  if ((off || p.pageMode === 'sheet') && !p.puck?.isEditing) return null
  const hasPhoto = p.layout !== 'text' && p.pageMode !== 'sheet' && !(theme.starter?.flow && p.id === 'cover')
  const po: DecoOverride | undefined = p.deco?.photo
  const photoMoved = !!po && po.x !== undefined && po.y !== undefined
  const photoStyle: CSSProperties | undefined = po
    ? { ...(photoMoved ? { position: 'absolute', left: `${po.x}%`, top: `${po.y}px`, width: po.w ? `${po.w}%` : undefined, height: po.h ? `${po.h}px` : undefined, minHeight: 0, zIndex: po.z ?? 0 } : {}), ...(po.rot ? { transform: `rotate(${po.rot}deg)` } : {}), ...(po.opacity !== undefined ? { opacity: po.opacity / 100 } : {}), ...(!photoMoved && po.z !== undefined ? { zIndex: po.z } : {}) }
    : undefined
  // The page margins: empty means "use the spacing setting"; any number (even 0) overrides it.
  const num = (v: unknown) => (typeof v === 'number' && !Number.isNaN(v) ? v : undefined)
  const innerStyle: CSSProperties = {}
  if (p.freeH) innerStyle.minHeight = p.collage === 'yes' ? `calc(${p.freeH} * var(--u, 1px))` : p.freeH
  const wide = p.wide === 'yes' && p.collage === 'yes'
  if (wide && !p.puck?.isEditing && p.freeHd) (innerStyle as any)['--fhd'] = p.freeHd
  if (num(p.padTop) !== undefined) innerStyle.paddingTop = p.padTop
  if (num(p.padBottom) !== undefined) innerStyle.paddingBottom = p.padBottom
  if (num(p.padSide) !== undefined) { innerStyle.paddingLeft = p.padSide; innerStyle.paddingRight = p.padSide }
  if (num(p.gap) !== undefined) innerStyle.gap = p.gap
  const style: CSSProperties = { ...(theme.vars as CSSProperties) }
  const base = bgBase(p)
  let bgInk = '#ffffff'
  if (base) {
    bgInk = contrast(base)
    Object.assign(style, { '--bg': base, '--bg2': p.bgMode === 'gradient' ? gradOf(p).b : base, '--ink': bgInk, '--muted': bgInk, '--accent-ink': base })
  }
  return (
    <section id={`pg-${p.id}`} className={`sec ${off ? 'is-off' : ''}`} data-theme={p.themeId} data-flow={theme.starter?.flow ? 'yes' : undefined} data-collage={p.collage === 'yes' ? 'yes' : undefined} data-wide={wide ? 'yes' : undefined} data-layout={hasPhoto ? p.layout : 'text'} data-align={p.align} data-spacing={p.spacing} data-bg={p.bgMode === 'theme' || !p.bgMode ? p.bg : 'theme'} data-photo-shape={theme.style?.photoShape} data-frame={theme.style?.frame} data-divider={theme.style?.divider} data-button={theme.style?.button} data-title={theme.style?.title} data-pattern={theme.style?.pattern} style={style}>
      <BgLayer p={p} ink={bgInk} />
      {off && <span className="off-badge">Hidden from your website</span>}
      <ThemeDeco themeId={p.themeId} bgMode={p.bgMode} deco={p.deco} editing={!!p.puck?.isEditing} />
      {p.puck?.isEditing && <DecoEditor p={p} />}
      <div className="sec-inner" style={innerStyle}>
        {hasPhoto && !p.deco?.photo?.hide && (
          <>
            {photoMoved && <div key="ph" className="sec-photo el-photo-ph" aria-hidden style={{ visibility: 'hidden' }} />}
            <div key="ph1" className="sec-photo el el-photo" data-photo="1" style={photoStyle}><PhotoArt src={p.photo} /></div>
          </>
        )}
        <div className="sec-text">{p.pageMode === 'sheet' && p.puck?.isEditing && <SheetPreview id={p.id} />}{children}</div>
        <div className="free-layer" />
      </div>
    </section>
  )
}

const decoField = { type: 'custom' as const, label: 'Decorations', render: ({ onChange, value }: any) => <button type="button" className="btn light" disabled={!value || !Object.keys(value).length} onClick={() => onChange({})}>Reset decorations</button> }

const sectionFields = {
  deco: decoField,
  collage: { type: 'radio' as const, label: 'Page shape', options: [{ label: 'Full width', value: 'no' }, { label: 'Narrow card (scrapbook)', value: 'yes' }] },
  wide: { type: 'custom' as const, label: 'Desktop layout', render: () => <DesktopLayoutField /> },
  themeId: { type: 'select' as const, label: 'Theme', options: ALL_THEMES.filter((t) => !t.hidden).map((t) => ({ label: t.name, value: t.id })) },
  layout: { type: 'radio' as const, options: opts(['right', 'left', 'top', 'text']) },
  align: { type: 'radio' as const, options: opts(['left', 'center']) },
  spacing: { type: 'radio' as const, options: opts(['compact', 'comfortable', 'airy']) },
  bgMode: { type: 'radio' as const, label: 'Background', options: opts(['theme', 'colour', 'gradient', 'pattern', 'image', 'video']) },
  bg: { type: 'radio' as const, label: 'Theme style (when Background is Theme)', options: [{ label: 'Default', value: 'theme' }, ...opts(['pattern', 'plain', 'accent'])] },
  bgColour: {
    type: 'custom' as const, label: 'Colour (Colour, Pattern, or first colour of a Custom gradient)',
    render: ({ value, onChange }: any) => <input type="color" value={value || '#1d3b57'} onChange={(e) => onChange(e.target.value)} style={{ width: '100%', height: 36, background: 'none', border: 0 }} />,
  },
  ...bgFields(imageField, PHOTO_ART.map((p) => ({ label: p.label, value: p.id }))),
  photo: { type: 'select' as const, options: PHOTO_ART.map((p) => ({ label: p.label, value: p.id })) },
  reuse: { type: 'custom' as const, label: 'Reuse this style', render: () => <ReuseStyle /> },
  show: { type: 'radio' as const, label: 'Visibility', options: [{ label: 'Show this page', value: 'yes' }, { label: 'Hide this page', value: 'no' }] },
  pageMode: { type: 'radio' as const, label: 'How this event appears', options: [{ label: 'Its own page', value: 'page' }, { label: 'Only in the Details list', value: 'sheet' }] },
  inMenu: { type: 'radio' as const, label: 'Show in menu', options: [{ label: 'Yes', value: 'yes' }, { label: 'No', value: 'no' }] },
  invite: { type: 'select' as const, label: 'Invited by default', options: [{ label: 'Everyone', value: 'everyone' }, { label: 'Family only', value: 'family' }, { label: 'Friends only', value: 'friends' }, { label: 'Wedding party', value: 'party' }] },
  padTop: { type: 'number' as const, label: 'Margin: top (px, empty = automatic)', min: 0, max: 400, step: 4 },
  padBottom: { type: 'number' as const, label: 'Margin: bottom (px, empty = automatic)', min: 0, max: 400, step: 4 },
  padSide: { type: 'number' as const, label: 'Margin: left and right (px, empty = automatic)', min: 0, max: 400, step: 4 },
  gap: { type: 'number' as const, label: 'Space between photo and text (px, empty = automatic)', min: 0, max: 300, step: 4 },
  freeH: { type: 'number' as const, label: 'Page height when elements are free (px, 0 = automatic)', min: 0, max: 3000, step: 10 },
  content: { type: 'slot' as const },
}

// themes made by the AI appear in the page's Theme list
themeListeners.add(() => { const o = sectionFields.themeId.options as { label: string; value: string }[]; o.splice(0, o.length, ...ALL_THEMES.filter((t) => !t.hidden).map((t) => ({ label: t.name, value: t.id }))) })

/** Picking a colour or an image is a clear request for that background, so switch the Background mode to match. */
const autoBackground = (data: any, { changed, trigger }: any) => {
  if (trigger !== 'replace') return { props: data.props }
  if (changed?.bgColour && !isPaintedBg(data.props.bgMode)) return { props: { ...data.props, bgMode: 'colour' } }
  if (changed?.bgImage && data.props.bgMode !== 'image') return { props: { ...data.props, bgMode: 'image' } }
  return { props: data.props }
}

/** The countdown follows the dates on its own page (the cover's dates, or the event's date), so changing them changes the count. The fields are only used when the page has no dates. */
function CountdownView({ p: p0 }: { p: any }) {
  const o = useRsvpEnv()?.cd?.[p0.id]
  const p = o ? { ...p0, date: o.date, nights: o.nights ?? p0.nights, functions: o.functions ?? p0.functions } : p0
  const diff = Math.max(0, new Date(p.date + 'T00:00').getTime() - Date.now())
  const Stat = ({ n, l }: { n: number; l: string }) => <div className="stat"><b>{n}</b><span>{l}</span></div>
  return (
    <El p={p} type="countdown">
      {p.variant === 'days' ? (
        <span className="days-box">{Math.ceil(diff / DAY)} days to go</span>
      ) : p.variant === 'trip' ? (
        <div className="stats"><Stat n={Math.ceil(diff / DAY)} l="Days" /><Stat n={p.functions} l="Functions" /><Stat n={p.nights} l="Nights" /></div>
      ) : (
        <div className="stats"><Stat n={Math.floor(diff / DAY)} l="Days" /><Stat n={Math.floor((diff % DAY) / 3_600_000)} l="Hours" /><Stat n={Math.floor((diff % 3_600_000) / 60_000)} l="Mins" /></div>
      )}
    </El>
  )
}

const STYLE_KEYS = ['collage', 'layout', 'align', 'spacing', 'bg', 'bgMode', 'bgColour', 'bgImage', 'bgGradient', 'bgColour2', 'bgAngle', 'bgPattern', 'bgPatternColour', 'bgScale', 'bgUpload', 'bgFixed', 'bgOverlay', 'bgBlur', 'bgVideo'] as const

/** Page settings: give a narrow card page its own wide layout for desktop, edited separately from the mobile one. */
function DesktopLayoutField() {
  const { appState, dispatch } = usePuck()
  const data = appState.data as any
  const sel = (appState.ui as any).itemSelector as { index: number; zone?: string } | null
  const page = sel && (!sel.zone || sel.zone === 'default-zone') ? data.content[sel.index] : null
  if (!page || page.props.collage !== 'yes') return <small>Available on narrow card (scrapbook) pages.</small>
  const desktop = appState.ui.viewports.current.width >= 700
  const wide = page.props.wide === 'yes'
  const apply = (fn: (p: any) => any) => {
    const saved: any = canonOf(data)
    const next = { ...saved, content: saved.content.map((p: any) => (p.props?.id === page.props.id ? fn(p) : p)) }
    dispatch({ type: 'setData', data: desktop ? settleView(next) : next } as any)
  }
  const stripD = (p: any) => ({ ...p, props: { ...p.props, content: (p.props.content ?? []).map((c: any) => { if (!c.props?.d) return c; const { d: _d, ...r } = c.props; return { ...c, props: r } }) } })
  return (
    <div className="dl-field">
      <div className="seg" style={{ width: '100%' }}>
        <button className={!wide ? 'on' : ''} onClick={() => wide && apply((p) => ({ ...p, props: { ...p.props, wide: 'no' } }))}>Same as mobile</button>
        <button className={wide ? 'on' : ''} onClick={() => !wide && apply(makeWide)}>Own wide layout</button>
      </div>
      <p className="hint" style={{ margin: '8px 0 0' }}>
        {wide
          ? `You are editing the ${desktop ? 'DESKTOP' : 'MOBILE'} version. Use the phone and desktop buttons at the top to switch: each one keeps its own positions, sizes, rotation, layers, height and which pieces are shown.`
          : 'Desktop shows the same narrow card as mobile, in the middle of the screen. Choose "Own wide layout" to arrange desktop separately.'}
      </p>
      {wide && <button className="btn wide ghost" style={{ marginTop: 8 }} onClick={() => apply((p) => makeWide(stripD(p)))}>Start the desktop layout again from mobile</button>}
    </div>
  )
}

/** "Reuse this style": copy this page's layout, background and type to other pages, or reset to the theme's style. */
function ReuseStyle() {
  const { appState, dispatch } = usePuck()
  const data = appState.data as any
  const sel = (appState.ui as any).itemSelector as { index: number; zone?: string } | null
  const pages: any[] = data.content
  const from = sel && (!sel.zone || sel.zone === 'default-zone') ? pages[sel.index] : null
  if (!from) return null
  const copy = (to: string) => {
    const style = Object.fromEntries(STYLE_KEYS.map((k) => [k, from.props[k]]))
    const hit = (p: any) => p !== from && p.type === 'Event' && (to === 'all' || p.props.id === to)
    dispatch({ type: 'setData', data: { ...data, content: pages.map((p) => (hit(p) ? { ...p, props: { ...p.props, ...style } } : p)) } } as any)
  }
  const reset = () => {
    const base = from.type === 'Cover' ? { layout: 'text', align: 'left', spacing: 'comfortable' } : { layout: 'right', align: 'left', spacing: 'comfortable' }
    dispatch({ type: 'setData', data: { ...data, content: pages.map((p) => (p === from ? { ...p, props: { ...p.props, ...base, bg: 'theme', bgMode: 'theme' } } : p)) } } as any)
  }
  return (
    <div>
      <p style={{ margin: '0 0 6px', fontSize: 12 }}>Copy layout, background and type to</p>
      <select className="select" value="" onChange={(e) => e.target.value && copy(e.target.value)} style={{ width: '100%' }}>
        <option value="">Choose a function…</option>
        <option value="all">All events</option>
        {pages.filter((p) => p.type === 'Event' && p !== from).map((p) => <option key={p.props.id} value={p.props.id}>{p.props.name || p.props.title}</option>)}
      </select>
      <button className="btn wide ghost" style={{ marginTop: 10 }} onClick={reset}>Reset to the theme’s style</button>
    </div>
  )
}
const sectionDefaults = { pageMode: 'page', collage: 'no', wide: 'no', show: 'yes', inMenu: 'yes', invite: 'everyone', themeId: 'linen', layout: 'right', align: 'left', spacing: 'comfortable', bg: 'theme', bgMode: 'theme', bgColour: '#1d3b57', bgImage: 'sea', bgGradient: 'marigold-sunset', bgColour2: '#0b1a28', bgPattern: 'dots', bgOverlay: 55, bgFixed: 'scroll', bgScale: 1, photo: 'arch', freeH: 0 }

function RsvpBlock({ c }: { c: any }) {
  const env = useRsvpEnv()
  return (
    <>
      <p className="eyebrow">{c.rsvpEyebrow || (env?.rsvp.replyBy ? `Kindly reply by ${fmtLong(env.rsvp.replyBy)}` : 'Kindly reply')}</p>
      <h2 className="title sz-m">{c.rsvpTitle || 'Will you celebrate with us?'}</h2>
      <p className="meta">{c.rsvpMeta || 'One reply covers every celebration you’re invited to.'}</p>
      <RsvpButton label={c.rsvpButton || 'RSVP'} className="pink" />
    </>
  )
}
/** The monogram block shows the couple's initials from the cover while its text is still the default "A · A"; typing your own text overrides it. */
function MonogramView({ p }: { p: any }) {
  const env = useRsvpEnv()
  const auto = /^A\s*[·&]\s*A$/.test(String(p.text ?? '').trim())
  return <El p={p} type="monogram"><span className="monogram">{auto && env ? `${env.mono[0]} · ${env.mono[1]}` : p.text}</span></El>
}
/** The closing lines of the site: the couple's initials, and for a website-style template a line with their names. */
function SiteFoot({ style, flow, c }: { style: CSSProperties; flow: boolean; c: any }) {
  const env = useRsvpEnv()
  const names = env?.title?.trim()
  return (
    <footer className="site-foot" style={style}>
      <span className="mono">{c.footerMain || (flow && names ? `Made with love by ${names}` : env ? `${env.mono[0]} & ${env.mono[1]}` : 'A & A')}</span>
      <p>{c.footerLine || `Made with love · ${ROOT_DOMAIN}`}</p>
    </footer>
  )
}
/** The site header lists the real event pages (so a renamed or added event shows up in the menu). */
function SiteNavLive({ style, rsvpLabel }: { style: CSSProperties; rsvpLabel?: string }) {
  const env = useRsvpEnv()
  const links = env?.nav?.length ? env.nav : SUGGESTED_EVENTS.map((e) => ({ id: e.id, name: e.name }))
  const [open, setOpen] = useState(false)
  const closed = !!env && rsvpClosed(env.rsvp)
  return (
    <>
      <SiteNav style={style} links={links} mono={env?.mono} rsvpLabel={closed ? 'RSVP closed' : rsvpLabel} onRsvp={env && !closed ? () => setOpen(true) : undefined} />
      {open && env && <RsvpForm onClose={() => setOpen(false)} />}
    </>
  )
}
const NAV = SUGGESTED_EVENTS.map((e) => e.name)
const dates = SUGGESTED_EVENTS.map((e) => e.date).sort()

export const config: Config<any> = {
  root: {
    render: ({ children, template, chrome }: any) => {
      const c = chrome ?? {}
      // Nav, RSVP block and footer follow the template applied to the whole site.
      const th = themeOf(template || HOME.themeId)
      const t = th.vars as CSSProperties
      return (
        <div className="frame desktop puck-site" data-theme={th.id} data-flow={th.starter?.flow ? 'yes' : undefined} style={th.starter?.flow ? t : undefined}>
          {/* a scrapbook invitation is one screen of its own: no menu, no extra RSVP block, no footer (its closing words are on the page) */}
          {templateKind(th) !== 'scrapbook' && <SiteNavLive style={t} rsvpLabel={c.navRsvp} />}
          {children}
          {templateKind(th) !== 'scrapbook' && (
            <section className="sec rsvp-block" style={t} data-theme={th.id} data-flow={th.starter?.flow ? 'yes' : undefined}>
              <RsvpBlock c={c} />
            </section>
          )}
          {templateKind(th) !== 'scrapbook' && (
            <SiteFoot style={t} flow={!!th.starter?.flow} c={c} />
          )}
        </div>
      )
    },
  },
  categories: {
    pages: { title: 'Pages', components: ['Cover', 'Event'] },
    elements: { title: 'Page elements', components: ['Heading', 'Welcome', 'Dates', 'Details', 'Rsvp', 'Eyebrow', 'Title', 'InfoLine', 'Spacer', 'Image', 'Video', 'Button', 'Divider', 'Columns'] },
    // These all have a tile in the Add tab, so they are hidden from the block list to avoid showing them twice.
    library: { title: 'Library', visible: false, components: ['Countdown', 'Text', 'Garland', 'Sketch', 'Map', 'Monogram', 'DressCode', 'PapelPicado', 'MarigoldGarland', 'SketchCactus', 'SketchMarigold', 'SketchPaisley', 'SketchMoon', 'SketchMandap', 'SketchChandelier', ...STICKER_IDS.map(stickerComponent), 'Sticker'] },
  },
  components: {
    Cover: {
      label: 'Home · cover',
      fields: sectionFields,
      resolveData: autoBackground,
      defaultProps: { ...sectionDefaults, themeId: HOME.themeId, layout: 'text', spacing: 'comfortable', photo: 'sea' },
      render: ({ content: Content, ...p }: any) => <SectionShell p={p}><Content /></SectionShell>,
    },
    Opening: {
      label: 'Opening page',
      fields: {
        name: { type: 'text', label: 'Page name' },
        sceneKind: { type: 'select', label: 'Full-screen opening scene', options: [{ label: 'None (just the pieces on this page)', value: '' }, ...Object.entries(INTRO_KINDS).filter(([v]) => v !== 'envelope').map(([v, l]) => ({ label: l as string, value: v }))] },
        sceneFrom: { type: 'text', label: 'Scene: small line above' }, sceneNames: { type: 'text', label: 'Scene: names (empty = the names on the cover)' }, sceneMono: { type: 'text', label: 'Scene: letters on the medal or doors (empty = initials)' }, sceneHint: { type: 'text', label: 'Scene: hint under it' },
        sceneColA: { type: 'text', label: 'Scene colour 1 (#hex)' }, sceneColB: { type: 'text', label: 'Scene colour 2 (#hex)' }, sceneColC: { type: 'text', label: 'Scene colour 3 (#hex)' }, sceneBg: { type: 'text', label: 'Scene background (#hex)' }, sceneLine: { type: 'text', label: 'Scene line / gold (#hex)' }, sceneInk: { type: 'text', label: 'Scene text colour (#hex)' },
        sceneArt: { type: 'radio', label: 'Scene drawing (drawing style)', options: [{ label: 'Kolam', value: 'kolam' }, { label: 'Henna', value: 'henna' }] },
        sceneDoors: { type: 'radio', label: 'Scene doors (door style)', options: [{ label: 'Palace', value: 'palace' }, { label: 'Art deco', value: 'deco' }] },
        ...sectionFields,
      },
      resolveData: autoBackground,
      defaultProps: { name: 'Opening', ...sectionDefaults, themeId: HOME.themeId, collage: 'yes', sceneKind: '' },
      render: ({ content: Content, ...p }: any) => <OpeningView p={p} Content={Content} Shell={SectionShell} />,
    },
    Event: {
      label: 'Event page',
      fields: { name: { type: 'text', label: 'Page name' }, ...sectionFields },
      resolveData: autoBackground,
      defaultProps: { name: 'New event', ...sectionDefaults },
      render: ({ content: Content, ...p }: any) => <SectionShell p={p}><Content /></SectionShell>,
    },

    Heading: {
      label: 'Names / heading',
      fields: { eyebrow: { type: 'text', label: 'Small heading' }, title: { type: 'text' }, size: { type: 'radio', options: opts(['s', 'm', 'l']) }, typed: { type: 'radio', label: 'Type it out when it appears', options: [{ label: 'No', value: 'no' }, { label: 'Yes', value: 'yes' }] }, split: splitField, ...elFields },
      defaultProps: { eyebrow: 'Eyebrow', title: 'Title', size: 'm', typed: 'no', ...elDefaults },
      render: (p: any) => <HeadingView p={p} />,
    },
    Eyebrow: {
      label: 'Small heading',
      fields: { text: { type: 'text' }, ...elFields },
      defaultProps: { text: 'Small heading', ...elDefaults },
      render: (p: any) => <El p={p} type="eyebrow"><p className="eyebrow">{p.text}</p></El>,
    },
    Title: {
      label: 'Title',
      fields: { text: { type: 'text' }, size: { type: 'radio', options: opts(['s', 'm', 'l']) }, ...elFields },
      defaultProps: { text: 'Title', size: 'm', ...elDefaults },
      render: (p: any) => <El p={p} type="title"><h2 className={`title sz-${p.size}`}>{p.text}</h2></El>,
    },
    Spacer: {
      label: 'Space',
      fields: { height: { type: 'number', label: 'Space height (px)', min: 4, max: 1200, step: 4 }, ...elFields },
      defaultProps: { height: 80, ...elDefaults, spacing: 'none' },
      // Empty room. In the layout it pushes the next elements down and makes the page taller; free-form it is a box you can resize. It is shown hatched in the editor and invisible on the site.
      render: (p: any) => <El p={p} type="spacer"><div className={`spacer ${p.puck?.isEditing ? 'spacer-edit' : ''}`} style={{ height: p.fh ? '100%' : `calc(${p.height ?? 80} * var(--u, 1px))`, ...(p.d?.height && !p.puck?.isEditing ? { '--dsp': `calc(${p.d.height} * var(--u, 1px))` } : {}) } as CSSProperties} data-dsp={p.d?.height && !p.puck?.isEditing ? '1' : undefined}>{p.puck?.isEditing && <span>Space · {p.fh ? Math.round(p.fh) : p.height ?? 80}px</span>}</div></El>,
    },
    InfoLine: {
      label: 'Info line',
      fields: { label: { type: 'text' }, value: { type: 'text' }, ...elFields },
      defaultProps: { label: 'Date', value: 'Sat 13 Feb', ...elDefaults },
      render: (p: any) => <El p={p} type="infoline"><p className="meta"><span className="info-label">{p.label}</span>{p.value}</p></El>,
    },
    Welcome: {
      fields: { text: { type: 'textarea' }, ...elFields },
      defaultProps: { text: 'Tell your guests what to expect.', ...elDefaults },
      render: (p: any) => <El p={p} type="welcome"><p className="welcome">{p.text}</p></El>,
    },
    Dates: {
      label: 'Cover dates & location',
      fields: { start: { type: 'text', label: 'Start (YYYY-MM-DD)' }, end: { type: 'text', label: 'End (YYYY-MM-DD)' }, venue: { type: 'text', label: 'Location' }, split: splitField, ...elFields },
      defaultProps: { start: dates[0], end: dates[dates.length - 1], venue: HOME.venue, ...elDefaults },
      render: (p: any) => <El p={p} type="details"><p className="meta">{datesLine(p)}</p></El>,
    },
    Details: {
      label: 'Event details',
      fields: { date: { type: 'text', label: 'Date (YYYY-MM-DD)' }, time: { type: 'text' }, venue: { type: 'text' }, description: { type: 'textarea', label: 'Description (optional)' }, location: { type: 'text', label: 'Location, address or map note (optional)' }, dress: { type: 'text', label: 'Dress code (optional)' }, split: splitField, ...elFields },
      defaultProps: { date: '2027-02-13', time: '5:00 pm', venue: 'Venue', description: '', location: '', dress: '', ...elDefaults },
      render: (p: any) => (
        <El p={p} type="details">
          <dl className="details">
            <div><dt>Date</dt><dd>{fmtDate(p.date)}</dd></div>
            <div><dt>Time</dt><dd>{p.time}</dd></div>
            <div><dt>Venue</dt><dd>{p.venue}</dd></div>
            {p.description && <div><dt>About</dt><dd>{p.description}</dd></div>}
            {p.location && <div><dt>Location</dt><dd>{p.location}</dd></div>}
            {p.dress && <div><dt>Dress code</dt><dd>{p.dress}</dd></div>}
          </dl>
        </El>
      ),
    },
    Countdown: {
      fields: {
        date: { type: 'text', label: 'Date (YYYY-MM-DD) · follows the page dates when it has them' },
        variant: { type: 'radio', options: [{ label: 'Days · hrs · mins', value: 'stats' }, { label: 'Days · functions · nights', value: 'trip' }, { label: 'Days box', value: 'days' }] },
        functions: { type: 'number' }, nights: { type: 'number' }, ...elFields,
      },
      defaultProps: { date: '2027-02-12', variant: 'stats', functions: 6, nights: 4, ...elDefaults },
      render: (p: any) => <CountdownView p={p} />,
    },
    Rsvp: {
      label: 'RSVP button',
      fields: { label: { type: 'text', label: 'Button label' }, style: { type: 'radio', label: 'Style', options: [{ label: 'Solid', value: 'solid' }, { label: 'Outline', value: 'outline' }] }, colour: { type: 'text', label: 'Colour (hex, empty = theme colour)' }, note: rsvpNoteField, settings: rsvpSettingsField, ...elFields },
      defaultProps: { label: 'RSVP', style: 'solid', colour: '', ...elDefaults },
      render: (p: any) => <El p={p} type="rsvp"><RsvpButton label={p.label} outline={p.style === 'outline'} colour={p.colour || undefined} editing={!!p.puck?.isEditing} /></El>,
    },
    Text: {
      fields: { text: { type: 'textarea' }, ...elFields },
      defaultProps: { text: 'Add your own words here.', ...elDefaults },
      render: (p: any) => <TextView p={p} />,
    },
    Garland: {
      fields: { variant: { type: 'radio', options: opts(['marigold', 'papel']) }, ...elFields },
      defaultProps: { variant: 'marigold', ...elDefaults },
      render: (p: any) => <El p={p} type="garland"><Garland variant={p.variant} /></El>,
    },
    Sketch: {
      fields: { variant: { type: 'select', options: opts(SKETCH_VARIANTS) }, ...elFields },
      defaultProps: { variant: 'paisley', ...elDefaults },
      render: (p: any) => <El p={p} type="sketch"><Sketch variant={p.variant} /></El>,
    },
    Monogram: {
      fields: { text: { type: 'text' }, ...elFields },
      defaultProps: { text: 'A · A', ...elDefaults },
      render: (p: any) => <MonogramView p={p} />,
    },
    DressCode: {
      label: 'Dress code',
      fields: { text: { type: 'text' }, ...elFields },
      defaultProps: { text: 'Anything goes', ...elDefaults },
      render: (p: any) => <El p={p} type="dresscode"><span className="dress-box">Dress code: {p.text}</span></El>,
    },
    Map: {
      fields: { label: { type: 'text' }, ...elFields },
      defaultProps: { label: 'Venue', ...elDefaults },
      render: (p: any) => <El p={p} type="map"><MapArt label={p.label} /></El>,
    },
    Image: {
      label: 'Image',
      fields: {
        src: imageField,
        alt: { type: 'text', label: 'Description (for screen readers)' },
        fit: { type: 'radio', label: 'Fit', options: [{ label: 'Fill', value: 'cover' }, { label: 'Whole picture', value: 'contain' }] },
        shape: { type: 'radio', label: 'Shape', options: [{ label: 'Square', value: 'square' }, { label: 'Rounded', value: 'rounded' }, { label: 'Arch', value: 'arch' }, { label: 'Circle', value: 'circle' }] },
        height: { type: 'number', label: 'Height (px)', min: 40, max: 1200, step: 10 },
        ...elFields,
      },
      defaultProps: { src: '', alt: '', fit: 'cover', shape: 'rounded', height: 220, ...elDefaults },
      render: (p: any) => (
        <El p={p} type="image">
          <div className={`blk-img shape-${p.shape}`} style={{ height: p.fh ? '100%' : `${p.height ?? 220}px` }}>
            {p.src ? <img src={p.src} alt={p.alt ?? ''} style={{ objectFit: p.fit }} draggable={false} /> : <span>{p.puck?.isEditing ? 'Add an image in the panel on the right' : ''}</span>}
          </div>
        </El>
      ),
    },
    Video: {
      label: 'Video',
      fields: { url: { type: 'text', label: 'Video link (YouTube, Vimeo or a .mp4)' }, height: { type: 'number', label: 'Height (px)', min: 80, max: 1000, step: 10 }, ...elFields },
      defaultProps: { url: '', height: 240, ...elDefaults },
      render: (p: any) => {
        const src = videoSrc(p.url)
        return (
          <El p={p} type="video">
            <div className="blk-video" style={{ height: p.fh ? '100%' : `${p.height ?? 240}px` }}>
              {src?.kind === 'frame' ? <iframe src={src.url} title="Video" allow="fullscreen; picture-in-picture" allowFullScreen /> : src?.kind === 'file' ? <video src={src.url} controls playsInline /> : <span>{p.puck?.isEditing ? 'Paste a video link in the panel on the right' : ''}</span>}
            </div>
          </El>
        )
      },
    },
    Button: {
      label: 'Button',
      fields: {
        label: { type: 'text', label: 'Button text' },
        href: { type: 'text', label: 'Link (https://… or #page)' },
        style: { type: 'radio', label: 'Style', options: [{ label: 'Solid', value: 'solid' }, { label: 'Outline', value: 'outline' }] },
        colour: { type: 'text', label: 'Colour (hex, empty = theme colour)' },
        ...elFields,
      },
      defaultProps: { label: 'Learn more', href: '', style: 'solid', colour: '', ...elDefaults },
      render: (p: any) => (
        <El p={p} type="button">
          <a className={`blk-btn ${p.style}`} href={p.href || undefined} target={/^https?:/.test(p.href ?? '') ? '_blank' : undefined} rel="noreferrer" style={p.colour ? ({ '--bc': p.colour } as CSSProperties) : undefined} onClick={(e) => { if (p.puck?.isEditing || !p.href) e.preventDefault() }}>{p.label}</a>
        </El>
      ),
    },
    Divider: {
      label: 'Divider',
      fields: { style: { type: 'radio', label: 'Style', options: [{ label: 'Line', value: 'line' }, { label: 'Dots', value: 'dots' }, { label: 'Ornament', value: 'ornament' }] }, ...elFields },
      defaultProps: { style: 'line', ...elDefaults },
      render: (p: any) => <El p={p} type="divider"><div className={`blk-div ${p.style}`}>{p.style === 'ornament' ? <span>❖</span> : null}</div></El>,
    },
    Columns: {
      label: 'Columns',
      fields: {
        count: { type: 'radio', label: 'Columns', options: [{ label: '2', value: 2 }, { label: '3', value: 3 }] },
        col1: { type: 'textarea', label: 'Column 1' }, col2: { type: 'textarea', label: 'Column 2' }, col3: { type: 'textarea', label: 'Column 3 (when 3 columns)' },
        ...elFields,
      },
      defaultProps: { count: 2, col1: 'First column. Write something here.', col2: 'Second column. Write something here.', col3: 'Third column.', ...elDefaults },
      render: (p: any) => (
        <El p={p} type="columns">
          <div className="blk-cols" style={{ gridTemplateColumns: `repeat(${Number(p.count) === 3 ? 3 : 2}, minmax(0, 1fr))` }}>
            {[p.col1, p.col2, p.col3].slice(0, Number(p.count) === 3 ? 3 : 2).map((t, i) => <p key={i} className="welcome free">{t}</p>)}
          </div>
        </El>
      ),
    },
  },
}

Object.assign(config.components as Record<string, any>, makeBlocks(El as any, elFields, elDefaults, imageField))
;(config.categories as any).blocks = { title: 'More blocks', components: BLOCK_NAMES }

/** Set by the Add tab when you tap an item and choose where it goes, so the insert that follows needs no further question. */
/** Where the pointer is (in the editor canvas's own coordinates) while something is dragged in, so a drop on a free-form page lands exactly where it was shown. Kept up to date by the top bar. */
export const dragPointer: { x: number; y: number; t: number } = { x: 0, y: 0, t: 0 }
/** Items that have just been switched from floating to "In the layout": once the room is made they need no further question. */
const autoConfirm = new Set<string>()
/** Where a new item dragged over a free-form page would sit: centred on the pointer, at its own size. null when the pointer is not over such a page. */
let lastSpot: { t: number; v: NonNullable<ReturnType<typeof dropSpotNow>> } | null = null
/** The spot the hover outline showed last (kept for a moment, so a drop whose pointer ended over the nav or a gap still lands where the outline was). */
export function dropSpot() {
  return dropSpotNow()
}
/** Called by the hover outline each frame, so the drop uses exactly the spot that was shown. */
export const rememberSpot = (v: ReturnType<typeof dropSpotNow>) => { lastSpot = v ? { t: Date.now(), v } : null }
export const recentSpot = () => (lastSpot && Date.now() - lastSpot.t < 2500 ? lastSpot.v : null)
function dropSpotNow() {
  const doc = (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentDocument
  if (!doc || Date.now() - dragPointer.t > 5000) return null
  const sec = [...doc.querySelectorAll<HTMLElement>('.sec')].find((s) => { const r = s.getBoundingClientRect(); return dragPointer.x >= r.left && dragPointer.x <= r.right && dragPointer.y >= r.top && dragPointer.y <= r.bottom })
  const inner = sec?.querySelector<HTMLElement>('.sec-inner')
  if (!inner || !inner.querySelector('.free-layer .el[data-eid]')) return null
  const cs = doc.documentElement.style
  const box = inner.getBoundingClientRect()
  const h = parseFloat(cs.getPropertyValue('--ph-h')) || 56
  const pw = cs.getPropertyValue('--ph-w')
  const wpx = !pw || pw.endsWith('%') ? box.width : parseFloat(pw) || box.width
  const fw = wpx >= box.width - 1 ? 100 : round1((wpx / box.width) * 100)
  const x = fw === 100 ? 0 : round1(clamp(((dragPointer.x - box.left - wpx / 2) / box.width) * 100, 0, 100 - fw))
  const y = Math.max(0, Math.round(dragPointer.y - box.top - h / 2))
  return { inner, box, x, y, fw, h }
}
export const placement: { next: null | { mode: 'layout' | 'float'; props?: Record<string, unknown> } } = { next: null }
// An item dragged in from the Components list is marked `pending` once (on insert only, never on load), so the editor can ask where to place it.
for (const c of Object.values(config.components as Record<string, any>)) {
  if (c.fields && 'free' in c.fields) c.resolveData = (d: any, { trigger }: any) => {
    if (trigger !== 'insert') return { props: d.props }
    const m = placement.next
    placement.next = null
    if (m) return { props: { ...d.props, ...(m.mode === 'float' ? m.props : {}) } }
    // Dropped on a page whose items are already free-form: the item starts exactly where the pointer was (its centre on the pointer), still waiting for "In the layout / Float above".
    const spot = (lastSpot && Date.now() - lastSpot.t < 1500 ? lastSpot.v : null) ?? dropSpot()
    if (spot) return { props: { ...d.props, free: 'yes', x: spot.x, y: spot.y, fw: spot.fw, pending: true, grow: spot.y + spot.h + 56 > spot.box.height ? true : undefined } }
    return { props: { ...d.props, pending: true } }
  }
}

/** Library presets: the same component with a fixed variant, so each can be dragged from the Add tab. */
const alias = (base: string, label: string, props: Record<string, unknown>) => {
  const b = (config.components as any)[base]
  return { ...b, label, defaultProps: { ...b.defaultProps, ...props } }
}
const C = config.components as any
C.PapelPicado = alias('Garland', 'Papel picado', { variant: 'papel' })
C.MarigoldGarland = alias('Garland', 'Marigold garland', { variant: 'marigold' })
for (const v of SKETCH_VARIANTS) C[`Sketch${v[0].toUpperCase()}${v.slice(1)}`] = alias('Sketch', v, { variant: v })

/** Puck component name for each Add-tab library item. */
export const LIB_COMPONENT: Record<string, string> = {
  papel: 'PapelPicado', 'marigold-garland': 'MarigoldGarland', monogram: 'Monogram', countdown: 'Countdown', map: 'Map', dresscode: 'DressCode', text: 'Text',
  ...Object.fromEntries(SKETCH_VARIANTS.map((v) => [`sketch-${v}`, `Sketch${v[0].toUpperCase()}${v.slice(1)}`])),
}

let n = 0
const el = (type: string, props: Record<string, unknown>) => ({ type, props: { id: `${type}-${++n}`, ...elDefaults, ...props } })

/** Same content and order as the main editor: cover = names, dates, countdown, welcome; events = heading, welcome, details, countdown, RSVP. */
export const initialData = (): Data => ({
  root: { props: {} },
  content: [
    {
      type: 'Cover',
      props: {
        id: 'cover', ...sectionDefaults, themeId: HOME.themeId, layout: 'text', photo: 'sea',
        content: [
          el('Heading', { eyebrow: HOME.eyebrow, title: HOME.title, size: 'l' }),
          el('Dates', {}),
          el('Countdown', { date: dates[0], variant: 'trip', functions: SUGGESTED_EVENTS.length, nights: 4 }),
          el('Welcome', { text: HOME.welcome }),
        ],
      },
    },
    ...SUGGESTED_EVENTS.map((s) => ({
      type: 'Event',
      props: {
        id: s.id, name: s.name, themeId: s.themeId, layout: s.layout === 'behind' ? 'right' : s.layout, align: s.align, spacing: s.spacing, bg: s.bg, photo: s.photo,
        content: [
          el('Heading', { eyebrow: s.eyebrow, title: s.title, size: s.headingSize }),
          el('Welcome', { text: s.welcome }),
          el('Details', { date: s.date, time: s.time, venue: s.venue, dress: s.dress }),
          el('Countdown', { date: s.date, variant: 'stats' }),
          el('Rsvp', { label: `RSVP for ${s.name}` }),
        ],
      },
    })),
  ],
}) as Data

/** A fresh custom event page with the standard elements. */
export const newEvent = (num: number) => ({
  type: 'Event',
  props: {
    id: `custom-${Date.now()}`, name: `New event ${num}`, ...sectionDefaults,
    content: [
      el('Heading', { eyebrow: 'Added event', title: `New event ${num}`, size: 'm' }),
      el('Welcome', { text: 'Tell your guests what to expect.' }),
      el('Details', { date: '2027-02-13', time: '5:00 pm', venue: 'Venue', dress: '' }),
      el('Rsvp', { label: 'RSVP' }),
    ],
  },
})
