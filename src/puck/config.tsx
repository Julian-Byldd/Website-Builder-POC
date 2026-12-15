'use client'
import type { CSSProperties, ReactNode } from 'react'
import { usePuck } from '@measured/puck'
import type { Config, Data } from '@measured/puck'
import { ALL_THEMES, PHOTO_ART, SUGGESTED_EVENTS, HOME, themeOf } from '../data'
import { PhotoArt } from '../components/PhotoArt'
import { Garland, MapArt, Sketch, ThemeDeco } from '../components/Decor'
import { contrast } from '../color'
import { SiteNav } from '../components/SiteNav'

/* The markup and class names below mirror components/Preview.tsx so a page looks the same in both editors. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const DAY = 86_400_000
const opts = (a: string[]) => a.map((v) => ({ label: v[0].toUpperCase() + v.slice(1), value: v }))
const fmtDate = (iso: string) => (iso ? new Date(iso + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '')
const GAP: Record<string, number> = { none: 0, compact: 6, comfortable: 18, airy: 40 }
const WIDTH: Record<string, string> = { full: '100%', wide: '75%', half: '50%' }

/** Per-element position and format, same controls as the main editor's element panel. */
const elFields = {
  align: { type: 'radio' as const, label: 'Alignment', options: opts(['left', 'center', 'right']) },
  width: { type: 'radio' as const, options: opts(['full', 'wide', 'half']) },
  spacing: { type: 'radio' as const, options: opts(['none', 'compact', 'comfortable', 'airy']) },
  show: { type: 'radio' as const, label: 'Show on the page', options: [{ label: 'Show', value: 'yes' }, { label: 'Hide', value: 'no' }] },
}
const elDefaults = { align: 'left', width: 'full', spacing: 'comfortable', show: 'yes' }

function El({ p, type, secAlign, children }: { p: any; type: string; secAlign?: string; children: ReactNode }) {
  const align = p.align ?? secAlign ?? 'left'
  const st: CSSProperties = { textAlign: align, marginTop: GAP[p.spacing ?? 'comfortable'], marginBottom: GAP[p.spacing ?? 'comfortable'] }
  if (p.width && p.width !== 'full') {
    st.width = WIDTH[p.width]
    st.marginLeft = align === 'left' ? 0 : 'auto'
    st.marginRight = align === 'right' ? 0 : 'auto'
  }
  const off = p.show === 'no'
  if (off && !p.puck?.isEditing) return null
  return <div className={`el el-${type} ${off ? 'is-off' : ''}`} data-align={align} style={st}>{off && <span className="off-badge">Hidden</span>}{children}</div>
}

function SectionShell({ p, children }: { p: any; children: ReactNode }) {
  const theme = themeOf(p.themeId)
  const off = p.show === 'no'
  if (off && !p.puck?.isEditing) return null
  const hasPhoto = p.layout !== 'text'
  const style: CSSProperties = { ...(theme.vars as CSSProperties) }
  if (p.bgMode === 'colour') {
    const ink = contrast(p.bgColour)
    Object.assign(style, { '--bg': p.bgColour, '--bg2': p.bgColour, '--ink': ink, '--muted': ink, '--accent-ink': p.bgColour })
  }
  return (
    <section className={`sec ${off ? 'is-off' : ''}`} data-theme={p.themeId} data-layout={hasPhoto ? p.layout : 'text'} data-align={p.align} data-spacing={p.spacing} data-bg={p.bgMode === 'theme' || !p.bgMode ? p.bg : 'theme'} style={style}>
      {p.bgMode === 'image' && <div className="sec-bgimg"><PhotoArt src={p.bgImage} /></div>}
      {off && <span className="off-badge">Hidden from your website</span>}
      <ThemeDeco themeId={p.themeId} />
      <div className="sec-inner">
        {hasPhoto && <div className="sec-photo el el-photo"><PhotoArt src={p.photo} /></div>}
        <div className="sec-text">{children}</div>
      </div>
    </section>
  )
}

