'use client'
import { useEffect, useState } from 'react'
import { NEW_EVENT_TEMPLATE, initialState, libFind, themeOf, toneText, THEMES } from './data'
import { householdsFor, namesTitle, getDetails } from './details'
import { moveItem, useHistory } from './hooks'
import type { AppState, El, Group, Household, Invite, Section, Tone } from './types'
import { BuildMode } from './components/BuildMode'
import { LeftPanel } from './components/LeftPanel'
import { Preview } from './components/Preview'
import { RightPanel } from './components/RightPanel'

export interface Api {
  select: (id: string, el?: string | null) => void
  openSettings: () => void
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
  addPhoto: (url: string) => void
  addMemory: (url: string) => void
  removeMemory: (i: number) => void
  addGuest: () => void
  patchGuest: (id: string, p: Partial<Household>) => void
  removeGuest: (id: string) => void
  toggleGuestEvent: (id: string, eventId: string) => void
  households: (sectionId: string, invite: Invite | Group | 'everyone') => number
  remove: (id: string) => void
  applyThemeAll: (themeId: string) => void
  applyTemplate: (id: string) => void
  templateId: () => string
  applyStyleToAll: (id: string) => void
  themeName: (id: string) => string
  events: () => Section[]
}

export default function App() {
  const { state, set, undo, redo, reset, canUndo, canRedo } = useHistory<AppState>(initialState)
  const [tab, setTab] = useState<'Structure' | 'Add' | 'Photos' | 'Templates'>('Structure')
  const sel = state.sections.find((s) => s.id === state.selectedId) ?? state.sections[0]

  const upd = (id: string, fn: (s: Section) => Section) =>
    set((st) => ({ ...st, sections: st.sections.map((s) => (s.id === id ? fn(s) : s)) }))

  const api: Api = {
    // choosing the cover selects its names & dates so they can be edited straight away
    select: (id, el) => set((st) => ({ ...st, selectedId: id, elSelected: el === undefined ? (id === 'home' ? 'heading' : null) : el })),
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
    setMode: (m) => set((st) => ({ ...st, mode: m })),
    setStep: (n) => set((st) => ({ ...st, step: n })),
    setSlug: (s) => set((st) => ({ ...st, slug: s })),
    setDetail: (p) =>
      set((st) => {
        const d = getDetails(st)
        const m = { ...d, ...p }
        return {
          ...st,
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
    applyThemeAll: (themeId) => set((st) => ({ ...st, templateId: THEMES.some((t) => t.id === themeId) ? themeId : st.templateId, sections: st.sections.map((s) => ({ ...s, themeId })) })),
    applyTemplate: (id) => set((st) => ({ ...st, templateId: id, sections: st.sections.map((s) => ({ ...s, themeId: id })) })),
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

  // keep the preview scrolled to whatever is being edited
  useEffect(() => {
    if (state.mode !== 'customise') return
    document.getElementById(`sec-${state.selectedId}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [state.selectedId, state.mode])

  // keyboard undo / redo
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).matches('input,textarea')) return
      if (e.key === 'z') (e.preventDefault(), e.shiftKey ? redo() : undo())
      if (e.key === 'y') (e.preventDefault(), redo())
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [undo, redo])

  return (
    <div className="app">
      <header className="top">
        <h1>Website &amp; invites</h1>
      </header>
      <div className="bar">
        <div className="seg modes">
          <button className={state.mode === 'build' ? 'on' : ''} onClick={() => api.setMode('build')}>Build</button>
          <button className={state.mode === 'customise' ? 'on' : ''} onClick={() => api.setMode('customise')}>Customise</button>
        </div>
        <span className="url">{state.slug}.indianweddings.com</span>
        <span className="status">● Not published</span>
        <div className="grow" />
        <button className="icon-btn" disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)">↶</button>
        <button className="icon-btn" disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Y)">↷</button>
        {state.mode === 'customise' && <div className="seg device">
          <button className={state.device === 'desktop' ? 'on' : ''} onClick={() => set((s) => ({ ...s, device: 'desktop' }))}>Desktop</button>
          <button className={state.device === 'mobile' ? 'on' : ''} onClick={() => set((s) => ({ ...s, device: 'mobile' }))}>Mobile</button>
        </div>}
        <button className="btn" onClick={() => (localStorage.clear(), reset(initialState()))}>Reset</button>
        <a className="btn light" href="/preview" target="_blank" rel="noreferrer">Preview site</a>
        <button className="btn light">Publish</button>
      </div>
      {state.mode === 'build' ? (
        <BuildMode state={state} api={api} />
      ) : (
      <main className="work">
        <LeftPanel state={state} api={api} tab={tab} onTab={setTab} />
        <Preview
          sections={state.sections}
          selectedId={state.selectedId}
          elSelected={state.elSelected}
          device={state.device}
          onSelect={api.select}
          onMove={api.moveSection}
          onShift={api.shift}
          onHide={(id) => api.setVisible(id, false)}
          onAdd={api.addEl}
          onPatch={api.patch}
          onPatchEl={api.patchEl}
          memories={state.memories}
        />
        <RightPanel s={sel} api={api} elId={state.elSelected} settings={state.selectedId === 'settings'} onBrowse={() => setTab('Templates')} />
      </main>
      )}
    </div>
  )
}
