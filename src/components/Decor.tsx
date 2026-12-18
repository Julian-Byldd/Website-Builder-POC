import type { CSSProperties, ReactNode } from 'react'
import { themeOf } from '../data'
import { PhotoArt } from './PhotoArt'
/** Line-art / decorative elements. All colours come from the page theme (currentColor / CSS vars). */

export function Sketch({ variant }: { variant: string }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <svg viewBox="0 0 80 80" className="sketch" aria-hidden>
      <g {...p}>
        {variant === 'cactus' && (
          <>
            <path d="M40 70V20a6 6 0 0 1 12 0M40 36H30a6 6 0 0 1-6-6v-8M40 50h10a6 6 0 0 0 6-6v-6M28 70h24" />
            <path d="M40 70V14a6 6 0 0 0-12 0" opacity="0" />
          </>
        )}
        {variant === 'marigold' && (
          <>
            {Array.from({ length: 8 }).map((_, i) => (
              <ellipse key={i} cx="40" cy="24" rx="5" ry="12" transform={`rotate(${i * 45} 40 40)`} />
            ))}
            <circle cx="40" cy="40" r="5" />
          </>
        )}
        {variant === 'paisley' && (
          <>
            <path d="M52 22c-14-8-30 2-30 18 0 14 12 22 22 18 8-3 10-12 4-16-5-3-11 1-9 6" />
            <path d="M56 14c6 4 10 10 10 18M62 12c4 3 7 7 8 12" opacity=".7" />
          </>
        )}
        {variant === 'moon' && (
          <>
            <path d="M50 14a26 26 0 1 0 16 38A22 22 0 0 1 50 14z" />
            <path d="M60 18l1.5 4 4 1.5-4 1.5L60 29l-1.5-4-4-1.5 4-1.5zM68 36l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />
          </>
        )}
        {variant === 'mandap' && (
          <>
            <path d="M16 68V30M64 68V30M16 30c0-12 10-18 24-18s24 6 24 18M12 30h56M12 68h56M24 68V36M56 68V36M40 12V6" />
            <path d="M32 68V46a8 8 0 0 1 16 0v22" />
          </>
        )}
        {variant === 'chandelier' && (
          <>
            <path d="M40 8v14M26 40c0-10 6-18 14-18s14 8 14 18M22 40h36M28 40v10M36 40v14M44 40v14M52 40v10" />
            <circle cx="28" cy="54" r="1.5" /><circle cx="36" cy="58" r="1.5" /><circle cx="44" cy="58" r="1.5" /><circle cx="52" cy="54" r="1.5" />
          </>
        )}
        {variant === 'owl' && (
          <>
            <path d="M24 62V34c0-10 7-18 16-18s16 8 16 18v28c0 4-3 6-6 6H30c-3 0-6-2-6-6z" /><path d="M26 22l-4-8 10 4M54 22l4-8-10 4" /><circle cx="33" cy="34" r="6" /><circle cx="47" cy="34" r="6" /><circle cx="33" cy="34" r="1.5" /><circle cx="47" cy="34" r="1.5" /><path d="M38 42l2 5 2-5zM30 54q4 6 10 6t10-6M32 68v6M48 68v6" />
          </>
        )}
        {variant === 'candle' && (
          <>
            <path d="M32 38h16v32H32zM34 48v6M46 54v6" /><path d="M40 12c7 9 7 15 0 20-7-5-7-11 0-20z" /><path d="M40 32v6" />
          </>
        )}
        {variant === 'castle' && (
          <>
            <path d="M8 70V42h12v-8M14 34l-4-6h16l-4 6M20 42h10V24l5-8 5 8v18h10v-8M52 34l-4-6h16l-4 6M50 42h12v28M8 70h64M34 70V58a6 6 0 0 1 12 0v12" />
          </>
        )}
        {variant === 'stars' && (
          <>
            <path d="M24 14l3.5 9 9 3.5-9 3.5L24 39l-3.5-9-9-3.5 9-3.5zM56 34l3 7.5 7.5 3-7.5 3L56 55l-3-7.5-7.5-3 7.5-3zM30 54l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
          </>
        )}
        {variant === 'wand' && (
          <>
            <path d="M12 68L54 26" /><path d="M52 14l2.5 7 7 2.5-7 2.5L52 33l-2.5-7-7-2.5 7-2.5zM68 42l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5zM22 20l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" />
          </>
        )}
        {variant === 'book' && (
          <>
            <path d="M40 24C32 17 20 17 8 22v42c12-5 24-5 32 2 8-7 20-7 32-2V22c-12-5-24-5-32 2zM40 24v42M16 32c6-2 14-2 18 1M16 42c6-2 14-2 18 1M46 33c4-3 12-3 18-1M46 43c4-3 12-3 18-1" />
          </>
        )}
        {variant === 'key' && (
          <>
            <circle cx="26" cy="30" r="13" /><circle cx="26" cy="30" r="5" /><path d="M35 39l32 32M54 58l7-7M62 66l6-6" />
          </>
        )}
        {variant === 'diya' && (
          <>
            <path d="M10 46h60c0 14-12 22-30 22S10 60 10 46zM40 44c7-9 7-16 0-24-7 8-7 15 0 24zM70 46l6-8" />
          </>
        )}
        {variant === 'lotus' && (
          <>
            <path d="M40 64C26 58 20 44 40 22c20 22 14 36 0 42zM40 64C20 62 10 50 16 40c10 2 20 10 24 24zM40 64c20-2 30-14 24-24-10 2-20 10-24 24zM12 68h56" />
          </>
        )}
        {variant === 'elephant' && (
          <>
            <path d="M16 54V40c0-10 8-16 20-16h16c10 0 14 8 14 18v12M16 40c-6 4-8 14-2 22 2 4 6 4 6 0M28 54v14M44 54v14M60 54v14M30 30c-7 2-9 11-2 15" /><circle cx="26" cy="36" r="1.5" />
          </>
        )}
        {variant === 'rings' && (
          <>
            <circle cx="30" cy="48" r="16" /><circle cx="50" cy="48" r="16" /><path d="M40 16l6 6-6 6-6-6z" />
          </>
        )}
        {variant === 'palm' && (
          <>
            <path d="M40 72c0-16 2-28 8-42M48 30c-9-9-20-7-28 2M48 30c9-9 21-7 26 3M48 30c-2-11 3-19 12-23M48 30c-7-11-5-19 1-26M30 72h22" />
          </>
        )}
        {variant === 'sun' && (
          <>
            <circle cx="40" cy="40" r="13" /><path d="M40 10v8M40 62v8M10 40h8M62 40h8M19 19l6 6M55 55l6 6M61 19l-6 6M25 55l-6 6" />
          </>
        )}
        {variant === 'heart' && (
          <>
            <path d="M40 68S10 50 10 30a15 15 0 0 1 30-4 15 15 0 0 1 30 4c0 20-30 38-30 38z" />
          </>
        )}
        {variant === 'feather' && (
          <>
            <path d="M40 76V38" /><ellipse cx="40" cy="26" rx="14" ry="18" /><ellipse cx="40" cy="26" rx="7" ry="10" /><circle cx="40" cy="26" r="2.5" /><path d="M40 50c-8 2-12 8-12 14M40 54c8 2 12 8 12 14" />
          </>
        )}
        {variant === 'lightning' && (
          <>
            <path d="M46 6L20 44h18l-6 30 28-42H42z" />
          </>
        )}
        {variant === 'clapper' && (
          <>
            <path d="M10 32h60v38H10zM10 32l8-16 12 16M30 32l8-16 12 16M50 32l8-16 12 16" />
          </>
        )}
        {variant === 'balloon' && (
          <>
            <ellipse cx="40" cy="30" rx="17" ry="21" /><path d="M40 51l-4 7h8zM40 58c-7 6 7 10 0 18" />
          </>
        )}
        {variant === 'crown' && (
          <>
            <path d="M10 62L6 24l20 16 14-22 14 22 20-16-4 38zM10 62h60M18 52h44" />
          </>
        )}
      </g>
    </svg>
  )
}

