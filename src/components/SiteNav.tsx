'use client'
import { useState } from 'react'
import type { CSSProperties } from 'react'

export interface NavLink { id: string; name: string; href?: string }

/** Site header. On narrow frames the links collapse into a hamburger menu for quick access. */
export function SiteNav({ links, style, onPick, mono, rsvpLabel, onRsvp }: { links: NavLink[]; style?: CSSProperties; onPick?: (id: string) => void; mono?: [string, string]; rsvpLabel?: string; onRsvp?: () => void }) {
  const [open, setOpen] = useState(false)
  /** Scroll to the page whose section has id "pg-<id>" (in the same document as the clicked link, so it also works inside the editor frame). */
  const go = (e: React.MouseEvent<HTMLAnchorElement>, l: NavLink) => {
    const el = e.currentTarget.ownerDocument.getElementById(`pg-${l.id}`)
    if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
    onPick?.(l.id)
  }
  const pick = (e: React.MouseEvent<HTMLAnchorElement>, l: NavLink) => { go(e, l); setOpen(false) }
  return (
    <header className="site-nav" style={style}>
      <span className="mono">{mono ? `${mono[0]} & ${mono[1]}` : 'A & A'}</span>
      <nav>
        {links.map((l) => <a key={l.id} href={l.href} onClick={(e) => go(e, l)}>{l.name}</a>)}
        <span className="rsvp-pill" {...(onRsvp ? { role: 'button', tabIndex: 0, style: { cursor: 'pointer' }, onClick: () => { setOpen(false); onRsvp() }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter') { setOpen(false); onRsvp() } } } : {})}>{rsvpLabel || 'RSVP'}</span>
        <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <i /><i /><i />
        </button>
      </nav>
      {open && (
        <div className="nav-menu">
          {links.map((l) => <a key={l.id} href={l.href} onClick={(e) => pick(e, l)}>{l.name}</a>)}
          <span className="rsvp-pill" {...(onRsvp ? { role: 'button', tabIndex: 0, style: { cursor: 'pointer' }, onClick: () => { setOpen(false); onRsvp() }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter') { setOpen(false); onRsvp() } } } : {})}>{rsvpLabel || 'RSVP'}</span>
        </div>
      )}
    </header>
  )
}
