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
    </div>
  )
}
