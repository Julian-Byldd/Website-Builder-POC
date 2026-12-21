'use client'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { fmtLong, rsvpClosed, saveReply, useRsvpEnv } from './rsvpEnv'

/** The RSVP button. On the live site it opens a small reply form built from the Build step 4 settings (reply-by date, questions, the guest's invitation link and privacy). */
export function RsvpButton({ label, outline, colour, editing, className = '' }: { label: string; outline?: boolean; colour?: string; editing?: boolean; className?: string }) {
  const env = useRsvpEnv()
  const [open, setOpen] = useState(false)
  const closed = !!env && rsvpClosed(env.rsvp)
  const style = colour ? (outline ? { borderColor: colour, color: colour, background: 'transparent' } : { background: colour }) : undefined
  return (
    <>
      <span
        className={`btn-rsvp ${outline ? 'outline' : ''} ${closed && !editing ? 'closed' : ''} ${className}`}
        style={style}
        role={editing ? undefined : 'button'}
        tabIndex={editing ? undefined : 0}
        onClick={editing || closed ? undefined : () => setOpen(true)}
        onKeyDown={editing || closed ? undefined : (e) => { if (e.key === 'Enter') setOpen(true) }}
      >
        {closed && !editing ? 'RSVP closed' : label}
      </span>
      {open && env && <RsvpForm onClose={() => setOpen(false)} />}
    </>
  )
}

export function RsvpForm({ onClose }: { onClose: () => void }) {
  const env = useRsvpEnv()!
  const linkId = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('link') : null
  const link = env.links.find((l) => l.id === linkId) ?? null
  // With "only show the events on each link" a guest sees just the events on the link they opened.
  const events = env.events.filter((e) => !(env.rsvp.onlyOwn && link) || link.events.includes(e.id))
  const [name, setName] = useState('')
  const [ans, setAns] = useState<Record<string, 'yes' | 'no'>>({})
  const [done, setDone] = useState(false)
  const ok = name.trim() && events.every((e) => ans[e.id])
  const send = () => { saveReply({ link: link?.id ?? '', name: name.trim(), answers: ans, at: Date.now() }); setDone(true) }
  return createPortal(
    <div className="rsvp-modal" onClick={onClose}>
      <div className="rsvp-card" onClick={(e) => e.stopPropagation()}>
        <button className="rsvp-x" onClick={onClose} aria-label="Close">✕</button>
        {done ? (
          <>
            <h3>Thank you, {name.trim().split(' ')[0]}!</h3>
            <p>Your reply is in. You can change it any time before {fmtLong(env.rsvp.replyBy)}.</p>
            <button className="btn-rsvp" onClick={onClose}>Done</button>
          </>
        ) : (
          <>
            <h3>Will you celebrate with us?</h3>
            <p>Replies close on {fmtLong(env.rsvp.replyBy)}. One reply covers every function you’re invited to.</p>
            <input className="rsvp-in" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
            {events.length === 0 && <p className="rsvp-none">There are no events on this link yet.</p>}
            {events.map((e) => {
              const q = env.rsvp.questions[e.id]
              return (
                <div key={e.id} className="rsvp-q">
                  <b>{e.name}</b> <span>{q?.ask || 'Will you join us?'}</span>
                  <div>
                    {(['yes', 'no'] as const).map((v) => (
                      <button key={v} className={ans[e.id] === v ? 'on' : ''} onClick={() => setAns({ ...ans, [e.id]: v })}>{v === 'yes' ? 'Yes, I’ll be there' : 'Can’t make it'}</button>
                    ))}
                  </div>
                  {ans[e.id] === 'yes' && q?.follow && <small>{q.follow}</small>}
                </div>
              )
            })}
            <button className="btn-rsvp" disabled={!ok} onClick={send}>Send my reply</button>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
