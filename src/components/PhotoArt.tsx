/** Themed placeholder "photos" (SVG) so the preview never shows broken images. Uploaded photos are data URLs. */
export function PhotoArt({ src }: { src: string }) {
  if (src.startsWith('data:') || src.startsWith('http') || src.startsWith('/')) {
    return <img className="photo-img" src={src} alt="" />
  }
  return (
    <svg className="photo-art" viewBox="0 0 400 480" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id={`g-${src}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--bg2)" />
          <stop offset="1" stopColor="var(--bg)" />
        </linearGradient>
      </defs>
      <rect width="400" height="480" fill={`url(#g-${src})`} />
      {src === 'arch' && (
        <g fill="none" stroke="var(--accent)" strokeWidth="2">
          <path d="M110 440V220a90 90 0 0 1 180 0v220z" />
          <path d="M130 440V222a70 70 0 0 1 140 0v218z" opacity=".6" />
          <path d="M200 120l12 12-12 12-12-12z" fill="var(--accent)" />
          <path d="M60 440h280" />
        </g>
      )}
      {src === 'sea' && (
        <g>
          <circle cx="200" cy="250" r="64" fill="var(--accent)" opacity=".7" />
          <rect y="300" width="400" height="180" fill="var(--accent)" opacity=".35" />
          <g stroke="var(--ink)" strokeWidth="2" opacity=".35">
            <path d="M120 340h160M150 365h100M170 390h60" />
          </g>
        </g>
      )}
      {src === 'mandala' && (
        <g fill="none" stroke="var(--accent)" strokeWidth="1.5" transform="translate(200 240)">
          {[30, 60, 90, 120, 150].map((r) => (
            <circle key={r} r={r} opacity={1 - r / 220} />
          ))}
          {Array.from({ length: 16 }).map((_, i) => (
            <line key={i} x1="0" y1="-30" x2="0" y2="-150" transform={`rotate(${i * 22.5})`} opacity=".6" />
          ))}
        </g>
      )}
      {src === 'marigold' && (
        <g fill="var(--accent)">
          {Array.from({ length: 5 }).map((_, r) =>
            Array.from({ length: 4 }).map((_, c) => (
              <g key={`${r}${c}`} transform={`translate(${70 + c * 86 + (r % 2) * 40} ${80 + r * 80})`} opacity={0.55 + ((r + c) % 3) * 0.15}>
                {Array.from({ length: 8 }).map((_, k) => (
                  <ellipse key={k} rx="6" ry="16" cy="-12" transform={`rotate(${k * 45})`} />
                ))}
                <circle r="6" fill="var(--bg)" />
              </g>
            )),
          )}
        </g>
      )}
    </svg>
  )
}