export function Garland({ variant }: { variant: string }) {
  const n = 16
  if (variant === 'papel') {
    const cols = ['#e84a8a', '#f4b63a', '#2fb4a6', '#f4b63a', '#e84a8a']
    return (
      <svg viewBox={`0 0 ${n * 40} 44`} preserveAspectRatio="none" className="garland" aria-hidden>
        <line x1="0" y1="2" x2={n * 40} y2="2" stroke="currentColor" opacity=".5" />
        {Array.from({ length: n }).map((_, i) => (
          <path key={i} d={`M${i * 40 + 2} 2h36l-18 38z`} fill={cols[i % cols.length]} />
        ))}
      </svg>
    )
  }
  return (
    <svg viewBox={`0 0 ${n * 30} 36`} preserveAspectRatio="xMinYMid slice" className="garland" aria-hidden>
      {Array.from({ length: n }).map((_, i) => (
        <g key={i} transform={`translate(${i * 30 + 15} 18)`}>
          <circle r="13" fill="#f08a1c" />
          <circle r="7" fill="#c8540f" />
          <circle r="3" fill="#f7c04a" />
        </g>
      ))}
    </svg>
  )
}

export function MapArt({ label }: { label: string }) {
  return (
    <div className="map-art">
      <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <rect width="320" height="160" fill="var(--bg2)" />
        <g stroke="var(--line)" strokeWidth="1.5" fill="none">
          <path d="M0 110C60 90 100 130 170 100S280 70 320 90" />
          <path d="M70 0c10 50 40 70 30 160M210 0c-10 40 20 80 50 160" />
          <path d="M0 40h320M0 130h320" opacity=".5" />
        </g>
        <path d="M160 36a16 16 0 0 1 16 16c0 12-16 30-16 30S144 64 144 52a16 16 0 0 1 16-16z" fill="#d6483c" />
        <circle cx="160" cy="52" r="5" fill="#fff" />
      </svg>
      <span className="map-label">{label}</span>
    </div>
  )
}

