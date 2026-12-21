import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { RsvpForm } from './RsvpDialog'
import { fmtLong, useBound, useRsvpEnv } from './rsvpEnv'
import { ART, CARD_SHAPES, INTRO_KINDS, TILE_SHAPES, cardSvg, introHTML, tileSvg } from './art'
import type { CSSProperties } from 'react'

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Scrapbook pieces: hand-drawn stickers, polaroids, a typed invitation card, "tap me" stickers that open a sheet
 * (details of every event, RSVP, story) and an envelope the guest opens first.
 * Every piece is a normal page element, so it can float, resize, rotate and animate like the rest.
 */
type ElC = ComponentType<{ p: any; type: string; children: ReactNode }>

/* ---------- drawings ---------- */
const SYM: Record<string, [number, number, ReactNode]> = {
  berry: [60, 70, <>
    <path d="M30 20c16-2 26 8 24 22-2 14-14 26-24 26S8 56 6 42C4 28 14 18 30 20z" fill="#e2384a" />
    <path d="M30 20c16-2 26 8 24 22-1 6-4 12-8 16 4-10 2-26-16-30z" fill="#b8202f" opacity=".5" />
    <path d="M14 30c3-4 8-6 12-6" stroke="#ff8c95" strokeWidth="3" fill="none" strokeLinecap="round" />
    <g fill="#ffe08a"><ellipse cx="20" cy="38" rx="1.4" ry="2" /><ellipse cx="32" cy="34" rx="1.4" ry="2" /><ellipse cx="42" cy="40" rx="1.4" ry="2" /><ellipse cx="26" cy="48" rx="1.4" ry="2" /><ellipse cx="38" cy="52" rx="1.4" ry="2" /><ellipse cx="30" cy="60" rx="1.4" ry="2" /><ellipse cx="46" cy="50" rx="1.4" ry="2" /><ellipse cx="16" cy="48" rx="1.4" ry="2" /></g>
    <path d="M30 22l-12-6 8 0-6-8 10 6 2-10 3 10 9-6-5 9 10 1-12 4z" fill="#4f8a3a" />
    <path d="M30 14V4" stroke="#3d6e2c" strokeWidth="2.5" strokeLinecap="round" />
  </>],
  lslice: [80, 80, <>
    <circle cx="40" cy="40" r="36" fill="#f2b51b" /><circle cx="40" cy="40" r="31" fill="#fff7d6" /><circle cx="40" cy="40" r="28" fill="#f8d54a" />
    <g stroke="#fff7d6" strokeWidth="2.5"><path d="M40 12v56M12 40h56M20 20l40 40M60 20L20 60" /></g><circle cx="40" cy="40" r="4" fill="#fff7d6" />
  </>],
  gslice: [80, 80, <>
    <circle cx="40" cy="40" r="36" fill="#f08a5d" /><circle cx="40" cy="40" r="31" fill="#fde7d8" /><circle cx="40" cy="40" r="28" fill="#f47a6d" />
    <g stroke="#fde7d8" strokeWidth="2.5"><path d="M40 12v56M12 40h56M20 20l40 40M60 20L20 60" /></g><circle cx="40" cy="40" r="4" fill="#fde7d8" />
  </>],
  lemon: [70, 50, <>
    <path d="M5 25C7 12 20 5 35 5s27 7 30 20c-3 13-15 20-30 20S7 38 5 25z" fill="#f6c933" />
    <path d="M35 45c15 0 27-7 30-20-1 8-10 16-26 16" fill="#d9a514" opacity=".6" />
    <path d="M16 16c5-5 12-7 19-7" stroke="#fff1a6" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    <circle cx="65" cy="25" r="2.5" fill="#c99512" /><circle cx="5" cy="25" r="2" fill="#c99512" />
  </>],
  leaf: [50, 20, <><path d="M1 10C12 0 34-1 49 10 34 21 12 20 1 10z" fill="#5d8c45" /><path d="M3 10h44" stroke="#3f6b2e" strokeWidth="1.2" /></>],
  sleaf: [50, 24, <><path d="M1 12C10 1 36-1 49 12 36 25 10 23 1 12z" fill="#9db58d" /><path d="M3 12h44" stroke="#7a9670" strokeWidth="1.2" /></>],
  beach: [200, 140, <>
    <rect width="200" height="140" fill="#e9d6b0" />
    <path d="M0 0h200v38c-40 8-60-6-100 2S30 40 0 34z" fill="#5fb3c4" /><path d="M0 26c30 6 60-6 100 0s70 6 100-2" stroke="#bfe6ee" strokeWidth="3" fill="none" />
    <circle cx="60" cy="72" r="26" fill="#fff" /><path d="M60 46a26 26 0 0122 12L60 72zM60 72l16 21a26 26 0 01-28 2zM60 72L34 70a26 26 0 0110-20z" fill="#2f7f86" />
    <circle cx="146" cy="96" r="24" fill="#f4a9b8" /><path d="M146 72a24 24 0 0120 12L146 96zM146 96l12 20a24 24 0 01-26 0zM146 96l-24-4a24 24 0 018-18z" fill="#fff" /><circle cx="146" cy="96" r="3" fill="#d9506f" />
    <rect x="104" y="44" width="30" height="14" rx="3" fill="#f6c933" /><rect x="20" y="108" width="34" height="14" rx="3" fill="#e97d63" />
    <circle cx="112" cy="110" r="5" fill="#c58c62" /><path d="M106 118h12v8h-12z" fill="#2f7f86" />
    <circle cx="96" cy="64" r="5" fill="#c58c62" /><path d="M90 72h12v8H90z" fill="#e2384a" />
  </>],
  sunset: [200, 140, <>
    <rect width="200" height="140" fill="#f6b28f" /><rect y="50" width="200" height="40" fill="#f9cfae" /><circle cx="140" cy="70" r="20" fill="#fff0c8" />
    <rect y="76" width="200" height="64" fill="#7fb0c7" /><path d="M110 86h60M120 96h40M0 110c40-4 80 4 200 0" stroke="#d8ecf3" strokeWidth="2" />
    <path d="M0 140V100l40-10 30 10 10 40z" fill="#e8d2a6" />
    <g fill="#5a4a42"><circle cx="64" cy="70" r="6" /><path d="M57 78h14l3 26h-20z" /><circle cx="82" cy="72" r="6" /><path d="M75 80h14l2 24h-18z" fill="#c95f74" /></g>
    <path d="M66 60c6-6 14-6 18 2" stroke="#f6c933" strokeWidth="5" fill="none" />
  </>],
  village: [200, 140, <>
    <rect width="200" height="140" fill="#cfe3f0" /><rect y="96" width="200" height="44" fill="#4f8fb5" />
    <path d="M0 100c20-50 60-70 100-60s60 10 100 0v60z" fill="#a9b98a" />
    <g fill="#fff" stroke="#e6dccb"><rect x="30" y="64" width="22" height="22" /><rect x="56" y="54" width="18" height="34" /><rect x="78" y="68" width="26" height="20" /><rect x="108" y="58" width="20" height="30" /><rect x="132" y="70" width="24" height="18" /></g>
    <g fill="#f4a9b8"><rect x="34" y="70" width="5" height="7" /><rect x="62" y="62" width="5" height="7" /><rect x="86" y="74" width="5" height="7" /><rect x="114" y="66" width="5" height="7" /></g>
    <path d="M56 54a9 9 0 0118 0" fill="#e97d63" /><path d="M150 118l16-24v24z" fill="#fff" /><path d="M142 120h30l-5 6h-20z" fill="#e97d63" />
  </>],
}
const Sym = ({ id, x = 0, y = 0, w, r = 0 }: { id: string; x?: number; y?: number; w: number; r?: number }) => {
  const [vw, vh, g] = SYM[id]
  const h = (w * vh) / vw
  return <g transform={r ? `rotate(${r} ${x + w / 2} ${y + h / 2})` : undefined}><svg x={x} y={y} width={w} height={h} viewBox={`0 0 ${vw} ${vh}`} overflow="visible">{g}</svg></g>
}

