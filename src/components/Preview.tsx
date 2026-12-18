import { ROOT_DOMAIN } from '../domain'
import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { themeOf } from '../data'
import { contrast } from '../color'
import { useNow, useReorder } from '../hooks'
import { ADD_MIME } from '../data'
import { elLabel } from '../types'
import type { El, Section } from '../types'
import { Garland, MapArt, Sketch, ThemeDeco } from './Decor'
import { PhotoArt } from './PhotoArt'
import { SiteNav } from './SiteNav'
import { initialsOf } from '../details'

const noop = () => {}
const DAY = 86_400_000
const fmtDate = (iso: string) =>
  new Date(iso + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

interface Props {
  sections: Section[]
  selectedId: string
  elSelected: string | null
  device: 'desktop' | 'mobile'
  onSelect: (id: string, el?: string | null) => void
  onAdd: (secId: string, key: string) => void
  onMove: (from: string, to: string) => void
  onShift: (id: string, dir: -1 | 1) => void
  onHide: (id: string) => void
  onPatch: (id: string, p: Partial<Section>) => void
  onPatchEl: (secId: string, id: string, p: Partial<El>) => void
  readOnly?: boolean
  memories?: string[]
  idp?: string
}

export function Preview({ sections, selectedId, elSelected, device, onSelect, onMove, onShift, onHide, onAdd, onPatch, onPatchEl, readOnly, idp = 'sec-', memories = [] }: Props) {
  const [addOver, setAddOver] = useState<string | null>(null)
  const now = useNow()
  const reorder = useReorder('sec', onMove)
  const visible = sections.filter((s) => s.visible)
  const events = visible.filter((s) => s.kind === 'event')
  const home = sections.find((s) => s.kind === 'home')
  const homeTheme = themeOf(home?.themeId ?? 'rajwada')

  return (
    <div className={`canvas ${readOnly ? 'ro' : ''}`}>
      <div className={`frame ${device}`}>
        <SiteNav
          style={homeTheme.vars as CSSProperties}
          mono={initialsOf(home?.title ?? '')}
          links={visible.filter((s) => s.inMenu).map((s) => ({ id: s.id, name: s.name, href: readOnly ? `#${idp}${s.id}` : undefined }))}
          onPick={(id) => !readOnly && onSelect(id)}
        />

        {visible.map((s, i) => {
          const isHome = s.kind === 'home'
          return (
            <div
              key={s.id}
              className={`sec-wrap ${selectedId === s.id ? 'selected' : ''} ${reorder.over === s.id ? 'drop' : ''} ${addOver === s.id ? 'add-drop' : ''} ${reorder.dragging === s.id ? 'dragging' : ''}`}
              onClick={() => onSelect(s.id)}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes(ADD_MIME)) {
                  e.preventDefault()
                  setAddOver(s.id)
                } else if (!isHome) reorder.dropProps(s.id).onDragOver(e)
              }}
              onDragLeave={() => setAddOver((o) => (o === s.id ? null : o))}
              onDrop={(e) => {
                const key = e.dataTransfer.getData(ADD_MIME)
                setAddOver(null)
                if (key) {
                  e.preventDefault()
                  onAdd(s.id, key)
                } else if (!isHome) reorder.dropProps(s.id).onDrop(e)
              }}
            >
              {selectedId === s.id && (
                <div className="sec-toolbar" onClick={(e) => e.stopPropagation()}>
                  <span className="tb-name">{s.name}</span>
                  {!isHome && (
                    <>
                      <span className="tb-btn grab" title="Drag to reorder" {...reorder.dragProps(s.id)}>⠿ Drag</span>
                      <button className="tb-btn" disabled={i <= 1} onClick={() => onShift(s.id, -1)} title="Move up">↑</button>
                      <button className="tb-btn" disabled={i === visible.length - 1} onClick={() => onShift(s.id, 1)} title="Move down">↓</button>
                      <button className="tb-btn" onClick={() => onHide(s.id)} title="Hide from website">Hide</button>
                    </>
                  )}
                </div>
              )}
              <SectionView idp={idp} s={s} events={events} names={home?.title ?? ''} onPatch={onPatch} onPatchEl={onPatchEl} now={now} elSelected={selectedId === s.id ? elSelected : null} onSelect={readOnly ? noop : onSelect} />
            </div>
          )
        })}

        {memories.length > 0 && (
          <section className="sec memories" style={homeTheme.vars as CSSProperties}>
            <p className="eyebrow">Our memories</p>
            <div className="mem-grid">
              {memories.map((m, i) => (
                <img key={i} src={m} alt="" />
              ))}
            </div>
          </section>
        )}

        <section className="sec rsvp-block" style={homeTheme.vars as CSSProperties}>
          <p className="eyebrow">Kindly reply by 11 Jan 2027</p>
          <h2 className="title sz-m">Will you celebrate with us?</h2>
          <p className="meta">One reply covers every celebration you’re invited to.</p>
          <span className="btn-rsvp pink">RSVP</span>
        </section>

        <footer className="site-foot" style={homeTheme.vars as CSSProperties}>
          <span className="mono">A &amp; A</span>
          <p>Made with love · {ROOT_DOMAIN}</p>
        </footer>
      </div>
    </div>
  )
}

