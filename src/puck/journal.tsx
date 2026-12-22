import type { ComponentType, MouseEvent, ReactNode } from 'react'
import { siteHost } from '../domain'
import { rangeLong, useBound, useRsvpEnv } from './rsvpEnv'
import { RsvpButton } from './RsvpDialog'

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Blocks for templates that read like a real website (a hero, a story, the couple, the wedding party, travel facts...).
 * Everything the couple types in the Build form shows up here: names, dates and place, the welcome words, the story, a line about each of them,
 * the hashtag, the events, the photos. A block says "From the form" (default) or "Written here" and then shows its own text instead.
 */
type ElC = ComponentType<{ p: any; type: string; children: ReactNode }>
const arr = (label: string, arrayFields: Record<string, any>, defaultItemProps: Record<string, any>, summary: string) => ({
  type: 'array' as const, label, arrayFields, defaultItemProps, getItemSummary: (it: any, i: number) => String(it?.[summary] || '').slice(0, 30) || `Item ${i + 1}`,
})
const t = (label: string) => ({ type: 'text' as const, label })
const ta = (label: string) => ({ type: 'textarea' as const, label })
const radio = (label: string, options: [string, string | number][]) => ({ type: 'radio' as const, label, options: options.map(([l, v]) => ({ label: l, value: v })) })
const source = radio('Words come from', [['The form', 'form'], ['Written here', 'here']])
const bandField = radio('Tinted band behind it', [['No', 'no'], ['Yes', 'yes']])
const bandOf = (p: any) => (p.band === 'yes' ? ' band' : '')

const DAY = 86_400_000
const dayDiff = (a: string, b: string) => Math.round((new Date(b + 'T00:00').getTime() - new Date(a + 'T00:00').getTime()) / DAY)
const longDay = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso + 'T00:00').toLocaleDateString('en-GB', o)
/** The two partners' names, from the cover title ("Anika & Rohan") */
const partners = (title: string): [string, string] => {
  const [a = '', b = ''] = (title || '').split(/&|\band\b/i).map((x) => x.trim())
  return [a, b]
}
const jump = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
  if (!href.startsWith('#pg-')) return
  const el = e.currentTarget.ownerDocument.getElementById(href.slice(1))
  if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
}
const Img = ({ src, alt = '' }: { src?: string; alt?: string }) => (src ? <img src={src} alt={alt} draggable={false} /> : null)


function HeroView({ p: raw, El }: { p: any; El: ElC }) {
  const p = useBound(raw)
  const env = useRsvpEnv()
  const editing = !!p.puck?.isEditing
  const start = env?.start
  const days = start ? Math.max(0, Math.ceil((new Date(start + 'T00:00').getTime() - Date.now()) / DAY)) : Number(p.sampleDays) || 0
  const nights = start && env?.end && dayDiff(start, env.end) > 0 ? dayDiff(start, env.end) : Number(p.sampleNights) || 0
  const count = env?.events.length || Number(p.sampleCount) || 0
  const mono = env ? `${env.mono[0]} · ${env.mono[1]}` : p.mono
  const links: any[] = (p.links ?? []).filter((l: any) => l.label)
  return (
    <El p={p} type="hero">
      <div className="wc-hero">
        <div className="wc-hero-text">
          {p.eyebrow && <p className="wc-eb">{p.eyebrow}</p>}
          <h1 className="wc-names">{String(p.title).split(/\s*&\s*/).map((n: string, i: number, all: string[]) => <span key={i}>{n}{i < all.length - 1 && <em> &amp; </em>}</span>)}</h1>
          {p.line && <p className="wc-line">{p.line}</p>}
          {p.native && <p className="wc-native" lang="hi">{p.native}</p>}
          <dl className="wc-stats">
            <div><dt>{p.labelDays ?? 'days to go'}</dt><dd>{days}</dd></div>
            <div><dt>{p.labelCount ?? 'celebrations'}</dt><dd>{count}</dd></div>
            <div><dt>{p.labelNights ?? 'nights'}</dt><dd>{nights}</dd></div>
          </dl>
          <div className="wc-btns">
            {p.rsvp && <RsvpButton label={p.rsvp} editing={editing} className="wc-btn" />}
            {links.map((l, i) => <a key={i} className="wc-btn ghost" href={l.href || undefined} onClick={(e) => { if (editing || !l.href) e.preventDefault(); else jump(e, l.href) }}>{l.label}</a>)}
          </div>
          {p.hashtag && <p className="wc-tag">{p.hashtag}</p>}
        </div>
        <div className="wc-hero-art">
          <div className="wc-arch"><Img src={p.art} alt="" /></div>
          <span className="wc-mono" aria-hidden="true">{mono}</span>
          <img className="wc-sprig l" src="/art/wc-bougainvillea.svg" alt="" aria-hidden="true" draggable={false} />
          <img className="wc-sprig r" src="/art/wc-bougainvillea.svg" alt="" aria-hidden="true" draggable={false} />
        </div>
      </div>
    </El>
  )
}

