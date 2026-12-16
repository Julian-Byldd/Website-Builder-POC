import { useState } from 'react'
import { ADD_MIME, LIBRARY, PHOTO_ART, SKETCHES } from '../data'
import { useTemplates } from '../useTemplates'
import type { LibItem } from '../data'
import { useReorder } from '../hooks'
import { elLabel } from '../types'
import type { AppState, Section } from '../types'
import { Garland, MapArt, Sketch } from './Decor'
import { TemplateCard, TemplatePreview } from './TemplateParts'
import { PhotoArt } from './PhotoArt'
import type { Api } from '../App'

const TABS = ['Structure', 'Add', 'Photos', 'Templates'] as const
type Tab = (typeof TABS)[number]

export function LeftPanel({ state, api, tab, onTab: setTab }: { state: AppState; api: Api; tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <aside className="left">
      <div className="seg tabs">
        {TABS.map((t) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'Structure' && <Structure state={state} api={api} onBrowse={() => setTab('Add')} />}
      {tab === 'Add' && <Add state={state} api={api} />}
      {tab === 'Photos' && <Photos state={state} api={api} />}
      {tab === 'Templates' && <Templates state={state} api={api} />}
    </aside>
  )
}

function Structure({ state, api, onBrowse }: { state: AppState; api: Api; onBrowse: () => void }) {
  const secs = useReorder('sec', api.moveSection)
  const els = useReorder('el', (from, to) => api.moveEl(state.selectedId, from, to))
  const home = state.sections.find((s) => s.kind === 'home')!
  const events = state.sections.filter((s) => s.kind === 'event' && s.visible)
  const hidden = state.sections.filter((s) => !s.visible)
  const [menu, setMenu] = useState(false)

  return (
    <div className="scroll">
      <p className="hint">Select to edit · drag to reorder</p>

      <div className="row-group">
        <button className={`row ${state.selectedId === 'settings' ? 'active' : ''}`} onClick={api.openSettings}>
          <b>Website settings</b>
          <small>Collection, invitation tone, one theme for all</small>
        </button>
        <button className={`row ${state.selectedId === 'home' ? 'active' : ''}`} onClick={() => api.select('home')}>
          <b>{home.name}</b>
          <small>Names, dates, cover photo</small>
        </button>
        {state.selectedId === 'home' && (
          <div className="el-list home-sub">
            <div
              className={`el-row ${state.elSelected === 'heading' || state.elSelected === 'details' ? 'active' : ''}`}
              onClick={() => api.select('home', 'heading')}
            >
              <span className="grow">Names and dates</span>
            </div>
            <div
              className={`el-row ${state.elSelected === 'photo' ? 'active' : ''}`}
              onClick={api.openCoverPhoto}
            >
              <span className="grow">Cover photo</span>
            </div>
          </div>
        )}
      </div>

      <h6 className="caps">Events</h6>
      <div className="events">
        {events.map((s) => {
          const open = state.selectedId === s.id
          return (
            <div
              key={s.id}
              className={`ev ${secs.over === s.id ? 'drop' : ''} ${secs.dragging === s.id ? 'dragging' : ''}`}
              {...secs.dropProps(s.id)}
            >
              <div className={`ev-head ${open ? 'active' : ''}`} onClick={() => api.select(s.id)}>
                <span className="grip" title="Drag to reorder" {...secs.dragProps(s.id)}>⠿</span>
                <div className="grow">
                  <b>{s.name}</b>
                  <small>{api.themeName(s.themeId)}</small>
                </div>
                <button className="icon" title="Move up" onClick={(e) => (e.stopPropagation(), api.shift(s.id, -1))}>↑</button>
                <button className="icon" title="Move down" onClick={(e) => (e.stopPropagation(), api.shift(s.id, 1))}>↓</button>
              </div>

              {open && (
                <div className="el-list">
                  {s.els.map((e) => (
                    <div
                      key={e.id}
                      className={`el-row ${e.visible ? '' : 'off'} ${state.elSelected === e.id ? 'active' : ''} ${els.over === e.id ? 'drop' : ''} ${els.dragging === e.id ? 'dragging' : ''}`}
                      onClick={() => api.select(s.id, e.id)}
                      {...els.dropProps(e.id)}
                    >
                      <span className="grip" {...els.dragProps(e.id)}>⠿</span>
                      <span className="grow">{elLabel(e)}</span>
                      <button
                        className="icon"
                        title={e.visible ? 'Hide element' : 'Show element'}
                        onClick={(ev) => (ev.stopPropagation(), api.toggleEl(s.id, e.id))}
                      >
                        {e.visible ? '◉' : '○'}
                      </button>
                    </div>
                  ))}
                  <div className="add-el">
                    <button className="link" onClick={() => setMenu(!menu)}>+ Add an element</button>
                    {menu && (
                      <div className="pop">
                        {s.els.filter((e) => !e.visible).map((e) => (
                          <button key={e.id} onClick={() => (api.toggleEl(s.id, e.id), setMenu(false))}>
                            Show {elLabel(e)}
                          </button>
                        ))}
                        <button onClick={() => (setMenu(false), onBrowse())}>Browse all elements…</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {hidden.length > 0 && (
        <>
          <h6 className="caps">Hidden from your website</h6>
          <div className="hidden-list">
            {hidden.map((s) => (
              <div key={s.id} className="hid">
                <span>{s.name}</span>
                <button className="pill-sm" onClick={() => api.setVisible(s.id, true)}>Show</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export const LIB_VARS = { '--bg': '#0f2f2a', '--bg2': '#143c35', '--accent': '#d9c27a', '--ink': '#f3e9d2', '--line': 'rgba(217,194,122,.55)' } as React.CSSProperties

export function Thumb({ item }: { item: LibItem }) {
  switch (item.type) {
    case 'garland': return <div className="thumb wide"><Garland variant={item.variant ?? 'papel'} /></div>
    case 'monogram': return <div className="thumb"><span className="monogram sm">A · R</span></div>
    case 'countdown': return <div className="thumb"><span className="thumb-text">456 days</span></div>
    case 'map': return <div className="thumb"><MapArt label="" /></div>
    case 'dresscode': return <div className="thumb"><span className="dress-box sm">Dress code</span></div>
    case 'text': return <div className="thumb"><span className="thumb-text big">Aa</span></div>
    case 'sketch': return <div className="thumb sk"><Sketch variant={item.variant ?? 'cactus'} /></div>
    default: return null
  }
}

function Tile({ item, state, api }: { item: LibItem; state: AppState; api: Api }) {
  return (
    <button
      className="tile"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(ADD_MIME, item.key)
        e.dataTransfer.setData('text/plain', 'add|' + item.key)
        e.dataTransfer.effectAllowed = 'copy'
      }}
      onClick={() => api.addEl(state.selectedId, item.key)}
      title={`Add ${item.label} to the selected page`}
    >
      <Thumb item={item} />
      <span>{item.label}</span>
    </button>
  )
}

function Add({ state, api }: { state: AppState; api: Api }) {
  const hidden = state.sections.filter((s) => !s.visible)
  const sel = state.sections.find((s) => s.id === state.selectedId)
  return (
    <div className="scroll" style={LIB_VARS}>
      <p className="hint">Drag onto a page, or tap to add{sel ? ` to ${sel.name}` : ''}.</p>
      <div className="tiles">
        {LIBRARY.map((it) => <Tile key={it.key} item={it} state={state} api={api} />)}
      </div>

      <h3 className="lib-h">Sketches</h3>
      <p className="hint tight">Line art that takes the page colour.</p>
      <div className="tiles">
        {SKETCHES.map((it) => <Tile key={it.key} item={it} state={state} api={api} />)}
      </div>

      <h3 className="lib-h">Events</h3>
      <button className="btn wide" onClick={() => api.addEvent()}>+ New custom event</button>
      {hidden.map((s: Section) => (
        <div key={s.id} className="hid">
          <span>{s.name}</span>
          <button className="pill-sm" onClick={() => api.setVisible(s.id, true)}>Add</button>
        </div>
      ))}
    </div>
  )
}

function Photos({ state, api }: { state: AppState; api: Api }) {
  const sel = state.sections.find((s) => s.id === state.selectedId) ?? state.sections[0]
  return (
    <div className="scroll">
      <p className="hint">Photo for “{sel.name}”</p>
      <div className="photo-grid">
        {PHOTO_ART.map((p) => (
          <button key={p.id} className={`ph ${sel.photo === p.id ? 'on' : ''}`} onClick={() => api.patch(sel.id, { photo: p.id })}>
            <div className="ph-art" style={{ '--bg': '#0f2f2a', '--bg2': '#143c35', '--accent': '#d9c27a', '--ink': '#f3e9d2' } as React.CSSProperties}>
              <PhotoArt src={p.id} />
            </div>
            <span>{p.label}</span>
          </button>
        ))}
      </div>
      <label className="btn wide upload">
        Upload your own
        <input
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (!f) return
            const r = new FileReader()
            r.onload = () => api.patch(sel.id, { photo: String(r.result) })
            r.readAsDataURL(f)
          }}
        />
      </label>
    </div>
  )
}

function Templates({ state, api }: { state: AppState; api: Api }) {
  const [view, setView] = useState<string | null>(null)
  const all = useTemplates()
  const current = api.templateId()
  return (
    <div className="scroll">
      <p className="hint">Your details stay when you switch.</p>
      {all.map((t) => (
        <TemplateCard key={t.id} t={t} on={t.id === current} useLabel="Use this template" onLabel="In use" disableOn
          onUse={() => api.applyTemplate(t.id)} onView={() => setView(t.id)} />
      ))}
      {view && <TemplatePreview tplId={view} state={state} api={api} onClose={() => setView(null)} />}
    </div>
  )
}
