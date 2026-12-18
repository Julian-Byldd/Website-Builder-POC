'use client'
import '@xyflow/react/dist/style.css'
import './moodboard.css'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Background, BackgroundVariant, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow } from '@xyflow/react'
import PolaroidNode from './nodes/PolaroidNode'
import NoteNode from './nodes/NoteNode'
import PaletteNode from './nodes/PaletteNode'
import MarkNode, { MARK_PATHS } from './nodes/MarkNode'
import { Ico, ToolBtn } from './Toolbar'
import { BoardContext } from './ctx'
import { useHistory } from './useHistory'
import { DEFAULT_SWATCHES, extractPalette } from './palette'
import { downloadDataUrl, getBoardForAI, getBoardScreenshot } from './boardForAI'
import { dataUrlToFile, imageSize, polaroidSize, shrinkDataUrl } from './image'
import type { BoardNode, MarkKind, MoodboardHandle, MoodboardProps, PolaroidData } from './types'

// outside the component, so React Flow does not re-mount the cards on every render
const nodeTypes = { polaroid: PolaroidNode, note: NoteNode, palette: PaletteNode, mark: MarkNode }

const rid = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const rot = () => Math.round((Math.random() * 4 - 2) * 10) / 10
const jit = () => Math.round((Math.random() - 0.5) * 50)
const strip = (ns: BoardNode[]): BoardNode[] => ns.map((n) => { const { selected, dragging, measured, ...r } = n; void selected; void dragging; void measured; return r as BoardNode })

const PRESETS = {
  summary: 'Summarise this board as a brief for the décor vendor (theme, colours, must-haves, avoid)',
  missing: "What's missing or inconsistent with the palette and notes?",
}

