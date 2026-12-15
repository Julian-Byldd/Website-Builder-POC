'use client'
import { useCallback, useEffect, useState } from 'react'
import type { DragEvent } from 'react'

const KEY = 'wb-poc-v4'

/** State with undo/redo, persisted to localStorage. */
export function useHistory<T>(init: () => T) {
  const [h, setH] = useState<{ past: T[]; present: T; future: T[] }>(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) return { past: [], present: JSON.parse(raw) as T, future: [] }
    } catch {
      /* ignore */
    }
    return { past: [], present: init(), future: [] }
  })

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(h.present))
    } catch {
      /* quota exceeded (large uploaded photo) – ignore for POC */
    }
  }, [h.present])

  const set = useCallback((fn: (s: T) => T) => {
    setH((c) => ({ past: [...c.past.slice(-60), c.present], present: fn(c.present), future: [] }))
  }, [])
  const undo = useCallback(() => {
    setH((c) => (c.past.length ? { past: c.past.slice(0, -1), present: c.past[c.past.length - 1], future: [c.present, ...c.future] } : c))
  }, [])
  const redo = useCallback(() => {
    setH((c) => (c.future.length ? { past: [...c.past, c.present], present: c.future[0], future: c.future.slice(1) } : c))
  }, [])
  const reset = useCallback((s: T) => setH({ past: [], present: s, future: [] }), [])

  return { state: h.present, set, undo, redo, reset, canUndo: h.past.length > 0, canRedo: h.future.length > 0 }
}

/** Minimal HTML5 drag-and-drop reorder helper (no dependencies). */
export function useReorder(scope: string, onMove: (from: string, to: string) => void) {
  const [over, setOver] = useState<string | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)

  const dragProps = (id: string) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.stopPropagation()
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', `${scope}|${id}`)
      setDragging(id)
    },
    onDragEnd: () => {
      setDragging(null)
      setOver(null)
    },
  })

  const dropProps = (id: string) => ({
    onDragOver: (e: DragEvent) => {
      if (dragging === null) return
      e.preventDefault()
      e.stopPropagation()
      setOver(id)
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const [s, from] = e.dataTransfer.getData('text/plain').split('|')
      setOver(null)
      setDragging(null)
      if (s === scope && from && from !== id) onMove(from, id)
    },
  })

  return { dragProps, dropProps, over, dragging }
}

export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

export function moveItem<T extends { id?: string; type?: string }>(arr: T[], key: (t: T) => string, from: string, to: string): T[] {
  const a = arr.slice()
  const i = a.findIndex((x) => key(x) === from)
  const j = a.findIndex((x) => key(x) === to)
  if (i < 0 || j < 0) return arr
  const [it] = a.splice(i, 1)
  a.splice(j, 0, it)
  return a
}
