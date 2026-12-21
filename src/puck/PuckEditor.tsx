'use client'
import { Drawer, Puck, Render, useGetPuck, usePuck } from '@measured/puck'
import type { Data } from '@measured/puck'
import '@measured/puck/puck.css'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MoodboardPicker, LIB_COMPONENT, config, initialData, newEvent, placement, dragPointer, dropSpot, recentSpot, rememberSpot, setMsel } from './config'
import { LIBRARY, SKETCHES } from '../data'
import { LIB_VARS, Thumb } from '../components/LeftPanel'
import { PHOTO_ART, THEMES, themeOf } from '../data'
import { loadTemplates } from '../templates'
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

/** Right-hand panel when no element is selected: the same Website settings panel as the main editor. */
function SettingsFields({ children, itemSelector }: { children: React.ReactNode; itemSelector?: unknown }) {
  const { appState, dispatch } = usePuck()
  const [browse, setBrowse] = useState(false)
  const all = useTemplates()
  const data = appState.data as any
  if (itemSelector) {
    const sel = itemSelector as { index: number; zone?: string }
    const all: any[] = data.content
    const inPage = sel.zone && sel.zone !== 'default-zone'
    const page = inPage ? all.find((p) => sel.zone === `${p.props.id}:content`) : all[sel.index]
    const pageName = !page ? '' : page.type === 'Cover' ? 'Home · cover' : page.type === 'Opening' ? 'Opening page' : page.props.name || page.props.content?.find((c: any) => c.type === 'Heading')?.props.title || 'Event'
    const el = inPage && page ? page.props.content?.[sel.index] : null
    if (!el && page) return <PageSettings key={page.props.id} pageId={page.props.id} />
    return (
      <>
        <div className="sel-title">
          <small className="caps2">{el ? 'Element' : 'Page settings'}</small>
          <h3>{el ? elName(el) : pageName}</h3>
          {el && <small className="crumb">{pageName} › {elName(el)}</small>}
        </div>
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
      <SettingsPanel
        template={template}
        tone={currentTone(data)}
        initialTheme={commonFunctionTheme(data)}
        rows={rows}
        onBrowse={() => setBrowse(true)}
        onTone={(t) => set(applyTone(data, t))}
        onThemeAll={(id) => set(applyThemeAll(data, id))}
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
                  onUse={() => (set(applyTemplate(canonOf(data), t.id)), setBrowse(false))} />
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
  desk: 'M3 5h18v11H3zM9 20h6M12 16v4', phone: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  bell: 'M18 16v-5a6 6 0 10-12 0v5l-2 2h16zM10 21h4', chat: 'M21 12a8 8 0 01-11.5 7.2L4 21l1.8-5A8 8 0 1121 12z', leaf: 'M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l8-8',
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
      <BuildMode state={state} api={api} />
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
  const setDevice = (m: boolean) =>
    dispatch({ type: 'setUi', ui: { viewports: { ...appState.ui.viewports, current: { width: m ? 390 : 1280, height: 'auto' } } } } as any)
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
          <button className={!mobile ? 'on' : ''} onClick={() => setDevice(false)} title="Desktop"><Ico d={I.desk} size={16} /></button>
          <button className={mobile ? 'on' : ''} onClick={() => setDevice(true)} title="Mobile"><Ico d={I.phone} size={16} /></button>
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
        <TemplateCard key={t.id} t={t} on={t.id === current} useLabel="Use this template" onLabel="In use" disableOn onUse={() => use(t.id)} onView={() => setView(t.id)} />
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
