'use client'
import { memo } from 'react'
import { type NodeProps } from '@xyflow/react'
import { useBoard } from '../ctx'
import type { PaletteData } from '../types'

function Palette({ data }: NodeProps) {
  const d = data as unknown as PaletteData
  const { toast } = useBoard()
  const copy = (hex: string) => { navigator.clipboard?.writeText(hex).then(() => toast(`Copied ${hex}`), () => toast(hex)) }
  return (
    <div className="mb-card mb-palette" style={{ transform: `rotate(${d.rotation}deg)` }}>
      {d.swatches.map((s, i) => (
        <button key={i} type="button" className="mb-sw nodrag" onClick={() => copy(s.hex)} title={`${s.name} ${s.hex} (click to copy)`}>
          <span className="mb-chip" style={{ background: s.hex }} />
          <span className="mb-sw-name">{s.name}</span>
        </button>
      ))}
    </div>
  )
}
export default memo(Palette)
