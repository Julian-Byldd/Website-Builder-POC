'use client'
import { Drawer, Puck, Render, useGetPuck, usePuck } from '@measured/puck'
import type { Data } from '@measured/puck'
import '@measured/puck/puck.css'
import { useSyncExternalStore, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MoodboardPicker, LIB_COMPONENT, config, initialData, newEvent, placement, dragPointer, dropSpot, recentSpot, rememberSpot, setMsel } from './config'
import { LIBRARY, SKETCHES } from '../data'
import { LIB_VARS, Thumb } from '../components/LeftPanel'
import { PHOTO_ART, THEMES, forgetCustomTheme, themeOf } from '../data'
import { deleteAiTemplate, loadTemplates } from '../templates'
import { useTemplates } from '../useTemplates'
import { readImage } from '../image'
import { PhotoArt } from '../components/PhotoArt'
import { useReorder } from '../hooks'
import { KindGroups, TemplateCard } from '../components/TemplateParts'
import { SettingsPanel } from '../components/SettingsParts'
import { BuildMode } from '../components/BuildMode'
import { RightPanel } from '../components/RightPanel'
import { createApi } from '../api'
import { PreviewCtx } from '../previewContext'
import type { SitePreview } from '../previewContext'
import { fromState, toState } from './adapter'
import { pullBack, pullEvents, syncBound } from './formSync'
import { keyOf, locate, movesKey } from './pieces'
import { canonOf, inDesktopView, needsView, settleView, toDesktopView } from './device'
import { setRsvpEnv } from './rsvpEnv'
import { AiChat } from './AiChat'
import { BLOCK_LABEL, BLOCK_NAMES, BLOCK_TYPE } from './blocks'
import { SCRAP_LABEL, STICKER_CATS, STICKER_IDS, StickerArt, stickerCat, stickerComponent, stickerLabel, stickerWidth } from './scrapbook'
import { INTRO_KINDS } from './art'
import { PublishDialog, readPublished } from './PublishDialog'
import { AT_KEY, debouncer, projectLink, projectToken, pullProject, pushProject } from '../projectSync'
import type { Published } from './PublishDialog'
import { siteSlug } from '../details'
import { siteHost } from '../domain'
import type { AppState } from '../types'
import { applyTemplate, applyThemeAll, exportTemplate, newEventFor, applyTone, commonFunctionTheme, currentTemplate, currentTone, migrateOpening, migrateCountdown } from './site'

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Page settings for a selected page: the same Theme / Layout / Background / Reuse / Visibility groups as the main editor. */
function PageSettings({ pageId }: { pageId: string }) {
  const getPuck = useGetPuck()
  const { appState, dispatch } = usePuck()
  const data = appState.data
  const state = useMemo(() => toState(data), [data])
  const set = useCallback(
    (fn: (s: AppState) => AppState) => {
      // always work on the saved form: the desktop view swaps positions around (device.ts), and a template or other change must not see that swap
      const cur = canonOf(getPuck().appState.data)
      dispatch({ type: 'setData', data: fromState(cur, fn(toState(cur))) } as any)
    },
    [dispatch, getPuck],
  )
  const api = useMemo(() => createApi(state, set), [state, set])
  const s = state.sections.find((x) => x.id === pageId)
  if (!s) return null
  return <RightPanel s={s} api={api} elId={null} onBrowse={() => {}} />
}

/** The single piece (a heading, a line of text, a picture) picked on the page; the right panel then shows just that piece's settings. */
interface Piece { id: string; path: (string | number)[]; image: boolean; tag: string; dom?: boolean; label?: string }
let piece: Piece | null = null
const pieceSubs = new Set<() => void>()
const setPiece = (p: Piece | null) => { piece = p; pieceSubs.forEach((f) => f()) }
const usePiece = () => useSyncExternalStore((f) => { pieceSubs.add(f); return () => { pieceSubs.delete(f) } }, () => piece, () => null)
const findItem = (list: any[], id: string): any => { for (const it of list ?? []) { if (it?.props?.id === id) return it; const r = Array.isArray(it?.props?.content) ? findItem(it.props.content, id) : null; if (r) return r } return null }
const pieceName = (pc: Piece) => {
  const k = String(pc.path[pc.path.length - 1])
  const nice: Record<string, string> = { eyebrow: 'Small heading', title: 'Heading', line: 'Dates line', hashtag: 'Hashtag', native: 'Line in your language', rsvp: 'RSVP button text', text: 'Text', sign: 'Sign-off', caption: 'Caption', tag: 'Hashtag', art: 'Picture', photo: 'Photo', src: 'Picture', label: 'Button text' }
  if (pc.dom) return pc.image ? 'Picture' : pc.label ? `“${pc.label}”` : 'Piece of the page'
  if (nice[k]) return nice[k]
  if (pc.image) return 'Picture'
  return /^h[1-3]$/.test(pc.tag) ? 'Heading' : 'Text'
}
/** Selecting a whole block is something you ask for (this button or the left list), it never happens by itself when a piece is pressed */
const selectBlock = (id: string) => { selectBlockFn?.(id); setPiece(null) }
let selectBlockFn: ((id: string) => void) | null = null
/** Settings for the one piece picked on the page: its words, or its picture. */
function PieceCard({ pc, data, dispatch }: { pc: Piece; data: any; dispatch: (a: any) => void }) {
  const item = findItem(data.content, pc.id)
  if (!item) return null
  let o: any = item.props
  for (const k of pc.path) o = o?.[k]
  const value = typeof o === 'string' ? o : ''
  const put = (val: string) => {
    const next = JSON.parse(JSON.stringify(data))
    let t: any = findItem(next.content, pc.id).props
    pc.path.slice(0, -1).forEach((k) => { t = t[k] })
    t[pc.path[pc.path.length - 1]] = val
    dispatch({ type: 'setData', data: next })
  }
  const key = keyOf(pc.path)
  const MK = movesKey((document.querySelector('iframe') as HTMLIFrameElement | null)?.contentWindow)
  const mv = item.props[MK]?.[key] ?? {}
  const putMove = (m: Record<string, number> | null) => {
    const next = JSON.parse(JSON.stringify(data))
    const it = findItem(next.content, pc.id)
    const all = { ...(it.props[MK] ?? {}) }
    if (m) all[key] = { ...(all[key] ?? {}), ...m }; else delete all[key]
    it.props[MK] = all
    dispatch({ type: 'setData', data: next })
  }
  const name = pieceName(pc)
  return (
    <div className="piece-card">
      <div className="piece-top"><small className="caps2">Selected on the page</small><button className="piece-x" onClick={() => setPiece(null)}>Done</button></div>
      <h4>{name}</h4>
      {pc.dom ? <p className="hint" style={{ margin: '0 0 4px' }}>Part of the template: you can move and resize it here.</p> : pc.image ? (
        <div className="pp">
          {value && <img className="pp-img" src={value} alt="" />}
          <div className="pp-btns">
            <label className="btn upload">{value ? 'Change picture' : 'Upload a picture'}<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) put(await readImage(f, 900)) }} /></label>
            <button type="button" className="btn" onClick={() => put('')}>Remove</button>
          </div>
          <MoodboardPicker onPick={put} />
        </div>
      ) : (
        <>
          <textarea className="input" rows={value.length > 60 ? 4 : 2} value={value} onChange={(e) => put(e.target.value)} />
          <button type="button" className="btn wide ghost" style={{ marginTop: 8 }} onClick={() => put('')}>Remove this text</button>
        </>
      )}
      <button type="button" className="btn wide ghost" style={{ marginTop: 10 }} onClick={() => selectBlock(pc.id)}>Select the whole block instead</button>
      <p className="piece-lbl">Move</p>
      <div className="piece-nudge">
        <button onClick={() => putMove({ y: (mv.y ?? 0) - 10 })} title="Up">↑</button>
        <button onClick={() => putMove({ x: (mv.x ?? 0) - 10 })} title="Left">←</button>
        <button onClick={() => putMove({ x: (mv.x ?? 0) + 10 })} title="Right">→</button>
        <button onClick={() => putMove({ y: (mv.y ?? 0) + 10 })} title="Down">↓</button>
        <button className="wide" disabled={!item.props[MK]?.[key]} onClick={() => putMove(null)}>Put back</button>
      </div>
      <p className="piece-lbl">Size · {Math.round((mv.s ?? 1) * 100)}%</p>
      <input type="range" min={40} max={250} value={Math.round((mv.s ?? 1) * 100)} onChange={(e) => putMove({ s: Number(e.target.value) / 100 })} style={{ width: '100%' }} />
      <p className="hint" style={{ margin: '10px 0 0' }}>Drag it on the page to move it. Double-click text to type on it. Laptop/iPad and phone each keep their own positions and sizes: switch device at the top to edit the other. Click an empty part of the page for the whole page’s settings.</p>
    </div>
  )
}

