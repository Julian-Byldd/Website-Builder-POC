'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { siteHost } from '../../domain'
import { readImage } from '../../image'
import type { AppState, InviteLink } from '../../types'
import type { Api } from '../../App'
import { MoodboardPicker } from '../../puck/config'
import { fmtLong, readReplies, rsvpClosed } from '../../puck/rsvpEnv'

const SUGGESTED_GROUPS = ['Extended family', 'Neighbours']
const SECTIONS = [['links', 'Invitation links'], ['responses', 'Responses'], ['rsvp', 'RSVP'], ['privacy', 'Privacy']] as const

export function GuestsStep({ state, api }: { state: AppState; api: Api }) {
  const [tab, setTab] = useState<'guests' | 'memories'>('guests')
  const events = state.sections.filter((s) => s.kind === 'event')
  const refs = useRef<Record<string, HTMLElement | null>>({})
  const go = (k: string) => refs.current[k]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  // The RSVP button's "Guests and RSVP settings" lands straight on the RSVP section.
  useEffect(() => {
    let t = ''
    try { t = sessionStorage.getItem('wb-guests-tab') || ''; sessionStorage.removeItem('wb-guests-tab') } catch { /* ignore */ }
    if (t) setTimeout(() => go(t), 150)
  }, [])

  return (
    <div className="bstep narrow">
      <p className="caps">Step 4 of 4 · Guests &amp; memories</p>
      <h1 className="h1">Guests &amp; memories.</h1>
      <p className="sub">Invite each group with its own link. Optional, do it if you like.</p>
      <div className="gtabs">
        <button className={tab === 'guests' ? 'on' : ''} onClick={() => setTab('guests')}>Guests &amp; RSVP <span className="tag">{(state.links ?? []).length}</span></button>
        <button className={tab === 'memories' ? 'on' : ''} onClick={() => setTab('memories')}>Photos &amp; memories <span className="tag">{state.memories.length}</span></button>
      </div>
      {tab === 'guests' ? (
        <>
          <div className="gchips">{SECTIONS.map(([k, l]) => <button key={k} onClick={() => go(k)}>{l}</button>)}</div>
          <Links state={state} api={api} events={events} reg={(el) => (refs.current.links = el)} />
          <Responses state={state} events={events} reg={(el) => (refs.current.responses = el)} />
          <Rsvp state={state} api={api} events={events} reg={(el) => (refs.current.rsvp = el)} />
          <Privacy state={state} api={api} reg={(el) => (refs.current.privacy = el)} />
        </>
      ) : (
        <Memories state={state} api={api} />
      )}
    </div>
  )
}

type Ev = AppState['sections']
type Reg = { reg: (el: HTMLElement | null) => void }