/** A piece of page decoration the editor can select and move: its id, its default CSS class (default spot) and its drawing. */
export interface DecoItem { id: string; cls: string; node: ReactNode }
/** Per-page overrides, saved on the page: x/w in % of the page width, y/h in px, rotation in degrees, layer, opacity %, hide. */
export interface DecoOverride { group?: string; x?: number; y?: number; w?: number; h?: number; rot?: number; z?: number; opacity?: number; hide?: boolean }
export type DecoMap = Record<string, DecoOverride>

export function decoItems(themeId: string): DecoItem[] {
  const art = themeOf(themeId).art
  const list: DecoItem[] = (art?.decor ?? []).map((x, i) => ({
    id: `art-${i}`,
    cls: `t-art t-art-${x.position}`,
    node: x.kind === 'garland' ? <Garland variant={x.variant} /> : <Sketch variant={x.variant} />,
  }))
  const f = functionDeco(themeId)
  if (f) list.push({ id: 'fn', cls: f.cls, node: f.node })
  return list
}

export function decoStyle(o?: DecoOverride): CSSProperties | undefined {
  if (!o) return undefined
  const st: CSSProperties = {}
  if (o.x !== undefined && o.y !== undefined) Object.assign(st, { left: `${o.x}%`, top: `${o.y}px`, right: 'auto', bottom: 'auto' })
  if (o.w) st.width = `${o.w}%`
  if (o.h) st.height = `${o.h}px`
  if (o.rot) st.transform = `rotate(${o.rot}deg)`
  if (o.z !== undefined) st.zIndex = o.z
  if (o.opacity !== undefined) st.opacity = o.opacity / 100
  return st
}

/** Artwork owned by the template: a faint background picture (only while the page background is "Theme") and decorations. `deco` holds this page's edits; `editing` makes each decoration selectable. */
export function ThemeDeco({ themeId, bgMode, deco, editing }: { themeId: string; bgMode?: string; deco?: DecoMap; editing?: boolean }) {
  const art = themeOf(themeId).art
  return (
    <>
      {art?.background && (!bgMode || bgMode === 'theme') && (
        <div className="t-art-bg" style={{ opacity: art.background.opacity ?? 0.14 }} aria-hidden><PhotoArt src={art.background.image} /></div>
      )}
      {decoItems(themeId).map((d) => {
        const o = deco?.[d.id]
        if (o?.hide) return null
        const moved = !!o && (o.w || o.h || (o.x !== undefined && o.y !== undefined))
        return (
          <div key={d.id} className={`deco-item ${d.cls} ${moved ? 'is-moved' : ''} ${editing ? 'is-editable' : ''}`} data-deco={d.id} style={decoStyle(o)} aria-hidden>
            {d.node}
          </div>
        )
      })}
    </>
  )
}

function functionDeco(themeId: string): { cls: string; node: ReactNode } | null {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  if (themeId === 'starlit-dance-floor')
    return { cls: "theme-deco td-starlit", node: (
        <>
        <svg viewBox="0 0 200 160" {...p}>
          <path d="M120 14a56 56 0 1 0 50 84A48 48 0 0 1 120 14z" />
          <path d="M150 20l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM182 70l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM96 110l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
          <circle cx="40" cy="30" r="1.8" /><circle cx="70" cy="70" r="1.4" /><circle cx="26" cy="110" r="1.8" /><circle cx="190" cy="130" r="1.6" />
        </svg>
        </>
      ) }
  if (themeId === 'marigold-morning')
    return { cls: "theme-deco td-marigold", node: (
        <>
        <svg viewBox="0 0 200 120" {...p}>
          <path d="M0 6C50 40 150 40 200 6" />
          {[20, 52, 90, 128, 164].map((x, i) => {
            const y = 6 + Math.sin((x / 200) * Math.PI) * 24
            return (
              <g key={x}>
                <circle cx={x} cy={y + 8} r="8" /><circle cx={x} cy={y + 8} r="3" />
                <path d={`M${x} ${y + 16}V${y + 30 + (i % 2) * 14}`} /><circle cx={x} cy={y + 36 + (i % 2) * 14} r="5" />
              </g>
            )
          })}
        </svg>
        </>
      ) }
  if (themeId === 'henna-garden')
    return { cls: "theme-deco td-henna", node: (
        <>
        <svg viewBox="0 0 120 120" {...p}>
          <path d="M100 20c-30-14-70 4-70 44 0 30 24 46 46 40 20-6 24-30 8-40-14-8-30 0-28 14" />
          <path d="M94 36c-18-6-40 4-40 26 0 14 12 22 24 18" opacity=".7" />
          <circle cx="76" cy="64" r="4" />
        </svg>
        </>
      ) }
  if (themeId === 'fiesta-mexicana')
    return { cls: "theme-deco td-fiesta", node: (
        <>
        <svg viewBox="0 0 120 140" {...p}>
          <path d="M60 130V40a10 10 0 0 1 20 0v0M60 74H42a10 10 0 0 1-10-10V48M60 98h18a10 10 0 0 0 10-10V70M20 130h80" />
        </svg>
        </>
      ) }
  return null
}
