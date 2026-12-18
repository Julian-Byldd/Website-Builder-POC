import { useCallback, useRef, useState } from 'react'
import type { BoardNode } from './types'

const clean = (nodes: BoardNode[]): BoardNode[] =>
  nodes.map((n) => {
    const { selected, dragging, measured, resizing, ...rest } = n as BoardNode & { resizing?: boolean }
    void selected; void dragging; void measured; void resizing
    return JSON.parse(JSON.stringify(rest)) as BoardNode
  })

/** A snapshot stack of the nodes (cap 100). Selection and viewport are never recorded. */
export function useHistory(initial: BoardNode[]) {
  const stack = useRef<BoardNode[][]>([clean(initial)])
  const idx = useRef(0)
  const [, tick] = useState(0)

  const push = useCallback((nodes: BoardNode[]) => {
    const snap = clean(nodes)
    if (JSON.stringify(snap) === JSON.stringify(stack.current[idx.current])) return
    stack.current = [...stack.current.slice(0, idx.current + 1), snap].slice(-100)
    idx.current = stack.current.length - 1
    tick((t) => t + 1)
  }, [])
  const undo = useCallback((): BoardNode[] | undefined => {
    if (idx.current === 0) return undefined
    idx.current--; tick((t) => t + 1)
    return JSON.parse(JSON.stringify(stack.current[idx.current]))
  }, [])
  const redo = useCallback((): BoardNode[] | undefined => {
    if (idx.current >= stack.current.length - 1) return undefined
    idx.current++; tick((t) => t + 1)
    return JSON.parse(JSON.stringify(stack.current[idx.current]))
  }, [])
  return { push, undo, redo, canUndo: idx.current > 0, canRedo: idx.current < stack.current.length - 1 }
}