interface Sticker { label: string; vb: [number, number]; art: ReactNode; w: number }
export const STICKERS: Record<string, Sticker> = {
  berries: { label: 'Strawberries', vb: [70, 90], w: 90, art: <><Sym id="berry" x={22} y={0} w={40} r={12} /><Sym id="berry" x={0} y={36} w={44} r={-14} /></> },
  lemonslice: { label: 'Lemon slice', vb: [80, 80], w: 70, art: <Sym id="lslice" w={80} /> },
  grapefruit: { label: 'Grapefruit slice', vb: [80, 80], w: 70, art: <Sym id="gslice" w={80} /> },
  lemon: { label: 'Lemon', vb: [70, 50], w: 80, art: <Sym id="lemon" w={70} /> },
  lemons: { label: 'Lemons and leaves', vb: [120, 100], w: 110, art: <><Sym id="leaf" x={50} y={4} w={46} r={-30} /><Sym id="leaf" x={20} y={8} w={40} r={30} /><Sym id="lemon" x={10} y={26} w={64} r={-25} /><Sym id="lemon" x={44} y={44} w={64} r={15} /></> },
  grapes: {
    label: 'Grapes', vb: [90, 110], w: 90, art: <>
      <path d="M50 6c-4 6-6 10-6 18" stroke="#6b4b2e" strokeWidth="3" fill="none" /><Sym id="leaf" x={48} y={4} w={38} r={-20} />
      <g fill="#8e4a78"><circle cx="30" cy="34" r="11" /><circle cx="52" cy="32" r="11" /><circle cx="72" cy="38" r="10" /><circle cx="40" cy="52" r="11" /><circle cx="62" cy="54" r="11" /><circle cx="22" cy="56" r="10" /><circle cx="32" cy="72" r="11" /><circle cx="54" cy="74" r="11" /><circle cx="44" cy="92" r="10" /></g>
      <g fill="#d9a4c6" opacity=".8"><circle cx="27" cy="30" r="3" /><circle cx="49" cy="28" r="3" /><circle cx="37" cy="48" r="3" /><circle cx="59" cy="50" r="3" /><circle cx="29" cy="68" r="3" /><circle cx="51" cy="70" r="3" /><circle cx="41" cy="88" r="3" /><circle cx="69" cy="34" r="3" /><circle cx="19" cy="52" r="3" /></g>
    </>,
  },
  spritz: {
    label: 'Spritz', vb: [100, 190], w: 80, art: <>
      <path d="M20 30h60c0 34-10 56-30 60-20-4-30-26-30-60z" fill="#ffffff" opacity=".7" stroke="#d6dfe4" strokeWidth="2" />
      <path d="M24 46h52c-2 22-10 38-26 42-16-4-24-20-26-42z" fill="#f4743b" /><path d="M28 50h44" stroke="#ffb08a" strokeWidth="3" />
      <rect x="34" y="52" width="14" height="12" rx="2" fill="#fff" opacity=".6" /><rect x="52" y="60" width="12" height="11" rx="2" fill="#fff" opacity=".6" />
      <path d="M50 90v66M30 160c10-6 30-6 40 0" stroke="#d6dfe4" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M62 10L46 70" stroke="#f6c4cd" strokeWidth="4" strokeLinecap="round" />
      <Sym id="lslice" x={60} y={14} w={36} r={20} /><Sym id="sleaf" x={10} y={16} w={28} r={-30} />
    </>,
  },
  olive: {
    label: 'Olive branch', vb: [140, 110], w: 130, art: <>
      <path d="M10 100C40 70 80 40 130 10" stroke="#6f8a62" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Sym id="sleaf" x={20} y={64} w={40} r={-70} /><Sym id="sleaf" x={34} y={70} w={40} r={10} /><Sym id="sleaf" x={50} y={40} w={40} r={-80} /><Sym id="sleaf" x={66} y={48} w={40} /><Sym id="sleaf" x={80} y={20} w={40} r={-70} /><Sym id="sleaf" x={96} y={26} w={36} r={-10} />
    </>,
  },
  scooter: {
    label: 'Scooter drawing', vb: [220, 150], w: 190, art: <g fill="none" stroke="#6a92ad" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c10 10 0 20 10 30s-6 18 4 28" strokeDasharray="4 6" />
      <circle cx="48" cy="118" r="22" /><circle cx="48" cy="118" r="6" /><circle cx="174" cy="118" r="22" /><circle cx="174" cy="118" r="6" />
      <path d="M26 112c0-30 20-42 52-42h40c10 0 14 10 14 20v16H72" fill="#bfe0dc" /><path d="M80 66c4-8 30-10 44-4" fill="#6a92ad" />
      <path d="M132 106l24-72h18M156 34l-10-10M162 40c14 6 22 30 12 56" /><path d="M150 52c16 4 26 24 24 42l-14 12" fill="#bfe0dc" /><circle cx="176" cy="34" r="5" fill="#f4dd8d" />
    </g>,
  },
  sunglasses: {
    label: 'Sunglasses', vb: [200, 70], w: 180, art: <>
      <path d="M10 22c20-8 60-8 80 0 4-4 16-4 20 0 20-8 60-8 80 0" stroke="#f4a9b8" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M14 24c0 24 10 38 34 38s36-14 38-38z" fill="#f6c4cd" opacity=".55" stroke="#f4a9b8" strokeWidth="5" />
      <path d="M114 24c2 24 14 38 38 38s34-14 34-38z" fill="#f6c4cd" opacity=".55" stroke="#f4a9b8" strokeWidth="5" />
      <path d="M28 32c4-4 12-4 18-2M128 32c4-4 12-4 18-2" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" />
    </>,
  },
  envelope: {
    label: 'Opened envelope', vb: [300, 236], w: 270, art: <>
      <rect width="300" height="116" rx="4" fill="#aecbdc" />
      <svg x="10" y="6" width="280" height="96" viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice">{SYM.beach[2]}</svg>
      <rect y="100" width="300" height="136" rx="4" fill="#9dbdd0" /><path d="M0 104l150 80 150-80" fill="none" stroke="#86aac0" strokeWidth="2" />
    </>,
  },
  heart: { label: 'Heart', vb: [60, 56], w: 60, art: <path d="M30 52C8 36 2 24 6 14 10 4 24 4 30 14 36 4 50 4 54 14c4 10-2 22-24 38z" fill="#e2384a" stroke="#b8202f" strokeWidth="2" strokeLinejoin="round" /> },
  sparkle: { label: 'Sparkle', vb: [60, 60], w: 50, art: <path d="M30 2c2 16 12 26 28 28-16 2-26 12-28 28-2-16-12-26-28-28 16-2 26-12 28-28z" fill="#f4dd8d" stroke="#c99512" strokeWidth="2" strokeLinejoin="round" /> },
  flower: {
    label: 'Flower', vb: [70, 70], w: 60, art: <>
      <g fill="#f6c4cd" stroke="#cc4a6e" strokeWidth="1.6"><circle cx="35" cy="15" r="13" /><circle cx="55" cy="35" r="13" /><circle cx="35" cy="55" r="13" /><circle cx="15" cy="35" r="13" /></g>
      <circle cx="35" cy="35" r="9" fill="#f4dd8d" stroke="#c99512" strokeWidth="1.6" />
    </>,
  },
}
export const STICKER_IDS = [...Object.keys(STICKERS), ...Object.keys(ART)]
export const stickerLabel = (id: string) => STICKERS[id]?.label ?? ART[id]?.label ?? id
export const stickerWidth = (id: string) => STICKERS[id]?.w ?? ART[id]?.w ?? 90
export const stickerCat = (id: string) => (ART[id] ? ART[id].cat : 'Italian summer')
export const STICKER_CATS = ['Italian summer', 'Indian', 'Leaves & flowers', 'Sky', 'Beach', 'Art deco', 'Wedding', 'Garden', 'Shapes']
export const StickerArt = ({ id }: { id: string }) => {
  if (ART[id]) return <div className="stk-art" aria-label={ART[id].label} dangerouslySetInnerHTML={{ __html: ART[id].html }} />
  const s = STICKERS[id] ?? STICKERS.lemon
  return <svg viewBox={`0 0 ${s.vb[0]} ${s.vb[1]}`} aria-label={s.label} className="stk-art" overflow="visible">{s.art}</svg>
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
export const stickerComponent = (id: string) => `Sticker${cap(id)}`

/* ---------- the envelope is opened once; typed lines wait for it ---------- */
const introStore = { pending: false, done: false, epoch: 0, mounted: 0, subs: new Set<() => void>() }
const introSub = (f: () => void) => { introStore.subs.add(f); return () => { introStore.subs.delete(f) } }
/** Puts the opening back to its first screen (the preview's "replay" button). */
export function replayIntro() {
  if (!introStore.mounted) return
  introStore.done = false; introStore.pending = true; introStore.epoch++
  introStore.subs.forEach((f) => f())
}
export const useHasIntro = () => useSyncExternalStore(introSub, () => introStore.mounted > 0, () => false)
const introClear = () => !(introStore.pending && !introStore.done)

/** Types its text out the first time it scrolls into view (and after the envelope has been opened). */
function Typed({ text, speed = 45, editing }: { text: string; speed?: number; editing: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const clear = useSyncExternalStore(introSub, introClear, () => true)
  const [seen, setSeen] = useState(false)
  const [n, setN] = useState(editing ? text.length : 0)
  useEffect(() => {
    if (editing) { setN(text.length); return }
    const el = ref.current
    const View = el?.ownerDocument.defaultView as (Window & typeof globalThis) | null | undefined
    if (!el || !View || !('IntersectionObserver' in View)) { setSeen(true); return }
    const io = new View.IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect() } }, { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [editing, text])
  useEffect(() => {
    if (editing) { setN(text.length); return }
    if (!seen || !clear) { setN(0); return }
    if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(text.length); return }
    let i = 0
    const id = setInterval(() => { i++; setN(i); if (i >= text.length) clearInterval(id) }, speed)
    return () => clearInterval(id)
  }, [seen, clear, text, editing, speed])
  return (
    <span ref={ref} className="typed" aria-label={text}>
      <span className="typed-ghost" aria-hidden>{text}</span>
      <span className={`typed-live ${n > 0 && n < text.length ? 'caret' : ''}`} aria-hidden>{text.slice(0, n)}</span>
    </span>
  )
}
export { Typed }

/* ---------- a sheet that slides up (details, story) ---------- */
function Sheet({ doc, host, title, onClose, children, vars }: { doc: Document; host?: HTMLElement | null; title: string; onClose: () => void; children: ReactNode; vars?: CSSProperties }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true))
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    doc.addEventListener('keydown', key)
    return () => { cancelAnimationFrame(id); doc.removeEventListener('keydown', key) }
  }, [doc, onClose])
  return createPortal(
    <div className={`wb-veil ${on ? 'on' : ''} ${host ? 'in-host' : ''}`} onClick={onClose} style={vars}>
      <section className={`wb-sheet ${on ? 'on' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="x" onClick={onClose} aria-label="Close">×</button>
        <h3>{title}</h3>
        {children}
      </section>
    </div>,
    host ?? doc.body,
  )
}

/** What the Details sheet lists, shared by the real sheet and the preview shown while editing an event. */
export function SheetBody({ env, highlight, onRsvp }: { env: NonNullable<ReturnType<typeof useRsvpEnv>>; highlight?: string; onRsvp?: () => void }) {
  const sh = env.sheet
  const events = sh && !sh.showEvents ? [] : env.events
  return (
    <>
      {sh?.intro && sh.intro.split('\n').map((l, i) => <p key={i} className="wb-intro-p">{l}</p>)}
      {events.map((e) => (
        <div key={e.id} className={`wb-row ${highlight === e.id ? 'is-me' : ''}`}><b>{e.name}</b><span>{[e.date ? fmtLong(e.date) : '', e.time, e.venue].filter(Boolean).join(' · ')}{e.description ? <em className="wb-desc">{e.description}</em> : null}{e.location ? <em>Where: {e.location}</em> : null}{e.dress ? <em>Dress: {e.dress}</em> : null}</span></div>
      ))}
      {(sh?.rows ?? []).map((r, i) => <div key={`r${i}`} className="wb-row wb-extra"><b>{r.label}</b><span>{r.text}</span></div>)}
      {sh?.showRsvp && <button type="button" className="wb-rsvp-btn" onClick={onRsvp}>RSVP</button>}
    </>
  )
}

/** Shown on an event page that only lives in the Details sheet, so the person editing it sees where it appears. */
export function SheetPreview({ id }: { id: string }) {
  const env = useRsvpEnv()
  if (!env) return null
  return (
    <div className="sheet-preview">
      <small>Live preview · shown when guests tap “{env.sheet?.title ?? 'Details'}”{env.sheet?.showRsvp ? ', with an RSVP button' : '. There is no RSVP button in it'}</small>
      <h3>{env.sheet?.title ?? 'Details'}</h3>
      <SheetBody env={env} highlight={id} />
    </div>
  )
}


const cap2 = (s: string) => s[0].toUpperCase() + s.slice(1)
const TINTS: Record<string, { fill: string; line: string; ink: string }> = {
  pink: { fill: '#f6c4cd', line: '#e0718f', ink: '#cc4a6e' },
  blue: { fill: '#cfe1ec', line: '#6a92ad', ink: '#3f6f8f' },
  butter: { fill: '#f4dd8d', line: '#c99512', ink: '#8a6a0a' },
  sage: { fill: '#a8c0ab', line: '#6f8a62', ink: '#3f5f35' },
  peach: { fill: '#f9bb9d', line: '#d9805a', ink: '#a6533a' },
}
const TINT_OPTS = [...Object.keys(TINTS).map((v) => ({ label: cap2(v), value: v })), { label: 'Use the template colours', value: 'theme' }]
const hex = (v: unknown, d = '') => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v.trim()) ? v.trim() : d)
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
/** A template's sample monogram ("A ❦ A", "O&J") keeps its ornament but takes the couple's own initials. Letters that are not a pair of single initials are kept as typed. */
const monoOf = (sample: string | undefined, env: { mono: [string, string] } | null, dflt: string) => {
  if (!sample) return env ? `${env.mono[0]}+${env.mono[1]}` : dflt
  const m = env ? /^(\p{L})(\s*[^\p{L}\s]+\s*)(\p{L})$/u.exec(sample) : null
  return m && env ? `${env.mono[0]}${m[2]}${env.mono[1]}` : sample
}
const longLine = (iso?: string, end?: string) => (iso ? (end && end !== iso ? `${fmtLong(iso)} – ${fmtLong(end)}` : fmtLong(iso)) : '')
const THEME_CARD = { card: 'var(--card, var(--bg2, #fff))', line: 'var(--card-line, var(--accent, #c0392b))', line2: 'var(--card-line2, var(--card-line, var(--accent, #c0392b)))', ink: 'var(--card-ink, var(--ink, #222))' }

/** The colours of a card or tile: a named tint, the template's own colours, or colours typed in. */
function palette(p: any, fallback: string) {
  const base = p.tint === 'theme' ? THEME_CARD : (() => { const c = TINTS[p.tint] ?? TINTS[fallback]; return { card: c.fill, line: c.line, line2: c.line, ink: c.ink } })()
  return { card: hex(p.cardColor, base.card), line: hex(p.lineColor, base.line), line2: hex(p.lineColor, base.line2), ink: hex(p.inkColor, base.ink) }
}
/** Sheets and intros are drawn on the page body, outside the template's styles, so they carry the template colours with them. */
function themeVars(el: Element | null): CSSProperties {
  if (!el || typeof getComputedStyle === 'undefined') return {}
  const cs = getComputedStyle(el)
  const g = (n: string) => cs.getPropertyValue(n).trim()
  const o: Record<string, string> = {}
  const put = (k: string, v: string) => { if (v) o[k] = v }
  put('--sbg', g('--bg')); put('--sink', g('--ink')); put('--sacc', g('--accent')); put('--sfont', g('--serif')); put('--sscript', g('--script')); put('--sline', g('--line'))
  return o as CSSProperties
}
/**
 * live = true on a real site view, and also in a preview window inside the editor (the Build live preview, the template preview), where `host`
 * is that window so the opening animation, sheets and falling petals stay inside it. False while editing on the canvas.
 */
const useIso = typeof window !== 'undefined' ? useLayoutEffect : useEffect // runs before paint, so the cover never flashes before the opening shows
function useLive(mark: React.RefObject<HTMLElement>, editing: boolean) {
  const [st, setSt] = useState<{ live: boolean | null; host: HTMLElement | null }>({ live: null, host: null })
  useIso(() => {
    const d = mark.current?.ownerDocument
    const chrome = !!d?.querySelector('.puck-left, .modal-body')
    const host = chrome ? (mark.current?.closest('.live, .modal') as HTMLElement | null) : null
    const live = !editing && !!d && (!chrome || !!host)
    setSt((o) => (o.live === live && o.host === host ? o : { live, host }))
  }, [editing, mark])
  return st
}

/* ---------- the blocks ---------- */
export const makeScrapbook = (El: ElC, elFields: Record<string, any>, elDefaults: Record<string, any>, imageField: any) => {
  const t = (label: string) => ({ type: 'text' as const, label })
  const ta = (label: string) => ({ type: 'textarea' as const, label })
  const sel = (label: string, options: [string, string][]) => ({ type: 'select' as const, label, options: options.map(([l, v]) => ({ label: l, value: v })) })
  const radio = (label: string, options: [string, string][]) => ({ type: 'radio' as const, label, options: options.map(([l, v]) => ({ label: l, value: v })) })
  const yesNo = (label: string) => radio(label, [['Yes', 'yes'], ['No', 'no']])
  const colours = { cardColor: t('Fill colour (#hex, optional)'), lineColor: t('Line colour (#hex, optional)'), inkColor: t('Text colour (#hex, optional)') }

  const Sticker = (id: string) => ({
    label: stickerLabel(id),
    fields: { sticker: { type: 'select' as const, label: 'Sticker', options: STICKER_IDS.map((v) => ({ label: stickerLabel(v), value: v })) }, ...elFields },
    defaultProps: { sticker: id, ...elDefaults, free: 'no', fw: 0, width: 'full', align: 'center' },
    render: (p: any) => (
      <El p={p} type="sticker">
        <div className="blk-sticker" style={{ width: p.free === 'yes' ? '100%' : `${stickerWidth(p.sticker)}px`, maxWidth: '100%', margin: p.align === 'center' ? '0 auto' : p.align === 'right' ? '0 0 0 auto' : undefined }}><StickerArt id={p.sticker} /></div>
      </El>
    ),
  })

  const Polaroid = {
    label: 'Polaroid photo',
    fields: {
      src: imageField, art: { type: 'select' as const, label: 'Sample picture (used until you add yours)', options: [{ label: 'Sunset', value: 'sunset' }, { label: 'Beach', value: 'beach' }, { label: 'Village', value: 'village' }] },
      caption: t('Handwritten caption'), ...elFields,
    },
    defaultProps: { src: '', art: 'sunset', caption: 'Our happy place', ...elDefaults, rot: -4, width: 'half', align: 'center' },
    render: (p: any) => (
      <El p={p} type="polaroid">
        <figure className="blk-pol">
          <div className="ph">{p.src ? <img src={p.src} alt={p.caption ?? ''} draggable={false} /> : <svg viewBox="0 0 200 140" aria-label="Sample picture"><Sym id={p.art in SYM ? p.art : 'sunset'} w={200} /></svg>}</div>
          {p.caption && <figcaption>{p.caption}</figcaption>}
        </figure>
      </El>
    ),
  }

  const InviteCard = {
    label: 'Invitation card (typed)',
    fields: {
      shape: sel('Card shape', Object.entries(CARD_SHAPES).map(([v, o]) => [o.label, v] as [string, string])),
      line1: t('Top line'), names: t('Names (empty = the names on the cover)'), line3: t('Bottom line (empty = the cover dates and place)'),
      tint: { type: 'select' as const, label: 'Colour', options: TINT_OPTS }, ...colours,
      font: radio('Names in', [['Handwriting', 'hand'], ['Template heading font', 'theme']]),
      typed: yesNo('Type it out when it appears'), ...elFields,
    },
    defaultProps: { shape: 'wavy', line1: 'Join us for the wedding of', names: '', line3: '', tint: 'pink', cardColor: '', lineColor: '', inkColor: '', font: 'hand', typed: 'yes', ...elDefaults, width: 'wide', align: 'center' },
    render: (p: any) => <InviteCardView p={p} El={El} />,
  }

  const TapSticker = {
    label: 'Tap sticker (opens details, RSVP or story)',
    fields: {
      shape: sel('Shape', Object.entries(TILE_SHAPES).map(([v, o]) => [o.label, v] as [string, string])),
      tint: { type: 'select' as const, label: 'Colour', options: TINT_OPTS }, cardColor: t('Fill colour (#hex, optional)'), inkColor: t('Label colour (#hex, optional)'),
      title: t('Big word'), small: t('Small word under it'),
      action: radio('When tapped', [['Show event details', 'details'], ['Open the RSVP form', 'rsvp'], ['Show a story', 'story'], ['Open a link', 'link']]),
      sheetTitle: t('Sheet heading'), intro: ta('Text above the events (details) or the story text'),
      rows: { type: 'array' as const, label: 'Extra rows (travel, dress code…)', arrayFields: { label: t('Label'), text: t('Text') }, defaultItemProps: { label: 'Travel', text: '' }, getItemSummary: (it: any) => it?.label || 'Row' },
      showEvents: yesNo('List every event page in the details'), showRsvp: yesNo('Show an RSVP button at the bottom of the details'),
      href: t('Link address (for "Open a link")'), ...elFields,
    },
    defaultProps: {
      shape: 'blob', tint: 'sage', cardColor: '', inkColor: '', title: 'Details', small: 'Tap here', action: 'details', sheetTitle: 'Details', intro: 'Villa dei Limoni, Amalfi coast, Italy',
      rows: [{ label: 'Dress', text: 'Garden formal. Flat shoes for the stone steps.' }, { label: 'Travel', text: 'Fly into Naples (NAP). Shuttles run the day before and the day after.' }], showEvents: 'yes', showRsvp: 'no', href: '',
      ...elDefaults, width: 'half', align: 'center', rot: -5,
    },
    render: (p: any) => <TapStickerView p={p} El={El} />,
  }

  const EnvelopeIntro = {
    label: 'Opening animation (guests tap it first)',
    fields: {
      kind: sel('Style', Object.entries(INTRO_KINDS).map(([v, l]) => [l, v] as [string, string])),
      from: t('Small line above'), names: t('Names (empty = the names on the cover)'), mono: t('Letters on the envelope or medal (empty = initials)'), hint: t('Hint under it'),
      tint: { type: 'select' as const, label: 'Envelope colour (envelope style)', options: TINT_OPTS.filter((o) => o.value !== 'theme') },
      colA: t('Colour 1 (#hex)'), colB: t('Colour 2 (#hex)'), colC: t('Colour 3 (#hex)'), bg: t('Background (#hex)'), line: t('Line / gold (#hex)'), ink: t('Text colour (#hex)'),
      drawArt: radio('Drawing (drawing style)', [['Kolam', 'kolam'], ['Henna', 'henna']]), doorStyle: radio('Doors (door style)', [['Palace', 'palace'], ['Art deco', 'deco']]),
      ...elFields,
    },
    defaultProps: { kind: 'envelope', from: 'Special delivery from', names: '', mono: '', hint: 'Tap the envelope to open', tint: 'blue', colA: '', colB: '', colC: '', bg: '', line: '', ink: '', drawArt: 'kolam', doorStyle: 'palace', ...elDefaults },
    render: (p: any) => <EnvelopeView p={p} El={El} />,
  }

  const EnvelopeButton = {
    label: 'Envelope (tap to open)',
    fields: {
      tint: { type: 'select' as const, label: 'Envelope colour', options: TINT_OPTS.filter((o) => o.value !== 'theme') },
      mono: t('Letters on the envelope (empty = initials)'), ...elFields,
    },
    defaultProps: { tint: 'blue', mono: '', ...elDefaults },
    render: (p: any) => <EnvelopeButtonView p={p} El={El} />,
  }

  const ReplayButton = {
    label: 'Replay opening button',
    fields: { label: t('Button text'), ...elFields },
    defaultProps: { label: 'Replay opening', ...elDefaults },
    render: (p: any) => <ReplayButtonView p={p} El={El} />,
  }

  const Particles = {
    label: 'Falling petals, leaves or stars',
    fields: {
      kind: sel('What falls', [['Petals', 'petals'], ['Leaves', 'leaves'], ['Confetti', 'confetti'], ['Stars', 'stars'], ['Bubbles', 'bubbles']]),
      colors: t('Colours (#hex, comma between)'), count: { type: 'number' as const, label: 'How many (4 to 40)', min: 4, max: 40 }, ...elFields,
    },
    defaultProps: { kind: 'petals', colors: '#f28c1b,#f9b233,#e2384a', count: 16, ...elDefaults },
    render: (p: any) => <ParticlesView p={p} El={El} />,
  }

  const blocks: Record<string, any> = { Polaroid, InviteCard, TapSticker, EnvelopeIntro, EnvelopeButton, ReplayButton, Particles, Sticker: Sticker('lemon') }
  for (const id of STICKER_IDS) blocks[stickerComponent(id)] = Sticker(id)
  return blocks
}
export const SCRAP_NAMES = ['InviteCard', 'TapSticker', 'Polaroid', 'EnvelopeIntro', 'EnvelopeButton', 'ReplayButton', 'Particles']
export const SCRAP_LABEL: Record<string, string> = { InviteCard: 'Invitation card', TapSticker: 'Tap sticker', Polaroid: 'Polaroid photo', EnvelopeIntro: 'Opening animation', EnvelopeButton: 'Envelope', ReplayButton: 'Replay opening button', Particles: 'Falling petals' }
export const SCRAP_TYPE: Record<string, string> = { InviteCard: 'invitecard', TapSticker: 'tapsticker', Polaroid: 'polaroid', EnvelopeIntro: 'intro', EnvelopeButton: 'envelope', ReplayButton: 'replay', Particles: 'particles', Sticker: 'sticker' }

/* ---------- views ---------- */
function InviteCardView({ p, El }: { p: any; El: ElC }) {
  const env = useRsvpEnv()
  const editing = !!p.puck?.isEditing
  const c = palette(p, 'pink')
  const names = (p.names || env?.title || 'Elena & Luca').replace(/\s*&\s*/g, ' + ')
  const line3 = p.line3 || [longLine(env?.start, env?.end), env?.venue].filter(Boolean).join(' · ') || '12 September 2027 · The Amalfi coast, Italy'
  const T = ({ s, speed }: { s: string; speed: number }) => (p.typed === 'no' ? <>{s}</> : <Typed text={s} speed={speed} editing={editing} />)
  const shape = CARD_SHAPES[p.shape] ? p.shape : 'wavy'
  const inset = CARD_SHAPES[shape].inset
  return (
    <El p={p} type="invitecard">
      <div className="blk-invite" style={{ color: c.ink }}>
        <svg viewBox="0 0 200 250" aria-hidden="true" dangerouslySetInnerHTML={{ __html: cardSvg(shape, c) }} />
        <div className="txt" style={inset ? { inset } : undefined}><div className="t1"><T s={p.line1 ?? ''} speed={40} /></div><div className={`nm ${p.font === 'theme' ? 'themefont' : 'hand'}`}><T s={names} speed={110} /></div><div className="t3"><T s={line3} speed={40} /></div></div>
      </div>
    </El>
  )
}

function TapStickerView({ p: raw, El }: { p: any; El: ElC }) {
  const env = useRsvpEnv()
  const p = useBound(raw)
  const editing = !!p.puck?.isEditing
  const mark = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const [vars, setVars] = useState<CSSProperties>({})
  const [rsvp, setRsvp] = useState(false)
  const [host, setHost] = useState<HTMLElement | null>(null)
  const theme = p.tint === 'theme'
  const c = TINTS[p.tint] ?? TINTS.sage
  const fill = hex(p.cardColor, theme ? 'var(--tile, var(--accent, #a8c0ab))' : c.fill)
  const labelInk = hex(p.inkColor, theme ? 'var(--tile-ink, #fff)' : p.tint === 'sage' && p.shape !== 'envelope' ? '#fff' : c.ink)
  const tile = tileSvg(p.shape, fill)
  const go = () => {
    if (editing) return
    if (p.action === 'link') { const u = String(p.href ?? '').trim(); if (/^(https?:|mailto:|tel:|#|\/)/i.test(u)) window.open(u, u.startsWith('#') ? '_self' : '_blank', 'noopener'); return }
    setVars(themeVars((mark.current?.closest('.sec') as HTMLElement | null) ?? mark.current?.parentElement ?? null))
    // inside a template preview window the sheet opens in that window, not over the whole editor
    setHost((mark.current?.closest('.live, .modal') as HTMLElement | null) ?? null)
    setOpen(true)
  }
  const doc = mark.current?.ownerDocument ?? (typeof document !== 'undefined' ? document : null)
  const events = p.showEvents === 'no' ? [] : (env?.events ?? [])
  return (
    <El p={p} type="tapsticker">
      <span ref={mark} hidden />
      <button type="button" className={`blk-tap shape-${p.shape}`} onClick={go} aria-label={p.title}>
        <svg viewBox={`0 0 ${tile.vb[0]} ${tile.vb[1]}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: tile.html }} />
        <span className="lbl" style={{ color: labelInk }}><b>{p.title}</b><small>{p.small}</small></span>
      </button>
      {((open && p.action === 'rsvp') || rsvp) && env && <RsvpForm onClose={() => { setOpen(false); setRsvp(false) }} />}
      {open && doc && (p.action === 'details' || p.action === 'story') && (
        <Sheet doc={doc} host={host} title={p.sheetTitle || p.title} onClose={() => setOpen(false)} vars={vars}>
          {p.action === 'details' && env
            ? <SheetBody env={{ ...env, sheet: { title: p.title, intro: p.intro ?? '', rows: (p.rows ?? []).filter((r: any) => r.label || r.text), showEvents: p.showEvents !== 'no', showRsvp: p.showRsvp === 'yes' } }} onRsvp={() => { setOpen(false); setRsvp(true) }} />
            : (p.intro ?? '').split('\n').map((l: string, i: number) => <p key={i} className="wb-intro-p">{l}</p>)}
        </Sheet>
      )}
    </El>
  )
}