const SHARE_TEXT = '{names} are getting married! {where}. Save the date and book your leave. {link}'
function SaveDateView({ p: raw, El }: { p: any; El: ElC }) {
  const p = useBound(raw)
  const env = useRsvpEnv()
  const photo = p.photo // follows the cover photo (see syncBound in formSync.ts) until a picture is chosen here
  const names = env?.title || ''
  const where = [rangeLong(env?.start, env?.end), env?.venue].filter(Boolean).join(', ')
  const msg = p.share === 'no' ? '' : String(p.shareText ?? SHARE_TEXT).replace(/\{names\}/g, names || 'We').replace(/\{where\}/g, where).replace(/\{link\}/g, siteHost(env?.slug || 'your-names')).replace(/!\s+\./, '!').replace(/\s{2,}/g, ' ').trim()
  return (
    <El p={p} type="savedate">
      <div className="wc-save">
        <figure className="wc-polaroid">
          <div><Img src={photo} alt="" /></div>
          {p.caption && <figcaption>{p.caption}</figcaption>}
        </figure>
        <div className="wc-save-text">
          {p.eyebrow && <p className="wc-eb">{p.eyebrow}</p>}
          <blockquote>{p.text}</blockquote>
          {p.sign && <p className="wc-sign">{p.sign}</p>}
          {msg && (
            <div className="wc-share">
              <p>{msg}</p>
              <a className="wc-btn ghost" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" onClick={(e) => { if (p.puck?.isEditing) e.preventDefault() }}>{p.shareLabel || 'Share on WhatsApp'}</a>
            </div>
          )}
        </div>
      </div>
    </El>
  )
}

function StoryView({ p, El }: { p: any; El: ElC }) {
  const env = useRsvpEnv()
  const form = null as any // the words are the block's own; the Build form writes into them (puck/formSync.ts)
  // an emptied list (all chapters or years deleted) falls back to the template's own sample
  const used = (mine: any[] | undefined, sample: any[] | undefined, has: (x: any) => boolean) => { const m = (mine ?? []).filter(has); return m.length ? m : (sample ?? []).filter(has) }
  const chapters: any[] = used(form?.chapters, p.chapters, (c) => c.label || c.text)
  const years: any[] = used(form?.years, p.years, (y) => y.year || y.text)
  const eyebrow = form?.eyebrow || p.eyebrow
  return (
    <El p={p} type="story">
      <div className={`wc-story${bandOf(p)}`}>
        <div className="wc-story-top">
          <div className="wc-story-art"><Img src={form?.photo || p.image} alt="" /></div>
          <div className="wc-story-text">
            {eyebrow && <p className="wc-eb">{eyebrow}</p>}
            <h2 className="wc-h2">{p.title}</h2>
            <dl>{chapters.map((c, i) => <div key={i}>{c.label && <dt>{c.label}</dt>}<dd>{c.text}</dd></div>)}</dl>
          </div>
        </div>
        {years.length > 0 && (
          <ol className="wc-years">
            {years.map((y, i) => <li key={i} className={i === years.length - 1 ? 'last' : ''}><b>{y.year}</b><span>{y.text}</span>{y.image && <img src={y.image} alt="" draggable={false} />}</li>)}
          </ol>
        )}
      </div>
    </El>
  )
}

