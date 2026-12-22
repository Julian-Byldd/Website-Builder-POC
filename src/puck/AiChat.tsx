'use client'
import { canonOf } from './device'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useGetPuck, usePuck } from '@measured/puck'
import { SCHEMA_INFO, applyOps, localInterpret, siteContext } from '../ai'
import type { Op } from '../ai'
import { fromState, toState } from './adapter'
import { applyPuckOps, localPuckOps, puckContext, puckSchema } from '../puckOps'
import type { PuckOp } from '../puckOps'

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Msg { role: 'user' | 'ai'; text: string; done?: string[]; skipped?: number; offline?: boolean; undone?: boolean; before?: unknown }

const IDEAS = [
  'Make the sangeet more playful',
  'Use the Mehfil template',
  'Centre everything and give it more space',
  'Hide the welcome party',
  'Give the cover a gold gradient',
  'Add a schedule to the wedding page',
  'Centre the title and make it wider',
]

/** A floating button that opens a chat sidebar. Each message becomes a short list of typed edits that are checked and applied to the site (Undo takes them back). */
import { currentTemplate } from './site'
import { THEMES } from '../data'
import { templateKind } from '../types'
import { loadTemplates } from '../templates'
const tplInfo = (d: any) => { const id = currentTemplate(d); const t = THEMES.find((x) => x.id === id); return { id, name: t?.name ?? id, kind: templateKind(t), eventsAre: templateKind(t) === 'scrapbook' ? 'listed in the Details tap sticker, not separate pages' : 'sections of the site' } }
export function AiChat() {
  const getPuck = useGetPuck()
  const { dispatch } = usePuck()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'ai', text: 'Hi! Tell me what to change on your website, for example “make the sangeet more playful” or “switch to the Mehfil template”. I can change templates, themes, tone, layout and text, add or remove events and blocks (gallery, schedule, FAQ, quote, registry and more) and set gradient, pattern, image or video backgrounds.' }])
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs, open, busy])

  const send = async (t = text) => {
    const prompt = t.trim()
    if (!prompt || busy) return
    // Typing "undo" must do what the Undo button does: put the page back exactly as it was before the last AI change
    // (the model can only apply new changes, so it would restyle but leave the added blocks behind).
    if (/^\s*(please\s+)?(undo|revert|go back|take (that|it) back)( that| it| the last (change|one))?\s*[.!]?\s*$/i.test(prompt)) {
      let last = -1
      msgs.forEach((m, k) => { if (m.role === 'ai' && m.before && !m.undone) last = k })
      setText('')
      if (last < 0) { setMsgs((m) => [...m, { role: 'user', text: prompt }, { role: 'ai', text: 'There is no AI change left to undo. Use the Undo arrow at the top for your own edits.' }]); return }
      undo(last)
      setMsgs((m) => [...m, { role: 'user', text: prompt }, { role: 'ai', text: 'Done. I put the page back exactly as it was before my last change.' }])
      return
    }
    // "create a template ...", "edit the Botanical template": the AI writes a template file in /templates (following docs/TEMPLATE-AUTHORING.md); the site itself is not changed
    if (/\b(create|make|design|build|generate|new|edit|modify|update|tweak)\b[^.]{0,60}\btemplate\b/i.test(prompt) && !/\b(use|switch|apply|try|pick)\b[^.]{0,20}\btemplate\b/i.test(prompt)) {
      setText(''); setBusy(true)
      setMsgs((m) => [...m, { role: 'user', text: prompt }, { role: 'ai', text: 'Writing the template file from the closest existing template…' }])
      let reply = ''
      try {
        const r = await fetch('/api/ai/template', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt }) })
        const j = await r.json().catch(() => ({}))
        if (r.ok && j.ok) {
          await loadTemplates()
          reply = `${j.mode === 'edit' ? 'Updated' : 'Created'} the template “${j.name}” (based on ${j.base}). ${j.message ?? ''} Open the Templates tab to try it; your site has not been changed.${j.backup ? ' The old file was backed up.' : ''}${j.notes?.length ? ' Notes: ' + j.notes.join('; ') + '.' : ''}`
        } else reply = j.message || 'I could not write the template. Try again in a moment.'
      } catch { reply = 'I could not reach the AI service. Try again in a moment.' }
      setMsgs((m) => [...m.filter((x) => !x.text.startsWith('Writing the template file')), { role: 'ai', text: reply }])
      setBusy(false)
      return
    }
    setText(''); setBusy(true)
    const hist = msgs.slice(1).slice(-6).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))
    setMsgs((m) => [...m, { role: 'user', text: prompt }])
    try {
      const cur = canonOf(getPuck().appState.data) // the saved form: positions for mobile, `d` for desktop; the editor swaps the desktop view back in
      const PUCK = ['addBlock', 'patchBlock', 'removeBlock', 'placeBlock', 'composePage', 'animate', 'setBackground', 'addEvent', 'renamePage', 'createTheme', 'replaceText', 'setDates', 'shiftDates']
      // One round = one request to the model plus checking and applying what it returned. Everything is kept in memory and put into the page once, so a single Undo takes the whole reply back.
      const round = async (text: string, data: any, history: { role: string; content: string }[]) => {
        const st = toState(data)
        let ops: (Op | PuckOp)[] = [], message = '', offline = false
        const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: text, history, context: { ...siteContext(st), currentTemplate: tplInfo(data) }, pages: puckContext(data), schema: { ...SCHEMA_INFO, ...puckSchema() } }) })
        if (r.status === 501) { offline = true; ops = [...localInterpret(text, st), ...localPuckOps(text, data)] }
        else if (!r.ok) throw new Error('The AI service did not respond. Try again in a moment.')
        else { const j = await r.json(); ops = j.ops ?? []; message = j.message ?? '' }
        const a = applyOps(st, ops.filter((o) => !PUCK.includes((o as any).op)) as Op[])
        const b2 = applyPuckOps(a.done.length ? fromState(data, a.state) : data, ops.filter((o) => PUCK.includes((o as any).op)) as PuckOp[])
        return { data: b2.data, done: [...a.done, ...b2.done], skipped: [...a.skipped, ...b2.skipped], message, offline, ops: ops as any[] }
      }
      let res = await round(prompt, cur, hist)
      let work = res.data
      let done = res.done, skipped = res.skipped
      // A restyle that only changed the look is not finished: the words, event names, background and decorations have to follow, so ask once more for the rest.
      const kinds = new Set(res.ops.map((o) => o.op))
      const designed = /(create|build|design|generate|make)\s+(me|us)?\s*(a|an|new|my)\s+[^.]{0,30}(website|web site|site)\b|invitation|invite|sticker|collage|scrapbook|envelope|petal|opening animation|illustrat|cover design|design (a|an|the|my) /i.test(prompt)
      if (kinds.has('createTheme') && designed && !kinds.has('composePage')) {
        setMsgs((m) => [...m, { role: 'ai', text: 'Look designed. Now I am laying out the cover…' }])
        const more = await round(`Finish this design: "${prompt}". The colours and font are already in place. Now call composePage on pageId "cover" with clear true: EnvelopeIntro first, Particles, 6 to 12 decorative Sticker pieces around the edges, the InviteCard, three TapStickers (details, rsvp, story), a typed Heading and the Countdown, using the layout recipe. Do not change any other page.`, res.data, [{ role: 'user', content: prompt }, { role: 'assistant', content: res.message || 'Look designed.' }])
        work = more.data; done = [...done, ...more.done]; skipped = [...skipped, ...more.skipped]
        res = { ...more, message: more.message || res.message }
      } else if (kinds.has('createTheme') && !(kinds.has('renamePage') && kinds.has('addBlock'))) {
        setMsgs((m) => [...m, { role: 'ai', text: 'Look designed. Now I am writing the wording and adding the finishing touches…' }])
        const more = await round(`Finish this redesign: "${prompt}". The new look is already in place. Now rewrite the wording on every page in that voice (patchSection for each page: welcome text, eyebrow and title text), give every event a themed name with renamePage, set a fitting setBackground for the pages, and add 3 to 5 addBlock items that carry the theme with real wording. Keep the couple's real names, dates and places. Do not create another theme.`, work, hist)
        work = more.data; done = [...done, ...more.done]; skipped = [...skipped, ...more.skipped]
        res = { ...more, message: res.message || more.message }
      }
      // recordHistory so the editor's own Undo/Redo also see this change; `before` lets the chat's Undo put the page back exactly
      if (done.length) dispatch({ type: 'setData', data: work, recordHistory: true } as any)
      setMsgs((m) => [...m.filter((x) => !x.text.startsWith('Look designed.')), {
        role: 'ai', offline: res.offline, done, skipped: skipped.length, before: done.length ? cur : undefined,
        text: res.message || (done.length ? 'Done. I made these changes:' : res.offline ? 'I couldn’t work that out without an AI key. Try naming an event, a template or a theme.' : 'I didn’t find a change to make for that. Try naming an event, a theme or a template.'),
      }])
    } catch (e) {
      setMsgs((m) => [...m, { role: 'ai', text: e instanceof Error ? e.message : 'Something went wrong.' }])
    }
    setBusy(false)
  }
  const undo = (i: number) => {
    const before = msgs[i]?.before
    if (!before) return
    dispatch({ type: 'setData', data: before, recordHistory: true } as any)
    setMsgs((m) => m.map((x, k) => (k === i ? { ...x, undone: true } : x)))
  }

  return createPortal(
    <>
      {!open && <button className="ai-fab" onClick={() => setOpen(true)} aria-label="Open the AI assistant" title="Edit your website with AI"><span>✦</span><b>AI</b></button>}
      {open && (
        <aside className="ai-side" aria-label="AI assistant">
          <header><b>✦ Website assistant</b><button onClick={() => setOpen(false)} aria-label="Close">×</button></header>
          <div className="ai-msgs">
            {msgs.map((m, i) => (
              <div key={i} className={`ai-m ${m.role}`}>
                <p>{m.text}</p>
                {m.done && m.done.length > 0 && <ul>{m.done.map((d, k) => <li key={k}>{d}</li>)}</ul>}
                {!!m.skipped && <small>Skipped {m.skipped} invalid change{m.skipped === 1 ? '' : 's'}.</small>}
                {m.done && m.done.length > 0 && <button className="ai-undo" disabled={m.undone} onClick={() => undo(i)}>{m.undone ? 'Undone' : 'Undo'}</button>}
                {m.offline && <small>Offline mode: no AI key on the server, so simple keyword rules were used.</small>}
              </div>
            ))}
            {busy && <div className="ai-m ai"><p>Thinking…</p></div>}
            <div ref={end} />
          </div>
          {msgs.length < 3 && <div className="ai-ideas">{IDEAS.map((i) => <button key={i} onClick={() => send(i)}>{i}</button>)}</div>}
          <form onSubmit={(e) => { e.preventDefault(); send() }}>
            <textarea rows={2} value={text} placeholder="What should I change?" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
            <button type="submit" disabled={busy || !text.trim()}>Send</button>
          </form>
        </aside>
      )}
    </>,
    document.body,
  )
}
