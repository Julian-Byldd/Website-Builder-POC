'use client'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { PHOTO_ART, themeOf } from '../../data'
import type { AppState, Section } from '../../types'
import type { Api } from '../../App'
import { PhotoArt } from '../PhotoArt'
import { PhotoPick } from './PhotoPick'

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
          const isOpen = false
          return (
            <div key={s.id} className={`evrow ${s.visible ? '' : 'off'}`}>
              <div className="evmain" onClick={() => setOpen(s.id)}>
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
                  <span className="chev">›</span>
                </div>
              </div>

            </div>
          )
        })}
        {events.length === 0 && <p className="sub">No events yet. Add one below.</p>}
      </div>

      {open && events.find((e) => e.id === open) && (
        <EventModal s={events.find((e) => e.id === open)!} api={api} onClose={() => setOpen(null)} />
      )}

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

/** "7:00 pm" <-> "19:00" so the native time input can be used. */
const to24 = (t: string) => {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(t.trim())
  if (!m) return ''
  let h = +m[1]
  if (m[3]?.toLowerCase() === 'pm' && h < 12) h += 12
  if (m[3]?.toLowerCase() === 'am' && h === 12) h = 0
  return `${String(h).padStart(2, '0')}:${m[2] ?? '00'}`
}
const from24 = (t: string) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

function EventModal({ s, api, onClose }: { s: Section; api: Api; onClose: () => void }) {
  const [tab, setTab] = useState<'details' | 'photo'>('details')
  const [d, setD] = useState({
    name: s.name, date: s.date, start: to24(s.time), end: to24(s.timeEnd ?? ''), venue: s.venue,
    city: s.city ?? '', welcome: s.welcome, dress: s.dress, photo: s.photo, visible: s.visible,
  })
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }))
  const vars = themeOf(s.themeId).vars as CSSProperties
  const save = () => {
    api.patch(s.id, {
      name: d.name.trim() || s.name,
      title: s.title === s.name ? d.name.trim() || s.name : s.title,
      date: d.date, time: from24(d.start), timeEnd: from24(d.end), venue: d.venue, city: d.city,
      welcome: d.welcome, dress: d.dress, photo: d.photo, visible: d.visible,
    })
    onClose()
  }
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal small evmodal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-body">
          <button className="x-btn" onClick={onClose} aria-label="Close">✕</button>
          <p className="caps2">Edit event</p>
          <h2 className="modal-h">{d.name || s.name}</h2>
          <div className="mtabs">
            <button className={tab === 'details' ? 'on' : ''} onClick={() => setTab('details')}>Event details</button>
            <button className={tab === 'photo' ? 'on' : ''} onClick={() => setTab('photo')}>Photo &amp; dress code</button>
          </div>
          {tab === 'details' ? (
            <>
              <label className="field">Name <em className="tag req">REQUIRED</em><input value={d.name} onChange={(e) => set({ name: e.target.value })} /></label>
              <div className="three">
                <label className="field">Date<input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} /></label>
                <label className="field">Starts<input type="time" value={d.start} onChange={(e) => set({ start: e.target.value })} /></label>
                <label className="field">Ends <em className="tag">OPTIONAL</em><input type="time" value={d.end} onChange={(e) => set({ end: e.target.value })} /></label>
              </div>
              <div className="two">
                <label className="field">Venue<input value={d.venue} onChange={(e) => set({ venue: e.target.value })} /></label>
                <label className="field">Location<input value={d.city} onChange={(e) => set({ city: e.target.value })} /></label>
              </div>
              <label className="field">Description<textarea rows={3} value={d.welcome} onChange={(e) => set({ welcome: e.target.value })} /></label>
            </>
          ) : (
            <>
              <label className="field">Dress code<input value={d.dress} onChange={(e) => set({ dress: e.target.value })} /></label>
              <p className="label">Photo</p>
              <PhotoPick value={/^(data:|https?:)/.test(d.photo) ? d.photo : ''} onPick={(src) => set({ photo: src || 'arch' })} />
              <p className="label">Or pick a design</p>
              <div className="pgrid sm" style={vars}>
                {PHOTO_ART.map((p) => (
                  <button key={p.id} className={d.photo === p.id ? 'on' : ''} onClick={() => set({ photo: p.id })}><PhotoArt src={p.id} /></button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="modal-foot split">
          <label className="check"><input type="checkbox" checked={d.visible} onChange={(e) => set({ visible: e.target.checked })} /> Show this event on the website</label>
          <div className="foot-btns">
            <button className="btn ghost" onClick={onClose}>Cancel</button>
            <button className="btn light" onClick={save}>Save changes</button>
          </div>
        </div>
      </div>
    </div>
  )
}