const sectionFields = {
  themeId: { type: 'select' as const, label: 'Theme', options: ALL_THEMES.map((t) => ({ label: t.name, value: t.id })) },
  layout: { type: 'radio' as const, options: opts(['right', 'left', 'top', 'text']) },
  align: { type: 'radio' as const, options: opts(['left', 'center']) },
  spacing: { type: 'radio' as const, options: opts(['compact', 'comfortable', 'airy']) },
  bgMode: { type: 'radio' as const, label: 'Background', options: opts(['theme', 'colour', 'image']) },
  bg: { type: 'radio' as const, label: 'Theme style (when Background is Theme)', options: [{ label: 'Default', value: 'theme' }, ...opts(['pattern', 'plain', 'accent'])] },
  bgColour: {
    type: 'custom' as const, label: 'Colour (when Background is Colour)',
    render: ({ value, onChange }: any) => <input type="color" value={value || '#1d3b57'} onChange={(e) => onChange(e.target.value)} style={{ width: '100%', height: 36, background: 'none', border: 0 }} />,
  },
  bgImage: { type: 'select' as const, label: 'Image (when Background is Image)', options: PHOTO_ART.map((p) => ({ label: p.label, value: p.id })) },
  photo: { type: 'select' as const, options: PHOTO_ART.map((p) => ({ label: p.label, value: p.id })) },
  reuse: { type: 'custom' as const, label: 'Reuse this style', render: () => <ReuseStyle /> },
  show: { type: 'radio' as const, label: 'Visibility', options: [{ label: 'Show this page', value: 'yes' }, { label: 'Hide this page', value: 'no' }] },
  inMenu: { type: 'radio' as const, label: 'Show in menu', options: [{ label: 'Yes', value: 'yes' }, { label: 'No', value: 'no' }] },
  invite: { type: 'select' as const, label: 'Invited by default', options: [{ label: 'Everyone', value: 'everyone' }, { label: 'Family only', value: 'family' }, { label: 'Friends only', value: 'friends' }, { label: 'Wedding party', value: 'party' }] },
  content: { type: 'slot' as const },
}

const STYLE_KEYS = ['layout', 'align', 'spacing', 'bg', 'bgMode', 'bgColour', 'bgImage'] as const

/** "Reuse this style": copy this page's layout, background and type to other pages, or reset to the theme's style. */
function ReuseStyle() {
  const { appState, dispatch } = usePuck()
  const data = appState.data as any
  const sel = (appState.ui as any).itemSelector as { index: number; zone?: string } | null
  const pages: any[] = data.content
  const from = sel && (!sel.zone || sel.zone === 'default-zone') ? pages[sel.index] : null
  if (!from) return null
  const copy = (to: string) => {
    const style = Object.fromEntries(STYLE_KEYS.map((k) => [k, from.props[k]]))
    const hit = (p: any) => p !== from && p.type === 'Event' && (to === 'all' || p.props.id === to)
    dispatch({ type: 'setData', data: { ...data, content: pages.map((p) => (hit(p) ? { ...p, props: { ...p.props, ...style } } : p)) } } as any)
  }
  const reset = () => {
    const base = from.type === 'Cover' ? { layout: 'text', align: 'left', spacing: 'comfortable' } : { layout: 'right', align: 'left', spacing: 'comfortable' }
    dispatch({ type: 'setData', data: { ...data, content: pages.map((p) => (p === from ? { ...p, props: { ...p.props, ...base, bg: 'theme', bgMode: 'theme' } } : p)) } } as any)
  }
  return (
    <div>
      <p style={{ margin: '0 0 6px', fontSize: 12 }}>Copy layout, background and type to</p>
      <select className="select" value="" onChange={(e) => e.target.value && copy(e.target.value)} style={{ width: '100%' }}>
        <option value="">Choose a function…</option>
        <option value="all">All events</option>
        {pages.filter((p) => p.type === 'Event' && p !== from).map((p) => <option key={p.props.id} value={p.props.id}>{p.props.name || p.props.title}</option>)}
      </select>
      <button className="btn wide ghost" style={{ marginTop: 10 }} onClick={reset}>Reset to the theme’s style</button>
    </div>
  )
}
const sectionDefaults = { show: 'yes', inMenu: 'yes', invite: 'everyone', themeId: 'linen', layout: 'right', align: 'left', spacing: 'comfortable', bg: 'theme', bgMode: 'theme', bgColour: '#1d3b57', bgImage: 'sea', photo: 'arch' }