/** Right-hand panel when no element is selected: the same Website settings panel as the main editor. */
function SettingsFields({ children, itemSelector }: { children: React.ReactNode; itemSelector?: unknown }) {
  const { appState, dispatch } = usePuck()
  const [browse, setBrowse] = useState(false)
  const all = useTemplates()
  const data = appState.data as any
  const pc = usePiece()
  // Clicking the menu, the RSVP section or the footer (part of the whole site, not a page) opens the site settings where their wording is edited.
  useEffect(() => {
    const doc = document.querySelector('iframe')?.contentDocument
    if (!doc) return
    const on = (e: Event) => {
      const t = (e.target as HTMLElement | null)?.closest?.('.site-nav, .rsvp-block, .site-foot')
      if (!t) return
      dispatch({ type: 'setUi', ui: { itemSelector: null } } as any)
      setTimeout(() => document.getElementById('ws-chrome')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80)
    }
    doc.addEventListener('click', on)
    return () => doc.removeEventListener('click', on)
  }, [dispatch])
  // Click a piece of text on the page: the block is selected and its box in the right panel is focused. Double-click to type straight onto the page.
  const dataRef = useRef(data)
  dataRef.current = data
  useEffect(() => {
    selectBlockFn = (id: string) => {
      const d = dataRef.current
      const top = d.content.findIndex((c: any) => c?.props?.id === id)
      if (top >= 0) return dispatch({ type: 'setUi', ui: { itemSelector: { index: top, zone: 'default-zone' } } } as any)
      for (const pg of d.content) { const i = (pg?.props?.content ?? []).findIndex((c: any) => c?.props?.id === id); if (i >= 0) return dispatch({ type: 'setUi', ui: { itemSelector: { index: i, zone: `${pg.props.id}:content` } } } as any) }
    }
  }, [dispatch])
  const selRef = useRef<unknown>(itemSelector)
  selRef.current = itemSelector
  useEffect(() => {
    const norm = (t: string) => t.replace(/\s+/g, ' ').trim()
    /** the text piece under the pointer and the setting it shows: walk up from the clicked element until its text equals one of the block's texts */
    const attach = (doc: Document) => {
    const find = (start: Element | null) => {
      const host = start?.closest?.('[data-puck-component]') as HTMLElement | null
      if (!host) return null
      const id = host.getAttribute('data-puck-component') || ''
      let item: any = null
      const seek = (list: any[]) => { for (const it of list ?? []) { if (!item && it?.props?.id === id) item = it; if (!item && Array.isArray(it?.props?.content)) seek(it.props.content) } }
      seek(dataRef.current.content)
      if (!item) return null
      if (start?.tagName === 'IMG') {
        const src = start.getAttribute('src') || ''
        let path: (string | number)[] | null = null
        const walk = (v: any, pa: (string | number)[]) => {
          if (path) return
          if (typeof v === 'string') { if (v === src) path = pa; return }
          if (Array.isArray(v)) v.forEach((x, i) => walk(x, [...pa, i]))
          else if (v && typeof v === 'object') for (const k of Object.keys(v)) if (!['puck', 'd', 'id', 'content'].includes(k) || pa.length) walk(v[k], [...pa, k])
        }
        walk(item.props, [])
        return path ? { el: start as HTMLElement, id, path: path as (string | number)[], txt: src, image: true, dom: false } : null
      }
      for (let el: Element | null = start, n = 0; el && el !== host && n < 5; el = el.parentElement, n++) {
        const txt = norm(el.textContent || '')
        if (!txt || txt.length > 400) continue
        let path: (string | number)[] | null = null
        const walk = (v: any, pa: (string | number)[]) => {
          if (path) return
          if (typeof v === 'string') { if (norm(v) === txt) path = pa; return }
          if (Array.isArray(v)) v.forEach((x, i) => walk(x, [...pa, i]))
          else if (v && typeof v === 'object') for (const k of Object.keys(v)) if (!['puck', 'd', 'id', 'content'].includes(k) || pa.length) walk(v[k], [...pa, k])
        }
        walk(item.props, [])
        if (path) return { el: el as HTMLElement, id, path: path as (string | number)[], txt, image: false, dom: false }
      }
      return null
    }
    /** any other piece of the block (a counter, a button, a decoration): kept by its place in the block */
    const domPiece = (start: Element | null) => {
      const host = start?.closest?.('[data-puck-component]') as HTMLElement | null
      const root = start?.closest?.('[data-eid]') as HTMLElement | null
      if (!host || !root || !start || start === root) return null
      const idx: number[] = []
      for (let n: Element | null = start; n && n !== root; n = n.parentElement) { if (!n.parentElement) return null; idx.unshift(Array.prototype.indexOf.call(n.parentElement.children, n)) }
      return { el: start as HTMLElement, id: root.getAttribute('data-eid') || '', path: ['dom', ...idx] as (string | number)[], txt: norm(start.textContent || ''), image: false, dom: true }
    }
    const findAny = (start: Element | null) => find(start) ?? domPiece(start)
    /** pieces of the page do not receive the pointer themselves (the editor draws its own selection layer on top), so find the smallest piece of text under the pointer by position */
    const under = (x: number, y: number): Element | null => {
      const list: { n: Element; a: number }[] = []
      doc.querySelectorAll('[data-puck-component] *').forEach((n) => {
        if (n.closest('[contenteditable]') && !(n as HTMLElement).isContentEditable) return
        const r = n.getBoundingClientRect()
        if (r.width < 2 || r.height < 2 || x < r.left || x > r.right || y < r.top || y > r.bottom) return
        if (n.tagName !== 'IMG' && !norm(n.textContent || '')) return
        list.push({ n, a: r.width * r.height })
      })
      list.sort((p, q) => p.a - q.a)
      // the smallest piece that matches one of the block's settings (decorations that are not settings are skipped)
      // prefer a piece that is one of the block's settings (its words can then be changed); otherwise the smallest piece under the pointer
      for (const c of list) if (find(c.n) || domPiece(c.n)) return c.n
      return null
    }
    // these piece tools are for website-style templates (Watercolour); the other templates keep their own element selection
    const isFlow = () => !!doc.querySelector('.frame[data-flow="yes"]')
    let pending: ReturnType<typeof setTimeout> | undefined, pending2: ReturnType<typeof setTimeout> | undefined
    const click = (e: MouseEvent) => {
      if (!isFlow()) return
      clearTimeout(pending); clearTimeout(pending2)
      // the press was taken by the piece tools: the click that follows must not select the block or the page behind it
      if (took) { took = false; e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault(); return }
      if (e.detail > 1) return
      const u = under(e.clientX, e.clientY); const hit = findAny(u)
      doc.querySelectorAll('.wb-picked').forEach((x) => x.classList.remove('wb-picked'))
      if (!hit) { setPiece(null); return }
      hit.el.classList.add('wb-picked')
      setPiece({ id: hit.id, path: hit.path, image: hit.image, tag: hit.el.tagName.toLowerCase(), dom: hit.dom, label: hit.txt.slice(0, 40) })
      if (took) { e.stopPropagation(); e.stopImmediatePropagation() }
      if (hit.image || hit.dom) return
      const focusBox = () => {
        const box = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[type=text], input:not([type]), textarea')).find((i) => !i.closest('iframe') && norm(i.value) === hit.txt)
        if (!box) return
        box.scrollIntoView({ block: 'center', behavior: 'smooth' })
        box.focus({ preventScroll: true })
        box.classList.add('wb-flash'); setTimeout(() => box.classList.remove('wb-flash'), 1400)
      }
      pending = setTimeout(focusBox, 350)
      pending2 = setTimeout(focusBox, 900)
    }
    const dbl = (e: MouseEvent) => {
      if (!isFlow()) return
      const hit = find(under(e.clientX, e.clientY))
      if (!hit || hit.image) return
      clearTimeout(pending); clearTimeout(pending2)
      e.preventDefault(); e.stopPropagation()
      const el = hit.el
      const orig = el.innerHTML
      el.style.pointerEvents = 'auto'
      el.setAttribute('contenteditable', 'plaintext-only')
      el.classList.add('wb-editing')
      el.focus()
      doc.getSelection()?.selectAllChildren(el)
      let done = false
      const finish = (save: boolean) => {
        if (done) return
        done = true
        const val = (el.textContent || '').replace(/\s+/g, ' ').trim()
        el.removeAttribute('contenteditable'); el.classList.remove('wb-editing'); el.style.pointerEvents = ''
        el.innerHTML = orig
        if (!save || val === hit.txt) return
        const next = JSON.parse(JSON.stringify(dataRef.current))
        let item: any = null
        const seek = (list: any[]) => { for (const it of list ?? []) { if (!item && it?.props?.id === hit.id) item = it; if (!item && Array.isArray(it?.props?.content)) seek(it.props.content) } }
        seek(next.content)
        if (!item) return
        let o: any = item.props
        hit.path.slice(0, -1).forEach((k) => { o = o[k] })
        o[hit.path[hit.path.length - 1]] = val
        dispatch({ type: 'setData', data: next } as any)
      }
      el.addEventListener('blur', () => finish(true), { once: true })
      el.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Enter') { k.preventDefault(); el.blur() } else if (k.key === 'Escape') { k.preventDefault(); finish(false); el.blur() } })
    }
    // A picked piece can be dragged to a new place on the page (kept in the block's `moves`, see pieces.ts)
    let took = false
    const down = (e: PointerEvent) => {
      took = false
      if (!isFlow()) return
      if (e.button !== 0 || (e.target as HTMLElement | null)?.closest?.('.site-nav, .rsvp-block, .site-foot')) return
      const handle = (e.target as HTMLElement | null)?.closest?.('.wb-ph')
      let hit = findAny(under(e.clientX, e.clientY))
      if (handle && piece) {
        // the corner of the piece's own box: drag it to make the piece bigger or smaller
        const it = findItem(dataRef.current.content, piece.id)
        const root = doc.querySelector<HTMLElement>(`[data-eid="${piece.id}"]`)
        const el = it && root ? locate(root, it.props, piece.path) : null
        if (!it || !el) return
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); took = true
        const eat0 = (x: Event) => { x.stopPropagation(); x.stopImmediatePropagation() }
        ;['mouseup', 'click'].forEach((t) => doc.addEventListener(t, eat0, true))
        const MK0 = movesKey(doc.defaultView), pc0 = piece, key0 = keyOf(pc0.path), base0 = it.props[MK0]?.[key0] ?? {}
        const s0 = base0.s ?? 1, w0 = el.getBoundingClientRect().width || 1, sx0 = e.clientX
        let s1 = s0
        const mv0 = (m: PointerEvent) => { m.preventDefault(); m.stopPropagation(); m.stopImmediatePropagation(); s1 = Math.min(2.5, Math.max(0.3, Math.round((s0 * (w0 + (m.clientX - sx0)) / w0) * 100) / 100)); el.style.scale = String(s1); el.style.transformOrigin = '0 0' }
        const up0 = () => {
          doc.removeEventListener('pointermove', mv0, true); doc.removeEventListener('pointerup', up0, true)
          setTimeout(() => ['mouseup', 'click'].forEach((t) => doc.removeEventListener(t, eat0, true)), 350)
          const next = JSON.parse(JSON.stringify(dataRef.current)); const it2 = findItem(next.content, pc0.id); if (!it2) return
          it2.props[MK0] = { ...(it2.props[MK0] ?? {}), [key0]: { ...base0, s: s1 } }
          dispatch({ type: 'setData', data: next } as any)
        }
        doc.addEventListener('pointermove', mv0, true); doc.addEventListener('pointerup', up0, true)
        return
      }
      if (!hit || !hit.id) return
      const item0 = findItem(dataRef.current.content, hit.id)
      if (!item0) return
      // In a website-style template a press on a piece is for that piece alone: the block around it is not selected, so it is never moved, resized or rotated along with it
      if (doc.querySelector('.frame[data-flow="yes"]') && !hit.el.closest('.el.is-free')) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); took = true }
      setPiece({ id: hit.id, path: hit.path, image: hit.image, tag: hit.el.tagName.toLowerCase(), dom: hit.dom, label: hit.txt.slice(0, 40) })
      const key = keyOf(hit.path)
      const MK = movesKey(doc.defaultView)
      const base = item0.props[MK]?.[key] ?? {}
      const el = hit.el
      const sx = e.clientX, sy = e.clientY
      let moved = false, nx = base.x ?? 0, ny = base.y ?? 0, lx = sx, ly = sy
      const mv = (m: PointerEvent) => {
        lx = m.clientX; ly = m.clientY
        const dx = m.clientX - sx, dy = m.clientY - sy
        if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return
        if (!moved) { moved = true; doc.querySelectorAll('.wb-picked').forEach((x) => x.classList.remove('wb-picked')); el.classList.add('wb-picked'); if (el.tagName !== 'IMG' && getComputedStyle(el).display === 'inline') el.style.display = 'inline-block' }
        m.preventDefault(); m.stopPropagation(); m.stopImmediatePropagation()
        nx = Math.round((base.x ?? 0) + dx); ny = Math.round((base.y ?? 0) + dy)
        el.style.translate = `${nx}px ${ny}px`
      }
      const up = (u: PointerEvent) => {
        doc.removeEventListener('pointermove', mv, true); doc.removeEventListener('pointerup', up, true)
        if (took) {
          // nothing else (the block, the page) may react to this press and release
          u.stopPropagation(); u.stopImmediatePropagation()
          const eat = (x: Event) => { x.stopPropagation(); x.stopImmediatePropagation() }
          ;['mouseup', 'click'].forEach((t) => doc.addEventListener(t, eat, true))
          setTimeout(() => ['mouseup', 'click'].forEach((t) => doc.removeEventListener(t, eat, true)), 350)
        }
        if (!moved) return
        const next = JSON.parse(JSON.stringify(dataRef.current))
        const it = findItem(next.content, hit.id)
        if (!it) return
        it.props[MK] = { ...(it.props[MK] ?? {}), [key]: { ...base, x: nx, y: ny } }
        dispatch({ type: 'setData', data: next } as any)
        setPiece({ id: hit.id, path: hit.path, image: hit.image, tag: el.tagName.toLowerCase(), dom: hit.dom, label: hit.txt.slice(0, 40) })
      }
      doc.addEventListener('pointermove', mv, true); doc.addEventListener('pointerup', up, true)
    }
    // the picked piece's own selection box, with a corner to resize it
    const box = doc.createElement('div'); box.className = 'wb-pbox'; box.innerHTML = '<i class="wb-ph" title="Drag to resize"></i>'; box.style.display = 'none'; doc.body.appendChild(box)
    const place = () => {
      const pc = piece
      const it = pc && findItem(dataRef.current.content, pc.id)
      const root = pc && doc.querySelector<HTMLElement>(`[data-eid="${pc.id}"]`)
      const el = it && root && pc ? locate(root, it.props, pc.path) : null
      if (!el || !el.isConnected) { box.style.display = 'none'; return }
      const r = el.getBoundingClientRect(), w = doc.defaultView!
      Object.assign(box.style, { display: 'block', left: `${r.left + w.scrollX}px`, top: `${r.top + w.scrollY}px`, width: `${r.width}px`, height: `${r.height}px` })
    }
    const loop = () => { place(); requestAnimationFrame(loop) }
    loop()
    doc.addEventListener('pointerdown', down, true)
    // the mouse events that go with a press the piece tools took are not for the editor's own selection either
    doc.addEventListener('mousedown', (e) => { if (took) { e.stopPropagation(); e.stopImmediatePropagation() } }, true)
    doc.addEventListener('click', click, true)
    doc.addEventListener('dblclick', dbl, true)
    }
    // the editor may swap the page's document, so look again now and then
    const tick = () => { const doc = document.querySelector('iframe')?.contentDocument as (Document & { __wb?: boolean }) | null | undefined; if (doc?.body && !doc.__wb) { doc.__wb = true; attach(doc) } }
    tick()
    const iv = setInterval(tick, 700)
    return () => clearInterval(iv)
  }, [dispatch])
  if (itemSelector) {
    const sel = itemSelector as { index: number; zone?: string }
    const all: any[] = data.content
    const inPage = sel.zone && sel.zone !== 'default-zone'
    const page = inPage ? all.find((p) => sel.zone === `${p.props.id}:content`) : all[sel.index]
    const pageName = !page ? '' : page.type === 'Cover' ? 'Home · cover' : page.type === 'Opening' ? 'Opening page' : page.props.name || page.props.content?.find((c: any) => c.type === 'Heading')?.props.title || 'Event'
    const el = inPage && page ? page.props.content?.[sel.index] : null
    const mine = !!pc && (el ?? page)?.props?.id === pc.id
    if (!el && page) return <PageSettings key={page.props.id} pageId={page.props.id} />
    return (
      <>
        <div className="sel-title">
          <small className="caps2">{el ? 'Element' : 'Page settings'}</small>
          <h3>{el ? elName(el) : pageName}</h3>
          {el && <small className="crumb">{pageName} › {elName(el)}</small>}
        </div>
        {mine && <PieceCard pc={pc} data={data} dispatch={dispatch} />}
        {mine && <p className="caps2 piece-more">Whole block</p>}
        {children}
      </>
    )
  }
  const root = data.root?.props ?? {}
  const set = (d: any) => dispatch({ type: 'setData', data: d })
  const rows = (data.content as any[]).filter((i) => i.type === 'Event').map((i) => ({ id: i.props.id, name: i.props.name || i.props.title || i.props.id, themeId: i.props.themeId }))
  const template = currentTemplate(data)
  return (
    <>
      {pc && <div className="piece-wrap"><PieceCard pc={pc} data={data} dispatch={dispatch} /></div>}
      <SettingsPanel
        template={template}
        tone={currentTone(data)}
        initialTheme={commonFunctionTheme(data)}
        rows={rows}
        onBrowse={() => setBrowse(true)}
        onTone={(t) => set(applyTone(data, t))}
        onThemeAll={(id) => set(applyThemeAll(data, id))}
        chrome={root.chrome}
        onChrome={(k, v) => set({ ...data, root: { ...data.root, props: { ...root, chrome: { ...(root.chrome ?? {}), [k]: v } } } })}
      />
      {browse && (
        <div className="modal-back" onClick={() => setBrowse(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-bar">
              <b>Templates</b><span className="muted"> · your content stays when you switch</span>
              <span className="grow" />
              <button className="icon close" onClick={() => setBrowse(false)}>✕</button>
            </div>
            <div className="modal-body">
              <KindGroups list={all} render={(t) => (
                <TemplateCard key={t.id} t={t} on={t.id === template} useLabel="Use this template" onLabel="In use" disableOn
                  onUse={() => (set(applyTemplate(canonOf(data), t.id)), setBrowse(false))} onDelete={() => removeAiTemplate(t, t.id === template, data, set)} />
              )} />
            </div>
          </div>
        </div>
      )}
    </>
  )
}

const Ico = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
)
const I = {
  back: 'M19 12H5M12 5l-7 7 7 7', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', pen: 'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', cloud: 'M7 18a4 4 0 010-8 5 5 0 019.6-1A4.5 4.5 0 0117 18zM9.5 14l2 2 3.5-4',
  user: 'M15 19a4 4 0 00-8 0M11 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM19 8v6M22 11h-6', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  desk: 'M3 5h18v11H3zM9 20h6M12 16v4', tablet: 'M6 3h12a1 1 0 011 1v16a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2', phone: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  bell: 'M18 16v-5a6 6 0 10-12 0v5l-2 2h16zM10 21h4', chat: 'M21 12a8 8 0 01-11.5 7.2L4 21l1.8-5A8 8 0 1121 12z', leaf: 'M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l8-8',
}