const Inner = forwardRef<MoodboardHandle, MoodboardProps>(function Inner(props, ref) {
  const { initialBoard, onChange, onUploadImage, onGenerateImage, onAskAI, readOnly = false } = props
  const brief = props.brief ?? { headline: 'Moodboard' }
  const rf = useReactFlow()
  const [nodes, setNodes, onNodesChange] = useNodesState<BoardNode>(initialBoard?.nodes ?? [])
  const hist = useHistory(initialBoard?.nodes ?? [])
  const wrap = useRef<HTMLDivElement>(null)
  const fileIn = useRef<HTMLInputElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const [open, setOpen] = useState<null | 'ai' | 'marks' | 'more'>(null)
  const [aiText, setAiText] = useState('')
  const [aiCount, setAiCount] = useState(1)
  const [toastMsg, setToastMsg] = useState('')
  const [bannerOpen, setBannerOpen] = useState(true)
  const [bannerMore, setBannerMore] = useState(false)
  const [answer, setAnswer] = useState<null | { title: string; text: string; loading: boolean }>(null)
  const selected = nodes.filter((n) => n.selected)

  const toast = useCallback((m: string) => { setToastMsg(m); setTimeout(() => setToastMsg((c) => (c === m ? '' : c)), 3200) }, [])

  // debounced onChange: user edits only (never viewport moves)
  const touch = useCallback(() => {
    if (!onChange) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onChange({ version: 1, nodes: strip(rf.getNodes() as BoardNode[]), viewport: rf.getViewport() }), 600)
  }, [onChange, rf])
  const commit = useCallback(() => { setTimeout(() => { hist.push(rf.getNodes() as BoardNode[]); touch() }, 40) }, [hist, rf, touch])
  const update = useCallback((id: string, patch: Record<string, unknown>, c?: boolean) => {
    if (Object.keys(patch).length) setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)))
    if (c) commit()
  }, [setNodes, commit])
  const ctx = useMemo(() => ({ readOnly, update, commit, toast }), [readOnly, update, commit, toast])

  const centre = () => {
    const r = wrap.current!.getBoundingClientRect()
    const p = rf.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
    return { x: p.x + jit(), y: p.y + jit() }
  }
  const addNodes = (ns: BoardNode[]) => { setNodes((cur) => [...cur.map((n) => ({ ...n, selected: false })), ...ns.map((n, i) => ({ ...n, selected: i === ns.length - 1 }))]); commit() }

  const addPolaroid = (src: string, caption: string, w: number, h: number, at?: { x: number; y: number }, extra: Partial<PolaroidData> = {}) => {
    const sz = polaroidSize(w, h); const p = at ?? centre()
    const id = rid()
    addNodes([{ id, type: 'polaroid', position: { x: p.x - sz.width / 2, y: p.y - sz.height / 2 }, width: sz.width, height: sz.height, data: { src, caption, rotation: rot(), ...extra } }])
    return id
  }

  const addFiles = async (files: File[], at?: { x: number; y: number }) => {
    const imgs = files.filter((f) => f.type.startsWith('image/'))
    if (!imgs.length) return toast('Please choose image files.')
    for (let i = 0; i < imgs.length; i++) {
      try {
        const small = await shrinkDataUrl(imgs[i])
        // upload the shrunk copy (smaller, always a jpeg); without an upload function the picture stays inline as a data URL
        const url = onUploadImage ? await onUploadImage(await dataUrlToFile(small.url, imgs[i].name)) : small.url
        const base = at ?? centre()
        addPolaroid(url, imgs[i].name.replace(/\.[^.]+$/, '').slice(0, 40), small.w, small.h, { x: base.x + i * 30, y: base.y + i * 30 })
      } catch (e) { toast(e instanceof Error ? e.message : 'Upload failed.') }
    }
  }

  const addNote = (variant: 'paper' | 'plain', text = '', edit = true) => {
    const p = centre()
    const w = variant === 'paper' ? 220 : 260, h = variant === 'paper' ? 120 : 70
    addNodes([{ id: rid(), type: 'note', position: { x: p.x - w / 2, y: p.y - h / 2 }, width: w, height: h, data: { text, variant, rotation: variant === 'paper' ? rot() : 0, autoEdit: edit } }])
  }
  const addMark = (kind: MarkKind) => { const p = centre(); addNodes([{ id: rid(), type: 'mark', position: { x: p.x - 45, y: p.y - 45 }, width: 90, height: 90, data: { kind, color: '#B9CF8E', rotation: Math.round(Math.random() * 20 - 10) } }]); setOpen(null) }

  const addPalette = (swatches = DEFAULT_SWATCHES, at?: { x: number; y: number }) => {
    const p = at ?? centre()
    addNodes([{ id: rid(), type: 'palette', position: at ? p : { x: p.x - 130, y: p.y - 75 }, width: 260, height: 150, data: { swatches, rotation: rot() } }])
  }

  const colour = async () => {
    const sel = selected.find((n) => n.type === 'polaroid' && (n.data as unknown as PolaroidData).src)
    if (!sel) return addPalette()
    try {
      const img = new Image(); img.crossOrigin = 'anonymous'
      await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('load')); img.src = (sel.data as unknown as PolaroidData).src })
      const sw = extractPalette(img)
      if (!sw.length) return toast('No colours found in that picture.')
      addPalette(sw, { x: sel.position.x + (sel.width ?? 240) + 30, y: sel.position.y })
    } catch { toast("Can't read the colours of that picture (it comes from another website that blocks it). Download it and add it again.") }
  }

  const aiCreate = async () => {
    const prompt = aiText.trim()
    if (!prompt || !onGenerateImage) return
    const n = aiCount
    setAiText(''); setOpen(null)
    const ctxText = selected.flatMap((n) => (n.type === 'polaroid' ? [(n.data as unknown as PolaroidData).caption] : n.type === 'note' ? [String((n.data as { text?: string }).text ?? '')] : [])).filter(Boolean)
    const palette = (rf.getNodes() as BoardNode[]).filter((n) => n.type === 'palette').flatMap((n) => ((n.data as { swatches?: { hex: string }[] }).swatches ?? []).map((s) => s.hex)).slice(0, 8)
    // one loading card per picture, side by side around the centre
    const c = centre(), sz0 = polaroidSize(1, 1)
    const ids = Array.from({ length: n }, rid)
    addNodes(ids.map((id, i) => ({
      id, type: 'polaroid' as const,
      position: { x: c.x + (i - (n - 1) / 2) * (sz0.width + 24) - sz0.width / 2, y: c.y - sz0.height / 2 },
      width: sz0.width, height: sz0.height, data: { src: '', caption: prompt.slice(0, 40), rotation: rot(), loading: true, ai: true },
    })))
    let failed = ''
    await Promise.all(ids.map(async (id, i) => {
      try {
        const raw = await onGenerateImage({ prompt: n > 1 ? `${prompt} (picture ${i + 1} of ${n}: a different angle and composition)` : prompt, context: ctxText, brief, palette })
        // a saved picture comes back as a short address; an inline (mock) picture is shrunk first
        const small = raw.startsWith('data:') ? await shrinkDataUrl(raw, 800, 0.82) : { url: raw, ...(await imageSize(raw)) }
        const sz = polaroidSize(small.w, small.h)
        setNodes((ns) => ns.map((x) => (x.id === id ? { ...x, width: sz.width, height: sz.height, data: { ...x.data, src: small.url, loading: false } } : x)))
      } catch (e) {
        failed = e instanceof Error ? e.message : 'Could not create the picture.'
        setNodes((ns) => ns.filter((x) => x.id !== id))
      }
    }))
    commit()
    if (failed) toast(failed)
  }

  const mutateSel = (fn: (n: BoardNode, i: number) => BoardNode | null) => {
    const ids = new Set(selected.map((n) => n.id)); if (!ids.size) return
    setNodes((ns) => ns.flatMap((n, i) => (ids.has(n.id) ? (fn(n, i) ? [fn(n, i) as BoardNode] : []) : [n])))
    commit()
  }
  const remove = () => mutateSel(() => null)
  const duplicate = () => {
    if (!selected.length) return
    const copies = selected.map((n) => ({ ...JSON.parse(JSON.stringify(strip([n])[0])), id: rid(), position: { x: n.position.x + 30, y: n.position.y + 30 }, selected: true }) as BoardNode)
    setNodes((ns) => [...ns.map((n) => ({ ...n, selected: false })), ...copies]); commit()
  }
  const order = (front: boolean) => {
    const zs = nodes.map((n) => n.zIndex ?? 0)
    const z = front ? Math.max(0, ...zs) + 1 : Math.min(0, ...zs) - 1
    mutateSel((n) => ({ ...n, zIndex: z }))
  }

  const undo = () => { const s = hist.undo(); if (s) { setNodes(s); touch() } }
  const redo = () => { const s = hist.redo(); if (s) { setNodes(s); touch() } }

  const screenshot = () => getBoardScreenshot(rf.getNodes() as BoardNode[])
  const exportPng = async () => { try { downloadDataUrl(await screenshot(), 'moodboard.png') } catch (e) { toast(e instanceof Error ? e.message : 'Could not export.') } }
  const ask = async (title: string, question: string) => {
    setOpen(null)
    if (!onAskAI) return
    if (!nodes.length) return toast('Add a few cards first.')
    setAnswer({ title, text: '', loading: true })
    try {
      const shot = await screenshot().catch(() => undefined)
      const text = await onAskAI(getBoardForAI(rf.getNodes() as BoardNode[], brief), question, shot)
      setAnswer({ title, text, loading: false })
    } catch (e) { setAnswer(null); toast(e instanceof Error ? e.message : 'The assistant could not answer.') }
  }

  useImperativeHandle(ref, () => ({
    getBoardForAI: () => getBoardForAI(rf.getNodes() as BoardNode[], brief),
    getBoardScreenshot: screenshot,
    exportPng,
    fitView: () => { rf.fitView({ padding: 0.2, duration: 300 }) },
  }))

  // keyboard: delete, undo/redo, duplicate (not while typing)
  const kb = useRef<(e: KeyboardEvent) => void>()
  kb.current = (e) => {
    if (readOnly) return
    const t = e.target as HTMLElement
    if (t.closest('input, textarea, [contenteditable="true"]')) return
    const mod = e.metaKey || e.ctrlKey
    if (e.key === 'Delete' || e.key === 'Backspace') { if (selected.length) { e.preventDefault(); remove() } }
    else if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo() }
    else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate() }
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => kb.current?.(e)
    const paste = (e: ClipboardEvent) => {
      if (readOnly || (e.target as HTMLElement).closest('input, textarea')) return
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'))
      if (files.length) { e.preventDefault(); void addFiles(files) }
    }
    window.addEventListener('keydown', h); window.addEventListener('paste', paste)
    return () => { window.removeEventListener('keydown', h); window.removeEventListener('paste', paste) }
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const viewport = initialBoard?.viewport
  const unset = !viewport || (viewport.x === 0 && viewport.y === 0 && viewport.zoom === 1)

  return (
    <BoardContext.Provider value={ctx}>
      <div
        className="mb-root" ref={wrap}
        onDragOver={(e) => { if (!readOnly) e.preventDefault() }}
        onDrop={(e) => { if (readOnly) return; e.preventDefault(); void addFiles([...e.dataTransfer.files], rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })) }}
      >
        <ReactFlow
          nodes={nodes} onNodesChange={onNodesChange} nodeTypes={nodeTypes}
          minZoom={0.1} maxZoom={4} defaultViewport={viewport} fitView={unset && nodes.length > 0} fitViewOptions={{ padding: 0.3 }}
          selectionKeyCode="Shift" multiSelectionKeyCode={['Meta', 'Control']} deleteKeyCode={null}
          nodesDraggable={!readOnly} elementsSelectable={!readOnly} nodesConnectable={false} elevateNodesOnSelect={false}
          onNodeDragStop={commit} onPaneClick={() => setOpen(null)} onMoveStart={() => setOpen(null)}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={24} size={1.2} color="rgba(233,230,218,0.16)" />
        </ReactFlow>

        {bannerOpen && (
          <div className="mb-panel mb-brief">
            <div className="mb-brief-row">
              <span className="mb-dot" /><span className="mb-brief-head">{brief.headline}</span>
              {brief.details && <button type="button" className="mb-brief-tag" onClick={() => setBannerMore((v) => !v)}>BRIEF</button>}
              <button type="button" className="mb-x" onClick={() => setBannerOpen(false)} aria-label="Close">✕</button>
            </div>
            {bannerMore && brief.details && <p className="mb-brief-det">{brief.details}</p>}
          </div>
        )}

        <div className="mb-side">
          <button type="button" className="mb-panel mb-sbtn" onClick={() => rf.zoomIn({ duration: 150 })} aria-label="Zoom in" title="Zoom in">+</button>
          <button type="button" className="mb-panel mb-sbtn" onClick={() => rf.zoomOut({ duration: 150 })} aria-label="Zoom out" title="Zoom out">−</button>
          <button type="button" className="mb-panel mb-sbtn" onClick={() => rf.fitView({ padding: 0.2, duration: 300 })} aria-label="Fit to screen" title="Fit to screen">⛶</button>
          {!readOnly && <>
            <button type="button" className="mb-panel mb-sbtn" disabled={!hist.canUndo} onClick={undo} aria-label="Undo" title="Undo (Ctrl+Z)">↶</button>
            <button type="button" className="mb-panel mb-sbtn" disabled={!hist.canRedo} onClick={redo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">↷</button>
          </>}
        </div>

        {!readOnly && (
          <div className="mb-bar-wrap">
            {open === 'ai' && (
              <div className="mb-panel mb-pop">
                <input className="mb-in" autoFocus placeholder={selected.length ? 'Describe it… (uses the selected cards as context)' : 'Describe a picture, e.g. marigold canopy'} value={aiText} onChange={(e) => setAiText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void aiCreate() }} />
                <span className="mb-count" role="group" aria-label="How many pictures">
                  {[1, 2, 3, 4].map((k) => <button key={k} type="button" className={aiCount === k ? 'on' : ''} onClick={() => setAiCount(k)} title={`${k} picture${k > 1 ? 's' : ''}`}>{k}</button>)}
                </span>
                <button type="button" className="mb-go" onClick={() => void aiCreate()}>Create{aiCount > 1 ? ` ${aiCount}` : ''}</button>
              </div>
            )}
            {open === 'marks' && (
              <div className="mb-panel mb-pop mb-marks">
                {(Object.keys(MARK_PATHS) as MarkKind[]).map((k) => (
                  <button key={k} type="button" className="mb-markbtn" onClick={() => addMark(k)} title={k} aria-label={k}>
                    <svg viewBox="0 0 100 100" fill="none" stroke="#B9CF8E" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">{MARK_PATHS[k]}</svg>
                  </button>
                ))}
              </div>
            )}
            {open === 'more' && (
              <div className="mb-panel mb-pop mb-menu">
                <button type="button" onClick={() => { addNote('plain', '', true); setOpen(null) }}>Add caption text</button>
                <button type="button" disabled={!selected.length} onClick={() => { duplicate(); setOpen(null) }}>Duplicate <kbd>Ctrl D</kbd></button>
                <button type="button" disabled={!selected.length} onClick={() => { order(true); setOpen(null) }}>Bring to front</button>
                <button type="button" disabled={!selected.length} onClick={() => { order(false); setOpen(null) }}>Send to back</button>
                <button type="button" disabled={!selected.length} onClick={() => { remove(); setOpen(null) }}>Delete <kbd>Del</kbd></button>
                <button type="button" onClick={() => { setOpen(null); void exportPng() }}>Export PNG</button>
                {onAskAI && <>
                  <hr />
                  <button type="button" onClick={() => void ask('Board summary', PRESETS.summary)}>✦ Summarise board</button>
                  <button type="button" onClick={() => void ask('What is missing', PRESETS.missing)}>✦ Suggest what’s missing</button>
                </>}
              </div>
            )}
            <div className="mb-panel mb-bar">
              <input ref={fileIn} type="file" accept="image/*" multiple hidden data-testid="mb-file" onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
              <ToolBtn icon={Ico.add} label="Add" onClick={() => fileIn.current?.click()} title="Add pictures (or drop / paste them)" />
              {onGenerateImage && <ToolBtn icon={Ico.ai} label="AI create" accent active={open === 'ai'} onClick={() => setOpen(open === 'ai' ? null : 'ai')} />}
              <ToolBtn icon={Ico.text} label="Text" onClick={() => { addNote('paper'); setOpen(null) }} />
              <ToolBtn icon={Ico.marks} label="Marks" active={open === 'marks'} onClick={() => setOpen(open === 'marks' ? null : 'marks')} />
              <ToolBtn icon={Ico.colour} label="Colour" onClick={() => { setOpen(null); void colour() }} title="Pull colours from the selected picture, or add a palette" />
              <ToolBtn icon={Ico.more} label="More" active={open === 'more'} onClick={() => setOpen(open === 'more' ? null : 'more')} />
            </div>
          </div>
        )}

        {answer && (
          <aside className="mb-panel mb-drawer">
            <div className="mb-drawer-head"><b>{answer.title}</b>
              <span>
                {!answer.loading && <button type="button" className="mb-copy" onClick={() => navigator.clipboard?.writeText(answer.text).then(() => toast('Copied'))}>Copy</button>}
                <button type="button" className="mb-x" onClick={() => setAnswer(null)} aria-label="Close">✕</button>
              </span>
            </div>
            <div className="mb-drawer-body">{answer.loading ? <span className="mb-spin" /> : answer.text}</div>
          </aside>
        )}
        {toastMsg && <div className="mb-toast" role="status">{toastMsg}</div>}
      </div>
    </BoardContext.Provider>
  )
})

const Moodboard = forwardRef<MoodboardHandle, MoodboardProps>(function Moodboard(props, ref) {
  // next/dynamic does not forward `ref`, so the handle can also be received through the `handleRef` prop
  const both = (h: MoodboardHandle | null) => {
    if (typeof ref === 'function') ref(h); else if (ref) ref.current = h
    if (props.handleRef) props.handleRef.current = h
  }
  return <ReactFlowProvider><Inner {...props} ref={both} /></ReactFlowProvider>
})
export default Moodboard
