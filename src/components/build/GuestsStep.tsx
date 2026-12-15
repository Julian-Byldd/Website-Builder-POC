'use client'
import { readImage } from '../../image'
import type { AppState, Group } from '../../types'
import type { Api } from '../../App'

const GROUPS: [Group, string][] = [['family', 'Family'], ['friends', 'Friends'], ['party', 'Wedding party']]

export function GuestsStep({ state, api }: { state: AppState; api: Api }) {
  const events = state.sections.filter((s) => s.kind === 'event')
  const total = state.guests.reduce((n, g) => n + g.size, 0)
  const addMemories = async (files: FileList | null) => {
    if (!files) return
    for (const f of Array.from(files)) api.addMemory(await readImage(f, 700))
  }

  return (
    <div className="bstep narrow">
      <p className="caps">Step 4 of 4 · Guests &amp; memories</p>
      <h1 className="h1">Who’s coming, and what to remember.</h1>
      <p className="sub">{state.guests.length} households · {total} guests. Tick the events each household is invited to.</p>

      <div className="bcard">
        <div className="bcard-h"><h3>Households</h3><span className="tag">{state.guests.length}</span></div>
        {state.guests.map((g) => (
          <div key={g.id} className="guest">
            <div className="grow-row">
              <input className="gname" value={g.name} onChange={(e) => api.patchGuest(g.id, { name: e.target.value })} />
              <input className="gsize" type="number" min={1} value={g.size} onChange={(e) => api.patchGuest(g.id, { size: Math.max(1, Number(e.target.value) || 1) })} title="Guests" />
              <select className="select sm" value={g.group} onChange={(e) => api.patchGuest(g.id, { group: e.target.value as Group })}>
                {GROUPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <button className="icon" title="Remove household" onClick={() => api.removeGuest(g.id)}>✕</button>
            </div>
            <div className="fchips sm">
              {events.map((e) => (
                <button key={e.id} className={g.events.includes(e.id) ? 'on' : ''} onClick={() => api.toggleGuestEvent(g.id, e.id)}>{e.name}</button>
              ))}
            </div>
          </div>
        ))}
        <button className="btn" onClick={api.addGuest}>+ Add a household</button>
      </div>

      <div className="bcard">
        <div className="bcard-h"><h3>Memories</h3><span className="tag">Optional</span></div>
        <p className="sub s">Photos for a gallery on your website, shown above the RSVP.</p>
        <div className="mem-edit">
          {state.memories.map((m, i) => (
            <div key={i} className="mem">
              <img src={m} alt="" />
              <button className="icon" title="Remove" onClick={() => api.removeMemory(i)}>✕</button>
            </div>
          ))}
        </div>
        <label className="btn upload">
          Upload photos
          <input type="file" accept="image/*" multiple hidden onChange={(e) => addMemories(e.target.files)} />
        </label>
      </div>
    </div>
  )
}