/** Takes the canvas zoom to 100% with Puck's own "zoom in" button (its zoom is not part of the public API). */
function zoomTo100() {
  let n = 0
  const tick = () => {
    const sel = document.querySelector<HTMLSelectElement>('[class*="ViewportControls-zoomSelect"]')
    const zin = document.querySelector<HTMLButtonElement>('button[title="Zoom viewport in"]')
    if (!sel || !zin || n++ > 10 || parseFloat(sel.value) >= 0.999 || zin.disabled) return
    zin.click()
    setTimeout(tick, 70)
  }
  setTimeout(tick, 400)
}

/** Top bar, same layout as the main editor: back, Build/Customise, URL, status, collaborators, undo/redo, device, preview, Publish. */
type Mode = 'build' | 'customise'

/** Build mode (template, details, events, guests) running on the same Puck data as Customise. */
function BuildView({ onMode }: { onMode: (m: Mode) => void }) {
  const getPuck = useGetPuck()
  const { appState, dispatch } = usePuck()
  const data = appState.data
  const state = useMemo(() => toState(data), [data])
  const set = useCallback(
    (fn: (s: AppState) => AppState) => {
      const cur = canonOf(getPuck().appState.data)
      dispatch({ type: 'setData', data: fromState(cur, fn(toState(cur))) } as any)
    },
    [dispatch, getPuck],
  )
  const api = useMemo(() => createApi(state, set, { setMode: onMode }), [state, set, onMode])
  const preview: SitePreview = (sections) => <Render config={config} data={fromState(canonOf(data), { ...state, sections })} />
  return (
    <PreviewCtx.Provider value={preview}>
      <BuildMode state={state} api={api} device={appState.ui.viewports.current.width < 700 ? 'mobile' : 'desktop'} />
    </PreviewCtx.Provider>
  )
}

