import type { Data } from '@measured/puck'
import { DEFAULT_GUESTS, DEFAULT_LINKS, DEFAULT_RSVP, THEMES, deletedLooks, themeOf } from './../data'
import { readForm, syncBound, writeForm } from './formSync'
import { artForEvent, forgetAnswers, freshForTemplate, isInfo, shapeEvent, withOpening, withPages, withStarter } from './site'
import { templateKind } from '../types'
import type { AppState, Household, InviteLink, RsvpSettings, Section, StoryData, Tone } from '../types'

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Build mode and Customise share one document: Puck's page data. This adapter presents that data as the
 * AppState the Build steps already understand, and writes any change back into the Puck pages.
 */
export interface Extra {
  slug: string
  guests: Household[]
  memories: string[]
  photos: string[]
  step: 1 | 2 | 3 | 4
  templateId?: string
  tone?: Tone
  links: InviteLink[]
  rsvp: RsvpSettings
  story?: StoryData
}

export const defaultExtra = (): Extra => ({ slug: 'your-names', guests: structuredClone(DEFAULT_GUESTS), memories: [], photos: [], step: 1, templateId: 'rajwada', tone: 'classic', links: structuredClone(DEFAULT_LINKS), rsvp: structuredClone(DEFAULT_RSVP) })

export const getExtra = (d: Data): Extra => {
  const x: Extra = { ...defaultExtra(), ...((d.root as any)?.props?.extra ?? {}) }
  // saved before the sample guests existed: swap the old four sample links for the two with names and emails
  if (x.links.length && x.links.every((l) => !l.people) && x.links.every((l) => ['l1', 'l2', 'l3', 'l4'].includes(l.id))) x.links = structuredClone(DEFAULT_LINKS)
  // drop the old sample groups (Bridesmaids, Groomsmen)
  x.links = x.links.filter((l) => l.id !== 'l3' && l.id !== 'l4')
  x.links = x.links.map((l) => (l.people ? l : { ...l, people: structuredClone(DEFAULT_LINKS.find((d) => d.id === l.id)?.people ?? []) }))
  return x
}

const child = (page: any, type: string) => (page.props.content ?? []).find((c: any) => c.type === type)
const yes = (v: unknown) => v !== 'no'

export function toState(d: Data): AppState {
  const x = getExtra(d)
  const sections: Section[] = (d.content as any[])
    .filter((p) => p.type === 'Cover' || (p.type === 'Event' && !isInfo(p)))
    .map((p): Section => {
      const pr = p.props
      const isHome = p.type === 'Cover'
      const h = child(p, 'Heading')?.props ?? {}
      const w = child(p, 'Welcome')?.props ?? {}
      const dt = child(p, isHome ? 'Dates' : 'Details')?.props ?? {}
      return {
        id: pr.id,
        kind: isHome ? 'home' : 'event',
        name: isHome ? 'Home · cover' : pr.name || h.title || 'Event',
        themeId: pr.themeId, visible: yes(pr.show), inMenu: yes(pr.inMenu),
        layout: pr.layout, align: pr.align, spacing: pr.spacing,
        bg: pr.bg ?? 'theme', bgMode: pr.bgMode ?? 'theme', bgColour: pr.bgColour ?? '#1d3b57', bgImage: pr.bgImage ?? 'sea',
        invite: pr.invite ?? 'everyone', dateEnd: isHome ? dt.end ?? '' : '',
        headingSize: h.size ?? 'm', els: [],
        eyebrow: h.eyebrow ?? '', title: h.title ?? '', welcome: w.text ?? '',
        date: isHome ? dt.start ?? '' : dt.date ?? '', time: dt.time ?? '', timeEnd: pr.timeEnd, city: pr.city,
        venue: dt.venue ?? '', dress: dt.dress ?? '', photo: pr.photo ?? 'arch',
      }
    })
  return {
    mode: 'customise', step: x.step, slug: x.slug, guests: x.guests, memories: x.memories, photos: x.photos, links: x.links, rsvp: x.rsvp,
    sections, selectedId: sections[1]?.id ?? 'cover', templateId: x.templateId, elSelected: null, tone: x.tone, device: 'desktop', story: readForm(d.content as any[], x.story),
  }
}

let n = 0
const mk = (type: string, props: Record<string, unknown>) => ({ type, props: { id: `${type}-${Date.now().toString(36)}${++n}`, align: 'left', width: 'full', spacing: 'comfortable', show: 'yes', ...props } })

const patchChild = (page: any, type: string, props: Record<string, unknown>) => {
  const content = page.props.content ?? []
  if (!content.some((c: any) => c.type === type && !c.props?.starter)) return page
  // pieces a template put on the page (band headings, stickers...) keep their own words
  return { ...page, props: { ...page.props, content: content.map((c: any) => (c.type === type && !c.props?.starter ? { ...c, props: { ...c.props, ...props } } : c)) } }
}