function SectionView({
  s, events, names, now, elSelected, onSelect, onPatch, onPatchEl, idp,
}: { idp: string; s: Section; events: Section[]; names: string; now: number; elSelected: string | null; onSelect: Props['onSelect']; onPatch: Props['onPatch']; onPatchEl: Props['onPatchEl'] }) {
  const theme = themeOf(s.themeId)
  const els = s.els.filter((e) => e.visible)
  const hasPhoto = els.some((e) => e.type === 'photo') && s.layout !== 'text'
  const textEls = els.filter((e) => e.type !== 'photo')

  const wrap = (el: El, node: ReactNode) => (
    <div
      key={el.id}
      className={`el el-${el.type} ${elSelected === el.id ? 'el-sel' : ''} ${el.bg && el.bg !== 'none' ? 'el-boxed' : ''}`}
      data-align={el.align}
      style={elStyle(el, s.align)}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(s.id, el.id)
      }}
    >
      {elSelected === el.id && (
        <span className="el-tag">{elLabel(el)}{['heading', 'welcome', 'text'].includes(el.type) ? ' · click text to edit' : ''}</span>
      )}
      {node}
    </div>
  )
  const editing = (el: El) => elSelected === el.id

  const target = s.kind === 'home' ? events.length && new Date(events[0].date + 'T00:00').getTime() : new Date(s.date + 'T00:00').getTime()
  const diff = Math.max(0, (target || 0) - now)

  const render = (el: El) => {
    const type = el.type
    switch (type) {
      case 'heading':
        return wrap(
          el,
          <>
            <Editable as="p" className="eyebrow" active={editing(el)} value={s.eyebrow} onCommit={(v) => onPatch(s.id, { eyebrow: v })} />
            <Editable as="h2" className={`title sz-${s.headingSize}`} active={editing(el)} value={s.title} onCommit={(v) => onPatch(s.id, { title: v })} />
          </>,
        )
      case 'details':
        if (s.kind === 'home') {
          const ds = events.map((e) => e.date).filter(Boolean).sort()
          const a = s.date || ds[0]
          const b = s.dateEnd || ds[ds.length - 1]
          return wrap(el, <p className="meta">{[a ? `${fmtDate(a)} – ${fmtDate(b ?? a)}` : '', (s.venue ?? '').trim()].filter(Boolean).join(' · ')}</p>)
        }
        return wrap(
          el,
          <dl className="details">
            <div><dt>Date</dt><dd>{fmtDate(s.date)}</dd></div>
            <div><dt>Time</dt><dd>{s.time}</dd></div>
            <div><dt>Venue</dt><dd>{s.venue}</dd></div>
            {s.dress && <div><dt>Dress code</dt><dd>{s.dress}</dd></div>}
          </dl>,
        )
      case 'welcome':
        return wrap(el, <Editable as="p" className="welcome" active={editing(el)} value={s.welcome} onCommit={(v) => onPatch(s.id, { welcome: v })} />)
      case 'countdown': {
        if (el.variant === 'days') {
          const d = Math.ceil(diff / DAY)
          return wrap(el, <span className="days-box">{d} days to go</span>)
        }
        if (s.kind === 'home') {
          const ds = events.map((e) => new Date(e.date + 'T00:00').getTime()).sort()
          const nights = ds.length ? Math.round((ds[ds.length - 1] - ds[0]) / DAY) : 0
          return wrap(
            el,
            <div className="stats">
              <Stat n={Math.ceil(diff / DAY)} l="Days" />
              <Stat n={events.length} l="Functions" />
              <Stat n={nights} l="Nights" />
            </div>,
          )
        }
        return wrap(
          el,
          <div className="stats">
            <Stat n={Math.floor(diff / DAY)} l="Days" />
            <Stat n={Math.floor((diff % DAY) / 3_600_000)} l="Hours" />
            <Stat n={Math.floor((diff % 3_600_000) / 60_000)} l="Mins" />
          </div>,
        )
      }
      case 'rsvp':
        return wrap(el, <span className="btn-rsvp">RSVP for {s.kind === 'home' ? 'the wedding' : s.name}</span>)
      case 'garland':
        return wrap(el, <Garland variant={el.variant ?? 'papel'} />)
      case 'monogram': {
        const ini = names.split(/&|\band\b/i).map((p) => p.trim()[0]?.toUpperCase() ?? '').filter(Boolean)
        return wrap(el, <span className="monogram">{(ini.length ? ini : ['A', 'A']).join(' · ')}</span>)
      }
      case 'map':
        return wrap(el, <MapArt label={s.venue} />)
      case 'dresscode':
        return wrap(el, <span className="dress-box">Dress code: {s.dress || 'Anything goes'}</span>)
      case 'text':
        return wrap(el, <Editable as="p" className="welcome free" active={editing(el)} value={el.text ?? ''} onCommit={(v) => onPatchEl(s.id, el.id, { text: v })} />)
      case 'sketch':
        return wrap(el, <Sketch variant={el.variant ?? 'cactus'} />)
      default:
        return null
    }
  }

  const style: CSSProperties = { ...(theme.vars as CSSProperties) }
  if (s.bgMode === 'colour') {
    const ink = contrast(s.bgColour)
    Object.assign(style, { '--bg': s.bgColour, '--bg2': s.bgColour, '--ink': ink, '--muted': ink, '--accent-ink': s.bgColour })
  }
  return (
    <section
      id={`${idp}${s.id}`}
      data-theme={s.themeId}
      className="sec"
      style={style}
      data-layout={hasPhoto ? s.layout : 'text'}
      data-align={s.align}
      data-spacing={s.spacing}
      data-bg={s.bgMode === 'theme' ? s.bg : 'theme'} data-photo-shape={theme.style?.photoShape} data-frame={theme.style?.frame} data-divider={theme.style?.divider} data-button={theme.style?.button} data-title={theme.style?.title} data-pattern={theme.style?.pattern}
    >
      {s.bgMode === 'image' && (
        <div className="sec-bgimg">
          <PhotoArt src={s.bgImage} />
        </div>
      )}
      <ThemeDeco themeId={s.themeId} bgMode={s.bgMode} />
      <div className="sec-inner">
        {hasPhoto && (
          <div
            className={`sec-photo el el-photo ${elSelected === 'photo' ? 'el-sel' : ''}`}
            onClick={(e) => {
              e.stopPropagation()
              onSelect(s.id, 'photo')
            }}
          >
            {elSelected === 'photo' && <span className="el-tag">Photo</span>}
            <PhotoArt src={s.photo} />
          </div>
        )}
        <div className="sec-text">{textEls.map((e) => render(e))}</div>
      </div>
    </section>
  )
}

