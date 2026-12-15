'use client'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { PHOTO_ART, themeOf } from '../../data'
import type { AppState, Section } from '../../types'
import type { Api } from '../../App'
import { PhotoArt } from '../PhotoArt'

const long = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const QUICK = ['Engagement', 'Cocktail night', 'Puja', 'Farewell brunch']

export function EventsStep({ state, api }: { state: AppState; api: Api }) {
  const events = state.sections.filter((s) => s.kind === 'event')
  const [open, setOpen] = useState<string | null>(null)
  const [menu, setMenu] = useState<string | null>(null)

  const move = (id: string, dir: -1 | 1) => {
    const i = events.findIndex((e) => e.id === id)
    const nb = events[i + dir]
    if (nb) api.moveSection(id, nb.id)
    setMenu(null)
  }

  return (
    <div className="bstep narrow">
      <p className="caps">Step 3 of 4 · Events</p>
      <h1 className="h1">Your events.</h1>
      <p className="sub">Hide or show anything. Guests only see the events they are invited to.</p>

      <div className="evlist">
        {events.map((s: Section, i) => {
          const hh = api.households(s.id, 'everyone')
          const vars = themeOf(s.themeId).vars as CSSProperties
          const isOpen = open === s.id
          return (
            <div key={s.id} className={`evrow ${s.visible ? '' : 'off'}`}>
              <div className="evmain" onClick={() => setOpen(isOpen ? null : s.id)}>
                <div className="evthumb" style={vars}>
                  <PhotoArt src={s.photo} />
                  {!s.visible && <span className="hid-badge">Hidden</span>}
                </div>
                <div className="evinfo">
                  <h4>{s.name}</h4>
                  <p>{s.date ? long(s.date) : 'Date to be set'}{s.time ? ` · ${s.time}` : ''}</p>
                  <p>{s.venue}</p>
                  <p className="meta2">{s.dress || 'No dress code'} · {hh} household{hh === 1 ? '' : 's'}</p>
                </div>
                <div className="evact" onClick={(e) => e.stopPropagation()}>
                  <div className="menu-wrap">
                    <button className="icon" onClick={() => setMenu(menu === s.id ? null : s.id)} title="More">•••</button>
                    {menu === s.id && (
                      <div className="pop right">
                        <button onClick={() => (setOpen(s.id), setMenu(null))}>Edit details</button>
                        <button onClick={() => (api.setVisible(s.id, !s.visible), setMenu(null))}>{s.visible ? 'Hide from website' : 'Show on website'}</button>
                        <button disabled={i === 0} onClick={() => move(s.id, -1)}>Move up</button>
                        <button disabled={i === events.length - 1} onClick={() => move(s.id, 1)}>Move down</button>
                        <button className="danger-t" onClick={() => (api.remove(s.id), setMenu(null))}>Delete</button>
                      </div>
                    )}
                  </div>
                  <span className="chev">{isOpen ? '⌃' : '›'}</span>
                </div>
              </div>

              {isOpen && (
                <div className="evedit">
                  <div className="two">
                    <label className="field">Name<input value={s.name} onChange={(e) => api.patch(s.id, { name: e.target.value, title: s.title === s.name ? e.target.value : s.title })} /></label>
                    <label className="field">Venue<input value={s.venue} onChange={(e) => api.patch(s.id, { venue: e.target.value })} /></label>
                  </div>
                  <div className="two">
                    <label className="field">Date<input type="date" value={s.date} onChange={(e) => api.patch(s.id, { date: e.target.value })} /></label>
                    <label className="field">Time<input value={s.time} onChange={(e) => api.patch(s.id, { time: e.target.value })} /></label>
                  </div>
                  <label className="field">Dress code<input value={s.dress} onChange={(e) => api.patch(s.id, { dress: e.target.value })} /></label>
                  <p className="label first">Photo</p>
                  <div className="pgrid sm" style={vars}>
                    {PHOTO_ART.map((p) => (
                      <button key={p.id} className={s.photo === p.id ? 'on' : ''} onClick={() => api.patch(s.id, { photo: p.id })}><PhotoArt src={p.id} /></button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        })}
        {events.length === 0 && <p className="sub">No events yet. Add one below.</p>}
      </div>

      <div className="addcard">
        <div>
          <h4>Add an event</h4>
          <p className="sub s">A cocktail night, a puja, a farewell brunch. As many as you need.</p>
          <div className="fchips sm">
            {QUICK.map((q) => <button key={q} onClick={() => api.addEvent(q)}>{q}</button>)}
          </div>
        </div>
        <button className="btn" onClick={() => api.addEvent()}>Add an event</button>
      </div>
    </div>
  )
}