function pageFor(s: Section): any {
  if (s.kind === 'home') return null
  const sheet = templateKind(THEMES.find((t) => t.id === s.themeId)) === 'scrapbook'
  const page = {
    type: 'Event',
    props: {
      id: s.id, name: s.name, show: 'yes', inMenu: 'yes', pageMode: templateKind(THEMES.find((t) => t.id === s.themeId)) === 'scrapbook' ? 'sheet' : 'page', invite: s.invite, themeId: s.themeId, layout: s.layout, align: s.align, spacing: s.spacing,
      bg: s.bg, bgMode: s.bgMode, bgColour: s.bgColour, bgImage: s.bgImage, photo: s.photo,
      content: [
        mk('Heading', { eyebrow: s.eyebrow, title: s.title, size: s.headingSize }),
        mk('Welcome', { text: s.welcome }),
        mk('Details', { date: s.date, time: s.time, venue: s.venue, dress: s.dress }),
        mk('Countdown', { date: s.date, variant: 'stats' }),
        mk('Rsvp', { label: `RSVP for ${s.name}` }),
      ],
    },
  }
  const withArt = artForEvent(page, s.themeId)
  return sheet ? shapeEvent(withArt, 'sheet') : withArt
}

/** Write the (possibly changed) AppState back into Puck's data, keeping everything the state doesn't describe. */
export function fromState(prev: Data, st: AppState): Data {
  const prevExtra = getExtra(prev)
  const old = new Map((prev.content as any[]).map((p) => [p.props.id, p]))
  const content = st.sections.map((s) => {
    const p = old.get(s.id)
    if (!p) return pageFor(s)
    const isHome = s.kind === 'home'
    let out = {
      ...p,
      props: {
        ...p.props, name: isHome ? p.props.name : s.name, themeId: s.themeId, show: s.visible ? 'yes' : 'no', inMenu: s.inMenu ? 'yes' : 'no',
        layout: s.layout, align: s.align, spacing: s.spacing, bg: s.bg, bgMode: s.bgMode, bgColour: s.bgColour, bgImage: s.bgImage,
        invite: s.invite, photo: s.photo, timeEnd: s.timeEnd, city: s.city,
      },
    }
    out = patchChild(out, 'Heading', { eyebrow: s.eyebrow, title: s.title, size: s.headingSize })
    out = patchChild(out, 'Welcome', { text: s.welcome })
    out = isHome
      ? patchChild(out, 'Dates', { start: s.date, end: s.dateEnd, venue: s.venue })
      : patchChild(patchChild(out, 'Details', { date: s.date, time: s.time, venue: s.venue, dress: s.dress }), 'Countdown', { date: s.date })
    return out
  })
  const switched = !!st.templateId && st.templateId !== prevExtra.templateId // a new template: its answers (story, extra sections, cover photo) are asked again
  // choosing a template in Build brings its starter pieces (stickers, envelope...) onto the cover, and taking another one removes them again
  if (st.templateId && st.templateId !== prevExtra.templateId) {
    const mode = templateKind(THEMES.find((t) => t.id === st.templateId)) === 'scrapbook' ? 'sheet' : 'page'
    for (let i = 0; i < content.length; i++) {
      content[i] = freshForTemplate(content[i], prevExtra.templateId)
      // answers given for the old template (the cover photo) start again on the new one
      if (content[i]?.type === 'Cover') content[i] = withStarter(forgetAnswers(content[i]), st.templateId)
      else if (content[i]?.type === 'Event') content[i] = artForEvent(shapeEvent(content[i], mode), st.templateId)
    }
  }
  // pages a template added that are not events (travel, gifts...) are not in the form's list of sections: keep them, before or after the events
  const infos = (prev.content as any[]).filter(isInfo)
  const ci = content.findIndex((p) => p?.type === 'Cover')
  const evs = content.filter((p, i) => i !== ci)
  let pageList: any[] = [...(prev.content as any[]).filter((p) => p.type === 'Opening'), ...(ci >= 0 ? [content[ci]] : []), ...infos.filter((p) => p.props.infoPlace === 'before'), ...evs, ...infos.filter((p) => p.props.infoPlace !== 'before')]
  if (st.templateId && st.templateId !== prevExtra.templateId) pageList = withPages(withOpening({ ...prev, content: pageList } as Data, st.templateId), st.templateId).content as any[]
  pageList = writeForm(pageList, switched ? undefined : st.story, st.templateId)
  const extra: Extra = { slug: st.slug, guests: st.guests, memories: st.memories, photos: st.photos, step: st.step, templateId: st.templateId, tone: st.tone, links: st.links ?? prevExtra.links, rsvp: st.rsvp ?? prevExtra.rsvp, story: switched ? undefined : st.story ?? prevExtra.story }
  const root: any = prev.root ?? { props: {} }
  return syncBound({ ...prev, root: { ...root, props: { ...(root.props ?? {}), ...(Array.isArray(root.props?.customThemes) && root.props.customThemes.some((x: any) => deletedLooks.has(x?.id)) ? { customThemes: root.props.customThemes.filter((x: any) => !deletedLooks.has(x?.id)) } : {}), extra, template: st.templateId ?? root.props?.template, tone: st.tone } }, content: pageList } as Data)
}

export { themeOf }
