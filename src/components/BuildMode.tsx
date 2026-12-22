'use client'
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { themeOf } from '../data'
import { detailsProblem, stepDone } from '../details'
import type { AppState } from '../types'
import type { Api } from '../App'
import { DetailsStep } from './build/DetailsStep'
import { EventsStep } from './build/EventsStep'
import { GuestsStep } from './build/GuestsStep'
import { TemplateStep } from './build/TemplateStep'
import { Preview } from './Preview'
import { replayIntro, useHasIntro } from '../puck/scrapbook'
import { useSitePreview } from '../previewContext'

const STEPS = ['Template', 'Wedding details', 'Events', 'Guests & memories']
const noop = () => {}

export function BuildMode({ state, api, device = 'desktop' }: { state: AppState; api: Api; device?: 'desktop' | 'mobile' }) {
  const sitePreview = useSitePreview()
  const hasIntro = useHasIntro()
  const n = state.step
  const done = stepDone(state)
  const problem = n === 2 ? detailsProblem(state) : null
  const count = done.filter(Boolean).length
  // when a cover photo is added, scroll the live preview to where it shows (the "Save the date" polaroid, if the template has one)
  const cover = state.sections.find((x) => x.kind === 'home')?.photo
  const lastCover = useRef(cover)
  useEffect(() => {
    if (cover === lastCover.current) return
    lastCover.current = cover
    if (!cover || !/^(data:|https?:)/.test(cover)) return
    const t = setTimeout(() => document.querySelector('.live .wc-polaroid')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 400)
    return () => clearTimeout(t)
  }, [cover])

  return (
    <main className="build">
      <nav className="bnav">
        <p className="caps">Build your website</p>
        <div className="bar-track"><i style={{ width: `${(count / 4) * 100}%` }} /></div>
        <small>{count} of 4 steps done</small>
        <ol>
          {STEPS.map((label, i) => (
            <li key={label}>
              <button className={n === i + 1 ? 'on' : ''} onClick={() => api.setStep((i + 1) as 1 | 2 | 3 | 4)}>
                <span className={`dot ${done[i] ? 'done' : ''}`}>{done[i] ? '✓' : i + 1}</span>
                {label}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section className="bmain">
        <div className="bscroll">
          {n === 1 && <TemplateStep state={state} api={api} />}
          {n === 2 && <DetailsStep state={state} api={api} />}
          {n === 3 && <EventsStep state={state} api={api} />}
          {n === 4 && <GuestsStep state={state} api={api} />}
        </div>
        {n > 1 && (
          <footer className="bfoot">
            <button className="btn" onClick={() => api.setStep((n - 1) as 1 | 2 | 3 | 4)}>Back</button>
            <span className="grow" />
            {problem && <span className="warn">{problem}</span>}
            {n < 4 ? (
              <button className="btn light" disabled={!!problem} onClick={() => api.setStep((n + 1) as 1 | 2 | 3 | 4)}>Continue</button>
            ) : (
              <button className="btn light" onClick={() => api.setMode('customise')}>Finish &amp; customise</button>
            )}
          </footer>
        )}
      </section>

      {n > 1 && (
        <aside className="live">
          <div className="live-head">
            <span className="caps">Live preview</span>
            {hasIntro && <button type="button" className="link-btn" onClick={replayIntro} title="Go back to the first screen guests see, before they tap">↺ Replay opening</button>}
            <a onClick={() => api.setMode('customise')}>Customise this site →</a>
          </div>
          <div className="live-scroll">
            <div className={`live-zoom ${device}${device === 'desktop' && themeOf(api.templateId()).starter?.flow ? ' wide' : ''}`} style={themeOf(api.templateId()).vars as CSSProperties}>
              {sitePreview ? (device === 'mobile' ? <div className="tpl-render mobile">{sitePreview(state.sections, { device, idp: 'live-' })}</div> : sitePreview(state.sections, { device, idp: 'live-' })) : (
                <Preview readOnly idp="live-" memories={state.memories} sections={state.sections} selectedId="" elSelected={null} device={device}
                  onSelect={noop} onAdd={noop} onMove={noop} onShift={noop} onHide={noop} onPatch={noop} onPatchEl={noop} />
              )}
            </div>
          </div>
        </aside>
      )}
    </main>
  )
}
