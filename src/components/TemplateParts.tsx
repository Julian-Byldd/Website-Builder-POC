import { useState } from 'react'
import { THEMES } from '../data'
import type { Theme, AppState } from '../types'
import type { Api } from '../App'
import { Preview } from './Preview'

export function TemplateThumb({ id }: { id: string }) {
  if (id === 'rajwada')
    return (
      <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <rect width="320" height="150" fill="#143c35" />
        <path d="M110 150V70a50 50 0 0 1 100 0v80z" fill="#0f2f2a" stroke="#d9c27a" strokeWidth="1.5" />
        <path d="M160 14l8 8-8 8-8-8z" fill="none" stroke="#d9c27a" />
        <text x="160" y="76" textAnchor="middle" fontFamily="Cormorant Garamond, serif" fontSize="16" fill="#f3e9d2">Partner one</text>
        <text x="160" y="94" textAnchor="middle" fontFamily="Cormorant Garamond, serif" fontSize="16" fill="#f3e9d2">&amp; Ankush</text>
      </svg>
    )
  if (id === 'sheesh-mahal')
    return (
      <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <rect width="320" height="150" fill="#efe3c6" />
        <rect x="104" y="14" width="112" height="130" fill="#fbf4e4" stroke="#a8803a" strokeWidth="2" />
        <rect x="110" y="20" width="100" height="118" fill="none" stroke="#c9a24e" />
        <circle cx="160" cy="44" r="10" fill="none" stroke="#a8803a" />
        <text x="160" y="80" textAnchor="middle" fontFamily="Playfair Display, serif" fontSize="11" fill="#a8803a">PARTNER ONE</text>
        <text x="160" y="96" textAnchor="middle" fontFamily="Playfair Display, serif" fontSize="11" fill="#a8803a">&amp; ANKUSH</text>
        <rect x="40" y="40" width="50" height="86" fill="#d9bd78" transform="rotate(-8 65 83)" />
      </svg>
    )
  return (
    <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="320" height="150" fill="#f3f8fb" />
      {Array.from({ length: 10 }).map((_, i) => <path key={i} d={`M${i * 32 + 4} 0h24v12a12 12 0 0 1-24 0z`} fill="#1d3b57" />)}
      <text x="160" y="52" textAnchor="middle" fontFamily="DM Sans, sans-serif" fontWeight="300" fontSize="15" fill="#1d3b57">Partner one &amp; Ankush</text>
      <circle cx="160" cy="98" r="18" fill="#e6d3a8" />
      <rect y="100" width="320" height="50" fill="#2f7ba5" />
    </svg>
  )
}

export function TemplatePreview({ tplId, state, api, onClose }: { tplId: string; state: AppState; api: Api; onClose: () => void }) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const t = THEMES.find((x) => x.id === tplId)!
  const themed = state.sections.map((s) => ({ ...s, themeId: tplId }))
  const noop = () => {}
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-bar">
          <b>{t.name}</b>
          <span className="muted"> · with your names, dates and events</span>
          <span className="grow" />
          <div className="seg">
            <button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
            <button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</button>
          </div>
          <button className="icon close" onClick={onClose} title="Close">✕</button>
          <button className="btn light" onClick={() => (api.applyTemplate(tplId), onClose())}>Use this template</button>
        </div>
        <div className="modal-body">
          <div className="placeholder-note">
            Placeholder template. The final {t.name} design is being built separately. This preview uses its colours and type with your real content.
          </div>
          <Preview readOnly idp="tpl-" memories={state.memories} sections={themed} selectedId="" elSelected={null} device={device}
            onSelect={noop} onAdd={noop} onMove={noop} onShift={noop} onHide={noop} onPatch={noop} onPatchEl={noop} />
        </div>
      </div>
    </div>
  )
}


export function TemplateCard({ t, on, onUse, onView, useLabel, onLabel, disableOn = false, big = false }: {
  t: Theme; on: boolean; onUse: () => void; onView: () => void; useLabel: string; onLabel: string; disableOn?: boolean; big?: boolean
}) {
  return (
    <div className={`tcard ${on ? 'on' : ''} ${big ? 'big' : ''}`}>
      <div className="tthumb">
        <TemplateThumb id={t.id} />
        {on && <span className="badge">Your template</span>}
      </div>
      <div className="tbody">
        <small className="caps2">{t.category}</small>
        <b>{t.name}</b>
        <p>{t.blurb}</p>
        <div className="sw">{t.swatch.map((c) => <i key={c} style={{ background: c }} />)}</div>
        <div className="trow">
          <button className="icon round" title="Preview with your content" onClick={onView}>👁</button>
          <button className="btn grow" disabled={on && disableOn} onClick={onUse}>{on ? onLabel : useLabel}</button>
        </div>
      </div>
    </div>
  )
}
