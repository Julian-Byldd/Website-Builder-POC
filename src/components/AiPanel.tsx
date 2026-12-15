'use client'
import { useState } from 'react'
import { SCHEMA_INFO, applyOps, localInterpret, siteContext } from '../ai'
import type { Op } from '../ai'
import type { AppState } from '../types'
import type { Api } from '../App'

const IDEAS = [
  'Make the sangeet more playful',
  'Use Starlit dance floor for the sangeet',
  'Centre everything and give it more space',
  'Switch to the Mehfil template',
  'Hide the welcome party',
]

export function AiPanel({ state, api, onClose }: { state: AppState; api: Api; onClose: () => void }) {
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<{ ops: Op[]; done: string[]; skipped: string[]; message: string; source: 'claude' | 'offline' } | null>(null)
  const [err, setErr] = useState('')

  const run = async (text = prompt) => {
    if (!text.trim() || busy) return
    setBusy(true); setErr(''); setRes(null)
    let ops: Op[] = [], message = '', source: 'claude' | 'offline' = 'claude'
    try {
      const r = await fetch('/api/ai', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: text, context: siteContext(state), schema: SCHEMA_INFO }),
      })
      if (r.status === 501) { source = 'offline'; ops = localInterpret(text, state) }
      else if (!r.ok) throw new Error('The AI service did not respond. Try again.')
      else { const j = await r.json(); ops = j.ops ?? []; message = j.message ?? '' }
      const { done, skipped } = applyOps(state, ops)
      setRes({ ops, done, skipped, message, source })
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong.')
    }
    setBusy(false)
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal small ai" onClick={(e) => e.stopPropagation()}>
        <div className="modal-body">
          <button className="x-btn" onClick={onClose} aria-label="Close">✕</button>
          <p className="caps2">Edit with AI</p>
          <h2 className="modal-h">What would you like to change?</h2>
          <textarea rows={3} placeholder="e.g. Make the mehendi greener and more relaxed" value={prompt} onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run() }} />
          <div className="fchips sm">
            {IDEAS.map((i) => <button key={i} onClick={() => (setPrompt(i), run(i))}>{i}</button>)}
          </div>
          {err && <p className="ai-err">{err}</p>}
          {res && (
            <div className="ai-res">
              {res.message && <p className="ai-msg">{res.message}</p>}
              {res.done.length ? (
                <>
                  <p className="label first">Proposed changes</p>
                  <ul>{res.done.map((d, i) => <li key={i}>{d}</li>)}</ul>
                </>
              ) : <p className="note">No changes found for that request. Try naming an event, a theme or a template.</p>}
              {res.skipped.length > 0 && <p className="note">Skipped {res.skipped.length} invalid change{res.skipped.length === 1 ? '' : 's'}.</p>}
              {res.source === 'offline' && <p className="note">Offline mode: no AI key is set on the server, so simple keyword rules were used. Add <code>ANTHROPIC_API_KEY</code> for full AI edits.</p>}
            </div>
          )}
        </div>
        <div className="modal-foot split">
          <span className="note" style={{ margin: 0 }}>You can undo with Ctrl+Z.</span>
          <div className="foot-btns">
            <button className="btn ghost" onClick={onClose}>Close</button>
            {res && res.done.length > 0 ? (
              <button className="btn light" onClick={() => { api.applyOps(res.ops); onClose() }}>Apply changes</button>
            ) : (
              <button className="btn light" disabled={busy || !prompt.trim()} onClick={() => run()}>{busy ? 'Thinking…' : 'Suggest changes'}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
