import { useState } from 'react'
import { FUNCTION_THEMES, INVITE_LABEL, PHOTO_ART, THEMES, TONE_LABEL, TONE_NOTE, themeOf } from '../data'
import type { Theme, Tone } from '../types'
import { elLabel } from '../types'
import type { Align, Background, BgMode, El, ElAlign, ElBg, ElSpacing, ElWidth, HeadingSize, Invite, Layout, Section, Spacing } from '../types'
import type { Api } from '../App'
import { PhotoArt } from './PhotoArt'
import { TemplateThumb } from './TemplateParts'

function Group({ title, children, open = true }: { title: string; children: React.ReactNode; open?: boolean }) {
  const [o, setO] = useState(open)
  return (
    <div className="grp">
      <button className="grp-h" onClick={() => setO(!o)}>
        <span>{o ? '▾' : '▸'}</span> {title}
      </button>
      {o && <div className="grp-b">{children}</div>}
    </div>
  )
}

function Chips<T extends string>({ value, opts, onChange, cols }: { value: T; opts: [T, string][]; onChange: (v: T) => void; cols?: number }) {
  return (
    <div className="chips" style={cols ? { gridTemplateColumns: `repeat(${cols}, 1fr)` } : undefined}>
      {opts.map(([v, l]) => (
        <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  )
}

const LAYOUTS: [Layout, string][] = [
  ['right', 'Photo right'],
  ['left', 'Photo left'],
  ['top', 'Photo on top'],
  ['behind', 'Photo behind'],
  ['text', 'Text only'],
]

function Upload({ onPick, label = 'Upload your own' }: { onPick: (url: string) => void; label?: string }) {
  return (
    <label className="btn wide upload" style={{ marginTop: 10 }}>
      {label}
      <input type="file" accept="image/*" hidden onChange={(e) => {
        const f = e.target.files?.[0]
        if (!f) return
        const r = new FileReader()
        r.onload = () => onPick(String(r.result))
        r.readAsDataURL(f)
      }} />
    </label>
  )
}

const CORE = ['heading', 'welcome', 'details', 'photo', 'countdown', 'rsvp']

function ElementPanel({ s, el, api }: { s: Section; el: El; api: Api }) {
  const isCore = el.id === el.type && CORE.includes(el.type)
  const pe = (p: Partial<El>) => api.patchEl(s.id, el.id, p)
  return (
    <aside className="right">
      <div className="scroll">
        <p className="caps">Element</p>
        <h3 className="ps-title">{elLabel(el)}</h3>
        <small className="crumb">{s.name} › {elLabel(el)}</small>
        <button className="link back" onClick={() => api.select(s.id, null)}>← Page settings</button>

        {s.kind === 'home' && ['heading', 'details'].includes(el.type) && (
          <>
            <label className="fld">Small heading<input value={s.eyebrow} onChange={(e) => api.patch(s.id, { eyebrow: e.target.value })} /></label>
            <label className="fld">Names<input value={s.title} onChange={(e) => api.patch(s.id, { title: e.target.value })} /></label>
            <label className="fld">Location<input value={s.venue} onChange={(e) => api.patch(s.id, { venue: e.target.value })} /></label>
            <div className="two">
              <label className="fld">Start date<input type="date" value={s.date} onChange={(e) => api.patch(s.id, { date: e.target.value })} /></label>
              <label className="fld">End date<input type="date" value={s.dateEnd} onChange={(e) => api.patch(s.id, { dateEnd: e.target.value })} /></label>
            </div>
            <p className="note">Leave the dates empty to use your events (first to last). You can also click the text in the preview to edit it.</p>
            {(s.date || s.dateEnd) && <button className="btn wide" onClick={() => api.patch(s.id, { date: '', dateEnd: '' })}>Use event dates</button>}
          </>
        )}
        {el.type === 'photo' && (
          <>
            <p className="label">Photo</p>
            <Chips value={s.photo.startsWith('data:') ? '' : s.photo} cols={2} opts={PHOTO_ART.map((p) => [p.id, p.label] as [string, string])} onChange={(v) => api.patch(s.id, { photo: v })} />
            <Upload onPick={(u) => api.patch(s.id, { photo: u })} />
            <p className="label">Placement</p>
            <Chips<Layout> value={s.layout} opts={LAYOUTS} cols={3} onChange={(v) => api.patch(s.id, { layout: v })} />
          </>
        )}
        {el.type === 'text' && (
          <label className="fld">Text<textarea rows={5} value={el.text ?? ''} onChange={(e) => pe({ text: e.target.value })} /></label>
        )}
        {el.type === 'sketch' && (
          <>
            <p className="label">Sketch</p>
            <Chips value={el.variant ?? 'cactus'} cols={3}
              opts={['cactus', 'marigold', 'paisley', 'moon', 'mandap', 'chandelier'].map((v) => [v, v[0].toUpperCase() + v.slice(1)] as [string, string])}
              onChange={(v) => pe({ variant: v })} />
          </>
        )}
        {el.type === 'garland' && (
          <>
            <p className="label">Style</p>
            <Chips value={el.variant ?? 'papel'} cols={2} opts={[['papel', 'Papel picado'], ['marigold', 'Marigold']]} onChange={(v) => pe({ variant: v })} />
          </>
        )}
        {el.type === 'dresscode' && (
          <label className="fld">Dress code<input value={s.dress} onChange={(e) => api.patch(s.id, { dress: e.target.value })} /></label>
        )}
        {el.type === 'map' && (
          <label className="fld">Venue<input value={s.venue} onChange={(e) => api.patch(s.id, { venue: e.target.value })} /></label>
        )}
        {el.type === 'countdown' && el.variant === 'days' && <p className="note">Counts down to {s.kind === 'home' ? 'the first event' : s.date}.</p>}
        {el.type === 'monogram' && <p className="note">Initials come from the names on your cover.</p>}
        {s.kind !== 'home' && ['heading', 'welcome', 'details'].includes(el.type) && <p className="note">Edit the wording under Page settings › Content.</p>}

        {el.type !== 'photo' && (
          <>
            <h6 className="caps">Position &amp; style</h6>
            <p className="label first">Alignment</p>
            <Chips<ElAlign | 'inherit'> value={el.align ?? 'inherit'} cols={4}
              opts={[['inherit', 'Page'], ['left', 'Left'], ['center', 'Centre'], ['right', 'Right']]}
              onChange={(v) => pe({ align: v === 'inherit' ? undefined : v })} />
            <p className="label">Width</p>
            <Chips<ElWidth> value={el.width ?? 'full'} cols={3} opts={[['full', 'Full'], ['wide', 'Wide'], ['half', 'Half']]} onChange={(v) => pe({ width: v })} />
            <p className="note">Narrow an element, then align it left, centre or right to move it across the page.</p>
            <p className="label">Spacing</p>
            <Chips<ElSpacing | 'inherit'> value={el.spacing ?? 'inherit'} cols={3}
              opts={[['inherit', 'Default'], ['none', 'None'], ['compact', 'Compact'], ['comfortable', 'Comfortable'], ['airy', 'Airy']]}
              onChange={(v) => pe({ spacing: v === 'inherit' ? undefined : v })} />
            <p className="label">Background</p>
            <Chips<ElBg> value={el.bg ?? 'none'} cols={4} opts={[['none', 'None'], ['soft', 'Soft'], ['accent', 'Accent'], ['colour', 'Colour']]} onChange={(v) => pe({ bg: v })} />
            {el.bg === 'colour' && (
              <label className="fld colour-fld">Colour
                <input type="color" value={el.bgColour ?? '#d9c27a'} onChange={(e) => pe({ bgColour: e.target.value })} />
              </label>
            )}
            <button className="btn wide" style={{ marginTop: 12 }}
              onClick={() => pe({ align: undefined, width: undefined, spacing: undefined, bg: undefined, bgColour: undefined })}>
              Reset element style
            </button>
          </>
        )}

        <p className="note boxed">This element takes its colours from the page theme.</p>
        {isCore ? (
          <button className="btn wide" onClick={() => api.toggleEl(s.id, el.id)}>{el.visible ? `Hide from ${s.name}` : `Show in ${s.name}`}</button>
        ) : (
          <button className="btn wide" onClick={() => api.removeEl(s.id, el.id)}>Remove from {s.name}</button>
        )}
      </div>
    </aside>
  )
}

export function RightPanel({ s, api, elId, settings, onBrowse }: { s: Section; api: Api; elId: string | null; settings?: boolean; onBrowse: () => void }) {
  if (settings) return <SettingsPanel api={api} onBrowse={onBrowse} />
  const el = elId ? s.els.find((e) => e.id === elId) : undefined
  if (el) return <ElementPanel s={s} el={el} api={api} />
  return <PagePanel s={s} api={api} />
}

function PagePanel({ s, api }: { s: Section; api: Api }) {
  const p = (patch: Partial<Section>) => api.patch(s.id, patch)
  const theme = themeOf(s.themeId)
  const [themes, setThemes] = useState(false)
  const isEvent = s.kind === 'event'

  return (
    <aside className="right">
      <div className="scroll">
        <p className="caps">Page settings</p>
        <h3 className="ps-title">{s.name}</h3>
        <small className="crumb">{isEvent ? `Events › ${s.name}` : 'Home'}</small>

        <Group title="Theme">
          <div className="theme-card">
            <div className="sw big">{theme.swatch.map((c) => <i key={c} style={{ background: c }} />)}</div>
            <div>
              <b>{theme.name}</b>
              <small>{theme.blurb}</small>
            </div>
          </div>
          <button className="btn wide" onClick={() => setThemes(!themes)}>Preview other themes</button>
          {themes && (
            <div className="theme-list">
              {FUNCTION_THEMES.map((t) => (
                <button key={t.id} className={`tpl ${t.id === s.themeId ? 'on' : ''}`} onClick={() => p({ themeId: t.id })}>
                  <ThemeSample t={t} />
                  <b>{t.name}</b>
                  <small>{t.blurb}</small>
                </button>
              ))}
            </div>
          )}
          <p className="note">Only changes {s.kind === 'home' ? 'the cover' : `the ${s.name}`}.</p>
        </Group>

        <Group title="Content">
          <label className="fld">Small heading<input value={s.eyebrow} onChange={(e) => p({ eyebrow: e.target.value })} /></label>
          <label className="fld">Title<input value={s.title} onChange={(e) => p({ title: e.target.value })} /></label>
          <label className="fld">{s.kind === 'home' ? 'Welcome message' : 'Welcome text'}<textarea rows={4} value={s.welcome} onChange={(e) => p({ welcome: e.target.value })} /></label>
          {isEvent ? (
            <>
              <div className="two">
                <label className="fld">Date<input type="date" value={s.date} onChange={(e) => p({ date: e.target.value })} /></label>
                <label className="fld">Time<input value={s.time} onChange={(e) => p({ time: e.target.value })} /></label>
              </div>
              <label className="fld">Venue<input value={s.venue} onChange={(e) => p({ venue: e.target.value })} /></label>
              <label className="fld">Dress code<input value={s.dress} onChange={(e) => p({ dress: e.target.value })} /></label>
            </>
          ) : (
            <label className="fld">Location<input value={s.venue} onChange={(e) => p({ venue: e.target.value })} /></label>
          )}
        </Group>

        <Group title="Layout">
          <Chips<Layout> value={s.layout} opts={LAYOUTS} cols={3} onChange={(v) => p({ layout: v })} />
          <p className="label">Alignment</p>
          <Chips<Align> value={s.align} opts={[['left', 'Left'], ['center', 'Centre']]} cols={2} onChange={(v) => p({ align: v })} />
          <p className="label">Spacing</p>
          <Chips<Spacing> value={s.spacing} opts={[['compact', 'Compact'], ['comfortable', 'Comfortable'], ['airy', 'Airy']]} cols={3} onChange={(v) => p({ spacing: v })} />
          <p className="label">Heading size</p>
          <Chips<HeadingSize> value={s.headingSize} opts={[['s', 'Small'], ['m', 'Medium'], ['l', 'Large']]} cols={3} onChange={(v) => p({ headingSize: v })} />
        </Group>

        <Group title="Background">
          <Chips<BgMode> value={s.bgMode} cols={3} opts={[['theme', 'Theme'], ['colour', 'Colour'], ['image', 'Image']]} onChange={(v) => p({ bgMode: v })} />
          {s.bgMode === 'theme' && (
            <>
              <div className="info-box">Uses the background from the theme.</div>
              <p className="label">Theme style</p>
              <Chips<Background> value={s.bg} cols={4} opts={[['theme', 'Default'], ['pattern', 'Pattern'], ['plain', 'Plain'], ['accent', 'Accent']]} onChange={(v) => p({ bg: v })} />
            </>
          )}
          {s.bgMode === 'colour' && (
            <label className="fld colour-fld">Background colour
              <input type="color" value={s.bgColour} onChange={(e) => p({ bgColour: e.target.value })} />
            </label>
          )}
          {s.bgMode === 'image' && (
            <>
              <p className="label">Image</p>
              <Chips value={s.bgImage.startsWith('data:') ? '' : s.bgImage} cols={2} opts={PHOTO_ART.map((x) => [x.id, x.label] as [string, string])} onChange={(v) => p({ bgImage: v })} />
              <Upload onPick={(u) => p({ bgImage: u })} />
            </>
          )}
        </Group>

        <Group title="Reuse this style">
          <p className="label first">Copy layout, background and type to</p>
          <select className="select" value="" onChange={(e) => e.target.value && api.copyStyle(s.id, e.target.value)}>
            <option value="">Choose a function…</option>
            <option value="all">All events</option>
            {api.events().filter((x) => x.id !== s.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <button className="btn wide ghost" style={{ marginTop: 12 }} onClick={() => api.resetStyle(s.id)}>Reset to the theme’s style</button>
        </Group>

        <Group title="Visibility">
          <p className="label first">Invited by default</p>
          <select className="select" value={s.invite} onChange={(e) => p({ invite: e.target.value as Invite })}>
            {(Object.keys(INVITE_LABEL) as Invite[]).map((k) => <option key={k} value={k}>{INVITE_LABEL[k]}</option>)}
          </select>
          <div className="info-box">
            {api.households(s.id, s.invite)} households invited.
            <br />
            <a className="link-inline" onClick={() => alert('Guest management is part of the Guests & memories step (not built in this POC).')}>Manage guests</a>
          </div>
          {isEvent && (
            <>
              <label className="check"><input type="checkbox" checked={s.inMenu} onChange={(e) => p({ inMenu: e.target.checked })} /> Show in menu</label>
              <button className="btn wide" onClick={() => api.setVisible(s.id, false)}>Hide this page</button>
              <button className="btn wide danger" onClick={() => api.remove(s.id)}>Delete event</button>
            </>
          )}
          {!isEvent && <p className="note">The cover is always visible.</p>}
        </Group>
      </div>
    </aside>
  )
}

function SettingsPanel({ api, onBrowse }: { api: Api; onBrowse: () => void }) {
  const [all, setAll] = useState(false)
  const current = themeOf(api.templateId())
  const tone = api.tone()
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
            <button key={t} className={tone === t ? 'on' : ''} onClick={() => api.setTone(t)}>{TONE_LABEL[t]}</button>
          ))}
        </div>
        <p className="ws-note">Rewrites the welcome on every page in this voice.</p>
      </div>
      {all && <ThemeAllModal api={api} onClose={() => setAll(false)} />}
    </aside>
  )
}

export function ThemeSample({ t, big }: { t: Theme; big?: boolean }) {
  return (
    <div className={`theme-sample ${big ? 'big' : ''}`} style={t.vars as React.CSSProperties}>
      <small className="ts-eye">IN YOUR WINDOW</small>
      <div className="ts-title">Dinner, toasts, dancing</div>
      {big && <p className="ts-body">Dinner and dancing to follow on the terrace. Black tie.</p>}
      <span className="ts-btn">RSVP</span>
    </div>
  )
}

function ThemeAllModal({ api, onClose }: { api: Api; onClose: () => void }) {
  const [id, setId] = useState(FUNCTION_THEMES[0].id)
  const t = themeOf(id)
  const evs = api.events().filter((e) => e.visible)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal small" onClick={(e) => e.stopPropagation()}>
        <div className="modal-body">
          <p className="caps">One theme for all events</p>
          <h2 className="modal-h">Use {t.name} for every event?</h2>
          <p className="note">All {evs.length} function pages will use this theme’s colours, type and décor. You can still change any single event afterwards.</p>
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
            {evs.map((e) => (
              <div key={e.id}><span>{e.name}</span><em>{e.themeId === id ? `Already ${t.name}` : `${api.themeName(e.themeId)} → ${t.name}`}</em></div>
            ))}
          </div>
        </div>
        <div className="modal-foot">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn light" onClick={() => { api.applyThemeAll(id); onClose() }}>Apply to all {evs.length} events</button>
        </div>
      </div>
    </div>
  )
}
