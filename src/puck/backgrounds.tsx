import type { CSSProperties } from 'react'
import { PhotoArt } from '../components/PhotoArt'

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Grad { id: string; label: string; a: string; b: string; c?: string; angle: number }
/** Ready-made gradients (colours chosen for Indian wedding palettes). "custom" uses the two colours picked in the panel. */
export const GRADIENTS: Grad[] = [
  { id: 'marigold-sunset', label: 'Marigold sunset', a: '#f6a31b', b: '#d6336c', angle: 160 },
  { id: 'rose-dusk', label: 'Rose dusk', a: '#f4b6c2', b: '#7b3f61', angle: 165 },
  { id: 'emerald-night', label: 'Emerald night', a: '#0f5b4a', b: '#06211c', angle: 170 },
  { id: 'royal-indigo', label: 'Royal indigo', a: '#2b3a8f', b: '#10143d', angle: 160 },
  { id: 'peach-blush', label: 'Peach blush', a: '#ffe3d1', b: '#f7b2a7', angle: 150 },
  { id: 'saffron-glow', label: 'Saffron glow', a: '#ffcf5a', b: '#f0722b', angle: 135 },
  { id: 'lagoon', label: 'Lagoon', a: '#2ec4b6', b: '#16627a', angle: 160 },
  { id: 'plum-wine', label: 'Plum wine', a: '#7a2a58', b: '#2b0f27', angle: 165 },
  { id: 'ivory-gold', label: 'Ivory and gold', a: '#fbf4e2', b: '#e3c675', angle: 150 },
  { id: 'midnight', label: 'Midnight', a: '#232a4d', b: '#07080f', angle: 180 },
  { id: 'sage-mist', label: 'Sage mist', a: '#e4ecdc', b: '#9db89a', angle: 160 },
  { id: 'coral-reef', label: 'Coral reef', a: '#ff8a7a', b: '#ffcf9e', angle: 140 },
  { id: 'lavender-haze', label: 'Lavender haze', a: '#e7dcff', b: '#a99be0', angle: 155 },
  { id: 'twilight', label: 'Twilight', a: '#ff9a8b', b: '#4a3b8f', c: '#1b1840', angle: 170 },
  { id: 'custom', label: 'Custom (two colours below)', a: '#1d3b57', b: '#0b1a28', angle: 160 },
]
export const gradOf = (p: any): Grad => {
  const g = GRADIENTS.find((x) => x.id === p.bgGradient) ?? GRADIENTS[0]
  return g.id === 'custom' ? { ...g, a: p.bgColour || g.a, b: p.bgColour2 || g.b, angle: Number(p.bgAngle ?? g.angle) } : { ...g, angle: p.bgAngle !== undefined && p.bgAngle !== '' ? Number(p.bgAngle) : g.angle }
}
export const gradCss = (g: Grad) => `linear-gradient(${g.angle}deg, ${g.a}, ${g.c ? `${g.c} 50%, ` : ''}${g.b})`

