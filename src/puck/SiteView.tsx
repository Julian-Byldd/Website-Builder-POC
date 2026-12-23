'use client'
import { Render } from '@measured/puck'
import '@measured/puck/puck.css'
import type { Data } from '@measured/puck'
import { useEffect, useMemo, useState } from 'react'
import { config, initialData } from './config'
import { getExtra } from './adapter'
import { setRsvpEnv } from './rsvpEnv'
import { loadTemplates, registerCarriedTemplates } from '../templates'
import { migrateCountdown } from './site'

/** Read-only view of a site. `initial` is a published site; without it the draft saved in this browser is shown (the editor's preview). */
export function SiteView({ initial, published }: { initial?: Data; published?: boolean }) {
  const [data, setData] = useState<Data | null>(null)
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  // The pages are designed 860px wide (like the editor canvas). On a wide screen they are scaled up to fill it, so items look as big as in the editor.
  useEffect(() => {
    let live = true
    // sites saved before a template changed are brought up to date as they are shown (the template list says where each piece belongs)
    const show = async (d: Data) => { await loadTemplates(); registerCarriedTemplates(d); if (!live) return; const m = migrateCountdown(d); setRsvpEnv(m); setData(m) }
    if (initial) { show(initial); return () => { live = false } }
    try {
      const raw = localStorage.getItem('wb-puck-v4')
      show(raw ? JSON.parse(raw) : initialData())
    } catch {
      setData(initialData())
    }
    return () => { live = false }
  }, [initial])
  useEffect(() => {
    if (!data) return
    // Every page is laid out 860px wide, exactly like the editor canvas, and then scaled as one block: as wide as the window allows, but never taller than one screen. Content keeps the same positions as in the editor.
    let raf = 0
    const f = () => {
      // the real height of the sticky site header: pages fill exactly the rest of the screen, so no gap above and no peek of the next page below
      const navH = document.querySelector<HTMLElement>('.preview-page .site-nav')?.offsetHeight ?? 64
      document.querySelector<HTMLElement>('.preview-page')?.style.setProperty('--nav', `${navH}px`)
      // sections of a template that is a flowing website keep their real width and height (they are not scaled to one screen)
      const secs = Array.from(document.querySelectorAll<HTMLElement>('.preview-page .sec:not([data-flow])'))
      secs.forEach((e) => { e.style.zoom = ''; e.style.removeProperty('--z'); e.style.minHeight = '0px' })
      if (device === 'desktop') {
        const base = Math.max(1, window.innerWidth / 860)
        const room = window.innerHeight - navH
        const nat = secs.map((e) => e.offsetHeight)
        // a page with its own wide desktop layout is wider than 860, so it is scaled from its own width
        const wid = secs.map((e) => Math.max(860, e.offsetWidth || 860))
        secs.forEach((e, i) => {
          const zi = Math.max(1, Math.min(Math.max(1, window.innerWidth / wid[i]), room / Math.max(1, nat[i])))
          e.style.zoom = String(zi); e.style.setProperty('--z', String(zi))
        })
      }
      secs.forEach((e) => { e.style.minHeight = '' })
    }
    const go = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => requestAnimationFrame(f)) }
    go(); window.addEventListener('resize', go)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', go) }
  }, [data, device])
  // A guest who opened an invitation link only gets the events on that link (when Privacy says so).
  const shown = useMemo(() => {
    if (!data) return data
    const id = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('link') ?? location.pathname.match(/(?:^|\/)i\/([^/]+)/)?.[1] ?? null : null
    const x = getExtra(data)
    const link = x.links.find((l) => l.id === id)
    if (!link || !x.rsvp.onlyOwn) return data
    return { ...data, content: (data.content as any[]).filter((p) => p.type !== 'Event' || p.props.info === 'yes' || link.events.includes(p.props.id)) } as Data
  }, [data])
  if (!data || !shown) return null
  return (
    <div className="preview-page">
      <div className="pp-bar">
        {published ? <span className="pp-pub">Made with love</span> : <a href="/">← Back to editor</a>}
        <span className="grow" />
        <div className="seg device">
          <button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
          <button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</button>
        </div>
      </div>
      <div className={`tpl-render ${device}`}><Render config={config} data={shown} /></div>
    </div>
  )
}
