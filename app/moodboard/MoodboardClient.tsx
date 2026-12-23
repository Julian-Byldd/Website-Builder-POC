'use client'
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { projectToken, pullProject, pushProject, debouncer } from '../../src/projectSync'
import { migrateBoard, type BoardData, type Brief, type GenerateArgs, type MoodboardHandle } from '../../src/components/moodboard/types'

const Moodboard = dynamic(() => import('../../src/components/moodboard/Moodboard'), { ssr: false })

const BRIEF: Brief = { headline: 'Your Haldi is starting to take shape.', details: 'Low seating, no chairs, a garden feel. Marigold, mehendi green, ivory and olive. Daytime courtyard, around 10am.' }

const svg = (c1: string, c2: string) => 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="400" height="500" fill="url(#g)"/></svg>`)

/** A demo Haldi board shown the first time. */
function demoBoard(): BoardData {
  return {
    version: 1, viewport: { x: 0, y: 0, zoom: 1 },
    nodes: [
      { id: 'd1', type: 'polaroid', position: { x: 0, y: 40 }, width: 240, height: 280, data: { src: svg('#E9892F', '#F6D26B'), caption: 'Marigold canopy', rotation: -1.6 } },
      { id: 'd2', type: 'polaroid', position: { x: 300, y: 0 }, width: 240, height: 280, data: { src: svg('#7C8B4E', '#B9CF8E'), caption: 'The courtyard at 10am', ai: true, rotation: 1.2 } },
      { id: 'd3', type: 'palette', position: { x: 620, y: 20 }, width: 260, height: 150, data: { swatches: [{ hex: '#B9CF8E', name: 'Mehendi' }, { hex: '#E9892F', name: 'Marigold' }, { hex: '#F4EEDC', name: 'Ivory' }, { hex: '#7C8B4E', name: 'Olive' }], rotation: 0.8 } },
      { id: 'd4', type: 'note', position: { x: 640, y: 210 }, width: 230, height: 120, data: { text: 'More yellow.\nLess orange.\nKeep the décor', variant: 'paper', rotation: 1.5 } },
      { id: 'd5', type: 'note', position: { x: 0, y: 360 }, width: 420, height: 80, data: { text: 'Low seating, no chairs. Guests should feel like they are entering a garden.', variant: 'plain', rotation: 0 } },
      { id: 'd6', type: 'mark', position: { x: 470, y: 370 }, width: 80, height: 80, data: { kind: 'flower', color: '#B9CF8E', rotation: 0 } },
    ],
  }
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Something went wrong.')
  return j as T
}

/** Pictures go to the server's moodboard folder; the board only keeps their short address. */
async function uploadImage(file: File): Promise<string> {
  const fd = new FormData(); fd.append('file', file); fd.append('projectId', projectToken())
  const r = await fetch('/api/moodboard/upload', { method: 'POST', body: fd })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.url) throw new Error(j.error || 'Could not upload the picture.')
  return j.url as string
}

export default function MoodboardClient() {
  const [board, setBoard] = useState<BoardData | null>(null)
  const [readOnly, setReadOnly] = useState(false)
  const ref = useRef<MoodboardHandle>(null)
  const KEY = useRef('wb-moodboard-haldi')

  const token = useRef('')
  const later = useRef(debouncer(1200))
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const id = (q.get('id') || 'haldi').replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'haldi'
    KEY.current = 'wb-moodboard-' + id
    setReadOnly(q.get('view') === '1')
    ;(window as unknown as { __moodboard?: unknown }).__moodboard = { get: () => ref.current }
    ;(async () => {
      const t = (token.current = projectToken())
      let local: BoardData | undefined
      // a board kept in this browser belongs to the project it was saved under; another project's board with the same id is ignored (older boards have no mark and count as this project's)
      const mark = localStorage.getItem(KEY.current + '-p')
      if (!mark || mark === t) { try { local = migrateBoard(JSON.parse(localStorage.getItem(KEY.current) || 'null')) } catch { /* ignore */ } }
      const localAt = local ? Number(localStorage.getItem(KEY.current + '-at')) || 0 : 0
      const server = await pullProject(t)
      const remote = server && server !== 'error' ? server.moodboards?.[id] : undefined
      // the copy on the server wins when it is newer (a new browser has no local copy); otherwise this browser's copy is uploaded
      if (remote && (!local || remote.at > localAt)) {
        const b = migrateBoard(remote.board)
        if (b) { try { localStorage.setItem(KEY.current, JSON.stringify(b)); localStorage.setItem(KEY.current + '-at', String(remote.at)); localStorage.setItem(KEY.current + '-p', t) } catch { /* too large */ } ; setBoard(b); return }
      }
      try { localStorage.setItem(KEY.current + '-p', t) } catch { /* blocked */ }
      if (local && server !== 'error') pushProject(t, { moodboard: { id, board: local, at: localAt || Date.now() } })
      setBoard(local ?? demoBoard())
    })()
  }, [])

  const save = (b: BoardData) => {
    const at = Date.now()
    try { localStorage.setItem(KEY.current, JSON.stringify(b)); localStorage.setItem(KEY.current + '-at', String(at)); localStorage.setItem(KEY.current + '-p', token.current) } catch { alert('The board is too big to save in this browser. Remove a few large pictures.') }
    later.current(() => { pushProject(token.current, { moodboard: { id: KEY.current.replace('wb-moodboard-', ''), board: b, at } }) })
  }

  if (!board) return <div style={{ height: '100vh', background: '#11110E' }} />
  return (
    <div style={{ height: '100vh', width: '100vw' }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;600&family=Inter:wght@400;500;600&display=swap" />
      <Moodboard
        handleRef={ref} initialBoard={board} brief={BRIEF} readOnly={readOnly} onChange={save}
        onUploadImage={uploadImage}
        onGenerateImage={async (a: GenerateArgs) => (await post<{ url: string }>('/api/moodboard/generate', a)).url}
        onAskAI={async (payload, question, screenshot) => (await post<{ answer: string }>('/api/moodboard/ask', { board: payload, question, screenshot })).answer}
      />
    </div>
  )
}
