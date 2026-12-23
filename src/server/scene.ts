/**
 * Paints a watercolour picture from a short SCENE description (a palette and a list of layers such as a fort, a lotus pond or a row of marigolds).
 * The AI only chooses what is in the picture, where and in which colours; the shapes themselves are drawn here, with the same paint, wash and line
 * filters as the Watercolour pictures, so every picture comes out clean and in the same style (free-hand SVG from the model came out as blobs).
 *
 * Positions are percents of the picture: x across, y down. Things that stand on the ground are anchored at their bottom centre (x, y).
 * Sizes: s is the width as a percent of the picture, h a height as a percent of the picture height.
 */
export interface Layer { kind: string; x?: number; y?: number; s?: number; h?: number; c?: string; c2?: string; n?: number; seed?: number }
export interface Scene { palette?: { sky?: string; glow?: string; ground?: string; water?: string; accent?: string; accent2?: string }; layers?: Layer[] }

export const KINDS = ['sun', 'moon', 'cloud', 'stars', 'birds', 'ground', 'water', 'hills', 'fort', 'palace', 'monument', 'temple', 'mandap', 'houses', 'arches', 'tree', 'lotus', 'pads', 'kalash', 'diya', 'rangoli', 'marigolds', 'stem', 'garland', 'toran', 'boat', 'jharokha'] as const

const HEX = /^#[0-9a-f]{6}$/i
const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
const rnd = (seed: number) => { let a = (seed || 1) >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296 } }
const f = (n: number) => Math.round(n * 10) / 10

