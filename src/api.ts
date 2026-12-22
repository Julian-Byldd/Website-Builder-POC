import { NEW_EVENT_TEMPLATE, libFind, themeOf, toneText, withTemplate, THEMES } from './data'
import { householdsFor, namesTitle, getDetails, autoSlug } from './details'
import { moveItem } from './hooks'
import type { AppState, El, Group, Household, Invite, InviteLink, RsvpSettings, Section, StoryData, Tone } from './types'
import type { Op } from './ai'
import { applyOps } from './ai'

export interface Api {
  select: (id: string, el?: string | null) => void
  openSettings: () => void
  applyOps: (ops: Op[]) => void
  setTone: (t: Tone) => void
  tone: () => Tone
  patch: (id: string, p: Partial<Section>) => void
  moveSection: (from: string, to: string) => void
  shift: (id: string, dir: -1 | 1) => void
  setVisible: (id: string, v: boolean) => void
  moveEl: (secId: string, from: string, to: string) => void
  toggleEl: (secId: string, id: string) => void
  openCoverPhoto: () => void
  copyStyle: (fromId: string, to: string) => void
  resetStyle: (id: string) => void
  addEl: (secId: string, libKey: string) => void
  removeEl: (secId: string, id: string) => void
  patchEl: (secId: string, id: string, p: Partial<El>) => void
  addEvent: (name?: string) => void
  setMode: (m: 'build' | 'customise') => void
  setStep: (n: 1 | 2 | 3 | 4) => void
  setSlug: (s: string) => void
  setDetail: (p: Partial<{ p1: string; p2: string; weddingTitle: string; firstDay: string; lastDay: string; location: string; welcome: string; coverPhoto: string }>) => void
  setStory: (p: Partial<StoryData>) => void
  addPhoto: (url: string) => void
  addMemory: (url: string) => void
  removeMemory: (i: number) => void
  addGuest: () => void
  patchGuest: (id: string, p: Partial<Household>) => void
  removeGuest: (id: string) => void
  toggleGuestEvent: (id: string, eventId: string) => void
  addLink: (name: string, events?: string[], id?: string) => void
  sendLink: (id: string, emails: string[]) => void
  patchLink: (id: string, p: Partial<InviteLink>) => void
  removeLink: (id: string) => void
  toggleLinkEvent: (id: string, eventId: string) => void
  patchRsvp: (p: Partial<RsvpSettings>) => void
  households: (sectionId: string, invite: Invite | Group | 'everyone') => number
  remove: (id: string) => void
  applyThemeAll: (themeId: string) => void
  applyTemplate: (id: string) => void
  templateId: () => string
  applyStyleToAll: (id: string) => void
  themeName: (id: string) => string
  events: () => Section[]
}

export type SetState = (fn: (s: AppState) => AppState) => void

