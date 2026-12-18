'use client'
import { memo } from 'react'
import { NodeResizer, type NodeProps } from '@xyflow/react'
import { useBoard } from '../ctx'
import type { MarkData, MarkKind } from '../types'

export const MARK_PATHS: Record<MarkKind, JSX.Element> = {
  flower: <g><ellipse cx="50" cy="24" rx="9" ry="22" /><ellipse cx="50" cy="76" rx="9" ry="22" /><ellipse cx="24" cy="50" rx="22" ry="9" /><ellipse cx="76" cy="50" rx="22" ry="9" /></g>,
  star: <path d="M50 8 L60 38 L92 40 L66 58 L75 90 L50 71 L25 90 L34 58 L8 40 L40 38 Z" />,
  heart: <path d="M50 88 C10 58 6 30 26 20 C38 14 47 22 50 30 C53 22 62 14 74 20 C94 30 90 58 50 88 Z" />,
  leaf: <g><path d="M18 82 C10 40 40 14 86 14 C88 58 62 86 18 82 Z" /><path d="M18 82 L62 38" /></g>,
}

function Mark({ id, data, selected }: NodeProps) {
  const d = data as unknown as MarkData
  const { update, readOnly } = useBoard()
  return (
    <>
      <NodeResizer isVisible={!!selected && !readOnly} keepAspectRatio minWidth={40} minHeight={40} lineClassName="mb-rs-line" handleClassName="mb-rs-handle" onResizeEnd={() => update(id, {}, true)} />
      <svg className="mb-mark" viewBox="0 0 100 100" fill="none" stroke={d.color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${d.rotation ?? 0}deg)` }}>
        {MARK_PATHS[d.kind]}
      </svg>
    </>
  )
}
export default memo(Mark)
