'use client'
import { Render } from '@measured/puck'
import '@measured/puck/puck.css'
import type { Data } from '@measured/puck'
import { useEffect, useState } from 'react'
import { config, initialData } from '../../src/puck/config'

/** Read-only view of the site as saved by the Puck editor. */
export default function PreviewPage() {
  const [data, setData] = useState<Data | null>(null)
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  // The pages are designed 860px wide (like the editor canvas). On a wide screen they are scaled up to fill it, so items look as big as in the editor.
  useEffect(() => {
    try {
      const raw = localStorage.getItem('wb-puck-v4')
      setData(raw ? JSON.parse(raw) : initialData())
    } catch {
      setData(initialData())
    }
  }, [])
  useEffect(() => {
    if (!data) return
    // Every page is laid out 860px wide, exactly like the editor canvas, and then scaled as one block: as wide as the window allows, but never taller than one screen. Content keeps the same positions as in the editor.
    let raf = 0
    const f = () => {
      // the real height of the sticky site header: pages fill exactly the rest of the screen, so no gap above and no peek of the next page below
      const navH = document.querySelector<HTMLElement>('.preview-page .site-nav')?.offsetHeight ?? 64
      document.querySelector<HTMLElement>('.preview-page')?.style.setProperty('--nav', `${navH}px`)
      const secs = Array.from(document.querySelectorAll<HTMLElement>('.preview-page .sec'))
      secs.forEach((e) => { e.style.zoom = ''; e.style.removeProperty('--z'); e.style.minHeight = '0px' })
      if (device === 'desktop') {
        const base = Math.max(1, window.innerWidth / 860)
        const room = window.innerHeight - navH
        const nat = secs.map((e) => e.offsetHeight)
        secs.forEach((e, i) => {
          const zi = Math.max(1, Math.min(base, room / Math.max(1, nat[i])))
          e.style.zoom = String(zi); e.style.setProperty('--z', String(zi))
        })
      }
      secs.forEach((e) => { e.style.minHeight = '' })
    }
    const go = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => requestAnimationFrame(f)) }
    go(); window.addEventListener('resize', go)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', go) }
  }, [data, device])
  if (!data) return null
  return (
    <div className="preview-page">
      <div className="pp-bar">
        <a href="/">← Back to editor</a>
        <span className="grow" />
        <div className="seg device">
          <button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
          <button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</button>
        </div>
      </div>
      <div className={`tpl-render ${device}`}><Render config={config} data={data} /></div>
    </div>
  )
}