const INTRO_DEFAULTS: Record<string, Partial<Record<'colA' | 'colB' | 'colC' | 'bg' | 'line' | 'ink', string>>> = {
  doors: { colA: '#7a1f2b', colB: '#5a1420', colC: '#d4a64a', bg: '#2b0f14', line: '#d4a64a', ink: '#f3d48a' },
  draw: { colA: '#b5432a', colB: '#c8962e', colC: '#b5432a', bg: '#fbf1dc', line: '#c8962e', ink: '#7a2e12' },
  curtain: { colA: '#111111', colB: '#111111', colC: '#d4af37', bg: '#111111', line: '#d4af37', ink: '#f3e7c0' },
  sky: { colA: '#1a2250', colB: '#10163a', colC: '#f6e7b0', bg: '#10163a', line: '#f6e7b0', ink: '#e9e3ff' },
  wave: { colA: '#9adfe0', colB: '#2fa9b8', colC: '#e2556b', bg: '#fff7ec', line: '#2fa9b8', ink: '#0e6f7c' },
  sun: { colA: '#c46a3f', colB: '#e6b35a', colC: '#a8512e', bg: '#f4e4cf', line: '#8a3f22', ink: '#7a3a1d' },
}
function EnvelopeView({ p, El }: { p: any; El: ElC }) {
  const env = useRsvpEnv()
  const editing = !!p.puck?.isEditing
  const [, force] = useState(0)
  const [phase, setPhase] = useState<'closed' | 'open' | 'gone'>(introStore.done ? 'gone' : 'closed')
  const mark = useRef<HTMLSpanElement>(null)
  const { live, host } = useLive(mark, editing)
  const [demo, setDemo] = useState(false)
  const on = !!live || demo
  const kind = INTRO_KINDS[p.kind] ? p.kind : 'envelope'
  const c = TINTS[p.tint] ?? TINTS.blue
  const rawNames = (p.names || env?.title || 'Elena & Luca')
  const names = rawNames.replace(/\s*&\s*/g, ' + ')
  const mono = monoOf(p.mono, env, 'E+L')
  useEffect(() => { if (live && !introStore.done) { introStore.pending = true; introStore.subs.forEach((f) => f()) } }, [live])
  useEffect(() => {
    if (!live) return
    introStore.mounted++; if (introStore.mounted === 1) introStore.subs.forEach((f) => f())
    let ep = introStore.epoch
    const f = () => { if (introStore.epoch !== ep) { ep = introStore.epoch; setPhase('closed') } }
    introStore.subs.add(f)
    return () => { introStore.subs.delete(f); setTimeout(() => { introStore.mounted--; if (!introStore.mounted) introStore.subs.forEach((g) => g()) }, 600) }
  }, [live])
  useEffect(() => { if (!live || host) return; const d = mark.current?.ownerDocument; if (d && phase !== 'gone') { d.body.style.overflow = 'hidden'; return () => { d.body.style.overflow = '' } } }, [live, host, phase])
  const open = () => {
    if (phase !== 'closed') return
    setPhase('open')
    setTimeout(() => { if (!live) { setDemo(false); setPhase('closed'); return } introStore.done = true; introStore.subs.forEach((f) => f()); setPhase('gone'); force((n) => n + 1) }, kind === 'envelope' ? 1500 : 2200)
  }
  const doc = mark.current?.ownerDocument ?? (typeof document !== 'undefined' ? document : null)
  const dflt = INTRO_DEFAULTS[kind] ?? {}
  const col = (k: 'colA' | 'colB' | 'colC' | 'bg' | 'line' | 'ink') => hex(p[k], dflt[k] ?? '#888888')
  const o = { kind, kick: esc(p.from), names: esc(names), mono: esc(mono), hint: esc(p.hint), colA: col('colA'), colB: col('colB'), colC: col('colC'), bg: col('bg'), line: col('line'), ink: col('ink'), drawArt: p.drawArt === 'henna' ? 'henna' : 'kolam', doorStyle: p.doorStyle === 'deco' ? 'deco' : 'palace', deco: 'none' }
  const overlay = (
    <>
      {on && doc && phase !== 'gone' && kind !== 'envelope' && createPortal(
        <div className={`wb-intro kx k-${kind} ${phase === 'open' ? 'is-open' : ''} ${host ? 'in-host' : ''}`} onClick={open} role="button" tabIndex={0} aria-label="Open the invitation" onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') open() }}
          style={{ ['--ibg' as any]: o.bg, ['--iink' as any]: o.ink, ['--iline' as any]: o.line, ['--ia' as any]: o.colA, ['--ib' as any]: o.colB, ['--ic' as any]: o.colC, ['--ifont' as any]: 'var(--sscript, var(--sfont, Caveat, cursive))', ...themeVars(mark.current?.parentElement ?? null) }}
          dangerouslySetInnerHTML={{ __html: `<div class="kin">${introHTML(o)}</div>` }} />,
        host ?? doc.body,
      )}
      {on && doc && phase !== 'gone' && kind === 'envelope' && createPortal(
        <div className={`wb-intro ${phase === 'open' ? 'is-open' : ''} ${host ? 'in-host' : ''}`}>
          <div className="in">
            <div className="ty">{p.from}</div>
            <h1 className="hand">{names}</h1>
            <button type="button" className={`cenv ${phase === 'open' ? 'open' : ''}`} onClick={open} aria-label="Open the envelope" style={{ ['--env' as any]: c.line, ['--flap' as any]: c.fill }}>
              <span className="body" />
              <svg className="flap" viewBox="0 0 300 124" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H300V6C280 40 250 90 150 122 50 90 20 40 0 6Z" fill="var(--flap)" /></svg>
              <span className="mono hand">{mono}</span>
              <svg className="deco" style={{ left: '-14%', bottom: '-16%', width: '42%' }} viewBox="0 0 120 100" aria-hidden="true"><Sym id="leaf" x={40} y={8} w={44} r={-30} /><Sym id="leaf" x={2} y={34} w={40} r={20} /><Sym id="lemon" x={20} y={30} w={62} r={-18} /><Sym id="lemon" x={46} y={52} w={58} r={12} /></svg>
              <svg className="deco" style={{ right: '-10%', top: '-18%', width: '26%' }} viewBox="0 0 70 90" aria-hidden="true"><Sym id="berry" x={16} y={0} w={44} r={14} /><Sym id="berry" x={0} y={34} w={44} r={-10} /></svg>
            </button>
            <div className="ty hint">{p.hint}</div>
          </div>
        </div>,
        host ?? doc.body,
      )}
    </>
  )
  if (editing || live === false) {
    return (
      <El p={p} type="intro">
        <span ref={mark} hidden />
        <div className="blk-intro-ph"><span>✉</span><div><b>Opening animation: {INTRO_KINDS[kind]}</b><small>Guests tap it first.</small><button type="button" className="ph-play" onClick={() => { setPhase('closed'); setDemo(true) }}>▶ Play the opening</button></div></div>
        {overlay}
      </El>
    )
  }
  return (
    <>
      <span ref={mark} hidden />
      {overlay}
    </>
  )
}