function Links({ state, api, events, reg }: { state: AppState; api: Api; events: Ev } & Reg) {
  const links = state.links ?? []
  const [edit, setEdit] = useState<string | null>(null)
  const editing = links.find((l) => l.id === edit) ?? null
  const [menu, setMenu] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [sending, setSending] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const replies = readReplies()
  const url = (l: InviteLink) => `${siteHost(state.slug)}/i/${l.id}`
  const copy = (l: InviteLink) => { navigator.clipboard?.writeText(`https://${url(l)}`).catch(() => {}); setCopied(l.id); api.patchLink(l.id, { shared: true }); setTimeout(() => setCopied(null), 1400) }
  const whatsapp = (l: InviteLink) => { api.patchLink(l.id, { shared: true }); window.open(`https://wa.me/?text=${encodeURIComponent(`You’re invited! RSVP here: https://${url(l)}`)}`, '_blank') }
  return (
    <section ref={reg} className="gsec">
      <h2>Invitation links</h2>
      <p className="sub s">One link per group, with just their events.</p>
      <div className="lgrid">
        {links.map((l) => {
          const real = replies.filter((r) => r.link === l.id).length
          return (
            <div key={l.id} className="lcard">
              <div className="lhead">
                <h3>{l.name}</h3>
                <span className={`pill ${l.shared ? 'on' : ''}`}>{l.shared ? 'Shared' : 'Not shared yet'}</span>
              </div>
              {l.events.length ? (
                <div className="fchips sm ro">{l.events.map((id) => <span key={id}>{events.find((e) => e.id === id)?.name ?? id}</span>)}</div>
              ) : (
                <p className="lwarn">No events on this link. Edit it to add some.</p>
              )}
              <div className="lurl"><code>{url(l)}</code><button className="btn" onClick={() => copy(l)}>{copied === l.id ? 'Copied ✓' : 'Copy link'}</button></div>
              <div className="lacts">
                <button className="btn light" disabled={!l.events.length || !l.people?.length} onClick={() => setSending(l.id)}>Send to guests</button>
                <button className="btn" disabled={!l.events.length} onClick={() => whatsapp(l)}>WhatsApp</button>
                <button className="btn" disabled={!l.events.length} onClick={() => window.open(`/i/${l.id}`, '_blank')}>Preview</button>
                <button className="btn" onClick={() => setEdit(l.id)}>Edit</button>
                <span className="more">
                  <button className="btn" onClick={() => setMenu(menu === l.id ? null : l.id)}>More</button>
                  {menu === l.id && (
                    <span className="menu">
                      <button onClick={() => { api.patchLink(l.id, { shared: !l.shared }); setMenu(null) }}>{l.shared ? 'Mark as not shared' : 'Mark as shared'}</button>
                      <button className="danger" onClick={() => { api.removeLink(l.id); setMenu(null) }}>Delete link</button>
                    </span>
                  )}
                </span>
              </div>
              <div className="lfoot"><b>{(l.people ?? []).filter((p) => p.sent).length} of {(l.people ?? []).length || l.guests} sent · {l.replies + real} {l.replies + real === 1 ? 'reply' : 'replies'}</b><span>Created {l.created}</span></div>
            </div>
          )
        })}
        <button className="lnew" onClick={() => setCreating(true)}><b>+ Create an invitation link</b><small>Name a group, pick its events, get one link to share.</small></button>
      </div>
      {creating && <CreateLink events={events} slug={state.slug} api={api} onClose={() => setCreating(false)} />}
      {sending && links.find((l) => l.id === sending) && <SendLink link={links.find((l) => l.id === sending)!} url={url(links.find((l) => l.id === sending)!)} api={api} onClose={() => setSending(null)} />}
      {editing && <EditLink canAdd link={editing} events={events} real={replies.filter((r) => r.link === editing.id).length} api={api} onClose={() => setEdit(null)} />}
    </section>
  )
}

/** Create an invitation link in two steps: who it is for and which events it opens, then the link that was made, ready to preview, copy or share. */
function CreateLink({ events, slug, api, onClose }: { events: Ev; slug: string; api: Api; onClose: () => void }) {
  const [name, setName] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const [made, setMade] = useState<{ id: string; name: string; events: string[] } | null>(null)
  const [copied, setCopied] = useState(false)
  const toggle = (id: string) => setSel((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const generate = () => {
    const id = `t-${Math.random().toString(36).slice(2, 6)}`
    const nm = name.trim()
    api.addLink(nm, sel, id)
    setMade({ id, name: nm, events: sel })
  }
  const when = (e: Ev[number]) => [e.date ? new Date(e.date + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : '', e.time].filter(Boolean).join(' · ')
  const url = made ? `${siteHost(slug)}/i/${made.id}` : ''
  return (
    <div className="gmodal" onClick={onClose}>
      <div className="gcard" role="dialog" aria-label={made ? 'Link ready' : 'New invitation link'} onClick={(e) => e.stopPropagation()}>
        <button className="gx" onClick={onClose} aria-label="Close">✕</button>
        {!made ? (
          <>
            <p className="caps">New invitation link</p>
            <h2>Who is this link for?</h2>
            <label className="glabel">Group name</label>
            <input className="gin" autoFocus placeholder="e.g. Family & close friends" value={name} onChange={(e) => setName(e.target.value)} />
            <div className="fchips sm">{SUGGESTED_GROUPS.map((g) => <button key={g} onClick={() => setName(g)}>{g}</button>)}</div>
            <div className="glabel row"><span>Events on this link</span><span><button className="lnk" onClick={() => setSel(events.map((e) => e.id))}>Select all</button> · <button className="lnk" onClick={() => setSel([])}>Clear</button></span></div>
            <div className="gevents">
              {events.map((e) => (
                <label key={e.id} className={`gev ${sel.includes(e.id) ? 'on' : ''}`}>
                  <input type="checkbox" checked={sel.includes(e.id)} onChange={() => toggle(e.id)} />
                  <span><b>{e.name}</b><small>{when(e)}</small></span>
                </label>
              ))}
            </div>
            <div className="gfoot"><button className="btn" onClick={onClose}>Cancel</button><button className="btn light" disabled={!name.trim() || !sel.length} onClick={generate}>Generate link</button></div>
          </>
        ) : (
          <>
            <p className="caps">Link ready</p>
            <h2>{made.name}</h2>
            <p className="sub s">Anyone who opens this link sees these {made.events.length} {made.events.length === 1 ? 'event' : 'events'} and RSVPs for just these.</p>
            <div className="fchips sm ro">{made.events.map((id) => <span key={id}>{events.find((e) => e.id === id)?.name ?? id}</span>)}</div>
            <div className="lurl big"><code>{url}</code></div>
            <div className="gfoot wrap">
              <button className="btn" onClick={() => window.open(`/i/${made.id}`, '_blank')}>Preview as a guest</button>
              <button className="btn" onClick={() => { navigator.clipboard?.writeText(`https://${url}`).catch(() => {}); api.patchLink(made.id, { shared: true }); setCopied(true) }}>{copied ? 'Copied ✓' : 'Copy link'}</button>
              <button className="btn light" onClick={() => { api.patchLink(made.id, { shared: true }); window.open(`https://wa.me/?text=${encodeURIComponent(`You’re invited! RSVP here: https://${url}`)}`, '_blank') }}>Share on WhatsApp</button>
            </div>
            <button className="lnk center" onClick={onClose}>Done</button>
          </>
        )}
      </div>
    </div>
  )
}

/** Send a link to the people in a group. This POC has no mail server, so nothing is delivered: guests are marked as sent and the message is shown. */
function SendLink({ link, url, api, onClose }: { link: InviteLink; url: string; api: Api; onClose: () => void }) {
  const people = link.people ?? []
  const [sel, setSel] = useState<string[]>(people.filter((p) => !p.sent).map((p) => p.email))
  const [done, setDone] = useState(false)
  const toggle = (e: string) => setSel((c) => (c.includes(e) ? c.filter((x) => x !== e) : [...c, e]))
  return (
    <div className="gmodal" onClick={onClose}>
      <div className="gcard" role="dialog" aria-label="Send invitation link" onClick={(e) => e.stopPropagation()}>
        <button className="gx" onClick={onClose} aria-label="Close">✕</button>
        <p className="caps">Send invitation link</p>
        <h2>{link.name}</h2>
        {done ? (
          <>
            <p className="sub s">Marked as sent to {sel.length} {sel.length === 1 ? 'person' : 'people'}. This POC has no mail server, so no real email went out. This is the message they would get:</p>
            <pre className="gmsg">{`Subject: You’re invited!\n\nHi {first name},\nWe’d love you to celebrate with us. See the events and reply here:\nhttps://${url}\n\nWith love,\nAnkush & Partner`}</pre>
            <div className="gfoot"><button className="btn light" onClick={onClose}>Done</button></div>
          </>
        ) : (
          <>
            <div className="glabel row"><span>Send to</span><span><button className="lnk" onClick={() => setSel(people.map((p) => p.email))}>Select all</button> · <button className="lnk" onClick={() => setSel([])}>Clear</button></span></div>
            <div className="gevents">
              {people.map((p) => (
                <label key={p.email} className={`gev ${sel.includes(p.email) ? 'on' : ''}`}>
                  <input type="checkbox" checked={sel.includes(p.email)} onChange={() => toggle(p.email)} />
                  <span><b>{p.name}</b><small>{p.email}{p.sent ? ' · sent' : ''}</small></span>
                </label>
              ))}
            </div>
            <div className="gfoot"><button className="btn" onClick={onClose}>Cancel</button><button className="btn light" disabled={!sel.length} onClick={() => { api.sendLink(link.id, sel); setDone(true) }}>Send link</button></div>
          </>
        )}
      </div>
    </div>
  )
}

/** The Edit invitation link pop-up: rename the group, choose which events the link opens, and (for a link that is already out) update it or keep it and save the change as a new link. */
function EditLink({ link, events, real, api, onClose, canAdd }: { canAdd: boolean; link: InviteLink; events: Ev; real: number; api: Api; onClose: () => void }) {
  const [name, setName] = useState(link.name)
  const [sel, setSel] = useState<string[]>(link.events)
  const [mode, setMode] = useState<'update' | 'new'>('update')
  const replies = link.replies + real
  const out = link.shared || replies > 0
  const changed = name.trim() !== link.name || sel.slice().sort().join() !== link.events.slice().sort().join()
  const toggle = (id: string) => setSel((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const save = () => {
    const nm = name.trim() || link.name
    if (out && changed && mode === 'new') api.addLink(nm, sel)
    else api.patchLink(link.id, { name: nm, events: sel })
    onClose()
  }
  const when = (e: Ev[number]) => [e.date ? new Date(e.date + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : '', e.time].filter(Boolean).join(' · ')
  return (
    <div className="gmodal" onClick={onClose}>
      <div className="gcard" role="dialog" aria-label="Edit invitation link" onClick={(e) => e.stopPropagation()}>
        <button className="gx" onClick={onClose} aria-label="Close">✕</button>
        <p className="caps">Edit invitation link</p>
        <h2>{link.name}</h2>
        <label className="glabel">Group name</label>
        <input className="gin" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="glabel row"><span>Events on this link</span><span><button className="lnk" onClick={() => setSel(events.map((e) => e.id))}>Select all</button> · <button className="lnk" onClick={() => setSel([])}>Clear</button></span></div>
        <div className="gevents">
          {events.map((e) => (
            <label key={e.id} className={`gev ${sel.includes(e.id) ? 'on' : ''}`}>
              <input type="checkbox" checked={sel.includes(e.id)} onChange={() => toggle(e.id)} />
              <span><b>{e.name}</b><small>{when(e)}</small></span>
            </label>
          ))}
        </div>
        {out && changed && (
          <fieldset className="gwarn">
            <legend>This link has been shared and has {replies} {replies === 1 ? 'reply' : 'replies'}</legend>
            <label><input type="radio" checked={mode === 'update'} onChange={() => setMode('update')} /><span><b>Update this link</b><small>People who open it from now on see the new events. Replies already received stay as they are.</small></span></label>
            <label style={canAdd ? undefined : { opacity: .45 }}><input type="radio" disabled={!canAdd} checked={mode === 'new'} onChange={() => setMode('new')} /><span><b>Save as a new link</b><small>{canAdd ? 'The shared link stays exactly as it is. You get a second link for the new combination.' : ''}</small></span></label>
          </fieldset>
        )}
        <div className="gfoot"><button className="btn" onClick={onClose}>Cancel</button><button className="btn light" onClick={save}>Save changes</button></div>
      </div>
    </div>
  )
}

function Responses({ state, events, reg }: { state: AppState; events: Ev } & Reg) {
  const links = state.links ?? []
  const real = readReplies()
  const rows = useMemo(() => events.map((e) => {
    const on = links.filter((l) => l.events.includes(e.id))
    // the saved links carry typical counts for the demo; replies given on the site in this browser are added on top
    let yes = on.reduce((n, l) => n + Math.round(l.guests * 0.45), 0)
    let no = on.reduce((n, l) => n + (l.guests - Math.round(l.guests * 0.45)), 0)
    let n = on.reduce((c, l) => c + l.replies, 0)
    real.forEach((r) => { if (r.answers[e.id]) { n++; if (r.answers[e.id] === 'yes') yes++; else no++ } })
    return { e, yes, no, n }
  }).filter((r) => r.n > 0 || links.some((l) => l.events.includes(r.e.id))), [events, links, real.length])
  return (
    <section ref={reg} className="gsec">
      <h2>Responses</h2>
      {rows.length === 0 && <p className="sub s">No replies yet.</p>}
      {rows.map(({ e, yes, no, n }) => (
        <div key={e.id} className="rrow">
          <b>{e.name}</b>
          <div className="rbar"><i style={{ width: `${yes + no ? (yes / (yes + no)) * 100 : 0}%` }} /><u style={{ width: `${yes + no ? (no / (yes + no)) * 100 : 0}%` }} /></div>
          <span>{yes} coming · {no} can’t · from {n} replies</span>
        </div>
      ))}
      <div className="rchips">{links.map((l) => { const r = real.filter((x) => x.link === l.id).length; return <div key={l.id}><b>{l.name}</b><small>{l.replies + r} replies · {l.guests + r} guests</small></div> })}</div>
    </section>
  )
}

function Rsvp({ state, api, events, reg }: { state: AppState; api: Api; events: Ev } & Reg) {
  const r = state.rsvp!
  const closed = rsvpClosed(r)
  const setQ = (id: string, p: Partial<{ ask: string; follow: string }>) => api.patchRsvp({ questions: { ...r.questions, [id]: { ...(r.questions[id] ?? { ask: '', follow: '' }), ...p } } })
  return (
    <section ref={reg} className="gsec">
      <h2>RSVP</h2>
      <div className="srow"><div><b>Reply by</b><small>Guests can reply until this day. The RSVP button on your site closes after it.</small></div><input type="date" className="dinput" value={r.replyBy} onChange={(e) => api.patchRsvp({ replyBy: e.target.value })} /></div>
      <div className="srow"><div><b>RSVP status</b><small>{closed ? `Closed since ${fmtLong(r.replyBy)}.` : 'Opens automatically when you publish.'}</small></div><span className={`pill ${closed ? '' : 'warm'}`}>{closed ? 'Closed' : 'Not open yet'}</span></div>
      <div className="qbox">
        {events.map((e) => (
          <div key={e.id} className="qrow">
            <b>{e.name}</b>
            <input value={r.questions[e.id]?.ask ?? ''} placeholder="Will you join us?" onChange={(ev) => setQ(e.id, { ask: ev.target.value })} />
            <input value={r.questions[e.id]?.follow ?? ''} placeholder="Follow-up question (optional)" onChange={(ev) => setQ(e.id, { follow: ev.target.value })} />
          </div>
        ))}
      </div>
    </section>
  )
}

function Privacy({ state, api, reg }: { state: AppState; api: Api } & Reg) {
  const r = state.rsvp!
  const Toggle = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => <button className={`tog ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => set(!on)}><i /></button>
  return (
    <section ref={reg} className="gsec">
      <h2>Privacy</h2>
      <div className="srow"><div><b>Only show the events on each link</b><small>Guests see just the events on the link they opened. Turn off to show every event to everyone; RSVP still only asks about theirs.</small></div><Toggle on={r.onlyOwn} set={(v) => api.patchRsvp({ onlyOwn: v })} /></div>
      <div className="srow"><div><b>Password to open the site</b><small>For very private weddings. Share it alongside your links.</small></div><Toggle on={r.password} set={(v) => api.patchRsvp({ password: v })} /></div>
      {r.password && <input className="dinput wide" placeholder="Choose a password" value={r.passcode} onChange={(e) => api.patchRsvp({ passcode: e.target.value })} />}
    </section>
  )
}

function Memories({ state, api }: { state: AppState; api: Api }) {
  const addMemories = async (files: FileList | null) => {
    if (!files) return
    for (const f of Array.from(files)) api.addMemory(await readImage(f, 700))
  }
  return (
    <div className="bcard">
      <div className="bcard-h"><h3>Memories</h3><span className="tag">Optional</span></div>
      <p className="sub s">Photos for a gallery on your website, shown above the RSVP.</p>
      <div className="mem-edit">
        {state.memories.map((m, i) => (
          <div key={i} className="mem"><img src={m} alt="" /><button className="icon" title="Remove" onClick={() => api.removeMemory(i)}>✕</button></div>
        ))}
      </div>
      <label className="btn upload">Upload photos<input type="file" accept="image/*" multiple hidden onChange={(e) => addMemories(e.target.files)} /></label>
      <MoodboardPicker onPick={(src) => api.addMemory(src)} />
    </div>
  )
}
