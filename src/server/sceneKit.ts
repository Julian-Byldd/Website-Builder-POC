/**
 * Draws the full picture set of a website template (hero, events, travel, stay, garland...) in the Watercolour style.
 * The AI only fills in a KIT: which landmark, which plants, which colours. The composition of every picture is fixed here, so the fort, the wedding canopy
 * and the lamps look the same in every picture, nothing important is hidden, and no two sections show the same scene.
 */
export const LANDMARKS = ['fort', 'palace', 'temple', 'monument', 'mountains', 'sea', 'villa'] as const
/** Buildings, arches and the table: Indian (pointed arches, domed roofs, chai) or European (round arches, tiled roofs, wine) */
export const BUILDS = ['indian', 'european'] as const
/** Where the couple stands: a draped mandap with a sacred fire, or a flower arch */
export const CEREMONIES = ['mandap', 'arch'] as const
export const GROUNDS = ['lawn', 'sand', 'courtyard'] as const
export const TREES = ['none', 'palm', 'cypress', 'round'] as const
export const SIGHTS = ['stepwell', 'lake', 'garden'] as const

/** Small painted stickers the AI can choose from; they sit beside the section headings. */
export const STICKER_ART = ['olive', 'lemon', 'grapes', 'wine', 'sunflower', 'lavender', 'pasta', 'lantern', 'rose', 'marigold', 'diya', 'kalash', 'elephant', 'feather', 'paisley', 'lotus', 'chai', 'shell', 'palm', 'boat', 'pine', 'rings'] as const

export interface KitColours {
  skyTop: string; skyMid: string; skyLow: string; sun: string
  stone: string; stoneLight: string; stoneShade: string
  houses: string[]
  drape: string; drapeShade: string; valance: string
  garlandA: string; garlandB: string; bloom: string
  ground: string; groundShade: string; water: string; night: string
}
export interface Kit { landmark: (typeof LANDMARKS)[number]; build: (typeof BUILDS)[number]; ceremony: (typeof CEREMONIES)[number]; town: boolean; ground: (typeof GROUNDS)[number]; trees: (typeof TREES)[number]; sight: (typeof SIGHTS)[number]; colours: KitColours }

/** The approved Jodhpur set. Also the fallback for any colour the AI leaves out or writes wrongly. */
export const JODHPUR: Kit = {
  landmark: 'fort', build: 'indian', ceremony: 'mandap', town: true, ground: 'lawn', trees: 'none', sight: 'stepwell',
  colours: {
    skyTop: '#afc0e2', skyMid: '#e3c4db', skyLow: '#fac493', sun: '#f7a64a', stone: '#d68a50', stoneLight: '#f2ae6c', stoneShade: '#a9582b',
    houses: ['#5c8dcb', '#7faadb', '#a9c8ea', '#4a78b8', '#f4ebdc'], drape: '#ee8a33', drapeShade: '#c25a14', valance: '#d9561f',
    garlandA: '#f4a51c', garlandB: '#f8c93e', bloom: '#fffdf6', ground: '#8fae62', groundShade: '#5f8748', water: '#2c8aa6', night: '#22356b',
  },
}

/* ---------- colour helpers ---------- */
const HEX = /^#[0-9a-f]{6}$/i
export const isHex = (v: unknown): v is string => typeof v === 'string' && HEX.test(v)
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
/** a colour part of the way (0 to 1) from a to b */
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('') }
const lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
/** darkens a colour, keeping its hue, until it can be read on every one of these backgrounds */
export const readableOn = (c: string, grounds: string[], min = 4.6) => { let out = c; for (let i = 0; i < 40 && grounds.some((g) => contrast(out, g) < min); i++) out = mix(out, '#000000', 0.06); return out }

/** Checks what the AI sent; anything missing or odd falls back to the approved set. */
export function cleanKit(x: any): Kit { // eslint-disable-line @typescript-eslint/no-explicit-any
  const one = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d)
  const c = x?.colours ?? {}, d = JODHPUR.colours
  const col = (k: Exclude<keyof KitColours, 'houses'>) => (isHex(c[k]) ? c[k].toLowerCase() : d[k])
  const houses = (Array.isArray(c.houses) ? c.houses : []).filter(isHex).slice(0, 8)
  const landmark = one(LANDMARKS, x?.landmark, 'fort')
  return {
    landmark, build: one(BUILDS, x?.build, landmark === 'villa' ? 'european' : 'indian'), ceremony: one(CEREMONIES, x?.ceremony, 'mandap'), town: x?.town !== false, ground: one(GROUNDS, x?.ground, 'lawn'), trees: one(TREES, x?.trees, 'none'), sight: one(SIGHTS, x?.sight, 'garden'),
    colours: {
      skyTop: col('skyTop'), skyMid: col('skyMid'), skyLow: col('skyLow'), sun: col('sun'), stone: col('stone'), stoneLight: col('stoneLight'), stoneShade: col('stoneShade'),
      houses: houses.length >= 3 ? houses : d.houses, drape: col('drape'), drapeShade: col('drapeShade'), valance: col('valance'), garlandA: col('garlandA'), garlandB: col('garlandB'), bloom: col('bloom'),
      ground: col('ground'), groundShade: col('groundShade'), water: col('water'),
      night: lum(col('night')) < 0.09 ? col('night') : mix(col('night'), '#0a1230', 0.75),
    },
  }
}