/* ---------- the opening page: a page of its own that guests see first (a letter, an envelope...) and tap to open ---------- */
/** A button guests can tap to see the opening page again (the page goes back to the top first). */
function ReplayButtonView({ p, El }: { p: any; El: ElC }) {
  const editing = !!p.puck?.isEditing
  const mark = useRef<HTMLSpanElement>(null)
  return (
    <El p={p} type="replay">
      <span ref={mark} hidden />
      <button type="button" className="blk-replay" onClick={() => { if (editing) return; (mark.current?.ownerDocument.defaultView ?? window).scrollTo({ top: 0 }); replayIntro() }}>{p.label || 'Replay opening'}</button>
    </El>
  )
}
/** The closed envelope that opens when the guest taps the opening page (in the editor it plays when you tap it). */
function EnvelopeButtonView({ p, El }: { p: any; El: ElC }) {
  const env = useRsvpEnv()
  const [demo, setDemo] = useState(false)
  const c = TINTS[p.tint] ?? TINTS.blue
  const mono = p.mono || (env ? `${env.mono[0]}+${env.mono[1]}` : 'E+L')
  const editing = !!p.puck?.isEditing
  return (
    <El p={p} type="envelope">
      <div className="wb-op">
        <button type="button" className={`cenv ${demo ? 'open' : ''}`} aria-label="Envelope" style={{ ['--env' as any]: c.line, ['--flap' as any]: c.fill }}
          onClick={(e) => { if (editing) { e.preventDefault(); setDemo(true); setTimeout(() => setDemo(false), 1800) } }}>
          <span className="body" />
          <svg className="flap" viewBox="0 0 300 124" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H300V6C280 40 250 90 150 122 50 90 20 40 0 6Z" fill="var(--flap)" /></svg>
          <span className="mono hand">{mono}</span>
          <svg className="deco" style={{ left: '-14%', bottom: '-16%', width: '42%' }} viewBox="0 0 120 100" aria-hidden="true"><Sym id="leaf" x={40} y={8} w={44} r={-30} /><Sym id="leaf" x={2} y={34} w={40} r={20} /><Sym id="lemon" x={20} y={30} w={62} r={-18} /><Sym id="lemon" x={46} y={52} w={58} r={12} /></svg>
          <svg className="deco" style={{ right: '-10%', top: '-18%', width: '26%' }} viewBox="0 0 70 90" aria-hidden="true"><Sym id="berry" x={16} y={0} w={44} r={14} /><Sym id="berry" x={0} y={34} w={44} r={-10} /></svg>
        </button>
      </div>
    </El>
  )
}

