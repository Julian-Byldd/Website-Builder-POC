import { useSyncExternalStore } from 'react'
import type { Data } from '@measured/puck'
import { getExtra } from './adapter'
import { registerCustomThemes } from '../data'
import { initialsOf } from '../details'
import type { InviteLink, RsvpSettings } from '../types'

/* eslint-disable @typescript-eslint/no-explicit-any */
/** What the RSVP button on the site needs to know: the settings from Build step 4, the invitation links and the event pages. */
export interface RsvpEnv {
  rsvp: RsvpSettings
  links: InviteLink[]
  /** The Details tap sticker on the cover: what its sheet shows besides the events. */
  sheet?: { title: string; intro: string; rows: { label: string; text: string }[]; showEvents: boolean; showRsvp: boolean }
  events: { id: string; name: string; date?: string; time?: string; venue?: string; description?: string; location?: string; dress?: string; page?: boolean }[]
  /** The cover's names, dates and place, for pieces that follow them (invitation card, envelope). */
  title: string
  start?: string
  end?: string
  venue?: string
  /** The cover's welcome words: where the story pieces get their text. */
  welcome?: string
  slug: string
  /** The couple's initials from the cover title, for the header monogram. */
  mono: [string, string]
  /** Each countdown follows the dates on its own page: the cover's Dates, or an event's Details. */
  cd: Record<string, { date: string; nights?: number; functions?: number }>
}

let env: RsvpEnv | null = null
let key = ''
const subs = new Set<() => void>()

/** Called by whoever holds the data (the editor, the preview page). Only notifies when something relevant changed. */
export function setRsvpEnv(d: Data) {
  registerCustomThemes((d.root as any)?.props?.customThemes)
  const x = getExtra(d)
  const events = ((d.content as any[]) ?? []).filter((p) => p.type === 'Event' && p.props?.show !== 'no').map((p) => {
    const dt = ((p.props.content ?? []) as any[]).find((c) => c.type === 'Details')?.props ?? {}
    return { id: p.props.id as string, name: (p.props.name as string) || 'Event', date: dt.date || undefined, time: dt.time || undefined, venue: dt.venue || undefined, description: dt.description || undefined, location: dt.location || undefined, dress: dt.dress || undefined, page: p.props.pageMode !== 'sheet' }
  })
  const cd: RsvpEnv['cd'] = {}
  const dayDiff = (a: string, b: string) => Math.round((new Date(b + 'T00:00').getTime() - new Date(a + 'T00:00').getTime()) / 86_400_000)
  for (const pg of (d.content as any[]) ?? []) {
    const kids: any[] = pg.props?.content ?? []
    const dates = kids.find((c) => c.type === 'Dates')?.props
    const details = kids.find((c) => c.type === 'Details')?.props
    for (const c of kids.filter((k) => k.type === 'Countdown')) {
      if (dates?.start) cd[c.props.id] = { date: dates.start, nights: dates.end && dayDiff(dates.start, dates.end) > 0 ? dayDiff(dates.start, dates.end) : undefined, functions: events.length || undefined }
      else if (details?.date) cd[c.props.id] = { date: details.date }
    }
  }
  const cover = ((d.content as any[]) ?? []).find((p) => p.type === 'Cover')
  const kids: any[] = cover?.props?.content ?? []
  const title = kids.find((c) => c.type === 'Heading')?.props?.title ?? kids.find((c) => c.type === 'Title')?.props?.text ?? ''
  const cdates = kids.find((c) => c.type === 'Dates')?.props ?? {}
  const welcome = String(kids.find((c) => c.type === 'Welcome')?.props?.text ?? '')
  const tap = kids.find((c) => c.type === 'TapSticker' && c.props?.action === 'details' && c.props?.show !== 'no')?.props
  const sheet = tap ? { title: String(tap.sheetTitle || tap.title || 'Details'), intro: String(bindProps(tap, { title: '', mono: ['', ''], welcome, venue: cdates.venue, events: [] } as unknown as RsvpEnv).intro ?? ''), rows: ((tap.rows ?? []) as any[]).filter((r) => r?.label || r?.text).map((r) => ({ label: String(r.label ?? ''), text: String(r.text ?? '') })), showEvents: tap.showEvents !== 'no', showRsvp: tap.showRsvp === 'yes' } : undefined
  const next: RsvpEnv = { sheet, rsvp: x.rsvp, links: x.links, events, slug: x.slug, cd, mono: initialsOf(String(title)), title: String(title), start: cdates.start || undefined, end: cdates.end || undefined, venue: cdates.venue || undefined, welcome }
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

const longRange = (a?: string, b?: string) => (a ? (b && b !== a ? `${fmtLong(a)} – ${fmtLong(b)}` : fmtLong(a)) : '')

/**
 * Template pieces that carry words from the forms (the names, the date and place, the story, the events) say so with `bind`.
 * They show the form's value until someone types their own words in the piece (the piece then no longer matches its `bindSample`).
 */
export function bindProps(p: any, env: RsvpEnv | null): any {
  const kind = p?.bind as string | undefined
  if (!kind || !env) return p
  const f = (p.bindField as string) || 'text'
  if (kind === 'ev') {
    const ev = env.events[Number(p.bindIndex) || 0]
    if (!ev) return { ...p, hidden: true }
    if (p.title !== p.bindSample) return p
    return { ...p, title: ev.name, text: [ev.date ? fmtLong(ev.date) : '', ev.time, ev.venue].filter(Boolean).join(' · ') }
  }
  if (p[f] !== p.bindSample) return p
  const value = kind === 'names' ? env.title : kind === 'namesPlus' ? env.title.replace(/\s*&\s*/g, ' + ') : kind === 'mono' ? (env.mono[0] || env.mono[1] ? `— ${env.mono.filter(Boolean).join(' · ')} —` : '') : kind === 'line' ? [longRange(env.start, env.end), env.venue].filter(Boolean).join(' · ') : kind === 'venue' ? env.venue ?? '' : kind === 'story' ? env.welcome ?? '' : null
  return value === null ? p : { ...p, [f]: value }
}

export const useBound = (p: any) => bindProps(p, useRsvpEnv())