/* ---------- small drawing helpers ---------- */
const f = (n: number) => String(Math.round(n * 10) / 10)
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const rng = (seed: number) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const W = (s: string) => `<g filter="url(#w)">${s}</g>`
const L = (s: string) => `<g filter="url(#l)">${s}</g>`
const S = (s: string) => `<g filter="url(#s)">${s}</g>`
const p = (d: string, fill: string, o = 1) => `<path d="${d}" fill="${fill}"${o < 1 ? ` fill-opacity="${o}"` : ''}/>`
const line = (d: string, c: string, w = 2, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-opacity="${o}"/>`
const el = (x: number, y: number, rx: number, ry: number, fill: string, o = 1) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" fill-opacity="${o}"/>`
const use = (id: string, x: number, y: number, s = 1) => `<use href="#${id}" transform="translate(${f(x)} ${f(y)}) scale(${Math.round(s * 100) / 100})"/>`
const at = (x: number, y: number, s: number, body: string) => `<g transform="translate(${f(x)} ${f(y)}) scale(${s})">${body}</g>`
const glow = (x: number, y: number, rx: number, ry: number, o = 0.45) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#F2A03C" fill-opacity="${o}" filter="url(#gl)"/>`
const cren = (x0: number, x1: number, y: number, w = 6, h = 5) => { const n = Math.max(1, Math.floor((x1 - x0) / (w * 1.8))), d = (x1 - x0) / n; return range(n).map((i) => `M${f(x0 + i * d)} ${f(y)}v-${h}q${w / 2}-${f(h * 0.6)} ${w} 0v${h}z`).join('') }
const chattri = (x: number, y: number, w: number) => { const h = w * 0.55; return `M${f(x - w / 2)} ${f(y)}h${w}v-3h-${w}z` + [x - w / 2 + 1.5, x + w / 2 - 4.5, x - 1.5].map((q) => `M${f(q)} ${f(y - 3)}v-${f(h)}h3v${f(h)}z`).join('') + `M${f(x - w / 2 - 2)} ${f(y - 3 - h)}h${w + 4}q-2-${f(w * 0.62)}-${f(w / 2 + 1)}-${f(w * 0.66)}q-1-${f(w * 0.18)}-1-${f(w * 0.18)}t-1 ${f(w * 0.18)}q-${f(w / 2 - 1)} ${f(w * 0.04)}-${f(w / 2 + 1)} ${f(w * 0.66)}z` }
const dome = (x: number, y: number, r: number) => `M${f(x - r)} ${f(y)}C${f(x - r * 1.15)} ${f(y - r * 0.9)} ${f(x - r * 0.35)} ${f(y - r * 1.25)} ${f(x)} ${f(y - r * 1.65)}C${f(x + r * 0.35)} ${f(y - r * 1.25)} ${f(x + r * 1.15)} ${f(y - r * 0.9)} ${f(x + r)} ${f(y)}Z`
const arch = (x: number, y: number, sx: number, sy: number, fill: string, o = 1) => `<use href="#a" transform="translate(${f(x)} ${f(y)}) scale(${Math.round(sx * 100) / 100} ${Math.round(sy * 100) / 100})" fill="${fill}"${o < 1 ? ` fill-opacity="${o}"` : ''}/>`

/** bread, a bottle and two glasses, for the European brunch table */
const EURO_TABLE = '<path d="M214 334q-4-18 24-20 28 2 26 20z" fill="#C98A48"/><path d="M226 320l6 10M238 317l4 12M250 320l2 10" stroke="#8A5A2C" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M288 336v-44q0-9 6-13v-20h12v20q6 4 6 13v44z" fill="#3F6B45"/><path d="M288 302h24v20h-24z" fill="#FBF3E2"/><path d="M294 259h12v-7h-12z" fill="#8A2F3E"/>' + [346, 384].map((x) => `<path d="M${x - 12} 292h24q0 22-12 24-12-2-12-24z" fill="#FFFDF6" fill-opacity=".7" stroke="#B98852" stroke-width="1.8"/><path d="M${x - 11} 301h22q-2 13-11 14-9-1-11-14z" fill="#A3324A"/><path d="M${x} 316v20M${x - 9} 337h18" stroke="#B98852" stroke-width="2.2" stroke-linecap="round" fill="none"/>`).join('')

export function makeKit(k: Kit, seed = 7) {
  const C = k.colours, euro = k.build === 'european'
  const tile = mix(C.stoneShade, '#c0583a', 0.65)
  /** a low tiled roof with its eaves on y, from x0 to x1 */
  const roof = (x0: number, x1: number, y: number, h: number) => `M${f(x0 - 8)} ${f(y)}L${f(x0 + h * 0.9)} ${f(y - h)}H${f(x1 - h * 0.9)}L${f(x1 + 8)} ${f(y)}Z`
  const gn = '<feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="9" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .45 0 0 0 .8" result="ga"/><feComposite in="b" in2="ga" operator="in"/>'
  const bloomEdge = mix(C.bloom, '#8a6a34', 0.2), bloomLine = mix(C.bloom, '#8a6a34', 0.42)
  const flower = (id: string, c: string) => `<g id="${id}"><circle r="15" fill="${c}" fill-opacity=".92"/><circle r="9" fill="${mix(c, '#c8500a', 0.45)}" fill-opacity=".6"/><circle r="3.5" fill="${mix(c, '#8a3a04', 0.75)}" fill-opacity=".6"/></g>`
  const symbols = `<filter id="gl" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="12"/></filter>${flower('m', C.garlandA)}${flower('y', C.garlandB)}` +
    `<g id="r"><path d="M-10 9q-12 2-15 13q13 1 18-8zM11 8q12 3 14 14q-13 0-17-9z" fill="#5C8450" fill-opacity=".9"/><circle r="15.5" fill="${bloomEdge}"/><g fill="${C.bloom}"><circle cx="-5" cy="-5" r="9.5"/><circle cx="6" cy="-4" r="9.5"/><circle cx="5" cy="6" r="9"/><circle cx="-5" cy="6" r="9"/></g><path d="M-6-1c0-8 12-8 12 0 0 7-10 7-10 1 0-4 6-4 6 0M-10 5c5 7 16 7 20-1" fill="none" stroke="${bloomLine}" stroke-width="1.7" stroke-linecap="round"/></g>` +
    '<g id="L"><circle cy="-22" r="38" fill="#FFC766" fill-opacity=".38" filter="url(#gl)"/><path d="M-15 0h30v-5h-30zM-13-42h26l-6-13h-14z" fill="#8A5A34"/><path d="M-12-42h24v37h-24z" fill="#FFE2A0" fill-opacity=".8"/><path d="M-5-5v-17h10v17z" fill="#FFFBEE"/><path d="M0-37c7 8 5 14 0 14s-6-6 0-14z" fill="#F08A1C"/><path d="M-12-42v37M12-42v37M-15-5h30M-13-42h26" stroke="#75492A" stroke-width="2.6" fill="none"/><circle cy="-59" r="5" fill="none" stroke="#75492A" stroke-width="2.4"/></g>' +
    `<path id="a" d="${euro ? 'M0 0V-32a13 13 0 0 1 26 0V0Z' : 'M0 0V-26q0-8 6-11 6-3 7-9 1 6 7 9 6 3 6 11V0Z'}"/>` + '<path id="fr" d="M0 0C50-62 130-52 178 28 130-8 70-16 0 0Z"/>'
  const defs = (sc = 6, wash = 60, blur = 9, sd = 21, er = 3) => `<defs><filter id="w" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="erode" radius="${er}" result="e"/><feGaussianBlur in="e" stdDeviation="${er}" result="eb"/><feComposite in="SourceGraphic" in2="eb" operator="out" result="rim"/><feMerge result="m"><feMergeNode in="SourceGraphic"/><feMergeNode in="rim"/></feMerge><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="m" in2="n" scale="${sc}" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation=".6" result="b"/>${gn}</filter><filter id="s" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${wash > 60 ? '.006' : '.01'}" numOctaves="3" seed="${sd}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${wash}" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="${blur}" result="b"/>${gn}</filter><filter id="l" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation=".35"/></filter>${symbols}</defs>`
  const svg = (vb: string, d: string, b: string, x = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${x}>\n${d}\n${b}\n</svg>\n`

  const nightOf = (c: string) => mix(mix(c, '#c86a1a', 0.35), '#3a1c10', 0.12)
  /* the landmark: always 620 wide with its foot at y=0, so every scene can place any of them the same way */
  const hill = (n: boolean) => W(p('M-60 90C-30 40-20 10 0-4H620C650 20 672 50 700 90Z', n ? '#6B4030' : mix(C.stone, '#c0a080', 0.5), 0.95) + p('M40 90C60 50 110 40 150 12 170 50 190 60 220 90ZM330 90C350 50 400 40 430 14 470 40 480 70 520 90Z', n ? '#3E2B3E' : mix(C.stoneShade, '#a07a58', 0.4), 0.4))
  const tones = (n: boolean) => ({ c: n ? nightOf(C.stone) : C.stone, hi: n ? mix(C.stoneLight, '#ffa53a', 0.45) : C.stoneLight, sh: n ? mix(C.stoneShade, '#3a1408', 0.3) : C.stoneShade, win: n ? '#FFE3A0' : mix(C.stoneShade, '#3a1c10', 0.35) })
  const fort = (n: boolean) => {
    const { c, hi, sh, win } = tones(n)
    return hill(n) + W(p('M0 4V-52L60-56 74-60 196-62V-70H440V-62L560-66 612-52 620 4Z', c) + p('M196 4V-148H250V-134H300V-152H346V-134H392V-150H444V4Z', c) + p('M206-60V-142H244V-60zM304-60V-146H342V-60zM398-60V-144H436V-60z', hi, 0.75) + p('M36 6L42-74H84L90 6ZM128 6L133-76H173L179 6ZM540 6L546-82H596L604 6Z', hi)) +
      L(p(cren(0, 42, -52) + cren(42, 84, -74) + cren(84, 133, -60) + cren(133, 173, -76) + cren(173, 196, -62) + cren(444, 546, -65) + cren(546, 596, -82) + cren(250, 300, -134, 5, 4) + cren(346, 392, -134, 5, 4), c) +
        p(chattri(209, -148, 20) + chattri(237, -148, 20) + chattri(323, -152, 34) + chattri(409, -150, 20) + chattri(434, -150, 20) + chattri(275, -134, 16) + chattri(369, -134, 16), sh) +
        [212, 226, 262, 280, 310, 325, 356, 374, 404, 419].map((x) => [-116, -90, -66].map((y) => arch(x, y, 0.4, 0.38, win)).join('')).join('') +
        line('M196-104H444M196-78H444M196-52H444M0-30Q300-40 620-30M196-148V0M250-134V0M300-150V0M346-150V0M392-134V0M444-148V0', sh, 1.8, 0.5) + line('M20-14h7M104-44h8M112-18h8M478-44h8M500-20h9M520-46h7M460-16h8M216-22h8M280-28h8M330-18h8M372-32h8M422-20h8M570-30h8M60-40h7M150-36h8', sh, 2, 0.55))
  }
  const palace = (n: boolean) => {
    const { c, hi, sh, win } = tones(n)
    return W(p('M-40 -4H660V34Q640 70 600 90H20Q-20 70-40 34Z', n ? mix(C.night, '#2a5a7a', 0.4) : C.water, 0.75)) + L(line('M40 36h70M180 54h90M340 34h60M430 60h80M520 40h70', '#ffffff', 3, 0.6)) +
      W(p('M20 4V-78H600V4Z', c) + p('M200 4V-128H420V4Z', hi) + p('M20 4V-100H84V4ZM536 4V-100H600V4Z', hi) + p('M12-78H608V-70H12ZM192-128H428V-119H192Z', sh, 0.85) + p(dome(310, -128, 44) + dome(226, -128, 20) + dome(394, -128, 20) + dome(52, -100, 24) + dome(568, -100, 24), mix(C.stoneLight, '#ffffff', n ? 0.25 : 0.6))) +
      L(p('M307-200h6v-14h-6zM224-161h4v-10h-4zM392-161h4v-10h-4zM50-139h4v-10h-4zM566-139h4v-10h-4z', '#C9A24A') + [102, 136, 170, 428, 462, 496].map((x) => arch(x, 2, 0.95, 1.05, win, 0.85) + arch(x + 2, -48, 0.7, 0.42, win, 0.8)).join('') + [214, 248, 346, 380].map((x) => arch(x, 2, 0.95, 1.2, win, 0.85) + arch(x + 2, -74, 0.75, 0.8, win, 0.8)).join('') + arch(284, 2, 2, 1.7, win, 0.9) + [36, 552].map((x) => arch(x, -30, 1.2, 1, win, 0.8)).join('') + line('M20-60H200M420-60H600', sh, 1.8, 0.5))
  }
  const temple = (n: boolean) => {
    const { c, hi, sh, win } = tones(n)
    const tower = (x: number, w: number, h: number) => p(`M${x - w / 2} 2V-46H${x + w / 2}V2Z`, c) + p(`M${x - w / 2 - 6}-46C${x - w * 0.46}-${h * 0.62} ${x - w * 0.24}-${h * 0.9} ${x}-${h}C${x + w * 0.24}-${h * 0.9} ${x + w * 0.46}-${h * 0.62} ${x + w / 2 + 6}-46Z`, hi)
    const ribs = (x: number, w: number, h: number) => line([0.18, 0.36, 0.54, 0.7].map((q) => `M${f(x - (w / 2) * (1 - q * 0.8))} ${f(-46 - (h - 46) * q)}H${f(x + (w / 2) * (1 - q * 0.8))}`).join(''), sh, 3, 0.5) + p(`M${x - 5}-${h - 4}h10v-9h-10zM${x - 1.5}-${h + 4}h3v-20h-3z`, '#C9A24A') + p(`M${x + 1.5}-${h + 24}l22 7-22 7z`, C.valance)
    return hill(n) + W(p('M70 4V-34H550V4Z', c) + p('M56-34H564V-26H56Z', sh, 0.8) + tower(170, 100, 128) + tower(450, 100, 128) + tower(310, 140, 188)) + L(ribs(170, 100, 128) + ribs(450, 100, 128) + ribs(310, 140, 188) + arch(284, 2, 2, 1.1, win, 0.9) + [152, 432].map((x) => arch(x, 2, 1.4, 0.95, win, 0.85)).join('') + [92, 216, 380, 504].map((x) => arch(x, 2, 0.9, 0.62, win, 0.8)).join(''))
  }
  const monument = (n: boolean) => {
    const { c, hi, sh, win } = tones(n)
    const mina = (x: number, h: number) => p(`M${x - 9} 0L${x - 6}-${h}H${x + 6}L${x + 9} 0Z`, hi)
    return hill(n) + W(p('M40 6V-18H580V6Z', c) + mina(78, 146) + mina(542, 146) + p('M170-16V-96H450V-16Z', hi) + p('M250-16V-112H370V-16Z', c) + p('M264-96H356V-120H264Z', c) + p(dome(310, -118, 52) + dome(212, -96, 20) + dome(408, -96, 20) + dome(78, -146, 11) + dome(542, -146, 11), mix(C.stoneLight, '#ffffff', n ? 0.2 : 0.55))) +
      L(p('M307-203h6v-14h-6z', '#C9A24A') + arch(278, -16, 2.45, 1.8, win, 0.85) + [182, 214, 386, 418].map((x) => arch(x - 2, -18, 0.9, 0.7, win, 0.75) + arch(x - 2, -56, 0.9, 0.7, win, 0.75)).join('') + line('M170-54H250M370-54H450M40-6H580', sh, 1.8, 0.5) + line('M69-60h18M71-104h14M533-60h18M535-104h14', sh, 3, 0.6))
  }
  const mountains = (n: boolean) => {
    const a = n ? mix(C.stoneShade, C.night, 0.55) : C.stone, b = n ? mix(C.stoneShade, C.night, 0.72) : C.stoneShade, snow = n ? '#c9d3ea' : '#ffffff'
    return W(p('M-60 90L60-70 130-20 230-150 330-30 400-110 500-10 560-60 700 90Z', a, 0.95) + p('M-60 90L40 0 150 40 260-30 380 50 490 0 700 90Z', b, 0.5)) + W(p('M196-106L230-150 268-104 250-112 236-94 220-112ZM372-78L400-110 432-78 414-86 402-70 390-84ZM36-38L60-70 88-50 70-52 58-36Z', snow, 0.95)) +
      W(range(15).map((i) => { const x = -30 + i * 47, h = 34 + (i % 3) * 9; return p(`M${x} 88c-13-${h * 0.4}-8-${h * 0.8} 0-${h} 8 ${h * 0.2} 13 ${h * 0.6} 0 ${h}z`, n ? '#1f3a34' : '#3E6A4C', 0.9) }).join(''))
  }
  const sea = (n: boolean) => W(p('M-60-20H700V92H-60Z', n ? mix(C.water, C.night, 0.6) : C.water, 0.8) + p('M-60-20H700V0H-60Z', mix(C.water, C.night, 0.5), 0.45)) + (n ? '' : W(`<path d="M250-20a60 60 0 0 1 120 0Z" fill="${C.sun}" fill-opacity=".85"/>`)) +
    L(line('M262 4h96M242 22h136M272 40h76M280 58h60', n ? '#FFE3A0' : '#FCE3C0', 4, 0.85) + line('M20 30h70M110 56h60M450 34h80M540 58h70M60 74h50M430 74h60', '#ffffff', 3, 0.6) + p('M120-8q36 16 74 0l-10 16h-54z', '#8A5A34') + p('M154-12v-78q34 40 38 72zM150-14v-60q-22 34-26 56z', '#FFFBF0') + line('M152-6v-88', '#75492A', 3))
  const villa = (n: boolean) => {
    const { c, hi, sh, win } = tones(n), r = n ? mix(tile, '#3a1408', 0.3) : tile
    const g1 = n ? '#24423a' : mix(C.ground, '#ffffff', 0.12), g2 = n ? '#1b352f' : C.groundShade, cy = n ? '#16302a' : '#3f6b45'
    const cyp = (x: number, y: number, h: number) => p(`M${x} ${y}c-${f(h * 0.14)}-${f(h * 0.3)}-${f(h * 0.1)}-${f(h * 0.78)} 0-${h} ${f(h * 0.1)} ${f(h * 0.22)} ${f(h * 0.14)} ${f(h * 0.7)} 0 ${h}z`, cy, 0.96)
    return W(p('M-60 90V10C40-40 120-30 210-6 330-34 470-40 560-8 620 0 670 20 700 36V90Z', g1) + p('M-60 90V52C60 20 180 40 290 62 400 30 560 30 700 66V90Z', g2, 0.65)) +
      W(p('M170 4V-70H450V4Z', c) + p('M250-60V-104H372V-60Z', c) + p('M392 4V-136H444V4Z', hi) + p('M120 6V-42H172V6ZM450 6V-46H512V6Z', hi) + p(roof(170, 392, -70, 24) + roof(250, 372, -104, 22) + roof(392, 444, -136, 22) + roof(120, 172, -42, 16) + roof(450, 512, -46, 18), r)) +
      L([188, 226, 312, 350].map((x) => arch(x, -26, 0.5, 0.5, win)).join('') + [264, 296, 330].map((x) => arch(x, -72, 0.55, 0.5, win)).join('') + [188, 226, 312, 350].map((x) => arch(x, 2, 0.6, 0.45, win, 0.85)).join('') + arch(262, 4, 1.15, 0.72, win) + arch(409, -98, 0.7, 0.62, win) + arch(409, -44, 0.7, 0.5, win) + [134, 470].map((x) => arch(x, -6, 0.8, 0.5, win)).join('') + line('M170-34H392M392-90H444M392-34H444', sh, 1.8, 0.45)) +
      W([[70, 6, 96], [96, 4, 116], [540, 6, 118], [568, 12, 98], [596, 18, 80], [20, 22, 66]].map(([x, y, h]) => cyp(x, y, h)).join('')) +
      L(range(4).map((i) => line(`M${300 + i * 8} ${84 - i * 13}Q${440} ${66 - i * 15} ${620 - i * 6} ${84 - i * 12}`, n ? '#35574a' : '#4f7a48', 5, 0.55)).join(''))
  }
  const landmark = (n = false) => ({ fort, palace, temple, monument, mountains, sea, villa })[k.landmark](n)

  const houses = (x0: number, x1: number, rows: [number, number, number][], sd: number, n = false, s = 1) => {
    if (!k.town) return rows.length > 1 || x1 - x0 > 700 ? W(range(Math.ceil((x1 - x0) / 60)).map((i) => el(x0 + i * 60 + 20, rows[rows.length - 1][0] - 6, 48, 20 + (i % 3) * 8, n ? '#20403c' : i % 2 ? '#5C8450' : '#74985a', 0.9)).join('')) : ''
    const R = rng(sd + seed), P = n ? C.houses.map((h) => mix(mix(h, C.night, 0.62), '#4a5a94', 0.2)) : C.houses
    const pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)]
    const winDay = mix(C.houses[0], '#1c2a55', 0.55)
    return rows.map(([by, h, w]) => {
      let o = '', x = x0
      while (x < x1) {
        const ww = w * (0.7 + R() * 0.65), hh = h * (0.7 + R() * 0.6), y = by - hh
        o += p(`M${f(x)} ${by}V${f(y)}h${f(ww)}V${by}z`, pick(P)) + p(`M${f(x + ww * 0.72)} ${by}V${f(y)}h${f(ww * 0.28)}V${by}z`, '#1D3463', 0.14) + p(`M${f(x - 1)} ${f(y)}h${f(ww + 2)}v3h-${f(ww + 2)}z`, n ? '#7C93BF' : '#FFF9EE', 0.8)
        if (R() < 0.4) o += p(`M${f(x + ww * 0.15)} ${f(y)}v-${f(hh * 0.24)}h${f(ww * 0.42)}v${f(hh * 0.24)}z`, pick(P))
        const c = Math.max(1, Math.floor(ww / (17 * s)))
        for (const r of range(Math.max(1, Math.floor(hh / (24 * s))))) for (const i of range(c)) if (R() < 0.82) o += arch(x + (ww * (i + 0.5)) / c - 4 * s, y + (19 + r * 22) * s, 0.32 * s, 0.28 * s, n ? (R() < 0.55 ? '#FFD27A' : '#1A2B52') : R() < 0.7 ? winDay : '#8A5A34', 0.85)
        x += ww
      }
      return L(o)
    }).join('')
  }
  const palm = (x: number, y: number, h: number, s: number) => W(line(`M${x} ${y}C${x + 8} ${y - h * 0.4} ${x - 6} ${y - h * 0.75} ${x + 4} ${y - h}`, '#9A7650', 9 * s * 1.6, 0.85) + `<g fill="#2F6F48" fill-opacity=".75">${[-30, 22, -82].map((a) => `<use href="#fr" transform="translate(${x + 4} ${y - h}) rotate(${a}) scale(${s})"/>`).join('')}${[-30, 22].map((a) => `<use href="#fr" transform="translate(${x + 4} ${y - h}) scale(-${s} ${s}) rotate(${a})"/>`).join('')}</g>`)
  const tree = (x: number, y: number, h: number) => k.trees === 'palm' ? palm(x, y, h, h / 260) : k.trees === 'cypress' ? W(p(`M${x} ${y}c-${f(h * 0.13)}-${f(h * 0.32)}-${f(h * 0.1)}-${f(h * 0.75)} 0-${h} ${f(h * 0.1)} ${f(h * 0.25)} ${f(h * 0.13)} ${f(h * 0.68)} 0 ${h}z`, '#4d7a4c', 0.92))
    : k.trees === 'round' ? W(line(`M${x} ${y}V${y - h * 0.5}`, '#8A6A4A', 9, 0.9) + `<g fill="#5C8E54" fill-opacity=".9"><circle cx="${x}" cy="${f(y - h * 0.72)}" r="${f(h * 0.28)}"/><circle cx="${f(x - h * 0.22)}" cy="${f(y - h * 0.56)}" r="${f(h * 0.2)}"/><circle cx="${f(x + h * 0.22)}" cy="${f(y - h * 0.56)}" r="${f(h * 0.2)}"/></g>`) : ''
  const greens = k.ground === 'sand' ? mix(C.ground, '#ffffff', 0.2) : '#5C8450'

  const mandap = (cx: number, by: number, w: number, h: number) => {
    const lx = cx - w / 2, rx = cx + w / 2, T = by - h, u = w / 300, ty = T + h * 0.62
    let o = W(p(`M${f(lx - 20 * u)} ${by}H${f(rx + 20 * u)}V${f(by + 16 * u)}H${f(lx - 20 * u)}Z`, '#FBF3E4') + p(`M${f(lx - 34 * u)} ${f(by + 14 * u)}H${f(rx + 34 * u)}V${f(by + 28 * u)}H${f(lx - 34 * u)}Z`, '#EAD9BD'))
    o += L(p(`M${f(lx + 30 * u)} ${f(T + 40 * u)}H${f(rx - 30 * u)}V${by}H${f(lx + 30 * u)}Z`, '#FFF3DA', 0.82) + range(13).map((i) => { const x = lx + 52 * u + ((w - 104 * u) * i) / 12; return `<path d="M${f(x)} ${f(T + 40 * u)}V${by - 4}" stroke="${i % 2 ? C.garlandB : mix(C.garlandA, '#e2700a', 0.3)}" stroke-width="${f(4.6 * u)}" stroke-dasharray="${f(4.5 * u)} ${f(3.4 * u)}" stroke-linecap="round"/>` }).join(''))
    let b = p(`M${f(lx)} ${f(T)}h${f(12 * u)}V${by}h-${f(12 * u)}zM${f(rx - 12 * u)} ${f(T)}h${f(12 * u)}V${by}h-${f(12 * u)}z`, '#B9762F')
    for (const [sg, bx] of [[1, lx], [-1, rx]]) {
      const X = (d: number) => f(bx + sg * d * u), Y = (d: number) => f(T + d * u)
      b += p(`M${X(-4)} ${f(T)}H${X(108)}C${X(100)} ${Y(70)} ${X(62)} ${f(ty - 40 * u)} ${X(26)} ${f(ty)}C${X(42)} ${f(ty + 40 * u)} ${X(40)} ${f(by - 20 * u)} ${X(46)} ${by}H${X(-8)}C${X(-2)} ${f(by - 60 * u)} ${X(0)} ${f(ty + 20 * u)} ${X(2)} ${f(ty)}Z`, C.drape, 0.97)
      b += line(`M${X(20)} ${f(T)}C${X(34)} ${Y(80)} ${X(20)} ${f(ty - 40 * u)} ${X(10)} ${f(ty)}M${X(58)} ${f(T)}C${X(58)} ${Y(70)} ${X(40)} ${f(ty - 50 * u)} ${X(18)} ${f(ty)}M${X(88)} ${f(T)}C${X(80)} ${Y(60)} ${X(50)} ${f(ty - 50 * u)} ${X(24)} ${f(ty)}M${X(16)} ${f(ty)}Q${X(12)} ${f(by - 50 * u)} ${X(8)} ${by}M${X(22)} ${f(ty)}Q${X(28)} ${f(by - 50 * u)} ${X(28)} ${by}`, C.drapeShade, Number(f(4 * u)), 0.5)
    }
    o += W(b + p(`M${f(lx + 70 * u)} ${f(T)}H${f(rx - 70 * u)}C${f(rx - 90 * u)} ${f(T + 66 * u)} ${f(cx + 20 * u)} ${f(T + 70 * u)} ${cx} ${f(T + 36 * u)}C${f(cx - 20 * u)} ${f(T + 70 * u)} ${f(lx + 90 * u)} ${f(T + 66 * u)} ${f(lx + 70 * u)} ${f(T)}Z`, C.valance, 0.92))
    const swag = (a: number, z: number, y: number, d: number, m: number, s: number) => range(m + 1).map((i) => { const t = i / m; return use(i % 2 ? 'y' : 'm', a + (z - a) * t, y + d * 4 * t * (1 - t), s) }).join('')
    let g = swag(lx + 66 * u, cx, T + 16 * u, 40 * u, 9, 0.4 * u) + swag(cx, rx - 66 * u, T + 16 * u, 40 * u, 9, 0.4 * u) + swag(lx + 60 * u, rx - 60 * u, T + 14 * u, 22 * u, 16, 0.36 * u)
    g += range(17).map((i) => use('r', lx - 10 * u + ((w + 20 * u) * i) / 16, T + (i % 2 ? 0 : -8) * u, 0.78 * u)).join('') + range(16).map((i) => use('r', lx - 2 * u + ((w + 4 * u) * i) / 15, T - 15 * u, 0.55 * u)).join('')
    for (const bx of [lx + 14 * u, rx - 14 * u]) g += [[-16, 2, 0.8], [14, 0, 0.8], [0, -14, 0.8], [0, 12, 0.85], [-10, 20, 0.6], [12, 20, 0.6]].map(([dx, dy, s]) => use('r', bx + dx * u, ty + dy * u, s * u)).join('') + use('m', bx - 24 * u, ty + 18 * u, 0.6 * u) + use('m', bx + 25 * u, ty + 14 * u, 0.6 * u)
    for (const bx of [lx - 14 * u, rx + 14 * u]) g += [[-24, 6, 0.8], [-8, -8, 0.9], [10, -2, 0.9], [24, 8, 0.8], [2, 10, 0.95]].map(([dx, dy, s]) => use('r', bx + dx * u, by + (6 + dy) * u, s * u)).join('')
    g += `<g transform="translate(${cx} ${f(by + 2 * u)}) scale(${f(u * 0.95)})"><circle cy="-34" r="40" fill="#FFC766" fill-opacity=".5" filter="url(#gl)"/><path d="M-30-22H30L22 0H-22Z" fill="#9A5B32"/><path d="M0-84c18 20 22 38 11 56-6 10-20 10-25 0-9-18 0-36 14-56z" fill="#F08A1C"/><path d="M0-56c9 11 10 20 5 30-3 5-9 5-11 0-4-10 0-19 6-30z" fill="#F8D25A"/></g>`
    return o + L(g)
  }
  /** a wooden arch covered in roses, with two light drapes */
  const flowerArch = (cx: number, by: number, w: number, h: number) => {
    const u = w / 300, a = w * 0.4, top = by - h, r = a, sy = top + r
    let o = W(p(`M${f(cx - w / 2)} ${by}H${f(cx + w / 2)}V${f(by + 14 * u)}H${f(cx - w / 2)}Z`, '#FBF3E4') + p(`M${f(cx - w * 0.56)} ${f(by + 12 * u)}H${f(cx + w * 0.56)}V${f(by + 26 * u)}H${f(cx - w * 0.56)}Z`, '#EAD9BD'))
    o += W([-1, 1].map((g) => p(`M${f(cx + g * a)} ${f(sy - 20 * u)}C${f(cx + g * a * 0.55)} ${f(sy + h * 0.12)} ${f(cx + g * a * 0.95)} ${f(by - h * 0.25)} ${f(cx + g * a * 0.72)} ${by}H${f(cx + g * a * 1.12)}C${f(cx + g * a * 1.16)} ${f(by - h * 0.3)} ${f(cx + g * a * 1.08)} ${f(sy + h * 0.1)} ${f(cx + g * a)} ${f(sy - 20 * u)}Z`, C.drape, 0.95)).join('')) + L(line(`M${f(cx - a)} ${by}V${f(sy)}A${f(a)} ${f(r)} 0 0 1 ${f(cx + a)} ${f(sy)}V${by}`, '#8A6A4A', Number(f(9 * u))) + [-1, 1].map((g) => line(`M${f(cx + g * a * 0.97)} ${f(sy + 10 * u)}C${f(cx + g * a * 0.7)} ${f(sy + h * 0.2)} ${f(cx + g * a)} ${f(by - h * 0.2)} ${f(cx + g * a * 0.88)} ${f(by - 4)}`, C.drapeShade, Number(f(3.5 * u)), 0.5)).join(''))
    const pts = range(27).map((i) => { const t = i / 26, len = [h * 0.34, Math.PI * r], tot = len[0] * 2 + len[1], d = t * tot; return d < len[0] ? [cx - a, sy + len[0] - d] : d < len[0] + len[1] ? [cx - a * Math.cos((d - len[0]) / r), sy - r * Math.sin((d - len[0]) / r)] : [cx + a, sy + d - len[0] - len[1]] })
    let g = pts.map(([x, y], i) => `<circle cx="${f(x + (i % 2 ? 11 : -11) * u)}" cy="${f(y + (i % 3 - 1) * 9 * u)}" r="${f(13 * u)}" fill="${i % 2 ? '#5C8450' : '#7c9d68'}" fill-opacity=".85"/>`).join('') + pts.map(([x, y], i) => use('r', x + (i % 2 ? 7 : -7) * u, y + (i % 3 - 1) * 6 * u, (0.8 + (i % 4) * 0.12) * u) + (i % 3 === 1 ? use(i % 2 ? 'm' : 'y', x - (i % 2 ? 12 : -12) * u, y + 8 * u, 0.5 * u) : '')).join('')
    for (const s of [-1, 1]) g += [[-22, 6, 0.85], [-6, -8, 1], [12, -2, 0.95], [26, 8, 0.85], [2, 10, 1]].map(([dx, dy, z]) => use('r', cx + s * w * 0.47 + dx * u, by + (4 + dy) * u, z * u)).join('')
    return o + L(g)
  }
  const altar = (cx: number, by: number, w: number, h: number) => (k.ceremony === 'arch' ? flowerArch(cx, by, w, h) : mandap(cx, by, w, h))
  const stars = (n: number, x0: number, x1: number, y0: number, y1: number, sd: number) => { const R = rng(sd); return `<g fill="#FFF3D0">${range(n).map(() => `<circle cx="${f(x0 + R() * (x1 - x0))}" cy="${f(y0 + R() * (y1 - y0))}" r="${f(0.8 + R() * 1.4)}" fill-opacity=".85"/>`).join('')}</g>` }
  const swagLine = (x0: number, x1: number, y: number, d: number, waves: number, n: number, s: number) => range(n + 1).map((i) => use(i % 2 ? 'y' : 'm', x0 + ((x1 - x0) * i) / n, y + d * Math.abs(Math.sin((i / n) * Math.PI * waves)), s)).join('')
  const duskWash = S(el(300, 160, 250, 125, mix(C.skyLow, '#ffffff', 0.25), 0.95) + el(190, 90, 140, 46, mix(C.skyTop, '#ffffff', 0.15), 0.85) + el(430, 100, 110, 38, mix(C.skyMid, '#ffffff', 0.15), 0.85))
  const cream = '#FBF3E4'

  /* ---------- the pictures ---------- */
  const hero = () => {
    const R = rng(3 + seed)
    let b = `<rect width="800" height="1200" fill="${mix(C.skyLow, '#ffffff', 0.6)}"/>` + S(p('M-80-80H880V260H-80Z', C.skyTop) + el(400, 300, 560, 120, C.skyMid, 0.95) + el(400, 450, 560, 130, C.skyLow) + el(180, 130, 190, 36, '#ffffff', 0.55) + el(640, 330, 180, 30, '#ffffff', 0.45))
    if (k.landmark !== 'sea') b += W(`<circle cx="176" cy="430" r="54" fill="${C.sun}" fill-opacity=".7"/>`)
    b += L(line('M140 330q8-8 15 0q8-8 15 0M610 300q8-8 15 0q8-8 15 0', '#6F513A', 2.5, 0.6)) + at(62, k.town || k.landmark === 'sea' ? 556 : k.landmark === 'villa' ? 548 : 640, 1.1, landmark()) + (k.town || k.landmark === 'sea' ? '' : W(p(`M-20 ${k.landmark === 'villa' ? 618 : 716}H820V800H-20Z`, mix(C.ground, '#ffffff', 0.1)))) + houses(-10, 810, [[676, 46, 46], [722, 54, 54], [776, 62, 62]], 7)
    if (k.landmark === 'sea' && !k.town) b += W(p('M-20 640H820V800H-20Z', C.water, 0.7))
    b += tree(76, 800, 330) + tree(728, 806, 300)
    b += W([[90, 776, 90, 30], [720, 776, 100, 32], [250, 786, 60, 18], [560, 786, 60, 18]].map(([x, y, rx, ry]) => el(x, y, rx, ry, greens, 0.85)).join('')) + W(p('M-20 786H820V1220H-20Z', C.ground) + p('M-20 786H820V840H-20Z', C.groundShade, 0.45) + p('M-20 1010C200 980 600 1040 820 1000V1220H-20Z', C.groundShade, 0.3)) + W(p('M344 900H456L600 1220H200Z', cream))
    b += L([[950, 0.5], [1000, 0.7], [1062, 0.95], [1140, 1.25]].map(([y, s]) => [-1, 0, 1].map((i) => `<path transform="translate(${f(400 + i * 78 * s)} ${y}) scale(${s} ${f(s * 0.6)})" d="M0-24Q8-8 24 0Q8 8 0 24Q-8 8-24 0Q-8-8 0-24ZM-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0" fill="none" stroke="#D9B878" stroke-width="2.5" stroke-opacity=".75"/>`).join('')).join(''))
    b += altar(400, 880, 350, 290) + L([[948, 0.85, 112], [1022, 1.15, 146], [1122, 1.6, 196]].map(([y, s, dx]) => [-1, 1].map((g) => { const X = 400 + g * dx; return use('L', X, y, s) + use('r', X - g * 26 * s, y - 4, s * 0.75) + use('r', X - g * 14 * s, y + 7 * s, s * 0.7) + use('r', X + g * 22 * s, y + 2 * s, s * 0.62) }).join('')).join('') + range(16).map(() => el(340 + R() * 120, 935 + R() * 235, 6, 3, C.valance, 0.6)).join(''))
    return svg('0 0 800 1200', defs(10, 90, 16, 21, 4), b, ' preserveAspectRatio="xMidYMid slice"')
  }
  const wedding = () => svg('0 0 600 440', defs(), duskWash + at(36, 226, 0.66, landmark()) + houses(36, 560, [[292, 32, 40]], 5, false, 0.8) + W(p('M30 288C160 280 440 282 570 288V408C400 424 200 424 30 408Z', C.ground) + p('M30 356C200 340 420 360 570 344V408C400 424 200 424 30 408Z', C.groundShade, 0.35) + p('M372 366H468L488 416H330Z', cream)) + tree(60, 330, 130) + altar(420, 356, 212, 216) +
    L(use('L', 300, 402, 0.95) + use('L', 524, 400, 0.9) + use('r', 276, 404, 0.7) + use('r', 262, 408, 0.55) + use('r', 502, 403, 0.65) + use('L', 212, 384, 0.75) + use('r', 194, 386, 0.55) + use('L', 130, 368, 0.6) + use('r', 116, 369, 0.45)))
  const welcome = () => {
    const table = (x: number) => at(x, 346, 0.85, '<path d="M-30-24H30v5H-30zM-3-20h6V0h-6zM-12-2h24v4h-24z" fill="#7A4A2A"/><path d="M-32-28H32v7H-32z" fill="#FBF3E4"/><path d="M-52-40h5V0h-5zM-50-18h16v5h-16zM-38-15h4V0h-4zM47-40h5V0h-5zM34-18h16v5H34zM34-15h4V0h-4z" fill="#8A5A34"/><circle cy="-38" r="16" fill="#FFC766" fill-opacity=".6" filter="url(#gl)"/><path d="M-4-28v-9h8v9z" fill="#FFFBEE"/><path d="M0-47c5 6 3 10 0 10s-4-4 0-10z" fill="#F08A1C"/>')
    const w1 = mix(C.stone, '#d79a58', 0.35), w2 = C.stoneShade
    let b = S(el(300, 190, 275, 175, C.night) + el(190, 120, 150, 80, mix(C.night, '#0c1433', 0.4), 0.8) + el(430, 180, 140, 90, mix(C.night, '#8a7ac8', 0.35), 0.6)) + stars(34, 80, 530, 40, 130, 2) + glow(300, 150, 230, 40) + at(122, 186, 0.575, landmark(true)) + houses(84, 512, [[258, 28, 36]], 9, true, 0.75)
    b += W(p('M150 226H450V318H150Z', w1) + p('M142 218H458V230H142Z', w2)) + L([176, 226, 276, 326, 376].map((x) => arch(x, 316, 1.85, 1.45, '#FFD98A') + arch(x + 5, 316, 1.45, 1.2, '#FFF0C4')).join('') + p(euro ? roof(146, 454, 222, 26) : cren(144, 456, 218, 7, 6), euro ? tile : w2))
    b += tree(108, 318, 120) + tree(494, 318, 120) + W(p('M46 314H554V350H46Z', mix(C.stone, '#c08a55', 0.4)) + p('M46 346H554V358H46Z', '#8A5A34') + p('M40 358H560C560 392 500 420 300 420S40 392 40 358Z', mix(C.water, C.night, 0.15)) + p('M90 372C200 362 400 362 510 372 470 396 400 408 300 408S130 396 90 372Z', mix(C.water, '#ffffff', 0.25), 0.6))
    b += L(line([[110, 12], [190, 20], [270, 26], [330, 26], [410, 20], [490, 12]].map(([x, h]) => `M${x} 364v${h}M${x - 6} ${368 + h}h12`).join(''), '#FFD27A', 3, 0.85) + table(212) + table(388) + use('L', 300, 348, 0.8) + use('L', 74, 350, 0.95) + use('L', 526, 350, 0.95) + line('M60 70Q180 128 300 84T540 66', '#E9C98A', 2) + [[110, 92], [170, 104], [230, 102], [300, 88], [370, 70], [440, 62], [500, 65]].map(([x, y], i) => at(x, y, 1, `<circle r="13" fill="#FFC766" fill-opacity=".6" filter="url(#gl)"/><path d="M-6 2h12l3 8-9 9-9-9z" fill="${[C.garlandA, C.valance, C.garlandB][i % 3]}"/>`)).join(''))
    return svg('0 0 600 440', defs(6, 60, 9, 33), b)
  }
  const hotel = () => {
    const w1 = mix(C.stone, '#f0c48c', 0.45), w2 = C.stoneShade, win = mix(C.houses[0], '#1c2a55', 0.55)
    let b = duskWash + W(p('M92 176H508V346H92Z', w1) + p('M228 122H372V180H228Z', mix(w1, '#ffffff', 0.12)) + p('M80 166H520V180H80ZM86 256H514V264H86ZM218 116H382V126H218Z', w2) + p('M228 266H372V346H228Z', mix(w1, '#ffffff', 0.3)))
    b += L((euro ? p(roof(84, 516, 172, 34) + roof(222, 378, 120, 34), tile) : p(cren(82, 226, 166, 8, 7) + cren(374, 518, 166, 8, 7) + cren(220, 380, 116, 7, 6) + chattri(110, 162, 34) + chattri(490, 162, 34) + chattri(300, 112, 52) + chattri(240, 112, 22) + chattri(360, 112, 22), w2)) +
      [108, 152, 196, 384, 428, 472].map((x) => arch(x - 4, 250, 1.25, 1.15, '#FBE9CC') + arch(x, 250, 0.95, 0.95, win) + p(`M${x - 8} 250h40v6h-40z`, w2) + arch(x - 6, 344, 1.4, 1.45, mix(w2, '#3a1c10', 0.25), 0.85)).join('') + [242, 286, 330].map((x) => arch(x, 174, 1.05, 0.9, win) + arch(x - 2, 252, 1.2, 1.25, win, 0.85)).join('') +
      arch(262, 346, 2.95, 1.68, mix(w2, '#3a1c10', 0.25)) + arch(272, 346, 2.15, 1.4, '#FFE0A0') + range(11).map((i) => { const t = i / 10; return use(i % 2 ? 'y' : 'm', 256 + 88 * t, 274 + 88 * t * (1 - t), 0.32) }).join(''))
    b += (k.trees === 'none' ? W(p('M58 346C40 300 46 250 62 214 80 250 84 300 72 346ZM530 346C516 300 522 256 538 222 556 256 560 300 546 346Z', '#5C8450', 0.9)) : tree(58, 348, 170) + tree(542, 348, 170)) + W(el(150, 348, 46, 14, '#5C8450', 0.9) + el(450, 348, 46, 14, '#5C8450', 0.9)) + W(el(300, 388, 230, 27, mix(C.water, '#6aa8d8', 0.35), 0.85))
    b += L(line('M170 384q40-8 80 0M300 396q40-8 90 0M400 380q30-6 60 0', '#ffffff', 3, 0.85) + use('L', 222, 358, 0.7) + use('L', 378, 358, 0.7) + [[128, 340], [150, 338], [172, 342], [430, 341], [452, 338], [474, 342]].map(([x, y]) => use('r', x, y, 0.5)).join(''))
    return svg('0 0 600 440', defs(5, 60, 9, 71), b)
  }
  const sight = () => {
    let b = S(el(300, 150, 250, 120, mix(C.skyTop, '#ffffff', 0.2), 0.9) + el(410, 180, 150, 60, mix(C.skyLow, '#ffffff', 0.2), 0.9) + el(190, 80, 110, 30, '#ffffff', 0.7)) + W(`<circle cx="110" cy="96" r="28" fill="${C.sun}" fill-opacity=".85"/>`)
    if (k.sight === 'stepwell') {
      b += at(130, 156, 0.58, landmark()) + houses(36, 564, [[224, 30, 38], [252, 30, 42]], 12, false, 0.8) + (k.town ? '' : W(p('M36 210H564V256H36Z', C.ground, 0.9)))
      b += W(range(6).map((i) => p(`M${36 + i * 36} ${250 + i * 22}H${564 - i * 36}V${274 + i * 22}H${36 + i * 36}Z`, i % 2 ? mix(C.stone, '#d8a070', 0.35) : mix(C.stoneLight, '#dca873', 0.4))).join('') + p('M250 366H350V400H250Z', mix(C.water, '#112233', 0.25)) + p('M216 380H384V410H216Z', C.water))
      b += L(range(5).map((i) => { const w = 528 - i * 72, n = 9 - i; return range(n).map((j) => { const x = 36 + i * 36 + (w * (j + 0.5)) / n, y = 274 + i * 22, q = Math.min(20, (w / n) * 0.36), e = f(q * 0.33); return p(`M${f(x - q)} ${y}v-5h${e}v-5h${e}v-5h${e}V${y}z`, C.stoneShade, 0.65) + p(`M${f(x + q)} ${y}v-5h-${e}v-5h-${e}v-5h-${e}V${y}z`, mix(C.stoneLight, '#ffffff', 0.6), 0.75) }).join('') }).join('') + line('M240 392q22-6 44 0M310 400q22-6 44 0', '#ffffff', 2.5, 0.8))
    } else if (k.sight === 'lake') {
      b += at(100, 236, 0.66, landmark()) + houses(50, 552, [[292, 28, 38]], 12, false, 0.8) + W(p('M30 288C160 282 440 284 570 288V404C400 420 200 420 30 404Z', C.water, 0.85) + p('M30 288C160 282 440 284 570 288V304H30Z', mix(C.water, C.night, 0.4), 0.4))
      b += L(line('M80 326h70M200 318h60M420 324h80M110 386h60M400 392h70M470 356h50', '#ffffff', 3, 0.7)) + W(p('M210 352Q300 392 390 352L372 340H228Z', '#9A5B32') + p('M256 340V304Q300 280 344 304V340Z', C.drape)) + L(line('M256 304Q300 280 344 304', C.valance, 6) + range(9).map((i) => use(i % 2 ? 'y' : 'm', 232 + i * 17, 346, 0.32)).join('') + [[96, 362], [474, 382], [150, 344]].map(([x, y]) => el(x, y + 6, 26, 7, '#4F8A5B', 0.85) + use('r', x, y, 0.75)).join(''))
    } else {
      b += at(100, 246, 0.66, landmark()) + W(p('M30 300C160 290 440 292 570 300V406C400 422 200 422 30 406Z', C.ground) + p('M276 300H324L400 414H200Z', cream) + el(300, 352, 46, 11, C.water, 0.95)) + tree(76, 330, 140) + tree(524, 330, 140) + W([110, 160, 210, 390, 440, 490].map((x, i) => el(x, 322 + (i % 2) * 10, 26, 14, '#5C8450', 0.92)).join(''))
      b += L([110, 160, 210, 390, 440, 490].map((x, i) => use('r', x - 8, 316 + (i % 2) * 10, 0.5) + use('m', x + 10, 320 + (i % 2) * 10, 0.42)).join('') + line('M300 350v-22M292 344q-4-12 8-18M308 344q4-12-8-18', '#ffffff', 3, 0.9) + [150, 104, 450, 496].map((x) => use('r', x, 386, 0.8)).join(''))
    }
    return svg('0 0 600 440', defs(4, 60, 9, 71), b)
  }
  const brunch = () => {
    const wall = C.houses[1], view = `<svg x="246" y="140" width="108" height="186" viewBox="0 0 108 186">${at(-36, 98, 0.28, landmark())}${houses(-4, 112, [[132, 16, 20]], 4, false, 0.5)}</svg>`
    let b = S(el(300, 180, 250, 140, '#FBE3B4', 0.95) + el(190, 100, 120, 50, mix(C.skyTop, '#ffffff', 0.3), 0.8)) + W(p('M60 330V60H540V330Z', wall) + p('M60 66H540V84H60Z', '#F4EBDC') + p('M60 288H540V332H60Z', mix(wall, '#1c2a55', 0.35), 0.45) + p('M36 326C160 318 440 318 564 326V410C400 424 200 424 36 410Z', '#E9C79B'))
    b += L([84, 238, 392].map((x) => arch(x, 326, 4.75, 4.55, '#F4EBDC') + arch(x + 9, 326, 4.05, 4.12, '#FCE9CB')).join('')) + view + L(p('M247 326V270h105v56zM94 326V282h104v44zM402 326V282h104v44z', C.ground, 0.9) + line('M60 334H540M60 366H540M150 326L110 414M300 326V418M450 326L490 414', '#B98852', 2, 0.5) + swagLine(70, 530, 88, 22, 3, 30, 0.55))
    b += W(p('M288 344h24v56h-24z', '#8A5A34') + el(300, 402, 48, 9, '#75492A') + el(300, 340, 128, 22, '#FFFBF0') + el(300, 347, 128, 20, C.valance, 0.2)) + L(el(238, 338, 34, 8, '#C9A24A') + (euro ? EURO_TABLE : '<g fill="#E8962E"><circle cx="224" cy="328" r="11"/><circle cx="244" cy="327" r="11"/><circle cx="234" cy="315" r="11"/></g><path d="M272 330c0-34 54-34 54 0 0 14-54 14-54 0zM322 316q22-6 24-22l6 3q-2 24-28 32zM274 312q-20-6-20 10 2 12 22 12v-5q-14 0-16-8 0-8 14-4z" fill="#B9862F"/><circle cx="299" cy="299" r="5" fill="#8A6516"/><path d="M356 312h26l-4 28h-18zM390 316h24l-4 26h-16z" fill="#FFFDF6" stroke="#B98852" stroke-width="2"/><path d="M358 318h22l-2 18h-17zM392 321h20l-2 17h-15z" fill="#B8713A"/>' + line('M364 304q-6-8 0-15t0-15M376 304q-6-8 0-15t0-15', '#8A6A4A', 2, 0.6)) + [[70, 398, 1.1], [98, 410, 0.9], [48, 412, 0.8]].map(([x, y, s]) => use('r', x, y, s)).join('') + [[528, 402, 1.1], [504, 412, 0.8], [550, 414, 0.7]].map(([x, y, s]) => use('m', x, y, s)).join(''))
    return svg('0 0 600 440', defs(5, 60, 9, 33), b)
  }
  const route = () => {
    let b = S(el(300, 190, 250, 150, mix(C.skyTop, '#ffffff', 0.35), 0.85) + el(200, 130, 110, 34, '#ffffff', 0.8) + el(360, 230, 100, 28, '#ffffff', 0.7)) + at(262, 306, 0.47, landmark()) + houses(232, 556, [[346, 28, 34], [368, 28, 36]], 14, false, 0.72) + W(p('M40 364C200 356 420 358 562 362V404C400 418 200 418 40 404Z', mix(C.ground, '#e9c08a', 0.6)) + p('M40 388C200 378 420 392 562 382V404C400 418 200 418 40 404Z', mix(C.groundShade, '#cf9a60', 0.6), 0.45))
    b += L('<path d="M130 300C190 130 380 80 498 138" fill="none" stroke="#6B4A32" stroke-width="2.6" stroke-dasharray="2 10" stroke-linecap="round" stroke-opacity=".75"/>') + `<g transform="translate(500 140) rotate(24)">${W(p('M0-8L-26-46H-10L26-10Z', C.valance, 0.9) + p('M-60-6L-80-38H-64L-42-10Z', C.valance, 0.9))}${L(`<path d="M-70 0Q-70-11-40-12H40Q70-10 78 0Q70 10 40 12H-40Q-70 11-70 0Z" fill="#FBF6EC" stroke="#6B4A32" stroke-width="2.2"/><g fill="${C.night}">${[-24, -10, 4, 18, 32].map((x) => `<circle cx="${x}" cy="-3" r="2.6"/>`).join('')}</g><path d="M52-6q10 0 16 5h-18z" fill="${C.night}"/>`)}${W(p('M-6 4L-38 54H-20L28 6Z', C.valance, 0.95))}</g>`
    b += W('<rect x="80" y="306" width="100" height="76" rx="10" fill="#E8A23A" fill-opacity=".95"/>') + L(`<g fill="none" stroke="#6B4A32" stroke-width="2.6" stroke-linecap="round"><path d="M112 306v-12q0-8 8-8h20q8 0 8 8v12"/><path d="M104 306v76M156 306v76" stroke="#9A5B32" stroke-width="6"/><path d="M92 386h12M156 386h12" stroke-width="5"/></g><circle cx="130" cy="334" r="10" fill="${C.valance}"/><rect x="118" y="352" width="26" height="14" rx="2" fill="${C.night}" transform="rotate(-8 131 359)"/>`)
    return svg('0 0 600 440', defs(5, 60, 9, 33), b)
  }
  const reception = () => {
    const glass = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-44 0H44Q40 40 0 46Q-40 40-44 0Z" fill="#F5D98A" fill-opacity=".85"/><path d="M-47-10H47Q44 42 0 49Q-44 42-47-10ZM0 49V122" fill="none" stroke="#FFF6E6" stroke-width="2.6" stroke-linecap="round"/><ellipse cy="126" rx="28" ry="5" fill="none" stroke="#FFF6E6" stroke-width="2.6"/></g>`
    const candle = (x: number, h: number) => `<rect x="${x - 6}" y="${392 - h}" width="13" height="${h}" rx="3" fill="#FBF3E2"/><circle cx="${x}" cy="${376 - h}" r="22" fill="#F8C93E" fill-opacity=".3"/><path d="M${x} ${362 - h}c7 9 8 15 4 21-2 4-7 4-8 0-4-6-1-12 4-21z" fill="#F8C93E"/><ellipse cx="${x}" cy="394" rx="14" ry="4" fill="#E0B43C"/>`
    const b = S(el(300, 215, 250, 165, C.night, 0.95) + el(390, 260, 150, 100, mix(C.night, C.valance, 0.3), 0.5) + el(190, 160, 120, 80, mix(C.night, '#0c1433', 0.4), 0.6)) + stars(26, 100, 500, 60, 190, 5) + W(p('M468 78a42 42 0 1 0 34 68a34 34 0 1 1-34-68z', '#F8E6A8')) + glow(300, 350, 150, 24) + `<svg width="600" height="395" viewBox="0 0 600 395">${at(164, 376, 0.44, landmark(true))}</svg>` + houses(120, 482, [[392, 22, 32]], 31, true, 0.65) + L(glass(246, 146, -12) + glass(356, 144, 12) + line('M290 128l-8-16M310 128l8-16M300 124v-18', '#F8E6A8', 2.5) + candle(110, 92) + candle(140, 124) + candle(480, 106) + candle(510, 76) + line('M70 396Q300 384 530 396', '#E0B43C', 3))
    return svg('0 0 600 440', defs(5, 60, 9, 21), b)
  }
  const flowers = () => {
    const R = rng(5 + seed), pts = [[20, 56], [60, 44], [104, 42], [150, 52], [200, 58], [250, 72], [300, 88], [350, 112], [400, 134], [436, 152], [148, 96], [152, 134], [158, 172], [168, 210], [272, 120], [284, 164], [288, 210], [300, 254], [378, 160], [394, 204], [408, 246]]
    const b = line('M0 62C120 24 260 60 440 150M130 46C150 100 150 150 168 210M250 66C290 130 280 190 300 260M360 112C390 160 392 210 410 250', '#7E6040', 5, 0.8) + pts.map(([x, y]) => range(3).map(() => `<path transform="translate(${x} ${y}) rotate(${Math.round(R() * 360)}) scale(${f(0.9 + R() * 0.45)})" d="M0 0q16-14 36 0q-20 14-36 0z" fill="#5C8450" fill-opacity=".9"/>`).join('')).join('') + pts.map(([x, y], i) => use('r', x + R() * 12 - 6, y + R() * 12 - 6, 1.05 + R() * 0.4) + (i % 2 ? use(i % 4 === 1 ? 'm' : 'y', x + (R() < 0.5 ? -24 : 24), y + 6 + R() * 14, 0.8) : '')).join('')
    return svg('0 0 520 400', defs(5), L(b))
  }
  const garland = () => {
    const pend = (x: number) => `<path d="M${x} 84q-10 16 0 36q10-18 0-36z" fill="#4F8A4B" fill-opacity=".75"/>` + use('y', x, 52, 0.72) + use('m', x, 72, 0.6) + use('r', x, 24, 1.3)
    return svg('-24 0 1248 130', defs(5), L(range(5).map((i) => line(`M${i * 240} 24Q${i * 240 + 120} 116 ${i * 240 + 240} 24`, '#5E8C4A', 2, 0.6) + [[30, 42], [60, 56], [90, 66], [150, 66], [180, 56], [210, 42]].map(([x, y], j) => use(j % 2 ? 'm' : 'y', x + i * 240, y, 1)).join('') + use('r', i * 240 + 120, 70, 1.15)).join('') + range(6).map((i) => pend(i * 240)).join('')))
  }
  const photo = () => svg('0 0 800 600', defs(6, 90, 14, 17), `<rect width="800" height="600" fill="#F4EBDB"/>` + S(el(160, 140, 240, 180, mix(C.skyTop, '#ffffff', 0.35), 0.75) + el(620, 130, 240, 170, mix(C.skyLow, '#ffffff', 0.35), 0.8) + el(420, 330, 220, 150, mix(C.skyMid, '#ffffff', 0.3), 0.7) + el(140, 480, 240, 160, '#FBDDA0', 0.7) + el(660, 480, 240, 170, mix(C.houses[1], '#ffffff', 0.55), 0.7)), ' preserveAspectRatio="xMidYMid slice"')
  const skyline = () => {
    const lamps = range(10).map((i) => 70 + i * 140)
    const b = `<g clip-path="url(#card)"><rect width="1400" height="470" fill="${mix(C.night, '#0c1433', 0.35)}"/>` + stars(60, 20, 1380, 20, 190, 8) + glow(700, 230, 430, 60, 0.38) + at(330, 282, 1.2, landmark(true)) + houses(0, 1400, [[400, 44, 56], [440, 48, 62]], 21, true) + W(p('M-20 436H1420V480H-20Z', mix(C.night, '#080e24', 0.55))) + L(lamps.map((x) => use('L', x, 452, 0.95) + use('r', x + 28, 450, 0.7) + use('r', x + 44, 454, 0.55)).join('')) + '</g>'
    return svg('0 0 1400 470', defs(6).replace('</defs>', '<clipPath id="card"><rect width="1400" height="470" rx="28"/></clipPath></defs>'), b)
  }
  const leaf = (x: number, y: number, r: number, s: number, c = '#6b8a55') => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0q16-14 36 0q-20 14-36 0z" fill="${c}"/>`
  const petals = (n: number, d: string, c: string, o = 0.95) => range(n).map((i) => `<path d="${d}" fill="${c}" fill-opacity="${o}" transform="rotate(${f((360 / n) * i)})"/>`).join('')
  const STICK: Record<(typeof STICKER_ART)[number], () => string> = {
    olive: () => W(line('M16 104Q50 70 104 18', '#7E6040', 3.5) + [[30, 90, -80], [44, 76, 10], [48, 72, -90], [62, 58, 6], [66, 54, -88], [80, 40, 4], [84, 36, -86], [100, 22, -40]].map(([x, y, r]) => leaf(x, y, r, 0.8, r > 0 ? '#7f9a62' : '#64834f')).join('') + el(60, 84, 9, 11, '#4e4660') + el(82, 62, 9, 11, '#6d7f45') + el(38, 58, 8, 10, '#6d7f45')),
    lemon: () => W(line('M58 34Q62 20 76 14', '#7E6040', 3.5) + leaf(70, 22, 18, 1.1) + leaf(60, 30, 150, 0.95, '#7f9a62') + p('M56 34C84 30 98 54 92 76 88 92 74 100 64 104 58 108 54 106 50 102 34 96 24 78 30 58 34 44 44 36 56 34Z', '#F4CB3C') + p('M44 48C36 58 36 72 42 82 34 68 34 56 44 48Z', '#FFF3B8', 0.9)),
    grapes: () => W(line('M62 30Q60 16 72 10', '#7E6040', 4) + p('M62 28C40 6 20 22 26 40 14 46 26 60 40 52 52 58 60 44 62 28Z', '#6f8f55') + [[46, 52], [64, 50], [82, 52], [38, 68], [55, 68], [73, 68], [90, 66], [47, 84], [64, 84], [81, 83], [56, 99], [72, 99]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="10.5" fill="${i % 3 ? '#7a3f66' : '#93567c'}"/><circle cx="${x - 3}" cy="${y - 3}" r="2.6" fill="#fff" fill-opacity=".55"/>`).join('')),
    wine: () => W(p('M22 104V52q0-10 7-15V14h14v23q7 5 7 15v52z', '#3F6B45') + p('M22 60h28v24H22z', '#FBF3E2') + p('M29 18V8h14v10z', '#8A2F3E')) + L(p('M66 44h38q2 30-19 33-21-3-19-33z', '#FFFDF6', 0.7) + p('M67 54h36q-2 20-18 22-16-2-18-22z', '#A3324A') + line('M66 44h38q2 30-19 33-21-3-19-33zM85 77v24M70 103h30', '#B98852', 2.4)),
    sunflower: () => W(line('M60 60Q64 92 58 114', '#5C8450', 5) + leaf(60, 92, 20, 1) + leaf(60, 100, 160, 0.9)) + W(at(60, 48, 1, petals(14, 'M-6-14Q0-46 6-14Z', '#F2B32E') + petals(14, 'M-4-12Q0-36 4-12Z', '#F8CF55'))) + L('<circle cx="60" cy="48" r="16" fill="#6B3E1E"/><circle cx="60" cy="48" r="9" fill="#8A5A2C"/>'),
    lavender: () => W([[60, 0], [44, -12], [76, 12]].map(([x, r]) => `<g transform="rotate(${r} 60 110)">${line(`M${x} 112V50`, '#7f9a62', 3)}${range(7).map((i) => el(x - 5, 60 - i * 8, 6 - i * 0.4, 5, '#9a86c4') + el(x + 5, 56 - i * 8, 6 - i * 0.4, 5, '#7f69b0')).join('')}</g>`).join('') + p('M46 90h28v8H46z', C.valance)),
    pasta: () => W(el(60, 80, 48, 16, '#FFFBF0') + el(60, 78, 38, 11, '#efe2c8')) + L(line('M32 74q10-26 28-22 24-10 30 20M38 78q14-34 34-18 14 6 10 20M46 80q6-26 24-22M30 78q26 10 60 0', '#E9B94E', 4) + '<circle cx="50" cy="60" r="7" fill="#C8432E"/><circle cx="72" cy="66" r="6" fill="#C8432E"/>' + leaf(56, 54, -30, 0.6, '#4f8a4b')),
    lantern: () => L(use('L', 60, 104, 1.45)),
    rose: () => L(use('r', 44, 66, 1.7) + use('r', 80, 60, 1.4) + use('r', 62, 92, 1.25) + use('m', 90, 88, 0.8)),
    marigold: () => L(leaf(40, 88, 130, 1.1) + leaf(78, 86, 40, 1.1) + use('m', 46, 56, 1.7) + use('y', 82, 62, 1.35) + use('m', 64, 88, 1.2)),
    diya: () => L('<circle cx="60" cy="48" r="36" fill="#FFC766" fill-opacity=".45" filter="url(#gl)"/>') + W(p('M14 74Q60 122 106 74Q60 90 14 74Z', '#B8602A') + p('M14 74Q60 58 106 74Q60 92 14 74Z', '#8A4420') + p('M60 74C76 56 78 40 60 18 42 40 44 56 60 74Z', '#F08A1C') + p('M60 72C68 60 68 50 60 38 52 50 52 60 60 72Z', '#F8D25A')),
    kalash: () => W([-46, -22, 0, 22, 46].map((r) => `<path transform="translate(60 48) rotate(${r})" d="M0 0Q-9-20 0-38 9-20 0 0Z" fill="${r % 4 ? '#4F8A4B' : '#6b9a55'}"/>`).join('') + el(60, 28, 13, 15, '#8A5A2E') + p('M42 48H78V56Q104 68 94 92 86 110 60 110 34 110 26 92 16 68 42 56Z', '#C9952F') + p('M28 78Q60 90 92 78L91 86Q60 98 29 86Z', C.valance)),
    elephant: () => W(p('M20 96V60Q22 34 54 34 60 22 78 24 98 28 98 50 98 72 104 84 104 92 96 90 88 82 88 66 84 72 78 72V96H66V78H36V96Z', '#9AA0B4') + p('M58 32Q48 48 58 62 72 60 74 44 72 32 58 32Z', '#8389a0') + p('M28 40Q42 30 56 36L52 66H28Z', C.valance) + p('M28 60h25v6H28z', C.garlandB) + p('M88 60q10 4 12-4-2 12-13 10z', '#FFFBF0')) + L('<circle cx="86" cy="42" r="2.6" fill="#2A1B12"/><circle cx="40" cy="50" r="5" fill="' + C.garlandB + '"/>'),
    feather: () => W(line('M34 112Q50 80 62 46', '#7f9a62', 4) + el(66, 40, 24, 32, '#2f8a72') + el(66, 42, 16, 22, '#c9a53c') + el(66, 44, 11, 15, '#2a7fb0') + el(66, 47, 6, 8, '#22356b') + range(6).map((i) => line(`M${52 - i * 3} ${74 + i * 7}q-14-2-20-12M${54 - i * 3} ${74 + i * 7}q10 0 16-8`, '#4f9a7c', 2.4)).join('')),
    paisley: () => W(p('M60 108C26 106 14 74 34 52 50 34 80 38 84 14 104 44 100 104 60 108Z', C.valance) + p('M60 96C38 94 32 74 44 62 56 50 78 54 84 38 92 62 86 96 60 96Z', C.garlandB) + p('M62 84C50 84 48 74 54 68 62 62 72 64 78 56 80 72 76 84 62 84Z', C.houses[0])),
    lotus: () => W([[-64, '#e79ab4'], [64, '#e79ab4'], [-34, '#efb0c4'], [34, '#efb0c4'], [0, '#f7cad6']].map(([r, c]) => `<path transform="translate(60 88) rotate(${r})" d="M0 0C-20-14-18-48 0-66 18-48 20-14 0 0Z" fill="${c}"/>`).join('') + el(60, 92, 48, 9, '#5C8E54')),
    chai: () => W(p('M34 44H84L78 106H40Z', '#FFFDF6', 0.85) + p('M36 54H82L77 102H41Z', '#B8713A')) + L(line('M34 44H84L78 106H40Z', '#B98852', 2.6) + line('M50 34q-8-8 0-16t0-14M68 34q-8-8 0-16t0-14', '#8A6A4A', 2.6, 0.6)),
    shell: () => W(p('M60 104C40 104 34 96 34 92 14 78 10 48 28 30 40 18 80 18 92 30 110 48 106 78 86 92 86 96 80 104 60 104Z', '#F3C3AE')) + L(line('M60 96V24M52 94L36 30M68 94L84 30M46 92L20 48M74 92L100 48', '#D08A70', 3, 0.7)),
    palm: () => palm(56, 112, 74, 0.32), boat: () => W(p('M18 82H102L88 102H34Z', '#8A5A34') + p('M58 76V12Q94 44 98 76Z', '#FFFBF0') + p('M52 76V22Q26 50 22 76Z', C.drape)) + L(line('M55 82V10', '#75492A', 3) + line('M8 108q12-8 24 0t24 0 24 0 24 0', C.water, 4)),
    pine: () => W(p('M55 96h10v16H55z', '#7E6040') + p('M60 8L84 44H72L94 72H78L102 100H18L42 72H26L48 44H36Z', '#4c7a5a') + p('M60 8L70 24 60 20 50 24ZM42 72L56 66 70 70 78 72 66 60 52 60Z', '#ffffff', 0.9)),
    rings: () => W('<circle cx="46" cy="70" r="26" fill="none" stroke="#D9A93C" stroke-width="8"/><circle cx="76" cy="70" r="26" fill="none" stroke="#C48A2A" stroke-width="8"/>' + p('M34 40L40 26H52L58 40 46 52Z', '#CFE4F2')),
  }
  const sticker = (id: (typeof STICKER_ART)[number]) => svg(id === 'lantern' || id === 'diya' ? '-22 -22 164 164' : '0 0 120 120', defs(3, 60, 9, 21, 2), STICK[id]())
  return { sticker, scenes: { hero, wedding, welcome, hotel, sight, brunch, route, reception, flowers, garland, photo, skyline } }
}

/** Every picture of the set as SVG text. */
export function drawSet(k: Kit, seed = 7): Record<string, string> {
  return Object.fromEntries(Object.entries(makeKit(k, seed).scenes).map(([n, draw]) => [n, draw()]))
}

/** The stickers the AI chose (at most six, no repeats), as SVG text. */
export function drawStickers(k: Kit, ids: unknown, seed = 7): [string, string][] {
  const want = [...new Set((Array.isArray(ids) ? ids : []).filter((x): x is (typeof STICKER_ART)[number] => STICKER_ART.includes(x)))].slice(0, 6)
  for (const d of (k.build === 'european' ? ['olive', 'rose', 'wine', 'rings'] : ['marigold', 'diya', 'paisley', 'lantern']) as (typeof STICKER_ART)[number][]) if (want.length < 4 && !want.includes(d)) want.push(d)
  const kit = makeKit(k, seed)
  return want.map((id) => [id, kit.sticker(id)])
}