/**
 * The Opening page. In the editor it is an ordinary page you lay out freely. On the real site (and in the preview) it covers the screen until the guest taps it,
 * then it lifts away and the site is shown. Shell draws the page (same as every other page).
 */
export function OpeningView({ p, Content, Shell }: { p: any; Content: ComponentType<any>; Shell: ComponentType<{ p: any; children: ReactNode }> }) {
  const editing = !!p.puck?.isEditing
  const env = useRsvpEnv()
  const kind: string | null = p.sceneKind && p.sceneKind !== 'envelope' && INTRO_KINDS[p.sceneKind] ? p.sceneKind : null
  const [, force] = useState(0)
  const [phase, setPhase] = useState<'closed' | 'open' | 'gone'>(introStore.done ? 'gone' : 'closed')
  const [demo, setDemo] = useState(false)
  const mark = useRef<HTMLSpanElement>(null)
  const { live, host } = useLive(mark, editing)
  useEffect(() => { if (live && !introStore.done) { introStore.pending = true; introStore.subs.forEach((f) => f()) } }, [live])
  useEffect(() => {
    if (!live) return
    introStore.mounted++; if (introStore.mounted === 1) introStore.subs.forEach((f) => f())
    let ep = introStore.epoch
    const f = () => { if (introStore.epoch !== ep) { ep = introStore.epoch; setPhase('closed') } }
    introStore.subs.add(f)
    return () => { introStore.subs.delete(f); setTimeout(() => { introStore.mounted--; if (!introStore.mounted) introStore.subs.forEach((g) => g()) }, 600) }
  }, [live])
  useEffect(() => { if (!live || host) return; const d = mark.current?.ownerDocument; if (d && phase !== 'gone') { d.body.style.overflow = 'hidden'; return () => { d.body.style.overflow = '' } } }, [live, host, phase])
  const open = () => {
    if (phase !== 'closed') return
    setPhase('open')
    setTimeout(() => { introStore.done = true; introStore.subs.forEach((f) => f()); setPhase('gone'); force((n) => n + 1) }, 2200)
  }
  const doc = mark.current?.ownerDocument ?? (typeof document !== 'undefined' ? document : null)
  const dflt = (kind && INTRO_DEFAULTS[kind]) || {}
  const col = (k: 'colA' | 'colB' | 'colC' | 'bg' | 'line' | 'ink') => hex(p[`scene${k[0].toUpperCase()}${k.slice(1)}`], (dflt as any)[k] ?? '#888888')
  const rawNames = (p.sceneNames || env?.title || 'Elena & Luca')
  const o = kind ? { kind, kick: esc(p.sceneFrom), names: esc(rawNames.replace(/\s*&\s*/g, ' + ')), mono: esc(monoOf(p.sceneMono, env, 'E+L')), hint: esc(p.sceneHint), colA: col('colA'), colB: col('colB'), colC: col('colC'), bg: col('bg'), line: col('line'), ink: col('ink'), drawArt: p.sceneArt === 'henna' ? 'henna' : 'kolam', doorStyle: p.sceneDoors === 'deco' ? 'deco' : 'palace', deco: 'none' } : null
  if (editing || live === false) {
    return (
      <>
        <span ref={mark} hidden />
        <div className={`wb-opening-edit ${demo ? 'is-open' : ''}`}>
          <div className="wb-opening-tag"><span>✉</span><b>Opening page</b><small>{kind ? `Guests first see the full-screen “${INTRO_KINDS[kind]}” opening (set it in this page’s settings); the pieces below sit on top of it.` : 'Guests see this first and tap it to open the site.'}</small><button type="button" onClick={() => { setDemo(true); setTimeout(() => setDemo(false), 2200) }}>▶ Play the opening</button></div>
          <Shell p={p}><Content /></Shell>
        </div>
      </>
    )
  }
  return (
    <>
      <span ref={mark} hidden />
      {live && doc && phase !== 'gone' && createPortal(
        <div className={`wb-intro wb-opening ${kind ? `kx k-${kind} wb-scene-on` : ''} ${phase === 'open' ? 'is-open' : ''} ${host ? 'in-host' : ''}`} onClick={open} role="button" tabIndex={0} aria-label="Open the invitation" onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') open() }}
          style={{ ...themeVars(mark.current?.parentElement ?? null), ...(kind ? { ['--ibg' as any]: o?.bg, ['--iink' as any]: o?.ink, ['--iline' as any]: o?.line, ['--ia' as any]: o?.colA, ['--ib' as any]: o?.colB, ['--ic' as any]: o?.colC, ['--ifont' as any]: 'var(--sscript, var(--sfont, Caveat, cursive))' } : {}) }}>
          {kind && o && <div className="kin" dangerouslySetInnerHTML={{ __html: introHTML(o) }} />}
          <div className="wb-opening-over"><Shell p={p}><Content /></Shell></div>
        </div>,
        host ?? doc.body,
      )}
    </>
  )
}

