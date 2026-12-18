'use client'
import { memo, useState } from 'react'
import { NodeResizer, type NodeProps } from '@xyflow/react'
import { useBoard } from '../ctx'
import type { PolaroidData } from '../types'

function Polaroid({ id, data, selected }: NodeProps) {
  const d = data as unknown as PolaroidData
  const { update, readOnly } = useBoard()
  const [editing, setEditing] = useState(false)
  return (
    <>
      <NodeResizer isVisible={!!selected && !readOnly} keepAspectRatio minWidth={120} minHeight={140} lineClassName="mb-rs-line" handleClassName="mb-rs-handle" onResizeEnd={() => update(id, {}, true)} />
      <div className="mb-card mb-polaroid" style={{ transform: `rotate(${d.rotation}deg)` }}>
        <div className="mb-photo">
          {d.src && <img src={d.src} alt={d.caption} draggable={false} />}
          {d.loading && <div className="mb-loading"><span className="mb-spin" /></div>}
          {d.ai && !d.loading && <span className="mb-badge">AI CREATED</span>}
        </div>
        <div className="mb-caption" onDoubleClick={() => !readOnly && setEditing(true)} title={readOnly ? undefined : 'Double-click to edit'}>
          {editing ? (
            <input
              className="nodrag nowheel" autoFocus defaultValue={d.caption}
              onBlur={(e) => { update(id, { caption: e.target.value }, true); setEditing(false) }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur() }}
            />
          ) : (d.caption || <span className="mb-dim">&nbsp;</span>)}
        </div>
      </div>
    </>
  )
}
export default memo(Polaroid)
