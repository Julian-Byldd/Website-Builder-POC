import type { Node } from '@xyflow/react'

export type Swatch = { hex: string; name: string }
export type MarkKind = 'flower' | 'star' | 'heart' | 'leaf'

export type PolaroidData = { src: string; caption: string; ai?: boolean; loading?: boolean; rotation: number }
export type NoteData = { text: string; variant: 'paper' | 'plain'; rotation: number; autoEdit?: boolean }
export type PaletteData = { swatches: Swatch[]; rotation: number }
export type MarkData = { kind: MarkKind; color: string; rotation?: number }

// the data of every card type lives in `data`; `type` says which card it is
export type BoardNode = Node<Record<string, unknown>>

/** What is saved. Bump `version` and add a step in migrateBoard() when the shape changes. */
export type BoardData = {
  version: 1
  nodes: BoardNode[]
  viewport: { x: number; y: number; zoom: number }
}

export type Brief = { headline: string; details?: string }

export type AIItem =
  | { id: string; kind: 'photo'; caption: string; imageUrl: string; aiGenerated: boolean; position: { x: number; y: number }; size: { w: number; h: number } }
  | { id: string; kind: 'note'; text: string; style: 'paper' | 'plain'; position: { x: number; y: number }; size: { w: number; h: number } }
  | { id: string; kind: 'palette'; colors: Swatch[]; position: { x: number; y: number } }
  | { id: string; kind: 'mark'; mark: MarkKind; position: { x: number; y: number } }

export type BoardForAI = {
  brief: Brief
  items: AIItem[]
  groups: { items: string[]; summary: string }[]
}

export type GenerateArgs = { prompt: string; context: string[]; brief: Brief; palette?: string[] }

export type MoodboardHandle = {
  getBoardForAI: () => BoardForAI
  getBoardScreenshot: () => Promise<string>
  exportPng: () => Promise<void>
  fitView: () => void
}

export type MoodboardProps = {
  initialBoard?: BoardData
  onChange?: (board: BoardData) => void
  onUploadImage?: (file: File) => Promise<string>
  onGenerateImage?: (args: GenerateArgs) => Promise<string>
  onAskAI?: (payload: BoardForAI, question: string, screenshot?: string) => Promise<string>
  brief?: Brief
  readOnly?: boolean
  /** same as `ref`, for wrappers (next/dynamic) that drop refs */
  handleRef?: { current: MoodboardHandle | null }
}

export const BOARD_VERSION = 1

/** Brings an older saved board up to the current shape (nothing to do yet at version 1). */
export function migrateBoard(raw: unknown): BoardData | undefined {
  const b = raw as Partial<BoardData> | null
  if (!b || typeof b !== 'object' || !Array.isArray(b.nodes)) return undefined
  const nodes = b.nodes.filter((n) => n && typeof n.id === 'string' && ['polaroid', 'note', 'palette', 'mark'].includes(String(n.type)))
  const v = b.viewport
  return { version: 1, nodes: nodes as BoardNode[], viewport: v && typeof v.zoom === 'number' ? v : { x: 0, y: 0, zoom: 1 } }
}