/** `ratio` is height / width of the picture it replaces, so a new picture has the same shape (and so the same size on the page) as the one before. */
export function renderScene(scene: Scene, ratio: number, defs: string): string {
  const W = 600, H = Math.round(W * Math.min(1.6, Math.max(0.5, ratio)))
  const portrait = H > W
  const P = scene.palette ?? {}
  const col = (v: unknown, d: string) => (typeof v === 'string' && HEX.test(v) ? v : d)
  const sky = col(P.sky, '#F9D9C6'), glow = col(P.glow, '#F7C25A'), ground = col(P.ground, '#EFD6B6'), water = col(P.water, '#6FB8B4'), acc = col(P.accent, '#E8548F'), acc2 = col(P.accent2, '#F4A51C')
  const out: string[] = []
  const w = (s: string) => `<g filter="url(#w)">${s}</g>`
  const l = (s: string) => `<g filter="url(#l)">${s}</g>`
  const mg = (x: number, y: number, s = 1) => `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})"><use href="#m"></use></g>`
  const leaf = (x: number, y: number, rot: number, s: number, fill = '#2F6F48', op = '.62') => `<use href="#f" transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})" fill="${fill}" fill-opacity="${op}"></use>`
  const arch = (x: number, y: number, aw: number, ah: number) => `M${f(x)} ${f(y)}V${f(y - ah * 0.5)}Q${f(x)} ${f(y - ah * 0.85)} ${f(x + aw / 2)} ${f(y - ah)}Q${f(x + aw)} ${f(y - ah * 0.85)} ${f(x + aw)} ${f(y - ah * 0.5)}V${f(y)}Z`
  const dome = (cx: number, y: number, r: number) => `M${f(cx - r)} ${f(y)}C${f(cx - r)} ${f(y - r * 1.05)} ${f(cx - r * 0.35)} ${f(y - r * 1.3)} ${f(cx)} ${f(y - r * 1.5)}C${f(cx + r * 0.35)} ${f(y - r * 1.3)} ${f(cx + r)} ${f(y - r * 1.05)} ${f(cx + r)} ${f(y)}Z`

  // soft sky behind everything
  out.push(`<g filter="url(#s)"><ellipse cx="${W / 2}" cy="${H * 0.38}" rx="${W * 0.43}" ry="${H * (portrait ? 0.3 : 0.27)}" fill="${sky}" fill-opacity=".85"></ellipse><ellipse cx="${W / 2}" cy="${H * 0.56}" rx="${W * 0.4}" ry="${H * 0.12}" fill="${glow}" fill-opacity=".3"></ellipse><ellipse cx="${W * 0.28}" cy="${H * 0.2}" rx="${W * 0.18}" ry="${H * 0.08}" fill="#ffffff" fill-opacity=".5"></ellipse></g>`)

  for (const L of (scene.layers ?? []).slice(0, 40)) {
    const k = String(L.kind)
    const X = (num(L.x, -20, 120, 50) / 100) * W, Y = (num(L.y, -20, 120, 70) / 100) * H
    const S = (num(L.s, 1, 140, 30) / 100) * W
    const HH = (num(L.h, 1, 100, 20) / 100) * H
    const c = (d: string) => col(L.c, d), c2 = (d: string) => col(L.c2, d)
    const r = rnd(num(L.seed, 0, 99999, 7))
    const n = Math.round(num(L.n, 1, 14, 5))
    switch (k) {
      case 'sun': out.push(w(`<circle cx="${f(X)}" cy="${f(Y)}" r="${f(S / 2)}" fill="${c(glow)}" fill-opacity=".62"></circle>`)); break
      case 'moon': out.push(w(`<path d="M${f(X)} ${f(Y - S / 2)}A${f(S / 2)} ${f(S / 2)} 0 1 0 ${f(X + S / 2)} ${f(Y + S * 0.2)}A${f(S * 0.4)} ${f(S * 0.4)} 0 1 1 ${f(X)} ${f(Y - S / 2)}Z" fill="${c('#F8E7B0')}" fill-opacity=".9"></path>`)); break
      case 'cloud': out.push(`<g filter="url(#s)"><ellipse cx="${f(X)}" cy="${f(Y)}" rx="${f(S / 2)}" ry="${f(S * 0.12)}" fill="#fff" fill-opacity=".75"></ellipse><ellipse cx="${f(X + S * 0.18)}" cy="${f(Y - S * 0.06)}" rx="${f(S * 0.28)}" ry="${f(S * 0.1)}" fill="#fff" fill-opacity=".7"></ellipse></g>`); break
      case 'stars': out.push(l(Array.from({ length: n * 3 }, () => `<circle cx="${f(r() * W)}" cy="${f(Y * r())}" r="${f(1.2 + r() * 2)}" fill="#FFF3C4" fill-opacity=".9"></circle>`).join(''))); break
      case 'birds': out.push(`<g filter="url(#l)" fill="none" stroke="#6B4A32" stroke-width="2.5" stroke-opacity=".6" stroke-linecap="round">${Array.from({ length: Math.min(n, 5) }, (_, i) => `<path d="M${f(X + i * 34)} ${f(Y - (i % 2) * 20)}q9-9 17 0q8-9 17 0"></path>`).join('')}</g>`); break
      case 'ground': {
        out.push(w(`<path d="M-10 ${f(Y)}C${W * 0.25} ${f(Y - 12)} ${W * 0.6} ${f(Y + 10)} ${W + 10} ${f(Y - 6)}V${H + 10}H-10Z" fill="${c(ground)}" fill-opacity=".95"></path><path d="M-10 ${f(Y + (H - Y) * 0.45)}C${W * 0.3} ${f(Y + (H - Y) * 0.3)} ${W * 0.6} ${f(Y + (H - Y) * 0.55)} ${W + 10} ${f(Y + (H - Y) * 0.4)}V${H + 10}H-10Z" fill="${c2('#D9A27A')}" fill-opacity=".3"></path>`))
        break
      }
      case 'water': {
        const hh = Math.max(HH, 20)
        out.push(w(`<path d="M-10 ${f(Y)}H${W + 10}V${f(Y + hh)}H-10Z" fill="${c(water)}" fill-opacity=".58"></path><path d="M-10 ${f(Y)}H${W + 10}V${f(Y + hh * 0.18)}H-10Z" fill="${c2('#E78F7A')}" fill-opacity=".3"></path>`))
        out.push(`<g filter="url(#l)" fill="none" stroke="#FCE3C0" stroke-width="3" stroke-opacity=".8" stroke-linecap="round">${Array.from({ length: 5 }, (_, i) => `<path d="M${f(W * (0.12 + i * 0.17))} ${f(Y + hh * (0.25 + (i % 3) * 0.2))}h${f(40 + r() * 50)}"></path>`).join('')}</g>`); break
      }
      case 'hills': {
        const nn = Math.max(2, n); let d = ''
        for (let i = 0; i < nn; i++) { const cx = (i + 0.5) * (W / nn) + (r() - 0.5) * 40, hh = HH * (0.55 + r() * 0.6), ww = (W / nn) * (0.9 + r() * 0.6); d += `M${f(cx - ww)} ${f(Y)}Q${f(cx - ww * 0.2)} ${f(Y - hh * 1.2)} ${f(cx)} ${f(Y - hh)}Q${f(cx + ww * 0.3)} ${f(Y - hh * 1.1)} ${f(cx + ww)} ${f(Y)}Z` }
        out.push(w(`<path d="${d}" fill="${c('#D9A27A')}" fill-opacity=".72"></path>`)); break
      }
      case 'fort': {
        const bw = S, bh = S * 0.3, col1 = c('#E7B08A'), col2 = c2('#C98568'), x0 = X - bw / 2
        let d = `<path d="M${f(x0)} ${f(Y)}V${f(Y - bh)}H${f(x0 + bw)}V${f(Y)}Z" fill="${col1}" fill-opacity=".97"></path>`
        for (let i = 0; i < 14; i++) d += `<rect x="${f(x0 + i * (bw / 14) + 1)}" y="${f(Y - bh - 7)}" width="${f(bw / 14 - 3)}" height="8" fill="${col1}" fill-opacity=".97"></rect>`
        for (const tx of [x0 + bw * 0.14, x0 + bw * 0.86]) d += `<path d="M${f(tx - bw * 0.07)} ${f(Y)}V${f(Y - bh * 1.7)}H${f(tx + bw * 0.07)}V${f(Y)}Z" fill="${col1}"></path><path d="${dome(tx, Y - bh * 1.7, bw * 0.08)}" fill="${c2('#F6E2CF')}"></path><path d="M${f(tx - bw * 0.03)} ${f(Y - bh * 1.2)}V${f(Y - bh * 1.4)}h${f(bw * 0.06)}V${f(Y - bh * 1.2)}Z" fill="${col2}" fill-opacity=".7"></path>`
        d += `<path d="${arch(X - bw * 0.09, Y, bw * 0.18, bh * 0.85)}" fill="${col2}" fill-opacity=".85"></path>`
        for (const wx of [0.3, 0.42, 0.58, 0.7]) d += `<path d="${arch(x0 + bw * wx - 6, Y - bh * 0.35, 12, 24)}" fill="${col2}" fill-opacity=".55"></path>`
        d += `<path d="M${f(x0)} ${f(Y - bh * 0.62)}H${f(x0 + bw)}" stroke="${col2}" stroke-width="3" stroke-opacity=".5"></path>`
        out.push(w(d)); break
      }
      case 'palace': {
        const bw = S, bh = S * 0.3, x0 = X - bw / 2, col1 = c('#F2C3B2'), col2 = c2('#7DB5B0'), nn = Math.max(3, n)
        let d = `<path d="M${f(x0)} ${f(Y)}V${f(Y - bh)}H${f(x0 + bw)}V${f(Y)}Z" fill="${col1}" fill-opacity=".96"></path><path d="M${f(x0)} ${f(Y - bh)}H${f(x0 + bw)}V${f(Y - bh + 9)}H${f(x0)}Z" fill="#D58A6F" fill-opacity=".55"></path>`
        const aw = (bw * 0.84) / nn
        for (let i = 0; i < nn; i++) d += `<path d="${arch(x0 + bw * 0.08 + i * aw + 3, Y, aw - 6, bh * 0.7)}" fill="${col2}" fill-opacity=".72"></path>`
        for (const dx of [0.14, 0.5, 0.86]) { const rr = dx === 0.5 ? bw * 0.09 : bw * 0.06; d += `<path d="${dome(x0 + bw * dx, Y - bh, rr)}" fill="#FFF3DC" fill-opacity=".97"></path><path d="M${f(x0 + bw * dx - rr - 3)} ${f(Y - bh)}H${f(x0 + bw * dx + rr + 3)}v7H${f(x0 + bw * dx - rr - 3)}Z" fill="#D9B46A"></path>` }
        out.push(w(d)); break
      }
      case 'monument': {
        const bw = S, bh = S * 0.34, x0 = X - bw / 2
        let d = `<path d="M${f(x0 - bw * 0.04)} ${f(Y)}H${f(x0 + bw * 1.04)}V${f(Y - bh * 0.1)}H${f(x0 - bw * 0.04)}Z" fill="#F1E3D0"></path><path d="M${f(x0 + bw * 0.15)} ${f(Y - bh * 0.1)}V${f(Y - bh * 0.6)}H${f(x0 + bw * 0.85)}V${f(Y - bh * 0.1)}Z" fill="${c('#FFF6E8')}"></path><path d="${dome(X, Y - bh * 0.6, bw * 0.19)}" fill="#FFFDF6"></path><path d="${dome(x0 + bw * 0.3, Y - bh * 0.6, bw * 0.07)}" fill="#FFFDF6"></path><path d="${dome(x0 + bw * 0.7, Y - bh * 0.6, bw * 0.07)}" fill="#FFFDF6"></path><path d="${arch(X - bw * 0.1, Y - bh * 0.1, bw * 0.2, bh * 0.45)}" fill="${c2('#C9B596')}" fill-opacity=".7"></path>`
        for (const mx of [x0 + bw * 0.04, x0 + bw * 0.96]) d += `<path d="M${f(mx - 7)} ${f(Y - bh * 0.1)}V${f(Y - bh * 0.95)}H${f(mx + 7)}V${f(Y - bh * 0.1)}Z" fill="#FFF6E8"></path><path d="${dome(mx, Y - bh * 0.95, 10)}" fill="#FFFDF6"></path>`
        out.push(w(d)); break
      }
      case 'temple': {
        const bw = S * 0.6, bh = S * 0.35, x0 = X - bw / 2, col1 = c('#F3C9B4'), col2 = c2('#E7A98F')
        out.push(w(`<path d="M${f(x0)} ${f(Y)}V${f(Y - bh * 0.45)}H${f(x0 + bw)}V${f(Y)}Z" fill="${col1}"></path><path d="M${f(x0 - bw * 0.04)} ${f(Y - bh * 0.45)}C${f(x0 + bw * 0.04)} ${f(Y - bh * 0.9)} ${f(x0 + bw * 0.3)} ${f(Y - bh * 1.3)} ${f(X)} ${f(Y - bh * 1.9)}C${f(x0 + bw * 0.7)} ${f(Y - bh * 1.3)} ${f(x0 + bw * 0.96)} ${f(Y - bh * 0.9)} ${f(x0 + bw * 1.04)} ${f(Y - bh * 0.45)}Z" fill="${col2}"></path><path d="${arch(X - bw * 0.16, Y, bw * 0.32, bh * 0.4)}" fill="#8A4A32" fill-opacity=".72"></path><path d="M${f(X)} ${f(Y - bh * 1.9)}v-18M${f(X - 6)} ${f(Y - bh * 1.9 - 18)}h12" stroke="#C9A24A" stroke-width="3"></path><path d="M${f(x0 + bw * 0.12)} ${f(Y - bh * 0.85)}h${f(bw * 0.76)}M${f(x0 + bw * 0.25)} ${f(Y - bh * 1.15)}h${f(bw * 0.5)}" stroke="#C98568" stroke-width="3" stroke-opacity=".6"></path>`)); break
      }
      case 'mandap': {
        const bw = S, bh = S * 0.8, x0 = X - bw / 2
        out.push(w(`<path d="M${f(x0 + bw * 0.2)} ${f(Y - bh * 0.7)}h6v${f(bh * 0.7)}h-6zM${f(x0 + bw * 0.8 - 6)} ${f(Y - bh * 0.7)}h6v${f(bh * 0.7)}h-6z" fill="#C49C54" fill-opacity=".9"></path><path d="M${f(x0)} ${f(Y - bh * 0.72)}Q${f(X)} ${f(Y - bh * 1.28)} ${f(x0 + bw)} ${f(Y - bh * 0.72)}Q${f(X)} ${f(Y - bh * 0.9)} ${f(x0)} ${f(Y - bh * 0.72)}Z" fill="#FFF3DC" fill-opacity=".97"></path><path d="M${f(x0 + bw * 0.04)} ${f(Y - bh * 0.7)}h9v${f(bh * 0.7)}h-9zM${f(x0 + bw * 0.96 - 9)} ${f(Y - bh * 0.7)}h9v${f(bh * 0.7)}h-9z" fill="#D9B46A" fill-opacity=".97"></path><path d="M${f(x0 + bw * 0.08)} ${f(Y - bh * 0.7)}C${f(x0 + bw * 0.2)} ${f(Y - bh * 0.5)} ${f(x0 + bw * 0.18)} ${f(Y - bh * 0.2)} ${f(x0 + bw * 0.1)} ${f(Y - bh * 0.02)}C${f(x0 + bw * 0.04)} ${f(Y - bh * 0.3)} ${f(x0 + bw * 0.04)} ${f(Y - bh * 0.5)} ${f(x0 + bw * 0.08)} ${f(Y - bh * 0.7)}ZM${f(x0 + bw * 0.92)} ${f(Y - bh * 0.7)}C${f(x0 + bw * 0.8)} ${f(Y - bh * 0.5)} ${f(x0 + bw * 0.82)} ${f(Y - bh * 0.2)} ${f(x0 + bw * 0.9)} ${f(Y - bh * 0.02)}C${f(x0 + bw * 0.96)} ${f(Y - bh * 0.3)} ${f(x0 + bw * 0.96)} ${f(Y - bh * 0.5)} ${f(x0 + bw * 0.92)} ${f(Y - bh * 0.7)}Z" fill="${c(acc)}" fill-opacity=".5"></path>`))
        let g = ''
        for (let i = 0; i <= 8; i++) { const t = i / 8; g += mg(x0 + bw * 0.04 + bw * 0.92 * t, Y - bh * 0.72 + Math.sin(t * Math.PI) * bh * 0.1, 0.55) }
        out.push(l(g)); break
      }
      case 'houses': {
        const nn = Math.max(4, n * 2); let d = ''
        const base = c('#5E94C9'), alt = c2('#8DB8E0')
        for (let i = 0; i < nn; i++) { const hw = S / nn * (1.4 + r() * 0.6), hx = X - S / 2 + (i / nn) * S, hh = HH * (0.5 + r() * 0.8), hy = Y - (i % 2) * 6; d += `<rect x="${f(hx)}" y="${f(hy - hh)}" width="${f(hw)}" height="${f(hh)}" fill="${i % 3 === 0 ? alt : base}" fill-opacity=".92"></rect><path d="${arch(hx + hw * 0.35, hy, hw * 0.3, hh * 0.35)}" fill="#fff" fill-opacity=".5"></path><rect x="${f(hx + hw * 0.15)}" y="${f(hy - hh * 0.8)}" width="${f(hw * 0.22)}" height="${f(hh * 0.16)}" fill="#fff" fill-opacity=".5"></rect>` }
        out.push(w(d)); break
      }
      case 'arches': {
        const hh = Math.max(HH, 40), nn = Math.max(3, n + 1), aw = W / nn
        out.push(w(`<path d="M-10 ${f(Y)}H${W + 10}V${f(Y - hh)}H-10Z" fill="${c('#EBC1AA')}" fill-opacity=".75"></path>` + Array.from({ length: nn }, (_, i) => `<path d="${arch(i * aw + aw * 0.12, Y, aw * 0.76, hh * 0.85)}" fill="${c2('#F8E1CF')}" fill-opacity=".85"></path>`).join(''))); break
      }
      case 'tree': {
        const th = Math.max(HH, 25)
        if (n % 3 === 0) { out.push(w(`<path d="M${f(X)} ${f(Y)}c-14-${f(th * 0.3)}-12-${f(th * 0.7)} 0-${f(th)} 12 ${f(th * 0.3)} 14 ${f(th * 0.7)} 0 ${f(th)}z" fill="${c('#3E7A4C')}" fill-opacity=".78"></path>`)) }
        else if (n % 3 === 1) { out.push(w(`<path d="M${f(X)} ${f(Y)}C${f(X + 6)} ${f(Y - th * 0.5)} ${f(X - 4)} ${f(Y - th * 0.8)} ${f(X)} ${f(Y - th)}" stroke="#9A7650" stroke-width="7" fill="none" stroke-opacity=".8"></path><g fill="${c('#2F6F48')}" fill-opacity=".62">${[-60, -20, 20, 60, -100].map((a) => leaf(X, Y - th, a, 0.5)).join('')}</g>`)) }
        else { out.push(w(`<path d="M${f(X)} ${f(Y)}V${f(Y - th * 0.5)}" stroke="#8A6A4A" stroke-width="8" stroke-opacity=".8"></path><circle cx="${f(X)}" cy="${f(Y - th * 0.7)}" r="${f(th * 0.3)}" fill="${c('#4F8F52')}" fill-opacity=".7"></circle><circle cx="${f(X - th * 0.25)}" cy="${f(Y - th * 0.55)}" r="${f(th * 0.22)}" fill="${c('#5E9C58')}" fill-opacity=".7"></circle><circle cx="${f(X + th * 0.25)}" cy="${f(Y - th * 0.55)}" r="${f(th * 0.22)}" fill="${c('#5E9C58')}" fill-opacity=".7"></circle>`)) }
        break
      }
      case 'lotus': {
        const sc = S / 100, petals = [[-62, '#F2A2C0'], [62, '#F2A2C0'], [-32, '#EB7FA8'], [32, '#EB7FA8'], [0, '#F6B8D0']].map(([a, cc]) => `<path d="M0 0C-16 -10 -16 -34 0 -50 16 -34 16 -10 0 0Z" transform="rotate(${a})" fill="${n === 99 ? cc : (a as number) % 2 === 0 ? c(cc as string) : cc}" fill-opacity=".85"></path>`).join('')
        out.push(w(`<g transform="translate(${f(X)} ${f(Y)}) scale(${f(sc * 1.6)})">${petals}<ellipse cx="0" cy="-8" rx="6" ry="4" fill="#F4C84A"></ellipse></g>`)); break
      }
      case 'pads': out.push(w(`<g fill="${c('#3E8A55')}" fill-opacity=".65">${Array.from({ length: n }, () => `<ellipse cx="${f(X + (r() - 0.5) * S)}" cy="${f(Y + (r() - 0.5) * HH)}" rx="${f(26 + r() * 22)}" ry="${f(9 + r() * 6)}"></ellipse>`).join('')}</g>`)); break
      case 'kalash': {
        const s = S / 60
        out.push(`<g transform="translate(${f(X)} ${f(Y)}) scale(${f(s)})"><g filter="url(#w)"><path d="M-22 0C-30 -30 -22 -52 -10 -58H10C22 -52 30 -30 22 0Z" fill="${c('#D9A441')}" fill-opacity=".95"></path><path d="M-26 -8C-8 -2 8 -2 26 -8V0H-26Z" fill="#B07A1E" fill-opacity=".6"></path><path d="M-14 -58C-34 -72 -30 -88 -12 -82 -20 -70 -14 -64 -14 -58ZM14 -58C34 -72 30 -88 12 -82 20 -70 14 -64 14 -58ZM0 -60C-8 -78 0 -92 0 -92 8 -78 0 -60 0 -60Z" fill="#2F8F55" fill-opacity=".8"></path><ellipse cx="0" cy="-90" rx="13" ry="15" fill="#9A6A2E" fill-opacity=".95"></ellipse></g><g filter="url(#l)"><circle cx="0" cy="-34" r="5" fill="${acc}" fill-opacity=".85"></circle><path d="M-18 -22h36" stroke="${acc2}" stroke-width="3" stroke-opacity=".7"></path></g></g>`); break
      }
      case 'diya': out.push(`<g transform="translate(${f(X)} ${f(Y)}) scale(${f(S / 36)})" filter="url(#l)"><path d="M-18 0Q0 20 18 0Q0 6 -18 0Z" fill="#B8602A" fill-opacity=".95"></path><path d="M0 -4C9 -14 10 -22 0 -34 -10 -22 -9 -14 0 -4Z" fill="#F08A1C"></path><path d="M0 -6C4 -12 4 -17 0 -23 -4 -17 -4 -12 0 -6Z" fill="#F8D25A"></path></g>`); break
      case 'rangoli': {
        const R = S / 2, cols = [acc, acc2, '#2F9E8F', '#7C4DA0']
        out.push(`<g transform="translate(${f(X)} ${f(Y)}) scale(1 .6)" filter="url(#l)">${Array.from({ length: 8 }, (_, i) => `<ellipse cx="0" cy="${f(-R * 0.62)}" rx="${f(R * 0.17)}" ry="${f(R * 0.34)}" transform="rotate(${i * 45})" fill="${cols[i % 4]}" fill-opacity=".75"></ellipse>`).join('')}${Array.from({ length: 8 }, (_, i) => `<circle cx="0" cy="${f(-R * 1.05)}" r="${f(R * 0.07)}" transform="rotate(${i * 45 + 22})" fill="#F8F1DC" fill-opacity=".9"></circle>`).join('')}<circle r="${f(R * 0.22)}" fill="#F8F1DC" fill-opacity=".9"></circle><circle r="${f(R * 0.1)}" fill="${acc}" fill-opacity=".85"></circle></g>`); break
      }
      case 'marigolds': {
        const sp = S / 2, nn = Math.max(5, n * 2)
        out.push(`<g filter="url(#w)">${Array.from({ length: 4 }, (_, i) => leaf(X + (r() - 0.5) * sp, Y + sp * 0.4, -120 + i * 20, S / 200)).join('')}</g><g filter="url(#l)">${Array.from({ length: nn }, () => mg(X + (r() - 0.5) * sp * 1.6, Y + (r() - 0.6) * sp, (S / 80) * (0.8 + r() * 0.35))).join('')}${Array.from({ length: Math.max(3, n) }, () => `<circle cx="${f(X + (r() - 0.5) * sp * 1.6)}" cy="${f(Y + (r() - 0.6) * sp)}" r="${f(S / 16)}" fill="${acc}" fill-opacity=".8"></circle>`).join('')}</g>`); break
      }
      case 'stem': {
        const hh = Math.max(HH, 20)
        out.push(`<g filter="url(#w)" fill="none" stroke="#5E8C4A" stroke-opacity=".75" stroke-linecap="round"><path d="M${f(X)} ${f(Y)}C${f(X + 14)} ${f(Y - hh * 0.4)} ${f(X - 10)} ${f(Y - hh * 0.7)} ${f(X)} ${f(Y - hh)}" stroke-width="${f(S / 7)}"></path></g>`)
        out.push(`<g filter="url(#l)">${Array.from({ length: 8 }, () => mg(X + (r() - 0.5) * S, Y - hh + (r() - 0.5) * S * 0.8, (S / 60) * (0.8 + r() * 0.4))).join('')}${Array.from({ length: 3 }, () => `<circle cx="${f(X + (r() - 0.5) * S)}" cy="${f(Y - hh + (r() - 0.5) * S * 0.7)}" r="${f(S / 14)}" fill="${acc}" fill-opacity=".8"></circle>`).join('')}</g>`); break
      }
      case 'garland': {
        const x1 = X - S / 2, x2 = X + S / 2, nn = Math.max(8, n * 3)
        out.push(l(Array.from({ length: nn + 1 }, (_, i) => { const t = i / nn; return mg(x1 + (x2 - x1) * t, Y + Math.sin(t * Math.PI) * HH, 0.6) }).join(''))); break
      }
      case 'toran': {
        const x1 = X - S / 2, x2 = X + S / 2, nn = Math.max(6, n * 2), cols = [acc, acc2, '#2F9E8F', '#E27A10']
        let d = `<g filter="url(#l)" fill="none" stroke="#9A7650" stroke-width="2" stroke-opacity=".7"><path d="M${f(x1)} ${f(Y)}Q${f(X)} ${f(Y + 28)} ${f(x2)} ${f(Y)}"></path></g><g filter="url(#w)">`
        for (let i = 0; i < nn; i++) { const t = (i + 0.5) / nn, x = x1 + (x2 - x1) * t, y = Y + 2 * (1 - t) * t * 28; d += `<path d="M${f(x - 11)} ${f(y)}L${f(x + 11)} ${f(y)}L${f(x)} ${f(y + 30)}Z" fill="${cols[i % 4]}" fill-opacity=".8"></path>` }
        out.push(d + '</g>'); break
      }
      case 'boat': {
        const s = S / 100
        out.push(w(`<g transform="translate(${f(X)} ${f(Y)}) scale(${f(s)})"><path d="M-60 0Q0 26 60 0L48 -14H-48Z" fill="${c('#B8602A')}" fill-opacity=".92"></path><path d="M-30 -14V-44Q0 -62 30 -44V-14Z" fill="${c2('#F6E2CF')}" fill-opacity=".95"></path><path d="M-30 -44Q0 -62 30 -44" stroke="${acc}" stroke-width="5" fill="none"></path></g>`)); break
      }
      case 'jharokha': {
        const bw = S, bh = S * 1.1, x0 = X - bw / 2
        out.push(w(`<path d="M${f(x0)} ${f(Y)}V${f(Y - bh * 0.7)}H${f(x0 + bw)}V${f(Y)}Z" fill="${c('#E9B79B')}"></path><path d="${arch(x0 + bw * 0.18, Y - bh * 0.05, bw * 0.64, bh * 0.55)}" fill="${c2('#7DB5B0')}" fill-opacity=".8"></path><path d="${dome(X, Y - bh * 0.7, bw * 0.4)}" fill="#FFF3DC"></path><path d="M${f(x0 - 6)} ${f(Y - bh * 0.7)}H${f(x0 + bw + 6)}v7H${f(x0 - 6)}Z" fill="#D9B46A"></path>`)); break
      }
      default: break
    }
  }
  const body = out.join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">\n${defs}\n${body}\n</svg>\n`
}
