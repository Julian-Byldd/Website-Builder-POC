import { NextResponse } from 'next/server'
import { TOKEN, getProject, saveProject } from '../../../../../src/server/projects'
import { validateTemplate } from '../../../../../src/templates'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** GET: the templates this project's owner made with the AI (only the owner's secret link can read them). */
export async function GET(_: Request, { params }: { params: { token: string } }) {
  if (!TOKEN.test(params.token)) return NextResponse.json({ error: 'Bad project link.' }, { status: 400 })
  const p = await getProject(params.token).catch(() => null)
  const templates = []
  for (const t of Object.values(p?.templates ?? {})) { const v = validateTemplate(t); if (v.ok) templates.push({ ...v.template, aiCreated: true }) }
  return NextResponse.json({ templates })
}

/** DELETE ?id=: removes one of the owner's own templates. Shared templates are never touched here. */
export async function DELETE(req: Request, { params }: { params: { token: string } }) {
  if (!TOKEN.test(params.token)) return NextResponse.json({ error: 'Bad project link.' }, { status: 400 })
  const id = new URL(req.url).searchParams.get('id') ?? ''
  if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(id)) return NextResponse.json({ error: 'bad-id', message: 'No such template.' }, { status: 400 })
  const p = await getProject(params.token).catch(() => null)
  if (!p?.templates?.[id]) return NextResponse.json({ error: 'not-found', message: 'You have no such template.' }, { status: 404 })
  await saveProject(params.token, { removeTemplate: id })
  return NextResponse.json({ ok: true })
}
