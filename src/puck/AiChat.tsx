'use client'
import { canonOf } from './device'
import { projectToken } from '../projectSync'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useGetPuck, usePuck } from '@measured/puck'
import { SCHEMA_INFO, applyOps, localInterpret, siteContext } from '../ai'
import type { Op } from '../ai'
import { fromState, toState } from './adapter'
import { applyPuckOps, localPuckOps, puckContext, puckSchema } from '../puckOps'
import type { PuckOp } from '../puckOps'
import { generateAiImage, listAiImages, removeAiImage, uploadAiImages } from './aiImages'
import type { AiImage } from './aiImages'

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Msg { role: 'user' | 'ai'; text: string; done?: string[]; skipped?: number; offline?: boolean; undone?: boolean; before?: unknown; tpl?: string }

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
import { applyTemplate, currentTemplate } from './site'
import { THEMES } from '../data'
import { templateKind } from '../types'
import { downloadTemplate, loadTemplates } from '../templates'
const tplInfo = (d: any) => { const id = currentTemplate(d); const t = THEMES.find((x) => x.id === id); return { id, name: t?.name ?? id, kind: templateKind(t), eventsAre: templateKind(t) === 'scrapbook' ? 'listed in the Details tap sticker, not separate pages' : 'sections of the site' } }
export function AiChat() {
  const getPuck = useGetPuck()
  const { dispatch } = usePuck()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'ai', text: 'Hi! Tell me what to change on your website, for example “make the sangeet more playful” or “switch to the Mehfil template”. I can change templates, themes, tone, layout and text, add or remove events and blocks (gallery, schedule, FAQ, quote, registry and more) and set gradient, pattern, image or video backgrounds.' }])
  const end = useRef<HTMLDivElement>(null)
  // pictures for making a template: photos uploaded here and pictures generated here (kept on the server, apart from the moodboard)
  const [lib, setLib] = useState<AiImage[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [panel, setPanel] = useState<null | 'gen' | 'lib'>(null)
  const [menu, setMenu] = useState(false)
  const [view, setView] = useState<AiImage | null>(null) // a picture opened large
  const [edit, setEdit] = useState(true) // when pictures are selected, the prompt changes them instead of drawing a new one
  const [genText, setGenText] = useState('')
  const [aspect, setAspect] = useState('portrait')
  const [quality, setQuality] = useState('medium')
  const [imgBusy, setImgBusy] = useState('')
  const [imgErr, setImgErr] = useState('')
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => { if (open) listAiImages().then((l) => setLib(l.filter((i) => i.source !== 'extract'))) }, [open])
  const upload = async (files: File[]) => {
    if (!files.length) return
    setImgBusy(`Uploading ${files.length} photo${files.length === 1 ? '' : 's'}…`); setImgErr('')
    const r = await uploadAiImages(files)
    if (r.images.length) { setLib((l) => [...r.images, ...l]); setPicked((p) => [...p, ...r.images.map((i) => i.id)]) }
    if (r.problems.length) setImgErr(r.problems.join(' '))
    setImgBusy('')
  }
  const make = async () => {
    if (!genText.trim() || imgBusy) return
    const base = edit ? picked.filter((id) => lib.find((x) => x.id === id)).slice(0, 4) : []
    setImgBusy(base.length ? 'Changing your picture, this takes up to a minute…' : 'Drawing your picture, this takes up to a minute…'); setImgErr('')
    const r = await generateAiImage(genText, aspect, quality, base)
    if (r.image) { setLib((l) => [r.image as AiImage, ...l]); setPicked((p) => [...p.filter((id) => !base.includes(id)), (r.image as AiImage).id]); setGenText('') } else setImgErr(r.error ?? 'Could not make the picture.')
    setImgBusy('')
  }
  const drop = async (id: string) => { if (await removeAiImage(id)) { setLib((l) => l.filter((i) => i.id !== id)); setPicked((p) => p.filter((x) => x !== id)) } }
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
    // asking for a whole new website with a theme ("create a website with an Indian theme") also starts from the Watercolour template and makes a new template file
    const newSite = /\b(create|make|design|build|generate)\b[^.]{0,40}\b(website|web site|site)\b[^.]{0,120}\b(theme|themed|style|inspired|photos?|pictures?|images?|indian|desi|rajasthani|punjabi|south indian|goa|kerala)\b/i.test(prompt)
    const withPhotos = picked.length > 0 && /\b(website|web site|site|template|theme|invitation|invite|photos?|pictures?|images?)\b/i.test(prompt)
    if ((newSite || withPhotos || /\b(create|make|design|build|generate|new|edit|modify|update|tweak)\b[^.]{0,60}\btemplate\b/i.test(prompt)) && (/\b(create|make|design|build|generate)\b/i.test(prompt) || !/\b(use|switch|apply|try|pick)\b[^.]{0,20}\btemplate\b/i.test(prompt))) {
      setText(''); setBusy(true)
      setMsgs((m) => [...m, { role: 'user', text: prompt }, { role: 'ai', text: picked.length ? `Making a template from your ${picked.length} picture${picked.length === 1 ? '' : 's'}… Painting them in the watercolour style can take a few minutes, so keep this page open.` : 'Writing the template file… Choosing colours, drawing the pictures and writing the words takes a minute or two.' }])
      let reply = '', tpl: string | undefined
      try {
        const r = await fetch('/api/ai/template', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, projectId: projectToken(), imageIds: picked }) })
        const j = await r.json().catch(() => ({}))
        if (r.ok && j.ok) {
          await loadTemplates()
          tpl = j.id
          reply = `${j.mode === 'edit' ? 'Updated' : 'Created'} the template “${j.name}” (based on ${j.base}). ${j.message ?? ''} It is saved to your project only, so nobody else sees it. Your site has not been changed yet.${j.file ? ` A copy of the JSON and its pictures is in ${j.file}.` : ''}${j.notes?.length ? ' Notes: ' + j.notes.join('; ') + '.' : ''}`
        } else reply = j.message || 'I could not write the template. Try again in a moment.'
      } catch { reply = 'I could not reach the AI service. Try again in a moment.' }
      setMsgs((m) => [...m.filter((x) => !x.text.startsWith('Writing the template file') && !x.text.startsWith('Making a template')), { role: 'ai', text: reply, tpl }])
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

  /** Puts a template made in the chat on the site; the chat's Undo takes it off again. */
  const useTemplate = (i: number, id: string) => {
    const cur = canonOf(getPuck().appState.data)
    dispatch({ type: 'setData', data: applyTemplate(cur, id), recordHistory: true } as any)
    setMsgs((m) => m.map((x, k) => (k === i ? { ...x, before: cur, undone: false, done: ['Your site now uses this template'] } : x)))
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
                {m.tpl && <button className="ai-undo" style={{ marginRight: 6 }} onClick={() => useTemplate(i, m.tpl as string)}>Use this template</button>}
                {m.tpl && <button className="ai-undo" style={{ marginRight: 6 }} onClick={() => { const t = THEMES.find((x) => x.id === m.tpl); if (t) downloadTemplate(t) }}>Download JSON</button>}
                {!!m.skipped && <small>Skipped {m.skipped} invalid change{m.skipped === 1 ? '' : 's'}.</small>}
                {m.done && m.done.length > 0 && <button className="ai-undo" disabled={m.undone} onClick={() => undo(i)}>{m.undone ? 'Undone' : 'Undo'}</button>}
                {m.offline && <small>Offline mode: no AI key on the server, so simple keyword rules were used.</small>}
              </div>
            ))}
            {busy && <div className="ai-m ai"><p>Thinking…</p></div>}
            <div ref={end} />
          </div>
          {msgs.length < 3 && <div className="ai-ideas">{IDEAS.map((i) => <button key={i} onClick={() => send(i)}>{i}</button>)}</div>}
          {(panel || picked.length > 0 || imgBusy || imgErr) && (
            <div className="ai-pics">
              {panel === 'gen' && (
                <div className="ai-gen">
                  {picked.length > 0 && <label className="ai-edit"><input type="checkbox" checked={edit} onChange={(e) => setEdit(e.target.checked)} /> Change the {picked.length} selected picture{picked.length === 1 ? '' : 's'} with this prompt</label>}
                  <textarea rows={2} value={genText} placeholder={picked.length > 0 && edit ? 'What should change? e.g. make it sunset, add marigold garlands' : 'Describe the picture, e.g. a couple under a marigold mandap at sunset'} onChange={(e) => setGenText(e.target.value)} />
                  <div>
                    <select value={aspect} onChange={(e) => setAspect(e.target.value)} aria-label="Shape"><option value="portrait">Portrait</option><option value="square">Square</option><option value="landscape">Landscape</option></select>
                    <select value={quality} onChange={(e) => setQuality(e.target.value)} aria-label="Quality"><option value="low">Draft</option><option value="medium">Standard</option><option value="high">Best</option></select>
                    <button type="button" onClick={make} disabled={!!imgBusy || !genText.trim()}>{picked.length > 0 && edit ? 'Change' : 'Generate'}</button>
                  </div>
                </div>
              )}
              {imgBusy && <small>{imgBusy}</small>}
              {imgErr && <small className="err">{imgErr}</small>}
              {panel === 'lib' && (lib.length ? <div className="ai-thumbs">
                {lib.map((im) => (
                  <div key={im.id} className={picked.includes(im.id) ? 'on' : ''}>
                    <button type="button" onClick={() => setPicked((p) => (p.includes(im.id) ? p.filter((x) => x !== im.id) : [...p, im.id]))} title={im.prompt || 'Your photo'} aria-pressed={picked.includes(im.id)}><img src={im.url} alt={im.prompt || 'Your photo'} draggable={false} /></button>
                    <em role="button" tabIndex={0} aria-label="View this picture large" title="View" onClick={() => setView(im)} onKeyDown={(e) => { if (e.key === 'Enter') setView(im) }}>⤢</em>
                    <i aria-hidden="true">{picked.includes(im.id) ? picked.indexOf(im.id) + 1 : ''}</i>
                    <b role="button" tabIndex={0} aria-label="Delete this picture" onClick={() => drop(im.id)} onKeyDown={(e) => { if (e.key === 'Enter') drop(im.id) }}>×</b>
                  </div>
                ))}
              </div> : <small>No pictures yet. Use + to upload photos or generate one.</small>)}
              {panel !== 'lib' && picked.length > 0 && (
                <div className="ai-chips">
                  {picked.map((id) => { const im = lib.find((x) => x.id === id); return im ? <span key={id}><img src={im.url} alt="Selected picture, click to view" draggable={false} style={{ cursor: 'zoom-in' }} onClick={() => setView(im)} /><b role="button" tabIndex={0} aria-label="Remove from the template" onClick={() => setPicked((p) => p.filter((x) => x !== id))} onKeyDown={(e) => { if (e.key === 'Enter') setPicked((p) => p.filter((x) => x !== id)) }}>×</b></span> : null })}
                  <small>{picked.length} picture{picked.length === 1 ? '' : 's'} for the template. Now describe the look you want.</small>
                </div>
              )}
              {panel && <button type="button" className="ai-pics-close" onClick={() => setPanel(null)}>Close</button>}
            </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); send() }}>
            <div className="ai-plus-wrap">
              <button type="button" className="ai-plus" aria-label="Add pictures" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>+</button>
              {menu && (
                <div className="ai-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => { setMenu(false); file.current?.click() }}>Upload photos</button>
                  <button type="button" role="menuitem" onClick={() => { setMenu(false); setPanel('gen') }}>✦ Generate a picture</button>
                  <button type="button" role="menuitem" onClick={() => { setMenu(false); setPanel('lib'); listAiImages().then((l) => setLib(l.filter((i) => i.source !== 'extract'))) }}>Choose from my pictures{lib.length ? ` (${lib.length})` : ''}</button>
                </div>
              )}
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={(e) => { upload(Array.from(e.target.files ?? [])); e.target.value = '' }} />
            </div>
            <textarea rows={2} value={text} placeholder="What should I change?" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
            <button type="submit" disabled={busy || !text.trim()}>Send</button>
          </form>
        </aside>
      )}
      {view && (
        <div className="ai-lightbox" role="dialog" aria-label="Picture" onClick={() => setView(null)}>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={view.url} alt={view.prompt ?? ''} />
            <figcaption>{view.prompt || (view.source === 'upload' ? 'Your photo' : 'Cut from your photos')}</figcaption>
            <div>
              <button type="button" onClick={() => { setPicked((p) => (p.includes(view.id) ? p : [...p, view.id])); setEdit(true); setPanel('gen'); setView(null) }}>Change with a prompt</button>
              <button type="button" onClick={() => { setPicked((p) => (p.includes(view.id) ? p : [...p, view.id])); setView(null) }}>Use for the template</button>
              <button type="button" onClick={() => setView(null)}>Close</button>
            </div>
          </figure>
        </div>
      )}
    </>,
    document.body,
  )
}