/** Every editing operation, as functions over the app state. Shared by the classic editor and the Puck Build mode. */
export function createApi(state: AppState, set: SetState, opts: { setMode?: (m: 'build' | 'customise') => void } = {}): Api {
  const upd = (id: string, fn: (s: Section) => Section) =>
    set((st) => ({ ...st, sections: st.sections.map((s) => (s.id === id ? fn(s) : s)) }))

  return {
    // choosing the cover selects its names & dates so they can be edited straight away
    select: (id, el) => set((st) => ({ ...st, selectedId: id, elSelected: el === undefined ? (id === 'home' ? 'heading' : null) : el })),
    applyOps: (ops) => set((st) => applyOps(st, ops).state),
    openSettings: () => set((st) => ({ ...st, selectedId: 'settings', elSelected: null })),
    tone: () => state.tone ?? 'classic',
    setTone: (t) =>
      set((st) => ({
        ...st,
        tone: t,
        sections: st.sections.map((s) => (s.kind === 'event' ? { ...s, welcome: toneText(s.id, t) } : s)),
      })),
    patch: (id, p) => upd(id, (s) => ({ ...s, ...p })),
    moveSection: (from, to) =>
      set((st) => (from === 'home' || to === 'home' ? st : { ...st, sections: moveItem(st.sections, (s) => s.id, from, to) })),
    shift: (id, dir) =>
      set((st) => {
        const vis = st.sections.filter((s) => s.kind === 'event' && s.visible)
        const i = vis.findIndex((s) => s.id === id)
        const nb = vis[i + dir]
        return nb ? { ...st, sections: moveItem(st.sections, (s) => s.id, id, nb.id) } : st
      }),
    setVisible: (id, v) => set((st) => ({ ...st, selectedId: v ? id : st.selectedId, sections: st.sections.map((s) => (s.id === id ? { ...s, visible: v } : s)) })),
    moveEl: (secId, from, to) => upd(secId, (s) => ({ ...s, els: moveItem(s.els, (e) => e.id, from, to) })),
    toggleEl: (secId, id) => upd(secId, (s) => ({ ...s, els: s.els.map((e) => (e.id === id ? { ...e, visible: !e.visible } : e)) })),
    openCoverPhoto: () =>
      set((st) => ({
        ...st,
        selectedId: 'home',
        elSelected: 'photo',
        sections: st.sections.map((s) =>
          s.kind === 'home'
            ? { ...s, layout: s.layout === 'text' ? 'right' : s.layout, els: s.els.map((e) => (e.id === 'photo' ? { ...e, visible: true } : e)) }
            : s,
        ),
      })),
    addEl: (secId, libKey) => {
      const lib = libFind(libKey)
      if (!lib || !state.sections.some((s) => s.id === secId)) return
      const el: El = { id: `${lib.type}-${Date.now().toString(36)}`, type: lib.type, visible: true, variant: lib.variant, text: lib.text }
      set((st) => ({
        ...st,
        selectedId: secId,
        elSelected: el.id,
        sections: st.sections.map((s) => (s.id === secId ? { ...s, els: [...s.els, el] } : s)),
      }))
    },
    removeEl: (secId, id) =>
      set((st) => ({ ...st, elSelected: null, sections: st.sections.map((s) => (s.id === secId ? { ...s, els: s.els.filter((e) => e.id !== id) } : s)) })),
    patchEl: (secId, id, p) => upd(secId, (s) => ({ ...s, els: s.els.map((e) => (e.id === id ? { ...e, ...p } : e)) })),
    addEvent: (name) =>
      set((st) => {
        const n = st.sections.filter((s) => s.id.startsWith('custom-')).length + 1
        const ns = NEW_EVENT_TEMPLATE(n, name, st.templateId ?? st.sections[0]?.themeId)
        return { ...st, sections: [...st.sections, ns], selectedId: ns.id }
      }),
    setMode: (m) => (opts.setMode ? opts.setMode(m) : set((st) => ({ ...st, mode: m }))),
    setStep: (n) => set((st) => ({ ...st, step: n })),
    setSlug: (s) => set((st) => ({ ...st, slug: s })),
    setDetail: (p) =>
      set((st) => {
        const d = getDetails(st)
        const m = { ...d, ...p }
        // the website link follows the first names until the couple chooses their own
        const nextAuto = autoSlug(m.p1, m.p2)
        const slug = (p.p1 !== undefined || p.p2 !== undefined) && nextAuto && (st.slug === 'your-names' || st.slug === autoSlug(d.p1, d.p2)) ? nextAuto : st.slug
        return {
          ...st,
          slug,
          sections: st.sections.map((s) =>
            s.kind !== 'home'
              ? s
              : {
                  ...s,
                  title: p.p1 !== undefined || p.p2 !== undefined ? namesTitle(m.p1, m.p2) : s.title,
                  eyebrow: m.weddingTitle,
                  date: m.firstDay,
                  dateEnd: m.lastDay,
                  venue: m.location,
                  welcome: m.welcome,
                  photo: m.coverPhoto,
                  // choosing a cover photo shows it on the cover
                  ...(p.coverPhoto !== undefined
                    ? { layout: s.layout === 'text' ? ('right' as const) : s.layout, els: s.els.map((e) => (e.id === 'photo' ? { ...e, visible: true } : e)) }
                    : {}),
                },
          ),
        }
      }),
    setStory: (p) => set((st) => ({ ...st, story: { ...(st.story ?? {}), ...p } })),
    addPhoto: (url) => set((st) => ({ ...st, photos: [...st.photos, url] })),
    addMemory: (url) => set((st) => ({ ...st, memories: [...st.memories, url] })),
    removeMemory: (i) => set((st) => ({ ...st, memories: st.memories.filter((_, k) => k !== i) })),
    addGuest: () =>
      set((st) => ({
        ...st,
        guests: [...st.guests, { id: `g-${Date.now().toString(36)}`, name: `Household ${st.guests.length + 1}`, size: 2, group: 'friends', events: [] }],
      })),
    patchGuest: (id, p) => set((st) => ({ ...st, guests: st.guests.map((g) => (g.id === id ? { ...g, ...p } : g)) })),
    removeGuest: (id) => set((st) => ({ ...st, guests: st.guests.filter((g) => g.id !== id) })),
    toggleGuestEvent: (id, ev) =>
      set((st) => ({
        ...st,
        guests: st.guests.map((g) => (g.id === id ? { ...g, events: g.events.includes(ev) ? g.events.filter((x) => x !== ev) : [...g.events, ev] } : g)),
      })),
    addLink: (name, evs, id) =>
      set((st) => ({ ...st, links: [...(st.links ?? []), { id: id ?? `t-${Math.random().toString(36).slice(2, 6)}`, name: name || 'New group', events: evs ?? st.sections.filter((s) => s.kind === 'event' && s.visible).map((s) => s.id).slice(0, 1), shared: false, created: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), replies: 0, guests: 0 }] })),
    sendLink: (id, emails) =>
      set((st) => ({ ...st, links: (st.links ?? []).map((l) => (l.id === id ? { ...l, shared: true, people: (l.people ?? []).map((p) => (emails.includes(p.email) ? { ...p, sent: true } : p)) } : l)) })),
    patchLink: (id, p) => set((st) => ({ ...st, links: (st.links ?? []).map((l) => (l.id === id ? { ...l, ...p } : l)) })),
    removeLink: (id) => set((st) => ({ ...st, links: (st.links ?? []).filter((l) => l.id !== id) })),
    toggleLinkEvent: (id, eventId) =>
      set((st) => ({ ...st, links: (st.links ?? []).map((l) => (l.id === id ? { ...l, events: l.events.includes(eventId) ? l.events.filter((e) => e !== eventId) : [...l.events, eventId] } : l)) })),
    patchRsvp: (p) => set((st) => ({ ...st, rsvp: { ...(st.rsvp as RsvpSettings), ...p } })),
    households: (sid, invite) => householdsFor(state, sid, invite),
    remove: (id) =>
      set((st) => {
        const sections = st.sections.filter((s) => s.id !== id)
        const guests = st.guests.map((g) => ({ ...g, events: g.events.filter((e) => e !== id) }))
        return { ...st, sections, guests, selectedId: sections.find((s) => s.kind === 'event' && s.visible)?.id ?? 'home' }
      }),
    copyStyle: (fromId, to) =>
      set((st) => {
        const src = st.sections.find((s) => s.id === fromId)
        if (!src) return st
        const { layout, align, spacing, bg, bgMode, bgColour, bgImage, headingSize } = src
        const hit = (s: Section) => s.id !== fromId && (to === 'all' ? s.kind === 'event' : s.id === to)
        return { ...st, sections: st.sections.map((s) => (hit(s) ? { ...s, layout, align, spacing, bg, bgMode, bgColour, bgImage, headingSize } : s)) }
      }),
    resetStyle: (id) =>
      upd(id, (s) => ({ ...s, layout: s.kind === 'home' ? 'text' : 'right', align: 'left', spacing: 'comfortable', bg: 'theme', bgMode: 'theme', headingSize: s.kind === 'home' ? 'l' : 'm' })),
    applyThemeAll: (themeId) => set((st) => ({ ...st, templateId: THEMES.some((t) => t.id === themeId) ? themeId : st.templateId, sections: st.sections.map((s) => ({ ...s, themeId, bgMode: 'theme' as const })) })),
    applyTemplate: (id) => set((st) => ({ ...st, templateId: id, sections: withTemplate(st.sections, id), ...(id !== (st.templateId ?? st.sections[0]?.themeId) ? { step: 2 as const } : {}) })),
    templateId: () => state.templateId ?? state.sections[0]?.themeId ?? 'rajwada',
    applyStyleToAll: (id) =>
      set((st) => {
        const src = st.sections.find((s) => s.id === id)
        if (!src) return st
        const { themeId, layout, align, spacing, bg, headingSize } = src
        return { ...st, sections: st.sections.map((s) => (s.kind === 'event' ? { ...s, themeId, layout, align, spacing, bg, headingSize } : s)) }
      }),
    themeName: (id) => themeOf(id).name,
    events: () => state.sections.filter((s) => s.kind === 'event'),
  }
}
