'use client'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { PHOTO_ART, themeOf } from '../../data'
import { getDetails, slugStatus, slugSuggestions } from '../../details'
import { PATH_MODE, ROOT_DOMAIN, siteHost } from '../../domain'
import { readImage } from '../../image'
import type { AppState } from '../../types'
import type { Api } from '../../App'
import { PhotoArt } from '../PhotoArt'
import { PhotoPick } from './PhotoPick'
import { MoreCard } from './MoreCard'
import { MoodboardPicker } from '../../puck/config'

const fmt = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

function Card({ title, req, children, sub }: { title: string; req?: boolean; sub?: string; children: React.ReactNode }) {
  return (
    <div className="bcard">
      <div className="bcard-h"><h3>{title}</h3><span className={`tag ${req ? 'req' : ''}`}>{req ? 'Required' : 'Optional'}</span></div>
      {sub && <p className="sub s">{sub}</p>}
      {children}
    </div>
  )
}

const CHAPTER_IDEAS = ['How we met', 'First date', 'The proposal', 'Long distance', 'Why this place']

/** The couple's story, written once here. Templates with a story section (and the "meet the couple" section) show it; the preview fills in as you type. */
function StoryCard({ state, api }: { state: AppState; api: Api }) {
  const s = state.story ?? {}
  const chapters = s.chapters ?? []
  const years = s.years ?? []
  const setChapter = (i: number, p: Partial<{ label: string; text: string }>) => api.setStory({ chapters: chapters.map((c, k) => (k === i ? { ...c, ...p } : c)) })
  const setYear = (i: number, p: Partial<{ year: string; text: string; image: string }>) => api.setStory({ years: years.map((c, k) => (k === i ? { ...c, ...p } : c)) })
  return (
    <Card title="Your story" sub="Tell guests how you met. Templates with a story section show it, and the preview fills in as you type. Leave it alone and the template's sample story stays.">
      <label className="field">Line above your story <em>Optional</em>
        <input placeholder="Six years, two cities" value={s.eyebrow ?? ''} onChange={(e) => api.setStory({ eyebrow: e.target.value })} />
      </label>
      <p className="label first">Chapters</p>
      {chapters.map((c, i) => (
        <div className="srow" key={i}>
          <input className="slab" placeholder="How we met" value={c.label} onChange={(e) => setChapter(i, { label: e.target.value })} />
          <textarea rows={2} placeholder="What happened" value={c.text} onChange={(e) => setChapter(i, { text: e.target.value })} />
          <button className="icon-x" title="Remove" onClick={() => api.setStory({ chapters: chapters.filter((_, k) => k !== i) })}>✕</button>
        </div>
      ))}
      <div className="fchips sm">
        {CHAPTER_IDEAS.filter((l) => !chapters.some((c) => c.label === l)).map((l) => <button key={l} onClick={() => api.setStory({ chapters: [...chapters, { label: l, text: '' }] })}>+ {l}</button>)}
        <button onClick={() => api.setStory({ chapters: [...chapters, { label: '', text: '' }] })}>+ Your own</button>
      </div>
      <p className="label">Years</p>
      {years.map((y, i) => (
        <div className="srow year" key={i}>
          <input className="syr" placeholder="2019" value={y.year} onChange={(e) => setYear(i, { year: e.target.value })} />
          <input placeholder="Met in Mumbai" value={y.text} onChange={(e) => setYear(i, { text: e.target.value })} />
          <button className="icon-x" title="Remove" onClick={() => api.setStory({ years: years.filter((_, k) => k !== i) })}>✕</button>
          <PhotoPick value={y.image} label="Add a photo" size={500} onPick={(src) => setYear(i, { image: src })} />
        </div>
      ))}
      <div className="fchips sm"><button onClick={() => api.setStory({ years: [...years, { year: '', text: '' }] })}>+ Add a year</button></div>
      <p className="label">Photos</p>
      <div className="two">
        <div><p className="sub s">Beside your story</p><PhotoPick value={s.photo} onPick={(src) => api.setStory({ photo: src })} /></div>
        <div />
        <div><p className="sub s">Partner one</p><PhotoPick value={s.photoA} onPick={(src) => api.setStory({ photoA: src })} /></div>
        <div><p className="sub s">Partner two</p><PhotoPick value={s.photoB} onPick={(src) => api.setStory({ photoB: src })} /></div>
      </div>
      <div className="two">
        <label className="field">About partner one <em>Optional</em><textarea rows={3} placeholder="A line or two about them" value={s.bioA ?? ''} onChange={(e) => api.setStory({ bioA: e.target.value })} /></label>
        <label className="field">About partner two <em>Optional</em><textarea rows={3} placeholder="A line or two about them" value={s.bioB ?? ''} onChange={(e) => api.setStory({ bioB: e.target.value })} /></label>
      </div>
      <label className="field">Hashtag <em>Optional</em>
        <input placeholder="#YourNamesHere" value={s.hashtag ?? ''} onChange={(e) => api.setStory({ hashtag: e.target.value })} />
      </label>
    </Card>
  )
}