/* ---------- falling petals, leaves, confetti, stars, bubbles (real site only) ---------- */
const PARTICLE_SHAPE: Record<string, (c: string) => string> = {
  petals: (c) => `<svg viewBox="0 0 20 28"><path d="M10 1C18 8 18 20 10 27 2 20 2 8 10 1z" fill="${c}"/></svg>`,
  leaves: (c) => `<svg viewBox="0 0 24 24"><path d="M2 22C2 8 12 2 22 2 22 14 14 22 2 22z" fill="${c}"/><path d="M4 20L16 8" stroke="#fff" stroke-opacity=".4"/></svg>`,
  confetti: (c) => `<svg viewBox="0 0 12 18"><rect width="12" height="18" rx="2" fill="${c}"/></svg>`,
  stars: (c) => `<svg viewBox="0 0 24 24"><path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="${c}"/></svg>`,
  bubbles: (c) => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="${c}" stroke-width="1.6"/><circle cx="8" cy="8" r="2" fill="${c}" opacity=".6"/></svg>`,
}
function ParticlesView({ p, El }: { p: any; El: ElC }) {
  const editing = !!p.puck?.isEditing
  const mark = useRef<HTMLSpanElement>(null)
  const { live, host } = useLive(mark, editing)
  const doc = mark.current?.ownerDocument ?? (typeof document !== 'undefined' ? document : null)
  const kind = PARTICLE_SHAPE[p.kind] ? p.kind : 'petals'
  const cols = String(p.colors ?? '').split(',').map((x) => hex(x)).filter(Boolean)
  const list = cols.length ? cols : ['#f28c1b']
  const n = Math.max(4, Math.min(40, Math.round(Number(p.count) || 16)))
  const bits = Array.from({ length: n }, (_, i) => {
    const r = (k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
    return { left: r(1) * 100, size: 12 + r(2) * 14, dur: 7 + r(3) * 8, delay: -r(4) * 12, sway: 20 + r(5) * 50, c: list[i % list.length] }
  })
  if (editing || live === false || live === null) {
    return <El p={p} type="particles"><span ref={mark} hidden /><div className="blk-intro-ph"><span>✿</span><div><b>Falling {kind}</b><small>They fall over the live site, not in the editor.</small></div></div></El>
  }
  return (
    <>
      <span ref={mark} hidden />
      {doc && createPortal(
        <div className={`wb-fall ${host ? 'in-host' : ''}`} aria-hidden="true">
          {bits.map((b, i) => <i key={i} style={{ left: `${b.left}%`, width: b.size, height: b.size * (kind === 'petals' ? 1.4 : 1), animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`, ['--sw' as any]: `${b.sway}px` }} dangerouslySetInnerHTML={{ __html: PARTICLE_SHAPE[kind](b.c) }} />)}
        </div>,
        host ?? doc.body,
      )}
    </>
  )
}