const WIDTH = { full: '100%', wide: '75%', half: '50%' } as const
const GAP = { none: 0, compact: 6, comfortable: 18, airy: 40 } as const

/** Per-element style: alignment (left/centre/right), width, vertical spacing and background. */
function elStyle(el: El, secAlign: 'left' | 'center'): CSSProperties {
  const st: CSSProperties = {}
  const align = el.align ?? secAlign
  if (el.align) st.textAlign = el.align
  if (el.width && el.width !== 'full') {
    st.width = WIDTH[el.width]
    st.marginLeft = align === 'left' ? 0 : 'auto'
    st.marginRight = align === 'right' ? 0 : align === 'center' ? 'auto' : 'auto'
  }
  if (el.spacing) {
    st.marginTop = GAP[el.spacing]
    st.marginBottom = GAP[el.spacing]
  }
  if (el.bg === 'soft') st.background = 'color-mix(in srgb, var(--ink) 9%, transparent)'
  if (el.bg === 'accent') (st.background = 'var(--accent)'), (st.color = 'var(--accent-ink)')
  if (el.bg === 'colour') {
    const c = el.bgColour ?? '#d9c27a'
    ;(st.background = c), (st.color = contrast(c))
  }
  return st
}

/** Text that becomes editable in place once its element is selected. */
function Editable({ as: Tag, className, value, active, onCommit }: { as: 'p' | 'h2'; className: string; value: string; active: boolean; onCommit: (v: string) => void }) {
  return (
    <Tag
      className={`${className} ${active ? 'editable' : ''}`}
      contentEditable={active}
      suppressContentEditableWarning
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const v = e.currentTarget.innerText.replace(/\n+$/, '')
        if (v !== value) onCommit(v)
      }}
    >
      {value}
    </Tag>
  )
}

const Stat = ({ n, l }: { n: number; l: string }) => (
  <div className="stat">
    <b>{n}</b>
    <span>{l}</span>
  </div>
)
