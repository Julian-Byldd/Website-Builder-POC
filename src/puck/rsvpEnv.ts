import { useSyncExternalStore } from 'react'
import type { Data } from '@measured/puck'
import { getExtra } from './adapter'
import type { InviteLink, RsvpSettings } from '../types'

/* eslint-disable @typescript-eslint/no-explicit-any */
/** What the RSVP button on the site needs to know: the settings from Build step 4, the invitation links and the event pages. */
export interface RsvpEnv {
  rsvp: RsvpSettings
  links: InviteLink[]
  events: { id: string; name: string }[]
  slug: string
}

let env: RsvpEnv | null = null
let key = ''
const subs = new Set<() => void>()

/** Called by whoever holds the data (the editor, the preview page). Only notifies when something relevant changed. */
export function setRsvpEnv(d: Data) {
  const x = getExtra(d)
  const events = ((d.content as any[]) ?? []).filter((p) => p.type === 'Event' && p.props?.show !== 'no').map((p) => ({ id: p.props.id as string, name: (p.props.name as string) || 'Event' }))
  const next: RsvpEnv = { rsvp: x.rsvp, links: x.links, events, slug: x.slug }
  const k = JSON.stringify(next)
  if (k === key) return
  key = k; env = next
  subs.forEach((f) => f())
}

export const useRsvpEnv = (): RsvpEnv | null =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => env, () => null)

/** Replies given on the published site are kept in this browser (this POC has no server). */
export interface Reply { link: string; name: string; answers: Record<string, 'yes' | 'no'>; at: number }
export const REPLIES_KEY = 'wb-rsvp-replies'
export const readReplies = (): Reply[] => { try { return JSON.parse(localStorage.getItem(REPLIES_KEY) || '[]') } catch { return [] } }
export const saveReply = (r: Reply) => { try { localStorage.setItem(REPLIES_KEY, JSON.stringify([...readReplies(), r])) } catch { /* ignore */ } }

export const rsvpClosed = (r: RsvpSettings) => !!r.replyBy && new Date(r.replyBy + 'T23:59:59').getTime() < Date.now()
export const fmtLong = (iso: string) => (iso ? new Date(iso + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
