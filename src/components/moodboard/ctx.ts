import { createContext, useContext } from 'react'

export type BoardCtx = {
  readOnly: boolean
  /** change a card's data. `commit` records an undo step (use it when an edit finishes). */
  update: (id: string, patch: Record<string, unknown>, commit?: boolean) => void
  commit: () => void
  toast: (msg: string) => void
}
export const BoardContext = createContext<BoardCtx>({ readOnly: true, update: () => {}, commit: () => {}, toast: () => {} })
export const useBoard = () => useContext(BoardContext)
