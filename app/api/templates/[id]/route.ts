import { promises as fs } from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import { validateTemplate } from '../../../../src/templates'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** GET /api/templates/:id: one template, or 404. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(params.id)) return NextResponse.json({ error: 'not-found' }, { status: 404 })
  try {
    const raw = await fs.readFile(path.join(process.cwd(), 'templates', `${params.id}.json`), 'utf8')
    const v = validateTemplate(JSON.parse(raw))
    return v.ok ? NextResponse.json(v.template) : NextResponse.json({ error: v.error }, { status: 422 })
  } catch {
    return NextResponse.json({ error: 'not-found' }, { status: 404 })
  }
}

/** DELETE /api/templates/:id: removes a template file, but only one the AI made ("aiCreated": true). A copy goes to .data/template-backups. Same write rule as creating one. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  if (process.env.NODE_ENV === 'production' && process.env.WB_TEMPLATE_WRITE !== '1') return NextResponse.json({ error: 'read-only', message: 'Template files can only be deleted while developing.' }, { status: 403 })
  if (!/^[a-z0-9][a-z0-9-]*$/.test(params.id)) return NextResponse.json({ error: 'not-found', message: 'No such template.' }, { status: 404 })
  const file = path.join(process.cwd(), 'templates', `${params.id}.json`)
  let raw: string
  try { raw = await fs.readFile(file, 'utf8') } catch { return NextResponse.json({ error: 'not-found', message: 'No such template.' }, { status: 404 }) }
  let made = false
  try { made = JSON.parse(raw)?.aiCreated === true } catch { /* not JSON: not ours to delete */ }
  if (!made) return NextResponse.json({ error: 'not-ai', message: 'Only templates made by the AI can be deleted here.' }, { status: 403 })
  const dir = path.join(process.cwd(), '.data', 'template-backups')
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(path.join(dir, `${params.id}-${Date.now()}.json`), raw)
  await fs.unlink(file)
  return NextResponse.json({ ok: true })
}