const NAV = SUGGESTED_EVENTS.map((e) => e.name)
const dates = SUGGESTED_EVENTS.map((e) => e.date).sort()

export const config: Config<any> = {
  root: {
    render: ({ children }: any) => {
      const t = themeOf(HOME.themeId).vars as CSSProperties
      return (
        <div className="frame desktop puck-site">
          <SiteNav style={t} links={SUGGESTED_EVENTS.map((e) => ({ id: e.id, name: e.name }))} />
          {children}
          <section className="sec rsvp-block" style={t}>
            <p className="eyebrow">Kindly reply by 11 Jan 2027</p>
            <h2 className="title sz-m">Will you celebrate with us?</h2>
            <p className="meta">One reply covers every celebration you’re invited to.</p>
            <span className="btn-rsvp pink">RSVP</span>
          </section>
          <footer className="site-foot" style={t}>
            <span className="mono">A &amp; A</span>
            <p>Made with love · your-names.indianweddings.com</p>
          </footer>
        </div>
      )
    },
  },
  categories: {
    pages: { title: 'Pages', components: ['Cover', 'Event'] },
    elements: { title: 'Page elements', components: ['Heading', 'Welcome', 'Dates', 'Details', 'Rsvp'] },
    // These all have a tile in the Add tab, so they are hidden from the block list to avoid showing them twice.
    library: { title: 'Library', visible: false, components: ['Countdown', 'Text', 'Garland', 'Sketch', 'Map', 'Monogram', 'DressCode', 'PapelPicado', 'MarigoldGarland', 'SketchCactus', 'SketchMarigold', 'SketchPaisley', 'SketchMoon', 'SketchMandap', 'SketchChandelier'] },
  },
  components: {
    Cover: {
      label: 'Home · cover',
      fields: sectionFields,
      defaultProps: { ...sectionDefaults, themeId: HOME.themeId, layout: 'text', spacing: 'comfortable', photo: 'sea' },
      render: ({ content: Content, ...p }: any) => <SectionShell p={p}><Content /></SectionShell>,
    },
    Event: {
      label: 'Event page',
      fields: { name: { type: 'text', label: 'Page name' }, ...sectionFields },
      defaultProps: { name: 'New event', ...sectionDefaults },
      render: ({ content: Content, ...p }: any) => <SectionShell p={p}><Content /></SectionShell>,
    },

    Heading: {
      label: 'Names / heading',
      fields: { eyebrow: { type: 'text', label: 'Small heading' }, title: { type: 'text' }, size: { type: 'radio', options: opts(['s', 'm', 'l']) }, ...elFields },
      defaultProps: { eyebrow: 'Eyebrow', title: 'Title', size: 'm', ...elDefaults },
      render: (p: any) => (
        <El p={p} type="heading">
          <p className="eyebrow">{p.eyebrow}</p>
          <h2 className={`title sz-${p.size}`}>{p.title}</h2>
        </El>
      ),
    },
    Welcome: {
      fields: { text: { type: 'textarea' }, ...elFields },
      defaultProps: { text: 'Tell your guests what to expect.', ...elDefaults },
      render: (p: any) => <El p={p} type="welcome"><p className="welcome">{p.text}</p></El>,
    },
    Dates: {
      label: 'Cover dates & location',
      fields: { start: { type: 'text', label: 'Start (YYYY-MM-DD)' }, end: { type: 'text', label: 'End (YYYY-MM-DD)' }, venue: { type: 'text', label: 'Location' }, ...elFields },
      defaultProps: { start: dates[0], end: dates[dates.length - 1], venue: HOME.venue, ...elDefaults },
      render: (p: any) => <El p={p} type="details"><p className="meta">{p.start ? `${fmtDate(p.start)} – ${fmtDate(p.end || p.start)}` : ''} · {p.venue}</p></El>,
    },
    Details: {
      label: 'Event details',
      fields: { date: { type: 'text', label: 'Date (YYYY-MM-DD)' }, time: { type: 'text' }, venue: { type: 'text' }, dress: { type: 'text', label: 'Dress code' }, ...elFields },
      defaultProps: { date: '2027-02-13', time: '5:00 pm', venue: 'Venue', dress: '', ...elDefaults },
      render: (p: any) => (
        <El p={p} type="details">
          <dl className="details">
            <div><dt>Date</dt><dd>{fmtDate(p.date)}</dd></div>
            <div><dt>Time</dt><dd>{p.time}</dd></div>
            <div><dt>Venue</dt><dd>{p.venue}</dd></div>
            {p.dress && <div><dt>Dress code</dt><dd>{p.dress}</dd></div>}
          </dl>
        </El>
      ),
    },
    Countdown: {
      fields: {
        date: { type: 'text', label: 'Date (YYYY-MM-DD)' },
        variant: { type: 'radio', options: [{ label: 'Days · hrs · mins', value: 'stats' }, { label: 'Days · functions · nights', value: 'trip' }, { label: 'Days box', value: 'days' }] },
        functions: { type: 'number' }, nights: { type: 'number' }, ...elFields,
      },
      defaultProps: { date: '2027-02-12', variant: 'stats', functions: 6, nights: 4, ...elDefaults },
      render: (p: any) => {
        const diff = Math.max(0, new Date(p.date + 'T00:00').getTime() - Date.now())
        const Stat = ({ n, l }: { n: number; l: string }) => <div className="stat"><b>{n}</b><span>{l}</span></div>
        return (
          <El p={p} type="countdown">
            {p.variant === 'days' ? (
              <span className="days-box">{Math.ceil(diff / DAY)} days to go</span>
            ) : p.variant === 'trip' ? (
              <div className="stats"><Stat n={Math.ceil(diff / DAY)} l="Days" /><Stat n={p.functions} l="Functions" /><Stat n={p.nights} l="Nights" /></div>
            ) : (
              <div className="stats"><Stat n={Math.floor(diff / DAY)} l="Days" /><Stat n={Math.floor((diff % DAY) / 3_600_000)} l="Hours" /><Stat n={Math.floor((diff % 3_600_000) / 60_000)} l="Mins" /></div>
            )}
          </El>
        )
      },
    },
    Rsvp: {
      label: 'RSVP button',
      fields: { label: { type: 'text' }, ...elFields },
      defaultProps: { label: 'RSVP', ...elDefaults },
      render: (p: any) => <El p={p} type="rsvp"><span className="btn-rsvp">{p.label}</span></El>,
    },
    Text: {
      fields: { text: { type: 'textarea' }, ...elFields },
      defaultProps: { text: 'Add your own words here.', ...elDefaults },
      render: (p: any) => <El p={p} type="text"><p className="welcome free">{p.text}</p></El>,
    },
    Garland: {
      fields: { variant: { type: 'radio', options: opts(['marigold', 'papel']) }, ...elFields },
      defaultProps: { variant: 'marigold', ...elDefaults },
      render: (p: any) => <El p={p} type="garland"><Garland variant={p.variant} /></El>,
    },
    Sketch: {
      fields: { variant: { type: 'select', options: opts(['cactus', 'marigold', 'paisley', 'moon', 'mandap', 'chandelier']) }, ...elFields },
      defaultProps: { variant: 'paisley', ...elDefaults },
      render: (p: any) => <El p={p} type="sketch"><Sketch variant={p.variant} /></El>,
    },
    Monogram: {
      fields: { text: { type: 'text' }, ...elFields },
      defaultProps: { text: 'A · A', ...elDefaults },
      render: (p: any) => <El p={p} type="monogram"><span className="monogram">{p.text}</span></El>,
    },
    DressCode: {
      label: 'Dress code',
      fields: { text: { type: 'text' }, ...elFields },
      defaultProps: { text: 'Anything goes', ...elDefaults },
      render: (p: any) => <El p={p} type="dresscode"><span className="dress-box">Dress code: {p.text}</span></El>,
    },
    Map: {
      fields: { label: { type: 'text' }, ...elFields },
      defaultProps: { label: 'Venue', ...elDefaults },
      render: (p: any) => <El p={p} type="map"><MapArt label={p.label} /></El>,
    },
  },
}