const svg = (body: string, w: number, h: number) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`
export interface Pat { id: string; label: string; css: (c: string, k: number) => CSSProperties }
/** Repeating patterns drawn in one ink colour over a base colour. k = scale. */
export const PATTERNS: Pat[] = [
  { id: 'dots', label: 'Dots', css: (c, k) => ({ backgroundImage: `radial-gradient(${c} 1.6px, transparent 2px)`, backgroundSize: `${18 * k}px ${18 * k}px` }) },
  { id: 'polka', label: 'Big polka', css: (c, k) => ({ backgroundImage: `radial-gradient(${c} 6px, transparent 7px), radial-gradient(${c} 6px, transparent 7px)`, backgroundPosition: '0 0, 30px 30px', backgroundSize: `${60 * k}px ${60 * k}px` }) },
  { id: 'stripes', label: 'Stripes', css: (c, k) => ({ backgroundImage: `repeating-linear-gradient(90deg, ${c} 0 2px, transparent 2px ${22 * k}px)` }) },
  { id: 'diagonal', label: 'Diagonal lines', css: (c, k) => ({ backgroundImage: `repeating-linear-gradient(45deg, ${c} 0 1.5px, transparent 1.5px ${14 * k}px)` }) },
  { id: 'grid', label: 'Grid', css: (c, k) => ({ backgroundImage: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, backgroundSize: `${28 * k}px ${28 * k}px` }) },
  { id: 'checks', label: 'Checks', css: (c, k) => ({ backgroundImage: `conic-gradient(${c} 25%, transparent 0 50%, ${c} 0 75%, transparent 0)`, backgroundSize: `${40 * k}px ${40 * k}px` }) },
  { id: 'zigzag', label: 'Zig-zag', css: (c, k) => ({ backgroundImage: `linear-gradient(135deg, ${c} 25%, transparent 25%), linear-gradient(225deg, ${c} 25%, transparent 25%)`, backgroundSize: `${24 * k}px ${24 * k}px` }) },
  { id: 'waves', label: 'Waves', css: (c, k) => ({ backgroundImage: svg(`<path d='M0 12 Q10 0 20 12 T40 12' fill='none' stroke='${c}' stroke-width='1.5'/>`, 40, 24), backgroundSize: `${40 * k}px ${24 * k}px` }) },
  { id: 'scales', label: 'Scales', css: (c, k) => ({ backgroundImage: svg(`<circle cx='20' cy='20' r='18' fill='none' stroke='${c}' stroke-width='1.3'/><circle cx='0' cy='0' r='18' fill='none' stroke='${c}' stroke-width='1.3'/><circle cx='40' cy='0' r='18' fill='none' stroke='${c}' stroke-width='1.3'/><circle cx='0' cy='40' r='18' fill='none' stroke='${c}' stroke-width='1.3'/><circle cx='40' cy='40' r='18' fill='none' stroke='${c}' stroke-width='1.3'/>`, 40, 40), backgroundSize: `${40 * k}px ${40 * k}px` }) },
  { id: 'diamonds', label: 'Diamonds', css: (c, k) => ({ backgroundImage: svg(`<path d='M20 2 L38 20 L20 38 L2 20 Z' fill='none' stroke='${c}' stroke-width='1.3'/>`, 40, 40), backgroundSize: `${40 * k}px ${40 * k}px` }) },
  { id: 'lotus', label: 'Lotus', css: (c, k) => ({ backgroundImage: svg(`<g fill='none' stroke='${c}' stroke-width='1.2'><path d='M30 46 C18 40 14 28 30 14 C46 28 42 40 30 46Z'/><path d='M30 46 C14 44 8 34 14 26 C22 28 28 36 30 46Z'/><path d='M30 46 C46 44 52 34 46 26 C38 28 32 36 30 46Z'/></g>`, 60, 60), backgroundSize: `${60 * k}px ${60 * k}px` }) },
  { id: 'paisley', label: 'Paisley', css: (c, k) => ({ backgroundImage: svg(`<path d='M28 8 C46 8 52 26 42 38 C34 48 18 46 16 34 C14 24 24 20 28 28 C30 33 24 36 22 32' fill='none' stroke='${c}' stroke-width='1.4'/>`, 64, 64), backgroundSize: `${64 * k}px ${64 * k}px` }) },
  { id: 'mandala', label: 'Mandala dots', css: (c, k) => ({ backgroundImage: `radial-gradient(circle at 50% 50%, ${c} 2px, transparent 3px), radial-gradient(circle at 50% 50%, transparent 14px, ${c} 15px, transparent 16px)`, backgroundSize: `${48 * k}px ${48 * k}px` }) },
  { id: 'stars', label: 'Stars', css: (c, k) => ({ backgroundImage: svg(`<path d='M20 4 L23 15 L34 15 L25 22 L28 33 L20 26 L12 33 L15 22 L6 15 L17 15 Z' fill='${c}'/>`, 40, 40), backgroundSize: `${40 * k}px ${40 * k}px` }) },
  { id: 'confetti', label: 'Confetti', css: (c, k) => ({ backgroundImage: svg(`<g fill='${c}'><rect x='6' y='8' width='6' height='2' transform='rotate(30 9 9)'/><circle cx='34' cy='14' r='2'/><rect x='20' y='30' width='7' height='2' transform='rotate(-40 23 31)'/><circle cx='8' cy='34' r='1.6'/><rect x='38' y='36' width='5' height='2' transform='rotate(70 40 37)'/></g>`, 56, 56), backgroundSize: `${56 * k}px ${56 * k}px` }) },
]
export const patOf = (id: string) => PATTERNS.find((x) => x.id === id) ?? PATTERNS[0]

/** The colour that decides whether text on this page is light or dark. */
export const bgBase = (p: any): string | null => {
  if (p.bgMode === 'colour' || p.bgMode === 'pattern') return p.bgColour || '#1d3b57'
  if (p.bgMode === 'gradient') return gradOf(p).a
  return null
}
export const isPaintedBg = (m: string) => m === 'colour' || m === 'gradient' || m === 'pattern'

/** The background layer of a page: gradient, pattern, picture (art or upload) or video, with an optional tint on top. */
export function BgLayer({ p, ink }: { p: any; ink: string }) {
  const mode = p.bgMode
  const overlay = Math.max(0, Math.min(90, Number(p.bgOverlay ?? 55)))
  const blur = Math.max(0, Math.min(24, Number(p.bgBlur ?? 0)))
  const tint = <div className="sec-tint" style={{ opacity: overlay / 100 }} />
  if (mode === 'gradient') return <div className="sec-bg" style={{ background: gradCss(gradOf(p)) }} />
  if (mode === 'pattern') {
    const pat = patOf(p.bgPattern)
    const c = p.bgPatternColour || (ink === '#ffffff' || ink.toLowerCase() === '#fff' ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.16)')
    return <div className="sec-bg" style={{ backgroundColor: p.bgColour || '#1d3b57', ...pat.css(c, Number(p.bgScale ?? 1) || 1) }} />
  }
  if (mode === 'image') {
    const src = p.bgUpload || p.bgImage
    return (
      <div className={`sec-bgimg ${p.bgFixed === 'fixed' ? 'fixed' : ''}`} style={blur ? ({ '--blur': `${blur}px` } as CSSProperties) : undefined}>
        {p.bgFixed === 'fixed' && (p.bgUpload || /^https?:/.test(p.bgImage ?? '')) ? <div className="sec-bgfix" style={{ backgroundImage: `url(${src})` }} /> : <PhotoArt src={src} />}
        {tint}
      </div>
    )
  }
  if (mode === 'video') {
    const url = (p.bgVideo ?? '').trim()
    return (
      <div className="sec-bgimg">
        {/^https?:\/\/.+\.(mp4|webm|ogg)(\?.*)?$/i.test(url) ? <video src={url} autoPlay muted loop playsInline /> : null}
        {tint}
      </div>
    )
  }
  return null
}

const color = (label: string, def: string) => ({
  type: 'custom' as const, label,
  render: ({ value, onChange }: any) => <input type="color" value={value || def} onChange={(e) => onChange(e.target.value)} style={{ width: '100%', height: 36, background: 'none', border: 0 }} />,
})
const slider = (label: string, min: number, max: number, step = 1) => ({ type: 'number' as const, label, min, max, step })

/** Panel fields for every background kind. (Each label says when it is used.) */
export const bgFields = (imageField: any, artOptions: { label: string; value: string }[]) => ({
  bgGradient: { type: 'select' as const, label: 'Gradient (when Background is Gradient)', options: GRADIENTS.map((g) => ({ label: g.label, value: g.id })) },
  bgColour2: color('Second colour (Gradient: Custom)', '#0b1a28'),
  bgAngle: slider('Gradient angle (degrees)', 0, 360, 5),
  bgPattern: { type: 'select' as const, label: 'Pattern (when Background is Pattern)', options: PATTERNS.map((x) => ({ label: x.label, value: x.id })) },
  bgPatternColour: color('Pattern colour (empty = automatic)', '#ffffff'),
  bgScale: slider('Pattern size (1 = normal)', 0.5, 4, 0.25),
  bgImage: { type: 'select' as const, label: 'Picture art (when Background is Image)', options: artOptions },
  bgUpload: { ...imageField, label: 'Your own picture (replaces the art)' },
  bgFixed: { type: 'radio' as const, label: 'Picture scrolling', options: [{ label: 'Moves with page', value: 'scroll' }, { label: 'Stays put (parallax)', value: 'fixed' }] },
  bgOverlay: slider('Tint over picture or video (%)', 0, 90, 5),
  bgBlur: slider('Blur picture (px)', 0, 24, 1),
  bgVideo: { type: 'text' as const, label: 'Video file address (.mp4, when Background is Video)' },
})
