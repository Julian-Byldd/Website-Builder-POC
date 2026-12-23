'use client'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Data } from '@measured/puck'
import { toState, getExtra } from './adapter'
import { fmtLong } from './rsvpEnv'
import { autoSlug, getDetails, siteSlug, slugStatus } from '../details'
import { siteHost, siteUrl } from '../domain'
import { useTemplates } from '../useTemplates'
import { withMyTemplates } from '../templates'
import { projectToken, pushProject } from '../projectSync'

export interface Published { slug: string; url: string; at: string }
const PUB = 'wb-published'
const KEYK = 'wb-publish-key'
export const readPublished = (): Published | null => { try { return JSON.parse(localStorage.getItem(PUB) || 'null') } catch { return null } }
/** A random key kept in this browser: it proves later publishes of the same link come from the same editor. */
const publishKey = () => {
  let k = localStorage.getItem(KEYK)
  if (!k) { k = (crypto.randomUUID?.() ?? String(Math.random()).slice(2) + Date.now()).replace(/-/g, '') + 'k'; localStorage.setItem(KEYK, k); pushProject(projectToken(), { meta: { publishKey: k } }) }
  return k
}

/** "Preview and publish": a look at the site on desktop or mobile, a checklist, and the Publish button that puts the site on its own subdomain. */
export function PublishDialog({ data, onClose, onPublished }: { data: Data; onClose: () => void; onPublished: (p: Published) => void }) {
  const st = useMemo(() => toState(data), [data])
  const x = useMemo(() => getExtra(data), [data])
  const tpls = useTemplates()
  const d = getDetails(st)
  const slug = siteSlug(st)
  const ok = slugStatus(slug) === 'ok'
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [phase, setPhase] = useState<'ready' | 'busy' | 'live'>(() => 'ready')
  const [err, setErr] = useState('')
  const [res, setRes] = useState<{ url: string; pathUrl: string; domain: { status: string; message: string } } | null>(null)
  const [copied, setCopied] = useState(false)
  const [was, setWas] = useState<Published | null>(null)
  useEffect(() => { setWas(readPublished()) }, [])
  const names = [d.p1.trim().split(/\s+/)[0], d.p2.trim().split(/\s+/)[0]].filter(Boolean).join(' & ') || 'Your website'
  const events = st.sections.filter((s) => s.kind === 'event' && s.visible)
  const people = new Set(x.links.flatMap((l) => (l.people ?? []).map((p) => p.email || p.name))).size
  const tplName = tpls.find((t) => t.id === st.templateId)?.name ?? st.templateId ?? 'Custom'
  const problem = !d.p1 || !d.p2 ? 'Add both your names in Build, so your link can use your first names.' : !ok ? 'Choose an available website link in Build.' : ''

  const publish = async () => {
    setPhase('busy'); setErr('')
    try {
      try { localStorage.setItem('wb-puck-v4', JSON.stringify(data)) } catch { /* too large */ }
      const r = await fetch('/api/publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, data: withMyTemplates(data), key: publishKey() }) })
      const j = await r.json()
      if (!r.ok) { setErr(j.error || 'Could not publish.'); setPhase('ready'); return }
      const p: Published = { slug, url: j.url, at: new Date().toISOString() }
      localStorage.setItem(PUB, JSON.stringify(p))
      setRes(j); setPhase('live'); onPublished(p)
    } catch {
      setErr('Could not reach the server. Check your connection and try again.'); setPhase('ready')
    }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(res?.url ?? siteUrl(slug)) } catch { /* blocked */ } setCopied(true); setTimeout(() => setCopied(false), 1600) }
  const open = (step: 2 | 4) => { onClose(); setTimeout(() => window.dispatchEvent(new CustomEvent('wb-open-build', { detail: { step } })), 50) }
  // A fresh, empty website. The published one stays live at its own address; only the draft in this browser is cleared.
  const startNew = () => {
    const live = readPublished()
    const msg = live ? `Start a completely new website?\n\n${siteHost(live.slug)} stays live as it is. This only clears the draft in this editor, so you can no longer edit that site from here.` : 'Start a completely new website? The current draft in this editor will be cleared.'
    if (!confirm(msg)) return
    localStorage.removeItem('wb-puck-v4'); localStorage.removeItem(PUB); localStorage.removeItem('wb-puck-mode')
    location.reload()
  }
  const liveUrl = res?.url ?? siteUrl(slug)

  return createPortal(
    <div className="pub-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="pub-modal" role="dialog" aria-label="Preview and publish">
        <header>
          <b>Preview and publish</b>
          <div className="seg device">
            <button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
            <button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</button>
          </div>
          <a className="btn ghost" href="/preview" target="_blank" rel="noreferrer">Preview as a guest</a>
          <button className="pub-x" onClick={onClose} aria-label="Close">×</button>
        </header>
        <div className="pub-body">
          <div className={`pub-frame ${device}`}><iframe title="Site preview" src="/preview" /></div>
          <aside>
            {phase !== 'live' ? (
              <>
                <h3>{was && was.slug === slug ? 'Publish your changes' : 'Ready to publish'}</h3>
                <ul className="pub-list">
                  <li><i />Link: <b>{siteHost(slug)}</b>{slug === 'your-names' || slug === autoSlug(d.p1, d.p2) ? null : null} <button className="pub-link" onClick={() => open(2)}>Change</button></li>
                  <li><i />Template: {tplName}</li>
                  {events.map((e) => <li key={e.id}><i />{e.name}</li>)}
                  <li><i />{people} {people === 1 ? 'person' : 'people'} invited</li>
                  {x.rsvp.replyBy && <li><i />RSVP: reply by {fmtLong(x.rsvp.replyBy)}</li>}
                </ul>
                {problem && <p className="pub-err">{problem}</p>}
                {err && <p className="pub-err">{err}</p>}
                <p className="pub-note">Your edits are saved. Guests can’t see anything until you publish.</p>
                <button className="pub-main" disabled={phase === 'busy' || !!problem} onClick={publish}>{phase === 'busy' ? 'Publishing…' : was && was.slug === slug ? 'Publish changes' : 'Publish website'}</button>
                <button className="pub-second" onClick={onClose}>Customize more first</button>
                <button className="pub-link plain" onClick={startNew}>Start a new website</button>
              </>
            ) : (
              <>
                <small className="pub-live">LIVE</small>
                <h3>{names} {names.includes('&') ? 'are' : 'is'} live</h3>
                <div className="pub-url"><a href={liveUrl} target="_blank" rel="noreferrer">{siteHost(slug)}</a><button onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button></div>
                <p className="pub-note">RSVP is open{x.rsvp.replyBy ? ` until ${fmtLong(x.rsvp.replyBy)}` : ''}. Each household’s link shows only their events.</p>
                {res && res.domain.status !== 'wildcard' && <p className={res.domain.status === 'error' ? 'pub-err' : 'pub-note'}>{res.domain.message}</p>}
                {res && res.domain.status === 'error' && <p className="pub-note">Meanwhile the site works at <a href={res.pathUrl} target="_blank" rel="noreferrer">{res.pathUrl}</a>.</p>}
                <button className="pub-main" onClick={() => open(4)}>Send save the dates</button>
                <button className="pub-second" onClick={onClose}>Keep editing</button>
                <button className="pub-link plain" onClick={startNew}>Start a new website</button>
              </>
            )}
          </aside>
        </div>
      </div>
    </div>,
    document.body,
  )
}