function CoupleView({ p, El }: { p: any; El: ElC }) {
  const env = useRsvpEnv()
  const [na, nb] = partners(env?.title ?? '')
  const form = null as any // the words are the block's own; the Build form writes into them (puck/formSync.ts)
  const people: any[] = (p.people ?? []).slice(0, 2).map((x: any, i: number) => ({
    ...x,
    name: x.name || (i === 0 ? na : nb) || x.sampleName,
    bio: (form ? (i === 0 ? form.bioA : form.bioB) : undefined) || x.bio,
    photo: (form ? (i === 0 ? form.photoA : form.photoB) : undefined) || x.photo,
  }))
  return (
    <El p={p} type="couple">
      <div className={`wc-couple${bandOf(p)}`}>
        <div className="wc-head">{p.eyebrow && <p className="wc-eb">{p.eyebrow}</p>}<h2 className="wc-h2">{p.title}</h2></div>
        <div className="wc-people">
          {people.map((x, i) => (
            <article key={i}>
              <div className="wc-face"><Img src={x.photo} alt="" />{!x.photo || x.photo.startsWith('/art/') ? <span className="wc-eb">{String(p.photoLabel ?? 'Photo of {name}').replace('{name}', String(x.name).split(' ')[0])}</span> : null}</div>
              <h3>{x.name}</h3>
              {x.bio && <p>{x.bio}</p>}
            </article>
          ))}
        </div>
      </div>
    </El>
  )
}

/** Cards of rows: the wedding party, the schedule at a glance (one card per day, built from the events), what to wear */
/** One card per day, built from the events */
export function eventCards(env: { events: { date?: string; time?: string; name: string; venue?: string }[] }): any[] {
  const byDay = new Map<string, any[]>()
  for (const e of env.events.filter((x) => x.date)) byDay.set(e.date!, [...(byDay.get(e.date!) ?? []), e])
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([d, list]) => ({
    title: longDay(d, { weekday: 'short', day: 'numeric', month: 'short' }),
    rows: list.map((e) => ({ a: e.time ?? '', b: e.name, c: e.venue ?? '' })),
  }))
}

function RosterView({ p: raw, El }: { p: any; El: ElC }) {
  const p = raw
  const env = useRsvpEnv()
  const cards: any[] = p.source === 'events' && env ? eventCards(env) : p.cards ?? []
  return (
    <El p={p} type="roster">
      <div className={`wc-roster${bandOf(p)}`}>
        {(p.eyebrow || p.title) && <div className="wc-head">{p.eyebrow && <p className="wc-eb">{p.eyebrow}</p>}{p.title && <h2 className="wc-h2">{p.title}</h2>}</div>}
        <div className={`wc-cards ${p.rowStyle}`}>
          {cards.map((c, i) => (
            <div key={i} className={`wc-card ${c.tone ?? ''}`}>
              <h3>{c.title}</h3>
              <ul>{(c.rows ?? []).map((r: any, k: number) => (p.rowStyle === 'stack'
                ? <li key={k}>{r.a && <span className="wc-eb pink">{r.a}</span>}<span>{r.b}</span>{r.c && <small>{r.c}</small>}</li>
                : <li key={k}><span>{r.b}</span>{r.a && <span className="wc-eb">{r.a}</span>}</li>))}</ul>
            </div>
          ))}
        </div>
      </div>
    </El>
  )
}