/** Library presets: the same component with a fixed variant, so each can be dragged from the Add tab. */
const alias = (base: string, label: string, props: Record<string, unknown>) => {
  const b = (config.components as any)[base]
  return { ...b, label, defaultProps: { ...b.defaultProps, ...props } }
}
const C = config.components as any
C.PapelPicado = alias('Garland', 'Papel picado', { variant: 'papel' })
C.MarigoldGarland = alias('Garland', 'Marigold garland', { variant: 'marigold' })
for (const v of ['cactus', 'marigold', 'paisley', 'moon', 'mandap', 'chandelier']) C[`Sketch${v[0].toUpperCase()}${v.slice(1)}`] = alias('Sketch', v, { variant: v })

/** Puck component name for each Add-tab library item. */
export const LIB_COMPONENT: Record<string, string> = {
  papel: 'PapelPicado', 'marigold-garland': 'MarigoldGarland', monogram: 'Monogram', countdown: 'Countdown', map: 'Map', dresscode: 'DressCode', text: 'Text',
  'sketch-cactus': 'SketchCactus', 'sketch-marigold': 'SketchMarigold', 'sketch-paisley': 'SketchPaisley', 'sketch-moon': 'SketchMoon', 'sketch-mandap': 'SketchMandap', 'sketch-chandelier': 'SketchChandelier',
}

