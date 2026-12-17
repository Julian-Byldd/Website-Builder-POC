'use client'
import { useEffect, useState } from 'react'
import { siteHost } from './domain'
import { initialState } from './data'
import { createApi } from './api'
import { loadTemplates } from './templates'
import { useHistory } from './hooks'
import type { AppState, El, Group, Household, Invite, Section, Tone } from './types'
import { BuildMode } from './components/BuildMode'
import { LeftPanel } from './components/LeftPanel'
import { Preview } from './components/Preview'
import { RightPanel } from './components/RightPanel'
import { AiPanel } from './components/AiPanel'
import { applyOps } from './ai'
import type { Op } from './ai'

export type { Api } from './api'

export default function App() {
  const { state, set, undo, redo, reset, canUndo, canRedo } = useHistory<AppState>(initialState)
  const [, setTplCount] = useState(0)
  useEffect(() => { loadTemplates().then(setTplCount) }, [])
  const [ai, setAi] = useState(false)
  const [tab, setTab] = useState<'Structure' | 'Add' | 'Photos' | 'Templates'>('Structure')
  const sel = state.sections.find((s) => s.id === state.selectedId) ?? state.sections[0]

  const api = createApi(state, set)

  // keep the preview scrolled to whatever is being edited
  useEffect(() => {
    if (state.mode !== 'customise') return
    document.getElementById(`sec-${state.selectedId}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [state.selectedId, state.mode])

  // keyboard undo / redo
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).matches('input,textarea')) return
      if (e.key === 'z') (e.preventDefault(), e.shiftKey ? redo() : undo())
      if (e.key === 'y') (e.preventDefault(), redo())
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [undo, redo])

  return (
    <div className="app">
      <header className="top">
        <h1>Website &amp; invites</h1>
      </header>
      <div className="bar">
        <div className="seg modes">
          <button className={state.mode === 'build' ? 'on' : ''} onClick={() => api.setMode('build')}>Build</button>
          <button className={state.mode === 'customise' ? 'on' : ''} onClick={() => api.setMode('customise')}>Customise</button>
        </div>
        <span className="url">{siteHost(state.slug)}</span>
        <span className="status">● Not published</span>
        <div className="grow" />
        <button className="icon-btn" disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)">↶</button>
        <button className="icon-btn" disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Y)">↷</button>
        {state.mode === 'customise' && <div className="seg device">
          <button className={state.device === 'desktop' ? 'on' : ''} onClick={() => set((s) => ({ ...s, device: 'desktop' }))}>Desktop</button>
          <button className={state.device === 'mobile' ? 'on' : ''} onClick={() => set((s) => ({ ...s, device: 'mobile' }))}>Mobile</button>
        </div>}
        <button className="btn" onClick={() => (localStorage.clear(), reset(initialState()))}>Reset</button>
        <a className="btn light" href="/classic/preview" target="_blank" rel="noreferrer">Preview site</a>
        <button className="btn light">Publish</button>
      </div>
      {ai && <AiPanel state={state} api={api} onClose={() => setAi(false)} />}
      {state.mode === 'build' ? (
        <BuildMode state={state} api={api} />
      ) : (
      <main className="work">
        <LeftPanel state={state} api={api} tab={tab} onTab={setTab} />
        <Preview
          sections={state.sections}
          selectedId={state.selectedId}
          elSelected={state.elSelected}
          device={state.device}
          onSelect={api.select}
          onMove={api.moveSection}
          onShift={api.shift}
          onHide={(id) => api.setVisible(id, false)}
          onAdd={api.addEl}
          onPatch={api.patch}
          onPatchEl={api.patchEl}
          memories={state.memories}
        />
        <RightPanel s={sel} api={api} elId={state.elSelected} settings={state.selectedId === 'settings'} onBrowse={() => setTab('Templates')} />
      </main>
      )}
    </div>
  )
}
