import { useState } from 'react'
import { downloadTemplate } from '../templates'
import type { ReactNode } from 'react'
import { ALL_THEMES, THEMES, withTemplate } from '../data'
import { KIND_LABEL, KIND_NOTE, templateKind } from '../types'
import type { Theme, AppState, TemplateKind } from '../types'
import type { Api } from '../App'
import { Preview } from './Preview'
import { useSitePreview } from '../previewContext'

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
  if (id === 'mehfil')
    return (
      <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <rect width="320" height="150" fill="#2a1226" />
        <rect x="120" y="14" width="80" height="50" rx="4" fill="#5a2a4c" stroke="#e0a98f" />
        <text x="160" y="92" textAnchor="middle" fontFamily="Playfair Display, serif" fontSize="17" fill="#f7e9e2">Partner one</text>
        <text x="160" y="112" textAnchor="middle" fontFamily="Playfair Display, serif" fontSize="17" fill="#e0a98f">&amp; Ankush</text>
        <path d="M130 130h60" stroke="#e0a98f" />
      </svg>
    )
  if (id === 'aangan')
    return (
      <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <rect width="320" height="150" fill="#f7ecdd" />
        <rect x="170" y="20" width="120" height="110" rx="8" fill="#c4552b" />
        <path d="M200 130V80a30 30 0 0 1 60 0v50z" fill="#efdcc3" />
        <text x="30" y="60" fontFamily="Cormorant Garamond, serif" fontSize="19" fill="#4a2a1a">Partner one</text>
        <text x="30" y="82" fontFamily="Cormorant Garamond, serif" fontSize="19" fill="#c4552b">&amp; Ankush</text>
        <path d="M30 98h70" stroke="#c4552b" />
      </svg>
    )
  if (id !== 'linen') {
    // templates added through the API have no hand-drawn thumbnail: draw one from their own colours
    const t = THEMES.find((x) => x.id === id) ?? ALL_THEMES.find((x) => x.id === id)
    const v = t?.vars ?? {}
    const shape = t?.style?.photoShape ?? 'rect'
    const fill = v['--accent'] ?? '#ccc'
    return (
      <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <rect width="320" height="150" fill={v['--bg'] ?? '#222'} />
        {t?.style?.frame && t.style.frame !== 'none' && <rect x="8" y="8" width="304" height="134" fill="none" stroke={fill} strokeWidth={t.style.frame === 'double' ? 3 : 1} opacity=".6" />}
        <text x="26" y="62" fontFamily={v['--serif']} fontSize="18" fill={v['--ink'] ?? '#fff'}>Partner one</text>
        <text x="26" y="84" fontFamily={v['--serif']} fontSize="18" fill={fill}>&amp; Ankush</text>
        <rect x="26" y="102" width="56" height="16" rx={t?.style?.button === 'square' ? 0 : 8} fill={fill} />
        {shape === 'circle' || shape === 'oval' ? <ellipse cx="234" cy="75" rx={shape === 'circle' ? 48 : 40} ry="48" fill={v['--bg2'] ?? '#111'} stroke={fill} />
          : shape === 'arch' ? <path d="M190 125V70a44 44 0 0 1 88 0v55z" fill={v['--bg2'] ?? '#111'} stroke={fill} />
          : shape === 'hex' ? <polygon points="212,32 256,32 282,75 256,118 212,118 186,75" fill={v['--bg2'] ?? '#111'} stroke={fill} />
          : <rect x="190" y="30" width="88" height="92" rx={shape === 'rounded' ? 18 : 2} fill={v['--bg2'] ?? '#111'} stroke={fill} />}
      </svg>
    )
  }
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
  const sitePreview = useSitePreview()
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const t = (THEMES.find((x) => x.id === tplId) ?? ALL_THEMES.find((x) => x.id === tplId))!
  const themed = withTemplate(state.sections, tplId)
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
          {sitePreview ? <div className={`tpl-render ${device}`}>{sitePreview(themed, { device, idp: 'tpl-' })}</div> : (
            <Preview readOnly idp="tpl-" memories={state.memories} sections={themed} selectedId="" elSelected={null} device={device}
              onSelect={noop} onAdd={noop} onMove={noop} onShift={noop} onHide={noop} onPatch={noop} onPatchEl={noop} />
          )}
        </div>
      </div>
    </div>
  )
}


export function TemplateCard({ t, on, onUse, onView, useLabel, onLabel, disableOn = false, big = false, onDelete }: {
  t: Theme; on: boolean; onUse: () => void; onView?: () => void; onDelete?: () => void; useLabel: string; onLabel: string; disableOn?: boolean; big?: boolean
}) {
  return (
    <div className={`tcard ${on ? 'on' : ''} ${big ? 'big' : ''}`}>
      <div className="tthumb">
        <TemplateThumb id={t.id} />
        {on && <span className="badge">Your template</span>}
        {(t.aiCreated || t.category === 'AI looks') && !on && <span className="badge">Made by AI</span>}
      </div>
      <div className="tbody">
        <small className="caps2">{t.category}</small>
        <b>{t.name}</b>
        <p>{t.blurb}</p>
        <div className="sw">{t.swatch.map((c) => <i key={c} style={{ background: c }} />)}</div>
        <div className="trow">
          {onView && <button className="icon round" title="Preview with your content" onClick={onView}>👁</button>}
          {t.aiCreated && <button className="icon round" title="Download this template as a file" onClick={() => downloadTemplate(t)}>⬇</button>}
          {onDelete && (t.aiCreated || t.category === 'AI looks') && <button className="icon round" title={on ? 'Delete this template (in use: your site goes back to Rajwada)' : 'Delete this template (made by the AI)'} onClick={onDelete}>🗑</button>}
          <button className="btn grow" disabled={on && disableOn} onClick={onUse}>{on ? onLabel : useLabel}</button>
        </div>
      </div>
    </div>
  )
}

/** Templates split into the three kinds, each with a short note on how events behave in it. */
export function KindGroups({ list, render, grid = true }: { list: Theme[]; render: (t: Theme) => ReactNode; grid?: boolean }) {
  return (
    <>
      {(['website', 'layout', 'scrapbook'] as TemplateKind[]).map((k) => {
        const items = list.filter((t) => templateKind(t) === k)
        if (!items.length) return null
        return (
          <section key={k} className="kind-group">
            <h3 className="kind-h">{KIND_LABEL[k]}</h3>
            <p className="hint tight">{KIND_NOTE[k]}</p>
            {grid ? <div className="tgrid">{items.map(render)}</div> : items.map(render)}
          </section>
        )
      })}
    </>
  )
}