let n = 0
const el = (type: string, props: Record<string, unknown>) => ({ type, props: { id: `${type}-${++n}`, ...elDefaults, ...props } })

/** Same content and order as the main editor: cover = names, dates, countdown, welcome; events = heading, welcome, details, countdown, RSVP. */
export const initialData = (): Data => ({
  root: { props: {} },
  content: [
    {
      type: 'Cover',
      props: {
        id: 'cover', ...sectionDefaults, themeId: HOME.themeId, layout: 'text', photo: 'sea',
        content: [
          el('Heading', { eyebrow: HOME.eyebrow, title: HOME.title, size: 'l' }),
          el('Dates', {}),
          el('Countdown', { date: dates[0], variant: 'trip', functions: SUGGESTED_EVENTS.length, nights: 4 }),
          el('Welcome', { text: HOME.welcome }),
        ],
      },
    },
    ...SUGGESTED_EVENTS.map((s) => ({
      type: 'Event',
      props: {
        id: s.id, name: s.name, themeId: s.themeId, layout: s.layout === 'behind' ? 'right' : s.layout, align: s.align, spacing: s.spacing, bg: s.bg, photo: s.photo,
        content: [
          el('Heading', { eyebrow: s.eyebrow, title: s.title, size: s.headingSize }),
          el('Welcome', { text: s.welcome }),
          el('Details', { date: s.date, time: s.time, venue: s.venue, dress: s.dress }),
          el('Countdown', { date: s.date, variant: 'stats' }),
          el('Rsvp', { label: `RSVP for ${s.name}` }),
        ],
      },
    })),
  ],
}) as Data

/** A fresh custom event page with the standard elements. */
export const newEvent = (num: number) => ({
  type: 'Event',
  props: {
    id: `custom-${Date.now()}`, name: `New event ${num}`, ...sectionDefaults,
    content: [
      el('Heading', { eyebrow: 'Added event', title: `New event ${num}`, size: 'm' }),
      el('Welcome', { text: 'Tell your guests what to expect.' }),
      el('Details', { date: '2027-02-13', time: '5:00 pm', venue: 'Venue', dress: '' }),
      el('Rsvp', { label: 'RSVP' }),
    ],
  },
})
