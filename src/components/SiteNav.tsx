'use client'
import { useState } from 'react'
import type { CSSProperties } from 'react'

export interface NavLink { id: string; name: string; href?: string }

/** Site header. On narrow frames the links collapse into a hamburger menu for quick access. */
export function SiteNav({ links, style, onPick }: { links: NavLink[]; style?: CSSProperties; onPick?: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const pick = (l: NavLink) => { onPick?.(l.id); setOpen(false) }
  return (
    <header className="site-nav" style={style}>
      <span className="mono">A &amp; A</span>
      <nav>
        {links.map((l) => <a key={l.id} href={l.href} onClick={() => onPick?.(l.id)}>{l.name}</a>)}
        <span className="rsvp-pill">RSVP</span>
        <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <i /><i /><i />
        </button>
      </nav>
      {open && (
        <div className="nav-menu">
          {links.map((l) => <a key={l.id} href={l.href} onClick={() => pick(l)}>{l.name}</a>)}
          <span className="rsvp-pill">RSVP</span>
        </div>
      )}
    </header>
  )
}
