'use client'
import { memo, useEffect, useState } from 'react'
import { NodeResizer, type NodeProps } from '@xyflow/react'
import { useBoard } from '../ctx'
import type { NoteData } from '../types'

function Note({ id, data, selected }: NodeProps) {
  const d = data as unknown as NoteData
  const { update, readOnly } = useBoard()
  const [editing, setEditing] = useState(false)
  useEffect(() => { if (d.autoEdit && !readOnly) { setEditing(true); update(id, { autoEdit: false }) } }, [d.autoEdit]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <NodeResizer isVisible={!!selected && !readOnly} minWidth={90} minHeight={50} lineClassName="mb-rs-line" handleClassName="mb-rs-handle" onResizeEnd={() => update(id, {}, true)} />
      <div className={`mb-card mb-note mb-note-${d.variant}`} style={{ transform: `rotate(${d.rotation}deg)` }} onDoubleClick={() => !readOnly && setEditing(true)}>
        {editing ? (
          <textarea
            className="nodrag nowheel" autoFocus defaultValue={d.text}
            onBlur={(e) => { update(id, { text: e.target.value }, true); setEditing(false) }}
            onKeyDown={(e) => { if (e.key === 'Escape') (e.target as HTMLTextAreaElement).blur() }}
          />
        ) : (
          <div className="mb-note-text">{d.text || <span className="mb-dim">Double-click to write…</span>}</div>
        )}
      </div>
    </>
  )
}
export default memo(Note)
