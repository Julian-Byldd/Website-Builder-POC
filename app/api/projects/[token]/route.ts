import { NextResponse } from 'next/server'
import { TOKEN, getProject, saveProject, type ProjectPatch } from '../../../../src/server/projects'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX = 12 * 1024 * 1024

/** The saved project for a secret link. 404 when nothing was saved yet. */
export async function GET(_: Request, { params }: { params: { token: string } }) {
  if (!TOKEN.test(params.token)) return NextResponse.json({ error: 'Bad project link.' }, { status: 400 })
  try {
    const p = await getProject(params.token)
    if (!p) return NextResponse.json({ error: 'not found' }, { status: 404 })
    const { templates: _t, art: _a, ...rest } = p // the AI's templates and their pictures have their own routes
    void _t; void _a
    return NextResponse.json(rest)
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not read the project.' }, { status: 500 })
  }
}

/** Saves any of { data, moodboard: {id, board, at}, meta } and creates the project on first save. */
export async function PUT(req: Request, { params }: { params: { token: string } }) {
  if (!TOKEN.test(params.token)) return NextResponse.json({ error: 'Bad project link.' }, { status: 400 })
  const text = await req.text()
  if (text.length > MAX) return NextResponse.json({ error: 'The project is too big to save (12 MB at most).' }, { status: 413 })
  let b: ProjectPatch
  try { b = JSON.parse(text) } catch { return NextResponse.json({ error: 'Bad request.' }, { status: 400 }) }
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Bad request.' }, { status: 400 })
  const patch: ProjectPatch = {}
  if (b.data !== undefined) {
    const d = b.data as { content?: unknown }
    if (!d || typeof d !== 'object' || !Array.isArray(d.content)) return NextResponse.json({ error: 'That is not a website.' }, { status: 400 })
    patch.data = b.data
  }
  if (b.moodboard) {
    const m = b.moodboard
    if (typeof m.id !== 'string' || !/^[a-z0-9-]{1,40}$/i.test(m.id) || !m.board || typeof m.board !== 'object') return NextResponse.json({ error: 'Bad moodboard.' }, { status: 400 })
    patch.moodboard = { id: m.id, board: m.board, at: Number(m.at) || Date.now() }
  }
  if (b.meta && typeof b.meta === 'object') {
    const meta: NonNullable<ProjectPatch['meta']> = {}
    if (b.meta.publishKey !== undefined && typeof b.meta.publishKey === 'string' && b.meta.publishKey.length <= 100) meta.publishKey = b.meta.publishKey
    if (b.meta.published && typeof b.meta.published.slug === 'string') meta.published = { slug: String(b.meta.published.slug).slice(0, 60), url: String(b.meta.published.url ?? '').slice(0, 300), at: String(b.meta.published.at ?? '').slice(0, 40) }
    patch.meta = meta
  }
  try {
    return NextResponse.json({ updatedAt: await saveProject(params.token, patch) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not save the project.' }, { status: 500 })
  }
}
