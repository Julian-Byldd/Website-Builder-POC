'use client'
import { useState } from 'react'
import { FUNCTION_THEMES, TONE_LABEL, themeOf } from '../data'
import type { Tone } from '../types'
import { PhotoArt } from './PhotoArt'
import { TemplateThumb } from './TemplateParts'

/** Website settings panel, shared by the main editor and the Puck prototype so they stay identical. */
export interface Row { id: string; name: string; themeId: string }

export function SettingsPanel({ template, tone, rows, initialTheme, onBrowse, onTone, onThemeAll, chrome, onChrome }: {
  template: string; tone: Tone | null; rows: Row[]; initialTheme?: string | null; onBrowse: () => void; onTone: (t: Tone) => void; onThemeAll: (themeId: string) => void
  chrome?: Record<string, string>; onChrome?: (k: string, v: string) => void
}) {
  const [all, setAll] = useState(false)
  const current = themeOf(template)
  return (
    <aside className="right">
      <div className="scroll ws">
        <p className="caps2">Website settings</p>
        <h3 className="ws-title">Your whole website</h3>
        <p className="ws-sub">Changes here apply to every page</p>

        <p className="ws-label">Template</p>
        <div className="ws-tpl">
          <div className="ws-thumb"><TemplateThumb id={current.id} /></div>
          <div>
            <b>{current.name}</b>
            <small>{current.category}</small>
          </div>
        </div>
        <button className="ws-btn" onClick={onBrowse}>Browse templates</button>

        <p className="ws-label">Function themes</p>
        <button className="ws-btn" onClick={() => setAll(true)}>Use one theme for all events</button>

        <p className="ws-label">Invitation tone</p>
        <div className="ws-tone">
          {(Object.keys(TONE_LABEL) as Tone[]).map((t) => (
            <button key={t} className={tone === t ? 'on' : ''} onClick={() => onTone(t)}>{TONE_LABEL[t]}</button>
          ))}
        </div>
        <p className="ws-note">Rewrites the welcome on every page in this voice.</p>
        {onChrome && (
          <div id="ws-chrome">
            <p className="ws-label">Menu, RSVP section &amp; footer</p>
            {([
              ['navRsvp', 'Menu RSVP button', 'RSVP'],
              ['rsvpEyebrow', 'RSVP section · small line', 'Kindly reply'],
              ['rsvpTitle', 'RSVP section · heading', 'Will you celebrate with us?'],
              ['rsvpMeta', 'RSVP section · text', 'One reply covers every celebration you’re invited to.'],
              ['rsvpButton', 'RSVP section · button', 'RSVP'],
              ['footerMain', 'Footer · main line', 'Made with love by …'],
              ['footerLine', 'Footer · small line', 'Made with love'],
            ] as const).map(([k, l, ph]) => (
              <label key={k} className="ws-field"><span>{l}</span><input className="input" value={chrome?.[k] ?? ''} placeholder={ph} onChange={(e) => onChrome(k, e.target.value)} /></label>
            ))}
            <p className="ws-note">Leave a box empty to use the template’s wording.</p>
          </div>
        )}
      </div>
      {all && <ThemeAllModal initial={initialTheme ?? undefined} rows={rows} onApply={onThemeAll} onClose={() => setAll(false)} />}
    </aside>
  )
}

export function ThemeAllModal({ initial, rows, onApply, onClose }: { initial?: string; rows: Row[]; onApply: (themeId: string) => void; onClose: () => void }) {
  const [id, setId] = useState(initial ?? FUNCTION_THEMES[0].id)
  const t = themeOf(id)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal small" onClick={(e) => e.stopPropagation()}>
        <div className="modal-body">
          <p className="caps">One theme for all events</p>
          <h2 className="modal-h">Use {t.name} for every event?</h2>
          <p className="note">All {rows.length} function pages will use this theme’s colours, type and décor. You can still change any single event afterwards.</p>
          <div className="theme-card box">
            <div className="pv-thumb" style={t.vars as React.CSSProperties}><PhotoArt src={t.photo ?? 'arch'} /></div>
            <div>
              <b>{t.name}</b>
              <small>{t.blurb}</small>
              <div className="dots">{t.swatch.slice(0, 3).map((c) => <i key={c} style={{ background: c }} />)}</div>
            </div>
          </div>
          <p className="label">Theme to use everywhere</p>
          <select className="select" value={id} onChange={(e) => setId(e.target.value)}>
            {FUNCTION_THEMES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <p className="label">What changes</p>
          <div className="chg">
            {rows.map((e) => (
              <div key={e.id}><span>{e.name}</span><em>{e.themeId === id ? `Already ${t.name}` : `${themeOf(e.themeId).name} → ${t.name}`}</em></div>
            ))}
          </div>
        </div>
        <div className="modal-foot">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn light" onClick={() => { onApply(id); onClose() }}>Apply to all {rows.length} events</button>
        </div>
      </div>
    </div>
  )
}
