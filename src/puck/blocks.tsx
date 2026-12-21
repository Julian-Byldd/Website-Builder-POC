import { useEffect, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { timelineIcon, TIMELINE_ICONS } from './art'
import { useBound } from './rsvpEnv'
import { SCRAP_LABEL, SCRAP_NAMES, SCRAP_TYPE, makeScrapbook } from './scrapbook'

/* eslint-disable @typescript-eslint/no-explicit-any */
type ElC = ComponentType<{ p: any; type: string; children: ReactNode }>
const arr = (label: string, arrayFields: Record<string, any>, defaultItemProps: Record<string, any>, summary: string) => ({
  type: 'array' as const, label, arrayFields, defaultItemProps, getItemSummary: (it: any, i: number) => String(it?.[summary] || '').slice(0, 30) || `Item ${i + 1}`,
})
const t = (label: string) => ({ type: 'text' as const, label })
const ta = (label: string) => ({ type: 'textarea' as const, label })
const radio = (label: string, options: [string, string | number][]) => ({ type: 'radio' as const, label, options: options.map(([l, v]) => ({ label: l, value: v })) })
const safeUrl = (u?: string) => (/^(https?:|mailto:|tel:|#|\/)/i.test((u ?? '').trim()) ? (u ?? '').trim() : undefined)

const NETWORKS: Record<string, { label: string; icon: string; href: (v: string) => string }> = {
  instagram: { label: 'Instagram', icon: '◎', href: (v) => (v.startsWith('http') ? v : `https://instagram.com/${v.replace('@', '')}`) },
  facebook: { label: 'Facebook', icon: 'f', href: (v) => (v.startsWith('http') ? v : `https://facebook.com/${v}`) },
  youtube: { label: 'YouTube', icon: '▶', href: (v) => (v.startsWith('http') ? v : `https://youtube.com/${v}`) },
  x: { label: 'X', icon: '𝕏', href: (v) => (v.startsWith('http') ? v : `https://x.com/${v.replace('@', '')}`) },
  whatsapp: { label: 'WhatsApp', icon: '✆', href: (v) => (v.startsWith('http') ? v : `https://wa.me/${v.replace(/\D/g, '')}`) },
  email: { label: 'Email', icon: '✉', href: (v) => `mailto:${v}` },
  phone: { label: 'Call', icon: '☎', href: (v) => `tel:${v.replace(/\s/g, '')}` },
  website: { label: 'Website', icon: '↗', href: (v) => v },
}

function CalloutView({ p: raw, El }: { p: any; El: ElC }) {
  const p = useBound(raw)
  if (p.hidden) return null
  return <El p={p} type="callout"><div className={`blk-callout ${p.tone}${p.bind === 'ev' ? ' ev' : ''}`}><i>{p.icon}</i><div><b>{p.title}</b><p>{p.text}</p></div></div></El>
}

function Slideshow({ p }: { p: any }) {
  const imgs: any[] = (p.images ?? []).filter((x: any) => x.src)
  const [i, setI] = useState(0)
  const editing = !!p.puck?.isEditing
  useEffect(() => {
    if (editing || imgs.length < 2 || !Number(p.seconds)) return
    const id = setInterval(() => setI((n) => (n + 1) % imgs.length), Math.max(2, Number(p.seconds)) * 1000)
    return () => clearInterval(id)
  }, [imgs.length, p.seconds, editing])
  const cur = imgs[Math.min(i, imgs.length - 1)]
  return (
    <div className="blk-slide" style={{ height: p.fh ? '100%' : `${p.height ?? 280}px` }}>
      {cur ? <img src={cur.src} alt={cur.caption ?? ''} draggable={false} /> : <span>{editing ? 'Add pictures in the panel on the right' : ''}</span>}
      {cur?.caption && <em>{cur.caption}</em>}
      {imgs.length > 1 && (
        <>
          <button type="button" className="prev" onClick={() => setI((i - 1 + imgs.length) % imgs.length)} aria-label="Previous">‹</button>
          <button type="button" className="next" onClick={() => setI((i + 1) % imgs.length)} aria-label="Next">›</button>
          <div className="dots">{imgs.map((_, k) => <i key={k} className={k === i ? 'on' : ''} onClick={() => setI(k)} />)}</div>
        </>
      )}
    </div>
  )
}

/** Wix-style content blocks. Each one is a normal page element: it can sit in the layout or float, resize, animate and be hidden like the rest. */
export const makeBlocks = (El: ElC, elFields: Record<string, any>, elDefaults: Record<string, any>, imageField: any) => ({
  ...makeScrapbook(El, elFields, elDefaults, imageField),
  Gallery: {
    label: 'Photo gallery',
    fields: {
      images: arr('Pictures', { src: imageField, caption: t('Caption') }, { src: '', caption: '' }, 'caption'),
      columns: radio('Columns', [['2', 2], ['3', 3], ['4', 4]]),
      gap: { type: 'number' as const, label: 'Space between (px)', min: 0, max: 40 },
      shape: radio('Shape', [['Square', 'square'], ['Rounded', 'rounded'], ['Round', 'circle']]),
      ...elFields,
    },
    defaultProps: { images: [{ src: '', caption: '' }, { src: '', caption: '' }, { src: '', caption: '' }], columns: 3, gap: 10, shape: 'rounded', ...elDefaults },
    render: (p: any) => (
      <El p={p} type="gallery">
        <div className={`blk-gal shape-${p.shape}`} style={{ gridTemplateColumns: `repeat(${p.columns ?? 3}, minmax(0, 1fr))`, gap: p.gap ?? 10 }}>
          {(p.images ?? []).map((m: any, i: number) => <figure key={i}>{m.src ? <img src={m.src} alt={m.caption ?? ''} draggable={false} /> : <span>{p.puck?.isEditing ? 'Add picture' : ''}</span>}{m.caption && <figcaption>{m.caption}</figcaption>}</figure>)}
        </div>
      </El>
    ),
  },
  Slideshow: {
    label: 'Slideshow',
    fields: { images: arr('Pictures', { src: imageField, caption: t('Caption') }, { src: '', caption: '' }, 'caption'), seconds: { type: 'number' as const, label: 'Change every (seconds, 0 = manual)', min: 0, max: 20 }, height: { type: 'number' as const, label: 'Height (px)', min: 100, max: 1000, step: 10 }, ...elFields },
    defaultProps: { images: [{ src: '', caption: '' }, { src: '', caption: '' }], seconds: 4, height: 280, ...elDefaults },
    render: (p: any) => <El p={p} type="slideshow"><Slideshow p={p} /></El>,
  },
  Quote: {
    label: 'Quote',
    fields: { text: ta('Quote'), author: t('Who said it'), style: radio('Style', [['Classic', 'classic'], ['Bar', 'bar'], ['Big', 'big']]), ...elFields },
    defaultProps: { text: 'Whatever our souls are made of, his and mine are the same.', author: 'Emily Brontë', style: 'classic', ...elDefaults },
    render: (p: any) => <El p={p} type="quote"><blockquote className={`blk-quote ${p.style}`}><p>{p.text}</p>{p.author && <cite>{p.author}</cite>}</blockquote></El>,
  },
  Timeline: {
    label: 'Schedule / timeline',
    fields: { title: t('Heading'), items: arr('Moments', { time: t('Time'), title: t('What happens'), note: t('Note'), icon: { type: 'select', label: 'Little picture', options: [{ label: 'None', value: '' }, ...Object.entries(TIMELINE_ICONS).map(([v, o]) => ({ label: o.label, value: v }))] } }, { time: '5:00 pm', title: 'Guests arrive', note: '', icon: '' }, 'title'), ...elFields },
    defaultProps: { title: 'The day', items: [{ time: '4:30 pm', title: 'Guests arrive', note: 'Welcome drinks' }, { time: '5:30 pm', title: 'Ceremony', note: '' }, { time: '7:30 pm', title: 'Dinner and dancing', note: '' }], ...elDefaults },
    render: (p: any) => (
      <El p={p} type="timeline">
        <div className="blk-tl">{p.title && <h4>{p.title}</h4>}<ol>{(p.items ?? []).map((m: any, i: number) => <li key={i} className={m.icon ? 'has-ico' : undefined}>{m.icon && TIMELINE_ICONS[m.icon] ? <span className="tl-ico" aria-hidden="true" dangerouslySetInnerHTML={{ __html: timelineIcon(m.icon, 'var(--ink, #333)', 'var(--accent, #f6c4bd)') }} /> : null}<b>{m.time}</b><div><strong>{m.title}</strong>{m.note && <small>{m.note}</small>}</div></li>)}</ol></div>
      </El>
    ),
  },
  Faq: {
    label: 'Questions & answers',
    fields: { title: t('Heading'), items: arr('Questions', { q: t('Question'), a: ta('Answer') }, { q: 'Question?', a: 'Answer.' }, 'q'), ...elFields },
    defaultProps: { title: 'Good to know', items: [{ q: 'Is there parking?', a: 'Yes, free parking is at the venue.' }, { q: 'Are children welcome?', a: 'Yes, the whole family is invited.' }], ...elDefaults },
    render: (p: any) => (
      <El p={p} type="faq">
        <div className="blk-faq">{p.title && <h4>{p.title}</h4>}{(p.items ?? []).map((m: any, i: number) => <details key={i} open={p.puck?.isEditing ? true : undefined}><summary>{m.q}</summary><p>{m.a}</p></details>)}</div>
      </El>
    ),
  },
  Social: {
    label: 'Social links',
    fields: { items: arr('Links', { network: { type: 'select' as const, label: 'Where', options: Object.entries(NETWORKS).map(([v, n]) => ({ label: n.label, value: v })) }, value: t('Handle, number, email or address') }, { network: 'instagram', value: '' }, 'value'), showLabels: radio('Show names', [['Yes', 'yes'], ['Icons only', 'no']]), ...elFields },
    defaultProps: { items: [{ network: 'instagram', value: '@ourwedding' }, { network: 'whatsapp', value: '+91 98765 43210' }], showLabels: 'yes', ...elDefaults },
    render: (p: any) => (
      <El p={p} type="social">
        <div className="blk-social">{(p.items ?? []).filter((m: any) => m.value).map((m: any, i: number) => { const n = NETWORKS[m.network] ?? NETWORKS.website; return <a key={i} href={safeUrl(n.href(m.value))} target="_blank" rel="noreferrer" onClick={(e) => { if (p.puck?.isEditing) e.preventDefault() }}><i>{n.icon}</i>{p.showLabels !== 'no' && <span>{n.label}</span>}</a> })}</div>
      </El>
    ),
  },
  Embed: {
    label: 'Embed (maps, music, forms)',
    fields: { url: t('Address of the page to show (https://…)'), height: { type: 'number' as const, label: 'Height (px)', min: 80, max: 1200, step: 10 }, ...elFields },
    defaultProps: { url: '', height: 300, ...elDefaults },
    render: (p: any) => {
      const u = (p.url ?? '').trim()
      const ok = /^https:\/\//i.test(u)
      return <El p={p} type="embed"><div className="blk-embed" style={{ height: p.fh ? '100%' : `${p.height ?? 300}px` }}>{ok ? <iframe src={u} title="Embedded content" loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-forms" /> : <span>{p.puck?.isEditing ? 'Paste the address of a Google Map, Spotify playlist or form (https://…)' : ''}</span>}</div></El>
    },
  },
  Audio: {
    label: 'Music player',
    fields: { title: t('Song name'), src: t('Audio file address (.mp3)'), ...elFields },
    defaultProps: { title: 'Our song', src: '', ...elDefaults },
    render: (p: any) => <El p={p} type="audio"><div className="blk-audio"><b>♪ {p.title}</b>{/^https?:\/\//.test(p.src ?? '') ? <audio src={p.src} controls preload="none" /> : <small>{p.puck?.isEditing ? 'Add an .mp3 address in the panel' : ''}</small>}</div></El>,
  },
  Hashtag: {
    label: 'Hashtag',
    fields: { tag: t('Hashtag'), line: t('Line under it'), ...elFields },
    defaultProps: { tag: '#AnkushWedsJennifer', line: 'Share your photos with us', ...elDefaults },
    render: (p: any) => <El p={p} type="hashtag"><div className="blk-tag"><strong>{p.tag}</strong>{p.line && <span>{p.line}</span>}</div></El>,
  },
  Card: {
    label: 'Card (picture + text)',
    fields: { src: imageField, title: t('Title'), text: ta('Text'), button: t('Button text (empty = none)'), href: t('Button link'), side: radio('Picture', [['On top', 'top'], ['On the left', 'left']]), ...elFields },
    defaultProps: { src: '', title: 'Where to stay', text: 'A few hotels close to the venue, with a special rate for our guests.', button: 'See hotels', href: '', side: 'top', ...elDefaults },
    render: (p: any) => (
      <El p={p} type="card">
        <div className={`blk-card ${p.side}`}>
          <div className="pic">{p.src ? <img src={p.src} alt="" draggable={false} /> : <span>{p.puck?.isEditing ? 'Picture' : ''}</span>}</div>
          <div className="body"><h4>{p.title}</h4><p>{p.text}</p>{p.button && <a className="blk-btn solid" href={safeUrl(p.href)} target="_blank" rel="noreferrer" onClick={(e) => { if (p.puck?.isEditing || !p.href) e.preventDefault() }}>{p.button}</a>}</div>
        </div>
      </El>
    ),
  },
  Callout: {
    label: 'Callout / notice',
    fields: { icon: t('Icon (an emoji)'), title: t('Title'), text: ta('Text'), tone: radio('Look', [['Soft', 'soft'], ['Accent', 'accent'], ['Outline', 'outline']]), ...elFields },
    defaultProps: { icon: '✨', title: 'Please note', text: 'Add something your guests should not miss.', tone: 'soft', ...elDefaults },
    render: (p: any) => <CalloutView p={p} El={El} />,
  },
  Ticker: {
    label: 'Scrolling text',
    fields: { text: t('Text'), seconds: { type: 'number' as const, label: 'Seconds per round', min: 4, max: 60 }, ...elFields },
    defaultProps: { text: 'Save the date  ✦  Save the date  ✦  Save the date  ✦  ', seconds: 16, ...elDefaults },
    render: (p: any) => <El p={p} type="ticker"><div className="blk-ticker"><div style={{ animationDuration: `${p.seconds ?? 16}s`, animationPlayState: p.puck?.isEditing ? 'paused' : 'running' }}><span>{p.text}</span><span aria-hidden>{p.text}</span></div></div></El>,
  },
  Contact: {
    label: 'Contact details',
    fields: { title: t('Heading'), items: arr('People', { name: t('Name'), role: t('Role (for example Bride’s brother)'), phone: t('Phone'), email: t('Email') }, { name: '', role: '', phone: '', email: '' }, 'name'), ...elFields },
    defaultProps: { title: 'Need help?', items: [{ name: 'Priya', role: 'Wedding coordinator', phone: '+91 98765 43210', email: '' }], ...elDefaults },
    render: (p: any) => (
      <El p={p} type="contact">
        <div className="blk-contact">{p.title && <h4>{p.title}</h4>}{(p.items ?? []).map((m: any, i: number) => <div key={i} className="row"><b>{m.name}</b>{m.role && <small>{m.role}</small>}{m.phone && <a href={`tel:${m.phone.replace(/\s/g, '')}`} onClick={(e) => { if (p.puck?.isEditing) e.preventDefault() }}>{m.phone}</a>}{m.email && <a href={`mailto:${m.email}`} onClick={(e) => { if (p.puck?.isEditing) e.preventDefault() }}>{m.email}</a>}</div>)}</div>
      </El>
    ),
  },
  Registry: {
    label: 'Gift registry',
    fields: { title: t('Heading'), note: ta('Note'), items: arr('Registries', { name: t('Name'), url: t('Link'), note: t('Small note') }, { name: '', url: '', note: '' }, 'name'), ...elFields },
    defaultProps: { title: 'Gifts', note: 'Your presence is the best gift. If you wish to give something more:', items: [{ name: 'Honeymoon fund', url: '', note: 'Help us travel' }, { name: 'Home registry', url: '', note: '' }], ...elDefaults },
    render: (p: any) => (
      <El p={p} type="registry">
        <div className="blk-reg">{p.title && <h4>{p.title}</h4>}{p.note && <p>{p.note}</p>}<div className="cards">{(p.items ?? []).map((m: any, i: number) => <a key={i} href={safeUrl(m.url)} target="_blank" rel="noreferrer" onClick={(e) => { if (p.puck?.isEditing || !m.url) e.preventDefault() }}><b>{m.name}</b>{m.note && <small>{m.note}</small>}<span>View ↗</span></a>)}</div></div>
      </El>
    ),
  },
  IconList: {
    label: 'Icon list',
    fields: { items: arr('Items', { icon: t('Icon (an emoji)'), title: t('Title'), text: t('Text') }, { icon: '✨', title: 'Title', text: '' }, 'title'), columns: radio('Columns', [['1', 1], ['2', 2], ['3', 3]]), ...elFields },
    defaultProps: { items: [{ icon: '✈️', title: 'Getting there', text: 'Nearest airport is 40 minutes away.' }, { icon: '🏨', title: 'Stay', text: 'Rooms held at the venue hotel.' }, { icon: '👗', title: 'Dress', text: 'Festive and colourful.' }], columns: 3, ...elDefaults },
    render: (p: any) => <El p={p} type="iconlist"><div className="blk-icons" style={{ gridTemplateColumns: `repeat(${p.columns ?? 3}, minmax(0, 1fr))` }}>{(p.items ?? []).map((m: any, i: number) => <div key={i}><i>{m.icon}</i><b>{m.title}</b>{m.text && <small>{m.text}</small>}</div>)}</div></El>,
  },
  Stats: {
    label: 'Big numbers',
    fields: { items: arr('Numbers', { number: t('Number'), label: t('Label') }, { number: '0', label: '' }, 'label'), ...elFields },
    defaultProps: { items: [{ number: '500', label: 'Guests' }, { number: '6', label: 'Functions' }, { number: '4', label: 'Days' }], ...elDefaults },
    render: (p: any) => <El p={p} type="stats2"><div className="blk-stats">{(p.items ?? []).map((m: any, i: number) => <div key={i}><b>{m.number}</b><span>{m.label}</span></div>)}</div></El>,
  },
})

export const BLOCK_NAMES = ['Gallery', 'Slideshow', 'Quote', 'Timeline', 'Faq', 'Social', 'Embed', 'Audio', 'Hashtag', 'Card', 'Callout', 'Ticker', 'Contact', 'Registry', 'IconList', 'Stats', ...SCRAP_NAMES]
export const BLOCK_LABEL: Record<string, string> = { Gallery: 'Photo gallery', Slideshow: 'Slideshow', Quote: 'Quote', Timeline: 'Schedule', Faq: 'Questions', Social: 'Social links', Embed: 'Embed', Audio: 'Music', Hashtag: 'Hashtag', Card: 'Card', Callout: 'Callout', Ticker: 'Scrolling text', Contact: 'Contact', Registry: 'Gift registry', IconList: 'Icon list', Stats: 'Big numbers', ...SCRAP_LABEL }
export const BLOCK_TYPE: Record<string, string> = { Gallery: 'gallery', Slideshow: 'slideshow', Quote: 'quote', Timeline: 'timeline', Faq: 'faq', Social: 'social', Embed: 'embed', Audio: 'audio', Hashtag: 'hashtag', Card: 'card', Callout: 'callout', Ticker: 'ticker', Contact: 'contact', Registry: 'registry', IconList: 'iconlist', Stats: 'stats2', ...SCRAP_TYPE }