export function DetailsStep({ state, api }: { state: AppState; api: Api }) {
  const d = getDetails(state)
  const [more, setMore] = useState(false)
  const status = slugStatus(state.slug)
  const evDates = state.sections.filter((s) => s.kind === 'event' && s.visible && s.date).map((s) => s.date).sort()
  const a = d.firstDay || evDates[0]
  const b = d.lastDay || evDates[evDates.length - 1]
  const vars = themeOf(api.templateId()).vars as CSSProperties
  const upload = async (f?: File | null) => {
    if (!f) return
    const url = await readImage(f)
    api.addPhoto(url)
    api.setDetail({ coverPhoto: url })
  }

  return (
    <div className="bstep narrow">
      <p className="caps">Step 2 of 4 · Wedding details</p>
      <h1 className="h1">Your wedding details.</h1>
      <p className="sub">Watch it fill the preview as you type.</p>

      <Card title="The two of you" req>
        <div className="two">
          <label className="field">Partner one<input value={d.p1} onChange={(e) => api.setDetail({ p1: e.target.value })} /></label>
          <label className="field">Partner two<input value={d.p2} onChange={(e) => api.setDetail({ p2: e.target.value })} /></label>
        </div>
        <label className="field">Wedding title <em>Optional</em>
          <input value={d.weddingTitle} onChange={(e) => api.setDetail({ weddingTitle: e.target.value })} />
        </label>
      </Card>

      <Card title="When and where" req>
        <div className="two">
          <label className="field">First day<input type="date" value={d.firstDay} onChange={(e) => api.setDetail({ firstDay: e.target.value })} /></label>
          <label className="field">Last day<input type="date" value={d.lastDay} min={d.firstDay || undefined} onChange={(e) => api.setDetail({ lastDay: e.target.value })} /></label>
        </div>
        <label className="field">Location<input placeholder="City, country" value={d.location} onChange={(e) => api.setDetail({ location: e.target.value })} /></label>
        {a && <small className="shown">Shown as: {fmt(a)} – {fmt(b ?? a)}</small>}
      </Card>

      <Card title="Cover and welcome">
        <div className="cover-row">
          <div className="cover-l">
            <div className="cover-prev" style={vars}>
              <PhotoArt src={d.coverPhoto} />
            </div>
            <label className="btn wide upload">
              Upload a photo
              <input type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
            </label>
            <MoodboardPicker onPick={(src) => { api.addPhoto(src); api.setDetail({ coverPhoto: src }) }} />
          </div>
          <div className="cover-r">
            <p className="label first">Or pick one of your photos</p>
            <div className="pgrid" style={vars}>
              {[...PHOTO_ART.map((p) => p.id), ...state.photos].map((src, i) => (
                <button key={i} className={d.coverPhoto === src ? 'on' : ''} onClick={() => api.setDetail({ coverPhoto: src })}>
                  <PhotoArt src={src} />
                </button>
              ))}
            </div>
            <label className="field">Welcome message
              <textarea rows={4} value={d.welcome} onChange={(e) => api.setDetail({ welcome: e.target.value })} />
            </label>
          </div>
        </div>
      </Card>

      {themeOf(api.templateId()).starter?.flow && <StoryCard state={state} api={api} />}

      {themeOf(api.templateId()).starter?.flow && <MoreCard state={state} api={api} />}

      <Card title="Your website link" req sub="This goes on your save the dates, so keep it short and easy to say out loud.">
        <div className="slug">
          <input value={state.slug} onChange={(e) => api.setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''))} />
          <span>{PATH_MODE ? `on ${ROOT_DOMAIN}/site/` : `.${ROOT_DOMAIN}`}</span>
        </div>
        <p className={`avail ${status}`}>
          <i />
          {status === 'ok' && `${siteHost(state.slug)} is available.`}
          {status === 'taken' && `${siteHost(state.slug)} is already taken.`}
          {status === 'invalid' && 'Use 3 to 40 letters, numbers or hyphens, starting and ending with a letter or number.'}
        </p>
        <div className="fchips sm">
          {slugSuggestions(d.p1, d.p2, d.location).map((s) => <button key={s} onClick={() => api.setSlug(s)}>{s}</button>)}
        </div>
        <button className="link more" onClick={() => setMore(!more)}>{more ? '▾' : '▸'} More options</button>
        {more && <p className="sub s">Custom domains (like yournames.com) are not part of this POC.</p>}
      </Card>
    </div>
  )
}
