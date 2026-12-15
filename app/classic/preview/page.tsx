'use client'
import { useEffect, useState } from 'react'
import { Preview } from '../../../src/components/Preview'
import { initialState } from '../../../src/data'
import type { AppState } from '../../../src/types'

const noop = () => {}

/** Read-only view of the site as saved by the editor (the basis for "Publish"). */
export default function PreviewPage() {
  const [state, setState] = useState<AppState | null>(null)
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')

  useEffect(() => {
    try {
      const raw = localStorage.getItem('wb-poc-v4')
      setState(raw ? (JSON.parse(raw) as AppState) : initialState())
    } catch {
      setState(initialState())
    }
  }, [])

  if (!state) return null
  return (
    <div className="preview-page">
      <div className="pp-bar">
        <a href="/classic">← Back to editor</a>
        <span className="grow" />
        <div className="seg device">
          <button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
          <button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</button>
        </div>
      </div>
      <Preview
        readOnly
        memories={state.memories}
        sections={state.sections}
        selectedId=""
        elSelected={null}
        device={device}
        onSelect={noop}
        onAdd={noop}
        onMove={noop}
        onShift={noop}
        onHide={noop}
        onPatch={noop}
        onPatchEl={noop}
      />
    </div>
  )
}