function FactsView({ p: raw, El }: { p: any; El: ElC }) {
  const p = raw
  return (
    <El p={p} type="facts">
      <div className={`wc-facts-wrap${bandOf(p)}`}>
        {(p.eyebrow || p.title) && <div className="wc-head">{p.eyebrow && <p className="wc-eb">{p.eyebrow}</p>}{p.title && <h2 className="wc-h2">{p.title}</h2>}</div>}
        {p.intro && <p className="wc-intro">{p.intro}</p>}
        {(p.items ?? []).length > 0 && (
          <dl className={`wc-facts ${p.look}`} style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${p.columns >= 3 ? 220 : 280}px, 1fr))` }}>
            {(p.items ?? []).map((m: any, i: number) => <div key={i}>{m.label && <dt>{m.label}</dt>}<dd>{m.text}</dd></div>)}
          </dl>
        )}
        {p.button && <a className="wc-btn" href={p.href || undefined} onClick={(e) => { if (p.puck?.isEditing || !p.href) e.preventDefault(); else jump(e, p.href) }}>{p.button}</a>}
      </div>
    </El>
  )
}

function CreditsView({ p: raw, El }: { p: any; El: ElC }) {
  const p = raw
  return (
    <El p={p} type="credits">
      <div className={`wc-credits${bandOf(p)}`}>
        {(p.lines ?? []).map((l: any, i: number) => <p key={i} className={`k-${l.kind}`}>{l.text}</p>)}
      </div>
    </El>
  )
}

function GalleryView({ p, El }: { p: any; El: ElC }) {
  const env = useRsvpEnv()
  const own: any[] = p.images ?? []
  const fromForm = p.source === 'form' && env?.memories?.length ? env.memories.map((src) => ({ src, caption: '' })) : null
  const imgs = fromForm ?? own
  return (
    <El p={p} type="gallery">
      <div className={`blk-gal shape-${p.shape}`} style={{ gridTemplateColumns: `repeat(${p.columns ?? 3}, minmax(0, 1fr))`, gap: p.gap ?? 10 }}>
        {imgs.map((m: any, i: number) => <figure key={i}>{m.src ? <img src={m.src} alt={m.caption ?? ''} draggable={false} /> : <span>{p.puck?.isEditing ? 'Add picture' : ''}</span>}{m.caption && <figcaption>{m.caption}</figcaption>}</figure>)}
      </div>
    </El>
  )
}

function HashtagView({ p: raw, El }: { p: any; El: ElC }) {
  const p = useBound(raw)
  return <El p={p} type="hashtag"><div className="blk-tag"><strong>{p.tag}</strong>{p.line && <span>{p.line}</span>}</div></El>
}

function PictureView({ p, El }: { p: any; El: ElC }) {
  return <El p={p} type="picture">{p.src ? <img className="wc-pic" src={p.src} alt={p.alt ?? ''} draggable={false} style={{ maxWidth: p.max || undefined }} /> : <span>{p.puck?.isEditing ? 'Add a picture in the panel on the right' : ''}</span>}</El>
}

export const makeJournal = (El: ElC, elFields: Record<string, any>, elDefaults: Record<string, any>, imageField: any) => ({
  Hero: {
    label: 'Hero (names, dates, countdown)',
    fields: {
      eyebrow: t('Small line above the names'), title: t('Names (follow the form)'), line: t('Dates and place (follow the form)'), native: t('Line in another language (optional)'),
      art: imageField, mono: t('Monogram over the picture (follows the form)'), rsvp: t('RSVP button text (empty = none)'),
      links: arr('Other buttons', { label: t('Text'), href: t('Link (#pg-… scrolls to a page, or https://…)') }, { label: 'Button', href: '' }, 'label'),
      hashtag: t('Hashtag (follows the form)'), labelDays: t('Label under the days number'), labelCount: t('Label under the celebrations number'), labelNights: t('Label under the nights number'), ...elFields,
    },
    defaultProps: {
      eyebrow: 'We’re getting married', title: 'Anika & Rohan', line: '11–14 February 2028 · Cancún, Mexico', native: '', art: '/art/wc-hero.svg', mono: 'A · R', rsvp: 'RSVP', links: [],
      hashtag: '#AnikaFoundHerRo', labelDays: 'days to go', labelCount: 'celebrations', labelNights: 'nights',
      binds: [{ bind: 'names', field: 'title', sample: 'Anika & Rohan' }, { bind: 'range', field: 'line', sample: '11–14 February 2028 · Cancún, Mexico' }, { bind: 'hashtag', field: 'hashtag', sample: '#AnikaFoundHerRo' }],
      sampleDays: 120, sampleCount: 6, sampleNights: 4, ...elDefaults,
    },
    render: (p: any) => <HeroView p={p} El={El} />,
  },
  SaveDate: {
    label: 'Save the date (photo + words)',
    fields: { eyebrow: t('Small heading'), text: ta('Words (follow the form’s welcome message)'), sign: t('Sign-off (follows the names)'), photo: imageField, caption: t('Caption under the photo'), share: radio('Share on WhatsApp box', [['Show', 'yes'], ['Hide', 'no']]), shareText: ta('Message in the share box (use {names}, {where} and {link} for the names, dates and website address)'), shareLabel: t('Share button text'), ...elFields },
    defaultProps: {
      eyebrow: 'Save the date', text: 'Save the date! After six years, two cities and one very nervous proposal, we’re getting married by the sea. Four days of haldi, henna, dancing and margaritas, and we want you there for all of it. Formal invitation to follow.',
      sign: 'With love, Anika & Rohan', photo: '/art/wc-photo.svg', caption: 'The two of us on the beach in Goa, December 2026', share: 'yes', shareText: SHARE_TEXT, shareLabel: 'Share on WhatsApp',
      binds: [{ bind: 'story', field: 'text', sample: 'Save the date! After six years, two cities and one very nervous proposal, we’re getting married by the sea. Four days of haldi, henna, dancing and margaritas, and we want you there for all of it. Formal invitation to follow.' }, { bind: 'love', field: 'sign', sample: 'With love, Anika & Rohan' }],
      ...elDefaults,
    },
    render: (p: any) => <SaveDateView p={p} El={El} />,
  },
  Story: {
    label: 'Our story (chapters + years)',
    fields: { band: bandField,
      source, eyebrow: t('Small line (when written here)'), title: t('Heading'), image: imageField,
      chapters: arr('Chapters (when written here)', { label: t('Label'), text: ta('What happened') }, { label: 'How we met', text: '' }, 'label'),
      years: arr('Years (when written here)', { year: t('Year'), text: t('What happened'), image: imageField }, { year: '2020', text: '', image: '' }, 'year'),
      ...elFields,
    },
    defaultProps: {
      band: 'yes',       source: 'form', eyebrow: 'Six years, two cities', title: 'Our story', image: '/art/wc-proposal.svg',
      chapters: [
        { label: 'How we met', text: 'Diwali party at a friend’s flat in Bandra, Mumbai, October 2019. Rohan burnt the mithai, Anika laughed for ten minutes, and they argued about the best vada pav in the city until 2 am.' },
        { label: 'First date', text: 'Cutting chai at Marine Drive, followed by a very long walk.' },
        { label: 'Long distance', text: 'Anika moved to London for work in 2021. 412 video calls and 9 flights later, Rohan followed in 2023.' },
        { label: 'The proposal', text: 'Palolem Beach, Goa, 28 December 2026, at sunset. Rohan hid the ring in a coconut. Anika nearly drank it.' },
        { label: 'Why Cancún', text: 'Our first holiday together, and the place we promised to come back to.' },
      ],
      years: [
        { year: '2019', text: 'Met in Mumbai', image: '' }, { year: '2020', text: 'First trip together, Udaipur', image: '' }, { year: '2021', text: 'Long distance begins, Mumbai to London', image: '' },
        { year: '2023', text: 'Same city again, London', image: '' }, { year: '2024', text: 'Adopted Biscuit, our beagle', image: '/art/wc-beagle.svg' }, { year: '2026', text: 'Engaged in Goa', image: '' }, { year: '2028', text: 'Married in Cancún', image: '' },
      ],
      ...elDefaults,
    },
    render: (p: any) => <StoryView p={p} El={El} />,
  },
  Couple: {
    label: 'Meet the couple',
    fields: { band: bandField,
      source, eyebrow: t('Small heading'), title: t('Heading'), photoLabel: t('Words where a photo is missing ({name} = first name)'),
      people: arr('The two of you', { name: t('Name (empty = from the form)'), photo: imageField, bio: ta('About (when written here)') }, { name: '', photo: '', bio: '' }, 'name'),
      ...elFields,
    },
    defaultProps: {
      band: 'no',       source: 'form', eyebrow: 'Bride and groom', title: 'Meet the couple', photoLabel: 'Photo of {name}',
      people: [
        { name: '', sampleName: 'Anika', photo: '/art/wc-photo.svg', bio: 'Product designer in London. Grew up in Jaipur. Loves block printing, bad puns and Sunday markets. Will cry at every speech.' },
        { name: '', sampleName: 'Rohan', photo: '/art/wc-photo.svg', bio: 'Architect. Grew up in Delhi. Makes a mean butter chicken, owns too many sneakers and has been rehearsing his baraat dance since 2026.' },
      ],
      ...elDefaults,
    },
    render: (p: any) => <CoupleView p={p} El={El} />,
  },
  Roster: {
    label: 'Cards (party, schedule, packing list)',
    fields: { band: bandField,
      source: radio('Cards come from', [['Written here', 'here'], ['The events (one card per day)', 'events']]),
      rowStyle: radio('Rows', [['Name and role', 'split'], ['Time, name, place', 'stack']]),
      eyebrow: t('Small heading'), title: t('Heading'),
      cards: arr('Cards', { title: t('Card title'), tone: radio('Colour', [['Plain', ''], ['Rose', 'rose'], ['Teal', 'teal']]), rows: arr('Rows', { a: t('Small text (role or time)'), b: t('Main text'), c: t('Place (time, name, place rows)') }, { a: '', b: '', c: '' }, 'b') }, { title: 'Card', tone: '', rows: [] }, 'title'),
      ...elFields,
    },
    defaultProps: {
      band: 'yes',       source: 'here', rowStyle: 'split', eyebrow: 'Our favourite people', title: 'Wedding party',
      cards: [
        { title: 'Bride’s side', tone: 'rose', rows: [{ a: 'Maid of honour', b: 'Riya Kapoor', c: '' }, { a: 'Bridesmaid', b: 'Tara Shah', c: '' }, { a: 'Bridesmaid', b: 'Meera Iyer', c: '' }, { a: 'Bridesmaid', b: 'Zoya Khan', c: '' }] },
        { title: 'Groom’s side', tone: 'teal', rows: [{ a: 'Best man', b: 'Ishaan Mehta', c: '' }, { a: 'Groomsman', b: 'Arjun Shah', c: '' }, { a: 'Groomsman', b: 'Kabir Malhotra', c: '' }, { a: 'Groomsman', b: 'Dev Rao', c: '' }] },
      ],
      ...elDefaults,
    },
    render: (p: any) => <RosterView p={p} El={El} />,
  },
  Facts: {
    label: 'Facts (label and text)',
    fields: { band: bandField,
      eyebrow: t('Small heading'), title: t('Heading'), intro: ta('Words under the heading'), look: radio('Look', [['Ruled', 'ruled'], ['Plain', 'plain']]), columns: radio('Columns', [['2', 2], ['3', 3]]),
      items: arr('Facts', { label: t('Label'), text: ta('Text') }, { label: 'Label', text: '' }, 'label'), button: t('Button text (empty = none)'), href: t('Button link'), ...elFields,
    },
    defaultProps: { band: 'no', eyebrow: '', title: '', intro: '', look: 'ruled', columns: 2, items: [{ label: 'Fly into', text: 'Cancún International Airport (CUN)' }, { label: 'Getting around', text: 'Hotel shuttles run between every event.' }], button: '', href: '', ...elDefaults },
    render: (p: any) => <FactsView p={p} El={El} />,
  },
  Credits: {
    label: 'Families (centred lines)',
    fields: { band: bandField, lines: arr('Lines', { kind: radio('Style', [['Lead-in', 'lead'], ['Name', 'name'], ['Place', 'place'], ['And', 'and']]), text: t('Text') }, { kind: 'name', text: '' }, 'text'), ...elFields },
    defaultProps: {
      band: 'no',
      lines: [
        { kind: 'lead', text: 'Together with their families' }, { kind: 'name', text: 'Mr Rajesh & Mrs Sunita Mehta' }, { kind: 'place', text: 'Jaipur' }, { kind: 'and', text: 'and' },
        { kind: 'name', text: 'Mr Vikram & Mrs Neelam Kapoor' }, { kind: 'place', text: 'New Delhi' },
      ],
      ...elDefaults,
    },
    render: (p: any) => <CreditsView p={p} El={El} />,
  },
  Picture: {
    label: 'Picture (keeps its shape)',
    fields: { src: imageField, alt: t('Description (for screen readers)'), max: { type: 'number' as const, label: 'Widest it may be (px)', min: 80, max: 1200, step: 10 }, ...elFields },
    defaultProps: { src: '', alt: '', max: 600, align: 'center', ...elDefaults },
    render: (p: any) => <PictureView p={p} El={El} />,
  },
  Gallery: {
    label: 'Photo gallery',
    fields: {
      source, images: arr('Pictures (when written here)', { src: imageField, caption: t('Caption') }, { src: '', caption: '' }, 'caption'),
      columns: radio('Columns', [['2', 2], ['3', 3], ['4', 4]]), gap: { type: 'number' as const, label: 'Space between (px)', min: 0, max: 40 },
      shape: radio('Shape', [['Square', 'square'], ['Rounded', 'rounded'], ['Round', 'circle']]), ...elFields,
    },
    defaultProps: { source: 'form', images: [{ src: '', caption: '' }, { src: '', caption: '' }, { src: '', caption: '' }], columns: 3, gap: 10, shape: 'rounded', ...elDefaults },
    render: (p: any) => <GalleryView p={p} El={El} />,
  },
  Hashtag: {
    label: 'Hashtag',
    fields: { tag: t('Hashtag (follows the form)'), line: t('Line under it'), ...elFields },
    defaultProps: { tag: '#AnkushWedsJennifer', line: 'Share your photos with us', ...elDefaults },
    render: (p: any) => <HashtagView p={p} El={El} />,
  },
})

export const JOURNAL_NAMES = ['Hero', 'SaveDate', 'Story', 'Couple', 'Roster', 'Facts', 'Credits', 'Picture']
export const JOURNAL_LABEL: Record<string, string> = { Hero: 'Hero (names, dates)', SaveDate: 'Save the date', Story: 'Our story', Couple: 'Meet the couple', Roster: 'Cards (party, schedule)', Facts: 'Facts', Credits: 'Families', Picture: 'Picture' }
export const JOURNAL_TYPE: Record<string, string> = { Hero: 'hero', SaveDate: 'savedate', Story: 'story', Couple: 'couple', Roster: 'roster', Facts: 'facts', Credits: 'credits', Picture: 'picture' }