function TopBar({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(78)
  useLayoutEffect(() => {
    const f = () => ref.current && setTop(Math.round(ref.current.getBoundingClientRect().bottom))
    f(); window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  })
  const { appState, dispatch, history } = usePuck()
  // A press on the empty canvas around the pages (outside every page and its controls) deselects whatever is selected.
  useEffect(() => {
    const doc = (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentDocument
    if (!doc) return
    const off = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null
      if (!t || t.closest('.sec, .mv-toolbar, .moveable-control-box, .rsvp-modal, [data-puck-component], [data-puck-dropzone], [class*="ActionBar"], [class*="DropZone"], [class*="Overlay"]')) return
      setMsel('', [])
      dispatch({ type: 'setUi', ui: { itemSelector: null } } as any)
    }
    doc.addEventListener('pointerdown', off, true)
    return () => doc.removeEventListener('pointerdown', off, true)
  })
  // The RSVP button's "Guests and RSVP settings" opens Build at step 4.
  useEffect(() => {
    const open = (e: Event) => {
      const d = (e as CustomEvent).detail ?? {}
      try { sessionStorage.setItem('wb-guests-tab', d.tab ?? '') } catch { /* ignore */ }
      const cur = appState.data
      dispatch({ type: 'setData', data: fromState(cur, { ...toState(cur), step: d.step ?? 4 }) } as any)
      setMode('build')
    }
    window.addEventListener('wb-open-build', open)
    return () => window.removeEventListener('wb-open-build', open)
  })
  // While an item is being dragged, the page under the pointer is lit up (CSS .puck-dragging), border included, to show it can be dropped there.
  const dragging = !!(appState.ui as any).isDragging
  const pagesRef = useRef<any[]>([])
  pagesRef.current = ((appState.data as any).content ?? []).filter((c: any) => c.type === 'Cover' || c.type === 'Event' || c.type === 'Opening')
  useEffect(() => {
    const body = (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentDocument?.body
    body?.classList.toggle('puck-dragging', dragging)
    body?.classList.toggle('mv-outlines', dragging)
    // The drop area of a page is only as tall as its elements, so the empty space under the last element was not a drop target and the item landed somewhere else than where it was shown. While dragging, every page's drop area is stretched down to the bottom edge of its page (padding and negative margin cancel out, so nothing moves).
    // remember where the pointer is, in the canvas's own coordinates, so the drop can land exactly there
    const ifr = document.querySelector('iframe') as HTMLIFrameElement | null
    const track = (inFrame: boolean) => (e: PointerEvent) => {
      if (inFrame) { dragPointer.x = e.clientX; dragPointer.y = e.clientY } else if (ifr) { const fr = ifr.getBoundingClientRect(); const k = fr.width / ifr.clientWidth || 1; dragPointer.x = (e.clientX - fr.left) / k; dragPointer.y = (e.clientY - fr.top) / k }
      dragPointer.t = Date.now()
    }
    // While a NEW item is dragged over a free-form page: a dashed box shows where it will sit and the items below it slide down to make room (what "In the layout" will do). "Float above" leaves them where they were.
    let raf = 0
    const shifted: HTMLElement[] = []
    const clearHover = () => { shifted.forEach((e) => { e.style.translate = '' }); shifted.length = 0; ifr?.contentDocument?.querySelectorAll('.mv-drop-ghost, .mv-page-badge').forEach((g) => g.remove()) }
    const hover = () => {
      raf = 0
      if (!(window as any).__wbNewDrag) return
      const sp = dropSpot()
      rememberSpot(sp)
      clearHover()
      // Say which page the item will go into (the page under the pointer, or the nearest one when the pointer is in a gap), so dropping at the top or bottom of a page is a clear choice.
      const doc = ifr?.contentDocument
      const secs = doc ? Array.from(doc.querySelectorAll<HTMLElement>('.sec:not(.rsvp-block)')) : []
      if (secs.length) {
        let best = 0, bd = Infinity
        secs.forEach((e, i) => { const r = e.getBoundingClientRect(); const d = dragPointer.y < r.top ? r.top - dragPointer.y : dragPointer.y > r.bottom ? dragPointer.y - r.bottom : 0; if (d < bd) { bd = d; best = i } })
        const pg = pagesRef.current[best]
        const r = secs[best].getBoundingClientRect()
        const zone = dragPointer.y < r.top + 40 ? 'top' : dragPointer.y > r.bottom - 40 ? 'bottom' : ''
        const badge = doc!.createElement('div')
        badge.className = 'mv-page-badge'
        badge.textContent = `Adding to ${pg ? (pg.type === 'Opening' ? 'Opening page' : pg.type === 'Cover' ? 'Page 1 · Cover' : `Event ${pagesRef.current.slice(0, best).filter((x) => x.type === 'Event').length + 1} · ${pg.props?.name || 'Event'}`) : 'this page'}${zone ? ` · ${zone} of the page` : ''}`
        secs[best].appendChild(badge)
      }
      if (!sp) return
      const layer = sp.inner.querySelector<HTMLElement>('.free-layer')
      if (!layer) return
      const push = Math.round(sp.h + 18)
      layer.querySelectorAll<HTMLElement>('.el[data-eid]').forEach((e) => {
        if ((parseFloat(e.style.top) || 0) >= sp.y - 4) { e.style.translate = `0 ${push}px`; shifted.push(e) }
      })
      const g = layer.ownerDocument.createElement('div')
      g.className = 'mv-drop-ghost'
      g.style.cssText = `left:${sp.x}%;top:${sp.y}px;width:${sp.fw}%;height:${sp.h}px`
      layer.appendChild(g)
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(hover) }
    const tIn = track(true), tOut = track(false)
    const mIn = (e: PointerEvent) => { tIn(e); kick() }, mOut = (e: PointerEvent) => { tOut(e); kick() }
    if (dragging) { ifr?.contentDocument?.addEventListener('pointermove', mIn, true); document.addEventListener('pointermove', mOut, true) }
    const stretched: HTMLElement[] = []
    if (dragging && body) {
      body.querySelectorAll<HTMLElement>('.sec [data-puck-dropzone]').forEach((t) => {
        const inner = t.closest('.sec-inner') as HTMLElement | null
        if (!inner) return
        const extra = Math.floor(inner.getBoundingClientRect().bottom - t.getBoundingClientRect().bottom)
        if (extra > 0) { t.style.paddingBottom = `${extra}px`; t.style.marginBottom = `-${extra}px`; stretched.push(t) }
      })
    }
    return () => { cancelAnimationFrame(raf); clearHover(); if (dragging) (window as any).__wbNewDrag = false; ifr?.contentDocument?.removeEventListener('pointermove', mIn, true); document.removeEventListener('pointermove', mOut, true); body?.classList.remove('puck-dragging', 'mv-outlines'); stretched.forEach((t) => { t.style.paddingBottom = ''; t.style.marginBottom = '' }) }
  }, [dragging])
  // An item dropped in the gap between pages would sit outside any page, with no toolbar. Move it into the page above it (or below, for the first), marked as just added so the prompt asks where it goes.
  useEffect(() => {
    const content: any[] = (appState.data as any).content ?? []
    const bad = content.findIndex((c) => c.type !== 'Cover' && c.type !== 'Event' && c.type !== 'Opening')
    if (bad < 0) return
    let pageAt = bad > 0 ? bad - 1 : content.findIndex((c) => c.type === 'Cover' || c.type === 'Event' || c.type === 'Opening')
    // Where the pointer was decides the page (and whether it goes above the first element or after the last), so a drop in the top or bottom margin of a page stays on that page.
    let atTop = false
    const doc = (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentDocument
    if (doc && Date.now() - dragPointer.t < 5000) {
      const secs = Array.from(doc.querySelectorAll<HTMLElement>('.sec:not(.rsvp-block)'))
      let best = -1, bd = Infinity
      secs.forEach((e, i) => { const r = e.getBoundingClientRect(); const d = dragPointer.y < r.top ? r.top - dragPointer.y : dragPointer.y > r.bottom ? dragPointer.y - r.bottom : 0; if (d < bd) { bd = d; best = i } })
      if (best >= 0) {
        const pages = content.map((c, i) => [c, i] as const).filter(([c]) => c.type === 'Cover' || c.type === 'Event' || c.type === 'Opening')
        if (pages[best]) {
          pageAt = pages[best][1]
          const first = secs[best].querySelector<HTMLElement>('.sec-text .el:not(.is-free)')
          atTop = dragPointer.y < secs[best].getBoundingClientRect().top + (first ? first.getBoundingClientRect().top - secs[best].getBoundingClientRect().top : 60) / 2 + 8 && dragPointer.y < (first ? first.getBoundingClientRect().top : 1e9)
        }
      }
    }
    const page = content[pageAt]
    if (!page) return
    // The page already has free items: the item goes exactly where the hover outline was (same spot, same page), not into the flow.
    const spot = recentSpot()
    const freePage = (page.props.content ?? []).some((c: any) => c.props?.free === 'yes')
    const place = spot && freePage && content[bad].props?.free !== 'yes' ? { free: 'yes', x: spot.x, y: spot.y, fw: spot.fw, grow: spot.y + spot.h + 56 > spot.box.height ? true : undefined } : {}
    const item = { ...content[bad], props: { ...content[bad].props, ...place, pending: true } }
    const next = content.filter((_, i) => i !== bad).map((c) => (c === page ? { ...c, props: { ...c.props, content: atTop ? [item, ...(c.props.content ?? [])] : [...(c.props.content ?? []), item] } } : c))
    dispatch({ type: 'setData', data: { ...(appState.data as any), content: next } } as any)
    const zone = `${page.props.id}:content`
    setTimeout(() => dispatch({ type: 'setUi', ui: { itemSelector: { index: atTop ? 0 : (page.props.content ?? []).length, zone } } } as any), 80)
  }, [appState.data, dispatch])
  const width = appState.ui.viewports.current.width
  const mobile = width < 700
  // Pages with their own wide layout show their DESKTOP version when the canvas is wide and the MOBILE one when it is narrow (see device.ts).
  // Anything new that arrives in saved form (a template, an added event, the AI) is brought into the right version here.
  useEffect(() => {
    const d = appState.data
    if (mobile) { if (inDesktopView(d)) dispatch({ type: 'setData', data: canonOf(d) } as any) }
    else if (needsView(d)) dispatch({ type: 'setData', data: settleView(d) } as any)
  }, [mobile, appState.data, dispatch])
  // a device button sets the page width to a real device and the zoom to 100%, so the page looks as it will on that screen (the zoom control can then shrink it to fit)
  const setWidth = (w: number) => {
    dispatch({ type: 'setUi', ui: { viewports: { ...appState.ui.viewports, current: { width: w, height: 'auto' } } } } as any)
    zoomTo100()
  }
  const setDevice = (m: boolean) => setWidth(m ? 390 : 1280)
  // pieces that follow the forms show their latest value in the panel too (see syncBound)
  useEffect(() => {
    const n = syncBound(pullBack(pullEvents(appState.data as any)))
    if (n !== (appState.data as any)) dispatch({ type: 'setData', data: n } as any)
  }, [appState.data, dispatch])
  useEffect(() => { if (mode === 'customise') zoomTo100() }, [mode])
  const [showPub, setShowPub] = useState(false)
  const [pub, setPub] = useState<Published | null>(null)
  const [lost, setLost] = useState(false)
  useEffect(() => {
    const p = readPublished()
    setPub(p)
    // "Live" is remembered in this browser, so check the server really still has the site (a redeploy without a disk wipes it)
    if (p) fetch(`/api/sites/${encodeURIComponent(p.slug)}`, { cache: 'no-store' }).then((r) => {
      if (r.status === 404) { localStorage.removeItem('wb-published'); setPub(null); setLost(true) }
    }).catch(() => { /* offline: keep what we know */ })
  }, [])
  const slug = siteSlug(toState(appState.data))
  const [copied, setCopied] = useState(false)
  const copyLink = async () => { try { await navigator.clipboard.writeText(projectLink()) } catch { window.prompt('Copy your project link', projectLink()) } setCopied(true); setTimeout(() => setCopied(false), 1800) }
  const publish = () => {
    try { localStorage.setItem(KEY, JSON.stringify(canonOf(appState.data))) } catch { /* too large */ }
    setShowPub(true)
  }
  return (
    <div className="puck-top">
      <div className="bar" ref={ref}>
        <a className="icon-btn" href="/classic" title="Classic editor"><Ico d={I.back} size={17} /></a>
        <div className="seg modes">
          <button className={mode === 'build' ? 'on' : ''} onClick={() => setMode('build')}><Ico d={I.grid} size={14} /> Build</button>
          <button className={mode === 'customise' ? 'on' : ''} onClick={() => setMode('customise')}><Ico d={I.pen} size={14} /> Customise</button>
        </div>
        <span className="url"><Ico d={I.globe} size={15} /> {siteHost(slug)}</span>
        <button className="btn collab" onClick={copyLink} title="Open this link in any browser to continue this project"><Ico d={I.cloud} size={15} /> {copied ? 'Link copied' : 'Copy project link'}</button>
        <span className={`status ${pub ? 'live' : ''}`}>{pub ? (pub.slug === slug ? '● Live' : '● Live at ' + siteHost(pub.slug)) : lost ? '● Not published (the live copy is gone, publish again)' : '● Not published'}</span>
        <div className="grow" />
        <button className="btn collab"><Ico d={I.user} size={15} /> Add collaborators</button>
        <button className="icon-btn" disabled={!history.hasPast} onClick={history.back} title="Undo"><Ico d={I.undo} size={17} /></button>
        <button className="icon-btn" disabled={!history.hasFuture} onClick={history.forward} title="Redo"><Ico d={I.redo} size={17} /></button>
        <div className="seg device">
          <button className={width >= 1000 ? 'on' : ''} onClick={() => setWidth(1280)} title="Laptop (1280px)"><Ico d={I.desk} size={16} /></button>
          <button className={width >= 700 && width < 1000 ? 'on' : ''} onClick={() => setWidth(820)} title="iPad (820px)"><Ico d={I.tablet} size={16} /></button>
          <button className={mobile ? 'on' : ''} onClick={() => setDevice(true)} title="Phone (390px)"><Ico d={I.phone} size={16} /></button>
        </div>
        <a className="icon-btn" href="/preview" target="_blank" rel="noreferrer" title="Preview site"><Ico d={I.eye} size={17} /></a>
        <button className="btn light" onClick={publish}>Publish</button>
      </div>
      <AiChat />
      {showPub && <PublishDialog data={canonOf(appState.data)} onClose={() => setShowPub(false)} onPublished={(p) => { setLost(false); setPub(p); pushProject(projectToken(), { meta: { published: p } }) }} />}
      {mode === 'build' && <div className="build-overlay" style={{ top }}><BuildView onMode={setMode} /></div>}
    </div>
  )
}

const ELNAME: Record<string, string> = {
  Heading: 'Names / heading', Welcome: 'Welcome text', Dates: 'Dates & location', Details: 'Event details', Countdown: 'Countdown',
  Rsvp: 'RSVP button', Eyebrow: 'Small heading', Title: 'Title', InfoLine: 'Info line', Spacer: 'Space', Image: 'Image', Video: 'Video', Button: 'Button', Divider: 'Divider', Columns: 'Columns', Text: 'Text', Garland: 'Garland', Sketch: 'Sketch', Map: 'Map',
}

/** What an element is called in the lists: stickers by their picture, the template's own pieces by what they do. */
const elName = (c: any) => (/^Sticker/.test(c.type) ? `Sticker · ${stickerLabel(c.props?.sticker ?? 'lemon')}` : SCRAP_LABEL[c.type] ?? ELNAME[c.type] ?? c.type)
/** A short reminder of the values inside it, shown under the name. */
const elHint = (c: any) => {
  const p = c.props ?? {}
  const cut = (v: unknown, n = 34) => { const t = String(v ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t }
  switch (c.type) {
    case 'TapSticker': return `“${cut(p.title, 18)}” · ${({ details: 'opens details', rsvp: 'opens RSVP', story: 'opens a story', link: 'opens a link' } as Record<string, string>)[p.action] ?? p.action}${p.action === 'details' ? ` · ${(p.rows ?? []).length} extra rows` : ''}`
    case 'InviteCard': return cut(p.names || p.line1)
    case 'Polaroid': return cut(p.caption)
    case 'EnvelopeIntro': return INTRO_KINDS[p.kind] ?? p.kind
    case 'Particles': return `${p.kind} · ${p.count}`
    case 'Heading': return cut(p.title)
    case 'Welcome': case 'Title': return cut(p.text)
    case 'Details': return cut([p.date, p.time, p.venue].filter(Boolean).join(' · '))
    default: return ''
  }
}

/** Left panel: Website settings, cover and events, same layout as the main editor's Structure tab. */
function Structure() {
  const { appState, dispatch } = usePuck()
  const data = appState.data as any
  const sel = (appState.ui as any).itemSelector as { index: number; zone?: string } | null
  const pages: any[] = data.content
  const pageZone = 'default-zone'
  const selectedPage = sel ? (sel.zone && sel.zone !== pageZone ? pages.find((p) => sel.zone === `${p.props.id}:content`) : pages[sel.index]) : null
  const select = (index: number, zone: string) => dispatch({ type: 'setUi', ui: { itemSelector: { index, zone } } } as any)
  const move = (zone: string, from: number, to: number) => from !== to && dispatch({ type: 'move', sourceIndex: from, sourceZone: zone, destinationIndex: to, destinationZone: zone })

  const pageDrag = useReorder('page', (f, t) => move(pageZone, +f, +t))
  const elDrag = useReorder('pel', (f, t) => {
    const [fi, z] = f.split('@'); const [ti] = t.split('@')
    move(z, +fi, +ti)
  })
  const cover = pages.findIndex((p) => p.type === 'Cover')
  const label = elName
  const toggle = (page: any, k: number) => {
    const content = pages.map((q) => (q === page ? { ...q, props: { ...q.props, content: q.props.content.map((c: any, j: number) => (j === k ? { ...c, props: { ...c.props, show: c.props.show === 'no' ? 'yes' : 'no' } } : c)) } } : q))
    dispatch({ type: 'setData', data: { ...data, content } } as any)
  }
  const setPage = (page: any, props: Record<string, unknown>) =>
    dispatch({ type: 'setData', data: { ...data, content: pages.map((q) => (q === page ? { ...q, props: { ...q.props, ...props } } : q)) } } as any)
  const rowFor = (p: any, i: number) => {
    const open = selectedPage === p
    const zone = `${p.props.id}:content`
    const isOpening = p.type === 'Opening'
    const isCover = p.type === 'Cover' || isOpening
    return (
      <div key={p.props.id} className={`ev ${p.props.show === 'no' ? 'off' : ''} ${pageDrag.over === String(i) ? 'drop' : ''} ${pageDrag.dragging === String(i) ? 'dragging' : ''}`} {...(isCover ? {} : pageDrag.dropProps(String(i)))}>
        <div className={`ev-head ${open && sel?.zone === pageZone ? 'active' : ''}`} onClick={() => (isCover ? select(Math.max(0, (p.props.content ?? []).findIndex((c: any) => c.type === 'Heading')), zone) : select(i, pageZone))}>
          {!isCover && <span className="grip" title="Drag to reorder" {...pageDrag.dragProps(String(i))}>⠿</span>}
          <div className="grow">
            <b>{isOpening ? 'Opening page' : isCover ? 'Home · cover' : p.props.name || p.props.title || 'Event'}</b>
            <small>{isOpening ? 'The letter guests tap first' : isCover ? 'Names, dates, cover photo' : p.props.show === 'no' ? 'Hidden · ' + themeOf(p.props.themeId).name : themeOf(p.props.themeId).name}</small>
          </div>
          {!isCover && (
            <>
              <button className="icon" title="Move up" disabled={i <= cover + 1} onClick={(ev) => (ev.stopPropagation(), move(pageZone, i, i - 1))}>↑</button>
              <button className="icon" title="Move down" disabled={i === pages.length - 1} onClick={(ev) => (ev.stopPropagation(), move(pageZone, i, i + 1))}>↓</button>
            </>
          )}
        </div>
        {open && isCover && !isOpening && (
          <div className="el-list home-sub">
            <div className="el-row" onClick={() => (setPage(p, { layout: p.props.layout === 'text' ? 'right' : p.props.layout }), select(i, pageZone))}>
              <span className="grow">Cover photo</span>
            </div>
          </div>
        )}
        {open && (
          <div className="el-list">
            {(p.props.content ?? []).map((c: any, k: number) => {
              const key = `${k}@${zone}`
              const active = sel?.zone === zone && sel.index === k
              return (
                <div key={c.props.id} className={`el-row ${c.props.show === 'no' ? 'off' : ''} ${active ? 'active' : ''} ${elDrag.over === key ? 'drop' : ''} ${elDrag.dragging === key ? 'dragging' : ''}`}
                  onClick={() => select(k, zone)} {...elDrag.dropProps(key)}>
                  <span className="grip" {...elDrag.dragProps(key)}>⠿</span>
                  <span className="grow">{label(c)}{elHint(c) && <small className="el-hint">{elHint(c)}</small>}</span>
                  <button className="icon" title={c.props.show === 'no' ? 'Show element' : 'Hide element'}
                    onClick={(ev) => (ev.stopPropagation(), toggle(p, k))}>{c.props.show === 'no' ? '○' : '◉'}</button>
                </div>
              )
            })}
            {(p.props.content ?? []).length === 0 && <small>No elements yet. Use the Add tab.</small>}
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="scroll">
      <p className="hint">Select to edit · drag to reorder</p>
      <div className="row-group">
        <button className={`row ${!sel ? 'active' : ''}`} onClick={() => dispatch({ type: 'setUi', ui: { itemSelector: null } } as any)}>
          <b>Website settings</b>
          <small>Collection, invitation tone, one theme for all</small>
        </button>
      </div>
      <div className="events">{pages.map((p, i) => (p.type === 'Opening' ? rowFor(p, i) : null))}</div>
      <div className="events">{pages.map((p, i) => (p.type === 'Cover' ? rowFor(p, i) : null))}</div>
      <h6 className="caps">Events</h6>
      <div className="events">{pages.map((p, i) => (p.type === 'Event' ? rowFor(p, i) : null))}</div>
    </div>
  )
}

/** Asks first, then deletes something the AI made: a template file, or a look saved inside this site (category "AI looks"). If the site is using it, it goes back to Rajwada. */
async function removeAiTemplate(t: { id: string; name: string; aiCreated?: boolean }, inUse: boolean, data: any, commit: (d: any) => void) {
  if (!window.confirm(`Delete “${t.name}”? It was made by the AI.${inUse ? ' Your site is using it, so it goes back to the Rajwada template (your content stays).' : ''}`)) return
  const base = canonOf(data)
  let d: any = inUse ? applyTemplate(base, 'rajwada') : base // switch first, while it still exists
  if (t.aiCreated) {
    if (inUse) commit(d)
    const err = await deleteAiTemplate(t.id)
    if (err) window.alert(err)
    return
  }
  d = d as any
  const rp: any = (d as any).root?.props ?? {}
  d = { ...d, root: { ...d.root, props: { ...rp, customThemes: (rp.customThemes ?? []).filter((x: any) => x.id !== t.id) } } }
  commit(d)
  forgetCustomTheme(t.id)
}

/** Templates list with a live preview of your own content, rendered with Puck's Render. */
function Templates() {
  const { appState, dispatch } = usePuck()
  const data = appState.data as any
  const current = data.root?.props?.template ?? 'rajwada'
  const [view, setView] = useState<string | null>(null)
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const all = useTemplates()
  const use = (id: string) => dispatch({ type: 'setData', data: applyTemplate(canonOf(data), id) })
  return (
    <div className="scroll">
      <p className="hint">Your details stay when you switch.</p>
      <button className="btn wide" title="Downloads a template file of this cover: its stickers, card, tap stickers and animations" onClick={() => {
        const name = window.prompt('Name this template', 'My cover')
        if (!name) return
        const t = exportTemplate(canonOf(data), name)
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([JSON.stringify(t, null, 1)], { type: 'application/json' }))
        a.download = `${t.id}.json`
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 4000)
      }}>⬇ Save this cover as a template file</button>
      <KindGroups list={all} grid={false} render={(t) => (
        <TemplateCard key={t.id} t={t} on={t.id === current} useLabel="Use this template" onLabel="In use" disableOn onUse={() => use(t.id)} onView={() => setView(t.id)} onDelete={() => removeAiTemplate(t, t.id === current, data, (d) => dispatch({ type: 'setData', data: d }))} />
      )} />
      {view && (
        <div className="modal-back" onClick={() => setView(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-bar">
              <b>{themeOf(view).name}</b><span className="muted"> · with your names, dates and events</span>
              <span className="grow" />
              <div className="seg">
                <button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
                <button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</button>
              </div>
              <button className="icon close" onClick={() => setView(null)} title="Close">✕</button>
              <button className="btn light" onClick={() => (use(view), setView(null))}>Use this template</button>
            </div>
            <div className="modal-body">
              <div className={`tpl-render ${device}`}><Render config={config} data={applyTemplate(canonOf(data), view)} /></div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** Photo for the selected page: built-in art or your own upload. */
function Photos() {
  const { appState, dispatch } = usePuck()
  const data = appState.data as any
  const sel = (appState.ui as any).itemSelector as { index: number; zone?: string } | null
  const pages: any[] = data.content
  const page = (sel && (sel.zone && sel.zone !== 'default-zone' ? pages.find((p) => sel.zone === `${p.props.id}:content`) : pages[sel.index])) || pages.find((p) => p.type === 'Cover') || pages[0]
  const setPhoto = (photo: string) => {
    const content = pages.map((p) => (p === page ? { ...p, props: { ...p.props, photo, layout: p.props.layout === 'text' ? 'right' : p.props.layout } } : p))
    dispatch({ type: 'setData', data: { ...data, content } })
  }
  const name = page.type === 'Cover' ? 'Home · cover' : page.type === 'Opening' ? 'Opening page' : page.props.name || page.props.title
  return (
    <div className="scroll">
      <p className="hint">Photo for “{name}”</p>
      <div className="photo-grid">
        {PHOTO_ART.map((p) => (
          <button key={p.id} className={`ph ${page.props.photo === p.id ? 'on' : ''}`} onClick={() => setPhoto(p.id)}>
            <div className="ph-art" style={{ '--bg': '#0f2f2a', '--bg2': '#143c35', '--accent': '#d9c27a', '--ink': '#f3e9d2' } as React.CSSProperties}>
              <PhotoArt src={p.id} />
            </div>
            <span>{p.label}</span>
          </button>
        ))}
      </div>
      <label className="btn wide upload">
        Upload your own
        <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await readImage(f)) }} />
      </label>
      <div className="img-field" style={{ marginTop: 8 }}><MoodboardPicker onPick={(src) => setPhoto(src)} /></div>
      <p className="note">Pages set to “Text only” switch to a photo layout when you choose one.</p>
    </div>
  )
}

/** Add tab: library tiles (tap to add, or drag onto a page), then Puck's own page and element blocks. */
/** While an item is dragged over a page, Puck shows the dragged tile in the page. Tell the page how tall the real item will be (the same kind of item already on the page), so the placeholder takes exactly the room the item will. */
function measureDrop(name: string) {
  ;(window as any).__wbNewDrag = true
  document.addEventListener('pointerup', () => { (window as any).__wbNewDrag = false }, { once: true, capture: true })
  const doc = (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentDocument
  if (!doc) return
  // How each kind of item really sits on a page: its own width (full = the whole row) and height, in px.
  const kind = (n: string): { type: string; w: number | 'full'; h: number } =>
    n.startsWith('Sketch') ? { type: 'sketch', w: 64, h: 64 }
    : n.startsWith('Sticker') ? { type: 'sticker', w: stickerWidth(n === 'Sticker' ? 'lemon' : STICKER_IDS.find((i) => stickerComponent(i) === n) ?? 'lemon'), h: 80 }
    : n === 'Garland' || n === 'PapelPicado' || n === 'MarigoldGarland' ? { type: 'garland', w: 'full', h: 34 }
    : n === 'Monogram' ? { type: 'monogram', w: 99, h: 48 }
    : n === 'DressCode' ? { type: 'dresscode', w: 194, h: 30 }
    : n === 'Map' ? { type: 'map', w: 420, h: 210 }
    : n === 'Countdown' ? { type: 'countdown', w: 210, h: 52 }
    : n === 'Rsvp' ? { type: 'rsvp', w: 200, h: 39 }
    : n === 'Button' ? { type: 'button', w: 160, h: 42 }
    : BLOCK_TYPE[n] ? { type: BLOCK_TYPE[n], w: 'full', h: ({ Gallery: 220, Slideshow: 280, Quote: 110, Timeline: 190, Faq: 150, Social: 44, Embed: 300, Audio: 64, Hashtag: 70, Card: 300, Callout: 80, Ticker: 34, Contact: 110, Registry: 170, IconList: 120, Stats: 70, InviteCard: 300, TapSticker: 140, Polaroid: 200, EnvelopeIntro: 70, Particles: 60 } as Record<string, number>)[n] ?? 120 }
    : { type: n.toLowerCase(), w: 'full', h: { Eyebrow: 14, Title: 50, InfoLine: 22, Heading: 74, Welcome: 92, Dates: 30, Details: 104, Text: 60, Spacer: 80, Image: 220, Video: 240, Divider: 20, Columns: 90 }[n] ?? 60 }
  const k = kind(name)
  const el = doc.querySelector<HTMLElement>(`.el-${k.type}`)
  // (Puck's wrapper adds the same gap around the placeholder that the real item gets, so only the item's own size is set here.)
  const h = el && k.w === 'full' ? el.getBoundingClientRect().height : k.h
  const root = doc.documentElement.style
  root.setProperty('--ph-h', `${Math.round(h)}px`)
  root.setProperty('--ph-w', k.w === 'full' ? '100%' : `${k.w}px`)
}

/** The page-element blocks (besides the library tiles above): each can be tapped or dragged. */
const BLOCKS = ['Heading', 'Welcome', 'Dates', 'Details', 'Rsvp', 'Eyebrow', 'Title', 'InfoLine', 'Spacer', 'Image', 'Video', 'Button', 'Divider', 'Columns']

function AddTab({ children }: { children: React.ReactNode }) {
  const { appState, dispatch } = usePuck()
  const getPuck = useGetPuck()
  const data = appState.data as any
  const sel = (appState.ui as any).itemSelector as { index: number; zone?: string } | null
  const pages: any[] = data.content
  const target = (sel && (sel.zone && sel.zone !== 'default-zone' ? pages.find((p) => sel.zone === `${p.props.id}:content`) : pages[sel.index])) || pages.find((p) => p.type === 'Event') || pages.find((p) => p.type === 'Cover') || pages[0]
  // Tapping an item puts it at the end of the page in the layout, so you see the result and the new spacing straight away. A prompt next to it then asks: keep it in the layout, or float it above (hover an answer to preview it).
  const add = (name: string) => {
    const zone = `${target.props.id}:content`
    const index = (target.props.content ?? []).length
    placement.next = null
    const id = `${name}-${Date.now().toString(36)}`
    dispatch({ type: 'insert', componentType: name, destinationIndex: index, destinationZone: zone, id } as any)
    // Mark it as just added, so the prompt asks where it goes (an insert from a tap does not always go through Puck's own insert hook).
    setTimeout(() => {
      const cur: any = getPuck().appState.data
      const found = cur.content.some((pg: any) => pg.props?.content?.some((c: any) => c.props?.id === id && c.props.pending === undefined))
      if (found) dispatch({ type: 'setData', data: { ...cur, content: cur.content.map((pg: any) => (pg.props?.content ? { ...pg, props: { ...pg.props, content: pg.props.content.map((c: any) => (c.props?.id === id ? { ...c, props: { ...c.props, pending: true } } : c)) } } : pg)) } } as any)
      dispatch({ type: 'setUi', ui: { itemSelector: { index, zone } } } as any)
    }, 120)
    setTimeout(() => {
      const doc = (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentDocument
      doc?.querySelector(`[data-eid^="${name}-"]:last-of-type`)
      const els = doc?.querySelectorAll(`#pg-${target.props.id} .el[data-eid]`)
      els?.[els.length - 1]?.scrollIntoView({ block: 'center' })
    }, 400)
  }
  const tile = (item: (typeof LIBRARY)[number]) => {
    const name = LIB_COMPONENT[item.key]
    return (
      <Drawer.Item key={item.key} name={name}>
        {() => (
          <div className="tile" onPointerDown={() => measureDrop(name)} onClick={() => add(name)} title={`Add ${item.label} to the selected page`}>
            <Thumb item={item} />
            <span>{item.label}</span>
          </div>
        )}
      </Drawer.Item>
    )
  }
  const tName = target.type === 'Cover' ? 'Home · cover' : target.type === 'Opening' ? 'Opening page' : target.props.name || target.props.title
  return (
    <div className="scroll" style={LIB_VARS}>
      <p className="hint">Drag onto a page, or tap to add to {tName}.</p>
      <Drawer><div className="tiles">{LIBRARY.map(tile)}</div></Drawer>
      <h3 className="lib-h">Sketches</h3>
      <p className="hint tight">Line art that takes the page colour.</p>
      <Drawer><div className="tiles">{SKETCHES.map(tile)}</div></Drawer>
      <h3 className="lib-h">Stickers</h3>
      <p className="hint tight">Hand-drawn extras. Float them anywhere and make them bob or pop in.</p>
      {STICKER_CATS.map((cat) => (
        <div key={cat}>
          <p className="hint tight"><b>{cat}</b></p>
          <Drawer>
            <div className="tiles stickers">
              {STICKER_IDS.filter((id) => stickerCat(id) === cat).map((id) => (
                <Drawer.Item key={id} name={stickerComponent(id)}>
                  {() => <div className="tile sticker-tile" onPointerDown={() => measureDrop(stickerComponent(id))} onClick={() => add(stickerComponent(id))} title={`Add ${stickerLabel(id)} to the selected page`}><StickerArt id={id} /><span>{stickerLabel(id)}</span></div>}
                </Drawer.Item>
              ))}
            </div>
          </Drawer>
        </div>
      ))}
      <h3 className="lib-h">Events</h3>
      <button className="btn wide" onClick={() => dispatch({ type: 'setData', data: { ...data, content: [...pages, newEventFor(data)] } } as any)}>+ New custom event</button>
      <h3 className="lib-h">Pages &amp; page elements</h3>
      <p className="hint tight">Tap to add to {tName}, or drag onto a page.</p>
      <Drawer>
        <div className="tiles blocks">
          {BLOCKS.map((name) => (
            <Drawer.Item key={name} name={name}>
              {() => <div className="tile text-tile" onPointerDown={() => measureDrop(name)} onClick={() => add(name)} title={`Add ${(config.components as any)[name].label ?? name} to the selected page`}><span>{(config.components as any)[name].label ?? name}</span></div>}
            </Drawer.Item>
          ))}
        </div>
      </Drawer>
      <h3 className="lib-h">More blocks</h3>
      <p className="hint tight">Gallery, slideshow, schedule, questions, gift registry and more.</p>
      <Drawer>
        <div className="tiles blocks">
          {BLOCK_NAMES.map((name) => (
            <Drawer.Item key={name} name={name}>
              {() => <div className="tile text-tile" onPointerDown={() => measureDrop(name)} onClick={() => add(name)} title={`Add ${BLOCK_LABEL[name]} to the selected page`}>{BLOCK_LABEL[name]}</div>}
            </Drawer.Item>
          ))}
        </div>
      </Drawer>
    </div>
  )
}

function LeftTabs({ children }: { children: React.ReactNode }) {
  const [tab, setTab] = useState<'Structure' | 'Add' | 'Photos' | 'Templates'>('Structure')
  return (
    <div className="puck-left">
      <div className="seg tabs">
        {(['Structure', 'Add', 'Photos', 'Templates'] as const).map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'Structure' && <Structure />}
      {tab === 'Add' && <AddTab>{children}</AddTab>}
      {tab === 'Photos' && <Photos />}
      {tab === 'Templates' && <Templates />}
    </div>
  )
}

const KEY = 'wb-puck-v4'

export default function PuckEditor() {
  const [mode, setMode] = useState<Mode>(() => { try { return localStorage.getItem('wb-puck-mode') === 'customise' ? 'customise' : 'build' } catch { return 'build' } })
  const changeMode = (m: Mode) => { setMode(m); try { localStorage.setItem('wb-puck-mode', m) } catch { /* ignore */ } }
  const [data, setData] = useState<Data | null>(null)
  const token = useRef('')
  const save = useRef(debouncer(1500))
  // Load: the copy on the server wins if it is newer than the one in this browser (a new browser has none), otherwise this browser's copy is uploaded.
  useEffect(() => {
    let live = true
    ;(async () => {
      const t = (token.current = projectToken())
      const server = await pullProject(t)
      let raw: string | null = null
      try { raw = localStorage.getItem(KEY) } catch { /* blocked */ }
      const localAt = Number((() => { try { return localStorage.getItem(AT_KEY) } catch { return 0 } })()) || 0
      let d: Data | null = null
      if (server && server !== 'error' && server.data && Array.isArray(server.data.content) && (!raw || server.updatedAt > localAt)) {
        d = server.data as Data
        try { localStorage.setItem(KEY, JSON.stringify(d)); localStorage.setItem(AT_KEY, String(server.updatedAt)) } catch { /* too large */ }
      } else {
        try { if (raw) d = JSON.parse(raw) } catch { /* ignore */ }
        if (d && server !== 'error') pushProject(t, { data: d }).then((at) => { if (at) try { localStorage.setItem(AT_KEY, String(at)) } catch { /* ignore */ } })
      }
      // what was published and the key that proves it is yours travel with the project
      if (server && server !== 'error') {
        try {
          if (server.meta?.published) localStorage.setItem('wb-published', JSON.stringify(server.meta.published))
          if (server.meta?.publishKey) localStorage.setItem('wb-publish-key', server.meta.publishKey)
        } catch { /* ignore */ }
      }
      const key = (() => { try { return localStorage.getItem('wb-publish-key') } catch { return null } })()
      if (key && server !== 'error' && !(server && server.meta?.publishKey)) pushProject(t, { meta: { publishKey: key } })
      await loadTemplates() // the template list decides where each piece belongs
      const mig = d ? migrateCountdown(migrateOpening(d)) : d
      if (d && mig !== d) { d = mig; try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* too large */ } if (server !== 'error') pushProject(t, { data: d }) }
      if (live) setData(toDesktopView(d ?? initialData()))
    })()
    return () => { live = false }
  }, [])
  // templates come from /api/templates; re-mount Puck only if that changed the list (before any edit is made)
  useEffect(() => { if (data) setRsvpEnv(data) }, [data])
  const [tplCount, setTplCount] = useState(THEMES.length)
  useEffect(() => { loadTemplates().then(setTplCount) }, [])
  if (!data) return <div className="puck-skin" style={{ display: 'grid', placeItems: 'center', height: '100vh', color: '#8d8a7a', font: '15px Inter, system-ui, sans-serif' }}>Loading your project…</div>
  return (
    <div className="puck-skin">
      <Puck
        key={tplCount}
        config={config}
        viewports={[{ width: 390, height: 'auto', label: 'Phone', icon: 'Smartphone' }, { width: 820, height: 'auto', label: 'iPad', icon: 'Tablet' }, { width: 1280, height: 'auto', label: 'Laptop', icon: 'Monitor' }]}
        data={data}
        onChange={(d) => {
          const c = canonOf(d)
          setRsvpEnv(c)
          try { localStorage.setItem(KEY, JSON.stringify(c)); localStorage.setItem(AT_KEY, String(Date.now())) } catch { /* too large */ }
          save.current(() => { pushProject(token.current, { data: c }).then((at) => { if (at) try { localStorage.setItem(AT_KEY, String(at)) } catch { /* ignore */ } }) })
        }}
        onPublish={(d) => { localStorage.setItem(KEY, JSON.stringify(canonOf(d))); alert('Saved. Publishing is not built yet: the page is stored as JSON in this browser and shown at Preview site.') }}
        overrides={{
          fields: SettingsFields as any,
          drawer: LeftTabs as any,
          header: (() => <TopBar mode={mode} setMode={changeMode} />) as any,
        }}
      />
    </div>
  )
}
