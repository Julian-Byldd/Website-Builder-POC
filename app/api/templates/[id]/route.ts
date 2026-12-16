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
